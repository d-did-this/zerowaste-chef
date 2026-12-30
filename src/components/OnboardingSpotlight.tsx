"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { getThemePalette, THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";
import { playSfx } from "@/utils/soundEffects";

export type OnboardingFlowId = "full-tour" | "dont-know" | "know-craving";
export type TourTabId = "scanner" | "pantry" | "cook-now" | "grocery";
export type TourCookMode = "ingredients-to-meals" | "meals-to-ingredients";
export type TourMealStep = "prompt" | "cuisines" | "appliances" | "recipes";

export interface OnboardingLiveState {
  activeTab: TourTabId;
  showPopOutCard: boolean;
  pantryCount: number;
  pantryTotalQty: number;
  mealFlowStep: TourMealStep;
  cookMode: TourCookMode;
  hasOpenRecipe: boolean;
  isRecipeInCookMode: boolean;
  groceryCount: number;
  groceryTotalQty: number;
  groceryCheckedCount: number;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface MicroStep {
  id: string;
  tag: string;
  tab: TourTabId;
  cookMode?: TourCookMode;
  mealStep?: TourMealStep;
  targetId: string | null;
  fallbackTargetId?: string;
  waitForClick?: boolean;
  allowAllClicks?: boolean;
  allowTinker?: boolean;
  allowTinkerDropdown?: boolean;
  keepRecipeOpen?: boolean;
  scrollBlock?: ScrollLogicalPosition;
  title: string;
  text: string;
  funFact?: string;
  helperAction?: "demo-banana" | "demo-dish" | "demo-grocery";
  isStatLegend?: boolean;
  isSourcesCard?: boolean;
  isThemeFinale?: boolean;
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
];

const ALL_STEPS: MicroStep[] = [
  {
    id: "s1-scan-modes",
    tag: "Scan",
    tab: "scanner",
    targetId: "scanner-extra-modes",
    title: "4 Ways to Scan",
    text: "AI Camera, Batch haul, Barcode, or Manual.",
  },
  {
    id: "s2-try-scan",
    tag: "Scan",
    tab: "scanner",
    targetId: "scanner-deck",
    waitForClick: true,
    title: "Scan an Item",
    text: "Snap a photo — or tap Demo Banana 🍌.",
    helperAction: "demo-banana",
  },
  {
    id: "s3-add-pantry",
    tag: "Scan",
    tab: "scanner",
    targetId: "popout-add-pantry",
    waitForClick: true,
    title: "Add to Pantry",
    text: "Tap below to save it to your fridge.",
  },
  {
    id: "s4-jom-cook",
    tag: "Pantry",
    tab: "pantry",
    targetId: "pantry-generate-btn",
    waitForClick: true,
    title: "Tap Jom Cook!",
    text: "Let's match recipes with your pantry.",
  },
  {
    id: "s5-cuisines",
    tag: "Cook",
    tab: "cook-now",
    mealStep: "cuisines",
    targetId: "cuisine-next-cta",
    waitForClick: true,
    allowAllClicks: true,
    title: "Pick Cuisines",
    text: "Choose what you crave, then tap Next.",
  },
  {
    id: "s6-appliances",
    tag: "Cook",
    tab: "cook-now",
    mealStep: "appliances",
    targetId: "appliance-generate-cta",
    waitForClick: true,
    allowAllClicks: true,
    title: "Pick Appliances",
    text: "Tap tools you have, then view recipes.",
  },
  {
    id: "s7-open-recipe",
    tag: "Cook",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-first-card",
    scrollBlock: "start",
    waitForClick: true,
    title: "Pick Any Recipe",
    text: "Tap a dish to see ingredients & steps.",
  },
  {
    id: "s8-shop-missing",
    tag: "Cook",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-shop-missing",
    waitForClick: true,
    keepRecipeOpen: true,
    title: "Shop Missing",
    text: "Tap to send missing items to Grocery.",
  },
  {
    id: "s9-grocery-check",
    tag: "Grocery",
    tab: "grocery",
    targetId: "grocery-first-checkbox",
    waitForClick: true,
    title: "Cross Off Bought",
    text: "Tap a circle to mark it bought.",
  },
  {
    id: "s10-grocery-restock",
    tag: "Grocery",
    tab: "grocery",
    targetId: "grocery-restock-btn",
    waitForClick: true,
    title: "Add to Pantry",
    text: "Tap below to restock in 1 tap.",
  },
  {
    id: "s11-help-finale",
    tag: "Help",
    tab: "pantry",
    targetId: "pantry-help-btn",
    title: "Need Help? Tap (?)",
    text: "Every tab has a (?) visual guide at the top.",
    isThemeFinale: true,
  },
];

const FLOW_MAP: Record<OnboardingFlowId, string[]> = {
  "full-tour": [
    "s1-scan-modes",
    "s2-try-scan",
    "s3-add-pantry",
    "s4-jom-cook",
    "s5-cuisines",
    "s6-appliances",
    "s7-open-recipe",
    "s8-shop-missing",
    "s9-grocery-check",
    "s10-grocery-restock",
    "s11-help-finale",
  ],
  "dont-know": [
    "s1-scan-modes",
    "s2-try-scan",
    "s3-add-pantry",
    "s4-jom-cook",
    "s5-cuisines",
    "s6-appliances",
    "s11-help-finale",
  ],
  "know-craving": [
    "s7-open-recipe",
    "s8-shop-missing",
    "s9-grocery-check",
    "s10-grocery-restock",
    "s11-help-finale",
  ],
};

interface OnboardingSpotlightProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  themeId: ThemeId;
  liveState: OnboardingLiveState;
  onPrepareTourStart: () => void;
  onNavigateStep: (
    tab: TourTabId,
    cookMode?: TourCookMode,
    mealStep?: TourMealStep,
    keepRecipeOpen?: boolean
  ) => void;
  onOpenFirstRecipe: () => void;
  onTriggerDemoBanana: () => void;
  onStockDemoDish: () => void;
  onAddDemoGroceryItem: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onComplete: (options?: {
    destinationTab?: TourTabId;
    cookMode?: TourCookMode;
    clearDemoItems?: boolean;
  }) => void;
}

