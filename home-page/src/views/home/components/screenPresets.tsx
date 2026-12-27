import React from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Cloud,
  Code,
  Coffee,
  Compass,
  Film,
  Folder,
  Gamepad2,
  Globe,
  Heart,
  Home,
  Layers,
  Lightbulb,
  Monitor,
  Music,
  Palette,
  Rocket,
  Settings,
  Shield,
  Star,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DEFAULT_SCREEN_ICON = 'monitor';

type IconComponent = React.ComponentType<{
  className?: string;
  style?: React.CSSProperties;
  fill?: string;
}>;

export const SCREEN_ICON_OPTIONS: Array<{ id: string; Icon: IconComponent }> = [
  { id: 'monitor', Icon: Monitor },
  { id: 'briefcase', Icon: Briefcase },
  { id: 'gamepad', Icon: Gamepad2 },
  { id: 'book-open', Icon: BookOpen },
  { id: 'palette', Icon: Palette },
  { id: 'wrench', Icon: Wrench },
  { id: 'rocket', Icon: Rocket },
  { id: 'star', Icon: Star },
  { id: 'globe', Icon: Globe },
  { id: 'music', Icon: Music },
  { id: 'home', Icon: Home },
  { id: 'folder', Icon: Folder },
  { id: 'cloud', Icon: Cloud },
  { id: 'calendar', Icon: Calendar },
  { id: 'heart', Icon: Heart },
  { id: 'bell', Icon: Bell },
  { id: 'settings', Icon: Settings },
  { id: 'lightbulb', Icon: Lightbulb },
  { id: 'code', Icon: Code },
  { id: 'layers', Icon: Layers },
  { id: 'compass', Icon: Compass },
  { id: 'film', Icon: Film },
  { id: 'shield', Icon: Shield },
  { id: 'coffee', Icon: Coffee },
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
  isLightSurface?: boolean;
  className?: string;
  color?: string;
}> = ({ icon, isLightSurface = false, className, color }) => {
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
  const iconColor =
    color ??
    (isLightSurface
      ? 'var(--app-accent)'
      : 'color-mix(in srgb, var(--app-accent) 76%, white)');
  return (
    <Icon
      className={cn('h-4 w-4 shrink-0', className)}
      style={{ color: iconColor }}
      fill="currentColor"
    />
  );
};
