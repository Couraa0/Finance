import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'sonner';
import { FinanceAuthProvider, useFinanceAuth } from '@/hooks/useFinanceAuth';
import { useFinanceData } from '@/hooks/useFinanceData';
import { LoginScreen } from '@/components/security/LoginScreen';
import { PinLockScreen } from '@/components/security/PinLockScreen';
import { TableMissingCard } from '@/components/security/TableMissingCard';
import { AppShell } from '@/components/layout/AppShell';
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal';
import { HomePage } from '@/pages/HomePage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { GoalsPage } from '@/pages/GoalsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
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

  if (pinStatus === 'checking') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#f0f7ff] dark:bg-slate-950 text-sky-600">
        <Loader2 size={28} className="animate-spin" />
        <p className="text-xs font-bold text-slate-500">Memuat Rakha Finance...</p>
      </div>
    );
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
  const { activeWallets, categories, invalidateAll } = useFinanceData();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialType, setTxInitialType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);

  const openNewTx = (type: TransactionType = 'expense') => {
    setEditingTx(null);
    setTxInitialType(type);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setTxInitialType(tx.type);
    setTxModalOpen(true);
  };

  return (
    <>
      <AppShell onQuickAdd={() => openNewTx('expense')}>
        <Routes>
          <Route path="/" element={<HomePage onOpenTxModal={openNewTx} />} />
          <Route
            path="/transactions"
            element={<TransactionsPage onEditTransaction={openEditTx} />}
          />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <TransactionFormModal
        open={txModalOpen}
        initialType={txInitialType}
        editingTx={editingTx}
        wallets={activeWallets}
        categories={categories}
        onClose={() => setTxModalOpen(false)}
        onSaved={invalidateAll}
      />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <FinanceAuthProvider>
          <FinanceGate />
          <Toaster position="top-center" richColors />
        </FinanceAuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
