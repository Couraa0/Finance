import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { ConfirmProvider } from '@/components/common/ConfirmDialog';
import { WorkspaceSkeleton } from '@/components/common/WorkspaceSkeleton';
import { FinanceAuthProvider, useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { LoginScreen } from '@/components/security/LoginScreen';
import { PinLockScreen } from '@/components/security/PinLockScreen';
import { TableMissingCard } from '@/components/security/TableMissingCard';
import { VaultLoadingScreen } from '@/components/security/VaultLoadingScreen';
import {
  OnboardingScreen,
  hasCompletedOnboarding,
  markOnboardingCompleted,
} from '@/components/onboarding/OnboardingScreen';
import { AppShell } from '@/components/layout/AppShell';
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal';
import {
  ReceiptCameraModal,
  type CapturedReceiptPayload,
} from '@/components/transactions/ReceiptCameraModal';
import { HomePage } from '@/pages/HomePage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { GoalsPage } from '@/pages/GoalsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SettingsProfilePage } from '@/pages/settings/SettingsProfilePage';
import { SettingsAppearancePage } from '@/pages/settings/SettingsAppearancePage';
import { SettingsWalletsPage } from '@/pages/settings/SettingsWalletsPage';
import { SettingsBudgetPage } from '@/pages/settings/SettingsBudgetPage';
import { SettingsRecurringPage } from '@/pages/settings/SettingsRecurringPage';
import { SettingsShortcutsPage } from '@/pages/settings/SettingsShortcutsPage';
import { SettingsSecurityPage } from '@/pages/settings/SettingsSecurityPage';
import type { FinanceTransaction, TransactionType } from '@/types/finance';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FinanceGate() {
  const { pinStatus, reloadSettings } = useFinanceAuth();
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !hasCompletedOnboarding()
  );

  useEffect(() => {
    const handleReplay = () => setShowOnboarding(true);
    window.addEventListener('rf:open-onboarding', handleReplay);
    return () => window.removeEventListener('rf:open-onboarding', handleReplay);
  }, []);

  if (showOnboarding) {
    return (
      <OnboardingScreen
        onComplete={() => {
          markOnboardingCompleted();
          setShowOnboarding(false);
        }}
      />
    );
  }

  if (pinStatus === 'checking') {
    return <VaultLoadingScreen />;
  }

  if (pinStatus === 'unauthenticated') {
    return <LoginScreen />;
  }

  if (pinStatus === 'table-missing') {
    return <TableMissingCard onRetry={() => void reloadSettings()} />;
  }

  if (pinStatus === 'needs-setup') {
    return <PinLockScreen mode="setup" />;
  }

  if (pinStatus === 'locked') {
    return <PinLockScreen mode="unlock" />;
  }

  return <UnlockedWorkspace />;
}

function UnlockedWorkspace() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { shouldRedirectHome, clearRedirectHome } = useFinanceAuth();
  const { walletsWithBalance, categories, isLoading, invalidateAll } = useFinanceData();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialType, setTxInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedReceipt, setCapturedReceipt] = useState<CapturedReceiptPayload | null>(null);

  useEffect(() => {
    if (!shouldRedirectHome) return;
    navigate('/', { replace: true });
    clearRedirectHome();
  }, [shouldRedirectHome, clearRedirectHome, navigate]);

  const openNewTx = (type: TransactionType = 'expense') => {
    setEditingTx(null);
    setCapturedReceipt(null);
    setTxInitialType(type);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setCapturedReceipt(null);
    setTxInitialType(tx.type);
    setTxModalOpen(true);
  };

  const handleReceiptCaptured = (payload: CapturedReceiptPayload) => {
    setCameraOpen(false);
    setEditingTx(null);
    setTxInitialType('expense');
    setCapturedReceipt(payload);
    setTxModalOpen(true);
  };

  return (
    <>
      <AppShell
        onQuickAdd={() => openNewTx('expense')}
        onRefresh={invalidateAll}
      >
        {isLoading ? (
          <WorkspaceSkeleton pathname={pathname} />
        ) : (
          <Routes>
            <Route
              path="/"
              element={<HomePage onOpenTxModal={openNewTx} onEditTransaction={openEditTx} />}
            />
            <Route
              path="/transactions"
              element={<TransactionsPage onEditTransaction={openEditTx} />}
            />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/profile" element={<SettingsProfilePage />} />
            <Route path="/settings/appearance" element={<SettingsAppearancePage />} />
            <Route path="/settings/wallets" element={<SettingsWalletsPage />} />
            <Route path="/settings/budget" element={<SettingsBudgetPage />} />
            <Route path="/settings/recurring" element={<SettingsRecurringPage />} />
            <Route path="/settings/shortcuts" element={<SettingsShortcutsPage />} />
            <Route path="/settings/security" element={<SettingsSecurityPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </AppShell>

      <TransactionFormModal
        open={txModalOpen}
        initialType={txInitialType}
        editingTx={editingTx}
        initialReceipt={capturedReceipt}
        wallets={walletsWithBalance}
        categories={categories}
        onClose={() => {
          setTxModalOpen(false);
          setCapturedReceipt(null);
        }}
        onSaved={invalidateAll}
        onOpenLiveCamera={() => setCameraOpen(true)}
      />

      <ReceiptCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleReceiptCaptured}
      />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <FinanceAuthProvider>
          <ConfirmProvider>
            <FinanceGate />
            <Toaster position="top-center" richColors />
          </ConfirmProvider>
        </FinanceAuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
