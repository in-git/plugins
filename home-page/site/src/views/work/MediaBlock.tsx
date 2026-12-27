import { cn } from '@/lib/utils';
import type { MediaTone } from '@/types/content';

interface MediaBlockProps {
  label: string;
  tone?: MediaTone;
  className?: string;
}

export function MediaBlock({ label, tone = 'blue', className }: MediaBlockProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('work-block', `work-block-${tone}`, className)}
    />
  );
}
