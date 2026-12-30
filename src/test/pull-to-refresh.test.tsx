import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PullToRefresh } from '@/components/common/PullToRefresh';

describe('PullToRefresh high-contrast indicator & gesture', () => {
  it('renders a high-contrast white medallion backdrop without paint containment clipping', () => {
    render(
      <PullToRefresh onRefresh={vi.fn()}>
        <div>Konten Halaman</div>
      </PullToRefresh>
    );

    const medallion = screen.getByTestId('pull-refresh-medallion');
    expect(medallion).toBeInTheDocument();
    expect(medallion.className).toContain('bg-white');
    expect(medallion.className).toContain('rounded-full');

    const scaleStage = medallion.parentElement?.parentElement;
    expect(scaleStage?.getAttribute('style')).not.toContain('paint');
  });

  it('triggers onRefresh when pulled past trigger threshold and released', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh}>
        <div>Konten Halaman</div>
      </PullToRefresh>
    );

    const root = container.firstElementChild as HTMLElement;
    expect(root).toBeTruthy();

    fireEvent.touchStart(root, {
      touches: [{ clientX: 120, clientY: 40 }],
    });
    fireEvent.touchMove(root, {
      touches: [{ clientX: 120, clientY: 220 }],
    });
    fireEvent.touchEnd(root);

    await waitFor(() => {
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });
});
