import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_API_URL, TiffyApi } from './api';
import type { OrderRecord, Profile } from './types';

const KEYS = {
  profile: 'tiffy.profile.v1',
  latestOrder: 'tiffy.latestOrder.v1',
  apiUrl: 'tiffy.apiUrl.v1',
};

export const DEMO_PROFILE: Profile = {
  name: 'Aarav Sharma',
  hostelId: 'h1',
  hostelName: 'Kaveri Hostel',
  gate: 'North Gate',
  diet: 'any',
  spice: 'medium',
};

async function readKey(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeKey(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Secure storage can be unavailable (for example in a web preview); the
    // in-memory state still works for the current session.
  }
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  return trimmed || DEFAULT_API_URL;
}

interface SessionValue {
  api: TiffyApi;
  apiUrl: string;
  setApiUrl(url: string): Promise<void>;
  profile: Profile | null;
  saveProfile(profile: Profile): Promise<void>;
  clearProfile(): Promise<void>;
  latestOrder: OrderRecord | null;
  saveLatestOrder(order: OrderRecord | null): Promise<void>;
  ready: boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [storedUrl, storedProfile, storedOrder] = await Promise.all([
        readKey(KEYS.apiUrl),
        readKey(KEYS.profile),
        readKey(KEYS.latestOrder),
      ]);
      if (!alive) return;
      if (storedUrl) setApiUrlState(normalizeUrl(storedUrl));
      if (storedProfile) {
        try {
          setProfile(JSON.parse(storedProfile) as Profile);
        } catch {
          // ignore a corrupted profile and show onboarding again
        }
      }
      if (storedOrder) {
        try {
          setLatestOrder(JSON.parse(storedOrder) as OrderRecord);
        } catch {
          // ignore a corrupted cached pass
        }
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const setApiUrl = useCallback(async (url: string) => {
    const next = normalizeUrl(url);
    setApiUrlState(next);
    await writeKey(KEYS.apiUrl, next);
  }, []);

  const saveProfile = useCallback(async (next: Profile) => {
    setProfile(next);
    await writeKey(KEYS.profile, JSON.stringify(next));
  }, []);

  const clearProfile = useCallback(async () => {
    setProfile(null);
    setLatestOrder(null);
    await Promise.all([writeKey(KEYS.profile, null), writeKey(KEYS.latestOrder, null)]);
  }, []);

  const saveLatestOrder = useCallback(async (order: OrderRecord | null) => {
    setLatestOrder(order);
    await writeKey(KEYS.latestOrder, order ? JSON.stringify(order) : null);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      api: new TiffyApi(apiUrl),
      apiUrl,
      setApiUrl,
      profile,
      saveProfile,
      clearProfile,
      latestOrder,
      saveLatestOrder,
      ready,
    }),
    [apiUrl, setApiUrl, profile, saveProfile, clearProfile, latestOrder, saveLatestOrder, ready],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
