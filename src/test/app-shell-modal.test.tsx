import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { SwipeDismissModal } from '@/components/common/SwipeDismissModal';

vi.mock('@/hooks/useFinanceAuth', () => ({
  useFinanceAuth: () => ({
    profile: { full_name: 'Rakha Syamputra', avatar_color: 'blue' },
    user: { id: 'u1', email: 'rakha@example.com' },
    lockNow: vi.fn(),
  }),
}));

describe('AppShell quick-add FAB & SwipeDismissModal portal stacking', () => {
  it('shows the quick-add (+) button ONLY on Home (/) and hides it on all other menus', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell onQuickAdd={vi.fn()}>
          <div>Konten Beranda</div>
        </AppShell>
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Catat Transaksi Baru')).toBeInTheDocument();
    unmount();

    for (const route of ['/reports', '/goals', '/transactions', '/settings', '/settings/wallets']) {
      const view = render(
        <MemoryRouter initialEntries={[route]}>
          <AppShell onQuickAdd={vi.fn()}>
            <div>Konten {route}</div>
          </AppShell>
        </MemoryRouter>
      );

      expect(screen.queryByLabelText('Catat Transaksi Baru')).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('auto-hides the quick-add (+) button on Home while a pop-up modal is open and portals the modal to document.body above the bottom bar', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <MemoryRouter initialEntries={['/']}>
          <AppShell onQuickAdd={vi.fn()} onRefresh={vi.fn()}>
            <div data-testid="page-container">
              <button type="button" onClick={() => setOpen(true)}>
                Buka Edit Modal
              </button>
              {open && (
                <SwipeDismissModal onClose={() => setOpen(false)}>
                  <div>Isi Form Edit</div>
                </SwipeDismissModal>
              )}
            </div>
          </AppShell>
        </MemoryRouter>
      );
    }

    render(<Harness />);

    expect(screen.getByLabelText('Catat Transaksi Baru')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Buka Edit Modal'));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    // Portaled directly to document.body (escapes PullToRefresh & page containers)
    expect(dialog.parentElement).toBe(document.body);
    expect(screen.getByTestId('page-container').contains(dialog)).toBe(false);
    expect(dialog.className).toContain('z-[70]');
    expect(document.body.style.overflow).toBe('hidden');

    // Quick-add FAB auto-hides when modal opens
    await waitFor(() => {
      expect(screen.queryByLabelText('Catat Transaksi Baru')).not.toBeInTheDocument();
    });

    // Escape closes the modal and restores body scroll & Home FAB
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Catat Transaksi Baru')).toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe('');
  });
});
