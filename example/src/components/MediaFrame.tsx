import React, { useState } from 'react';
import { Layers } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}

export function MediaFrame({ src, alt, className = '', imgClassName = '' }: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#0B0D12] ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#0B0F19] via-[#0F172A] to-[#06070A] text-slate-400">
          <Layers className="w-8 h-8 text-[#165DFF]/70" aria-hidden="true" />
          <span className="text-xs tracking-wide">{alt}</span>
        </div>
      )}
    </div>
  );
}
