import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  PlusCircle,
  Receipt,
  Shield,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';

export const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  coffee: Coffee,
  car: Car,
  'shopping-bag': ShoppingBag,
  zap: Zap,
  sparkles: Sparkles,
  'heart-pulse': HeartPulse,
  'book-open': BookOpen,
  receipt: Receipt,
  briefcase: Briefcase,
  laptop: Laptop,
  gift: Gift,
  'trending-up': TrendingUp,
  'plus-circle': PlusCircle,
  home: Home,
  plane: Plane,
  gamepad: Gamepad2,
  shield: Shield,
  tag: Tag,
};

export const CATEGORY_ICON_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'utensils', label: 'Makan' },
  { id: 'coffee', label: 'Kopi' },
  { id: 'car', label: 'Transport' },
  { id: 'shopping-bag', label: 'Belanja' },
  { id: 'zap', label: 'Tagihan' },
  { id: 'sparkles', label: 'Hiburan' },
  { id: 'heart-pulse', label: 'Kesehatan' },
  { id: 'book-open', label: 'Edukasi' },
  { id: 'home', label: 'Rumah' },
  { id: 'plane', label: 'Travel' },
  { id: 'gamepad', label: 'Game' },
  { id: 'briefcase', label: 'Gaji' },
  { id: 'laptop', label: 'Kerja' },
  { id: 'gift', label: 'Hadiah' },
  { id: 'trending-up', label: 'Investasi' },
  { id: 'shield', label: 'Asuransi' },
  { id: 'receipt', label: 'Lainnya' },
  { id: 'tag', label: 'Umum' },
];

export const CATEGORY_COLOR_SWATCHES = [
  '#0284c7',
  '#0ea5e9',
  '#2563eb',
  '#059669',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#ef4444',
  '#64748b',
];

export function getCategoryIcon(iconKey?: string | null): LucideIcon {
  if (iconKey && CATEGORY_ICON_MAP[iconKey]) {
    return CATEGORY_ICON_MAP[iconKey];
  }
  return Tag;
}
