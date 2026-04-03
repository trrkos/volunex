import React from 'react';

export const SkeletonBox = ({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) => (
  <div className={`animate-pulse bg-gray-200 rounded ${className ?? ''}`} style={style} />
);

export const SkeletonText = ({
  lines = 1,
  className,
}: {
  lines?: number;
  className?: string;
}) => {
  const widths = ['w-full', 'w-4/5', 'w-3/5'];
  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      {Array.from({ length: lines }).map((_, index) => (
        <React.Fragment key={index}>
          <SkeletonBox className={`h-4 ${widths[index % widths.length]}`} />
        </React.Fragment>
      ))}
    </div>
  );
};

export const SkeletonCard = () => (
  <div className="bg-white rounded-[2rem] border border-stone-200 overflow-hidden p-4">
    <SkeletonBox className="h-40 w-full mb-4" />
    <SkeletonText lines={3} />
    <SkeletonBox className="h-10 w-28 mt-4" />
  </div>
);

export const SkeletonAvatar = ({
  size = 40,
  className,
}: {
  size?: number | string;
  className?: string;
}) => (
  <SkeletonBox
    className={`rounded-full ${className ?? ''}`}
    style={typeof size === 'number' ? { width: `${size}px`, height: `${size}px` } : { width: size, height: size }}
  />
);

export const SkeletonTable = ({
  rows = 5,
  cols = 4,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) => (
  <div className={`w-full ${className ?? ''}`}>
    <div className="space-y-3">
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, col) => (
          <React.Fragment key={`head-${col}`}>
            <SkeletonBox className="h-4" />
          </React.Fragment>
        ))}
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, col) => (
            <React.Fragment key={`${row}-${col}`}>
              <SkeletonBox className="h-8" />
            </React.Fragment>
          ))}
        </div>
      ))}
    </div>
  </div>
);
