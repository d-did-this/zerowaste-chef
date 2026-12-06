"use client";

import React, { useEffect, useRef, useState } from "react";
import { getThemePalette, THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";

export type OnboardingFlowId = "full-mission" | "know-craving";
export type TourTabId = "scanner" | "pantry" | "cook-now" | "grocery";
export type TourCookMode = "ingredients-to-meals" | "meals-to-ingredients";
export type TourMealStep = "prompt" | "cuisines" | "appliances" | "recipes";

export interface OnboardingLiveState {
  activeTab: TourTabId;
  showPopOutCard: boolean;
  pantryCount: number;
  mealFlowStep: TourMealStep;
  groceryCount: number;
  groceryCheckedCount: number;
}

export interface MissionStep {
  id: string;
  chapter: string;
  tab: TourTabId;
  cookMode?: TourCookMode;
  mealStep?: TourMealStep;
  targetId: string | null;
  isInteractive?: boolean;
  dockPosition?: "top" | "bottom";
  title: string;
  description: string;
  badge: string;
  isSourcesSlide?: boolean;
  isThemeFinale?: boolean;
  isStatGridExplainer?: boolean;
  actionButton?: "demo-banana" | "demo-grocery" | "open-generate";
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
  { name: "Nyonya Cooking", count: 4 },
  { name: "Periuk.my", count: 3 },
  { name: "I Love Borneo", count: 2 },
  { name: "MyKitchen101en", count: 1 },
  { name: "Bakeomaniac", count: 1 },
  { name: "Sesudu.com", count: 1 },
];

const FULL_MISSION_STEPS: MissionStep[] = [
  {
    id: "m1-ai-brain",
    chapter: "Ch 1/5 · AI Vision",
    tab: "scanner",
    targetId: "scanner-deck",
    badge: "3-Tier Hybrid AI",
    title: "Meet Your 3-Tier AI Scanner",
    description:
      "Snap any ingredient! First our Self-Trained 16-Class Malaysian CNN checks it locally, then MobileNet-1K, and if it's still unsure it escalates to Gemini Vision Cloud. Even if a scan misses, you can re-check with Gemini in one tap!",
  },
  {
    id: "m2-extra-modes",
    chapter: "Ch 1/5 · AI Vision",
    tab: "scanner",
    targetId: "scanner-extra-modes",
    badge: "Batch · Barcode · Manual",
    title: "4 Ways to Log Ingredients",
    description:
      "Got a whole grocery haul? Use Batch Scan to snap multiple items at once! You can also scan packaged Barcodes, upload from your gallery, or tap Manual for Quick Select & 3-step Custom Entry.",
  },
  {
    id: "m3-try-scan",
    chapter: "Ch 1/5 · Hands-On",
    tab: "scanner",
    targetId: null,
    isInteractive: true,
    dockPosition: "top",
    badge: "Mission 1 · Scan!",
    title: "Try Scanning Your First Item!",
    description:
      "Snap a real ingredient with the shutter — or have nothing nearby? Tap the button below to test-scan a Demo Banana 🍌 and see our live AI HUD in action!",
    actionButton: "demo-banana",
  },
  {
    id: "m4-popout-add",
    chapter: "Ch 1/5 · Hands-On",
    tab: "scanner",
    targetId: null,
    isInteractive: true,
    dockPosition: "top",
    badge: "Mission 2 · Confirm",
    title: "Edit, Recheck & Add to Pantry",
    description:
      "Here's your scan result! You can adjust portions, tap the unit wheel, or hit Gemini Vision to re-check. Now tap 'Add to Pantry' below to dock it into your kitchen!",
  },
  {
    id: "m5-pantry-tour",
    chapter: "Ch 2/5 · Pantry",
    tab: "pantry",
    targetId: "pantry-summary",
    badge: "Digital Pantry",
    title: "Your Smart Digital Pantry",
    description:
      "Nice! Your item is now live in your Pantry. Tap any item's photo or name to view full culinary notes, adjust − / + quantities, or tap the unit pill for our Apple-style scroll wheel.",
  },
  {
    id: "m6-generate-cta",
    chapter: "Ch 2/5 · Pantry",
    tab: "pantry",
    targetId: "pantry-summary",
    isInteractive: true,
    dockPosition: "bottom",
    badge: "Mission 3 · Plan",
    title: "Ready to Cook? Generate Meals!",
    description:
      "You can always add more items later. Tap 'Generate Meals' now to pick the Malaysian cuisines & kitchen appliances you want to cook with today!",
    actionButton: "open-generate",
  },
  {
    id: "m7-cuisine-appliances",
    chapter: "Ch 3/5 · Cook",
    tab: "cook-now",
    mealStep: "cuisines",
    targetId: null,
    isInteractive: true,
    dockPosition: "top",
    badge: "Mission 4 · Customize",
    title: "Pick Cuisines & Appliances",
    description:
      "Tap your favorite cuisines, hit Next to toggle your kitchen appliances (Wok, Air Fryer, Rice Cooker, etc.), then generate your personalized recipe list!",
  },
  {
    id: "m8-explore-all",
    chapter: "Ch 3/5 · Cook",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "cook-mode-switch",
    badge: "My Kitchen vs Explore All",
    title: "Only 1 Item? Meet Explore All!",
    description:
      "My Kitchen Match needs ≥75% of a dish's ingredients — so with just 1 item it starts empty. No worries! Switch to 'Explore All' anytime to search, sort & filter all 250 authentic Malaysian recipes!",
  },
  {
    id: "m9-stat-grids",
    chapter: "Ch 3/5 · Cook",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-stat-grid",
    badge: "Smart Fuzzy Scoring",
    title: "What Every Colored Square Means",
    description:
      "Tap any dish to cook immediately — at the final Finish step we'll auto-deduct used items from your Pantry! Missing ingredients? Tap 'Shop Missing' inside any recipe to send them straight to Grocery.",
    isStatGridExplainer: true,
  },
  {
    id: "m10-grocery-add",
    chapter: "Ch 4/5 · Grocery",
    tab: "grocery",
    targetId: null,
    isInteractive: true,
    dockPosition: "top",
    badge: "Mission 5 · Grocery",
    title: "Add 1 Item to Your Grocery List",
    description:
      "Tap the green '+' button at the bottom-right to add a custom item of your own (or tap Quick Demo Garlic 🧄 below)!",
    actionButton: "demo-grocery",
  },
  {
    id: "m11-grocery-check",
    chapter: "Ch 4/5 · Grocery",
    tab: "grocery",
    targetId: null,
    isInteractive: true,
    dockPosition: "top",
    badge: "Mission 6 · Restock",
    title: "Cross Off & Send to Pantry!",
    description:
      "Tap the circle checkbox on any grocery item to cross it off as bought — then tap 'Move to Pantry' to restock your Digital Pantry in one click!",
  },
  {
    id: "m12-real-sources",
    chapter: "Ch 5/5 · Authentic",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: null,
    badge: "0% AI-Generated Recipes",
    title: "100% Real Local Malaysian Recipes",
    description:
      "None of our 250 recipes are AI-hallucinated — every dish is sourced from trusted Malaysian cooks so measurements & safety are real, with direct source links inside every recipe. Plus, your generated meal plan stays saved until you tap Regenerate!",
    isSourcesSlide: true,
  },
  {
    id: "m13-theme-finale",
    chapter: "Ch 5/5 · All Set!",
    tab: "pantry",
    targetId: null,
    badge: "Mission Complete! 🎉",
    title: "Pick Your Style & Enjoy CincAI!",
    description:
      "You've mastered Scan, Pantry, Fuzzy Cook & Smart Grocery! Try switching themes live below, then start cooking zero-waste!",
    isThemeFinale: true,
  },
];

const CRAVING_FAST_TRACK_IDS = [
  "m8-explore-all",
  "m9-stat-grids",
  "m10-grocery-add",
  "m11-grocery-check",
  "m12-real-sources",
  "m13-theme-finale",
];

interface OnboardingSpotlightProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  themeId: ThemeId;
  liveState: OnboardingLiveState;
  onNavigateStep: (tab: TourTabId, cookMode?: TourCookMode, mealStep?: TourMealStep) => void;
  onTriggerDemoBanana: () => void;
  onAddDemoGroceryItem: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onComplete: (options?: {
    destinationTab?: TourTabId;
    cookMode?: TourCookMode;
    clearDemoItems?: boolean;
  }) => void;
}

