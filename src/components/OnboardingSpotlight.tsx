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
    id: "s1-ai-scan",
    tag: "Scan · 3-Tier AI",
    tab: "scanner",
    targetId: "scanner-deck",
    title: "How Our 3-Tier AI Brain Works",
    text: "Our Self-Trained 16-Class Malaysian CNN runs offline in 0.2s first, then MobileNet-1K, and escalates unfamiliar items to Gemini Cloud.",
  },
  {
    id: "s2-extra-modes",
    tag: "Scan · 4 Input Modes",
    tab: "scanner",
    targetId: "scanner-extra-modes",
    title: "Bulk Hauls, Barcodes & Manual",
    text: "Use Batch Scan for full grocery hauls, Barcode for packaged sauces, Gallery Upload for saved photos, or Manual for Quick Pick.",
  },
  {
    id: "s3-do-scan",
    tag: "Your Turn! 📸",
    tab: "scanner",
    targetId: "scanner-deck",
    waitForClick: true,
    title: "Try Scanning Your First Item!",
    text: "Snap any real ingredient with the shutter — or tap Demo Banana 🍌 below to watch the live AI HUD in action!",
    helperAction: "demo-banana",
  },
  {
    id: "s4-recheck",
    tag: "Scan · Cloud Backup",
    tab: "scanner",
    targetId: "popout-recheck-gemini",
    title: "Wrong Guess? One-Tap Gemini!",
    text: "Dim lighting or tricky angles? Tap Gemini Vision to re-check with Google's cloud AI — it also catches non-food items.",
  },
  {
    id: "s5-add-pantry",
    tag: "Your Turn! 👇",
    tab: "scanner",
    targetId: "popout-add-pantry",
    waitForClick: true,
    title: "Tap 'Add to Pantry'!",
    text: "You can tweak quantity or unit above anytime. Tap the glowing button now to dock Banana into your Digital Pantry!",
  },
  {
    id: "s6-pantry-item",
    tag: "Pantry · Live Stock",
    tab: "pantry",
    targetId: "pantry-first-card",
    allowTinker: true,
    title: "Your Scanned Banana Is Live!",
    text: "Try tapping − / + or the unit pill to spin our Apple-style wheel picker! Tap the photo anytime for storage notes, then hit Next.",
  },
  {
    id: "s7-pantry-controls",
    tag: "Pantry · Organize",
    tab: "pantry",
    targetId: "pantry-controls",
    allowTinker: true,
    allowTinkerDropdown: true,
    title: "Tinker With Filter, Sort & View!",
    text: "Feel free to try 'All' (filter Produce/Proteins/Seasoning), '⇅' (sort Newest, A–Z, Qty), or Grid/List View right now — then tap Next!",
  },
  {
    id: "s8-generate-btn",
    tag: "Your Turn! ✨",
    tab: "pantry",
    targetId: "pantry-generate-btn",
    waitForClick: true,
    title: "Tap 'Generate Meals'!",
    text: "Ready to see what you can cook? Tap the glowing button to pick your preferred cuisines and kitchen appliances!",
  },
  {
    id: "s9a-cuisines",
    tag: "Your Turn! 🍜",
    tab: "cook-now",
    mealStep: "cuisines",
    targetId: "cuisine-next-cta",
    waitForClick: true,
    allowAllClicks: true,
    title: "Step 1: Pick Your Cuisines!",
    text: "Tap any Malaysian cuisines you feel like eating (Malay, Chinese, Indian, Borneo), then tap the glowing 'Choose Appliance Next' button below!",
  },
  {
    id: "s9b-appliances",
    tag: "Your Turn! 🍳",
    tab: "cook-now",
    mealStep: "appliances",
    targetId: "appliance-generate-cta",
    waitForClick: true,
    allowAllClicks: true,
    title: "Step 2: Pick Your Kitchen Tools!",
    text: "Tap the appliances you have on the kitchen illustration (Wok, Pot, Air Fryer, etc.), then tap the glowing 'View Matched Recipes' button!",
  },
  {
    id: "s10a-my-kitchen-empty",
    tag: "Cook · My Kitchen Match",
    tab: "cook-now",
    cookMode: "ingredients-to-meals",
    mealStep: "recipes",
    targetId: "cook-empty-state",
    fallbackTargetId: "cook-mode-switch",
    title: "Why Is 'My Kitchen' Empty?",
    text: "My Kitchen Match only shows dishes where you already own at least 75% of the ingredients. Because we don't have enough ingredients in our Pantry yet, it's empty — scan more items to unlock ready-to-cook matches!",
  },
  {
    id: "s10b-explore-all",
    tag: "Your Turn! 🧭",
    tab: "cook-now",
    cookMode: "ingredients-to-meals",
    mealStep: "recipes",
    targetId: "cook-explore-btn",
    waitForClick: true,
    title: "Tap 'Explore All' to Browse 250 Dishes!",
    text: "Don't have enough ingredients yet? Tap the glowing 'Explore All' tab to browse all 250 authentic Malaysian recipes anytime!",
    funFact: "✨ Fun fact: 0% AI-generated — 100% real local recipes from Malaysian creators!",
  },
  {
    id: "s11-cook-search",
    tag: "Cook · Craving Search",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "cook-explore-search",
    allowTinker: true,
    title: "Search Any Dish or Ingredient 🔍",
    text: "Try typing 'Rendang', 'Laksa', or 'Ayam' right now to see live results — then clear or tap Next when ready!",
    funFact: "✨ Fun fact: 0% AI-generated — every dish comes from real Malaysian cooks!",
  },
  {
    id: "s12-cook-filters",
    tag: "Cook · Smart Sorting",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "cook-sort-filter",
    allowTinker: true,
    allowTinkerDropdown: true,
    title: "Tinker With Sort & Cuisine Filter!",
    text: "Try tapping Time (fastest first), Ingr. (fewest items), Tools (less washing up), or open the Filter dropdown to browse cuisines — then tap Next!",
  },
  {
    id: "s13-stat-grid",
    tag: "Cook · Fuzzy Score",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-stat-grid",
    title: "Why Cook Score Beats Raw %",
    text: "Blue Cook Score uses Mamdani Fuzzy Logic (Match % + Time + Tools) so a quick 10-min 75% dish ranks above a slow 90-min 80% dish!",
    isStatLegend: true,
  },
  {
    id: "s14-open-recipe",
    tag: "Your Turn! 🍲",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-first-card",
    scrollBlock: "start",
    waitForClick: true,
    title: "Tap the Recipe Card to Open It!",
    text: "Optional: tap 'Stock Demo Dish' first to hit 100% Ready — then tap directly on the glowing recipe card to pop it open!",
    helperAction: "demo-dish",
  },
  {
    id: "s15-shop-missing",
    tag: "Your Turn! 🛒",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-shop-missing",
    waitForClick: true,
    keepRecipeOpen: true,
    title: "Tap 'Shop Missing' to Export!",
    text: "Missing ingredients? Tap the glowing 'Shop Missing' button to fly ONLY the items you lack straight into your Grocery List!",
  },
  {
    id: "s15b-cook-mode",
    tag: "Your Turn! 👩‍🍳",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-start-cooking",
    waitForClick: true,
    keepRecipeOpen: true,
    title: "Tap 'Start Cooking' for Live Steps!",
    text: "Ready to cook? Tap the glowing 'Start Cooking' button to preview step-by-step instructions with built-in timers!",
  },
  {
    id: "s15c-cook-steps-info",
    tag: "Cook · Auto-Deduct",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: null,
    keepRecipeOpen: true,
    title: "Step Timers & Finish Auto-Deduct!",
    text: "Each step highlights measurements, appliances & 1-tap timers. On the final step, tap Finish → 'Yes, Update' to auto-deduct used ingredients from your Pantry!",
  },
  {
    id: "s16-grocery-add",
    tag: "Your Turn! 🛒",
    tab: "grocery",
    targetId: "grocery-add-btn",
    waitForClick: true,
    title: "Add 1 Item to Your Grocery List",
    text: "Tap the glowing '+' button to add your own item — or tap Quick Demo Garlic 🧄 below to test!",
    helperAction: "demo-grocery",
  },
  {
    id: "s17-grocery-check",
    tag: "Your Turn! ✅",
    tab: "grocery",
    targetId: "grocery-first-checkbox",
    waitForClick: true,
    title: "Cross It Off as Bought!",
    text: "At the supermarket? Tap the glowing circle to cross off what's in your basket.",
  },
  {
    id: "s18-grocery-restock",
    tag: "Your Turn! 📦",
    tab: "grocery",
    targetId: "grocery-restock-btn",
    waitForClick: true,
    title: "One-Tap Restock to Pantry!",
    text: "Tap the glowing green bar to fly every crossed-off item straight into your Digital Pantry!",
  },
  {
    id: "s19-sources",
    tag: "Authentic & Saved",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: null,
    title: "100% Real Local Malaysian Recipes",
    text: "None of our recipes are AI-generated — measurements & safety are real, with direct source links inside every dish. Your meal plan stays saved until you tap Regenerate!",
    isSourcesCard: true,
  },
  {
    id: "s20-theme-finale",
    tag: "All Set! 🎉",
    tab: "pantry",
    targetId: null,
    title: "Pick Your Style & Enjoy CincAI!",
    text: "Preview any theme live below — and you can replay this tour anytime from the '?' button next to Settings!",
    isThemeFinale: true,
  },
];

