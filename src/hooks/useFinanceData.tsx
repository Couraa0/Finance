import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  computeWalletBalances,
  getCategories,
  getGoalContributions,
  getRecurringRules,
  getSavingsGoals,
  getTransactions,
  getWallets,
} from '@/lib/finance-db';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';

export function useFinanceData() {
  const { user, pinStatus } = useFinanceAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;
  const enabled = pinStatus === 'unlocked' && Boolean(userId);
  const queryKey = ['rakha-finance-bundle', userId] as const;

  const query = useQuery({
    queryKey,
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      if (!userId) {
        return {
          wallets: [],
          categories: [],
          transactions: [],
          goals: [],
          contributions: [],
          recurringRules: [],
        };
      }

      const [wallets, categories, transactions, goals, contributions, recurringRules] =
        await Promise.all([
          getWallets(userId),
          getCategories(userId),
          getTransactions(userId),
          getSavingsGoals(userId),
          getGoalContributions(userId),
          getRecurringRules(userId),
        ]);

      return {
        wallets,
        categories,
        transactions,
        goals,
        contributions,
        recurringRules,
      };
    },
  });

  const wallets = query.data?.wallets ?? [];
  const categories = query.data?.categories ?? [];
  const transactions = query.data?.transactions ?? [];
  const goals = query.data?.goals ?? [];
  const contributions = query.data?.contributions ?? [];
  const recurringRules = query.data?.recurringRules ?? [];

  const walletsWithBalance = useMemo(
    () => computeWalletBalances(wallets, transactions),
    [wallets, transactions]
  );

  const activeWallets = useMemo(
    () => walletsWithBalance.filter((w) => !w.is_archived),
    [walletsWithBalance]
  );

  const totalNetBalance = useMemo(
    () => activeWallets.reduce((sum, w) => sum + w.current_balance, 0),
    [activeWallets]
  );

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ['rakha-peek-balance', userId] }),
    ]);
  };

  return {
    userId,
    wallets,
    walletsWithBalance,
    activeWallets,
    totalNetBalance,
    categories,
    transactions,
    goals,
    contributions,
    recurringRules,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    invalidateAll,
  };
}