const STEP_PAUSE_MS = 1200;

export default function OnboardingSpotlight({
  containerRef,
  themeId,
  liveState,
  onPrepareTourStart,
  onNavigateStep,
  onOpenFirstRecipe,
  onTriggerDemoBanana,
  onStockDemoDish,
  onAddDemoGroceryItem,
  onSelectTheme,
  onComplete,
}: OnboardingSpotlightProps) {
  const palette = getThemePalette(themeId);
  const [stage, setStage] = useState<"welcome" | "tour">("welcome");
  const [selectedFlow, setSelectedFlow] = useState<OnboardingFlowId>("full-tour");
  const [stepIdx, setStepIdx] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [clearDemoOnFinish, setClearDemoOnFinish] = useState(true);

  // PWA Install inside Welcome Menu
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // 4-Panel Hole-Punch Target Rect
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 430, height: 840 });

  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionLockRef = useRef<boolean>(false);
  const baselineRef = useRef({
    pantryCount: liveState.pantryCount,
    pantryTotalQty: liveState.pantryTotalQty,
    groceryCount: liveState.groceryCount,
    groceryTotalQty: liveState.groceryTotalQty,
    groceryCheckedCount: liveState.groceryCheckedCount,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const flowIds = FLOW_MAP[selectedFlow];
  const activeSteps = flowIds
    .map((id) => ALL_STEPS.find((s) => s.id === id))
    .filter((s): s is MicroStep => Boolean(s));
  const currentStep = stage === "tour" ? activeSteps[stepIdx] ?? null : null;

  // Calm 1.2s un-greyed transition between steps so the user can see the real screen & animations settle!
  const transitionToStep = useCallback(
    (nextIdx: number, stepsList: MicroStep[], pauseMs = STEP_PAUSE_MS) => {
      const nextStep = stepsList[nextIdx];
      if (!nextStep) return;

      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionLockRef.current = true;
      setIsTransitioning(true);
      setTargetRect(null);
      setStepIdx(nextIdx);

      // Navigate immediately while screen is 100% clear & un-greyed
      onNavigateStep(nextStep.tab, nextStep.cookMode, nextStep.mealStep, nextStep.keepRecipeOpen);

      transitionTimerRef.current = setTimeout(() => {
        baselineRef.current = {
          pantryCount: liveState.pantryCount,
          pantryTotalQty: liveState.pantryTotalQty,
          groceryCount: liveState.groceryCount,
          groceryTotalQty: liveState.groceryTotalQty,
          groceryCheckedCount: liveState.groceryCheckedCount,
        };
        transitionLockRef.current = false;
        setIsTransitioning(false);
        if (nextStep.isThemeFinale) {
          playSfx("success");
        } else {
          playSfx("pop");
        }
      }, pauseMs);
    },
    [
      liveState.groceryCheckedCount,
      liveState.groceryCount,
      liveState.groceryTotalQty,
      liveState.pantryCount,
      liveState.pantryTotalQty,
      onNavigateStep,
    ]
  );

  // Sync baseline whenever transition finishes
  useEffect(() => {
    if (!isTransitioning && currentStep) {
      baselineRef.current = {
        pantryCount: liveState.pantryCount,
        pantryTotalQty: liveState.pantryTotalQty,
        groceryCount: liveState.groceryCount,
        groceryTotalQty: liveState.groceryTotalQty,
        groceryCheckedCount: liveState.groceryCheckedCount,
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTransitioning, currentStep?.id]);

  // Auto-advance strictly when NOT transitioning (replay-safe via totalQty + step detection!)
  useEffect(() => {
    if (!currentStep || !currentStep.waitForClick || isTransitioning || transitionLockRef.current) {
      return;
    }

    const advance = (customDelay = STEP_PAUSE_MS) => {
      if (stepIdx < activeSteps.length - 1) {
        transitionToStep(stepIdx + 1, activeSteps, customDelay);
      }
    };

    const pantryAdded =
      liveState.pantryCount > baselineRef.current.pantryCount ||
      liveState.pantryTotalQty > baselineRef.current.pantryTotalQty;
    const groceryAdded =
      liveState.groceryCount > baselineRef.current.groceryCount ||
      liveState.groceryTotalQty > baselineRef.current.groceryTotalQty;

    if (currentStep.id === "s2-try-scan" && liveState.showPopOutCard) {
      advance(950);
    } else if (
      currentStep.id === "s3-add-pantry" &&
      pantryAdded &&
      !liveState.showPopOutCard
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s4-jom-cook" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "cuisines" || liveState.mealFlowStep === "appliances")
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s5-cuisines" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "appliances" || liveState.mealFlowStep === "recipes")
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s6-appliances" &&
      liveState.activeTab === "cook-now" &&
      liveState.mealFlowStep === "recipes"
    ) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s7-open-recipe" && liveState.hasOpenRecipe) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s8-shop-missing" && groceryAdded) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s9-grocery-check" &&
      liveState.groceryCheckedCount > baselineRef.current.groceryCheckedCount
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s10-grocery-restock" &&
      (pantryAdded || liveState.groceryCheckedCount < baselineRef.current.groceryCheckedCount)
    ) {
      advance(STEP_PAUSE_MS);
    }
  }, [currentStep, isTransitioning, liveState, stepIdx, activeSteps, transitionToStep]);

  // Strict visible-bounds target measurement (never highlights off-screen carousel tabs!)
  useEffect(() => {
    if (!currentStep || !currentStep.targetId || isTransitioning) {
      setTargetRect(null);
      return;
    }

    let scrolledOnce = false;
    const measure = () => {
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      setContainerSize({ width: cRect.width, height: cRect.height });

      let target = container.querySelector(
        `[data-tour="${currentStep.targetId}"]`
      ) as HTMLElement | null;
      if (!target && currentStep.fallbackTargetId) {
        target = container.querySelector(
          `[data-tour="${currentStep.fallbackTargetId}"]`
        ) as HTMLElement | null;
      }
      if (!target) {
        setTargetRect(null);
        return;
      }

      const tRect = target.getBoundingClientRect();
      // Reject elements that are off-screen in the horizontal 400% carousel!
      const centerX = tRect.left + tRect.width / 2;
      if (
        tRect.width < 4 ||
        tRect.height < 4 ||
        centerX < cRect.left + 4 ||
        centerX > cRect.right - 4
      ) {
        setTargetRect(null);
        return;
      }

      if (!scrolledOnce) {
        scrolledOnce = true;
        target.scrollIntoView({
          behavior: "smooth",
          block: currentStep.scrollBlock ?? "center",
          inline: "nearest",
        });
      }

      const pad = 6;
      const top = Math.max(4, tRect.top - cRect.top - pad);
      const left = Math.max(4, tRect.left - cRect.left - pad);
      const width = Math.min(cRect.width - left - 4, tRect.width + pad * 2);
      const height = Math.min(cRect.height - top - 4, tRect.height + pad * 2);
      setTargetRect({ top, left, width, height });
    };

    measure();
    const interval = setInterval(measure, 160);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearInterval(interval);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [currentStep, isTransitioning, containerRef]);

  const startFlow = (flow: OnboardingFlowId) => {
    onPrepareTourStart();
    const nextIds = FLOW_MAP[flow];
    const nextSteps = nextIds
      .map((id) => ALL_STEPS.find((s) => s.id === id))
      .filter((s): s is MicroStep => Boolean(s));
    setSelectedFlow(flow);
    setStage("tour");
    // Give 900ms calm un-greyed reveal on start so carousel slides cleanly to the starting tab!
    transitionToStep(0, nextSteps, 900);
  };

  const handleNext = () => {
    if (currentStep?.id === "s7-open-recipe" && !liveState.hasOpenRecipe) {
      onOpenFirstRecipe();
    }
    if (stepIdx < activeSteps.length - 1) {
      transitionToStep(stepIdx + 1, activeSteps, STEP_PAUSE_MS);
    } else {
      onComplete({ destinationTab: "pantry", clearDemoItems: clearDemoOnFinish });
    }
  };

  const handlePrev = () => {
    if (stepIdx > 0) {
      transitionToStep(stepIdx - 1, activeSteps, 900);
    } else {
      setStage("welcome");
    }
  };

  // =========================================================================
  // 1. REDESIGNED 2x2 BIG SQUARE GRID TOUR MENU + INSTALL FULLSCREEN PROMPT
  // =========================================================================
  if (stage === "welcome" || !currentStep) {
    return (
      <div
        className="absolute inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-modal-backdrop-in"
        role="dialog"
        aria-modal="true"
        aria-label="CincAI Onboarding"
      >
        <div className="w-full sm:max-w-[400px] bg-[var(--zw-bg)] neo-raised rounded-t-[32px] sm:rounded-[32px] overflow-hidden flex flex-col shadow-2xl animate-modal-sheet-bounce-in max-h-[92vh]">
          {/* Pure Neumorphic Header */}
          <div className="px-5 pt-4 pb-3 flex flex-col gap-3 shrink-0">
            <div className="w-10 h-1.5 neo-sunken rounded-full mx-auto sm:hidden" />
            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 rounded-2xl neo-raised-sm bg-[#EA580C] p-0.5 shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="CincAI Chef" className="w-full h-full object-cover rounded-[12px]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-black text-foreground tracking-tight leading-tight">
                  Welcome to CincAI Chef
                </h2>
                <p className="text-[11.5px] text-muted font-semibold mt-0.5">
                  Pick how you&apos;d like to start cooking smarter
                </p>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="px-4 pb-5 pt-1 flex flex-col gap-3 overflow-y-auto no-scrollbar">
            {/* Merged Hero + 2-Column Neumorphic Illustrated Grid */}
            <div data-testid="onboarding-2x2-grid" className="flex flex-col gap-3">
              {/* Featured Full-Width Hero Card: Full App Tour */}
              <button
                data-testid="onboarding-flow-full"
                onClick={() => startFlow("full-tour")}
                className="w-full p-4 rounded-[24px] text-white text-left flex items-center justify-between gap-3 active:scale-[0.98] transition-all cursor-pointer relative overflow-hidden"
                style={{
                  backgroundColor: palette.primaryBg,
                  boxShadow:
                    "6px 8px 16px rgba(0, 71, 48, 0.34), -3px -3px 8px rgba(255, 255, 255, 0.65)",
                }}
                type="button"
              >
                <div className="flex flex-col gap-1 min-w-0 z-10">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#142419] text-[8.5px] font-black uppercase tracking-wide">
                      Recommended
                    </span>
                  </div>
                  <div className="text-[15px] font-black leading-tight mt-0.5">Full App Tour</div>
                  <div className="text-[11px] text-emerald-100/90 leading-snug">
                    Interactive walkthrough · quick &amp; easy
                  </div>
                </div>
                {/* Custom Mini Workflow Graphic */}
                <div className="w-16 h-16 rounded-2xl bg-white/12 border border-white/15 flex items-center justify-center shrink-0 z-10">
                  <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
                    <rect x="4" y="6" width="15" height="15" rx="4" fill="#34D399" fillOpacity="0.25" stroke="#34D399" strokeWidth="1.8" />
                    <rect x="25" y="6" width="15" height="15" rx="4" fill="#FBBF24" fillOpacity="0.25" stroke="#FBBF24" strokeWidth="1.8" />
                    <rect x="4" y="25" width="15" height="15" rx="4" fill="#FB923C" fillOpacity="0.25" stroke="#FB923C" strokeWidth="1.8" />
                    <rect x="25" y="25" width="15" height="15" rx="4" fill="#FFFFFF" fillOpacity="0.2" stroke="#FFFFFF" strokeWidth="1.8" />
                    <circle cx="11.5" cy="13.5" r="2.5" fill="#34D399" />
                    <circle cx="32.5" cy="13.5" r="2.5" fill="#FBBF24" />
                    <circle cx="11.5" cy="32.5" r="2.5" fill="#FB923C" />
                    <path d="M29.5 32.5l2 2 4-4" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </button>

              {/* 2-Column Neumorphic Illustrated Cards */}
              <div className="grid grid-cols-2 gap-3">
                {/* Card 1: Have Ingredients? (Warm Spice-Orange Outer Card + Light Inner Icon Well) */}
                <button
                  data-testid="onboarding-flow-dont-know"
                  onClick={() => startFlow("dont-know")}
                  className="p-3.5 rounded-[24px] bg-[#EA580C] text-white text-left flex flex-col justify-between gap-3 active:scale-[0.97] transition-all cursor-pointer min-h-[154px]"
                  style={{
                    boxShadow:
                      "6px 8px 16px rgba(234, 88, 12, 0.34), -3px -3px 8px rgba(255, 255, 255, 0.65)",
                  }}
                  type="button"
                >
                  <div className="w-full h-16 rounded-2xl bg-[var(--zw-bg)] shadow-inner flex items-center justify-center">
                    <svg width="56" height="48" viewBox="0 0 56 48" fill="none">
                      <path d="M8 14V10a4 4 0 0 1 4-4h5M39 6h5a4 4 0 0 1 4 4v4M48 34v4a4 4 0 0 1-4 4h-5M17 42h-5a4 4 0 0 1-4-4v-4" stroke="#006948" strokeWidth="2.4" strokeLinecap="round" />
                      <circle cx="25" cy="23" r="8" fill="#22C55E" />
                      <circle cx="33" cy="25" r="7" fill="#16A34A" />
                      <circle cx="28" cy="18" r="6" fill="#4ADE80" />
                      <rect x="26" y="29" width="5" height="7" rx="2.5" fill="#15803D" />
                      <line x1="12" y1="24" x2="44" y2="24" stroke="#EA580C" strokeWidth="2" strokeDasharray="3 2" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-[13px] font-black text-white leading-tight">
                      Have Ingredients?
                    </div>
                    <div className="text-[10.5px] text-orange-100 font-medium leading-snug mt-1">
                      Scan fridge &amp; see what to cook
                    </div>
                  </div>
                </button>

                {/* Card 2: Know What to Cook? (Warm Spice-Orange Outer Card + Light Inner Icon Well) */}
                <button
                  data-testid="onboarding-flow-know-craving"
                  onClick={() => startFlow("know-craving")}
                  className="p-3.5 rounded-[24px] bg-[#EA580C] text-white text-left flex flex-col justify-between gap-3 active:scale-[0.97] transition-all cursor-pointer min-h-[154px]"
                  style={{
                    boxShadow:
                      "6px 8px 16px rgba(234, 88, 12, 0.34), -3px -3px 8px rgba(255, 255, 255, 0.65)",
                  }}
                  type="button"
                >
                  <div className="w-full h-16 rounded-2xl bg-[var(--zw-bg)] shadow-inner flex items-center justify-center">
                    <svg width="56" height="48" viewBox="0 0 56 48" fill="none">
                      <path d="M21 15c0-2.5 2-3.5 2-6M28 14c0-2.5 2-3.5 2-6M35 15c0-2.5 2-3.5 2-6" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M12 23h32c0 9-6.5 16-16 16S12 32 12 23z" fill="#EA580C" />
                      <path d="M18 23c2-3 6-4 10-4s8 1 10 4" fill="#FDE047" />
                      <line x1="30" y1="20" x2="46" y2="11" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
                      <line x1="34" y1="21" x2="48" y2="16" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
                      <rect x="21" y="39" width="14" height="3" rx="1.5" fill="#9A3412" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-[13px] font-black text-white leading-tight">
                      Know What to Cook?
                    </div>
                    <div className="text-[10.5px] text-orange-100 font-medium leading-snug mt-1">
                      250+ dishes &amp; shop missing
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Neumorphic Install Fullscreen App Strip */}
            {!isStandalone && (
              <div
                data-testid="menu-install-app-card"
                className="rounded-2xl neo-raised-sm p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl neo-sunken text-[#004730] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-lg">install_mobile</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-foreground leading-tight">
                        Install as Fullscreen App
                      </div>
                      <div className="text-[10px] text-muted font-medium">
                        No browser bar, works like a native app
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (deferredPrompt) {
                        await deferredPrompt.prompt();
                        setDeferredPrompt(null);
                      } else {
                        setShowInstallGuide((prev) => !prev);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#004730] text-white text-[10.5px] font-extrabold shrink-0 active:scale-95 transition-all cursor-pointer shadow-xs"
                    type="button"
                  >
                    {deferredPrompt ? "Install" : showInstallGuide ? "Hide" : "How?"}
                  </button>
                </div>
                {showInstallGuide && (
                  <div className="rounded-xl neo-sunken px-3 py-2 text-[10.5px] text-foreground/85 space-y-0.5">
                    <div><strong>iPhone Safari:</strong> Tap <strong>Share (⎋)</strong> → <strong>Add to Home Screen</strong>.</div>
                    <div><strong>Android Chrome:</strong> Tap <strong>⋮ Menu</strong> → <strong>Install App</strong>.</div>
                  </div>
                )}
              </div>
            )}

            {/* Watch App Demo Video Link */}
            <a
              data-testid="onboarding-demo-video-link"
              href="https://youtu.be/I0Zwkpn240A"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-3.5 rounded-2xl neo-raised-sm flex items-center justify-between gap-2.5 text-left active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <span className="material-symbols-outlined text-base">play_arrow</span>
                </div>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-extrabold text-foreground leading-tight">
                    Watch App Demo Video
                  </div>
                  <div className="text-[10px] text-muted font-medium">
                    Quick walkthrough on YouTube
                  </div>
                </div>
              </div>
              <span className="material-symbols-outlined text-sm text-muted shrink-0">open_in_new</span>
            </a>

            {/* Neumorphic Skip Button */}
            <button
              data-testid="onboarding-flow-skip"
              onClick={() => onComplete()}
              className="w-full py-2.5 rounded-2xl neo-sunken text-xs font-extrabold text-muted hover:text-foreground active:scale-[0.98] transition-all cursor-pointer"
              type="button"
            >
              Skip &amp; Explore Freely
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CALM UN-GREYED BREATHING PAUSE BETWEEN STEPS (1.2s — Screen 100% Clear!)
  // =========================================================================
  if (isTransitioning) {
    return null;
  }

  // =========================================================================
  // ACTIVE TOUR: ULTRA-LIGHT 28% 4-PANEL HOLE-PUNCH + STRICT CLICK ISOLATION
  // =========================================================================
  const isCenteredCard = !targetRect || currentStep.isSourcesCard;
  const placeCoachAbove =
    targetRect !== null && targetRect.top + targetRect.height / 2 > containerSize.height * 0.46;
  const progressPct = Math.round(((stepIdx + 1) / Math.max(1, activeSteps.length)) * 100);

  return (
    <div
      data-testid="onboarding-v2-overlay"
      className="absolute inset-0 z-[65] pointer-events-none overflow-hidden"
    >
      {/* Ultra-Light 28% 4-Panel Hole-Punch Scrim + Strict Click Isolation / Tinker Mode */}
      {targetRect &&
      !currentStep.allowAllClicks &&
      !currentStep.allowTinkerDropdown &&
      !currentStep.isSourcesCard ? (
        <>
          <div
            className="absolute top-0 left-0 right-0 bg-slate-950/28 pointer-events-auto transition-all duration-200"
            style={{ height: `${targetRect.top}px` }}
          />
          <div
            className="absolute left-0 right-0 bottom-0 bg-slate-950/28 pointer-events-auto transition-all duration-200"
            style={{ top: `${targetRect.top + targetRect.height}px` }}
          />
          <div
            className="absolute left-0 bg-slate-950/28 pointer-events-auto transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              width: `${targetRect.left}px`,
              height: `${targetRect.height}px`,
            }}
          />
          <div
            className="absolute right-0 bg-slate-950/28 pointer-events-auto transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left + targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
          {/* On pure "Next" info steps (not waitForClick and not allowTinker), block clicks inside the hole too! */}
          {!currentStep.waitForClick && !currentStep.allowTinker && (
            <div
              data-testid="spotlight-click-blocker"
              className="absolute bg-transparent pointer-events-auto"
              style={{
                top: `${targetRect.top}px`,
                left: `${targetRect.left}px`,
                width: `${targetRect.width}px`,
                height: `${targetRect.height}px`,
              }}
            />
          )}
          <div
            data-testid="spotlight-hole"
            className="absolute rounded-2xl pointer-events-none transition-all duration-200 border-[2.5px] border-emerald-500"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
              boxShadow: "0 0 0 4px rgba(16, 185, 129, 0.32), 0 0 20px rgba(16, 185, 129, 0.35)",
            }}
          >
            {(currentStep.waitForClick || currentStep.allowTinker) && (
              <span
                data-testid="spotlight-badge"
                className={`absolute right-2 ${
                  targetRect.top > 36 ? "-top-3.5" : "-bottom-3.5"
                } px-2.5 py-0.5 rounded-full text-[9.5px] font-black shadow-md whitespace-nowrap ${
                  currentStep.waitForClick
                    ? "bg-[#004730] text-white animate-bounce"
                    : "bg-amber-400 text-[#0F172A]"
                }`}
              >
                {currentStep.waitForClick ? "👆 Tap here!" : "✨ Try tinkering!"}
              </span>
            )}
          </div>
        </>
      ) : targetRect && (currentStep.allowAllClicks || currentStep.allowTinkerDropdown) ? (
        /* Cuisine/Appliance & Filter Dropdown Tinker Mode: ring-only glow so cards & popovers stay 100% clickable! */
        <div
          data-testid="spotlight-hole"
          className="absolute rounded-2xl pointer-events-none transition-all duration-200 border-[3px] border-emerald-400"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            boxShadow: "0 0 0 5px rgba(16, 185, 129, 0.42), 0 0 26px rgba(16, 185, 129, 0.55)",
          }}
        >
          <span
            data-testid="spotlight-badge"
            className={`absolute right-2 ${
              targetRect.top > 36 ? "-top-3.5" : "-bottom-3.5"
            } px-2.5 py-0.5 rounded-full text-[9.5px] font-black shadow-md whitespace-nowrap ${
              currentStep.waitForClick
                ? "bg-[#004730] text-white animate-bounce"
                : "bg-amber-400 text-[#0F172A]"
            }`}
          >
            {currentStep.waitForClick ? "👆 Tap here!" : "✨ Try tinkering!"}
          </span>
        </div>
      ) : !currentStep.allowAllClicks && !currentStep.allowTinkerDropdown ? (
        <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1.5px] pointer-events-auto" />
      ) : null}

      {/* Soft Neumorphic Coachmark Card */}
      <div
        className={`absolute inset-x-3 flex justify-center pointer-events-none transition-all duration-200 ${
          currentStep.allowAllClicks
            ? "top-5"
            : isCenteredCard
              ? "top-1/2 -translate-y-1/2"
              : placeCoachAbove
                ? "top-5"
                : "bottom-[86px]"
        }`}
      >
        <div
          data-testid="m1-coach-card"
          className="pointer-events-auto relative w-full max-w-[392px] rounded-[26px] bg-[var(--zw-bg)] neo-raised text-foreground px-4 pt-3.5 pb-3.5 flex flex-col gap-2.5 animate-pop-up max-h-[82vh] overflow-visible"
        >
          {/* Peeking Orange CincAI Mascot Pot */}
          <div className="absolute -top-4 left-4 w-10 h-10 rounded-2xl bg-[#EA580C] neo-raised-sm overflow-hidden p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="CincAI Mascot"
              className="w-full h-full object-cover rounded-[12px]"
            />
          </div>

          {/* Header Bar: Emerald Step Pill + Skip */}
          <div className="flex items-center justify-between gap-2 pl-12">
            <span
              data-testid="m1-guide-label"
              className="px-2.5 py-0.5 rounded-full bg-[#004730] text-white text-[10px] font-black tracking-wide"
            >
              {stepIdx + 1} / {activeSteps.length} · {currentStep.tag}
            </span>
            <button
              onClick={() => onComplete()}
              className="text-[11px] font-bold text-muted hover:text-foreground cursor-pointer"
              type="button"
            >
              Exit
            </button>
          </div>

          {/* Clean Title & Short Body */}
          <div className="space-y-1">
            <h3 className="text-[14.5px] font-black text-foreground leading-tight">
              {currentStep.title}
            </h3>
            <p className="text-[12px] font-medium text-foreground/80 leading-snug">
              {currentStep.text}
            </p>
          </div>

          {/* Clean Finale Note */}
          {currentStep.isThemeFinale && (
            <div className="px-3 py-2 rounded-2xl neo-sunken text-[10.5px] font-semibold text-foreground/80">
              Your real pantry &amp; grocery list will be restored automatically when you finish.
            </div>
          )}

          {/* Progress Bar + Action Controls */}
          <div className="flex flex-col gap-2.5 pt-1">
            <div className="w-full h-1.5 rounded-full neo-sunken overflow-hidden">
              <div
                className="h-full bg-[#004730] rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {currentStep.helperAction === "demo-banana" && (
                  <button
                    data-testid="onboarding-demo-banana-btn"
                    onClick={onTriggerDemoBanana}
                    className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-[11px] font-black shadow-sm active:scale-95 cursor-pointer"
                    type="button"
                  >
                    🍌 Try Demo Banana
                  </button>
                )}
                {currentStep.waitForClick && !currentStep.helperAction && (
                  <span className="text-[11px] font-extrabold text-[#004730] animate-pulse">
                    👆 Tap the glowing button!
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handlePrev}
                  className="px-3 py-1.5 rounded-xl neo-raised-sm text-[11px] font-bold text-foreground active:scale-95 cursor-pointer"
                  type="button"
                >
                  Back
                </button>
                {!currentStep.waitForClick && (
                  <button
                    data-testid="onboarding-next-btn"
                    onClick={handleNext}
                    className="px-3.5 py-1.5 rounded-xl bg-[#004730] text-white text-[11px] font-black shadow-sm active:scale-95 cursor-pointer"
                    type="button"
                  >
                    {currentStep.isThemeFinale ? "Let's Cook! 🎉" : "Next →"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
