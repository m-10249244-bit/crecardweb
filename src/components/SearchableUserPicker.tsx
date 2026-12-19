import React, { useMemo, useRef, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import type { UserProfile } from '../types/cre';

interface SearchableUserPickerProps {
  id?: string;
  ariaLabel?: string;
  users: UserProfile[];
  value: string;
  onChange: (uid: string) => void;
  allowClear?: boolean;
  emptyLabel?: string;
  placeholder?: string;
  compact?: boolean;
}

export function SearchableUserPicker({
  id,
  ariaLabel,
  users,
  value,
  onChange,
  allowClear = true,
  emptyLabel = 'All Users (Public Draw Pool)',
  placeholder = '搜索用户名字或邮箱...',
  compact = false,
}: SearchableUserPickerProps) {
  const [queryText, setQueryText] = useState('');
  const [open, setOpen] = useState(false);
  const blurTimerRef = useRef<number | null>(null);

  const selectedUser = useMemo(
    () => (value ? users.find((u) => u.uid === value) ?? null : null),
    [users, value]
  );

  const filteredUsers = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, queryText]);

  const handleSelect = (uid: string) => {
    if (blurTimerRef.current) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    onChange(uid);
    setQueryText('');
    setOpen(false);
  };

  return (
    <div className="relative w-full">
      {selectedUser && !open ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl bg-[#EAE2FF]/65 border border-[#141418]/25 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          }`}
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={ariaLabel || `Change user (${selectedUser.displayName})`}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0 text-[#6A57F2]" />
            <span className="font-semibold text-[#141418] truncate">
              {selectedUser.displayName}
            </span>
            {!compact && (
              <span className="text-[#141418]/60 truncate">
                ({selectedUser.email})
              </span>
            )}
          </button>
          {allowClear && (
            <button
              type="button"
              onClick={() => handleSelect('')}
              aria-label="Clear selected user"
              className="p-0.5 rounded-md hover:bg-white/70 text-[#141418]/75 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#141418]/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={id}
            type="text"
            aria-label={ariaLabel}
            value={queryText}
            onFocus={() => {
              if (blurTimerRef.current) {
                window.clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
              }
              setOpen(true);
            }}
            onBlur={() => {
              blurTimerRef.current = window.setTimeout(() => {
                setOpen(false);
              }, 160);
            }}
            onChange={(e) => {
              setQueryText(e.target.value);
              if (!open) setOpen(true);
            }}
            placeholder={selectedUser ? `${selectedUser.displayName} · ${placeholder}` : placeholder}
            className={`w-full pl-8 pr-7 rounded-xl bg-white border border-[#141418]/20 text-[#141418] ${
              compact ? 'py-1.5 text-xs' : 'py-2 text-xs'
            }`}
          />
          {(queryText || (allowClear && value)) && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setQueryText('');
                if (allowClear && value) handleSelect('');
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#141418]/50 hover:text-[#141418] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel || 'Search user results'}
          className="absolute left-0 right-0 z-30 mt-1 max-h-52 overflow-y-auto rounded-2xl bg-white border border-[#141418]/20 shadow-[0_12px_30px_rgba(20,20,24,0.14)] p-1.5 space-y-0.5"
        >
          {allowClear && (
            <button
              type="button"
              role="option"
              aria-selected={value === ''}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect('');
              }}
              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors ${
                value === ''
                  ? 'bg-[#E3F4FF] font-bold text-[#141418]'
                  : 'text-[#141418]/80 hover:bg-[#F5F8FB]'
              }`}
            >
              {emptyLabel}
            </button>
          )}

          {filteredUsers.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-[#141418]/55">
              找不到匹配用户
            </div>
          ) : (
            filteredUsers.map((u) => {
              const selected = u.uid === value;
              return (
                <button
                  key={u.uid}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(u.uid);
                  }}
                  className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#EAE2FF] font-bold text-[#141418]'
                      : 'hover:bg-[#F5F8FB] text-[#141418]'
                  }`}
                >
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{u.displayName}</span>
                    <span className="text-[#141418]/55 ml-1.5">{u.email}</span>
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F4F2EE] text-[#141418]/70 shrink-0">
                    {u.role}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
