"use client";

import React, { useEffect, useRef, useState } from "react";
import { getThemePalette, THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";

export type OnboardingFlowId = "full-tour" | "dont-know" | "know-craving";
export type TourTabId = "scanner" | "pantry" | "cook-now" | "grocery";
export type TourCookMode = "ingredients-to-meals" | "meals-to-ingredients";
export type TourMealStep = "prompt" | "cuisines" | "appliances" | "recipes";

export interface OnboardingLiveState {
  activeTab: TourTabId;
  showPopOutCard: boolean;
  pantryCount: number;
  mealFlowStep: TourMealStep;
  cookMode: TourCookMode;
  hasOpenRecipe: boolean;
  groceryCount: number;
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
  waitForClick?: boolean;
  allowAllClicks?: boolean;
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
    title: "3-Tier AI Brain 🧠",
    text: "Self-Trained 16-Class CNN → MobileNet → Gemini Cloud. Fast & accurate!",
  },
  {
    id: "s2-extra-modes",
    tag: "Scan · Extra Modes",
    tab: "scanner",
    targetId: "scanner-extra-modes",
    title: "Batch, Barcode & Manual",
    text: "Snap in bulk, scan packaged barcodes, upload photos, or quick-pick manually.",
  },
  {
    id: "s3-do-scan",
    tag: "Your Turn! 📸",
    tab: "scanner",
    targetId: "scanner-deck",
    waitForClick: true,
    title: "Scan Your First Item!",
    text: "Snap anything — or tap Demo Banana 🍌 below to test right now!",
    helperAction: "demo-banana",
  },
  {
    id: "s4-recheck",
    tag: "Scan · Cloud Backup",
    tab: "scanner",
    targetId: "popout-recheck-gemini",
    title: "Wrong Guess? One Tap!",
    text: "Tap Gemini Vision anytime to re-check with a smarter cloud model.",
  },
  {
    id: "s5-add-pantry",
    tag: "Your Turn! 👇",
    tab: "scanner",
    targetId: "popout-add-pantry",
    waitForClick: true,
    title: "Tap 'Add to Pantry'!",
    text: "Tap the highlighted button to dock this item into your Digital Pantry.",
  },
  {
    id: "s6-pantry-item",
    tag: "Pantry · Details",
    tab: "pantry",
    targetId: "pantry-first-card",
    title: "Edit & Inspect Anytime",
    text: "Tap the photo for details, −/+ for qty, or the unit pill for our scroll wheel!",
  },
  {
    id: "s7-pantry-controls",
    tag: "Pantry · Filters",
    tab: "pantry",
    targetId: "pantry-controls",
    title: "Filter, Sort & List View",
    text: "Filter by category, sort newest/A–Z, or toggle Grid & sleek List View.",
  },
  {
    id: "s8-generate-btn",
    tag: "Your Turn! ✨",
    tab: "pantry",
    targetId: "pantry-generate-btn",
    waitForClick: true,
    title: "Tap 'Generate Meals'!",
    text: "Pick today's cravings & kitchen tools — tap the glowing button!",
  },
  {
    id: "s9-cuisine-flow",
    tag: "Your Turn! 🍳",
    tab: "cook-now",
    mealStep: "cuisines",
    targetId: null,
    waitForClick: true,
    allowAllClicks: true,
    title: "Pick Cuisines & Appliances",
    text: "Select cuisines, tap Next for appliances, then hit Generate Recipes!",
  },
  {
    id: "s10-explore-all",
    tag: "Your Turn! 🧭",
    tab: "cook-now",
    cookMode: "ingredients-to-meals",
    mealStep: "recipes",
    targetId: "cook-explore-btn",
    waitForClick: true,
    title: "0 Matches? Tap Explore All!",
    text: "My Kitchen Match needs ≥75% ingredients. Tap the glowing Explore All tab to unlock all 250 dishes!",
    funFact: "✨ Fun fact: 0% AI-generated — 100% real local recipes from Malaysian creators!",
  },
  {
    id: "s11-cook-search",
    tag: "Cook · Search",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "cook-explore-search",
    title: "Search Any Craving 🔍",
    text: "Type Rendang, Laksa, Ayam, or any ingredient to find it instantly.",
  },
  {
    id: "s12-cook-filters",
    tag: "Cook · Sort & Filter",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "cook-sort-filter",
    title: "Sort & Filter Recipes",
    text: "Sort by Time, Ingr., or Tools — or tap Filter for Cuisine & Dish Type!",
  },
  {
    id: "s13-stat-grid",
    tag: "Cook · Smart Score",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-stat-grid",
    title: "What the 4 Squares Mean",
    text: "Tap any dish to cook now — we even auto-deduct your Pantry on Finish!",
    isStatLegend: true,
  },
  {
    id: "s14-open-recipe",
    tag: "Your Turn! 🍲",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-first-card",
    waitForClick: true,
    title: "Open a Recipe to Try!",
    text: "Tap the highlighted dish — or tap Stock Demo Dish to watch 100% Ready + auto-deduct!",
    helperAction: "demo-dish",
    funFact: "✨ Fun fact: Every recipe links to its real Malaysian creator — safe & tested!",
  },
  {
    id: "s15-shop-missing",
    tag: "Cook · Missing Items",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: "recipe-shop-missing",
    title: "Shop Missing or Start Cooking!",
    text: "Tap 'Shop Missing' to send gaps to Grocery, or 'Start Cooking' → Finish to auto-deduct Pantry!",
  },
  {
    id: "s16-grocery-add",
    tag: "Your Turn! 🛒",
    tab: "grocery",
    targetId: "grocery-add-btn",
    waitForClick: true,
    title: "Add 1 Grocery Item!",
    text: "Tap '+' to add your own item — or tap Quick Demo Garlic 🧄 below!",
    helperAction: "demo-grocery",
  },
  {
    id: "s17-grocery-check",
    tag: "Your Turn! ✅",
    tab: "grocery",
    targetId: "grocery-first-checkbox",
    waitForClick: true,
    title: "Cross Off Your Item!",
    text: "Tap the highlighted circle to mark this item as bought.",
  },
  {
    id: "s18-grocery-restock",
    tag: "Your Turn! 📦",
    tab: "grocery",
    targetId: "grocery-restock-btn",
    waitForClick: true,
    title: "Send Straight to Pantry!",
    text: "Tap the highlighted bar to fly crossed-off items into your Digital Pantry!",
  },
  {
    id: "s19-sources",
    tag: "Authentic & Saved",
    tab: "cook-now",
    cookMode: "meals-to-ingredients",
    mealStep: "recipes",
    targetId: null,
    title: "100% Local Malaysian Recipes",
    text: "Zero AI-generated recipes! Your generated meal plan also stays saved until you tap Regenerate.",
    isSourcesCard: true,
  },
  {
    id: "s20-theme-finale",
    tag: "All Set! 🎉",
    tab: "pantry",
    targetId: null,
    title: "Pick Your Theme & Enjoy!",
    text: "Switch themes live below — you're ready to cook zero-waste with CincAI!",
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
    "s9-cuisine-flow",
    "s10-explore-all",
    "s12-cook-filters",
    "s13-stat-grid",
    "s14-open-recipe",
    "s19-sources",
    "s20-theme-finale",
  ],
  "know-craving": [
    "s10-explore-all",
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
  onNavigateStep: (tab: TourTabId, cookMode?: TourCookMode, mealStep?: TourMealStep) => void;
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

export default function OnboardingSpotlight({
  containerRef,
  themeId,
  liveState,
  onNavigateStep,
  onTriggerDemoBanana,
  onStockDemoDish,
  onAddDemoGroceryItem,
  onSelectTheme,
  onComplete,
}: OnboardingSpotlightProps) {
  const palette = getThemePalette(themeId);
  const [stage, setStage] = useState<"install-check" | "welcome" | "tour">("welcome");
  const [selectedFlow, setSelectedFlow] = useState<OnboardingFlowId>("full-tour");
  const [stepIdx, setStepIdx] = useState(0);
  const [clearDemoOnFinish, setClearDemoOnFinish] = useState(false);

  // PWA Install Pre-Flight state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);

  // 4-Panel Hole-Punch Target Rect
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 430, height: 840 });

  const baselineRef = useRef({
    pantryCount: liveState.pantryCount,
    groceryCount: liveState.groceryCount,
    groceryCheckedCount: liveState.groceryCheckedCount,
  });

  // Detect browser tab vs standalone PWA on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const ua = window.navigator.userAgent || "";
    const ios = /iPad|iPhone|iPod/.test(ua);
    if (ios) {
      setIsIosSafari(true);
      setStage("install-check");
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setStage("install-check");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const flowIds = FLOW_MAP[selectedFlow];
  const activeSteps = flowIds
    .map((id) => ALL_STEPS.find((s) => s.id === id))
    .filter((s): s is MicroStep => Boolean(s));
  const currentStep = stage === "tour" ? activeSteps[stepIdx] ?? null : null;

  // Navigate to step's tab/mode on step change
  useEffect(() => {
    if (!currentStep) return;
    baselineRef.current = {
      pantryCount: liveState.pantryCount,
      groceryCount: liveState.groceryCount,
      groceryCheckedCount: liveState.groceryCheckedCount,
    };
    onNavigateStep(currentStep.tab, currentStep.cookMode, currentStep.mealStep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep?.id, stage, selectedFlow]);

  // Auto-advance the millisecond the user completes a waitForClick step!
  useEffect(() => {
    if (!currentStep || !currentStep.waitForClick) return;
    const advance = () => setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1));

    if (currentStep.id === "s3-do-scan" && liveState.showPopOutCard) {
      advance();
    } else if (
      currentStep.id === "s5-add-pantry" &&
      liveState.pantryCount > baselineRef.current.pantryCount &&
      !liveState.showPopOutCard
    ) {
      advance();
    } else if (
      currentStep.id === "s8-generate-btn" &&
      liveState.activeTab === "cook-now" &&
      (liveState.mealFlowStep === "cuisines" || liveState.mealFlowStep === "appliances")
    ) {
      advance();
    } else if (
      currentStep.id === "s9-cuisine-flow" &&
      liveState.activeTab === "cook-now" &&
      liveState.mealFlowStep === "recipes"
    ) {
      advance();
    } else if (
      currentStep.id === "s10-explore-all" &&
      liveState.cookMode === "meals-to-ingredients"
    ) {
      advance();
    } else if (currentStep.id === "s14-open-recipe" && liveState.hasOpenRecipe) {
      advance();
    } else if (
      currentStep.id === "s16-grocery-add" &&
      liveState.groceryCount > baselineRef.current.groceryCount
    ) {
      advance();
    } else if (
      currentStep.id === "s17-grocery-check" &&
      liveState.groceryCheckedCount > baselineRef.current.groceryCheckedCount
    ) {
      advance();
    } else if (
      currentStep.id === "s18-grocery-restock" &&
      liveState.pantryCount > baselineRef.current.pantryCount
    ) {
      advance();
    }
  }, [currentStep, liveState, activeSteps.length]);

  // Smooth continuous measurement + auto-scroll into view for the 4-panel hole-punch scrim
  useEffect(() => {
    if (!currentStep || !currentStep.targetId) {
      setTargetRect(null);
      return;
    }

    let scrolledOnce = false;
    const measure = () => {
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      setContainerSize({ width: cRect.width, height: cRect.height });

      const target = container.querySelector(
        `[data-tour="${currentStep.targetId}"]`
      ) as HTMLElement | null;
      if (!target) {
        setTargetRect(null);
        return;
      }
      if (!scrolledOnce) {
        scrolledOnce = true;
        target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      }
      const tRect = target.getBoundingClientRect();
      if (tRect.width < 4 || tRect.height < 4) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      const top = Math.max(4, tRect.top - cRect.top - pad);
      const left = Math.max(4, tRect.left - cRect.left - pad);
      const width = Math.min(cRect.width - left - 4, tRect.width + pad * 2);
      const height = Math.min(cRect.height - top - 4, tRect.height + pad * 2);
      setTargetRect({ top, left, width, height });
    };

    measure();
    const interval = setInterval(measure, 180);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearInterval(interval);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [currentStep, containerRef]);

  const startFlow = (flow: OnboardingFlowId) => {
    setSelectedFlow(flow);
    setStepIdx(0);
    setStage("tour");
  };

  const handleNext = () => {
    if (stepIdx < activeSteps.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      onComplete({ destinationTab: "pantry", clearDemoItems: clearDemoOnFinish });
    }
  };

  const handlePrev = () => {
    if (stepIdx > 0) {
      setStepIdx((i) => i - 1);
    } else {
      setStage("welcome");
    }
  };

  // =========================================================================
  // PRE-FLIGHT A: PWA FULLSCREEN INSTALL PROMPT (Browser Tab First-Time Only)
  // =========================================================================
  if (stage === "install-check") {
    return (
      <div
        className="absolute inset-0 z-[70] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-modal-backdrop-in"
        role="dialog"
        aria-modal="true"
        aria-label="Install CincAI App"
      >
        <div className="w-full sm:max-w-[400px] bg-[var(--zw-bg)] rounded-t-[32px] sm:rounded-[32px] neo-raised p-5 flex flex-col items-center text-center gap-4 shadow-2xl animate-modal-sheet-bounce-in">
          <div className="w-20 h-20 rounded-3xl overflow-hidden shadow-lg border-2 border-white bg-[#EA580C] p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="CincAI Mascot" className="w-full h-full object-cover rounded-[20px]" />
          </div>

          <div className="space-y-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[#004730]/10 text-[#004730] text-[10px] font-black uppercase">
              Best Experience · Fullscreen App
            </span>
            <h2 className="text-base font-black text-foreground">Install CincAI First?</h2>
            <p className="text-xs text-muted font-medium leading-relaxed">
              Add CincAI to your Home Screen and launch me from there for 100% fullscreen mode (no browser bar!).
            </p>
          </div>

          {isIosSafari ? (
            <div className="w-full rounded-2xl neo-sunken p-3 text-left text-[11px] text-foreground space-y-1">
              <div className="font-extrabold text-[#004730]">How to install on iPhone / iPad:</div>
              <div>1. Tap Safari&apos;s <strong>Share</strong> icon (square with arrow).</div>
              <div>2. Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>, then open CincAI!</div>
            </div>
          ) : (
            deferredPrompt && (
              <button
                onClick={async () => {
                  await deferredPrompt.prompt();
                  const c = await deferredPrompt.userChoice;
                  if (c.outcome === "accepted") setStage("welcome");
                }}
                className="w-full h-11 rounded-2xl bg-[#004730] text-white text-xs font-black flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-base">install_mobile</span>
                <span>Install CincAI App (1 Click)</span>
              </button>
            )
          )}

          <button
            onClick={() => setStage("welcome")}
            className="w-full py-2.5 rounded-2xl neo-raised-sm text-xs font-extrabold text-foreground active:scale-95 transition-all cursor-pointer"
            type="button"
          >
            Continue in Browser →
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PRE-FLIGHT B: PLAYFUL WELCOME + CAMERA TIP + 3 ONBOARDING MODES
  // =========================================================================
  if (stage === "welcome" || !currentStep) {
    return (
      <div
        className="absolute inset-0 z-[70] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-modal-backdrop-in"
        role="dialog"
        aria-modal="true"
        aria-label="CincAI Onboarding"
      >
        <div className="w-full sm:max-w-[430px] bg-[var(--zw-bg)] rounded-t-[32px] sm:rounded-[32px] neo-raised px-5 pt-4 pb-6 flex flex-col gap-3.5 shadow-2xl animate-modal-sheet-bounce-in max-h-[92vh] overflow-y-auto no-scrollbar">
          <div className="w-10 h-1 neo-sunken rounded-full mx-auto sm:hidden" />

          {/* Mascot Intro */}
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-md border-2 border-white bg-[#EA580C] p-0.5 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icons/icon-192.png" alt="CincAI Mascot" className="w-full h-full object-cover rounded-[13px]" />
            </div>
            <div className="min-w-0">
              <span className="px-2 py-0.5 rounded-full bg-[#004730]/10 text-[#004730] text-[9.5px] font-black uppercase">
                Hai! I&apos;m CincAI 👋
              </span>
              <h2 className="text-base font-black text-foreground leading-tight mt-0.5">
                Pick Your Interactive Tour!
              </h2>
              <p className="text-[11px] text-muted font-medium mt-0.5">
                Hands-on spotlights — I&apos;ll show you every tap!
              </p>
            </div>
          </div>

          {/* High-Contrast Camera Permission Tip */}
          <div
            data-testid="camera-permission-tip"
            className="rounded-2xl bg-amber-100 border border-amber-400 px-3 py-2.5 flex items-center gap-2 text-[11.5px] font-bold text-[#451A03] shadow-xs"
          >
            <span className="text-base shrink-0">📸</span>
            <span>
              Don&apos;t forget to tap <strong className="text-black underline">Allow Camera</strong> when prompted so AI Scan works!
            </span>
          </div>

          {/* 3 Distinct Onboarding Paths */}
          <div className="flex flex-col gap-2">
            <button
              data-testid="onboarding-flow-full"
              onClick={() => startFlow("full-tour")}
              className="w-full p-3 rounded-2xl text-white text-left flex items-center gap-3 active:scale-[0.98] transition-all cursor-pointer shadow-md"
              style={{ backgroundColor: palette.primaryBg }}
              type="button"
            >
              <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-lg shrink-0">🚀</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black">1. Full Tour (Everything!)</div>
                <div className="text-[10px] text-white/85">Scan → Pantry → Cook → Grocery → Themes</div>
              </div>
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </button>

            <button
              data-testid="onboarding-flow-dont-know"
              onClick={() => startFlow("dont-know")}
              className="w-full p-3 rounded-2xl neo-raised-sm text-left flex items-center gap-3 active:scale-[0.98] transition-all cursor-pointer"
              type="button"
            >
              <span className="w-9 h-9 rounded-xl neo-sunken flex items-center justify-center text-lg shrink-0">🥬</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold text-foreground">2. I Don&apos;t Know What to Cook</div>
                <div className="text-[10px] text-muted">I have ingredients → Scan, Pantry &amp; Generate Meals</div>
              </div>
              <span className="material-symbols-outlined text-base text-muted">chevron_right</span>
            </button>

            <button
              data-testid="onboarding-flow-know-craving"
              onClick={() => startFlow("know-craving")}
              className="w-full p-3 rounded-2xl neo-raised-sm text-left flex items-center gap-3 active:scale-[0.98] transition-all cursor-pointer"
              type="button"
            >
              <span className="w-9 h-9 rounded-xl neo-sunken flex items-center justify-center text-lg shrink-0">🍜</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold text-foreground">3. I Know What to Cook</div>
                <div className="text-[10px] text-muted">I need ingredients → Explore All, Shop Missing &amp; Grocery</div>
              </div>
              <span className="material-symbols-outlined text-base text-muted">chevron_right</span>
            </button>
          </div>

          <button
            onClick={() => onComplete()}
            className="text-[11px] font-bold text-muted hover:text-foreground py-0.5 cursor-pointer self-center"
            type="button"
          >
            Skip Tour
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE TOUR: ULTRA-LIGHT 28% 4-PANEL HOLE-PUNCH + HIGH-CONTRAST M1 RIBBON
  // =========================================================================
  const isCenteredCard =
    !targetRect || currentStep.isSourcesCard || currentStep.isThemeFinale;
  const placeCoachAbove =
    targetRect !== null && targetRect.top + targetRect.height / 2 > containerSize.height * 0.52;
  const progressPct = Math.round(((stepIdx + 1) / Math.max(1, activeSteps.length)) * 100);

  return (
    <div
      data-testid="onboarding-v2-overlay"
      className="absolute inset-0 z-[65] pointer-events-none overflow-hidden"
    >
      {/* Ultra-Light 28% 4-Panel Hole-Punch Scrim (Entire screen stays clearly visible!) */}
      {targetRect && !currentStep.allowAllClicks && !currentStep.isSourcesCard && !currentStep.isThemeFinale ? (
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
          {/* Clear Clickable Cutout Hole with Vivid Emerald Beacon Ring */}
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
          />
        </>
      ) : !currentStep.allowAllClicks ? (
        <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1.5px] pointer-events-auto" />
      ) : null}

      {/* High-Contrast M1 Mascot Ribbon Card (White Surface + Black Text + Peeking Mascot) */}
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
          {/* Peeking Bouncing Orange CincAI Mascot Pot */}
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

          {/* Crisp Black Title & High-Contrast Readable Body */}
          <div className="space-y-1">
            <h3 className="text-[14px] font-black text-[#0F172A] leading-tight">
              {currentStep.title}
            </h3>
            <p className="text-[12px] font-medium text-[#1E293B] leading-snug">
              {currentStep.text}
            </p>
          </div>

          {/* Playful Fun Fact Callout */}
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
                {currentStep.helperAction === "demo-dish" && (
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
