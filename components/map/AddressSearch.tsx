import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, X, Loader2 } from 'lucide-react';
import {
  searchAddress,
  type GeocodingResult,
} from '../../services/geocodingService';
import { useDebounce } from '../../hooks/useDebounce';

interface AddressSearchProps {
  onSelect: (result: GeocodingResult) => void;
}

export function AddressSearch({ onSelect }: AddressSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, 400);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 3) {
      setResults([]);
      setOpen(false);
      return;
    }
    setLoading(true);
    searchAddress(debouncedQuery).then((res) => {
      setResults(res);
      setLoading(false);
      setOpen(res.length > 0);
    });
  }, [debouncedQuery]);

  const handleSelect = (result: GeocodingResult) => {
    setQuery(result.name || (result.displayName.split(',')[0]?.trim() ?? ''));
    setOpen(false);
    setResults([]);
    onSelect(result);
  };

  const clear = () => {
    setQuery('');
    setResults([]);
    setOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-2 bg-white rounded-xl border border-gray-200 shadow-sm px-3 py-2 focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-indigo-400 transition-all">
        {loading ? (
          <Loader2
            size={15}
            className="text-gray-400 animate-spin flex-shrink-0"
          />
        ) : (
          <Search size={15} className="text-gray-400 flex-shrink-0" />
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Перейти к адресу или району..."
          className="block flex-1 min-w-0 border-0 bg-transparent p-0 text-sm text-gray-700 placeholder-gray-400 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 focus-visible:outline-none"
          aria-label="Поиск адреса на карте"
        />
        {query && (
          <button
            type="button"
            onClick={clear}
            className="text-gray-300 hover:text-gray-500 transition-colors"
            aria-label="Очистить"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {open && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50"
          >
            {results.map((result, i) => (
              <button
                key={`${result.lat}-${result.lng}-${i}`}
                type="button"
                onClick={() => handleSelect(result)}
                className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-indigo-50 transition-colors border-b border-gray-50 last:border-0"
              >
                <MapPin
                  size={13}
                  className="text-indigo-400 mt-0.5 flex-shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {result.name || result.displayName.split(',')[0]}
                  </p>
                  <p className="text-xs text-gray-400 truncate">
                    {result.displayName}
                  </p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
