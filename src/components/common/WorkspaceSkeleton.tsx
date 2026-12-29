interface WorkspaceSkeletonProps {
  pathname: string;
}

export function WorkspaceSkeleton({ pathname }: WorkspaceSkeletonProps) {
  if (pathname.startsWith('/reports')) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat analitik">
        <div className="flex items-center justify-between gap-2">
          <div className="finora-skeleton h-10 w-44 rounded-full" />
          <div className="flex gap-1.5">
            <div className="finora-skeleton h-9 w-16 rounded-full" />
            <div className="finora-skeleton h-9 w-9 rounded-full" />
          </div>
        </div>

        <div className="finora-card rounded-[26px] p-4 space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <div className="finora-skeleton h-3 w-32 rounded-full" />
              <div className="finora-skeleton h-7 w-44 rounded-xl" />
            </div>
            <div className="finora-skeleton h-8 w-28 rounded-full" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="finora-skeleton h-14 rounded-2xl" />
            <div className="finora-skeleton h-14 rounded-2xl" />
            <div className="finora-skeleton h-14 rounded-2xl" />
          </div>
          <div className="finora-skeleton h-44 w-full rounded-2xl" />
        </div>

        <div className="finora-skeleton h-36 w-full rounded-[24px]" />
      </div>
    );
  }

  if (pathname.startsWith('/goals')) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat target tabungan">
        <div className="finora-skeleton h-44 w-full rounded-[28px]" />
        <div className="finora-skeleton h-10 w-full rounded-2xl" />
        {[0, 1].map((i) => (
          <div key={i} className="finora-card rounded-[24px] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="finora-skeleton w-11 h-11 rounded-2xl" />
                <div className="space-y-2">
                  <div className="finora-skeleton h-3.5 w-32 rounded-full" />
                  <div className="finora-skeleton h-3 w-24 rounded-full" />
                </div>
              </div>
              <div className="finora-skeleton h-6 w-12 rounded-full" />
            </div>
            <div className="finora-skeleton h-2.5 w-full rounded-full" />
            <div className="grid grid-cols-2 gap-2">
              <div className="finora-skeleton h-10 rounded-xl" />
              <div className="finora-skeleton h-10 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (pathname.startsWith('/transactions')) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat transaksi">
        <div className="finora-card rounded-[26px] p-3.5 space-y-3">
          <div className="flex gap-2">
            <div className="finora-skeleton h-10 flex-1 rounded-full" />
            <div className="finora-skeleton h-10 w-16 rounded-full" />
          </div>
          <div className="finora-skeleton h-10 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-2">
            <div className="finora-skeleton h-9 rounded-2xl" />
            <div className="finora-skeleton h-9 rounded-2xl" />
          </div>
        </div>

        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="finora-card rounded-[22px] p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="finora-skeleton w-10 h-10 rounded-2xl" />
                <div className="space-y-2">
                  <div className="finora-skeleton h-3.5 w-32 rounded-full" />
                  <div className="finora-skeleton h-2.5 w-24 rounded-full" />
                </div>
              </div>
              <div className="finora-skeleton h-4 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: Home & Settings luxury dashboard skeleton
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat beranda keuangan">
      {/* Hero Balance Card Skeleton */}
      <div className="finora-blue-card rounded-[30px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="h-6 w-40 rounded-full bg-white/20 animate-pulse" />
          <div className="h-6 w-20 rounded-full bg-white/20 animate-pulse" />
        </div>
        <div className="space-y-2.5">
          <div className="h-3 w-28 rounded-full bg-white/25 animate-pulse" />
          <div className="h-9 w-52 rounded-xl bg-white/30 animate-pulse" />
          <div className="flex gap-2">
            <div className="h-5 w-28 rounded-full bg-white/20 animate-pulse" />
            <div className="h-5 w-24 rounded-full bg-white/15 animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15">
          <div className="h-14 rounded-2xl bg-white/15 animate-pulse" />
          <div className="h-14 rounded-2xl bg-white/15 animate-pulse" />
          <div className="h-14 rounded-2xl bg-white/15 animate-pulse" />
        </div>
      </div>

      {/* 4 Quick Action Medallions Dock */}
      <div className="finora-card rounded-[28px] p-3 grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="py-2 px-1 flex flex-col items-center gap-2">
            <div className="finora-skeleton w-12 h-12 rounded-full" />
            <div className="finora-skeleton h-3 w-12 rounded-full" />
          </div>
        ))}
      </div>

      {/* 2x2 Quick Overview */}
      <div className="grid grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="finora-card rounded-[22px] p-3.5 space-y-2.5">
            <div className="finora-skeleton h-5 w-20 rounded-lg" />
            <div className="finora-skeleton h-5 w-28 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Recent Transactions */}
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="finora-card rounded-[22px] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="finora-skeleton w-10 h-10 rounded-2xl" />
              <div className="space-y-2">
                <div className="finora-skeleton h-3.5 w-32 rounded-full" />
                <div className="finora-skeleton h-2.5 w-24 rounded-full" />
              </div>
            </div>
            <div className="finora-skeleton h-4 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
