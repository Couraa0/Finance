import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AVATAR_PRESETS,
  resolveProfileAvatar,
} from '@/lib/avatars';
import {
  ONBOARDING_STORAGE_KEY,
  OnboardingScreen,
  hasCompletedOnboarding,
  markOnboardingCompleted,
} from '@/components/onboarding/OnboardingScreen';

describe('3D Mascot Avatars & First-Time Onboarding Flow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('replaces Rakha & Sasa human avatars with 6 3D Mascot presets and maps legacy keys safely', () => {
    const labels = AVATAR_PRESETS.map((a) => a.label.toLowerCase());
    expect(labels).not.toContain('rakha');
    expect(labels).not.toContain('sasa');
    expect(AVATAR_PRESETS.map((a) => a.id)).toEqual([
      'cielo',
      'momo',
      'bubu',
      'coco',
      'kero',
      'minty',
    ]);

    // Legacy DB keys safely migrate to 3D mascots
    expect(resolveProfileAvatar('boy').id).toBe('cielo');
    expect(resolveProfileAvatar('rakha').id).toBe('cielo');
    expect(resolveProfileAvatar('girl').id).toBe('momo');
    expect(resolveProfileAvatar('sasa').id).toBe('momo');
  });

  it('displays multi-slide Onboarding on first access and persists completion flag', async () => {
    expect(hasCompletedOnboarding()).toBe(false);

    const onComplete = vi.fn(() => markOnboardingCompleted());
    render(<OnboardingScreen onComplete={onComplete} />);

    // Slide 1: RF-V1 Ready
    expect(screen.getByText('RF-V1 Ready')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Lanjut'));

    // Slide 2: Smart Tracker
    expect(await screen.findByText('Smart Tracker')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Lanjut'));

    // Slide 3: "You're all set!"
    expect(await screen.findByText("You're all set!")).toBeInTheDocument();
    fireEvent.click(screen.getByText('Mulai Sekarang'));

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
    expect(hasCompletedOnboarding()).toBe(true);
    expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1');
  });
});
