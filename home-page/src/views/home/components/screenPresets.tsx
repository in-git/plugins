import React from 'react';
import {
  BookOpen,
  Briefcase,
  Gamepad2,
  Globe,
  Monitor,
  Music,
  Palette,
  Rocket,
  Star,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DEFAULT_SCREEN_ICON = 'monitor';
export const DEFAULT_SCREEN_TINT = '#3b82f6';

export const SCREEN_TINTS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];

type IconComponent = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;

export const SCREEN_ICON_OPTIONS: Array<{ id: string; label: string; Icon: IconComponent }> = [
  { id: 'monitor', label: '显示器', Icon: Monitor },
  { id: 'briefcase', label: '工作', Icon: Briefcase },
  { id: 'gamepad', label: '游戏', Icon: Gamepad2 },
  { id: 'book-open', label: '学习', Icon: BookOpen },
  { id: 'palette', label: '灵感', Icon: Palette },
  { id: 'wrench', label: '工具', Icon: Wrench },
  { id: 'rocket', label: '效率', Icon: Rocket },
  { id: 'star', label: '收藏', Icon: Star },
  { id: 'globe', label: '浏览', Icon: Globe },
  { id: 'music', label: '音乐', Icon: Music },
];

const ICON_MAP = new Map(SCREEN_ICON_OPTIONS.map((option) => [option.id, option.Icon]));

// 兼容旧版本以 emoji 存储的分屏图标
const LEGACY_EMOJI_MAP: Record<string, string> = {
  '🖥️': 'monitor',
  '🖥': 'monitor',
  '💼': 'briefcase',
  '🎮': 'gamepad',
  '📚': 'book-open',
  '🎨': 'palette',
  '🔧': 'wrench',
  '🚀': 'rocket',
  '⭐': 'star',
  '🌐': 'globe',
  '🎵': 'music',
};

const IMAGE_ICON_PATTERN = /^(data:image\/|https?:\/\/|\/)/i;

export const isImageScreenIcon = (icon: string) => IMAGE_ICON_PATTERN.test(icon);

export function normalizeScreenIcon(icon: string | undefined): string {
  if (!icon) return DEFAULT_SCREEN_ICON;
  if (isImageScreenIcon(icon)) return icon;
  if (ICON_MAP.has(icon)) return icon;
  return LEGACY_EMOJI_MAP[icon] ?? DEFAULT_SCREEN_ICON;
}

export const ScreenIcon: React.FC<{
  icon: string;
  tint?: string;
  isLightSurface?: boolean;
  className?: string;
}> = ({ icon, tint = DEFAULT_SCREEN_TINT, isLightSurface = false, className }) => {
  if (isImageScreenIcon(icon)) {
    return (
      <img
        src={icon}
        alt=""
        className={cn('h-4 w-4 shrink-0 rounded-[5px] object-cover', className)}
      />
    );
  }
  const Icon = ICON_MAP.get(icon) ?? Monitor;
  const color = isLightSurface ? tint : `color-mix(in srgb, ${tint} 76%, white)`;
  return <Icon className={cn('h-4 w-4 shrink-0', className)} style={{ color }} />;
};
