"use client";

import React, { useEffect, useState } from "react";
import { THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";
import { isSfxEnabled, playSfx, setSfxEnabled } from "@/utils/soundEffects";
import { COOKED_HISTORY_EVENT, CookedDishRecord, getCookedHistory } from "@/utils/cookedHistory";

interface SettingsViewProps {
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  pantryCount: number;
  groceryCount: number;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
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
    q: "Camera won't open or shows a black screen?",
    a: "Allow Camera permission in your browser settings (Safari: aA → Website Settings → Camera → Allow; Chrome: tap the lock icon → Permissions). You can also use Gallery Upload or Manual entry anytime.",
  },
  {
    q: "Scanner guessed the wrong ingredient?",
    a: "Tap Cloud AI Vision on the result card for a second opinion, improve lighting, or tap Manual to pick the exact item.",
  },
  {
    q: "Why does 'My Kitchen' show 0 recipes?",
    a: "My Kitchen only shows dishes you can cook with your current pantry stock. Scan a few more items, or switch to Explore All to browse 250+ dishes.",
  },
  {
    q: "How does the 3-Tier AI Scanner work?",
    a: "Tier 1 (Local CNN) & Tier 2 (MobileNet) run offline in ~0.2s. Tricky or packaged items escalate to Tier 3 Cloud Vision.",
  },
  {
    q: "Are the recipes AI-generated?",
    a: "0% AI-generated. All 250+ recipes come from 16 trusted Malaysian recipe sites.",
  },
  {
    q: "How do I install on my phone?",
    a: "iPhone Safari: Share → Add to Home Screen. Android Chrome: ⋮ Menu → Install App.",
  },
  {
    q: "How does this support UN SDG 12.3?",
    a: "Malaysia wastes ~17,000 tons of food daily. Cooking what you own and shopping only missing items cuts waste.",
  },
];

