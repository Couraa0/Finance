export interface AvatarPreset {
  id: string;
  label: string;
  src: string;
  color: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'boy', label: 'Rakha', src: '/assets/avatars/boy.svg', color: '#0284c7' },
  { id: 'girl', label: 'Sasa', src: '/assets/avatars/girl.svg', color: '#0ea5e9' },
  { id: 'cat', label: 'Mochi', src: '/assets/avatars/cat.svg', color: '#f97316' },
  { id: 'panda', label: 'Boba', src: '/assets/avatars/panda.svg', color: '#0369a1' },
  { id: 'bunny', label: 'Lumi', src: '/assets/avatars/bunny.svg', color: '#6366f1' },
  { id: 'shiba', label: 'Kobi', src: '/assets/avatars/shiba.svg', color: '#f59e0b' },
  { id: 'frog', label: 'Kero', src: '/assets/avatars/frog.svg', color: '#10b981' },
  { id: 'robot', label: 'Coura', src: '/assets/avatars/robot.svg', color: '#0284c7' },
];

export function resolveProfileAvatar(avatarKey?: string | null): AvatarPreset {
  if (avatarKey) {
    const found = AVATAR_PRESETS.find((a) => a.id === avatarKey);
    if (found) return found;
  }
  return AVATAR_PRESETS[0];
}
