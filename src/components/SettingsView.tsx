"use client";

import React, { useState } from "react";
import { THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";
import { isSfxEnabled, playSfx, setSfxEnabled } from "@/utils/soundEffects";

interface SettingsViewProps {
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  pantryCount: number;
  groceryCount: number;
  onReplayOnboarding: () => void;
  onClearPantry: () => void;
  onClearGrocery: () => void;
  showToast: (msg: string) => void;
}

const FAQ_ITEMS = [
  {
    q: "How does the 3-Tier Hybrid AI Scanner work?",
    a: "Tier 1 (Self-Trained CNN) and Tier 2 (MobileNet Edge) run offline on your phone in ~0.2s with 0 API calls. Only packaged or tricky items escalate to Tier 3 Cloud Vision.",
  },
  {
    q: "Are the recipes AI-generated?",
    a: "0% AI-generated! All 250+ recipes are curated from 16 trusted Malaysian recipe sites (Saji.my, Huang Kitchen, MyResipi, Rasa.my, Resepi Che Nom, and more).",
  },
  {
    q: "How do I install CincAI Chef on my phone?",
    a: "On iPhone (Safari): tap Share → 'Add to Home Screen'. On Android (Chrome): tap the 3-dot menu → 'Install App'. No app store needed!",
  },
  {
    q: "How does CincAI Chef support UN SDG 12.3?",
    a: "Malaysia wastes ~17,000 tons of food daily. By matching recipes strictly to what's in your Pantry and buying only missing amounts, you cook smarter and waste less.",
  },
];

export default function SettingsView({
  currentTheme,
  onSelectTheme,
  pantryCount,
  groceryCount,
  onReplayOnboarding,
  onClearPantry,
  onClearGrocery,
  showToast,
}: SettingsViewProps) {
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
  const [smartHints, setSmartHints] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("cincai_smart_hints") !== "false";
  });
  const [unitStyle, setUnitStyle] = useState<"local" | "metric">(() => {
    if (typeof window === "undefined") return "local";
    return localStorage.getItem("cincai_unit_style") === "metric" ? "metric" : "local";
  });
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [confirmReset, setConfirmReset] = useState<"pantry" | "grocery" | null>(null);

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) playSfx("toggleOn", true);
  };

  const toggleSmartHints = () => {
    const next = !smartHints;
    setSmartHints(next);
    localStorage.setItem("cincai_smart_hints", String(next));
    showToast(next ? "Smart scanner tips enabled" : "Smart scanner tips muted");
  };

  const switchUnitStyle = (style: "local" | "metric") => {
    setUnitStyle(style);
    localStorage.setItem("cincai_unit_style", style);
    showToast(style === "local" ? "Using Malaysian units (biji, batang, ikat)" : "Using Metric units (g, ml, pcs)");
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative bg-[var(--zw-bg)]">
      {/* Uniform Header */}
      <header className="h-16 px-3.5 flex items-center justify-between neo-bar-top backdrop-blur-md rounded-t-[32px] z-20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl neo-raised flex items-center justify-center text-[#004730] shrink-0">
            <span className="material-symbols-outlined text-xl">tune</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-foreground tracking-tight truncate">
              Settings
            </span>
            <span className="text-[9.5px] text-[#006948] font-semibold truncate">
              Themes, preferences &amp; FAQ
            </span>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#004730]/10 text-[#004730] text-[10px] font-extrabold">
          v3.0
        </span>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 py-3 flex flex-col gap-4 pb-24">
        {/* 1. Kitchen Stats Hero Card */}
        <section className="rounded-3xl bg-[#004730] text-white p-4 shadow-md flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/cincai-logo.png"
                alt="CincAI Chef"
                className="w-10 h-10 rounded-xl bg-white/10 object-cover"
              />
              <div>
                <h2 className="text-sm font-extrabold leading-tight">CincAI Chef</h2>
                <p className="text-[10px] text-emerald-200 font-semibold">
                  Zero-Waste Malaysian Kitchen
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#142419] text-[9px] font-black uppercase">
              SDG 12.3
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/10 p-2.5 text-center">
              <div className="text-base font-black leading-none">{pantryCount}</div>
              <div className="text-[9px] text-emerald-200 font-bold mt-1">Pantry Items</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-2.5 text-center">
              <div className="text-base font-black leading-none">{groceryCount}</div>
              <div className="text-[9px] text-emerald-200 font-bold mt-1">To Buy</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-2.5 text-center">
              <div className="text-base font-black leading-none">250+</div>
              <div className="text-[9px] text-emerald-200 font-bold mt-1">Local Dishes</div>
            </div>
          </div>
        </section>

        {/* 2. Theme Studio with Live Mini-UI Previews */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
            Theme Studio
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_OPTIONS.map((t) => {
              const isSelected = currentTheme === t.id;
              const [bgHex, primaryHex, accentHex] = t.swatches;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`rounded-2xl p-2.5 text-left transition-all cursor-pointer bg-white border flex flex-col gap-2 ${
                    isSelected
                      ? "border-[#004730] ring-2 ring-[#004730]/20 shadow-sm"
                      : "border-slate-200/80 hover:border-slate-300 active:scale-[0.98]"
                  }`}
                >
                  {/* Mini UI Preview */}
                  <div
                    className="w-full h-14 rounded-xl p-2 flex flex-col justify-between border border-black/5"
                    style={{ backgroundColor: bgHex }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-2 w-10 rounded-full" style={{ backgroundColor: primaryHex }} />
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: accentHex }} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="h-4 flex-1 rounded-md bg-white/80" />
                      <div className="h-4 w-7 rounded-md" style={{ backgroundColor: primaryHex }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-extrabold text-[#111315] truncate">
                      {t.name}
                    </span>
                    {isSelected && (
                      <span className="w-4 h-4 rounded-full bg-[#004730] text-white flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[11px] font-black">check</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Kitchen Preferences */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
            Kitchen Preferences
          </span>
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
            {/* Sound Effects */}
            <button
              type="button"
              onClick={toggleSfx}
              className="w-full p-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${sfxOn ? "bg-[#004730] text-white" : "bg-slate-100 text-slate-500"}`}>
                  <span className="material-symbols-outlined text-base">{sfxOn ? "volume_up" : "volume_off"}</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[#111315]">Sound Effects</div>
                  <div className="text-[10px] text-slate-500 font-medium">Tactile taps &amp; cooking timer chimes</div>
                </div>
              </div>
              <span className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${sfxOn ? "bg-[#006948] justify-end" : "bg-slate-300 justify-start"}`}>
                <span className="w-4.5 h-4.5 rounded-full bg-white shadow-sm block" />
              </span>
            </button>

            {/* Smart Scanner Tips */}
            <button
              type="button"
              onClick={toggleSmartHints}
              className="w-full p-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${smartHints ? "bg-[#EA580C] text-white" : "bg-slate-100 text-slate-500"}`}>
                  <span className="material-symbols-outlined text-base">tips_and_updates</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[#111315]">Smart Scanner Tips</div>
                  <div className="text-[10px] text-slate-500 font-medium">Suggest Batch, Barcode or Manual mode</div>
                </div>
              </div>
              <span className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${smartHints ? "bg-[#EA580C] justify-end" : "bg-slate-300 justify-start"}`}>
                <span className="w-4.5 h-4.5 rounded-full bg-white shadow-sm block" />
              </span>
            </button>

            {/* Unit Style */}
            <div className="p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-base">scale</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[#111315]">Default Units</div>
                  <div className="text-[10px] text-slate-500 font-medium">Local (biji/ikat) or Metric</div>
                </div>
              </div>
              <div className="flex bg-slate-100 p-0.5 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => switchUnitStyle("local")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all ${unitStyle === "local" ? "bg-[#004730] text-white shadow-xs" : "text-slate-600"}`}
                >
                  MY
                </button>
                <button
                  type="button"
                  onClick={() => switchUnitStyle("metric")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all ${unitStyle === "metric" ? "bg-[#004730] text-white shadow-xs" : "text-slate-600"}`}
                >
                  g/ml
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Guide & Recipe Sources */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
            Guide &amp; Sources
          </span>
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="w-full bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs flex items-center justify-between gap-3 text-left hover:border-[#004730]/40 active:scale-[0.99] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#004730] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">menu_book</span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#111315]">
                  App Walkthrough &amp; 16 Recipe Sources
                </div>
                <div className="text-[10.5px] text-slate-500 font-medium mt-0.5">
                  View how CincAI works &amp; all verified local websites
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-slate-400">chevron_right</span>
          </button>
        </section>

        {/* 5. Quick FAQ Accordion */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
            Frequently Asked Questions
          </span>
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden shadow-xs">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-[11.5px] font-extrabold text-[#111315] leading-snug">
                      {item.q}
                    </span>
                    <span
                      className={`material-symbols-outlined text-slate-400 text-lg transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180 text-[#004730]" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 text-[11px] text-slate-600 leading-relaxed font-medium">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Demo / Kitchen Data Reset */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
            Kitchen Data
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirmReset === "pantry") {
                  onClearPantry();
                  setConfirmReset(null);
                  showToast("Pantry cleared");
                } else {
                  setConfirmReset("pantry");
                }
              }}
              className={`py-2.5 px-3 rounded-2xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                confirmReset === "pantry"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
              }`}
            >
              {confirmReset === "pantry" ? "Tap Again to Clear" : "Clear Pantry"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmReset === "grocery") {
                  onClearGrocery();
                  setConfirmReset(null);
                  showToast("Grocery list cleared");
                } else {
                  setConfirmReset("grocery");
                }
              }}
              className={`py-2.5 px-3 rounded-2xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                confirmReset === "grocery"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
              }`}
            >
              {confirmReset === "grocery" ? "Tap Again to Clear" : "Clear Grocery"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
