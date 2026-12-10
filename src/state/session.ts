import { Image } from 'expo-image';
import { create } from 'zustand';
import { ApiError, authApi, setAuthHooks } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { storage } from '@/lib/storage';
import type { Company, Session } from '@/lib/types';

type Status = 'booting' | 'ready';

type SessionState = {
  status: Status;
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

export const useSession = create<SessionState>((set, get) => {
  const applyAuth = async (tokens: { accessToken: string; refreshToken: string }, session: Session) => {
    accessToken = tokens.accessToken;
    await Promise.all([storage.setRefreshToken(tokens.refreshToken), storage.setSession(session), storage.setCompany(session.company)]);
    set({ session, company: session.company, offline: false });
  };

  const clearLocalSession = async () => {
    accessToken = null;
    queryClient.clear();
    await storage.clearSession();
    set({ session: null });
  };

  /** Single-flight refresh shared by every request that hit a 401. */
  const refresh = (): Promise<string | null> => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const company = get().company;
      const rt = await storage.getRefreshToken();
      if (!company || !rt) return null;
      try {
        const res = await authApi.refresh(rt, company.id);
        await applyAuth(res.tokens, res.session);
        return res.tokens.accessToken;
      } catch (err) {
        if (err instanceof ApiError && err.isNetwork) {
          set({ offline: true });
          return null;
        }
        await clearLocalSession(); // refresh rejected → back to login
        return null;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  };

  setAuthHooks({ getAccessToken: () => accessToken, refresh });

  return {
    status: 'booting',
    company: null,
    session: null,
    offline: false,

    /**
     * Instant start: render the cached company + session right away,
     * then validate the session with the server in the background.
     */
    async boot() {
      const [company, session, rt] = await Promise.all([storage.getCompany(), storage.getSession(), storage.getRefreshToken()]);
      const restored = session && rt && company && session.company.id === company.id ? session : null;
      set({ company, session: restored, status: 'ready' });
      if (restored) void refresh();
    },

    async selectCompany(c) {
      await storage.setCompany(c);
      set({ company: c });
    },

    async signIn(email, password) {
      const company = get().company;
      if (!company) throw new Error('Choose a company first.');
      const res = await authApi.login(company.code, email, password);
      queryClient.clear();
      await applyAuth(res.tokens, res.session);
    },

    async signOut() {
      const { company } = get();
      const rt = await storage.getRefreshToken();
      if (rt && company) authApi.logout(rt, company.id).catch(() => undefined);
      await clearLocalSession();
    },

    /** Logs out AND removes every trace of the current company from screen, memory and disk. */
    async switchCompany() {
      const { company } = get();
      const rt = await storage.getRefreshToken();
      if (rt && company) authApi.logout(rt, company.id, 'switch').catch(() => undefined);
      accessToken = null;
      queryClient.clear();
      await storage.clearTenantData();
      await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]).catch(() => undefined);
      set({ session: null, company: null, offline: false });
    },

    updateSession(s) {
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
