// Device storage, split by sensitivity:
// - SecureStore (Keychain / Keystore): the refresh token.
// - expo-sqlite kv-store: non-secret cache (chosen company, last session for instant start).
// Everything tenant-related is wiped on logout / company switch via clearTenantData().
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';
import type { Company, Session } from './types';

const KEYS = {
  company: 'nexora.company',
  session: 'nexora.session',
  refresh: 'nexora.refresh_token',
} as const;

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await Storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const storage = {
  getCompany: () => readJson<Company>(KEYS.company),
  setCompany: (c: Company) => Storage.setItem(KEYS.company, JSON.stringify(c)),

  getSession: () => readJson<Session>(KEYS.session),
  setSession: (s: Session) => Storage.setItem(KEYS.session, JSON.stringify(s)),

  getRefreshToken: () => SecureStore.getItemAsync(KEYS.refresh).catch(() => null),
  setRefreshToken: (t: string) => SecureStore.setItemAsync(KEYS.refresh, t),

  /** Sign-out: forget the user, keep the remembered company. */
  async clearSession() {
    await Promise.all([
      SecureStore.deleteItemAsync(KEYS.refresh).catch(() => undefined),
      Storage.removeItem(KEYS.session),
    ]);
  },

  /** Company switch: nothing from the previous company stays on the device. */
  async clearTenantData() {
    await this.clearSession();
    await Storage.clear();
  },
};
