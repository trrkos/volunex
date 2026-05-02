import React from 'react';

/**
 * Название бренда с акцентом на последней букве (например Добр**о**, Dobr**o**).
 */
export const BrandMark: React.FC<{ name: string; className?: string }> = ({ name, className = '' }) => {
  if (!name) return null;
  if (name.length < 2) {
    return <span className={className}>{name}</span>;
  }
  return (
    <span className={className}>
      {name.slice(0, -1)}
      <span className="text-emerald-500">{name.slice(-1)}</span>
    </span>
  );
};
