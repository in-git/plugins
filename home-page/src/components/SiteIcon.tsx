import React, { useEffect, useState } from 'react';
import { extractDomain, getDeterministicColor, getInitialLabel } from '../utils/url';

interface SiteIconProps {
  title: string;
  url: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SiteIconProps['size']>, string> = {
  xs: 'w-5 h-5 rounded-md text-[10px]',
  sm: 'w-8 h-8 rounded-lg text-xs',
  md: 'w-12 h-12 rounded-2xl text-base',
  lg: 'w-14 h-14 rounded-2xl text-lg',
};

const IMG_SIZE_CLASSES: Record<NonNullable<SiteIconProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-5 h-5',
  md: 'w-7 h-7',
  lg: 'w-8 h-8',
};

export const SiteIcon: React.FC<SiteIconProps> = ({
  title,
  url,
  accentColor,
  size = 'md',
  className = '',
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
      className={`relative flex items-center justify-center shrink-0 overflow-hidden select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: imgLoaded && !imgFailed ? 'rgba(255, 255, 255, 0.94)' : bg }}
    >
      {!imgLoaded || imgFailed ? (
        <span className="font-semibold text-white tracking-tight leading-none">{initial}</span>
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
          className={`${IMG_SIZE_CLASSES[size]} object-contain transition-opacity duration-150 ${
            imgLoaded ? 'opacity-100' : 'opacity-0 absolute'
          }`}
        />
      )}
    </div>
  );
};