export default function SettingsView({
  currentTheme,
  onSelectTheme,
  pantryCount,
  groceryCount,
  isFullscreen = false,
  onToggleFullscreen,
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
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showSources, setShowSources] = useState<boolean>(false);
  const [showCooked, setShowCooked] = useState<boolean>(false);
  const [cookedHistory, setCookedHistory] = useState<CookedDishRecord[]>([]);
  const [confirmReset, setConfirmReset] = useState<"pantry" | "grocery" | null>(null);
  const [visitorCount, setVisitorCount] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setCookedHistory(getCookedHistory());
    const onCookedChanged = (e: Event) => {
      const next = (e as CustomEvent<CookedDishRecord[]>).detail;
      setCookedHistory(Array.isArray(next) ? next : getCookedHistory());
    };
    window.addEventListener(COOKED_HISTORY_EVENT, onCookedChanged);
    return () => window.removeEventListener(COOKED_HISTORY_EVENT, onCookedChanged);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const alreadyCounted = sessionStorage.getItem("cincai_visit_counted") === "1";
    const method = alreadyCounted ? "GET" : "POST";
    fetch("/api/visitors", { method })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { count?: number | null } | null) => {
        if (data && typeof data.count === "number") {
          setVisitorCount(data.count);
          if (!alreadyCounted) sessionStorage.setItem("cincai_visit_counted", "1");
        }
      })
      .catch(() => {});
  }, []);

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
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("cincai-smart-hints-changed", { detail: next }));
    }
    showToast(next ? "Smart tips enabled" : "Smart tips muted");
  };

  const switchUnitStyle = (style: "local" | "metric") => {
    setUnitStyle(style);
    localStorage.setItem("cincai_unit_style", style);
    showToast(style === "local" ? "Malaysian units (biji, ikat)" : "Metric units (g, ml, pcs)");
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative bg-[var(--zw-bg)]">
      {/* Clean Minimal Header */}
      <header className="h-16 px-4 flex items-center justify-between neo-bar-top backdrop-blur-md rounded-t-[32px] z-20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-[#EA580C] neo-raised-sm p-0.5 shrink-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="CincAI Chef"
              className="w-full h-full rounded-[12px] object-cover"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-black text-foreground tracking-tight truncate">
              Settings
            </span>
            <span className="text-[9.5px] text-[#006948] font-bold truncate">
              CincAI Chef · SDG 12.3
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {visitorCount !== null && (
            <span
              className="px-2.5 py-1 rounded-full neo-sunken text-[9.5px] font-black text-[#0D9488] inline-flex items-center gap-1"
              title="Total App Visitors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {visitorCount.toLocaleString()} Visits
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full neo-sunken text-[9.5px] font-black text-[#004730]">
            {pantryCount} Pantry
          </span>
          <span className="px-2.5 py-1 rounded-full neo-sunken text-[9.5px] font-black text-[#EA580C]">
            {groceryCount} Buy
          </span>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-3.5 flex flex-col gap-4 pb-24">
        {/* 1. Side-by-Side Quick Action Tiles */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="rounded-[22px] bg-[#EA580C] text-white p-3.5 text-left flex flex-col justify-between gap-3 active:scale-[0.97] transition-all cursor-pointer"
            style={{
              boxShadow:
                "6px 8px 16px rgba(234, 88, 12, 0.30), -3px -3px 8px rgba(255, 255, 255, 0.65)",
            }}
          >
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <span className="material-symbols-outlined text-lg text-white">explore</span>
            </div>
            <div>
              <div className="text-xs font-black leading-tight">App Tour</div>
              <div className="text-[10px] text-orange-100 font-medium mt-0.5">
                Interactive guide
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowSources((prev) => !prev)}
            className="rounded-[22px] bg-[#004730] text-white p-3.5 text-left flex flex-col justify-between gap-3 active:scale-[0.97] transition-all cursor-pointer"
            style={{
              boxShadow:
                "6px 8px 16px rgba(0, 71, 48, 0.30), -3px -3px 8px rgba(255, 255, 255, 0.65)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                <span className="material-symbols-outlined text-lg text-white">menu_book</span>
              </div>
              <span
                className={`material-symbols-outlined text-base text-emerald-200 transition-transform ${
                  showSources ? "rotate-180" : ""
                }`}
              >
                expand_more
              </span>
            </div>
            <div>
              <div className="text-xs font-black leading-tight">16 Recipe Sites</div>
              <div className="text-[10px] text-emerald-100/90 font-medium mt-0.5">
                250+ local · 0% AI
              </div>
            </div>
          </button>
        </section>

        {/* Watch Demo Video + Share App Row */}
        <section className="grid grid-cols-2 gap-2.5">
          <a
            href="https://youtu.be/I0Zwkpn240A"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-[22px] neo-raised p-3 flex items-center gap-2.5 active:scale-[0.98] transition-all min-w-0"
          >
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white shadow-sm flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-base">play_arrow</span>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black text-foreground leading-tight truncate">
                Demo Video
              </div>
              <div className="text-[9.5px] text-muted font-medium truncate">
                Watch on YouTube
              </div>
            </div>
          </a>

          <button
            type="button"
            onClick={async () => {
              playSfx("pop");
              const shareData = {
                title: "CincAI Chef — Cook Smarter, Waste Nothing",
                text: "Scan your fridge with AI & cook 250+ authentic Malaysian recipes! 🍲",
                url: "https://cincai.vercel.app/",
              };
              try {
                if (typeof navigator !== "undefined" && navigator.share) {
                  await navigator.share(shareData);
                  return;
                }
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
                  showToast("App link copied to clipboard!");
                }
              } catch {
                // user cancelled
              }
            }}
            className="rounded-[22px] neo-raised p-3 flex items-center gap-2.5 text-left active:scale-[0.98] transition-all cursor-pointer min-w-0"
          >
            <div className="w-8 h-8 rounded-xl bg-sky-600 text-white shadow-sm flex items-center justify-center shrink-0">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 5l7 7-7 7v-4.5c-5.5 0-9.2 1.8-11.5 5.5 1-5.8 4.2-10.5 11.5-11.5V5z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black text-foreground leading-tight truncate">
                Share App
              </div>
              <div className="text-[9.5px] text-muted font-medium truncate">
                Send to friends
              </div>
            </div>
          </button>
        </section>

        {/* Expandable Sources Drawer */}
        {showSources && (
          <section className="rounded-[22px] neo-sunken p-3 grid grid-cols-2 gap-1.5 animate-pop-up">
            {RECIPE_SOURCES.map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl neo-raised-sm px-2.5 py-1.5 flex items-center justify-between gap-1 text-[10px] font-bold text-foreground hover:text-[#004730] transition-colors"
              >
                <span className="truncate">{src.name}</span>
                <span className="text-[9px] font-black text-[#006948] shrink-0">
                  {src.count}
                </span>
              </a>
            ))}
          </section>
        )}

        {/* 2. Compact 3-Column Theme Picker */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted">
              Appearance
            </span>
            <span className="text-[10px] font-bold text-[#006948]">
              {THEME_OPTIONS.find((t) => t.id === currentTheme)?.name}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((t) => {
              const isSelected = currentTheme === t.id;
              const [bgHex, primaryHex, accentHex] = t.swatches;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`rounded-2xl p-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    isSelected
                      ? "neo-sunken ring-2 ring-[#004730]"
                      : "neo-raised-sm active:scale-[0.96]"
                  }`}
                >
                  <div
                    className="w-full h-9 rounded-xl p-1.5 flex items-end justify-between border border-black/5"
                    style={{ backgroundColor: bgHex }}
                  >
                    <span className="w-3.5 h-3.5 rounded-full shadow-xs" style={{ backgroundColor: primaryHex }} />
                    <span className="w-2.5 h-2.5 rounded-full shadow-xs" style={{ backgroundColor: accentHex }} />
                  </div>
                  <div className="flex items-center justify-between gap-1 px-0.5">
                    <span className="text-[10px] font-extrabold text-foreground truncate">
                      {t.name.split(" ")[0]}
                    </span>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[12px] text-[#004730] font-black shrink-0">
                        check_circle
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2.5 Permanent Cooked History Section with Dropdown */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted">
              History Cooked
            </span>
            <span className="text-[10px] font-bold text-[#006948]">
              {cookedHistory.length} {cookedHistory.length === 1 ? "dish" : "dishes"}
            </span>
          </div>
          <div className="neo-raised rounded-[24px] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCooked((prev) => !prev)}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl neo-sunken text-[#004730] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-base">skillet</span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-foreground leading-tight">
                    Dishes You&apos;ve Cooked
                  </div>
                  <div className="text-[10px] text-muted font-medium mt-0.5 truncate">
                    {cookedHistory.length === 0
                      ? "Finish a recipe to log it here"
                      : `Latest: ${cookedHistory[0].name}`}
                  </div>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-base text-muted transition-transform shrink-0 ${
                  showCooked ? "rotate-180 text-[#004730]" : ""
                }`}
              >
                expand_more
              </span>
            </button>

            {showCooked && (
              <div className="px-3.5 pb-3.5 pt-1 border-t border-black/5 flex flex-col gap-1.5">
                {cookedHistory.length === 0 ? (
                  <div className="rounded-xl neo-sunken px-3 py-2.5 text-[10.5px] font-medium text-muted text-center">
                    No dishes cooked yet. Tap Finish on any recipe&apos;s Cook Steps!
                  </div>
                ) : (
                  cookedHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl neo-sunken px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold text-foreground truncate">
                          {item.name}
                        </div>
                        <div className="text-[9.5px] font-semibold text-muted">
                          {item.cuisineLabel} · {new Date(item.cookedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#004730]/12 text-[#004730] text-[9.5px] font-black shrink-0">
                        {item.count}×
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* 3. Grouped Preferences Card */}
        <section className="flex flex-col gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-muted px-1">
            Preferences
          </span>
          <div className="neo-raised rounded-[24px] divide-y divide-black/5 overflow-hidden">
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl neo-sunken flex items-center justify-center text-[#004730] shrink-0">
                    <span className="material-symbols-outlined text-base">
                      {isFullscreen ? "fullscreen_exit" : "fullscreen"}
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-foreground">Fullscreen Mode</span>
                </div>
                <span className={`w-10 h-5.5 rounded-full p-0.5 transition-all flex items-center shrink-0 neo-sunken ${isFullscreen ? "justify-end" : "justify-start"}`}>
                  <span className={`w-4.5 h-4.5 rounded-full shadow-xs block transition-colors ${isFullscreen ? "bg-[#004730]" : "bg-slate-400/70"}`} />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleSfx}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl neo-sunken flex items-center justify-center text-[#004730] shrink-0">
                  <span className="material-symbols-outlined text-base">{sfxOn ? "volume_up" : "volume_off"}</span>
                </div>
                <span className="text-xs font-extrabold text-foreground">Sound Effects</span>
              </div>
              <span className={`w-10 h-5.5 rounded-full p-0.5 transition-all flex items-center shrink-0 neo-sunken ${sfxOn ? "justify-end" : "justify-start"}`}>
                <span className={`w-4.5 h-4.5 rounded-full shadow-xs block transition-colors ${sfxOn ? "bg-[#004730]" : "bg-slate-400/70"}`} />
              </span>
            </button>

            <button
              type="button"
              onClick={toggleSmartHints}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl neo-sunken flex items-center justify-center text-[#EA580C] shrink-0">
                  <span className="material-symbols-outlined text-base">tips_and_updates</span>
                </div>
                <span className="text-xs font-extrabold text-foreground">Smart Scanner Tips</span>
              </div>
              <span className={`w-10 h-5.5 rounded-full p-0.5 transition-all flex items-center shrink-0 neo-sunken ${smartHints ? "justify-end" : "justify-start"}`}>
                <span className={`w-4.5 h-4.5 rounded-full shadow-xs block transition-colors ${smartHints ? "bg-[#EA580C]" : "bg-slate-400/70"}`} />
              </span>
            </button>

            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl neo-sunken flex items-center justify-center text-[#0D9488] shrink-0">
                  <span className="material-symbols-outlined text-base">straighten</span>
                </div>
                <span className="text-xs font-extrabold text-foreground">Default Units</span>
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-xl neo-sunken shrink-0">
                <button
                  type="button"
                  onClick={() => switchUnitStyle("local")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    unitStyle === "local" ? "bg-[#004730] text-white shadow-xs" : "text-muted"
                  }`}
                >
                  MY
                </button>
                <button
                  type="button"
                  onClick={() => switchUnitStyle("metric")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    unitStyle === "metric" ? "bg-[#004730] text-white shadow-xs" : "text-muted"
                  }`}
                >
                  g / ml
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Compact FAQ Accordion */}
        <section className="flex flex-col gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-muted px-1">
            Quick FAQ
          </span>
          <div className="neo-raised rounded-[24px] divide-y divide-black/5 overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-[11px] font-extrabold text-foreground leading-snug">
                      {item.q}
                    </span>
                    <span
                      className={`material-symbols-outlined text-base text-muted transition-transform shrink-0 ${
                        isOpen ? "rotate-180 text-[#004730]" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3 text-[10.5px] font-medium text-foreground/75 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Clean Reset Actions */}
        <section className="grid grid-cols-2 gap-2.5">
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
            className={`py-2.5 rounded-2xl text-[11px] font-extrabold transition-all cursor-pointer active:scale-95 ${
              confirmReset === "pantry"
                ? "bg-rose-600 text-white shadow-sm"
                : "neo-raised-sm text-rose-700"
            }`}
          >
            {confirmReset === "pantry" ? "Tap to Confirm" : "Clear Pantry"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (confirmReset === "grocery") {
                onClearGrocery();
                setConfirmReset(null);
                showToast("Grocery cleared");
              } else {
                setConfirmReset("grocery");
              }
            }}
            className={`py-2.5 rounded-2xl text-[11px] font-extrabold transition-all cursor-pointer active:scale-95 ${
              confirmReset === "grocery"
                ? "bg-rose-600 text-white shadow-sm"
                : "neo-raised-sm text-rose-700"
            }`}
          >
            {confirmReset === "grocery" ? "Tap to Confirm" : "Clear Grocery"}
          </button>
        </section>

        <div className="text-center text-[9.5px] font-semibold text-muted/80 pb-2 flex flex-col items-center gap-1">
          <span>CincAI Chef v3.0 · UTeM Workshop 2 (Group 23)</span>
          <a
            href="https://github.com/d-did-this"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#006948] hover:underline font-bold"
          >
            Built by d-did-this · github.com/d-did-this
          </a>
        </div>
      </div>
    </div>
  );
}
