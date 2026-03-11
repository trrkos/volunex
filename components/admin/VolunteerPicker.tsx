import React, { useMemo, useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, User } from 'lucide-react';
import { useAppStore } from '../../store';
import { UserRole } from '../../types';
import { cn } from '../../utils/cn';

export interface VolunteerPickerProps {
  value: string | null;
  onSelect: (userId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export const VolunteerPicker: React.FC<VolunteerPickerProps> = ({
  value,
  onSelect,
  placeholder = 'Выберите волонтёра',
  disabled = false,
  className,
}) => {
  const users = useAppStore((s) => s.users);
  const volunteers = useMemo(
    () => users.filter((u) => u.role === UserRole.VOLUNTEER).sort((a, b) => a.name.localeCompare(b.name)),
    [users],
  );
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return volunteers;
    return volunteers.filter(
      (u) =>
        u.name.toLowerCase().includes(query) ||
        (u.city ?? '').toLowerCase().includes(query) ||
        u.id.toLowerCase().includes(query),
    );
  }, [volunteers, q]);

  const selected = useMemo(() => volunteers.find((u) => u.id === value), [volunteers, value]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex items-center gap-3 w-full min-w-[220px] rounded-2xl border border-stone-200 bg-white px-4 py-3 text-left transition-colors',
          open && 'border-stone-400 ring-2 ring-stone-200',
          disabled && 'opacity-60 cursor-not-allowed',
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={placeholder}
      >
        {selected ? (
          <>
            <div className="w-9 h-9 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center shrink-0 overflow-hidden">
              {selected.avatar ? (
                <img src={selected.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <User size={18} className="text-stone-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-stone-900 truncate">{selected.name}</div>
              <div className="text-xs text-stone-500 truncate">{selected.city ?? '—'}</div>
            </div>
          </>
        ) : (
          <span className="text-stone-500 text-sm">{placeholder}</span>
        )}
        <ChevronDown size={18} className={cn('text-stone-400 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden">
          <div className="p-2 border-b border-stone-100">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Поиск по имени, городу..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-stone-300 focus:border-stone-300"
                autoFocus
              />
            </div>
          </div>
          <ul
            className="max-h-56 overflow-y-auto custom-scrollbar py-2"
            role="listbox"
          >
            {filtered.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-stone-500">Нет волонтёров</li>
            ) : (
              filtered.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === u.id}
                    onClick={() => {
                      onSelect(u.id);
                      setOpen(false);
                      setQ('');
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-stone-50 transition-colors',
                      value === u.id && 'bg-violet-50 hover:bg-violet-50',
                    )}
                  >
                    <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center shrink-0 overflow-hidden">
                      {u.avatar ? (
                        <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User size={14} className="text-stone-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-stone-900 truncate">{u.name}</div>
                      <div className="text-xs text-stone-500 truncate">{u.city ?? '—'}</div>
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
