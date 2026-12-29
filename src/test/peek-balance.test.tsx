import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { PinLockScreen } from '@/components/security/PinLockScreen';
import { LoginScreen } from '@/components/security/LoginScreen';
import { VaultLoadingScreen } from '@/components/security/VaultLoadingScreen';
import { OnboardingScreen } from '@/components/onboarding/OnboardingScreen';
import { AppFooter } from '@/components/common/AppFooter';
import { HomePage } from '@/pages/HomePage';
import { ConfirmProvider } from '@/components/common/ConfirmDialog';
import { getTimeGreetingID } from '@/lib/format';

const mockWallets = [
  {
    id: 'w1',
    name: 'Gaji BCA',
    wallet_type: 'salary' as const,
    initial_balance: 4_000_000,
    color: '#0284c7',
    icon: 'salary',
    is_archived: false,
    sort_order: 0,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'w2',
    name: 'GoPay',
    wallet_type: 'ewallet' as const,
    initial_balance: 500_000,
    color: '#10b981',
    icon: 'ewallet',
    is_archived: false,
    sort_order: 1,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'w3',
    name: 'Tabungan Darurat',
    wallet_type: 'savings' as const,
    initial_balance: 10_000_000,
    color: '#f59e0b',
    icon: 'savings',
    is_archived: true,
    sort_order: 2,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
];

const mockTransactions = [
  {
    id: 't1',
    type: 'expense' as const,
    amount: 250_000,
    wallet_id: 'w1',
    destination_wallet_id: null,
    category_id: null,
    merchant: 'Kopi',
    notes: null,
    occurred_at: '2026-12-29T06:00:00Z',
    created_at: '2026-12-29T06:00:00Z',
    updated_at: '2026-12-29T06:00:00Z',
  },
];

vi.mock('@/hooks/useFinanceAuth', () => ({
  useFinanceAuth: () => ({
    user: { id: 'u-rakha', email: 'rakha@example.com' },
    profile: { full_name: 'Rakha Syamputra', avatar_color: 'boy' },
    hideBalance: true,
    toggleHideBalance: vi.fn(),
    monthlyBudgetLimit: 5_000_000,
    setupPin: vi.fn(),
    unlockWithPin: vi.fn(),
    cooldownRemainingSec: 0,
    failedAttempts: 0,
    switchUser: vi.fn(),
    signIn: vi.fn(),
    savedAccounts: [],
    removeSavedAccount: vi.fn(),
  }),
}));

vi.mock('@/lib/finance-db', async () => {
  const actual = await vi.importActual<typeof import('@/lib/finance-db')>('@/lib/finance-db');
  return {
    ...actual,
    getWallets: vi.fn(async () => mockWallets),
    getTransactions: vi.fn(async () => mockTransactions),
  };
});

vi.mock('@/hooks/useFinanceData', () => ({
  useFinanceData: () => {
    const walletsWithBalance = [
      { ...mockWallets[0], current_balance: 3_750_000 },
      { ...mockWallets[1], current_balance: 500_000 },
      { ...mockWallets[2], current_balance: 10_000_000 },
    ];
    return {
      walletsWithBalance,
      activeWallets: walletsWithBalance.filter((w) => !w.is_archived),
      totalNetBalance: 4_250_000,
      categories: [],
      transactions: mockTransactions,
      goals: [],
      recurringRules: [],
      isLoading: false,
      invalidateAll: vi.fn(),
    };
  },
}));

describe('Default Hidden Balance, Compact Home Badge & Swipe-Down Intip Saldo', () => {
  it('opens Intip Saldo when swiping down on PinLockScreen (unlock mode) and shows real-time balances', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <PinLockScreen mode="unlock" />
      </QueryClientProvider>
    );

    expect(screen.getByText('Geser ke bawah untuk Intip Saldo')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Intip Saldo' })).not.toBeInTheDocument();

    // Simulate swipe down gesture on PIN screen (y: 100 -> 190, dy = 90px >= 54px)
    const root = screen.getByTestId('pin-lock-root');
    const topBar = screen.getByTestId('pin-top-bar');
    const profileStage = screen.getByTestId('pin-profile-stage');
    const pullCapsule = screen.getByTestId('peek-pull-capsule');

    // Top bar has z-30 above profile avatar stage z-10 so Intip Saldo pill is never covered by avatar image
    expect(topBar.className).toContain('z-30');
    expect(profileStage.className).toContain('z-10');

    fireEvent.touchStart(root, { touches: [{ clientX: 180, clientY: 100 }] });
    fireEvent.touchMove(root, { touches: [{ clientX: 182, clientY: 190 }] });

    // During pull-down, profile stage translates further down than the pull capsule so they never collide
    expect(screen.getByText('Lepas untuk Intip Saldo')).toBeInTheDocument();
    expect(pullCapsule.style.transform).toContain('translate3d');
    expect(profileStage.style.transform).toContain('translate3d');
    const capsuleY = Number(/translate3d\(0,\s*(\d+)px/.exec(pullCapsule.style.transform)?.[1] ?? 0);
    const profileY = Number(/translate3d\(0,\s*(\d+)px/.exec(profileStage.style.transform)?.[1] ?? 0);
    expect(profileY).toBeGreaterThan(capsuleY);

    fireEvent.touchEnd(root, { changedTouches: [{ clientX: 182, clientY: 190 }] });

    const dialog = await screen.findByRole('dialog', { name: 'Intip Saldo' });
    expect(dialog).toBeInTheDocument();

    // Outer pop-up card uses solid high-contrast bg-white (never transparent invalid bg-white/96)
    const sheet = screen.getByTestId('peek-balance-sheet');
    expect(sheet.className).toContain('bg-white');
    expect(sheet.className).not.toContain('bg-white/96');

    // Active wallets & net total (3.750.000 + 500.000 = 4.250.000) appear; excluded wallet hidden by default
    await waitFor(() => {
      expect(screen.getByText('Gaji BCA')).toBeInTheDocument();
      expect(screen.getByText('GoPay')).toBeInTheDocument();
      expect(screen.getByText(/4\.250\.000/)).toBeInTheDocument();
    });
    expect(screen.queryByText('Tabungan Darurat')).not.toBeInTheDocument();

    // Clicking "Lihat 1 Exclude" reveals excluded wallet
    fireEvent.click(screen.getByText('Lihat 1 Exclude'));
    expect(screen.getByText('Tabungan Darurat')).toBeInTheDocument();

    // Close Intip Saldo via close button
    fireEvent.click(screen.getByLabelText('Tutup Intip Saldo'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Intip Saldo' })).not.toBeInTheDocument();
    });
  });

  it('masks balance by default on HomePage and renders compact "2 Aktif · 1 Excl" badge', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ConfirmProvider>
          <HomePage onOpenTxModal={vi.fn()} onEditTransaction={vi.fn()} />
        </ConfirmProvider>
      </MemoryRouter>
    );

    // Balance is masked by default (Rp •••••••)
    expect(screen.getAllByText('Rp •••••••').length).toBeGreaterThan(0);
    // Compact active + excluded indicator
    expect(screen.getByText('2 Aktif · 1 Excl')).toBeInTheDocument();
    // Dynamic Indonesian time-of-day greeting instead of static "Hey"
    expect(screen.queryByText(/^Hey,/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /^(Pagi|Siang|Sore|Malam), Rakha$/
    );

    expect(getTimeGreetingID(new Date(2026, 11, 29, 7, 30))).toBe('Pagi');
    expect(getTimeGreetingID(new Date(2026, 11, 29, 12, 15))).toBe('Siang');
    expect(getTimeGreetingID(new Date(2026, 11, 29, 16, 45))).toBe('Sore');
    expect(getTimeGreetingID(new Date(2026, 11, 29, 21, 0))).toBe('Malam');
    expect(getTimeGreetingID(new Date(2026, 11, 29, 2, 10))).toBe('Malam');
  });

  it('renders a unified copyright-only footer without PIN encrypt text and auto-updates on year rollover', () => {
    vi.useFakeTimers();
    try {
      // 31 Desember 2026 pukul 23:59:55 waktu lokal
      vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 55));

      const { unmount: unmountLogin } = render(<LoginScreen />);
      const loginFooter = screen.getByTestId('app-footer');
      expect(loginFooter).toHaveTextContent('© 2026 M Rakha Syamputra');
      expect(loginFooter.textContent).not.toMatch(/SHA-256|Encrypt|PIN/i);
      unmountLogin();

      const { unmount: unmountVault } = render(<VaultLoadingScreen />);
      const vaultFooter = screen.getByTestId('app-footer');
      expect(vaultFooter).toHaveTextContent('© 2026 M Rakha Syamputra');
      expect(vaultFooter.textContent).not.toMatch(/SHA-256|Encrypt|PIN/i);
      unmountVault();

      const { unmount: unmountOnboarding } = render(<OnboardingScreen onComplete={vi.fn()} />);
      expect(screen.getByTestId('app-footer')).toHaveTextContent('© 2026 M Rakha Syamputra');
      unmountOnboarding();

      // Pergantian tahun otomatis tepat lewat tengah malam ke 1 Januari 2027 tanpa reload
      const { unmount: unmountFooter } = render(<AppFooter />);
      expect(screen.getByTestId('app-footer')).toHaveTextContent('© 2026 M Rakha Syamputra');

      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      expect(screen.getByTestId('app-footer')).toHaveTextContent('© 2027 M Rakha Syamputra');
      unmountFooter();
    } finally {
      vi.useRealTimers();
    }
  });
});
