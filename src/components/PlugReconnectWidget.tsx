import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Plug, RefreshCw, Wifi } from 'lucide-react';

interface PlugReconnectWidgetProps {
  title?: string;
  description?: string;
  onReconnect?: () => Promise<boolean> | boolean | void;
  compact?: boolean;
}

export function PlugReconnectWidget({
  title = 'Connection Unplugged',
  description = 'Your studio sync cable came loose. Click the plug below to snap it back in and restore live sync.',
  onReconnect,
  compact = false,
}: PlugReconnectWidgetProps) {
  const [pluggedIn, setPluggedIn] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const handlePlugIn = async () => {
    if (connecting) return;
    setConnecting(true);
    setPluggedIn(true);

    let success = true;
    try {
      const result = await onReconnect?.();
      if (result === false) {
        success = false;
      }
    } catch {
      success = false;
    }

    window.setTimeout(() => {
      setConnecting(false);
      if (!success) {
        setPluggedIn(false);
      }
    }, 650);
  };

  return (
    <div
      className={`rounded-3xl bg-[#FFFCF7] cre-outline cre-shadow overflow-hidden ${
        compact ? 'p-4' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Interactive Plug & Socket SVG Stage */}
        <button
          type="button"
          onClick={handlePlugIn}
          aria-label={pluggedIn ? 'Connected' : 'Plug cable back in to reconnect'}
          className="relative shrink-0 w-44 h-24 rounded-2xl bg-[#E3F4FF] cre-outline flex items-center justify-center cursor-pointer overflow-hidden group"
        >
          <svg
            width="160"
            height="76"
            viewBox="0 0 160 76"
            fill="none"
            className="overflow-visible"
          >
            {/* Outlet Socket on Right */}
            <rect
              x="114"
              y="18"
              width="34"
              height="40"
              rx="8"
              fill="#FFFFFF"
              stroke="#141418"
              strokeWidth="2.5"
            />
            <circle cx="126" cy="32" r="3" fill="#141418" />
            <circle cx="126" cy="44" r="3" fill="#141418" />
            <circle
              cx="138"
              cy="38"
              r="3.2"
              fill={pluggedIn ? '#25C77B' : '#FF5E5E'}
              stroke="#141418"
              strokeWidth="1.5"
            />

            {/* Loose Spark when Unplugged */}
            {!pluggedIn && (
              <motion.g
                animate={{ opacity: [0.25, 1, 0.25], scale: [0.9, 1.1, 0.9] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                stroke="#D6731E"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <line x1="94" y1="24" x2="100" y2="18" />
                <line x1="96" y1="38" x2="104" y2="38" />
                <line x1="94" y1="52" x2="100" y2="58" />
              </motion.g>
            )}

            {/* Animated Cable + Plug */}
            <motion.g
              initial={false}
              animate={{ x: pluggedIn ? 32 : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            >
              {/* Cord */}
              <path
                d="M-12 38 C 12 38, 18 46, 36 38"
                stroke="#141418"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Plug prongs */}
              <rect
                x="72"
                y="29"
                width="14"
                height="5"
                rx="2"
                fill="#FFD6E8"
                stroke="#141418"
                strokeWidth="2"
              />
              <rect
                x="72"
                y="42"
                width="14"
                height="5"
                rx="2"
                fill="#FFD6E8"
                stroke="#141418"
                strokeWidth="2"
              />
              {/* Plug grip */}
              <rect
                x="34"
                y="22"
                width="38"
                height="32"
                rx="8"
                fill={pluggedIn ? '#25C77B' : '#9CD8FF'}
                stroke="#141418"
                strokeWidth="2.5"
              />
              <line x1="46" y1="30" x2="46" y2="46" stroke="#141418" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="54" y1="30" x2="54" y2="46" stroke="#141418" strokeWidth="2.2" strokeLinecap="round" />
            </motion.g>
          </svg>
        </button>

        {/* Copy & Action */}
        <div className="flex-1 space-y-2 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141418]">
            {pluggedIn ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-[#119C72]" />
                <span>{connecting ? 'Plugging Back In...' : 'Plugged In & Synced'}</span>
              </>
            ) : (
              <>
                <Plug className="w-3.5 h-3.5 text-[#D6731E]" />
                <span>{title}</span>
              </>
            )}
          </div>

          <p className="text-xs sm:text-sm text-[#141418]/75 leading-relaxed">
            {description}
          </p>

          <button
            type="button"
            onClick={handlePlugIn}
            disabled={connecting}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl cre-outline cre-shadow-sm cre-btn-press text-xs sm:text-sm font-bold cursor-pointer ${
              pluggedIn ? 'bg-[#25C77B] text-white' : 'bg-[#FFD6E8] text-[#141418]'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${connecting ? 'animate-spin' : ''}`} />
            {pluggedIn ? 'Synced · Re-verify' : 'Plug Back In'}
          </button>
        </div>
      </div>
    </div>
  );
}
