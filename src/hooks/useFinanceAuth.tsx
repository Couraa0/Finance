import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  generateSalt,
  getPinCooldownSeconds,
  hashPin,
  isValidPinFormat,
  verifyPin,
} from '@/lib/crypto';
import {
  getFinanceSettings,
  getOrCreateFinanceProfile,
  isTableMissingError,
  updateFinanceProfile,
  upsertFinanceSettings,
} from '@/lib/finance-db';
import { getAppTheme, normalizeThemePreference } from '@/lib/themes';
import type {
  FinanceProfile,
  FinanceSettings,
  SavedQuickAccount,
  ThemePreference,
} from '@/types/finance';

export type PinGateStatus =
  | 'checking'
  | 'unauthenticated'
  | 'needs-setup'
  | 'locked'
  | 'unlocked'
  | 'table-missing';

interface LockAttemptState {
  failedCount: number;
  cooldownUntil: number;
}

const SAVED_ACCOUNTS_KEY = 'rakha_finance_saved_accounts';

function attemptStorageKey(userId?: string | null): string {
  return userId ? `rakha_finance_pin_guard_${userId}` : 'rakha_finance_pin_guard';
}

function readAttemptState(userId?: string | null): LockAttemptState {
  try {
    const raw = localStorage.getItem(attemptStorageKey(userId));
    if (!raw) return { failedCount: 0, cooldownUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<LockAttemptState>;
    const failedCount = Math.max(0, Math.floor(Number(parsed.failedCount) || 0));
    const cooldownUntil = Math.max(0, Number(parsed.cooldownUntil) || 0);
    // Jika masa cooldown sudah lewat, bersihkan timestamp cooldown namun pertahankan
    // failedCount agar eskalasi cooldown (3x: 30d, 4x: 60d, 5x+: 24j) tetap berlanjut
    // hingga user memasukkan PIN yang benar.
    if (cooldownUntil > 0 && cooldownUntil <= Date.now()) {
      const updated = { failedCount, cooldownUntil: 0 };
      localStorage.setItem(attemptStorageKey(userId), JSON.stringify(updated));
      return updated;
    }
    return { failedCount, cooldownUntil };
  } catch {
    return { failedCount: 0, cooldownUntil: 0 };
  }
}

function writeAttemptState(userId: string | null | undefined, state: LockAttemptState): void {
  try {
    localStorage.setItem(attemptStorageKey(userId), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function readSavedAccounts(): SavedQuickAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedQuickAccount[]) : [];
  } catch {
    return [];
  }
}

function saveQuickAccount(profile: FinanceProfile): SavedQuickAccount[] {
  if (!profile.email) return readSavedAccounts();
  const curr = readSavedAccounts().filter((a) => a.id !== profile.id);
  const next: SavedQuickAccount[] = [
    {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      avatarColor: profile.avatar_color || '#0284c7',
      lastUsedAt: new Date().toISOString(),
    },
    ...curr,
  ].slice(0, 6);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

interface FinanceAuthContextValue {
  user: User | null;
  profile: FinanceProfile | null;
  settings: FinanceSettings | null;
  savedAccounts: SavedQuickAccount[];
  removeSavedAccount: (id: string) => void;
  pinStatus: PinGateStatus;
  hideBalance: boolean;
  setHideBalance: (val: boolean) => void;
  toggleHideBalance: () => void;
  theme: ThemePreference;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  monthlyBudgetLimit: number;
  setMonthlyBudgetLimit: (amount: number) => Promise<void>;
  autoLockMinutes: number;
  setAutoLockMinutes: (mins: number) => Promise<void>;
  failedAttempts: number;
  cooldownRemainingSec: number;
  signIn: (email: string, password: string) => Promise<void>;
  shouldRedirectHome: boolean;
  clearRedirectHome: () => void;
  switchUser: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<FinanceProfile, 'full_name' | 'avatar_color'>>) => Promise<void>;
  setupPin: (newPin: string) => Promise<void>;
  unlockWithPin: (candidatePin: string) => Promise<boolean>;
  changePin: (oldPin: string, newPin: string) => Promise<{ ok: boolean; error?: string }>;
  lockNow: () => void;
  reloadSettings: () => Promise<void>;
}

const FinanceAuthContext = createContext<FinanceAuthContextValue | null>(null);

export function FinanceAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FinanceProfile | null>(null);
  const [settings, setSettings] = useState<FinanceSettings | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedQuickAccount[]>(() =>
    readSavedAccounts()
  );
  const [pinStatus, setPinStatus] = useState<PinGateStatus>('checking');
  const [hideBalance, setHideBalance] = useState(true);
  const [theme, setTheme] = useState<ThemePreference>(() => {
    return normalizeThemePreference(localStorage.getItem('rakha_finance_color_theme'));
  });
  const [monthlyBudgetLimit, setMonthlyBudgetState] = useState<number>(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const idleTimerRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);
  const pinStatusRef = useRef<PinGateStatus>('checking');
  const justSignedInRef = useRef(false);
  const [shouldRedirectHome, setShouldRedirectHome] = useState(false);

  useEffect(() => {
    pinStatusRef.current = pinStatus;
  }, [pinStatus]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark');
    root.setAttribute('data-theme', theme);
    localStorage.setItem('rakha_finance_color_theme', theme);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getAppTheme(theme).primaryHex);
    }
  }, [theme]);

  useEffect(() => {
    const current = Date.now();
    setNowMs(current);
    if (cooldownUntil <= current) return;

    const tick = () => {
      const t = Date.now();
      setNowMs(t);
      if (t >= cooldownUntil) {
        setCooldownUntil(0);
      }
    };

    const timer = window.setInterval(tick, 500);
    const onResume = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', tick);
    };
  }, [cooldownUntil]);

  const cooldownRemainingSec = Math.max(0, Math.ceil((cooldownUntil - nowMs) / 1000));

  const loadUserSessionData = useCallback(async (currentUser: User | null) => {
    if (!isSupabaseConfigured || !currentUser) {
      loadedUserIdRef.current = null;
      setProfile(null);
      setSettings(null);
      setFailedAttempts(0);
      setCooldownUntil(0);
      setPinStatus('unauthenticated');
      return;
    }

    // Jangan re-lock sesi jika TOKEN_REFRESHED datang saat user yang sama sedang aktif (unlocked)
    if (
      loadedUserIdRef.current === currentUser.id &&
      pinStatusRef.current === 'unlocked'
    ) {
      return;
    }

    loadedUserIdRef.current = currentUser.id;
    const guard = readAttemptState(currentUser.id);
    setFailedAttempts(guard.failedCount);
    setCooldownUntil(guard.cooldownUntil);
    setPinStatus('checking');

    try {
      const [userProfile, userSettings] = await Promise.all([
        getOrCreateFinanceProfile(currentUser),
        getFinanceSettings(currentUser.id),
      ]);

      setProfile(userProfile);
      setSavedAccounts(saveQuickAccount(userProfile));

      if (!userSettings || !userSettings.pin_hash || !userSettings.pin_salt) {
        setSettings(userSettings);
        setHideBalance(true);
        setPinStatus('needs-setup');
      } else {
        setSettings(userSettings);
        // Selalu sembunyikan saldo secara default saat pertama membuka sesi / aplikasi
        setHideBalance(true);
        const localBudgetRaw = localStorage.getItem(`rakha_finance_monthly_budget_${currentUser.id}`);
        if (typeof userSettings.monthly_budget_limit === 'number' && userSettings.monthly_budget_limit >= 0) {
          setMonthlyBudgetState(userSettings.monthly_budget_limit);
        } else if (localBudgetRaw !== null) {
          setMonthlyBudgetState(Math.max(0, Number(localBudgetRaw) || 0));
        }
        const userLocalTheme = localStorage.getItem(`rakha_finance_color_theme_${currentUser.id}`);
        if (userLocalTheme) {
          setTheme(normalizeThemePreference(userLocalTheme));
        } else if (
          userSettings.theme &&
          ['blue', 'green', 'black', 'pink'].includes(userSettings.theme)
        ) {
          setTheme(normalizeThemePreference(userSettings.theme));
        }
        // Jika baru saja login pakai email + password, langsung masuk ke Home Page!
        if (justSignedInRef.current) {
          justSignedInRef.current = false;
          writeAttemptState(currentUser.id, { failedCount: 0, cooldownUntil: 0 });
          setFailedAttempts(0);
          setCooldownUntil(0);
          setShouldRedirectHome(true);
          setPinStatus('unlocked');
        } else {
          setPinStatus('locked');
        }
      }
    } catch (err) {
      if (isTableMissingError(err)) {
        setPinStatus('table-missing');
      } else {
        setPinStatus('needs-setup');
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const u = data.session?.user ?? null;
      setUser(u);
      void loadUserSessionData(u);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (event === 'TOKEN_REFRESHED' && u && loadedUserIdRef.current === u.id) {
        return;
      }
      void loadUserSessionData(u);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserSessionData]);

  const autoLockMinutes = settings?.auto_lock_minutes ?? 5;

  const lockNow = useCallback(() => {
    if (settings?.pin_hash) {
      setHideBalance(true);
      setPinStatus('locked');
    }
  }, [settings?.pin_hash]);

  useEffect(() => {
    if (pinStatus !== 'unlocked' || autoLockMinutes <= 0) return;

    const resetIdle = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        lockNow();
      }, autoLockMinutes * 60 * 1000);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current) {
        const awayMs = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (awayMs >= autoLockMinutes * 60 * 1000) {
          lockNow();
        } else {
          resetIdle();
        }
      }
    };

    resetIdle();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pinStatus, autoLockMinutes, lockNow]);

  const signIn = async (email: string, password: string) => {
    justSignedInRef.current = true;
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        justSignedInRef.current = false;
        throw error;
      }
    } catch (err) {
      justSignedInRef.current = false;
      throw err;
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    loadedUserIdRef.current = null;
    setProfile(null);
    setSettings(null);
    setPinStatus('unauthenticated');
  };

  const switchUser = async () => {
    await signOut();
  };

  const removeSavedAccount = (id: string) => {
    const next = savedAccounts.filter((a) => a.id !== id);
    setSavedAccounts(next);
    try {
      localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const updateProfile = async (
    updates: Partial<Pick<FinanceProfile, 'full_name' | 'avatar_color'>>
  ) => {
    if (!user) return;
    const updated = await updateFinanceProfile(user.id, updates);
    setProfile(updated);
    setSavedAccounts(saveQuickAccount(updated));
  };

  const persistSettingsSafe = async (
    targetUserId: string,
    payload: Omit<FinanceSettings, 'user_id' | 'updated_at'>
  ): Promise<FinanceSettings> => {
    try {
      return await upsertFinanceSettings(targetUserId, payload);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = (err as { message?: string })?.message || '';
      const safePayload = { ...payload };
      if (code === '42703' || msg.includes('monthly_budget_limit')) {
        delete safePayload.monthly_budget_limit;
        return upsertFinanceSettings(targetUserId, safePayload);
      }
      // Fallback jika DB user masih memakai check constraint lama ('light'/'dark'/'system')
      if (code === '23514') {
        delete safePayload.monthly_budget_limit;
        return upsertFinanceSettings(targetUserId, {
          ...safePayload,
          theme: 'light' as unknown as ThemePreference,
        });
      }
      throw err;
    }
  };

  const setupPin = async (newPin: string) => {
    if (!user) throw new Error('User belum terdeteksi.');
    if (!isValidPinFormat(newPin)) {
      throw new Error('PIN harus terdiri dari 6 digit angka.');
    }
    const salt = generateSalt();
    const hash = await hashPin(newPin, salt);
    const saved = await persistSettingsSafe(user.id, {
      pin_hash: hash,
      pin_salt: salt,
      auto_lock_minutes: settings?.auto_lock_minutes ?? 5,
      currency: 'IDR',
      theme,
      hide_balance_default: true,
    });
    setSettings(saved);
    writeAttemptState(user.id, { failedCount: 0, cooldownUntil: 0 });
    setFailedAttempts(0);
    setCooldownUntil(0);
    justSignedInRef.current = false;
    setShouldRedirectHome(true);
    setPinStatus('unlocked');
  };

  const unlockWithPin = async (candidatePin: string): Promise<boolean> => {
    if (!settings || !user) return false;
    const guard = readAttemptState(user.id);
    const now = Date.now();
    if (cooldownRemainingSec > 0 || cooldownUntil > now || guard.cooldownUntil > now) {
      return false;
    }

    const ok = await verifyPin(candidatePin, settings.pin_hash, settings.pin_salt);
    if (ok) {
      writeAttemptState(user.id, { failedCount: 0, cooldownUntil: 0 });
      setFailedAttempts(0);
      setCooldownUntil(0);
      setShouldRedirectHome(true);
      setPinStatus('unlocked');
      return true;
    }

    const nextFailed = Math.max(failedAttempts, guard.failedCount) + 1;
    const lockSeconds = getPinCooldownSeconds(nextFailed);
    const finishedAt = Date.now();
    const nextCooldown = lockSeconds > 0 ? finishedAt + lockSeconds * 1000 : 0;

    writeAttemptState(user.id, { failedCount: nextFailed, cooldownUntil: nextCooldown });
    setFailedAttempts(nextFailed);
    setCooldownUntil(nextCooldown);
    setNowMs(finishedAt);
    return false;
  };

  const changePin = async (
    oldPin: string,
    newPin: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!settings || !user) return { ok: false, error: 'Pengaturan keamanan belum siap.' };
    if (!isValidPinFormat(oldPin) || !isValidPinFormat(newPin)) {
      return { ok: false, error: 'PIN wajib 6 digit angka.' };
    }
    const validOld = await verifyPin(oldPin, settings.pin_hash, settings.pin_salt);
    if (!validOld) {
      return { ok: false, error: 'PIN lama tidak sesuai.' };
    }
    if (oldPin === newPin) {
      return { ok: false, error: 'PIN baru tidak boleh sama dengan PIN lama.' };
    }
    const salt = generateSalt();
    const hash = await hashPin(newPin, salt);
    const updated = await persistSettingsSafe(user.id, {
      pin_hash: hash,
      pin_salt: salt,
      auto_lock_minutes: settings.auto_lock_minutes,
      currency: settings.currency,
      theme,
      hide_balance_default: true,
    });
    setSettings(updated);
    writeAttemptState(user.id, { failedCount: 0, cooldownUntil: 0 });
    setFailedAttempts(0);
    setCooldownUntil(0);
    return { ok: true };
  };

  const setThemePreference = async (pref: ThemePreference) => {
    const normalized = normalizeThemePreference(pref);
    setTheme(normalized);
    if (user) {
      localStorage.setItem(`rakha_finance_color_theme_${user.id}`, normalized);
    }
    if (!settings || !user) return;
    const updated = await persistSettingsSafe(user.id, {
      pin_hash: settings.pin_hash,
      pin_salt: settings.pin_salt,
      auto_lock_minutes: settings.auto_lock_minutes,
      currency: settings.currency,
      theme: normalized,
      hide_balance_default: true,
    });
    setSettings(updated);
  };

  const setAutoLockMinutes = async (mins: number) => {
    if (!settings || !user) return;
    const updated = await persistSettingsSafe(user.id, {
      pin_hash: settings.pin_hash,
      pin_salt: settings.pin_salt,
      auto_lock_minutes: mins,
      currency: settings.currency,
      theme,
      monthly_budget_limit: monthlyBudgetLimit,
      hide_balance_default: true,
    });
    setSettings(updated);
  };

  const setMonthlyBudgetLimit = async (amount: number) => {
    const clean = Math.max(0, Math.round(Number(amount) || 0));
    setMonthlyBudgetState(clean);
    if (!user) return;
    localStorage.setItem(`rakha_finance_monthly_budget_${user.id}`, String(clean));
    if (!settings) return;
    const updated = await persistSettingsSafe(user.id, {
      pin_hash: settings.pin_hash,
      pin_salt: settings.pin_salt,
      auto_lock_minutes: settings.auto_lock_minutes,
      currency: settings.currency,
      theme,
      monthly_budget_limit: clean,
      hide_balance_default: true,
    });
    setSettings(updated);
  };

  return (
    <FinanceAuthContext.Provider
      value={{
        user,
        profile,
        settings,
        savedAccounts,
        removeSavedAccount,
        pinStatus,
        hideBalance,
        setHideBalance,
        toggleHideBalance: () => setHideBalance((prev) => !prev),
        theme,
        setThemePreference,
        monthlyBudgetLimit,
        setMonthlyBudgetLimit,
        autoLockMinutes,
        setAutoLockMinutes,
        failedAttempts,
        cooldownRemainingSec,
        signIn,
        shouldRedirectHome,
        clearRedirectHome: () => setShouldRedirectHome(false),
        switchUser,
        signOut,
        updateProfile,
        setupPin,
        unlockWithPin,
        changePin,
        lockNow,
        reloadSettings: () => loadUserSessionData(user),
      }}
    >
      {children}
    </FinanceAuthContext.Provider>
  );
}

export function useFinanceAuth() {
  const ctx = useContext(FinanceAuthContext);
  if (!ctx) throw new Error('useFinanceAuth must be used inside FinanceAuthProvider');
  return ctx;
}