export default function OnboardingSpotlight({
  containerRef,
  themeId,
  liveState,
  onNavigateStep,
  onTriggerDemoBanana,
  onAddDemoGroceryItem,
  onSelectTheme,
  onComplete,
}: OnboardingSpotlightProps) {
  const palette = getThemePalette(themeId);
  const [selectedFlow, setSelectedFlow] = useState<OnboardingFlowId | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [clearDemoOnFinish, setClearDemoOnFinish] = useState(false);
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const [containerHeight, setContainerHeight] = useState(760);

  // Baseline counters captured when entering interactive steps so we auto-advance accurately
  const baselineRef = useRef<{ pantryCount: number; groceryCount: number }>({
    pantryCount: liveState.pantryCount,
    groceryCount: liveState.groceryCount,
  });

  const activeSteps = selectedFlow
    ? selectedFlow === "full-mission"
      ? FULL_MISSION_STEPS
      : FULL_MISSION_STEPS.filter((s) => CRAVING_FAST_TRACK_IDS.includes(s.id))
    : [];
  const currentStep = selectedFlow ? activeSteps[stepIdx] ?? null : null;

  // Navigate to the required tab/mode whenever currentStep changes
  useEffect(() => {
    if (!currentStep) return;
    baselineRef.current = {
      pantryCount: liveState.pantryCount,
      groceryCount: liveState.groceryCount,
    };
    onNavigateStep(currentStep.tab, currentStep.cookMode, currentStep.mealStep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep?.id, selectedFlow]);

  // Auto-advance interactive missions as the user performs real actions!
  useEffect(() => {
    if (!currentStep || !currentStep.isInteractive) return;

    if (currentStep.id === "m3-try-scan" && liveState.showPopOutCard) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    } else if (
      currentStep.id === "m4-popout-add" &&
      liveState.pantryCount > baselineRef.current.pantryCount &&
      !liveState.showPopOutCard
    ) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    } else if (
      currentStep.id === "m6-generate-cta" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "cuisines" || liveState.mealFlowStep === "appliances")
    ) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    } else if (
      currentStep.id === "m7-cuisine-appliances" &&
      liveState.activeTab === "cook-now" &&
      liveState.mealFlowStep === "recipes"
    ) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    } else if (
      currentStep.id === "m10-grocery-add" &&
      liveState.groceryCount > baselineRef.current.groceryCount
    ) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    } else if (
      currentStep.id === "m11-grocery-check" &&
      liveState.pantryCount > baselineRef.current.pantryCount
    ) {
      setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
    }
  }, [currentStep, liveState, activeSteps.length]);

  // Measure highlighted element for Spotlight steps
  useEffect(() => {
    if (!currentStep || !currentStep.targetId || currentStep.isInteractive) {
      setTargetRect(null);
      return;
    }
    const measure = () => {
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      setContainerHeight(cRect.height);
      const target = container.querySelector(
        `[data-tour="${currentStep.targetId}"]`
      ) as HTMLElement | null;
      if (!target) {
        setTargetRect(null);
        return;
      }
      const tRect = target.getBoundingClientRect();
      if (tRect.width === 0 || tRect.height === 0) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      setTargetRect({
        top: Math.max(8, tRect.top - cRect.top - pad),
        left: Math.max(8, tRect.left - cRect.left - pad),
        width: Math.min(cRect.width - 16, tRect.width + pad * 2),
        height: Math.min(cRect.height - 16, tRect.height + pad * 2),
      });
    };

    const t1 = setTimeout(measure, 240);
    const t2 = setTimeout(measure, 500);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", measure);
    };
  }, [currentStep, containerRef]);

  const handleStartFlow = (flow: OnboardingFlowId) => {
    setSelectedFlow(flow);
    setStepIdx(0);
  };

  const handleNext = () => {
    if (stepIdx < activeSteps.length - 1) {
      setStepIdx((prev) => prev + 1);
    } else {
      onComplete({
        destinationTab: "pantry",
        clearDemoItems: clearDemoOnFinish,
      });
    }
  };

  const handlePrev = () => {
    if (stepIdx > 0) {
      setStepIdx((prev) => prev - 1);
    } else {
      setSelectedFlow(null);
    }
  };

  // =========================================================================
  // 1. PLAYFUL MASCOT WELCOME SPLASH (Beat 1)
  // =========================================================================
  if (!selectedFlow || !currentStep) {
    return (
      <div
        className="absolute inset-0 z-[60] bg-black/55 backdrop-blur-[3px] flex flex-col justify-end sm:justify-center sm:items-center p-0 sm:p-5 overflow-hidden animate-modal-backdrop-in"
        role="dialog"
        aria-modal="true"
        aria-label="CincAI Onboarding"
      >
        <div className="w-full sm:max-w-[420px] bg-[var(--zw-bg)] rounded-t-[32px] sm:rounded-[32px] neo-raised px-5 pt-4 pb-6 flex flex-col gap-4 shadow-2xl animate-modal-sheet-bounce-in">
          <div className="w-10 h-1 neo-sunken rounded-full mx-auto sm:hidden" />

          {/* Mascot Hero Header */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="relative">
              <div className="w-20 h-20 rounded-3xl overflow-hidden shadow-lg border-2 border-white/80 bg-[#EA580C] p-0.5 animate-pop-up">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192.png"
                  alt="CincAI Mascot"
                  className="w-full h-full object-cover rounded-[20px]"
                />
              </div>
              <span className="absolute -bottom-1 -right-2 px-2 py-0.5 rounded-full bg-[#004730] text-white text-[9.5px] font-black shadow-sm">
                Hai! 👋
              </span>
            </div>

            <div>
              <h2 className="text-lg font-black text-foreground tracking-tight">
                Welcome to CincAI!
              </h2>
              <p className="text-xs font-medium text-muted leading-relaxed mt-1 max-w-[320px]">
                Your playful Malaysian AI kitchen buddy — scan ingredients, track your Digital
                Pantry, and cook <strong className="text-[#004730]">250 real local recipes</strong>{" "}
                with zero food waste!
              </p>
            </div>
          </div>

          {/* 2 Fun Entry Paths */}
          <div className="flex flex-col gap-2.5">
            <button
              data-testid="onboarding-start-mission"
              onClick={() => handleStartFlow("full-mission")}
              className="w-full p-3.5 rounded-2xl text-white text-left flex items-center gap-3 active:scale-[0.98] transition-all cursor-pointer shadow-lg"
              style={{ backgroundColor: palette.primaryBg }}
              type="button"
            >
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl shrink-0">
                🚀
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black">Start Interactive Mission</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[8.5px] font-extrabold uppercase">
                    Fun · 60s
                  </span>
                </div>
                <p className="text-[10.5px] text-white/85 leading-snug mt-0.5">
                  Try scanning a demo banana, stock your pantry, explore recipes &amp; test grocery!
                </p>
              </div>
              <span className="material-symbols-outlined text-lg shrink-0">arrow_forward</span>
            </button>

            <button
              data-testid="onboarding-know-craving"
              onClick={() => handleStartFlow("know-craving")}
              className="w-full p-3 rounded-2xl neo-raised-sm text-left flex items-center gap-3 active:scale-[0.98] transition-all cursor-pointer"
              type="button"
            >
              <div className="w-10 h-10 rounded-xl neo-sunken flex items-center justify-center text-xl shrink-0">
                🍜
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-extrabold text-foreground block">
                  I Already Know What I Want to Cook
                </span>
                <p className="text-[10.5px] text-muted leading-snug mt-0.5">
                  Jump straight to Explore All, Fuzzy Cook Score, Shop Missing &amp; Grocery.
                </p>
              </div>
              <span className="material-symbols-outlined text-base text-muted shrink-0">
                chevron_right
              </span>
            </button>
          </div>

          <button
            onClick={() => onComplete()}
            className="text-[11px] font-bold text-muted hover:text-foreground py-1 cursor-pointer self-center"
            type="button"
          >
            Skip Tour — I&apos;ll explore on my own
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. INTERACTIVE NON-BLOCKING MASCOT COACH BAR (Hands-on Missions!)
  // =========================================================================
  if (currentStep.isInteractive) {
    const isTop = currentStep.dockPosition !== "bottom";
    return (
      <div
        data-testid="onboarding-interactive-coach"
        className={`absolute inset-x-0 z-[65] px-3 pointer-events-none flex justify-center ${
          isTop ? "top-3" : "bottom-[82px]"
        }`}
      >
        <div className="pointer-events-auto w-full max-w-[420px] rounded-2xl bg-[#004730] text-white p-3.5 shadow-2xl border border-emerald-400/35 flex flex-col gap-2.5 animate-pop-up">
          {/* Header Row */}
          <div className="flex items-start gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="CincAI Coach"
              className="w-10 h-10 rounded-xl border border-white/25 shrink-0 shadow-sm bg-[#EA580C]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-300">
                  {currentStep.chapter} · {currentStep.badge}
                </span>
                <button
                  onClick={() => onComplete()}
                  className="text-[10px] font-bold text-white/70 hover:text-white cursor-pointer"
                  type="button"
                >
                  Skip
                </button>
              </div>
              <h3 className="text-xs font-black leading-tight mt-0.5">{currentStep.title}</h3>
              <p className="text-[11px] text-emerald-50/90 leading-snug mt-1">
                {currentStep.description}
              </p>
            </div>
          </div>

          {/* Interactive Helper CTA + Back/Next Controls */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <div className="flex items-center gap-1.5 flex-wrap">
              {currentStep.actionButton === "demo-banana" && (
                <button
                  data-testid="onboarding-demo-banana-btn"
                  onClick={onTriggerDemoBanana}
                  className="px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#c2410c] text-white text-[11px] font-black inline-flex items-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  <span>🍌 Try Demo Banana</span>
                </button>
              )}
              {currentStep.actionButton === "demo-grocery" && (
                <button
                  data-testid="onboarding-demo-grocery-btn"
                  onClick={onAddDemoGroceryItem}
                  className="px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#c2410c] text-white text-[11px] font-black inline-flex items-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  <span>🧄 Quick Demo Garlic</span>
                </button>
              )}
              {currentStep.actionButton === "open-generate" && (
                <button
                  onClick={() => {
                    onNavigateStep("cook-now", undefined, "cuisines");
                    setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-[11px] font-black inline-flex items-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  <span>✨ Generate Meals</span>
                </button>
              )}
              {currentStep.id === "m11-grocery-check" && liveState.groceryCheckedCount > 0 && (
                <span className="px-2 py-1 rounded-lg bg-emerald-400/20 text-emerald-200 text-[10px] font-extrabold">
                  ✓ Crossed off! Now tap Move to Pantry
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handlePrev}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white cursor-pointer"
                type="button"
              >
                Back
              </button>
              <button
                data-testid="onboarding-next-btn"
                onClick={handleNext}
                className="px-3 py-1.5 rounded-xl bg-white text-[#004730] text-[10.5px] font-black cursor-pointer active:scale-95 transition-all"
                type="button"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. SPOTLIGHT / CENTERED SHOWCASE CARD (Explanatory, Sources, Theme Finale)
  // =========================================================================
  const isCentered = !targetRect || currentStep.isSourcesSlide || currentStep.isThemeFinale;
  const placeCardAbove =
    targetRect !== null && targetRect.top + targetRect.height / 2 > containerHeight * 0.52;

  return (
    <div
      data-testid="onboarding-spotlight-card"
      className="absolute inset-0 z-[60] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
    >
      {/* Dimmed backdrop or cutout ring */}
      {targetRect && !isCentered ? (
        <div
          className="absolute rounded-2xl pointer-events-none transition-all duration-300 ease-out"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.65)",
            border: "2.5px solid #34D399",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]" />
      )}

      {/* Mascot Guide Card */}
      <div
        className={`absolute inset-x-3.5 flex justify-center transition-all duration-300 ${
          isCentered
            ? "top-1/2 -translate-y-1/2"
            : placeCardAbove
              ? "top-4"
              : "bottom-[84px]"
        }`}
      >
        <div className="w-full max-w-[420px] rounded-3xl bg-[var(--zw-bg)] neo-raised p-4 shadow-2xl border border-white/40 flex flex-col gap-3 animate-pop-up max-h-[82vh] overflow-y-auto no-scrollbar">
          {/* Mascot + Chapter Pill */}
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="CincAI Mascot"
              className="w-11 h-11 rounded-2xl shadow-sm shrink-0 bg-[#EA580C] border border-white/60"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full bg-[#004730]/10 text-[#004730] text-[9.5px] font-black uppercase tracking-wide">
                  {currentStep.chapter} · {currentStep.badge}
                </span>
                <button
                  onClick={() => onComplete()}
                  className="text-[10.5px] font-bold text-muted hover:text-foreground cursor-pointer"
                  type="button"
                >
                  Skip
                </button>
              </div>
              <h3 className="text-sm font-black text-foreground leading-tight mt-1">
                {currentStep.title}
              </h3>
            </div>
          </div>

          <p className="text-xs font-medium text-muted leading-relaxed">
            {currentStep.description}
          </p>

          {/* 2x2 Stat Grid Visual Legend (Beat 12) */}
          {currentStep.isStatGridExplainer && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#EA580C] text-white p-2.5 flex items-center gap-2">
                <span className="text-base font-black">8</span>
                <div className="leading-tight">
                  <div className="text-[10px] font-black uppercase">Ingr. Needed</div>
                  <div className="text-[9px] text-white/85">Total dish ingredients</div>
                </div>
              </div>
              <div className="rounded-xl bg-[#004730] text-white p-2.5 flex items-center gap-2">
                <span className="text-base font-black">20m</span>
                <div className="leading-tight">
                  <div className="text-[10px] font-black uppercase">Est. Time</div>
                  <div className="text-[9px] text-white/85">Prep + cooking time</div>
                </div>
              </div>
              <div className="rounded-xl bg-[#1D4ED8] text-white p-2.5 flex items-center gap-2">
                <span className="text-base font-black">90</span>
                <div className="leading-tight">
                  <div className="text-[10px] font-black uppercase">Cook Score</div>
                  <div className="text-[9px] text-white/85">Fuzzy Logic readiness</div>
                </div>
              </div>
              <div className="rounded-xl bg-[#0F766E] text-white p-2.5 flex items-center gap-2">
                <span className="text-base font-black">85</span>
                <div className="leading-tight">
                  <div className="text-[10px] font-black uppercase">% Ready</div>
                  <div className="text-[9px] text-white/85">Already in your Pantry</div>
                </div>
              </div>
            </div>
          )}

          {/* 100% Real Malaysian Recipe Sources Grid (Beats 19 & 20) */}
          {currentStep.isSourcesSlide && (
            <div className="rounded-2xl neo-sunken p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-[#004730] uppercase tracking-wider">
                <span>Trusted Local Recipe Sources (250 Dishes)</span>
                <span>0% AI-Generated</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RECIPE_SOURCES.map((src) => (
                  <span
                    key={src.name}
                    className="px-2 py-1 rounded-lg bg-white/80 text-[10px] font-bold text-foreground border border-black/5"
                  >
                    {src.name}{" "}
                    <span className="text-[#006948] font-extrabold">({src.count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Live Theme Picker Finale (Beat 21) */}
          {currentStep.isThemeFinale && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                {THEME_OPTIONS.map((t) => {
                  const active = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onSelectTheme(t.id)}
                      className={`p-2.5 rounded-2xl text-left flex items-center gap-2 transition-all cursor-pointer active:scale-95 ${
                        active
                          ? "bg-[#004730] text-white shadow-md ring-2 ring-[#004730]"
                          : "neo-raised-sm text-foreground"
                      }`}
                      type="button"
                    >
                      <span
                        className="w-6 h-6 rounded-full border border-white/60 shrink-0 shadow-xs"
                        style={{ backgroundColor: t.swatches[0] }}
                      />
                      <span className="text-[11px] font-extrabold truncate">{t.name}</span>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 px-2 py-1.5 rounded-xl neo-sunken cursor-pointer text-[11px] font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={clearDemoOnFinish}
                  onChange={(e) => setClearDemoOnFinish(e.target.checked)}
                  className="accent-[#004730] w-4 h-4 rounded cursor-pointer"
                />
                <span>Clear demo items so I start with a clean Pantry</span>
              </label>
            </div>
          )}

          {/* Progress Dots + Navigation Footer */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-black/5">
            <span className="font-mono text-[10px] font-extrabold text-muted">
              {stepIdx + 1} / {activeSteps.length}
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={handlePrev}
                className="px-3 py-2 rounded-xl neo-raised-sm text-xs font-bold text-foreground cursor-pointer active:scale-95"
                type="button"
              >
                Back
              </button>
              <button
                data-testid="onboarding-next-btn"
                onClick={handleNext}
                className="px-4 py-2 rounded-xl bg-[#004730] text-white text-xs font-extrabold shadow-sm cursor-pointer active:scale-95 transition-all"
                type="button"
              >
                {currentStep.isThemeFinale ? "Let's Cook! 🎉" : "Next →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
