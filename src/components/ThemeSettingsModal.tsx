"use client";

import React, { useState } from "react";
import { THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";
import { isSfxEnabled, playSfx, setSfxEnabled } from "@/utils/soundEffects";

interface ThemeSettingsModalProps {
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onReplayOnboarding?: () => void;
  onClose: () => void;
}

export default function ThemeSettingsModal({
  currentTheme,
  onSelectTheme,
  onReplayOnboarding,
  onClose,
}: ThemeSettingsModalProps) {
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) {
      playSfx("toggleOn", true);
    }
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-modal-backdrop-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[354px] rounded-[28px] bg-[#F4F1EA] overflow-hidden flex flex-col shadow-2xl border border-white/80 relative max-h-[88%] animate-pop-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        {/* Solid Sleek Header */}
        <div className="bg-white px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#004730]/10 flex items-center justify-center text-[#004730] shrink-0">
              <span className="material-symbols-outlined text-lg">tune</span>
            </div>
            <div className="flex flex-col min-w-0">
              <h2 className="text-sm font-extrabold text-[#111315] tracking-tight leading-tight">
                Settings
              </h2>
              <span className="text-[10.5px] font-semibold text-[#006948] truncate">
                Appearance, audio &amp; app info
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-90 transition-all cursor-pointer shrink-0"
            type="button"
            aria-label="Close Settings"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 flex flex-col gap-4 overflow-y-auto no-scrollbar">
          {/* Section 1: Appearance (2x2 Sleek Theme Grid) */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
              Appearance &amp; Theme
            </span>
            <div className="grid grid-cols-2 gap-2">
              {THEME_OPTIONS.map((t) => {
                const isSelected = currentTheme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onSelectTheme(t.id)}
                    className={`rounded-2xl p-2.5 flex flex-col gap-2 text-left transition-all cursor-pointer bg-white border ${
                      isSelected
                        ? "border-[#004730] ring-2 ring-[#004730]/20 shadow-sm"
                        : "border-slate-200/80 hover:border-slate-300 active:scale-[0.98]"
                    }`}
                    type="button"
                    aria-pressed={isSelected}
                    data-theme-option={t.id}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center -space-x-1">
                        {t.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-full border border-white shadow-xs"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-[#004730] text-white flex items-center justify-center">
                          <span className="material-symbols-outlined text-[11px] font-black">
                            check
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-[#111315] leading-tight truncate">
                        {t.name}
                      </div>
                      <div className="text-[9.5px] text-slate-500 font-medium leading-snug line-clamp-2 mt-0.5">
                        {t.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Preferences & Help */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
              Preferences &amp; Guide
            </span>
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
              {/* Sound Effects Toggle */}
              <button
                data-testid="sfx-toggle-btn"
                data-sfx="none"
                onClick={handleToggleSfx}
                aria-pressed={!sfxOn}
                className="w-full p-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                type="button"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      sfxOn ? "bg-[#004730] text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <span className="material-symbols-outlined text-base">
                      {sfxOn ? "volume_up" : "volume_off"}
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-extrabold text-[#111315] leading-tight">
                      Sound Effects
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium mt-0.5">
                      {sfxOn ? "Tactile taps & timer chimes on" : "All app sounds muted"}
                    </span>
                  </div>
                </div>
                <span
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    sfxOn ? "bg-[#006948] justify-end" : "bg-slate-300 justify-start"
                  }`}
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-white shadow-sm block" />
                </span>
              </button>

              {/* App Walkthrough & Recipe Sources */}
              {onReplayOnboarding && (
                <button
                  onClick={() => {
                    onClose();
                    onReplayOnboarding();
                  }}
                  className="w-full p-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 active:bg-slate-100 transition-colors cursor-pointer"
                  type="button"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#EA580C]/10 text-[#EA580C] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-base">menu_book</span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-extrabold text-[#111315] leading-tight">
                        App Walkthrough &amp; Sources
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium mt-0.5">
                        Tour all 4 tabs &amp; 16 Malaysian recipe sites
                      </span>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-slate-400 text-lg shrink-0">
                    chevron_right
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Section 3: About CincAI Chef */}
          <div className="bg-[#004730] text-white rounded-2xl p-3 flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] font-extrabold tracking-tight">
                CincAI Chef · Zero-Waste Kitchen
              </span>
              <span className="text-[9.5px] text-emerald-200 font-semibold">
                250+ Local Dishes · 3-Tier Hybrid AI · UN SDG 12.3
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-white/15 text-[9px] font-black uppercase tracking-wider shrink-0">
              v3.0
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
