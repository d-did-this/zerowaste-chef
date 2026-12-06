"use client";

import React, { useEffect, useState } from "react";
import { getThemePalette, ThemeId } from "@/utils/themeStorage";

export type OnboardingFlowId = "full-tour" | "dont-know" | "know-craving";
export type TourTabId = "scanner" | "pantry" | "cook-now" | "grocery";
export type TourCookMode = "ingredients-to-meals" | "meals-to-ingredients";

export interface SpotlightStep {
  id: string;
  tab: TourTabId;
  cookMode?: TourCookMode;
  targetId: string | null; // null = centered card (e.g. Recipe Sources credits)
  title: string;
  description: string;
  badge: string;
  icon: string;
  isCreditsSlide?: boolean;
}

const RECIPE_SOURCES = [
  { name: "Saji.my", count: 61 },
  { name: "Huang Kitchen", count: 60 },
  { name: "MyResipi", count: 46 },
  { name: "Rasa.my", count: 22 },
  { name: "Resepi Che Nom", count: 15 },
  { name: "What To Cook Today", count: 14 },
  { name: "Roti n Rice", count: 7 },
  { name: "Ajinomoto MY", count: 7 },
  { name: "Malaysian Chinese Kitchen", count: 6 },
];

const FLOW_STEPS: Record<OnboardingFlowId, SpotlightStep[]> = {
  "dont-know": [
    {
      id: "dk-scanner-deck",
      tab: "scanner",
      targetId: "scanner-deck",
      badge: "Step 1 • Log Ingredients",
      icon: "photo_camera",
      title: "Scan, Upload, or Tap Manual",
      description:
        "Point your camera for instant AI recognition, upload a gallery photo, or tap Manual to pick from our Quick Select grid or type custom items.",
    },
    {
      id: "dk-scanner-extra",
      tab: "scanner",
      targetId: "scanner-extra-modes",
      badge: "Step 2 • Bulk & Packaged",
      icon: "burst_mode",
      title: "Batch Scan & Barcode Lookup",
      description:
        "Use Batch Scan to snap multiple items in the background and verify one-by-one, or Scan Barcode for packaged sauces and staples.",
    },
    {
      id: "dk-pantry",
      tab: "pantry",
      targetId: "pantry-summary",
      badge: "Step 3 • Digital Pantry",
      icon: "kitchen",
      title: "Generate Meals From Your Stock",
      description:
        "Your Digital Pantry tracks quantities and units. Tap Generate Meals anytime to pick today's cuisines and kitchen appliances.",
    },
    {
      id: "dk-cook-match",
      tab: "cook-now",
      cookMode: "ingredients-to-meals",
      targetId: "cook-mode-switch",
      badge: "Step 4 • My Kitchen Match",
      icon: "skillet",
      title: "Ready-to-Cook Matches (≥75%)",
      description:
        "My Kitchen Match shows dishes where you already own ≥75% of the core ingredients and have the right appliances ready.",
    },
    {
      id: "dk-cook-sort",
      tab: "cook-now",
      cookMode: "ingredients-to-meals",
      targetId: "cook-sort-filter",
      badge: "Step 5 • Sort & Cook",
      icon: "tune",
      title: "Sort by Time, Ingr. or Tools",
      description:
        "Sort by least Time, Ingredients, or Appliances, then open any dish for step-by-step timers, substitutions, and automatic Pantry deduction.",
    },
  ],
  "know-craving": [
    {
      id: "kc-explore-mode",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-mode-switch",
      badge: "Step 1 • Explore All",
      icon: "explore",
      title: "Switch to Explore All",
      description:
        "Already craving something specific? Explore All unlocks all 250 verified Malaysian recipes across every cuisine.",
    },
    {
      id: "kc-search",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-explore-search",
      badge: "Step 2 • Craving Search",
      icon: "search",
      title: "Search Any Dish or Ingredient",
      description:
        "Type any dish name or ingredient (e.g. Rendang, Laksa, Telur) to find it immediately and inspect owned vs missing items.",
    },
    {
      id: "kc-sort-filter",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-sort-filter",
      badge: "Step 3 • Filter & Gap Check",
      icon: "filter_list",
      title: "Filter & Send Missing to Grocery",
      description:
        "Filter by Cuisine or Category and sort by Time, Ingr., or Tools. Inside any recipe, tap Shop Missing to export only what you don't own.",
    },
    {
      id: "kc-grocery-tracker",
      tab: "grocery",
      targetId: "grocery-tracker",
      badge: "Step 4 • Smart Grocery",
      icon: "shopping_bag",
      title: "Cross Off → Straight to Pantry",
      description:
        "Track your shopping progress in the circular ring. Once bought, cross items off and send them straight into your Digital Pantry in one tap!",
    },
    {
      id: "kc-grocery-add",
      tab: "grocery",
      targetId: "grocery-add-btn",
      badge: "Step 5 • Custom List",
      icon: "add_circle",
      title: "Build Your Own Grocery List",
      description:
        "Need extra household items? Tap + anytime to add custom groceries alongside recipe-generated ingredients.",
    },
  ],
  "full-tour": [
    {
      id: "ft-scanner-deck",
      tab: "scanner",
      targetId: "scanner-deck",
      badge: "1 / 8 • Smart Intake",
      icon: "photo_camera",
      title: "AI Camera, Upload & Manual",
      description:
        "Identify produce with Edge CNN + Gemini Vision (with a non-food safety gate), upload photos, or tap Manual for Quick Select & custom typing.",
    },
    {
      id: "ft-scanner-extra",
      tab: "scanner",
      targetId: "scanner-extra-modes",
      badge: "2 / 8 • Batch & Barcode",
      icon: "barcode_scanner",
      title: "Batch Scan & Barcode Lookup",
      description:
        "Batch Scan processes multiple photos in the background with a thin top progress bar, while Scan Barcode fetches packaged items automatically.",
    },
    {
      id: "ft-pantry",
      tab: "pantry",
      targetId: "pantry-summary",
      badge: "3 / 8 • Daily Setup",
      icon: "kitchen",
      title: "Your Digital Pantry & Daily Mood",
      description:
        "Manage live stock with Undo safety. Tap Generate Meals anytime to pick which cuisines and appliances you want to cook with today.",
    },
    {
      id: "ft-cook-switch",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-mode-switch",
      badge: "4 / 8 • Two Cooking Modes",
      icon: "skillet",
      title: "My Kitchen Match vs Explore All",
      description:
        "Use My Kitchen Match for ≥75% ready dishes from your Pantry, or Explore All to browse all 250 dishes across Malay, Chinese, Indian, Borneo & Western.",
    },
    {
      id: "ft-cook-search",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-explore-search",
      badge: "5 / 8 • Instant Craving Search",
      icon: "search",
      title: "Find Any Recipe in Milliseconds",
      description:
        "Search by dish name or ingredient to inspect owned vs missing items, smart substitution hints, and step-by-step countdown timers.",
    },
    {
      id: "ft-cook-sort",
      tab: "cook-now",
      cookMode: "meals-to-ingredients",
      targetId: "cook-sort-filter",
      badge: "6 / 8 • Smart Sorting & Filters",
      icon: "tune",
      title: "Least Time, Ingredients, or Tools",
      description:
        "One-tap sorting by quickest cook time, fewest ingredients, or fewest appliances — plus dynamic Cuisine and Dish Category filters.",
    },
    {
      id: "ft-grocery",
      tab: "grocery",
      targetId: "grocery-tracker",
      badge: "7 / 8 • Closed-Loop Grocery",
      icon: "shopping_cart",
      title: "Smart Grocery → Straight to Pantry",
      description:
        "Add missing recipe items or your own custom groceries (+). Cross off bought items and move them straight into your Digital Pantry in one tap!",
    },
    {
      id: "ft-credits",
      tab: "pantry",
      targetId: null,
      badge: "8 / 8 • Real Verified Recipes",
      icon: "favorite",
      title: "Major Thanks to Our Recipe Sources",
      description:
        "Every single one of CincAI's 250 localized recipes is adapted from authentic Malaysian culinary publications and home-cook creators:",
      isCreditsSlide: true,
    },
  ],
};

