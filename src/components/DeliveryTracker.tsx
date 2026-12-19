import React from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { WarehouseItemStatus } from '../types/cre';
import { getDeliveryStepIndex } from '../utils/drawLogic';

interface DeliveryTrackerProps {
  status: WarehouseItemStatus;
  trackingNumber?: string;
  compact?: boolean;
}

const DELIVERY_STEPS = [
  { label: 'Order Placed', sub: 'Prize queued' },
  { label: 'Packing', sub: 'Protective sleeve' },
  { label: 'On the Way', sub: 'Courier transit' },
  { label: 'Delivered', sub: 'Signed & safe' },
];

export function DeliveryTracker({
  status,
  trackingNumber,
  compact = false,
}: DeliveryTrackerProps) {
  const activeStep = Math.min(3, Math.max(0, getDeliveryStepIndex(status)));
  const progressPct = (activeStep / (DELIVERY_STEPS.length - 1)) * 100;

  return (
    <div
      className={`rounded-2xl bg-[#FFFCF7] cre-outline ${
        compact ? 'p-3' : 'p-4 sm:p-5'
      } space-y-3`}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#141418]">
          Delivery Progress · {DELIVERY_STEPS[activeStep].label}
        </span>
        {trackingNumber && (
          <span className="text-[#141418]/70 font-mono truncate max-w-[160px]">
            #{trackingNumber}
          </span>
        )}
      </div>

      {/* Animated Road & Truck Track */}
      <div className="relative pt-7 pb-1">
        {/* Moving SVG Delivery Truck Positioned at Current Step */}
        <motion.div
          initial={false}
          animate={{ left: `${progressPct}%` }}
          transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          className="absolute top-0 -translate-x-1/2 z-20 pointer-events-none"
          aria-hidden="true"
        >
          <motion.svg
            width="42"
            height="26"
            viewBox="0 0 42 26"
            fill="none"
            animate={
              activeStep === 2
                ? { y: [0, -1.5, 0], x: [0, 1.5, 0] }
                : { y: 0, x: 0 }
            }
            transition={{ repeat: activeStep === 2 ? Infinity : 0, duration: 0.7 }}
          >
            {/* Speed lines when in transit */}
            {activeStep === 2 && (
              <g stroke="#3C8EC9" strokeWidth="1.6" strokeLinecap="round">
                <line x1="1" y1="9" x2="5" y2="9" />
                <line x1="0" y1="13" x2="4" y2="13" />
              </g>
            )}
            {/* Cargo box */}
            <rect
              x="6"
              y="4"
              width="20"
              height="14"
              rx="3"
              fill="#9CD8FF"
              stroke="#141418"
              strokeWidth="2"
            />
            {/* CRE emblem on truck */}
            <path d="M12 11h8M16 8v6" stroke="#141418" strokeWidth="1.6" strokeLinecap="round" />
            {/* Cab */}
            <path
              d="M26 8h7.5c1.4 0 2.6.8 3.2 2l1.8 3.6c.3.6.5 1.3.5 2V18H26V8Z"
              fill="#FFD6E8"
              stroke="#141418"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Window */}
            <path
              d="M28.5 10.5h4.2l1.4 2.8h-5.6v-2.8Z"
              fill="#FFFCF7"
              stroke="#141418"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Wheels */}
            <circle cx="13" cy="19.5" r="3.2" fill="#FFFCF7" stroke="#141418" strokeWidth="2" />
            <circle cx="33" cy="19.5" r="3.2" fill="#FFFCF7" stroke="#141418" strokeWidth="2" />
          </motion.svg>
        </motion.div>

        {/* Base Track */}
        <div className="relative h-2.5 rounded-full bg-[#EAE7E1] border-[1.5px] border-[#141418] overflow-hidden">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 180, damping: 22 }}
            className="h-full bg-gradient-to-r from-[#9CD8FF] via-[#FFD6E8] to-[#25C77B]"
          />
        </div>

        {/* Step Nodes */}
        <div className="mt-2.5 grid grid-cols-4 gap-1">
          {DELIVERY_STEPS.map((step, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;
            return (
              <div key={step.label} className="flex flex-col items-center text-center">
                <div
                  className={`w-5 h-5 rounded-full border-[1.5px] border-[#141418] flex items-center justify-center text-[10px] font-bold ${
                    done
                      ? 'bg-[#25C77B] text-white'
                      : current
                        ? 'bg-[#9CD8FF] text-[#141418]'
                        : 'bg-white text-[#141418]/45'
                  }`}
                >
                  {done ? <Check className="w-3 h-3" /> : idx + 1}
                </div>
                <span
                  className={`mt-1 text-[10px] leading-tight ${
                    current ? 'font-bold text-[#141418]' : 'text-[#141418]/65'
                  }`}
                >
                  {step.label}
                </span>
                {!compact && (
                  <span className="text-[9px] text-[#141418]/50 leading-tight">
                    {step.sub}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
