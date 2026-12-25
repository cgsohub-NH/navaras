import { useState } from 'react';
import { Layers } from 'lucide-react';
import { resolveMediaAsset } from '../lib/constants';

interface MediaFrameProps {
  assetKey?: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  overlayClassName?: string;
  priority?: boolean;
}

export function MediaFrame({
  assetKey,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
  overlayClassName = '',
  priority = false,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const src = resolveMediaAsset(assetKey);

  return (
    <div className={`relative overflow-hidden bg-[#0B1020] ${aspectClass} ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-[#0B1020] via-[#1C1A42] to-[#0E3148] flex flex-col items-center justify-center p-6 text-center">
          <Layers className="w-7 h-7 text-[#00D4FF]/80 mb-2" />
          <span className="text-xs font-medium text-slate-200 line-clamp-2 max-w-[200px]">{alt}</span>
        </div>
      )}
      {overlayClassName && <div className={overlayClassName} />}
    </div>
  );
}