interface OnboardingSpotlightProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  themeId: ThemeId;
  onNavigateStep: (tab: TourTabId, cookMode?: TourCookMode) => void;
  onComplete: (destinationTab?: TourTabId, cookMode?: TourCookMode) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  shellHeight: number;
}

export default function OnboardingSpotlight({
  containerRef,
  themeId,
  onNavigateStep,
  onComplete,
}: OnboardingSpotlightProps) {
  const palette = getThemePalette(themeId);
  const [selectedFlow, setSelectedFlow] = useState<OnboardingFlowId | null>(null);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [spotRect, setSpotRect] = useState<SpotlightRect | null>(null);
  const [isClosing, setIsClosing] = useState<boolean>(false);

  const steps = selectedFlow ? FLOW_STEPS[selectedFlow] : [];
  const currentStep = steps[stepIdx] ?? null;

  // Navigate host app to the active step's tab/mode & measure the [data-tour] target rect
  useEffect(() => {
    if (!currentStep) return;

    onNavigateStep(currentStep.tab, currentStep.cookMode);

    if (!currentStep.targetId) {
      return;
    }

    const measure = () => {
      const shell = containerRef.current;
      if (!shell || !currentStep.targetId) return;
      const target = shell.querySelector(
        `[data-tour="${currentStep.targetId}"]`
      ) as HTMLElement | null;
      if (!target) {
        setSpotRect(null);
        return;
      }

      const shellRect = shell.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();

      // Only accept rect if horizontally inside the phone shell (tab carousel finished sliding)
      if (targetRect.right < shellRect.left + 8 || targetRect.left > shellRect.right - 8) {
        return;
      }

      const pad = 6;
      const left = Math.max(4, targetRect.left - shellRect.left - pad);
      const top = Math.max(4, targetRect.top - shellRect.top - pad);
      const width = Math.min(shellRect.width - left - 4, targetRect.width + pad * 2);
      const height = Math.min(shellRect.height - top - 4, targetRect.height + pad * 2);

      setSpotRect({
        top,
        left,
        width,
        height,
        shellHeight: shellRect.height,
      });
    };

    const t1 = setTimeout(measure, 90);
    const t2 = setTimeout(measure, 440);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", measure);
    };
  }, [currentStep, containerRef, onNavigateStep]);

  const finishTour = (destTab?: TourTabId, cookMode?: TourCookMode) => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onComplete(destTab, cookMode);
    }, 240);
  };

  const handleStartFlow = (flow: OnboardingFlowId) => {
    setSelectedFlow(flow);
    setStepIdx(0);
    setSpotRect(null);
  };

  const handleNext = () => {
    if (!selectedFlow) return;
    if (stepIdx < steps.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      // Drop user right onto the best starting screen for their chosen path
      if (selectedFlow === "dont-know") {
        finishTour("scanner");
      } else if (selectedFlow === "know-craving") {
        finishTour("cook-now", "meals-to-ingredients");
      } else {
        finishTour("pantry");
      }
    }
  };

  const handleBack = () => {
    if (stepIdx > 0) {
      setStepIdx((i) => i - 1);
    } else {
      setSelectedFlow(null);
      setSpotRect(null);
    }
  };

  // =========================================================================
  // PHASE 1: BOTTOM SLIDE-UP 3-PATH CHOOSER
  // (1 Wide Horizontal Rectangle on Top + 2 Equal Squares Underneath)
  // =========================================================================
  if (!selectedFlow || !currentStep) {
    return (
      <div
        className={`absolute inset-0 z-[60] bg-black/50 backdrop-blur-[2px] flex flex-col justify-end overflow-hidden ${
          isClosing ? "animate-modal-backdrop-out" : "animate-modal-backdrop-in"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="CincAI Onboarding"
      >
        <div
          className={`w-full bg-[var(--zw-bg)] rounded-t-[34px] neo-raised p-4 pb-5 flex flex-col gap-3.5 shadow-2xl ${
            isClosing ? "animate-modal-sheet-slide-out" : "animate-modal-sheet-bounce-in"
          }`}
        >
          <div className="w-10 h-1 neo-sunken rounded-full mx-auto" />

          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white mb-1"
                style={{ backgroundColor: palette.primaryBg }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "11px" }}>
                  waving_hand
                </span>
                <span>Welcome to CincAI</span>
              </span>
              <h2 className="text-[16px] font-extrabold text-foreground leading-tight">
                How would you like to start?
              </h2>
              <p className="text-[10.5px] font-medium text-muted mt-0.5">
                Pick a guided spotlight tour — we&apos;ll highlight each feature live.
              </p>
            </div>
            <button
              onClick={() => finishTour()}
              className="w-8 h-8 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground active:scale-90 transition-all cursor-pointer shrink-0"
              type="button"
              aria-label="Skip Onboarding"
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>

          {/* 1. BIG LONG HORIZONTAL RECTANGLE: Full App Tour & All Perks */}
          <button
            onClick={() => handleStartFlow("full-tour")}
            data-onboarding-flow="full-tour"
            className="w-full rounded-2xl p-3.5 text-left text-white flex items-center justify-between gap-3 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            style={{
              background: "linear-gradient(135deg, #004730 0%, #006948 100%)",
            }}
            type="button"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-2xl text-amber-300">
                  auto_awesome
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold leading-tight">
                  Full App Tour &amp; All Perks
                </div>
                <p className="text-[10px] text-emerald-100/90 font-medium leading-snug mt-0.5">
                  All 4 scan modes, sorting, smart grocery → pantry sync &amp; recipe credits
                </p>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-base text-white">arrow_forward</span>
            </span>
          </button>

          {/* 2. TWO SIDE-BY-SIDE SQUARES: Two Core User Flows */}
          <div className="grid grid-cols-2 gap-3">
            {/* Left Square: Don't Know What to Cook */}
            <button
              onClick={() => handleStartFlow("dont-know")}
              data-onboarding-flow="dont-know"
              className="aspect-square rounded-2xl p-3.5 neo-raised-sm hover:translate-y-[-2px] active:scale-[0.97] transition-all cursor-pointer flex flex-col justify-between text-left"
              type="button"
            >
              <div className="w-10 h-10 rounded-2xl neo-sunken flex items-center justify-center text-[#004730]">
                <span className="material-symbols-outlined text-xl">kitchen</span>
              </div>
              <div>
                <span className="text-[9px] font-black uppercase tracking-wider text-[#006948]">
                  Pantry First
                </span>
                <div className="text-[12.5px] font-extrabold text-foreground leading-snug mt-0.5">
                  Don&apos;t Know What to Cook?
                </div>
                <p className="text-[9.5px] text-muted font-medium leading-snug mt-1">
                  Add stock → get ≥75% ready recipes → cook
                </p>
              </div>
            </button>

            {/* Right Square: Know What You Want to Cook */}
            <button
              onClick={() => handleStartFlow("know-craving")}
              data-onboarding-flow="know-craving"
              className="aspect-square rounded-2xl p-3.5 neo-raised-sm hover:translate-y-[-2px] active:scale-[0.97] transition-all cursor-pointer flex flex-col justify-between text-left"
              type="button"
            >
              <div className="w-10 h-10 rounded-2xl neo-sunken flex items-center justify-center text-[#EA580C]">
                <span className="material-symbols-outlined text-xl">explore</span>
              </div>
              <div>
                <span className="text-[9px] font-black uppercase tracking-wider text-[#EA580C]">
                  Craving First
                </span>
                <div className="text-[12.5px] font-extrabold text-foreground leading-snug mt-0.5">
                  Know What You Want?
                </div>
                <p className="text-[9.5px] text-muted font-medium leading-snug mt-1">
                  Search Explore All → send missing items to Grocery
                </p>
              </div>
            </button>
          </div>

          <button
            onClick={() => finishTour()}
            className="w-full py-1.5 text-[11px] font-bold text-muted hover:text-foreground transition-colors cursor-pointer"
            type="button"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: LIVE SPOTLIGHT COACH-MARK OVERLAY
  // =========================================================================
  const isLastStep = stepIdx === steps.length - 1;
  const placeCardAbove =
    spotRect !== null && spotRect.top + spotRect.height / 2 > spotRect.shellHeight * 0.48;

  const finalCtaLabel =
    selectedFlow === "dont-know"
      ? "Start Scanning →"
      : selectedFlow === "know-craving"
      ? "Open Explore All →"
      : "Start Using CincAI";

  return (
    <div
      className="absolute inset-0 z-[60] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="CincAI Guided Spotlight"
    >
      {/* Dimmed Backdrop OR Cutout Spotlight Box */}
      {spotRect && !currentStep.isCreditsSlide ? (
        <div
          data-spotlight-cutout={currentStep.targetId || ""}
          className="absolute rounded-2xl pointer-events-none ring-2 ring-emerald-400/95 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            top: `${spotRect.top}px`,
            left: `${spotRect.left}px`,
            width: `${spotRect.width}px`,
            height: `${spotRect.height}px`,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.72)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-900/75 backdrop-blur-[2px]" />
      )}

      {/* Floating Explanation Card (Positioned Above/Below Spotlight, or Centered for Credits) */}
      <div
        className={`absolute inset-x-3.5 z-10 transition-all duration-300 ${
          currentStep.isCreditsSlide || !spotRect
            ? "top-1/2 -translate-y-1/2"
            : ""
        }`}
        style={
          !currentStep.isCreditsSlide && spotRect
            ? placeCardAbove
              ? { bottom: `${Math.max(16, spotRect.shellHeight - spotRect.top + 12)}px` }
              : { top: `${Math.min(spotRect.shellHeight - 210, spotRect.top + spotRect.height + 12)}px` }
            : undefined
        }
      >
        <div
          key={currentStep.id}
          className="w-full rounded-3xl bg-[var(--zw-bg)] neo-raised p-4 shadow-2xl flex flex-col gap-2.5 animate-pop-up"
        >
          {/* Top Meta Row */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black text-white"
              style={{ backgroundColor: palette.primaryBg }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "12px" }}>
                {currentStep.icon}
              </span>
              <span>{currentStep.badge}</span>
            </span>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setSelectedFlow(null);
                  setSpotRect(null);
                }}
                className="px-2 py-0.5 rounded-lg neo-raised-sm text-[9.5px] font-bold text-muted hover:text-foreground cursor-pointer"
                type="button"
              >
                Menu
              </button>
              <button
                onClick={() => finishTour()}
                className="w-6 h-6 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
                type="button"
                aria-label="Close Tour"
              >
                <span className="material-symbols-outlined text-xs">close</span>
              </button>
            </div>
          </div>

          {/* Title & Description */}
          <div>
            <h3 className="text-[14px] font-extrabold text-foreground leading-snug">
              {currentStep.title}
            </h3>
            <p className="text-[11px] font-medium text-muted leading-relaxed mt-1">
              {currentStep.description}
            </p>
          </div>

          {/* Recipe Source Credits Grid (Credits Slide Only) */}
          {currentStep.isCreditsSlide && (
            <div className="rounded-2xl neo-sunken p-2.5 flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {RECIPE_SOURCES.map((src) => (
                  <span
                    key={src.name}
                    className="px-2 py-0.5 rounded-full bg-white/80 text-[#004730] text-[9.5px] font-extrabold shadow-2xs"
                  >
                    {src.name} ({src.count})
                  </span>
                ))}
              </div>
              <p className="text-[9.5px] font-semibold text-muted leading-snug">
                Plus Nyonya Cooking, I Love Borneo, Periuk.my, Sesudu, Sarawak Fruit &amp; Bakeomaniac — thank you for keeping Malaysian home cooking alive!
              </p>
            </div>
          )}

          {/* Progress Dots + Back / Next Buttons */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              onClick={handleBack}
              className="px-3 py-2 rounded-xl neo-button text-[11px] font-extrabold text-foreground inline-flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span>
              <span>Back</span>
            </button>

            <div className="flex items-center gap-1">
              {steps.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx ? "w-4 bg-[#006948]" : "w-1.5 bg-slate-400/40"
                  }`}
                />
              ))}
            </div>

            <button
              onClick={handleNext}
              className="px-3.5 py-2 rounded-xl text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
              style={{ backgroundColor: palette.primaryBg }}
              type="button"
            >
              <span>{isLastStep ? finalCtaLabel : "Next"}</span>
              {!isLastStep && (
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
