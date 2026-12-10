// Web build only (used for browser previews / responsive checks): the native
// storage.ts uses SecureStore + SQLite, which have no web equivalent without
// extra WASM setup. Same API, backed by localStorage. Phones never load this file.
import type { Company, Session } from './types';

const KEYS = {
  company: 'nexora.company',
  session: 'nexora.session',
  refresh: 'nexora.refresh_token',
} as const;

const ls = () => (typeof window !== 'undefined' ? window.localStorage : null);

function readJson<T>(key: string): T | null {
  try {
    const raw = ls()?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const storage = {
  getCompany: async () => readJson<Company>(KEYS.company),
  setCompany: async (c: Company) => ls()?.setItem(KEYS.company, JSON.stringify(c)),

  getSession: async () => readJson<Session>(KEYS.session),
  setSession: async (s: Session) => ls()?.setItem(KEYS.session, JSON.stringify(s)),

  getRefreshToken: async () => ls()?.getItem(KEYS.refresh) ?? null,
  setRefreshToken: async (t: string) => ls()?.setItem(KEYS.refresh, t),

  async clearSession() {
    ls()?.removeItem(KEYS.refresh);
    ls()?.removeItem(KEYS.session);
  },

  async clearTenantData() {
    Object.values(KEYS).forEach((k) => ls()?.removeItem(k));
  },
};
