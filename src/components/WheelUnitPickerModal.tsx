"use client";

import React, { useEffect, useRef, useState } from "react";

export interface QuantifierOption {
  unit: string;
  en: string;
}

interface WheelUnitPickerModalProps {
  title?: string;
  options: QuantifierOption[];
  currentUnit: string;
  onSelect: (unit: string) => void;
  onClose: () => void;
}

const ITEM_HEIGHT = 44;

export default function WheelUnitPickerModal({
  title = "Select Quantifier",
  options,
  currentUnit,
  onSelect,
  onClose,
}: WheelUnitPickerModalProps) {
  const initialIdx = Math.max(
    0,
    options.findIndex((o) => o.unit.toLowerCase() === currentUnit.toLowerCase())
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(initialIdx);
  const [isClosing, setIsClosing] = useState<boolean>(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = initialIdx * ITEM_HEIGHT;
    }
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, [initialIdx]);

  const requestClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(onClose, 240);
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    if (clamped !== selectedIdx) {
      setSelectedIdx(clamped);
    }
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      if (!listRef.current) return;
      const finalIdx = Math.max(
        0,
        Math.min(options.length - 1, Math.round(listRef.current.scrollTop / ITEM_HEIGHT))
      );
      setSelectedIdx(finalIdx);
      listRef.current.scrollTo({ top: finalIdx * ITEM_HEIGHT, behavior: "smooth" });
    }, 90);
  };

  const scrollToIdx = (idx: number) => {
    setSelectedIdx(idx);
    listRef.current?.scrollTo({ top: idx * ITEM_HEIGHT, behavior: "smooth" });
  };

  const handleConfirm = () => {
    const chosen = options[selectedIdx];
    if (chosen) {
      onSelect(chosen.unit);
    } else {
      requestClose();
    }
  };

  return (
    <div
      data-testid="wheel-unit-picker"
      className={`absolute inset-0 z-[65] bg-black/45 backdrop-blur-xs flex flex-col justify-end overflow-hidden ${
        isClosing ? "animate-modal-backdrop-out" : "animate-modal-backdrop-in"
      }`}
      onClick={requestClose}
    >
      <div
        className={`w-full bg-[var(--zw-bg)] rounded-t-[30px] neo-raised px-4 pt-3 pb-6 flex flex-col gap-3 shadow-2xl ${
          isClosing ? "animate-modal-sheet-slide-out" : "animate-modal-sheet-bounce-in"
        }`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {/* Drag Handle */}
        <div className="w-10 h-1 neo-sunken rounded-full mx-auto" />

        {/* Top Action Bar (iOS Picker Style) */}
        <div className="flex items-center justify-between px-1">
          <button
            onClick={requestClose}
            className="px-2.5 py-1 rounded-xl text-xs font-bold text-muted hover:text-foreground cursor-pointer"
            type="button"
          >
            Cancel
          </button>
          <span className="text-xs font-extrabold text-foreground tracking-tight">
            {title}
          </span>
          <button
            data-testid="wheel-unit-confirm"
            onClick={handleConfirm}
            className="px-3.5 py-1.5 rounded-xl bg-[#004730] text-white text-xs font-extrabold shadow-xs active:scale-95 transition-all cursor-pointer"
            type="button"
          >
            Done
          </button>
        </div>

        {/* Apple-Style Scroll Wheel Drum */}
        <div className="relative h-[220px] w-full rounded-2xl neo-sunken overflow-hidden select-none">
          {/* Center Selection Highlight Band */}
          <div
            className="pointer-events-none absolute inset-x-2.5 top-1/2 -translate-y-1/2 rounded-xl bg-[#004730]/10 border-y border-[#004730]/25 z-10"
            style={{ height: `${ITEM_HEIGHT}px` }}
          />

          {/* Top & Bottom Depth Fade Masks */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[72px] z-20"
            style={{
              background:
                "linear-gradient(to bottom, var(--zw-bg) 10%, transparent 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[72px] z-20"
            style={{
              background:
                "linear-gradient(to top, var(--zw-bg) 10%, transparent 100%)",
            }}
          />

          {/* Scrollable Snap List */}
          <div
            ref={listRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto no-scrollbar snap-y snap-mandatory"
            style={{
              paddingTop: `${ITEM_HEIGHT * 2}px`,
              paddingBottom: `${ITEM_HEIGHT * 2}px`,
            }}
          >
            {options.map((opt, idx) => {
              const dist = Math.abs(idx - selectedIdx);
              const isActive = dist === 0;
              return (
                <button
                  key={opt.unit}
                  onClick={() => scrollToIdx(idx)}
                  type="button"
                  style={{ height: `${ITEM_HEIGHT}px` }}
                  className={`w-full snap-center flex items-center justify-center gap-2.5 px-4 transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "text-[#004730] font-black text-[15px] scale-100 opacity-100"
                      : dist === 1
                        ? "text-foreground/70 font-bold text-[13px] scale-95 opacity-65"
                        : "text-muted font-semibold text-[12px] scale-90 opacity-35"
                  }`}
                >
                  <span>{opt.unit}</span>
                  <span
                    className={`text-[11px] font-medium ${
                      isActive ? "text-[#006948]" : "text-muted"
                    }`}
                  >
                    {opt.en}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
