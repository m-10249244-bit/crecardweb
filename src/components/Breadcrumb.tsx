import React from 'react';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumb({ items, className = '' }: BreadcrumbProps) {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#141418]/65 ${className}`}
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const isHome = idx === 0;

          return (
            <li
              key={`${item.label}-${idx}`}
              className="inline-flex items-center gap-1.5 min-w-0"
            >
              {idx > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-[#141418]/40 shrink-0"
                />
              )}

              {isLast || !item.onClick ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={`inline-flex items-center gap-1 truncate max-w-[200px] sm:max-w-[320px] ${
                    isLast ? 'text-[#141418] font-medium' : 'text-[#141418]/65'
                  }`}
                >
                  {isHome && <Home className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="inline-flex items-center gap-1 text-[#141418]/70 hover:text-[#141418] hover:underline underline-offset-4 cursor-pointer bg-transparent border-0 p-0 truncate max-w-[180px] sm:max-w-[260px] transition-colors"
                >
                  {isHome && <Home className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
