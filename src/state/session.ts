import { Image } from 'expo-image';
import { create } from 'zustand';
import { api, ApiError, authApi, setAuthHooks } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { storage } from '@/lib/storage';
import type { Company, Session } from '@/lib/types';

type Status = 'booting' | 'ready' | 'error';

/** How long the launch screen may wait on the network before showing cached data. */
const BOOT_NETWORK_WINDOW_MS = 2500;
const within = (p: Promise<unknown>, ms: number) =>
  Promise.race([p.catch(() => undefined), new Promise((r) => setTimeout(r, ms))]);

type SessionState = {
  status: Status;
  bootError: string | null;
  company: Company | null; // remembered company (persists across launches)
  session: Session | null; // signed-in user for that company
  offline: boolean;
  boot: () => Promise<void>;
  selectCompany: (c: Company) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  switchCompany: () => Promise<void>;
  updateSession: (s: Session) => void;
};

// Access token lives only in memory; the refresh token lives in SecureStore.
let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
// Bumped on every sign-in, sign-out and company switch. A reply that started under an
// older number belongs to a session the user has left and must never be applied.
let epoch = 0;
let leaving = false;
let saving: Promise<unknown> = Promise.resolve();

/** Ends the current session's claim on the app: late replies are ignored from here on. */
const leaveSession = () => {
  epoch++;
  leaving = true;
  refreshInFlight = null;
  accessToken = null;
};

export const useSession = create<SessionState>((set, get) => {
  /** Returns false (and revokes the unused tokens) when the user left while the request was running. */
  const applyAuth = async (tokens: { accessToken: string; refreshToken: string }, session: Session, startedIn: number) => {
    if (startedIn !== epoch) {
      authApi.logout(tokens.refreshToken, session.company.id).catch(() => undefined);
      return false;
    }
    accessToken = tokens.accessToken;
    const write = Promise.all([storage.setRefreshToken(tokens.refreshToken), storage.setSession(session), storage.setCompany(session.company)]);
    saving = write.catch(() => undefined);
    await write;
    if (startedIn !== epoch) return false; // left during the write: the sign-out waits for it, then wipes
    set({ session, company: session.company, offline: false });
    return true;
  };

  const clearLocalSession = async () => {
    accessToken = null;
    queryClient.clear();
    await storage.clearSession();
    set({ session: null });
  };

  /** Single-flight refresh shared by every request that hit a 401. */
  const refresh = (): Promise<string | null> => {
    if (leaving) return Promise.resolve(null);
    if (refreshInFlight) return refreshInFlight;
    const startedIn = epoch;
    const run = (async () => {
      const company = get().company;
      const rt = await storage.getRefreshToken();
      if (!company || !rt) return null;
      try {
        const res = await authApi.refresh(rt, company.id);
        return (await applyAuth(res.tokens, res.session, startedIn)) ? res.tokens.accessToken : null;
      } catch (err) {
        if (startedIn !== epoch) return null;
        if (err instanceof ApiError && (err.isNetwork || err.status >= 500)) {
          set({ offline: true });
          throw err; // still signed in: callers show "can't reach the server", not "sign in again"
        }
        await clearLocalSession(); // refresh rejected → back to login
        return null;
      }
    })().finally(() => {
      if (refreshInFlight === run) refreshInFlight = null;
    });
    refreshInFlight = run;
    return run;
  };

  setAuthHooks({ getAccessToken: () => accessToken, refresh });

  return {
    status: 'booting',
    bootError: null,
    company: null,
    session: null,
    offline: false,

    /**
     * Launch sequence (runs behind the animated launch screen):
     *  1. Read the remembered company, cached session and refresh token from the device.
     *  2. Give the network a short window to confirm them:
     *     - returning user  -> refresh the session (an expired one goes straight to login)
     *     - company only    -> reload its branding (a deactivated company goes back to the picker)
     *     - first launch    -> prefetch the company directory for the picker
     *  3. Whatever is still pending after the window keeps running in the background;
     *     the app opens with cached data instead of waiting (offline / cold server).
     */
    async boot() {
      set({ status: 'booting', bootError: null });
      try {
        const [company, session, rt] = await Promise.all([storage.getCompany(), storage.getSession(), storage.getRefreshToken()]);
        const restored = session && rt && company && session.company.id === company.id ? session : null;
        set({ company, session: restored });

        let check: Promise<unknown>;
        if (restored) {
          check = refresh();
        } else if (company) {
          const startedIn = epoch;
          check = api<{ data: Company }>(`/v1/companies/${encodeURIComponent(company.code)}`, { auth: false, timeoutMs: 15_000 })
            .then(async (r) => {
              if (startedIn !== epoch) return;
              await storage.setCompany(r.data);
              if (!get().session) set({ company: r.data });
            })
            .catch(async (err) => {
              if (startedIn !== epoch) return;
              if (err instanceof ApiError && err.status === 404) {
                await storage.clearTenantData();
                set({ company: null });
              } else if (err instanceof ApiError && err.isNetwork) set({ offline: true });
            });
        } else {
          check = queryClient.prefetchQuery({
            queryKey: ['public', 'companies'],
            queryFn: () => api<{ data: Company[] }>('/v1/companies', { auth: false }).then((r) => r.data),
          });
        }
        await within(check, BOOT_NETWORK_WINDOW_MS);
        set({ status: 'ready' });
      } catch {
        set({ status: 'error', bootError: "We couldn't open your saved workspace on this device." });
      }
    },

    async selectCompany(c) {
      epoch++; // a late branding check for the previous company must not overwrite this choice
      await storage.setCompany(c);
      set({ company: c });
    },

    async signIn(email, password) {
      const company = get().company;
      if (!company) throw new Error('Choose a company first.');
      const startedIn = ++epoch;
      refreshInFlight = null;
      const res = await authApi.login(company.code, email, password);
      if (startedIn === epoch) queryClient.clear();
      await applyAuth(res.tokens, res.session, startedIn);
    },

    async signOut() {
      const { company } = get();
      leaveSession();
      try {
        await saving;
        const rt = await storage.getRefreshToken();
        if (rt && company) authApi.logout(rt, company.id).catch(() => undefined);
        await clearLocalSession();
      } finally {
        leaving = false;
      }
    },

    /** Logs out AND removes every trace of the current company from screen, memory and disk. */
    async switchCompany() {
      const { company } = get();
      leaveSession();
      try {
        await saving;
        const rt = await storage.getRefreshToken();
        if (rt && company) authApi.logout(rt, company.id, 'switch').catch(() => undefined);
        queryClient.clear();
        await storage.clearTenantData();
        await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]).catch(() => undefined);
        set({ session: null, company: null, offline: false });
      } finally {
        leaving = false;
      }
    },

    updateSession(s) {
      const current = get().session;
      // A late reply after sign-out or a switch must not bring the old session back.
      if (leaving || current?.user.id !== s.user.id || current.company.id !== s.company.id) return;
      set({ session: s, company: s.company });
      void storage.setSession(s);
      void storage.setCompany(s.company);
    },
  };
});

// Convenience selectors
export const useCompany = () => useSession((s) => s.session?.company ?? s.company);
export const useCan = () => {
  const perms = useSession((s) => s.session?.permissions);
  return (perm: string) => Boolean(perms?.includes(perm));
};
export const useFeature = (key: string) => useSession((s) => Boolean(s.session?.features?.[key as never]));
