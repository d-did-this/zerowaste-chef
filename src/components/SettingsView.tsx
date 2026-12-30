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

const RECIPE_SOURCES = [
  { name: "Saji.my", url: "https://saji.my", count: 61 },
  { name: "Huang Kitchen", url: "https://huangkitchen.com", count: 60 },
  { name: "MyResipi", url: "https://myresipi.com", count: 46 },
  { name: "Rasa.my", url: "https://www.rasa.my", count: 22 },
  { name: "Resepi Che Nom", url: "https://resepichenom.com", count: 15 },
  { name: "What To Cook Today", url: "https://whattocooktoday.com", count: 14 },
  { name: "Roti n Rice", url: "https://www.rotinrice.com", count: 7 },
  { name: "Ajinomoto Malaysia", url: "https://www.ajinomoto.com.my", count: 7 },
  { name: "Malaysian Chinese Kitchen", url: "https://www.malaysianchinesekitchen.com", count: 6 },
  { name: "Nyonya Cooking", url: "https://www.nyonyacooking.com", count: 1 },
  { name: "Sarawak Fruit", url: "https://sarawakfruit.com.my", count: 1 },
  { name: "Sesudu", url: "https://www.sesudu.com", count: 1 },
  { name: "Periuk.my", url: "https://www.periuk.my", count: 1 },
  { name: "I Love Borneo", url: "https://www.iloveborneo.my", count: 1 },
  { name: "Bakeomaniac", url: "https://bakeomaniac.com", count: 1 },
  { name: "MyKitchen101en", url: "https://mykitchen101en.com", count: 1 },
];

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
  const [showSources, setShowSources] = useState<boolean>(false);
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
        {/* 1. Pure Soft Neumorphic Kitchen Stats Hero Card */}
        <section className="rounded-3xl neo-raised p-4 flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl neo-raised-sm bg-[#EA580C] p-0.5 shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192.png"
                  alt="CincAI Chef"
                  className="w-full h-full rounded-[12px] object-cover"
                />
              </div>
              <div>
                <h2 className="text-sm font-black text-foreground leading-tight">CincAI Chef</h2>
                <p className="text-[10.5px] text-[#006948] font-bold">
                  Zero-Waste Malaysian Kitchen
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full neo-sunken text-[#004730] text-[9px] font-black uppercase">
              SDG 12.3
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl neo-sunken p-2.5 text-center">
              <div className="text-base font-black text-[#004730] leading-none">{pantryCount}</div>
              <div className="text-[9px] text-[#006948] font-bold mt-1">Pantry Items</div>
            </div>
            <div className="rounded-2xl neo-sunken p-2.5 text-center">
              <div className="text-base font-black text-[#EA580C] leading-none">{groceryCount}</div>
              <div className="text-[9px] text-[#EA580C] font-bold mt-1">To Buy</div>
            </div>
            <div className="rounded-2xl neo-sunken p-2.5 text-center">
              <div className="text-base font-black text-[#0D9488] leading-none">250+</div>
              <div className="text-[9px] text-[#0D9488] font-bold mt-1">Local Dishes</div>
            </div>
          </div>
        </section>

        {/* 2. TOP-MOST FEATURED: Pure Neumorphic Interactive App Tour + Recipe Sources */}
        <section className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="w-full neo-raised rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EA580C] text-white shadow-sm flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-xl">explore</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-foreground">
                    Start Interactive App Tour
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#EA580C]/15 text-[#EA580C] text-[8.5px] font-black uppercase">
                    60s Guide
                  </span>
                </div>
                <div className="text-[10.5px] text-muted font-medium mt-0.5">
                  Step-by-step walkthrough of all 4 kitchen modules
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-[#EA580C] shrink-0">chevron_right</span>
          </button>

          {/* Dedicated Verified Recipe Sources Button + Expandable List */}
          <div className="neo-raised rounded-2xl overflow-hidden border-l-4 border-[#004730]">
            <button
              type="button"
              onClick={() => setShowSources((prev) => !prev)}
              className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#004730] text-white shadow-sm flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-xl">menu_book</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-foreground">
                      Verified Recipe Sources
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#004730]/15 text-[#004730] text-[8.5px] font-black uppercase">
                      16 Sites
                    </span>
                  </div>
                  <div className="text-[10.5px] text-muted font-medium mt-0.5">
                    0% AI-generated · 250 local Malaysian recipes
                  </div>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-[#004730] transition-transform duration-200 shrink-0 ${
                  showSources ? "rotate-180" : ""
                }`}
              >
                expand_more
              </span>
            </button>

            {showSources && (
              <div className="px-3.5 pb-3.5 pt-1 grid grid-cols-2 gap-1.5 border-t border-black/5">
                {RECIPE_SOURCES.map((src) => (
                  <a
                    key={src.name}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl neo-sunken px-2.5 py-1.5 flex items-center justify-between gap-1 text-[10px] font-bold text-foreground hover:text-[#004730] transition-colors"
                  >
                    <span className="truncate">{src.name}</span>
                    <span className="text-[9px] font-black text-[#006948] shrink-0">
                      {src.count}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 3. Theme Studio with Soft Neumorphism & Live Mini-UI Previews */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted px-1">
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
                  className={`rounded-2xl p-2.5 text-left transition-all cursor-pointer flex flex-col gap-2 ${
                    isSelected
                      ? "neo-sunken ring-2 ring-[#004730]"
                      : "neo-raised-sm hover:translate-y-[-1px] active:scale-[0.98]"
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
                    <span className="text-[11px] font-extrabold text-foreground truncate">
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

        {/* 4. Kitchen Preferences (Neumorphic Card) */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted px-1">
            Kitchen Preferences
          </span>
          <div className="neo-raised rounded-2xl divide-y divide-black/5 overflow-hidden">
            {/* Sound Effects */}
            <button
              type="button"
              onClick={toggleSfx}
              className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-85 transition-opacity"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${sfxOn ? "neo-sunken text-[#004730]" : "neo-raised-sm text-muted"}`}>
                  <span className="material-symbols-outlined text-lg">{sfxOn ? "volume_up" : "volume_off"}</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-foreground">Sound Effects</div>
                  <div className="text-[10px] text-muted font-medium">Tactile taps &amp; cooking timer chimes</div>
                </div>
              </div>
              <span className={`w-11 h-6 rounded-full p-0.5 transition-all flex items-center shrink-0 neo-sunken ${sfxOn ? "justify-end" : "justify-start"}`}>
                <span className={`w-5 h-5 rounded-full shadow-sm block transition-colors ${sfxOn ? "bg-[#004730]" : "bg-slate-400/70"}`} />
              </span>
            </button>

            {/* Smart Scanner Tips */}
            <button
              type="button"
              onClick={toggleSmartHints}
              className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-85 transition-opacity"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${smartHints ? "neo-sunken text-[#EA580C]" : "neo-raised-sm text-muted"}`}>
                  <span className="material-symbols-outlined text-lg">tips_and_updates</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-foreground">Smart Scanner Tips</div>
                  <div className="text-[10px] text-muted font-medium">Suggest Batch, Barcode or Manual mode</div>
                </div>
              </div>
              <span className={`w-11 h-6 rounded-full p-0.5 transition-all flex items-center shrink-0 neo-sunken ${smartHints ? "justify-end" : "justify-start"}`}>
                <span className={`w-5 h-5 rounded-full shadow-sm block transition-colors ${smartHints ? "bg-[#EA580C]" : "bg-slate-400/70"}`} />
              </span>
            </button>

            {/* Unit Style */}
            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl neo-sunken text-amber-700 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-lg">scale</span>
                </div>
                <div>
                  <div className="text-xs font-extrabold text-foreground">Default Units</div>
                  <div className="text-[10px] text-muted font-medium">Local (biji/ikat) or Metric</div>
                </div>
              </div>
              <div className="flex neo-sunken p-1 rounded-xl shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => switchUnitStyle("local")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all ${unitStyle === "local" ? "neo-raised-sm text-[#004730]" : "text-muted"}`}
                >
                  MY
                </button>
                <button
                  type="button"
                  onClick={() => switchUnitStyle("metric")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all ${unitStyle === "metric" ? "neo-raised-sm text-[#004730]" : "text-muted"}`}
                >
                  g/ml
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Quick FAQ Accordion (Neumorphic) */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted px-1">
            Frequently Asked Questions
          </span>
          <div className="neo-raised rounded-2xl divide-y divide-black/5 overflow-hidden">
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

        {/* 6. Demo / Kitchen Data Reset (Neumorphic) */}
        <section className="flex flex-col gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted px-1">
            Kitchen Data
          </span>
          <div className="grid grid-cols-2 gap-2.5">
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
              className={`py-2.5 px-3 rounded-2xl text-[11px] font-extrabold transition-all cursor-pointer active:scale-95 ${
                confirmReset === "pantry"
                  ? "bg-rose-600 text-white shadow-md"
                  : "neo-raised-sm text-rose-600"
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
              className={`py-2.5 px-3 rounded-2xl text-[11px] font-extrabold transition-all cursor-pointer active:scale-95 ${
                confirmReset === "grocery"
                  ? "bg-rose-600 text-white shadow-md"
                  : "neo-raised-sm text-rose-600"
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
