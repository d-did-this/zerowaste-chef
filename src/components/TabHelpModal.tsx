"use client";

import React, { useState, useEffect } from "react";

export type HelpTabId = "scanner" | "pantry" | "cook" | "grocery";

interface HotspotItem {
  id: string;
  num: number;
  title: string;
  description: string;
  /** Exact pin position on the real screenshot (percentage) */
  x: number;
  y: number;
}

interface TabHelpConfig {
  heading: string;
  subtitle: string;
  image: string;
  icon: string;
  hotspots: HotspotItem[];
}

const HELP_CONFIG: Record<HelpTabId, TabHelpConfig> = {
  scanner: {
    heading: "Scanner Guide",
    subtitle: "Tap any numbered pin to inspect",
    image: "/help/scanner.png",
    icon: "photo_camera",
    hotspots: [
      {
        id: "zoom",
        num: 1,
        title: "Zoom & Torch",
        description: "Turn on flash or zoom 1x–3x for small items like cili padi or garlic.",
        x: 82,
        y: 12,
      },
      {
        id: "tiers",
        num: 2,
        title: "3-Tier Smart Scanner",
        description: "Scans fast offline first (T1 & T2), then T3 Cloud steps in for packaged or tricky items.",
        x: 50,
        y: 53,
      },
      {
        id: "shutter",
        num: 3,
        title: "AI Scan Button",
        description: "Point at any ingredient and tap here to detect and save it straight to your Pantry.",
        x: 50,
        y: 72,
      },
      {
        id: "upload",
        num: 4,
        title: "Upload or Manual Entry",
        description: "Upload a photo from your gallery, or tap Manual to key in ingredients yourself.",
        x: 22,
        y: 72,
      },
      {
        id: "batch",
        num: 5,
        title: "Batch Scan & Barcode",
        description: "Scan multiple groceries at once or scan barcodes on sauces and packaged food.",
        x: 72,
        y: 84,
      },
    ],
  },
  pantry: {
    heading: "Pantry Guide",
    subtitle: "Tap any numbered pin to inspect",
    image: "/help/pantry.png",
    icon: "kitchen",
    hotspots: [
      {
        id: "count",
        num: 1,
        title: "Live Stock Count",
        description: "Tracks how many ingredients you have at home and updates automatically.",
        x: 82,
        y: 18,
      },
      {
        id: "jomcook",
        num: 2,
        title: "Jom Cook!",
        description: "Pick your cravings and kitchen tools to match local recipes from your Pantry.",
        x: 28,
        y: 25,
      },
      {
        id: "add",
        num: 3,
        title: "Add Item",
        description: "Jumps straight to the Scanner so you can add new groceries anytime.",
        x: 72,
        y: 25,
      },
      {
        id: "search",
        num: 4,
        title: "Bilingual Filter & Search",
        description: "Filter by category or search in English and Malay (e.g. 'Ayam' or 'Chicken').",
        x: 45,
        y: 38,
      },
      {
        id: "qty",
        num: 5,
        title: "Update Quantity",
        description: "Tap + or - on any card to adjust stock, or the bin icon when it's finished.",
        x: 38,
        y: 76,
      },
    ],
  },
  cook: {
    heading: "Cook Guide",
    subtitle: "Tap any numbered pin to inspect",
    image: "/help/cook.png",
    icon: "skillet",
    hotspots: [
      {
        id: "modes",
        num: 1,
        title: "My Kitchen Match vs Explore All",
        description: "My Kitchen Match shows dishes you can cook now. Explore All browses all 250+ local recipes.",
        x: 50,
        y: 6,
      },
      {
        id: "sort",
        num: 2,
        title: "Sort by Time, Ingr. or Tools",
        description: "Find the fastest or easiest dish by sorting by time, ingredients, or appliances.",
        x: 36,
        y: 26,
      },
      {
        id: "scores",
        num: 3,
        title: "4-Color Dish Scores",
        description: "Blue = Best Match, Green = Cook Time, Orange = Total Ingredients, Teal = Pantry Ready.",
        x: 84,
        y: 42,
      },
      {
        id: "cook",
        num: 4,
        title: "Guided Cooking & Auto-Deduct",
        description: "Tap any dish for step timers, then tap Yes at the end to auto-deduct used stock.",
        x: 50,
        y: 52,
      },
    ],
  },
  grocery: {
    heading: "Grocery Guide",
    subtitle: "Tap any numbered pin to inspect",
    image: "/help/grocery.png",
    icon: "shopping_cart",
    hotspots: [
      {
        id: "tracker",
        num: 1,
        title: "Shopping Progress",
        description: "Shows how many items are left to buy so you never miss anything at the mart.",
        x: 78,
        y: 22,
      },
      {
        id: "colors",
        num: 2,
        title: "Exact Recipe vs Custom Items",
        description: "Orange = exact missing amount from a recipe. Green = extra or custom items you added.",
        x: 82,
        y: 42,
      },
      {
        id: "tick",
        num: 3,
        title: "Tick Off Items",
        description: "Check off items as you shop, then tap Add Crossed to Pantry to restock in 1 tap.",
        x: 15,
        y: 42,
      },
      {
        id: "plus",
        num: 4,
        title: "Add Custom Groceries",
        description: "Tap the + button at the bottom-right to add your own barang dapur anytime.",
        x: 88,
        y: 85,
      },
    ],
  },
};

