import Image from 'next/image';
import { asset } from '@/lib/paths';
import { cn } from '@/lib/utils';
import type { MediaTone } from '@/types/content';

interface MediaBlockProps {
  label: string;
  tone?: MediaTone;
  image?: string;
  imageSizes?: string;
  className?: string;
}

export function MediaBlock({
  label,
  tone = 'blue',
  image,
  imageSizes = '100vw',
  className,
}: MediaBlockProps) {
  return (
    <div role="img" aria-label={label} className={cn('work-block', `work-block-${tone}`, className)}>
      {image ? (
        <Image
          src={asset(image)}
          alt=""
          fill
          sizes={imageSizes}
          className="work-block-image"
        />
      ) : null}
    </div>
  );
}
