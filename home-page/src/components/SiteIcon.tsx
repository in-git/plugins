import React, { useEffect, useState } from 'react';
import { extractDomain, getDeterministicColor, getInitialLabel } from '../utils/url';

interface SiteIconProps {
  title: string;
  url: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  backgroundColor?: string;
  initialClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<SiteIconProps['size']>, string> = {
  xs: 'w-5 h-5 rounded-md',
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-[90%] h-[90%] rounded-2xl',
  lg: 'w-14 h-14 rounded-2xl',
};

// 回退首字母按容器宽度等比缩放，避免磁贴尺寸变化时文字比例失衡。
const INITIAL_TEXT_CLASSES: Record<NonNullable<SiteIconProps['size']>, string> = {
  xs: 'text-[50cqw]',
  sm: 'text-[38cqw]',
  md: 'text-[33cqw]',
  lg: 'text-[32cqw]',
};

// favicon 同样使用百分比，随图标容器等比缩放。
const IMG_SIZE_CLASSES: Record<NonNullable<SiteIconProps['size']>, string> = {
  xs: 'w-[70%] h-[70%]',
  sm: 'w-[62%] h-[62%]',
  md: 'w-[58%] h-[58%]',
  lg: 'w-[57%] h-[57%]',
};

export const SiteIcon: React.FC<SiteIconProps> = ({
  title,
  url,
  accentColor,
  size = 'md',
  className = '',
  backgroundColor,
  initialClassName = 'text-white',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [faviconIndex, setFaviconIndex] = useState(0);

  const domain = extractDomain(url);
  const bg = accentColor || getDeterministicColor(domain || title);
  const initial = getInitialLabel(title, url);
  const faviconSources = domain
    ? [
        `https://favicon.im/${encodeURIComponent(domain)}`,
        `https://api.xinac.net/icon/?url=${encodeURIComponent(domain)}`,
      ]
    : [];
  const faviconUrl = faviconSources[faviconIndex] ?? '';

  useEffect(() => {
    setFaviconIndex(0);
    setImgFailed(false);
    setImgLoaded(false);
  }, [domain]);

  const tryNextFavicon = () => {
    setImgLoaded(false);
    if (faviconIndex + 1 < faviconSources.length) {
      setFaviconIndex((prev) => prev + 1);
      return;
    }
    setImgFailed(true);
  };

  return (
    <div
      className={`@container relative flex items-center justify-center shrink-0 overflow-hidden select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{
        backgroundColor:
          backgroundColor ?? (imgLoaded && !imgFailed ? 'rgba(255, 255, 255, 0.94)' : bg),
      }}
    >
      {!imgLoaded || imgFailed ? (
        <span className={`font-semibold tracking-tight leading-none ${initialClassName} ${INITIAL_TEXT_CLASSES[size]}`}>
          {initial}
        </span>
      ) : null}

      {faviconUrl && !imgFailed && (
        <img
          key={faviconUrl}
          src={faviconUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth <= 1) {
              tryNextFavicon();
            } else {
              setImgLoaded(true);
            }
          }}
          onError={tryNextFavicon}
          className={`${IMG_SIZE_CLASSES[size]} rounded-[6px] object-contain transition-opacity duration-150 ${
            imgLoaded ? 'opacity-100' : 'opacity-0 absolute'
          }`}
        />
      )}
    </div>
  );
};
