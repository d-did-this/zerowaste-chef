"use client";

import React, { useState } from "react";
import WheelUnitPickerModal from "@/components/WheelUnitPickerModal";

export interface BatchScanItem {
  id: string;
  imageUrl: string;
  status: "queued" | "analyzing" | "ready" | "error";
  decision: "pending" | "approved" | "skipped";
  name: string;
  nameMalay: string;
  category: string;
  emoji: string;
  confidence: number;
  engineUsed: string;
  quantity: number;
  unit: string;
  culinaryNote: string;
}

interface BatchReviewModalProps {
  items: BatchScanItem[];
  onUpdateItem: (id: string, patch: Partial<BatchScanItem>) => void;
  onRecheckGemini: (id: string) => Promise<void>;
  onFinishBatch: (approvedItems: BatchScanItem[]) => void;
  onClose: () => void;
  quantifierList: Array<{ unit: string; en: string }>;
}

export default function BatchReviewModal({
  items,
  onUpdateItem,
  onRecheckGemini,
  onFinishBatch,
  onClose,
  quantifierList,
}: BatchReviewModalProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [stepDir, setStepDir] = useState<"next" | "prev">("next");
  const [isUnitWheelOpen, setIsUnitWheelOpen] = useState(false);
  const [isRecheckingId, setIsRecheckingId] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  const safeIdx = Math.min(currentIdx, Math.max(0, items.length - 1));
  const current = items[safeIdx];

  const approvedCount = items.filter((i) => i.decision === "approved").length;

  const requestClose = () => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(onClose, 300);
  };

  const goTo = (idx: number) => {
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    if (clamped === safeIdx) return;
    setStepDir(clamped > safeIdx ? "next" : "prev");
    setIsUnitWheelOpen(false);
    setCurrentIdx(clamped);
  };

  const handleDecision = (decision: "approved" | "skipped") => {
    if (!current) return;
    onUpdateItem(current.id, { decision });
    setIsUnitWheelOpen(false);

    if (safeIdx < items.length - 1) {
      setStepDir("next");
      setCurrentIdx(safeIdx + 1);
    } else {
      const finalApproved = items
        .map((it) => (it.id === current.id ? { ...it, decision } : it))
        .filter((it) => it.decision === "approved");
      onFinishBatch(finalApproved);
    }
  };

  const handleRecheck = async () => {
    if (!current || isRecheckingId) return;
    setIsRecheckingId(current.id);
    try {
      await onRecheckGemini(current.id);
    } finally {
      setIsRecheckingId(null);
    }
  };

  if (!current) return null;

  const isAnalyzing =
    current.status === "queued" || current.status === "analyzing" || isRecheckingId === current.id;

  return (
    <div
      className={`absolute inset-0 z-[35] bg-black/45 backdrop-blur-xs flex flex-col justify-end pb-[74px] overflow-hidden ${
        isClosing ? "animate-modal-backdrop-out" : "animate-modal-backdrop-in"
      }`}
      onClick={requestClose}
    >
      <div
        className={`relative w-full h-[94%] bg-[var(--zw-bg)] rounded-t-[34px] neo-raised flex flex-col overflow-hidden shadow-2xl ${
          isClosing ? "animate-modal-sheet-slide-out" : "animate-modal-sheet-bounce-in"
        }`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Verify Batch Scans"
      >
        {/* Top Header: Counter + Step Pills + Quick Save */}
        <header className="px-4 pt-3 pb-2 shrink-0">
          <div className="w-10 h-1 neo-sunken rounded-full mx-auto mb-2" />

          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-foreground tracking-tight">
                Verify Batch ({safeIdx + 1} of {items.length})
              </h2>
              <p className="text-[10px] font-semibold text-[#006948]">
                Tap any text to edit directly · Swipe or tap Next
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {approvedCount > 0 && safeIdx < items.length - 1 && (
                <button
                  onClick={() =>
                    onFinishBatch(items.filter((i) => i.decision === "approved"))
                  }
                  className="px-2.5 py-1 rounded-full bg-[#004730] text-white text-[10px] font-extrabold cursor-pointer active:scale-95"
                  type="button"
                >
                  Save {approvedCount} Now
                </button>
              )}
              <button
                onClick={requestClose}
                className="w-8 h-8 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
                type="button"
                aria-label="Close Batch Review"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
          </div>

          {/* Step Dots Pill Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2">
            {items.map((it, idx) => {
              const isCurr = idx === safeIdx;
              const pillCls = isCurr
                ? "bg-[#004730] text-white px-3"
                : it.decision === "approved"
                  ? "bg-emerald-200/80 text-[#004730]"
                  : it.decision === "skipped"
                    ? "bg-rose-200/70 text-rose-700"
                    : "neo-sunken text-[#64748B]";
              return (
                <button
                  key={it.id}
                  onClick={() => goTo(idx)}
                  className={`h-6 min-w-[26px] px-2 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center gap-1 shrink-0 transition-all cursor-pointer ${pillCls}`}
                  type="button"
                >
                  <span>{idx + 1}</span>
                  {it.decision === "approved" && (
                    <span className="material-symbols-outlined" style={{ fontSize: "10px" }}>
                      check
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Sleek Single-Scan Style Verification Card */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-1.5 flex flex-col gap-3">
          <div
            key={`batch-card-${current.id}-${safeIdx}`}
            className={`flex flex-col gap-3 ${
              stepDir === "next" ? "animate-step-next" : "animate-step-prev"
            }`}
          >
            {/* 1. Large Centered Hero Photo */}
            <div className="relative w-full h-52 sm:h-56 rounded-3xl neo-sunken p-1.5 overflow-hidden bg-[#dbe1e8] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.imageUrl}
                alt={current.name}
                className="w-full h-full object-cover rounded-[20px]"
              />

              {/* Top-left Engine & Confidence Pill */}
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-md text-white text-[9.5px] font-extrabold border border-white/15 shadow-sm">
                {isAnalyzing
                  ? "Analyzing..."
                  : current.status === "error"
                    ? "Needs Review"
                    : `${current.engineUsed} · ${current.confidence}%`}
              </span>

              {/* Bottom-right Emoji Badge */}
              <span className="absolute bottom-3 right-3 w-10 h-10 rounded-2xl bg-white/95 shadow-md flex items-center justify-center text-2xl">
                {current.emoji}
              </span>

              {/* Semi-Transparent Tech Overlay while Analyzing / Rechecking */}
              {isAnalyzing && (
                <div
                  className="absolute inset-0 bg-slate-950/65 backdrop-blur-md flex flex-col items-center justify-center gap-2 text-white p-4 text-center rounded-[20px]"
                  style={{
                    backgroundImage:
                      "linear-gradient(rgba(16, 185, 129, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 185, 129, 0.08) 1px, transparent 1px)",
                    backgroundSize: "18px 18px",
                  }}
                >
                  <span className="material-symbols-outlined text-3xl text-emerald-300 animate-spin">
                    autorenew
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-emerald-300 font-bold">
                    GEMINI VISION // ANALYZING
                  </span>
                </div>
              )}
            </div>

            {/* 2. Direct Tap-to-Edit Ingredient Info Card (No Extra Edit Mode Button) */}
            <div className="rounded-2xl neo-raised p-3.5 flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <input
                    data-testid="batch-direct-name-input"
                    type="text"
                    value={current.name}
                    onChange={(e) => onUpdateItem(current.id, { name: e.target.value })}
                    placeholder="Tap to name ingredient..."
                    className="w-full bg-transparent text-base font-extrabold text-foreground outline-none border-b border-transparent focus:border-[#004730]/40 pb-0.5 transition-colors"
                  />
                  <span className="material-symbols-outlined text-sm text-muted/60 shrink-0 pointer-events-none">
                    edit
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={current.nameMalay}
                    onChange={(e) => onUpdateItem(current.id, { nameMalay: e.target.value })}
                    placeholder="Local / Malay name (tap to edit)"
                    className="flex-1 bg-transparent text-[11px] font-semibold text-muted outline-none border-b border-transparent focus:border-[#004730]/30 transition-colors"
                  />
                  <span className="px-2 py-0.5 rounded-full neo-sunken text-[9.5px] font-extrabold text-[#006948] shrink-0">
                    {current.category}
                  </span>
                </div>
              </div>

              {/* 3. Portion & Apple-Style Wheel Quantifier Row (Mirrors Single-Scan Card) */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5">
                <button
                  data-testid="batch-unit-wheel-trigger"
                  onClick={() => setIsUnitWheelOpen(true)}
                  className="px-3 py-1.5 rounded-xl neo-raised-sm inline-flex items-center gap-1.5 text-xs font-extrabold text-[#004730] active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  <span>{current.unit}</span>
                  <span className="material-symbols-outlined text-sm opacity-75">unfold_more</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      onUpdateItem(current.id, { quantity: Math.max(1, current.quantity - 1) })
                    }
                    className="w-8 h-8 rounded-full neo-raised-sm text-rose-600 font-black flex items-center justify-center cursor-pointer active:scale-90"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-sm font-black">remove</span>
                  </button>
                  <div className="h-8 min-w-[44px] px-3 rounded-full neo-sunken flex items-center justify-center">
                    <span className="text-xs font-black text-foreground">{current.quantity}</span>
                  </div>
                  <button
                    onClick={() => onUpdateItem(current.id, { quantity: current.quantity + 1 })}
                    className="w-8 h-8 rounded-full bg-[#004730] text-white font-black flex items-center justify-center shadow-sm cursor-pointer active:scale-90"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-sm font-bold">add</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Bulging Gemini Vision Recheck Block (Mirrors Single-Scan Card) */}
            <div className="p-3 rounded-2xl neo-bulge flex items-center justify-between gap-3 shrink-0">
              <div className="flex flex-col min-w-0 text-left pl-1">
                <span className="text-xs font-black text-foreground truncate">Wrong ingredient?</span>
                <span className="text-[10px] text-muted font-medium truncate">
                  Re-check this item with one tap!
                </span>
              </div>
              <button
                onClick={handleRecheck}
                disabled={isAnalyzing}
                className="px-3.5 py-2 rounded-xl text-white text-[11px] font-black flex items-center gap-1.5 active:scale-95 transition-all shrink-0 cursor-pointer disabled:opacity-60"
                style={{
                  background: "linear-gradient(135deg, #1e3a8a 0%, #4338ca 32%, #7e22ce 68%, #d946ef 100%)",
                  boxShadow: "0 4px 14px rgba(126, 34, 206, 0.45)",
                }}
                type="button"
              >
                <svg
                  className={`w-3.5 h-3.5 text-cyan-300 shrink-0 ${isAnalyzing ? "animate-spin" : "animate-pulse"}`}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24Z" />
                </svg>
                <span>{isAnalyzing ? "Checking..." : "Gemini Vision"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer: Skip vs Looks Good / Add to Pantry */}
        <footer className="px-4 py-3 border-t border-black/5 flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => handleDecision("skipped")}
            disabled={isAnalyzing}
            className="h-11 px-4 rounded-2xl neo-button text-rose-600 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            type="button"
          >
            <span className="material-symbols-outlined text-base">close</span>
            <span>Skip</span>
          </button>

          <button
            onClick={() => handleDecision("approved")}
            disabled={isAnalyzing}
            className="flex-1 h-11 rounded-2xl bg-[#004730] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            type="button"
          >
            <span className="material-symbols-outlined text-base">check_circle</span>
            <span>
              {safeIdx === items.length - 1
                ? `Approve & Add (${approvedCount + 1}) to Pantry`
                : "Looks Good · Next →"}
            </span>
          </button>
        </footer>

        {/* Apple-Style Slide-Up Wheel Quantifier Picker */}
        {isUnitWheelOpen && (
          <WheelUnitPickerModal
            title="Select Quantifier"
            options={quantifierList}
            currentUnit={current.unit}
            onSelect={(unit) => {
              onUpdateItem(current.id, { unit });
              setIsUnitWheelOpen(false);
            }}
            onClose={() => setIsUnitWheelOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