const FLOW_MAP: Record<OnboardingFlowId, string[]> = {
  "full-tour": ALL_STEPS.map((s) => s.id),
  "dont-know": [
    "s1-ai-scan",
    "s2-extra-modes",
    "s3-do-scan",
    "s4-recheck",
    "s5-add-pantry",
    "s6-pantry-item",
    "s7-pantry-controls",
    "s8-generate-btn",
    "s9a-cuisines",
    "s9b-appliances",
    "s10a-my-kitchen-empty",
    "s10b-explore-all",
    "s12-cook-filters",
    "s13-stat-grid",
    "s14-open-recipe",
    "s15b-cook-mode",
    "s15c-cook-steps-info",
    "s19-sources",
    "s20-theme-finale",
  ],
  // Starts directly in Explore All (meals-to-ingredients) so it lands on the exact right page & highlight!
  "know-craving": [
    "s11-cook-search",
    "s12-cook-filters",
    "s13-stat-grid",
    "s14-open-recipe",
    "s15-shop-missing",
    "s16-grocery-add",
    "s17-grocery-check",
    "s18-grocery-restock",
    "s19-sources",
    "s20-theme-finale",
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

    if (currentStep.id === "s3-do-scan" && liveState.showPopOutCard) {
      advance(1100);
    } else if (
      currentStep.id === "s5-add-pantry" &&
      pantryAdded &&
      !liveState.showPopOutCard
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s8-generate-btn" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "cuisines" || liveState.mealFlowStep === "appliances")
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s9a-cuisines" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "appliances" || liveState.mealFlowStep === "recipes")
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s9b-appliances" &&
      liveState.activeTab === "cook-now" &&
      liveState.mealFlowStep === "recipes"
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s10b-explore-all" &&
      liveState.cookMode === "meals-to-ingredients"
    ) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s14-open-recipe" && liveState.hasOpenRecipe) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s15-shop-missing" && groceryAdded) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s15b-cook-mode" && liveState.isRecipeInCookMode) {
      advance(STEP_PAUSE_MS);
    } else if (currentStep.id === "s16-grocery-add" && groceryAdded) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s17-grocery-check" &&
      liveState.groceryCheckedCount > baselineRef.current.groceryCheckedCount
    ) {
      advance(STEP_PAUSE_MS);
    } else if (
      currentStep.id === "s18-grocery-restock" &&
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
    if (currentStep?.id === "s14-open-recipe" && !liveState.hasOpenRecipe) {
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
        <div className="w-full sm:max-w-[400px] bg-[#F4F1EA] rounded-t-[32px] sm:rounded-[32px] overflow-hidden flex flex-col shadow-2xl border border-white/80 animate-modal-sheet-bounce-in max-h-[92vh]">
          {/* Clean Solid White Header */}
          <div className="bg-white px-5 pt-4 pb-4 border-b border-slate-200/80 flex flex-col gap-3 shrink-0">
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 rounded-2xl overflow-hidden shadow-md border-2 border-white bg-[#EA580C] p-0.5 shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="CincAI Chef" className="w-full h-full object-cover rounded-[12px]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-black text-[#111315] tracking-tight leading-tight">
                  Welcome to CincAI Chef
                </h2>
                <p className="text-[11.5px] text-slate-500 font-semibold mt-0.5">
                  Pick how you&apos;d like to start cooking smarter
                </p>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="p-4 flex flex-col gap-3 overflow-y-auto no-scrollbar">
            {/* Merged Hero + 2-Column Illustrated Visual Grid */}
            <div data-testid="onboarding-2x2-grid" className="flex flex-col gap-3">
              {/* Featured Full-Width Hero Card: Full App Tour */}
              <button
                data-testid="onboarding-flow-full"
                onClick={() => startFlow("full-tour")}
                className="w-full p-4 rounded-[24px] text-white text-left flex items-center justify-between gap-3 active:scale-[0.98] transition-all cursor-pointer shadow-md relative overflow-hidden"
                style={{ backgroundColor: palette.primaryBg }}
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
                    Scan, Pantry, Cook &amp; Grocery in 60s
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

              {/* 2-Column Illustrated Cards */}
              <div className="grid grid-cols-2 gap-3">
                {/* Card 1: I Have Ingredients */}
                <button
                  data-testid="onboarding-flow-dont-know"
                  onClick={() => startFlow("dont-know")}
                  className="p-3.5 rounded-[24px] bg-white border border-slate-200/80 text-left flex flex-col justify-between gap-3 hover:border-[#004730]/40 active:scale-[0.97] transition-all cursor-pointer shadow-xs min-h-[154px]"
                  type="button"
                >
                  {/* Custom Illustrated Scan + Veggies Graphic */}
                  <div className="w-full h-16 rounded-2xl bg-emerald-50/90 flex items-center justify-center">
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
                    <div className="text-[13px] font-black text-[#111315] leading-tight">
                      Have Ingredients
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-medium leading-snug mt-1">
                      Scan fridge &amp; see what to cook
                    </div>
                  </div>
                </button>

                {/* Card 2: I Know What to Cook */}
                <button
                  data-testid="onboarding-flow-know-craving"
                  onClick={() => startFlow("know-craving")}
                  className="p-3.5 rounded-[24px] bg-white border border-slate-200/80 text-left flex flex-col justify-between gap-3 hover:border-[#EA580C]/40 active:scale-[0.97] transition-all cursor-pointer shadow-xs min-h-[154px]"
                  type="button"
                >
                  {/* Custom Illustrated Steaming Bowl Graphic */}
                  <div className="w-full h-16 rounded-2xl bg-orange-50/90 flex items-center justify-center">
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
                    <div className="text-[13px] font-black text-[#111315] leading-tight">
                      Know What to Cook
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-medium leading-snug mt-1">
                      250+ dishes &amp; shop missing
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Compact Install Fullscreen App Strip (when in browser tab) */}
            {!isStandalone && (
              <div
                data-testid="menu-install-app-card"
                className="rounded-2xl bg-white border border-emerald-200/80 p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#004730]/10 text-[#004730] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-lg">install_mobile</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-[#111315] leading-tight">
                        Install as Fullscreen App
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium">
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
                    className="px-3 py-1.5 rounded-xl bg-[#004730] text-white text-[10.5px] font-extrabold shrink-0 active:scale-95 transition-all cursor-pointer"
                    type="button"
                  >
                    {deferredPrompt ? "Install" : showInstallGuide ? "Hide" : "How?"}
                  </button>
                </div>
                {showInstallGuide && (
                  <div className="rounded-xl bg-[#F4F1EA] px-3 py-2 text-[10.5px] text-slate-700 space-y-0.5">
                    <div><strong>iPhone Safari:</strong> Tap <strong>Share (⎋)</strong> → <strong>Add to Home Screen</strong>.</div>
                    <div><strong>Android Chrome:</strong> Tap <strong>⋮ Menu</strong> → <strong>Install App</strong>.</div>
                  </div>
                )}
              </div>
            )}

            {/* Subtle Camera Permission Note */}
            <div
              data-testid="camera-permission-tip"
              className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-slate-500 px-2"
            >
              <span className="material-symbols-outlined text-sm text-[#EA580C]">photo_camera</span>
              <span>
                Tap <strong className="text-[#111315]">Allow Camera</strong> when prompted so AI Scan works.
              </span>
            </div>

            {/* Clean Skip Action */}
            <button
              data-testid="onboarding-flow-skip"
              onClick={() => onComplete()}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold text-slate-500 hover:text-[#111315] hover:bg-black/5 active:scale-[0.99] transition-all cursor-pointer"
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
  const isCenteredCard =
    !targetRect || currentStep.isSourcesCard || currentStep.isThemeFinale;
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
      !currentStep.isSourcesCard &&
      !currentStep.isThemeFinale ? (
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

      {/* High-Contrast M1 Mascot Ribbon Card */}
      <div
        className={`absolute inset-x-3 flex justify-center pointer-events-none transition-all duration-200 ${
          currentStep.allowAllClicks
            ? "top-5"
            : isCenteredCard
              ? "top-1/2 -translate-y-1/2"
              : placeCoachAbove
                ? "top-5"
                : "bottom-[82px]"
        }`}
      >
        <div
          data-testid="m1-coach-card"
          className="pointer-events-auto relative w-full max-w-[400px] rounded-2xl bg-white text-[#0F172A] px-4 pt-3.5 pb-3 shadow-[0_14px_34px_rgba(15,23,42,0.24)] border-2 border-[#004730] flex flex-col gap-2.5 animate-pop-up max-h-[82vh] overflow-visible"
        >
          {/* Peeking Orange CincAI Mascot Pot */}
          <div className="absolute -top-4 left-3.5 w-10 h-10 rounded-xl bg-[#EA580C] border-2 border-white shadow-md overflow-hidden p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="CincAI Mascot"
              className="w-full h-full object-cover rounded-[8px]"
            />
          </div>

          {/* Header Bar: Black CincAI Guide Pill + Exit */}
          <div className="flex items-center justify-between gap-2 pl-12">
            <span
              data-testid="m1-guide-label"
              className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0F172A] text-[10px] font-black uppercase tracking-wide"
            >
              CincAI Guide · {stepIdx + 1}/{activeSteps.length}
            </span>
            <button
              onClick={() => onComplete()}
              className="text-[11px] font-bold text-[#475569] hover:text-black cursor-pointer"
              type="button"
            >
              Exit
            </button>
          </div>

          {/* Crisp Black Title & Informative Body */}
          <div className="space-y-1">
            <h3 className="text-[14px] font-black text-[#0F172A] leading-tight">
              {currentStep.title}
            </h3>
            <p className="text-[12px] font-medium text-[#1E293B] leading-snug">
              {currentStep.text}
            </p>
          </div>

          {/* Fun Fact Callout */}
          {currentStep.funFact && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-2.5 py-1.5 text-[11px] font-bold text-[#0F172A]">
              {currentStep.funFact}
            </div>
          )}

          {/* 4 Colored Stat Squares Legend */}
          {currentStep.isStatLegend && (
            <div className="grid grid-cols-2 gap-1.5 text-white">
              <div className="rounded-xl bg-[#EA580C] px-2.5 py-2 flex items-center gap-2">
                <span className="text-sm font-black">8</span>
                <span className="text-[10.5px] font-extrabold leading-tight">Ingr. Needed</span>
              </div>
              <div className="rounded-xl bg-[#004730] px-2.5 py-2 flex items-center gap-2">
                <span className="text-sm font-black">20m</span>
                <span className="text-[10.5px] font-extrabold leading-tight">Est. Time</span>
              </div>
              <div className="rounded-xl bg-[#1D4ED8] px-2.5 py-2 flex items-center gap-2">
                <span className="text-sm font-black">90</span>
                <span className="text-[10.5px] font-extrabold leading-tight">Cook Score (Fuzzy)</span>
              </div>
              <div className="rounded-xl bg-[#0F766E] px-2.5 py-2 flex items-center gap-2">
                <span className="text-sm font-black">100</span>
                <span className="text-[10.5px] font-extrabold leading-tight">% Ready</span>
              </div>
            </div>
          )}

          {/* 100% Real Local Malaysian Sources */}
          {currentStep.isSourcesCard && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex flex-col gap-1.5 max-h-40 overflow-y-auto no-scrollbar">
              <span className="text-[10px] font-black text-[#0F172A] uppercase">
                Trusted Malaysian Creators (250 Recipes · 0% AI)
              </span>
              <div className="flex flex-wrap gap-1">
                {RECIPE_SOURCES.map((s) => (
                  <span
                    key={s.name}
                    className="px-2 py-0.5 rounded-lg bg-white text-[10.5px] font-bold text-[#0F172A] border border-slate-200"
                  >
                    {s.name} <span className="text-[#006948]">({s.count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Live Theme Picker Finale */}
          {currentStep.isThemeFinale && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-1.5">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => onSelectTheme(t.id)}
                    className={`p-2 rounded-xl text-left flex items-center gap-2 cursor-pointer transition-all border ${
                      themeId === t.id
                        ? "bg-[#004730] text-white border-[#004730] shadow-sm"
                        : "bg-slate-50 text-[#0F172A] border-slate-200 hover:border-[#004730]"
                    }`}
                    type="button"
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/80 shrink-0 shadow-xs"
                      style={{ backgroundColor: t.swatches[0] }}
                    />
                    <span className="text-[11px] font-extrabold truncate">{t.name}</span>
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 cursor-pointer text-[11px] font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={clearDemoOnFinish}
                  onChange={(e) => setClearDemoOnFinish(e.target.checked)}
                  className="accent-[#004730] w-3.5 h-3.5"
                />
                <span>Clear demo items so I start fresh</span>
              </label>
            </div>
          )}

          {/* Progress Bar + Action Controls */}
          <div className="flex flex-col gap-2 pt-1.5 border-t border-slate-200">
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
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
                {currentStep.helperAction === "demo-dish" && selectedFlow !== "know-craving" && (
                  <button
                    data-testid="onboarding-stock-demo-dish-btn"
                    onClick={onStockDemoDish}
                    className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-[11px] font-black shadow-sm active:scale-95 cursor-pointer"
                    type="button"
                  >
                    ✨ Stock Demo Dish
                  </button>
                )}
                {currentStep.helperAction === "demo-grocery" && (
                  <button
                    data-testid="onboarding-demo-grocery-btn"
                    onClick={onAddDemoGroceryItem}
                    className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-[11px] font-black shadow-sm active:scale-95 cursor-pointer"
                    type="button"
                  >
                    🧄 Quick Demo Garlic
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
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#0F172A] cursor-pointer"
                  type="button"
                >
                  Back
                </button>
                {currentStep.waitForClick ? (
                  <button
                    data-testid="onboarding-next-btn"
                    onClick={handleNext}
                    className="px-2 py-1.5 rounded-xl text-[10.5px] font-bold text-slate-500 hover:text-black cursor-pointer"
                    type="button"
                  >
                    Skip step
                  </button>
                ) : (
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
