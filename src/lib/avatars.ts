export interface AvatarPreset {
  id: string;
  label: string;
  src: string;
  color: string;
  tagline: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'cielo',
    label: 'Cielo',
    src: '/assets/avatars/cielo.jpg',
    color: '#2875fb',
    tagline: 'Sky Cloud',
  },
  {
    id: 'momo',
    label: 'Momo',
    src: '/assets/avatars/momo.jpg',
    color: '#1e3fb2',
    tagline: 'Fluffy Owl',
  },
  {
    id: 'bubu',
    label: 'Bubu',
    src: '/assets/avatars/bubu.jpg',
    color: '#8b5cf6',
    tagline: 'Dream Bear',
  },
  {
    id: 'coco',
    label: 'Coco',
    src: '/assets/avatars/coco.jpg',
    color: '#fb923c',
    tagline: 'Honey Bear',
  },
  {
    id: 'kero',
    label: 'Kero',
    src: '/assets/avatars/kero.jpg',
    color: '#10b981',
    tagline: 'Leaf Frog',
  },
  {
    id: 'minty',
    label: 'Minty',
    src: '/assets/avatars/minty.jpg',
    color: '#14b8a6',
    tagline: 'Vault Cloud',
  },
];

const LEGACY_AVATAR_MAP: Record<string, string> = {
  boy: 'cielo',
  rakha: 'cielo',
  panda: 'cielo',
  girl: 'momo',
  sasa: 'momo',
  robot: 'momo',
  bunny: 'bubu',
  cat: 'coco',
  shiba: 'coco',
  frog: 'kero',
};

export function resolveProfileAvatar(avatarKey?: string | null): AvatarPreset {
  if (avatarKey) {
    const mapped = LEGACY_AVATAR_MAP[avatarKey] || avatarKey;
    const found = AVATAR_PRESETS.find((a) => a.id === mapped);
    if (found) return found;
  }
  return AVATAR_PRESETS[0];
}