export default function TabHelpModal({
  tab,
  onClose,
}: {
  tab: HelpTabId | null;
  onClose: () => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    setSelectedIdx(0);
  }, [tab]);

  if (!tab) return null;

  const cfg = HELP_CONFIG[tab];
  const active = cfg.hotspots[selectedIdx] || cfg.hotspots[0];

  const handlePrev = () =>
    setSelectedIdx((prev) => (prev - 1 + cfg.hotspots.length) % cfg.hotspots.length);
  const handleNext = () =>
    setSelectedIdx((prev) => (prev + 1) % cfg.hotspots.length);

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[356px] bg-[#F4F1EA] rounded-[28px] overflow-hidden flex flex-col shadow-2xl border border-white/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Solid High-Contrast Header */}
        <div className="bg-white px-4 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#004730]/10 flex items-center justify-center text-[#004730] shrink-0">
              <span className="material-symbols-outlined text-lg">{cfg.icon}</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#111315] leading-tight truncate">
                {cfg.heading}
              </h3>
              <p className="text-[10.5px] font-semibold text-[#006948] truncate">
                {cfg.subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="Close guide"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-3.5">
          {/* Real App Screenshot with Clean Numbered Pins */}
          <div className="flex justify-center">
            <div className="relative w-[184px] aspect-[390/844] rounded-[22px] overflow-hidden shadow-lg border-[3px] border-[#14171A] bg-[#F4F1EA]">
              <img
                src={cfg.image}
                alt={cfg.heading}
                className="w-full h-full object-cover select-none"
              />
              {cfg.hotspots.map((spot, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    style={{
                      left: `${spot.x}%`,
                      top: `${spot.y}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                    aria-label={spot.title}
                    className={`absolute z-20 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center transition-all cursor-pointer border-2 border-white shadow-md ${
                      isSelected
                        ? "bg-[#EA580C] text-white scale-125 ring-4 ring-[#EA580C]/35"
                        : "bg-[#004730]/90 text-white hover:scale-110"
                    }`}
                  >
                    {spot.num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sleek Bottom Explanation Card with Prev / Next */}
          <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/70 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#EA580C] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                {active.num}
              </span>
              <h4 className="text-xs font-extrabold text-[#111315] truncate">
                {active.title}
              </h4>
            </div>

            <p className="text-[11.5px] text-slate-600 leading-relaxed font-medium">
              {active.description}
            </p>

            <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
              <button
                type="button"
                onClick={handlePrev}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#111315] text-[10.5px] font-bold flex items-center gap-0.5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">chevron_left</span>
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1.5">
                {cfg.hotspots.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedIdx(i)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === selectedIdx ? "w-5 bg-[#EA580C]" : "w-1.5 bg-slate-300"
                    }`}
                    aria-label={`Step ${i + 1}`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="px-3 py-1.5 rounded-xl bg-[#004730] hover:bg-[#005a3d] text-white text-[10.5px] font-extrabold flex items-center gap-0.5 active:scale-95 transition-all cursor-pointer shadow-xs"
              >
                <span>Next</span>
                <span className="material-symbols-outlined text-sm">chevron_right</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
