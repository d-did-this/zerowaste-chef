"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import MealTransitionModal, { MealTransitionVariant } from "@/components/MealTransitionModal";
import CuisinePreferenceView from "@/components/CuisinePreferenceView";
import KitchenSetupView from "@/components/KitchenSetupView";
import RecipeMatchesView from "@/components/RecipeMatchesView";
import RecipeDetailModal from "@/components/RecipeDetailModal";
import GroceryRestockView from "@/components/GroceryRestockView";
import ThemeSettingsModal from "@/components/ThemeSettingsModal";
import ManualPantryModal from "@/components/ManualPantryModal";
import BarcodeScannerModal, { BarcodeProductResult } from "@/components/BarcodeScannerModal";
import BatchReviewModal, { BatchScanItem } from "@/components/BatchReviewModal";
import WheelUnitPickerModal from "@/components/WheelUnitPickerModal";
import PwaInstallBanner from "@/components/PwaInstallBanner";
import TabHelpModal, { HelpTabId } from "@/components/TabHelpModal";
import SettingsView from "@/components/SettingsView";
import OnboardingSpotlight, {
  TourCookMode,
  TourMealStep,
  TourTabId,
} from "@/components/OnboardingSpotlight";
import { hasCompletedOnboarding, markOnboardingCompleted } from "@/utils/onboardingStorage";
import {
  buildGeneratedRecipeSnapshot,
  calculateMatchedRecipes,
  GeneratedRecipeSnapshot,
  MatchedRecipeResult,
} from "@/utils/recipesDb";
import {
  addCustomGroceryItem,
  getGroceryList,
  GroceryItem,
  restoreGroceryListSnapshot,
} from "@/utils/groceryStorage";
import { launchToNavTab, NavDockEventDetail, NavDockTarget } from "@/utils/flyToNavAnimation";
import { playSfx, SfxType, triggerMicroHaptic } from "@/utils/soundEffects";
import { getSavedTheme, getThemePalette, saveTheme, THEME_OPTIONS, ThemeId } from "@/utils/themeStorage";
import {
  runCustomCincaiClassification,
  runMobileNetV4Classification,
  runPredefinedCnnClassification,
  MobileNetModel,
} from "@/utils/cnnProduceScanner";
import type * as tfType from "@tensorflow/tfjs";
import { findMatchingMalaysianIngredient } from "@/utils/malaysianIngredients";
import { getPantryCategoryVisual } from "@/utils/foodSemantics";
import {
  getPantryItems,
  savePantryItem,
  deletePantryItem,
  restorePantryItemsSnapshot,
  updatePantryItemQuantity,
  updatePantryItemUnit,
  PantryItem,
  LAST_UPDATED_KEY,
} from "@/utils/pantryStorage";

const QUANTIFIER_LIST = [
  { unit: "biji", en: "pieces (round)" },
  { unit: "batang", en: "stalks / cobs" },
  { unit: "helai", en: "leaves" },
  { unit: "biji / buah", en: "fruits" },
  { unit: "ekor", en: "whole (fish/meat)" },
  { unit: "ketul", en: "pieces (meat)" },
  { unit: "keping", en: "slices" },
  { unit: "ikat", en: "bunch" },
  { unit: "g", en: "grams" },
  { unit: "kg", en: "kilos" },
  { unit: "botol", en: "bottles" },
  { unit: "cup", en: "cups" },
  { unit: "kotak", en: "boxes" },
  { unit: "paket", en: "packs" },
];

const TAB_ORDER = ["scanner", "pantry", "cook-now", "grocery", "settings"] as const;

const DEMO_TESTER_IMAGES = [
  { url: "/benchmark/v3/bananas.jpg", label: "Bananas" },
  { url: "/benchmark/v3/apples.jpg", label: "Apples" },
  { url: "/benchmark/v3/broccoli.jpg", label: "Broccoli" },
  { url: "/benchmark/v3/chicken.jpg", label: "Chicken" },
  { url: "/benchmark/v3/mushroom.jpg", label: "Mushroom" },
  { url: "/benchmark/v3/oranges.jpg", label: "Oranges" },
  { url: "/benchmark/v3/sweet_peppers.jpg", label: "Sweet Peppers" },
  { url: "/benchmark/v3/potato.jpg", label: "Potato" },
];

export default function OfficialV3Client({
  demoMode = false,
  tier3PrimaryProvider = "gemini",
  experimentalNav = false,
  navVariant,
}: {
  demoMode?: boolean;
  tier3PrimaryProvider?: "gemini" | "groq";
  experimentalNav?: boolean;
  navVariant?: "classic" | "notch" | "merged";
}) {
  const resolvedNavVariant: "classic" | "notch" | "merged" =
    navVariant ?? (experimentalNav ? "notch" : "classic");
  const [helpTab, setHelpTab] = useState<HelpTabId | null>(null);
  const demoScanIdxRef = useRef<number>(0);
  const [activeTab, setActiveTab] = useState<"scanner" | "pantry" | "cook-now" | "grocery" | "settings">("pantry");
  const activeTabIndex = TAB_ORDER.indexOf(activeTab);

  // Theme Settings & Real Meal Flow Preferences State
  const [theme, setTheme] = useState<ThemeId>("pandan-hero");
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [transitionVariant, setTransitionVariant] = useState<MealTransitionVariant | null>(null);
  const [mealFlowStep, setMealFlowStep] = useState<"cuisines" | "appliances" | "recipes" | "prompt">("prompt");
  const [mealStepDir, setMealStepDir] = useState<"forward" | "back" | null>(null);
  const [hasGeneratedMeals, setHasGeneratedMeals] = useState<boolean>(false);
  const [cuisinesState, setCuisinesState] = useState<Record<string, boolean>>({
    any: false,
    malay: false,
    chinese: false,
    indian: false,
    "sabah-sarawak": false,
    others: false,
  });
  const [appliancesState, setAppliancesState] = useState<Record<string, boolean>>({
    microwave: false,
    blender: false,
    rice_cooker: false,
    pot: false,
    air_fryer: false,
    stove: true,
    wok: false,
    oven: false,
  });

  const [selectedRecipeForDetail, setSelectedRecipeForDetail] = useState<MatchedRecipeResult | null>(null);
  const [generatedSnapshot, setGeneratedSnapshot] = useState<GeneratedRecipeSnapshot | null>(null);
  const [groceryItems, setGroceryItems] = useState<GroceryItem[]>([]);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [tourCookMode, setTourCookMode] = useState<TourCookMode | null>(null);
  const [currentCookMode, setCurrentCookMode] = useState<TourCookMode>("ingredients-to-meals");
  const appShellRef = useRef<HTMLDivElement | null>(null);

  const pendingGroceryCount = useMemo(
    () => groceryItems.filter((item) => !item.checked).length,
    [groceryItems]
  );

  const matchCount = useMemo(() => {
    return calculateMatchedRecipes(cuisinesState, appliancesState);
  }, [cuisinesState, appliancesState]);

  const selectedCuisineLabels = useMemo(() => {
    if (cuisinesState.any) return ["All Cuisines (6)"];
    const labels: string[] = [];
    if (cuisinesState.malay) labels.push("Malay");
    if (cuisinesState.chinese) labels.push("Chinese");
    if (cuisinesState.indian) labels.push("Indian");
    if (cuisinesState["sabah-sarawak"]) labels.push("Borneo");
    if (cuisinesState.others) labels.push("Others");
    return labels;
  }, [cuisinesState]);

  const selectedApplianceCount = useMemo(
    () => Object.values(appliancesState).filter(Boolean).length,
    [appliancesState]
  );

  const startMealFlow = useCallback(() => {
    setTransitionVariant("start");
  }, []);

  const goToRecipesWithTransition = useCallback(() => {
    setTransitionVariant("to-recipes");
  }, []);

  const handleGoToCuisines = useCallback(() => {
    setMealStepDir("back");
    setMealFlowStep("cuisines");
  }, []);

  const handleAddPantryItemsFromCook = useCallback(() => {
    setSelectedRecipeForDetail(null);
    setActiveTab("scanner");
  }, []);

  const [isRecipeInCookMode, setIsRecipeInCookMode] = useState(false);

  const handleSelectRecipeFromCook = useCallback((recipe: MatchedRecipeResult) => {
    setIsRecipeInCookMode(false);
    setSelectedRecipeForDetail(recipe);
  }, []);

  const handleOnboardingNavigate = useCallback(
    (tab: TourTabId, cookMode?: TourCookMode, mealStep?: TourMealStep, keepRecipeOpen?: boolean) => {
      if (!keepRecipeOpen) {
        setSelectedRecipeForDetail(null);
        setIsRecipeInCookMode(false);
      }
      if (tab === "cook-now") {
        if (mealStep === "cuisines" || mealStep === "appliances") {
          setMealFlowStep(mealStep);
        } else {
          setHasGeneratedMeals(true);
          setMealFlowStep("recipes");
          setGeneratedSnapshot((prev) =>
            prev ?? buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, getPantryItems(), 75)
          );
          if (cookMode) {
            setTourCookMode(cookMode);
            setCurrentCookMode(cookMode);
          }
        }
      }
      setActiveTab(tab);
    },
    [cuisinesState, appliancesState]
  );

  const tourBackupRef = useRef<{
    pantry: ReturnType<typeof getPantryItems>;
    grocery: ReturnType<typeof getGroceryList>;
  } | null>(null);

  const handlePrepareTourStart = useCallback(() => {
    if (!tourBackupRef.current) {
      tourBackupRef.current = {
        pantry: getPantryItems(),
        grocery: getGroceryList(),
      };
    }
    restorePantryItemsSnapshot([]);
    setCards([]);
    restoreGroceryListSnapshot([]);
    setGroceryItems([]);
    setShowPopOutCard(false);
    setSelectedRecipeForDetail(null);
    setIsRecipeInCookMode(false);
    setIsManualModalOpen(false);
    setIsBarcodeModalOpen(false);
    setIsBatchReviewOpen(false);
    setIsThemeModalOpen(false);
    setSelectedCat("all");
    setSearchQuery("");
  }, []);

  const handleOpenFirstRecipeForTour = useCallback(() => {
    const snap =
      generatedSnapshot ??
      buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, getPantryItems(), 75);
    const first = snap.allExploreScored[0];
    if (first) {
      setIsRecipeInCookMode(false);
      setSelectedRecipeForDetail(first);
    }
  }, [generatedSnapshot, cuisinesState, appliancesState]);

  // Global Tactile SFX & Micro-Haptic Delegation across all enabled interactive controls
  useEffect(() => {
    const shell = appShellRef.current;
    if (!shell) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, [role="button"], [role="checkbox"], [data-sfx]'
      ) as HTMLElement | null;
      if (!interactive) return;
      if (
        (interactive as HTMLButtonElement).disabled ||
        interactive.getAttribute("aria-disabled") === "true"
      ) {
        return;
      }
      const sfxAttr = interactive.getAttribute("data-sfx");
      if (sfxAttr === "none") return;
      const sfxType = (sfxAttr as SfxType | null) || "tap";
      playSfx(sfxType);
      triggerMicroHaptic(6);
    };
    shell.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => shell.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const handleOnboardingComplete = useCallback(
    (options?: {
      destinationTab?: TourTabId;
      cookMode?: TourCookMode;
      clearDemoItems?: boolean;
    }) => {
      markOnboardingCompleted();
      setIsOnboardingOpen(false);
      setSelectedRecipeForDetail(null);
      setIsRecipeInCookMode(false);
      setShowPopOutCard(false);
      if (tourBackupRef.current) {
        const backup = tourBackupRef.current;
        tourBackupRef.current = null;
        restorePantryItemsSnapshot(backup.pantry);
        setCards(backup.pantry);
        restoreGroceryListSnapshot(backup.grocery);
        setGroceryItems(backup.grocery);
      }
      if (options?.destinationTab) {
        if (options.destinationTab === "cook-now") {
          setHasGeneratedMeals(true);
          setMealFlowStep("recipes");
          setGeneratedSnapshot((prev) =>
            prev ?? buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, getPantryItems(), 75)
          );
          if (options.cookMode) setTourCookMode(options.cookMode);
        }
        setActiveTab(options.destinationTab);
      }
    },
    [cuisinesState, appliancesState]
  );

  const handleTriggerDemoBananaScan = useCallback(async () => {
    playSfx("shutter");
    const bananaSvg = encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="448" height="448" viewBox="0 0 448 448"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#064e3b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><rect width="448" height="448" fill="url(#bg)"/><circle cx="224" cy="224" r="140" fill="#fef3c7" fill-opacity="0.12"/><text x="224" y="270" font-size="185" text-anchor="middle">🍌</text><text x="224" y="392" font-family="sans-serif" font-size="22" font-weight="bold" fill="#a7f3d0" text-anchor="middle">DEMO SCAN · PISANG</text></svg>`
    );
    const demoDataUrl = `data:image/svg+xml;charset=utf-8,${bananaSvg}`;
    setActiveTab("scanner");
    setCapturedPhotoUrl(demoDataUrl);
    setIsScanning(true);
    setScanProgress(22);
    setScanStatusStep("T1 · Checking Self-Trained CNN...");
    setScanTrace([
      { id: "custom", label: "T1 · CNN", status: "running", detail: "Checking..." },
      { id: "mobilenet", label: "T2 · EDGE", status: "pending", detail: "Standby" },
      { id: "gemini", label: "T3 · CLOUD", status: "pending", detail: "Standby" },
    ]);

    await new Promise((r) => setTimeout(r, 420));
    setScanProgress(58);
    setScanStatusStep("T1 Other → Checking MobileNet-1K...");
    setScanTrace([
      { id: "custom", label: "T1 · CNN", status: "escalated", detail: "Other 91%" },
      { id: "mobilenet", label: "T2 · EDGE", status: "running", detail: "Checking..." },
      { id: "gemini", label: "T3 · CLOUD", status: "pending", detail: "Standby" },
    ]);

    await new Promise((r) => setTimeout(r, 480));
    setScanProgress(100);
    setScanStatusStep("✓ Banana (96%) · Edge Match!");
    setScanTrace([
      { id: "custom", label: "T1 · CNN", status: "escalated", detail: "Other 91%" },
      { id: "mobilenet", label: "T2 · EDGE", status: "success", detail: "Banana 96%" },
      { id: "gemini", label: "T3 · CLOUD", status: "skipped", detail: "0 API" },
    ]);

    setDetectedItemName("Banana");
    setDetectedMalayName("Pisang");
    setDetectedCategory("Produce");
    setDetectedConfidence(96);
    setDetectedSubtitle("Demo Produce • Produce");
    setDetectedEmoji("🍌");
    setDetectedEngineUsed("Demo Onboarding Scan");
    setDetectedCulinaryNote("Ripe Malaysian Pisang (Onboarding Demo). Great for Cekodok or smoothies!");
    setPopPortion(3);
    setPopUnit("biji");

    await new Promise((r) => setTimeout(r, 450));
    setIsScanning(false);
    setShowPopOutCard(true);
  }, []);

  const handleAddDemoGroceryItem = useCallback(() => {
    const updated = addCustomGroceryItem({
      name: "Garlic",
      quantity: 1,
      unit: "pcs",
      recipeName: "Onboarding Demo",
    });
    setGroceryItems(updated);
    showToast("Added Garlic to your Grocery List!");
  }, []);

  const handleStockDemoDish = useCallback(() => {
    const currentPantry = getPantryItems();
    const snap =
      generatedSnapshot ??
      buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, currentPantry, 75);
    const targetRecipe = snap.allExploreScored[0];
    if (!targetRecipe) return;

    let added = 0;
    for (const ing of targetRecipe.analysis.missingItems) {
      savePantryItem({
        name: ing.cleanName,
        nameMalay: ing.cleanName,
        category: "Produce",
        quantity: 2,
        unit: "pcs",
        emoji: "🥘",
        confidence: 100,
        engineUsed: "Demo Onboarding Scan",
        culinaryNote: `Stocked for ${targetRecipe.name} (Onboarding Demo)`,
      });
      added++;
    }
    const nextPantry = getPantryItems();
    setCards(nextPantry);
    setGeneratedSnapshot(
      buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, nextPantry, 75)
    );
    showToast(
      added > 0
        ? `Stocked ${added} items for ${targetRecipe.name} — now 100% Ready! Tap it to cook!`
        : `${targetRecipe.name} is 100% Ready — tap it to try Finish & auto-deduct!`
    );
  }, [generatedSnapshot, cuisinesState, appliancesState]);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [smartHintsEnabled, setSmartHintsEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("cincai_smart_hints") !== "false";
  });
  const [smartHintDismissed, setSmartHintDismissed] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHintsChanged = (e: Event) => {
      const enabled = (e as CustomEvent<boolean>).detail;
      setSmartHintsEnabled(Boolean(enabled));
      if (enabled) setSmartHintDismissed(false);
    };
    window.addEventListener("cincai-smart-hints-changed", onHintsChanged);
    return () => window.removeEventListener("cincai-smart-hints-changed", onHintsChanged);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    setTheme(getSavedTheme());
  }, []);

  const handleSelectTheme = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    saveTheme(nextTheme);
  };

  const palette = getThemePalette(theme);
  const isPandanHero = palette.isHeroDark;
  const showFoodAccents = palette.showCategoryLabels;

  const [navDockPulse, setNavDockPulse] = useState<{
    tab: NavDockTarget;
    badgeText: string;
    tone: "emerald" | "orange";
    id: number;
  } | null>(null);
  const [isAddingPopOut, setIsAddingPopOut] = useState<boolean>(false);
  const scannerPreviewRef = useRef<HTMLDivElement | null>(null);
  const scannerInfoCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let clearTimer: ReturnType<typeof setTimeout> | null = null;
    const onNavDock = (e: Event) => {
      const detail = (e as CustomEvent<NavDockEventDetail>).detail;
      if (!detail) return;
      setNavDockPulse({
        tab: detail.targetTab,
        badgeText: detail.badgeText,
        tone: detail.tone,
        id: Date.now(),
      });
      if (clearTimer) clearTimeout(clearTimer);
      clearTimer = setTimeout(() => {
        setNavDockPulse(null);
      }, 1200);
    };
    window.addEventListener("zw-nav-dock", onNavDock);
    return () => {
      window.removeEventListener("zw-nav-dock", onNavDock);
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, []);

  // -------------------------------------------------------------
  // PANTRY STATE & DYNAMIC RELATIVE TIME ("Updated ... ago")
  // -------------------------------------------------------------
  const [cards, setCards] = useState<PantryItem[]>([]);
  const [lastUpdatedText, setLastUpdatedText] = useState<string>("just now");

  const refreshRelativeTime = useCallback(() => {
    if (typeof window === "undefined") return;
    const tsStr = localStorage.getItem(LAST_UPDATED_KEY);
    if (!tsStr) {
      setLastUpdatedText("just now");
      return;
    }
    const diffMs = Date.now() - parseInt(tsStr, 10);
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) {
      setLastUpdatedText("just now");
    } else if (diffSec < 3600) {
      setLastUpdatedText(`${Math.floor(diffSec / 60)}m ago`);
    } else if (diffSec < 86400) {
      setLastUpdatedText(`${Math.floor(diffSec / 3600)}h ago`);
    } else {
      setLastUpdatedText(`${Math.floor(diffSec / 86400)}d ago`);
    }
  }, []);

  // Hydrate pantry items from localStorage
  const loadPantry = useCallback(() => {
    const stored = getPantryItems();
    setCards(stored);
    refreshRelativeTime();
  }, [refreshRelativeTime]);

  useEffect(() => {
    const storedPantry = getPantryItems();
    setCards(storedPantry);
    refreshRelativeTime();
    setGroceryItems(getGroceryList());
    try {
      const savedPlan = localStorage.getItem("zerowaste_chef_meal_plan_v1");
      if (savedPlan) {
        const parsed = JSON.parse(savedPlan);
        if (parsed?.hasGenerated) {
          const nextCuisines = parsed.cuisinesState || cuisinesState;
          const nextAppliances = parsed.appliancesState || appliancesState;
          setHasGeneratedMeals(true);
          setMealFlowStep("recipes");
          if (parsed.cuisinesState) setCuisinesState(parsed.cuisinesState);
          if (parsed.appliancesState) setAppliancesState(parsed.appliancesState);
          setGeneratedSnapshot(
            buildGeneratedRecipeSnapshot(nextCuisines, nextAppliances, storedPantry, 75)
          );
        }
      }
    } catch {
      // ignore malformed saved meal plan
    }
    if (!hasCompletedOnboarding() && storedPantry.length === 0 && !localStorage.getItem("zerowaste_chef_meal_plan_v1")) {
      setIsOnboardingOpen(true);
    }
    const interval = setInterval(refreshRelativeTime, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshRelativeTime]);

  // Pre-compute and store recipe matches cleanly during Generate / Regenerate transition screen
  useEffect(() => {
    if (transitionVariant !== "to-recipes") return;
    const t = setTimeout(() => {
      setGeneratedSnapshot(
        buildGeneratedRecipeSnapshot(cuisinesState, appliancesState, cards, 75)
      );
    }, 60);
    return () => clearTimeout(t);
  }, [transitionVariant, cuisinesState, appliancesState, cards]);

  // Search state
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Filter & Sort
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [selectedCatLabel, setSelectedCatLabel] = useState<string>("All");
  const [selectedCatIcon, setSelectedCatIcon] = useState<string>("apps");
  const [selectedSort, setSelectedSort] = useState<string>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Dropdowns & Modals
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState<boolean>(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState<boolean>(false);
  const [activeUnitCardId, setActiveUnitCardId] = useState<string | null>(null);
  const [cardToDelete, setCardToDelete] = useState<PantryItem | null>(null);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<PantryItem | null>(null);

  // -------------------------------------------------------------
  // CAMERA STREAMER (Works on Phone Back Camera & Desktop Webcam)
  // -------------------------------------------------------------
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isCameraStarting, setIsCameraStarting] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [isTorchSupported, setIsTorchSupported] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<string>("1x");

  // -------------------------------------------------------------
  // 3-TIER HYBRID ENGINE: CINCAI CUSTOM CNN -> MOBILENET V4 -> GEMINI
  // -------------------------------------------------------------
  const customModelRef = useRef<tfType.LayersModel | null>(null);
  const customLabelsRef = useRef<string[]>([]);
  const modelV4Ref = useRef<tfType.GraphModel | null>(null);
  const modelV2FallbackRef = useRef<MobileNetModel | null>(null);
  const [modelStatus, setModelStatus] = useState<"loading" | "ready" | "error">("loading");

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [scanStatusStep, setScanStatusStep] = useState<string>("");
  const [scanTrace, setScanTrace] = useState<
    Array<{
      id: "custom" | "mobilenet" | "gemini";
      label: string;
      status: "pending" | "running" | "success" | "escalated" | "skipped" | "failed";
      detail: string;
    }>
  >([]);
  const [isRecheckingGemini, setIsRecheckingGemini] = useState<boolean>(false);
  const [recheckStage, setRecheckStage] = useState<string>("Encoding frame...");

  const [showPopOutCard, setShowPopOutCard] = useState<boolean>(false);

  // Subtle warm chime whenever AI Scan Pop-Out Result appears
  const prevPopOutRef = useRef(false);
  useEffect(() => {
    if (showPopOutCard && !prevPopOutRef.current) {
      playSfx("success");
    }
    prevPopOutRef.current = showPopOutCard;
  }, [showPopOutCard]);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string>("");

  // Manual Entry, Barcode Scanner & Background Batch Scan states
  const [isManualModalOpen, setIsManualModalOpen] = useState<boolean>(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState<boolean>(false);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [batchItems, setBatchItems] = useState<BatchScanItem[]>([]);
  const [isBatchReviewOpen, setIsBatchReviewOpen] = useState<boolean>(false);
  const [showClearBatchModal, setShowClearBatchModal] = useState<boolean>(false);
  const prevBatchPendingRef = useRef<number>(0);
  const batchSeqRef = useRef<number>(0);

  // Pop-Out Card (View 2) States
  const [detectedItemName, setDetectedItemName] = useState<string>("Fresh Produce");
  const [detectedMalayName, setDetectedMalayName] = useState<string>("");
  const [detectedCategory, setDetectedCategory] = useState<string>("Produce");
  const [detectedConfidence, setDetectedConfidence] = useState<number>(95);
  const [detectedSubtitle, setDetectedSubtitle] = useState<string>("Smart Stock AI");
  const [detectedEmoji, setDetectedEmoji] = useState<string>("🥬");
  const [detectedEngineUsed, setDetectedEngineUsed] = useState<string>("MobileNet v4 Edge AI");
  const [popPortion, setPopPortion] = useState<number>(1);
  const [popUnit, setPopUnit] = useState<string>("biji");
  const [isPopUnitOpen, setIsPopUnitOpen] = useState<boolean>(false);
  const [popNote, setPopNote] = useState<string>("");
  const [detectedCulinaryNote, setDetectedCulinaryNote] = useState<string>("");
  const [showNonFoodModal, setShowNonFoodModal] = useState<boolean>(false);
  const [nonFoodReason, setNonFoodReason] = useState<string>("");

  // Toast (Pop-up from bottom with animated SVG tick, optional Undo action & smooth exit)
  const [toastState, setToastState] = useState<{
    msg: string;
    exiting: boolean;
    id: number;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const toastHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = () => {
    if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current) clearTimeout(toastClearTimerRef.current);
    setToastState((prev) => {
      if (!prev) return null;
      const targetId = prev.id;
      toastClearTimerRef.current = setTimeout(() => {
        setToastState((curr) => (curr && curr.id === targetId ? null : curr));
      }, 320);
      return { ...prev, exiting: true };
    });
  };

  const showToast = (msg: string, action?: { label: string; onClick: () => void }) => {
    if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current) clearTimeout(toastClearTimerRef.current);

    const id = Date.now();
    setToastState({ msg, exiting: false, id, action });

    toastHideTimerRef.current = setTimeout(() => {
      setToastState((prev) => (prev && prev.id === id ? { ...prev, exiting: true } : prev));
      toastClearTimerRef.current = setTimeout(() => {
        setToastState((prev) => (prev && prev.id === id ? null : prev));
      }, 320);
    }, action ? 4200 : 2400);
  };

  const handleFinishCooking = (recipe: MatchedRecipeResult) => {
    playSfx("success");
    const deductedItems: Array<{
      id: string;
      name: string;
      unit: string;
      emoji: string;
      imageUrl?: string;
    }> = [];
    const seenIds = new Set<string>();
    for (const item of recipe.analysis.haveItems) {
      const p = item.matchedPantryItem;
      if (p && !seenIds.has(p.id)) {
        seenIds.add(p.id);
        updatePantryItemQuantity(p.id, Math.max(0, Number(p.quantity) - 1));
        deductedItems.push({
          id: p.id,
          name: p.name,
          unit: p.unit,
          emoji: p.emoji,
          imageUrl: p.imageUrl,
        });
      }
    }

    setSelectedRecipeForDetail(null);

    if (deductedItems.length > 0) {
      loadPantry();
      const shellRect = appShellRef.current?.getBoundingClientRect();
      const centerSourceRect = shellRect
        ? new DOMRect(
            shellRect.left + shellRect.width * 0.2,
            shellRect.top + shellRect.height * 0.35,
            shellRect.width * 0.6,
            110
          )
        : undefined;

      launchToNavTab({
        targetTab: "pantry",
        badgeText: `-${deductedItems.length}`,
        badgeTone: "orange",
        durationMs: 1250,
        items: deductedItems.slice(0, 4).map((it) => ({
          label: `−1 ${it.name}`,
          subtitle: `−1 ${it.unit} • Used in ${recipe.name}`,
          emoji: it.emoji,
          imageUrl: it.imageUrl,
          tone: "orange" as const,
          sourceRect: centerSourceRect,
        })),
        onDockImpact: () => {
          showToast(
            `Cooked ${recipe.name}! Deducted −1 from ${deductedItems.length} pantry item${
              deductedItems.length > 1 ? "s" : ""
            }.`
          );
        },
      });
    } else {
      showToast(`Finished cooking ${recipe.name}!`);
    }
  };

  // Close menus on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setIsFilterMenuOpen(false);
      setIsSortMenuOpen(false);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  // Initialize TensorFlow.js 3-Tier Edge Models (Custom 16-Class CNN + MobileNet-1K) on Mount
  useEffect(() => {
    let isMounted = true;
    const initModels = async () => {
      try {
        setModelStatus("loading");
        const tf = await import("@tensorflow/tfjs");
        await tf.ready();

        const loadCustomTier1 = async () => {
          try {
            const [loadedCustom, metaRes] = await Promise.all([
              tf.loadLayersModel("/models/cincai-produce/model.json"),
              fetch("/models/cincai-produce/metadata.json"),
            ]);
            const meta = await metaRes.json().catch(() => null);
            if (isMounted) {
              customModelRef.current = loadedCustom;
              customLabelsRef.current = Array.isArray(meta?.labels) ? meta.labels : [];
              setModelStatus("ready");
            }
          } catch (err) {
            console.warn("CincAI Custom CNN load error (falling back to Tier 2/3):", err);
          }
        };

        const loadMobileNetTier2 = async () => {
          try {
            const loaded = await tf.loadGraphModel(
              "https://tfhub.dev/google/tfjs-model/imagenet/mobilenet_v3_large_100_224/classification/5/default/1",
              { fromTFHub: true }
            );
            if (isMounted) {
              modelV4Ref.current = loaded;
              setModelStatus("ready");
            }
          } catch {
            try {
              const mobilenet = await import("@tensorflow-models/mobilenet");
              const fallback = await mobilenet.load({ version: 2, alpha: 1.0 });
              if (isMounted) {
                modelV2FallbackRef.current = fallback as unknown as MobileNetModel;
                setModelStatus("ready");
              }
            } catch (fallbackErr) {
              console.warn("MobileNet Tier 2 fallback load error:", fallbackErr);
            }
          }
        };

        await Promise.allSettled([loadCustomTier1(), loadMobileNetTier2()]);
        if (isMounted) {
          setModelStatus("ready");
        }
      } catch (err) {
        console.warn("Edge model init error:", err);
        if (isMounted) {
          setModelStatus("ready"); // Graceful fallback to Gemini Cloud
        }
      }
    };
    initModels();
    return () => {
      isMounted = false;
    };
  }, []);

  // Camera Management using `{ ideal: facingMode }`
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setIsCameraStarting(true);
      setCameraError(null);
      stopCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera not supported on this browser context");
      }

      // Primary attempt with facingMode (ideal for phones)
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch (primaryErr) {
        console.warn("Primary camera constraint failed, retrying generic video constraint:", primaryErr);
        // Fallback for laptop webcams / external USB webcams that reject facingMode
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
        };
        await videoRef.current.play().catch(() => {});
        setIsCameraActive(true);
      }

      const track = stream.getVideoTracks()[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const caps = track?.getCapabilities ? (track.getCapabilities() as any) : {};
      setIsTorchSupported(Boolean(caps?.torch));
      setIsTorchOn(false);
    } catch (err: unknown) {
      console.warn("Camera init failed:", err);
      setIsCameraActive(false);
      setCameraError(
        err instanceof Error
          ? err.message
          : "Camera access unavailable. Please grant permissions in your browser."
      );
    } finally {
      setIsCameraStarting(false);
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (activeTab === "scanner" && !showPopOutCard) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [activeTab, showPopOutCard, startCamera, stopCamera]);

  // Flip Camera
  const toggleCameraFacing = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
    showToast("Switching camera sensor...");
  };

  // Toggle Torch
  const toggleTorch = async () => {
    if (!streamRef.current) {
      setIsTorchOn(!isTorchOn);
      showToast(isTorchOn ? "Torch deactivated" : "Torch activated");
      return;
    }
    const track = streamRef.current.getVideoTracks()[0];
    if (track && isTorchSupported) {
      try {
        const nextState = !isTorchOn;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (track as any).applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setIsTorchOn(nextState);
        showToast(nextState ? "Torch activated" : "Torch deactivated");
      } catch {
        setIsTorchOn(!isTorchOn);
      }
    } else {
      setIsTorchOn(!isTorchOn);
      showToast(isTorchOn ? "Torch deactivated" : "Torch activated");
    }
  };

  // Zoom Handler
  const handleSetZoom = async (z: string) => {
    setZoomLevel(z);
    const factor = parseFloat(z) || 1;
    if (streamRef.current) {
      const track = streamRef.current.getVideoTracks()[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (track && typeof (track as any).getCapabilities === "function") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const caps = (track as any).getCapabilities();
        if (caps?.zoom) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (track as any).applyConstraints({
              advanced: [{ zoom: Math.min(caps.zoom.max, Math.max(caps.zoom.min, factor)) }],
            });
          } catch {
            // CSS fallback
          }
        }
      }
    }
    showToast(`Zoom set to ${z}`);
  };

  const numZoom = parseFloat(zoomLevel) || 1;

  // -------------------------------------------------------------
  // 3-TIER HYBRID PIPELINE (CincAI Custom CNN -> MobileNet-1K -> Gemini)
  // -------------------------------------------------------------
  const runHybridPipeline = async (sourceCanvas: HTMLCanvasElement, previewDataUrl: string) => {
    const yieldPaint = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          setTimeout(resolve, 45);
        })
      );

    setIsScanning(true);
    setScanProgress(18);
    setScanStatusStep("T1 · Checking Self-Trained CNN...");
    setScanTrace([
      { id: "custom", label: "T1 · CNN", status: "running", detail: "Checking..." },
      { id: "mobilenet", label: "T2 · EDGE", status: "pending", detail: "Standby" },
      { id: "gemini", label: "T3 · CLOUD", status: "pending", detail: "Standby" },
    ]);

    // Yield one frame so the A1 Bottom Glass Dock paints immediately on shutter snap
    await yieldPaint();

    const updateTrace = (
      id: "custom" | "mobilenet" | "gemini",
      status: "pending" | "running" | "success" | "escalated" | "skipped" | "failed",
      detail: string
    ) => {
      setScanTrace((prev) =>
        prev.map((step) => (step.id === id ? { ...step, status, detail } : step))
      );
    };

    // TIER 1: CincAI Custom 16-Class CNN (15 Malaysian/Produce Classes + "Other" OOD Gate)
    try {
      if (customModelRef.current && customLabelsRef.current.length > 0) {
        setScanProgress(32);
        setScanStatusStep("T1 · Running Self-Trained CNN...");

        const customResult = await runCustomCincaiClassification(
          customModelRef.current,
          customLabelsRef.current,
          sourceCanvas
        );

        if (customResult?.passedGate) {
          updateTrace(
            "custom",
            "success",
            `${customResult.topIngredient.name} ${customResult.confidence}%`
          );
          updateTrace("mobilenet", "skipped", "Bypassed");
          updateTrace("gemini", "skipped", "0 API");
          setScanProgress(85);
          setScanStatusStep(`✓ ${customResult.topIngredient.name} (${customResult.confidence}%)`);
          await yieldPaint();

          const local = findMatchingMalaysianIngredient(
            customResult.topIngredient.name,
            customResult.topIngredient.category
          );

          const resolvedName = customResult.topIngredient.name;
          const resolvedMalay =
            customResult.topIngredient.nameMalay || (local ? local.nameMalay : "");
          const resolvedUnit =
            local?.defaultUnit ||
            (customResult.topIngredient.category === "Fruit" ? "biji" : "pcs");
          const resolvedCat = local?.category || "Produce";
          const resolvedEmoji = customResult.topIngredient.emoji || "🥬";

          setDetectedItemName(resolvedName);
          setDetectedMalayName(resolvedMalay);
          setDetectedCategory(resolvedCat);
          setDetectedConfidence(customResult.confidence);
          setDetectedSubtitle(`Farm Fresh • ${resolvedCat}`);
          setDetectedEmoji(resolvedEmoji);
          setDetectedEngineUsed("CincAI Custom CNN");
          setPopPortion(1);
          setPopUnit(resolvedUnit);

          setScanProgress(100);
          setScanStatusStep("Identified by CincAI Custom CNN!");

          setTimeout(() => {
            setIsScanning(false);
            setShowPopOutCard(true);
            showToast(`CincAI CNN Match: ${resolvedName} (${customResult.confidence}%)`);
          }, 600);
          return;
        }

        // Tier 1 declined -> record concise reason in live A1 dock
        const tier1Reason = customResult.isOther
          ? `Other ${customResult.confidence}%`
          : customResult.otherConfidence >= 20
            ? `OOD ${customResult.otherConfidence}%`
            : `Low ${customResult.confidence}%`;
        updateTrace("custom", "escalated", tier1Reason);
      } else {
        updateTrace("custom", "skipped", "Warming");
      }
    } catch (err) {
      console.warn("Tier 1 CincAI Custom CNN error, escalating to Tier 2:", err);
      updateTrace("custom", "escalated", "Skipped");
    }

    // TIER 2: MobileNet-1K Edge Fallback (Western Produce not in the 15 custom classes)
    let cnnResult = null;
    try {
      setScanProgress(54);
      setScanStatusStep("T2 · Checking MobileNet-1K Edge...");
      updateTrace("mobilenet", "running", "Checking...");
      await yieldPaint();

      if (modelV4Ref.current) {
        cnnResult = await runMobileNetV4Classification(modelV4Ref.current, sourceCanvas);
      } else if (modelV2FallbackRef.current) {
        cnnResult = await runPredefinedCnnClassification(modelV2FallbackRef.current, sourceCanvas);
      }
    } catch (err) {
      console.warn("Tier 2 MobileNet error, evaluating cloud path:", err);
    }

    const topConfidence = cnnResult?.confidence ?? 0;
    const runnerUpConfidence = cnnResult?.topRankings?.[1]?.confidence ?? 0;
    const marginGap = topConfidence - runnerUpConfidence;

    // Calibrated Tier 2 Gate: >= 80% confidence AND >= 20% margin gap over #2
    const isConfidentEdge =
      cnnResult &&
      topConfidence >= 80 &&
      marginGap >= 20 &&
      cnnResult.topIngredient.id !== "potato";

    if (isConfidentEdge && cnnResult) {
      // Tier 2 Hit: Resolved locally on edge!
      updateTrace(
        "mobilenet",
        "success",
        `${cnnResult.topIngredient.name} ${cnnResult.confidence}%`
      );
      updateTrace("gemini", "skipped", "0 API");
      setScanProgress(88);
      setScanStatusStep(`✓ ${cnnResult.topIngredient.name} (${cnnResult.confidence}%)`);
      await yieldPaint();

      const local = findMatchingMalaysianIngredient(
        cnnResult.topIngredient.name,
        cnnResult.topIngredient.category
      );

      const resolvedName = cnnResult.topIngredient.name;
      const resolvedMalay = cnnResult.topIngredient.nameMalay || (local ? local.nameMalay : "");
      const resolvedUnit = local?.defaultUnit || (cnnResult.topIngredient.category === "Fruit" ? "biji" : "pcs");
      const resolvedCat = local?.category || (cnnResult.topIngredient.category === "Fruit" ? "Produce" : "Produce");
      const resolvedEmoji = cnnResult.topIngredient.emoji || "🥬";

      setDetectedItemName(resolvedName);
      setDetectedMalayName(resolvedMalay);
      setDetectedCategory(resolvedCat);
      setDetectedConfidence(cnnResult.confidence);
      setDetectedSubtitle(`Farm Fresh • ${resolvedCat}`);
      setDetectedEmoji(resolvedEmoji);
      setDetectedEngineUsed("MobileNet v4 Edge AI");
      setPopPortion(1);
      setPopUnit(resolvedUnit);

      setScanProgress(100);
      setScanStatusStep("Identified by MobileNet Edge!");

      setTimeout(() => {
        setIsScanning(false);
        setShowPopOutCard(true);
        showToast(`Edge AI Match: ${resolvedName} (${cnnResult.confidence}%)`);
      }, 650);
      return;
    }

    // Tier 2 declined -> escalate to Tier 3 Gemini Vision Cloud
    updateTrace(
      "mobilenet",
      "escalated",
      cnnResult ? `Low ${topConfidence}%` : "No match"
    );
    setScanProgress(76);
    setScanStatusStep(
      tier3PrimaryProvider === "groq"
        ? "T3 · Escalating to Groq Vision..."
        : "T3 · Escalating to Gemini Vision..."
    );
    updateTrace("gemini", "running", tier3PrimaryProvider === "groq" ? "Groq..." : "Cloud...");
    await yieldPaint();

    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: previewDataUrl, provider: tier3PrimaryProvider }),
      });

      const json = await res.json().catch(() => null);

      if (res.ok && json) {
        // Step 1: Food Validation Gate Check
        if (json.isFood === false) {
          updateTrace("gemini", "failed", "Non-food rejected");
          setScanProgress(100);
          setIsScanning(false);
          setScanProgress(0);
          setScanStatusStep("");
          setNonFoodReason(
            json.reason ||
              "The item scanned does not appear to be an edible food or kitchen ingredient."
          );
          setShowNonFoodModal(true);
          return;
        }

        // Step 2: Food item successfully identified
        if (json.data) {
          const gData = json.data;
          updateTrace(
            "gemini",
            "success",
            `${gData.name || "Identified"} (${gData.confidence || 98}%)`
          );
          setDetectedItemName(gData.name || "Fresh Produce");
          setDetectedMalayName(gData.nameMalay || "");
          setDetectedCategory(gData.category || "Produce");
          setDetectedConfidence(gData.confidence || 98);
          setDetectedSubtitle(
            gData.brand
              ? `${gData.brand} • ${gData.category}`
              : `Smart Stock AI • ${gData.category || "Malaysian Kitchen"}`
          );
          setDetectedEmoji(gData.emoji || "🥗");
          setDetectedEngineUsed(json.engine || "Gemini 3.5 Flash Vision AI");
          setPopPortion(gData.suggestedQuantity || 1);
          setPopUnit(gData.suggestedUnit || "biji");
          if (gData.culinaryNote) {
            setDetectedCulinaryNote(gData.culinaryNote);
          }

          setScanProgress(100);
          setScanStatusStep("Identified by Gemini Vision!");

          setTimeout(() => {
            setIsScanning(false);
            setShowPopOutCard(true);
            showToast(`Gemini Identified: ${gData.name} (${gData.confidence || 98}%)`);
          }, 550);
          return;
        }
      } else {
        updateTrace("gemini", "failed", "Cloud error");
        console.warn("Cloud classification failed:", json?.message || res.statusText);
      }
    } catch (err) {
      updateTrace("gemini", "failed", "Network error");
      console.warn("Cloud escalation error:", err);
    }

    // ELIMINATE 13% ARTICHOKE FALLBACK FOREVER:
    // If Gemini was busy/offline and MobileNet had low confidence (<80%),
    // DO NOT guess a random produce item. Notify the user honestly.
    setIsScanning(false);
    setScanProgress(0);
    setScanStatusStep("");
    showToast("Recognition unavailable: Cloud vision busy or low edge confidence. Please try again.");
  };

  // Background Batch Analysis Helper (Edge CNN -> Gemini Vision fallback)
  const classifyForBatchItem = async (
    itemId: string,
    sourceCanvas: HTMLCanvasElement | null,
    previewDataUrl: string,
    forceGemini = false
  ) => {
    setBatchItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, status: "analyzing" } : it))
    );

    if (!forceGemini && sourceCanvas) {
      // Tier 1: CincAI Custom 16-Class CNN
      try {
        if (customModelRef.current && customLabelsRef.current.length > 0) {
          const customResult = await runCustomCincaiClassification(
            customModelRef.current,
            customLabelsRef.current,
            sourceCanvas
          );
          if (customResult?.passedGate) {
            const local = findMatchingMalaysianIngredient(
              customResult.topIngredient.name,
              customResult.topIngredient.category
            );
            setBatchItems((prev) =>
              prev.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      status: "ready",
                      name: customResult.topIngredient.name,
                      nameMalay:
                        customResult.topIngredient.nameMalay || (local ? local.nameMalay : ""),
                      category: local?.category || "Produce",
                      emoji: customResult.topIngredient.emoji || "🥬",
                      confidence: customResult.confidence,
                      engineUsed: "CincAI Custom CNN",
                      quantity: 1,
                      unit:
                        local?.defaultUnit ||
                        (customResult.topIngredient.category === "Fruit" ? "biji" : "pcs"),
                    }
                  : it
              )
            );
            return;
          }
        }
      } catch {
        // Proceed to Tier 2 MobileNet
      }

      // Tier 2: MobileNet-1K Edge Fallback
      try {
        let cnnResult = null;
        if (modelV4Ref.current) {
          cnnResult = await runMobileNetV4Classification(modelV4Ref.current, sourceCanvas);
        } else if (modelV2FallbackRef.current) {
          cnnResult = await runPredefinedCnnClassification(modelV2FallbackRef.current, sourceCanvas);
        }

        const topConfidence = cnnResult?.confidence ?? 0;
        const runnerUpConfidence = cnnResult?.topRankings?.[1]?.confidence ?? 0;
        const marginGap = topConfidence - runnerUpConfidence;

        if (
          cnnResult &&
          topConfidence >= 80 &&
          marginGap >= 20 &&
          cnnResult.topIngredient.id !== "potato"
        ) {
          const local = findMatchingMalaysianIngredient(
            cnnResult.topIngredient.name,
            cnnResult.topIngredient.category
          );
          setBatchItems((prev) =>
            prev.map((it) =>
              it.id === itemId
                ? {
                    ...it,
                    status: "ready",
                    name: cnnResult.topIngredient.name,
                    nameMalay:
                      cnnResult.topIngredient.nameMalay || (local ? local.nameMalay : ""),
                    category: local?.category || "Produce",
                    emoji: cnnResult.topIngredient.emoji || "🥬",
                    confidence: cnnResult.confidence,
                    engineUsed: "MobileNet v4 Edge AI",
                    quantity: 1,
                    unit:
                      local?.defaultUnit ||
                      (cnnResult.topIngredient.category === "Fruit" ? "biji" : "pcs"),
                  }
                : it
            )
          );
          return;
        }
      } catch {
        // Fallback smoothly to Gemini
      }
    }

    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: previewDataUrl,
          provider: forceGemini ? "gemini" : tier3PrimaryProvider,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.data) {
        const gData = json.data;
        setBatchItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  status: "ready",
                  name: gData.name || it.name,
                  nameMalay: gData.nameMalay || "",
                  category: gData.category || "Produce",
                  emoji: gData.emoji || "🥬",
                  confidence: gData.confidence || 96,
                  engineUsed: json.engine || "Gemini Vision",
                  quantity: gData.suggestedQuantity || 1,
                  unit: gData.suggestedUnit || "pcs",
                  culinaryNote: gData.culinaryNote || "",
                }
              : it
          )
        );
        return;
      }
    } catch {
      // mark error below
    }

    setBatchItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              status: "error",
              engineUsed: "Needs Review",
              name: it.name === "Scanning..." ? "Unknown Item" : it.name,
            }
          : it
      )
    );
  };

  const enqueueBatchSnap = (sourceCanvas: HTMLCanvasElement | null, dataUrl: string) => {
    batchSeqRef.current += 1;
    const newId = `batch_${batchSeqRef.current}`;
    const stub: BatchScanItem = {
      id: newId,
      imageUrl: dataUrl,
      status: "queued",
      decision: "pending",
      name: "Scanning...",
      nameMalay: "",
      category: "Produce",
      emoji: "🥗",
      confidence: 0,
      engineUsed: "Queue",
      quantity: 1,
      unit: "pcs",
      culinaryNote: "",
    };
    setBatchItems((prev) => [...prev, stub]);
    void classifyForBatchItem(newId, sourceCanvas, dataUrl, false);
  };

  const openBatchReview = () => {
    if (toastHideTimerRef.current) clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current) clearTimeout(toastClearTimerRef.current);
    setToastState(null);
    setIsBatchReviewOpen(true);
  };

  // Notify user automatically when background batch queue finishes
  useEffect(() => {
    const pendingNow = batchItems.filter(
      (i) => i.status === "queued" || i.status === "analyzing"
    ).length;
    if (!isBatchReviewOpen && prevBatchPendingRef.current > 0 && pendingNow === 0 && batchItems.length > 0) {
      showToast(`Batch scan ready (${batchItems.length} item${batchItems.length > 1 ? "s" : ""})!`, {
        label: "Verify",
        onClick: openBatchReview,
      });
    }
    prevBatchPendingRef.current = pendingNow;
  }, [batchItems]);

  const handleRecheckBatchWithGemini = async (id: string) => {
    const target = batchItems.find((i) => i.id === id);
    if (!target) return;
    await classifyForBatchItem(id, null, target.imageUrl, true);
  };

  const handleCommitBatchApproved = (approved: BatchScanItem[]) => {
    setIsBatchReviewOpen(false);
    setBatchItems([]);
    setIsBatchMode(false);
    if (approved.length === 0) {
      showToast("Batch closed with no items added.");
      return;
    }

    for (const item of approved) {
      savePantryItem({
        name: item.name,
        nameMalay: item.nameMalay || item.name,
        category: item.category || "Produce",
        quantity: item.quantity || 1,
        unit: item.unit || "pcs",
        emoji: item.emoji || "🥬",
        imageUrl: item.imageUrl || undefined,
        confidence: item.confidence || 95,
        engineUsed: item.engineUsed || "Batch AI Scan",
        culinaryNote: item.culinaryNote || `Verified via CincAI Batch Scan.`,
      });
    }
    loadPantry();
    const shellRect = appShellRef.current?.getBoundingClientRect();
    const centerSourceRect = shellRect
      ? new DOMRect(
          shellRect.left + shellRect.width * 0.2,
          shellRect.top + shellRect.height * 0.35,
          shellRect.width * 0.6,
          120
        )
      : undefined;

    launchToNavTab({
      targetTab: "pantry",
      badgeText: `+${approved.length}`,
      badgeTone: "emerald",
      durationMs: 1200,
      items: approved.slice(0, 4).map((it) => ({
        label: it.name,
        subtitle: `${it.quantity} ${it.unit} • To Pantry`,
        emoji: it.emoji,
        imageUrl: it.imageUrl,
        tone: "emerald" as const,
        sourceRect: centerSourceRect,
      })),
      onDockImpact: () => {
        setActiveTab("pantry");
        showToast(`Added ${approved.length} verified item${approved.length > 1 ? "s" : ""} to Pantry!`);
      },
    });
  };

  const handleManualAddItems = (items: Array<Omit<PantryItem, "id" | "dateAdded">>) => {
    setIsManualModalOpen(false);
    for (const it of items) {
      savePantryItem(it);
    }
    loadPantry();

    const navSource = (
      document.querySelector('[data-nav-tab="scanner"]') as HTMLElement | null
    )?.getBoundingClientRect();

    launchToNavTab({
      targetTab: "pantry",
      badgeText: `+${items.length}`,
      badgeTone: "emerald",
      durationMs: 1150,
      items: items.slice(0, 4).map((it) => ({
        label: it.name,
        subtitle: `${it.quantity} ${it.unit} • To Pantry`,
        emoji: it.emoji,
        tone: "emerald" as const,
        sourceRect: navSource,
      })),
      onDockImpact: () => {
        showToast(`Added ${items.length} item${items.length > 1 ? "s" : ""} to Digital Pantry!`);
      },
    });
  };

  const handleBarcodeProductFound = (product: BarcodeProductResult) => {
    setIsBarcodeModalOpen(false);
    setDetectedItemName(product.name);
    setDetectedMalayName(product.nameMalay || product.brand || "");
    setDetectedCategory(product.category || "Staples");
    setDetectedConfidence(product.confidence || 99);
    setDetectedSubtitle(product.brand ? `${product.brand} • Barcode #${product.barcode}` : `Barcode #${product.barcode}`);
    setDetectedEmoji(product.emoji || "📦");
    setDetectedEngineUsed(product.engine || "Open Food Facts Barcode DB");
    setPopPortion(product.suggestedQuantity || 1);
    setPopUnit(product.suggestedUnit || "pcs");
    setDetectedCulinaryNote(product.culinaryNote || `Scanned barcode #${product.barcode}`);
    setCapturedPhotoUrl(product.imageUrl || "");
    setShowPopOutCard(true);
    showToast(`Barcode Found: ${product.name}`);
  };

  // AI Shutter Snap (Draws canvas, freezes frame, runs hybrid classification or queues batch)
  const triggerShutter = async () => {
    if (isScanning && !isBatchMode) return;

    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");

    let capturedDataUrl = "";

    if (demoMode && ctx) {
      try {
        const sample = DEMO_TESTER_IMAGES[demoScanIdxRef.current % DEMO_TESTER_IMAGES.length];
        demoScanIdxRef.current += 1;
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = "anonymous";
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = sample.url;
        });
        const minDim = Math.min(img.width, img.height);
        const sX = (img.width - minDim) / 2;
        const sY = (img.height - minDim) / 2;
        ctx.drawImage(img, sX, sY, minDim, minDim, 0, 0, 640, 640);
        capturedDataUrl = canvas.toDataURL("image/jpeg", 0.9);
        showToast(`Demo Scan: ${sample.label} — Running Hybrid AI...`);
      } catch (err) {
        console.warn("Demo sample image load error:", err);
      }
    } else if (videoRef.current && isCameraActive && ctx) {
      try {
        const video = videoRef.current;
        const fullSize = Math.min(video.videoWidth || 640, video.videoHeight || 640);
        const cropSize = fullSize / numZoom;
        const startX = ((video.videoWidth || 640) - cropSize) / 2;
        const startY = ((video.videoHeight || 640) - cropSize) / 2;
        ctx.drawImage(video, startX, startY, cropSize, cropSize, 0, 0, 640, 640);
        capturedDataUrl = canvas.toDataURL("image/jpeg", 0.88);
      } catch (err) {
        console.warn("Canvas capture error:", err);
      }
    }

    if (!capturedDataUrl) {
      showToast("Please ensure camera is active or upload a photo");
      return;
    }

    if (isBatchMode) {
      enqueueBatchSnap(canvas, capturedDataUrl);
      showToast("Snapped to background batch! Keep snapping or leave screen.");
      return;
    }

    // Freeze viewfinder immediately on the captured frame
    setCapturedPhotoUrl(capturedDataUrl);
    await runHybridPipeline(canvas, capturedDataUrl);
  };

  // Upload image handler (supports multi-file enqueue in Batch Mode)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (isBatchMode || files.length > 1) {
      if (!isBatchMode) setIsBatchMode(true);
      for (const file of files) {
        const reader = new FileReader();
        reader.onload = () => {
          const base64Url = reader.result as string;
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = 640;
            canvas.height = 640;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              const minDim = Math.min(img.width, img.height);
              const sX = (img.width - minDim) / 2;
              const sY = (img.height - minDim) / 2;
              ctx.drawImage(img, sX, sY, minDim, minDim, 0, 0, 640, 640);
            }
            enqueueBatchSnap(canvas, base64Url);
          };
          img.src = base64Url;
        };
        reader.readAsDataURL(file);
      }
      showToast(`Added ${files.length} photo${files.length > 1 ? "s" : ""} to background batch!`);
      e.target.value = "";
      return;
    }

    const file = files[0];
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Url = reader.result as string;
      setCapturedPhotoUrl(base64Url);

      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 640;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const sX = (img.width - minDim) / 2;
          const sY = (img.height - minDim) / 2;
          ctx.drawImage(img, sX, sY, minDim, minDim, 0, 0, 640, 640);
        }
        showToast("Photo uploaded! Starting Hybrid AI Scan...");
        await runHybridPipeline(canvas, base64Url);
      };
      img.src = base64Url;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Option C: Manual Re-Check with Gemini Vision Cloud
  const triggerGeminiRecheck = async () => {
    if (!capturedPhotoUrl || isRecheckingGemini) return;
    setIsRecheckingGemini(true);
    setRecheckStage("Encoding high-res frame...");
    const stageTimer1 = setTimeout(() => {
      setRecheckStage("Querying Gemini Vision Cloud...");
    }, 450);
    const stageTimer2 = setTimeout(() => {
      setRecheckStage("Verifying Malaysian culinary metadata...");
    }, 1800);

    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: capturedPhotoUrl, provider: "gemini" }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json) {
        if (json.isFood === false) {
          setShowPopOutCard(false);
          setNonFoodReason(
            json.reason ||
              "The item scanned does not appear to be an edible food or kitchen ingredient."
          );
          setShowNonFoodModal(true);
          return;
        }
        if (json.data) {
          const gData = json.data;
          setDetectedItemName(gData.name || detectedItemName);
          setDetectedMalayName(gData.nameMalay || detectedMalayName);
          setDetectedCategory(gData.category || detectedCategory);
          setDetectedConfidence(gData.confidence || 99);
          setDetectedSubtitle(`Verified by Gemini • ${gData.category || "Produce"}`);
          setDetectedEmoji(gData.emoji || detectedEmoji);
          setDetectedEngineUsed(json.engine || "Gemini Vision AI (Option C)");
          if (gData.suggestedQuantity) setPopPortion(gData.suggestedQuantity);
          if (gData.suggestedUnit) setPopUnit(gData.suggestedUnit);
          if (gData.culinaryNote) setDetectedCulinaryNote(gData.culinaryNote);
          showToast(`Gemini Vision Verified: ${gData.name} (${gData.confidence || 99}%)`);
        }
      } else {
        showToast(json?.message || "Cloud connection unavailable. Kept current match.");
      }
    } catch {
      showToast("Cloud connection unavailable. Kept current match.");
    } finally {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      setIsRecheckingGemini(false);
    }
  };

  // Confirm Add to Pantry (Lifts detected card into Pantry nav tab before switching)
  const handleConfirmAddPopOut = () => {
    if (isAddingPopOut) return;
    setIsAddingPopOut(true);

    const itemLabel = detectedItemName;
    const portionLabel = `${popPortion} ${popUnit}`;
    const previewRect = scannerPreviewRef.current?.getBoundingClientRect() ?? null;
    const infoRect = scannerInfoCardRef.current?.getBoundingClientRect() ?? null;
    const sourceRect =
      previewRect && previewRect.top >= 110 ? previewRect : infoRect ?? previewRect;

    savePantryItem({
      name: itemLabel,
      nameMalay: detectedMalayName || itemLabel,
      category: detectedCategory,
      quantity: popPortion,
      unit: popUnit,
      emoji: detectedEmoji,
      culinaryNote: popNote.trim()
        ? popNote.trim()
        : (detectedCulinaryNote || `Fresh ${itemLabel}. Logged via CincAI AI Scanner.`),
      imageUrl: capturedPhotoUrl || undefined,
      confidence: detectedConfidence,
      engineUsed: detectedEngineUsed,
    });

    loadPantry();

    launchToNavTab({
      targetTab: "pantry",
      badgeText: "+1",
      badgeTone: "emerald",
      durationMs: 1400,
      items: [
        {
          label: itemLabel,
          subtitle: `${portionLabel} • To Pantry`,
          emoji: detectedEmoji || "🥬",
          imageUrl: capturedPhotoUrl || undefined,
          tone: "emerald",
          sourceRect,
        },
      ],
      onDockImpact: () => {
        showToast(`${itemLabel} (${portionLabel}) added to Digital Pantry!`);
      },
      onAllComplete: () => {
        setTimeout(() => {
          setIsAddingPopOut(false);
          setShowPopOutCard(false);
          setPopNote("");
          setDetectedCulinaryNote("");
          setActiveTab("pantry");
        }, 420);
      },
    });
  };

  // Stepper handlers
  const adjustCardQty = (id: string, delta: number) => {
    const card = cards.find((c) => c.id === id);
    if (card) {
      const newQty = Math.max(1, card.quantity + delta);
      updatePantryItemQuantity(id, newQty);
      loadPantry();
    }
  };

  const handleConfirmDelete = () => {
    if (cardToDelete) {
      const prevCards = [...cards];
      const deletedName = cardToDelete.name;
      deletePantryItem(cardToDelete.id);
      loadPantry();
      setCardToDelete(null);
      showToast(`Removed ${deletedName} from Pantry`, {
        label: "Undo",
        onClick: () => {
          restorePantryItemsSnapshot(prevCards);
          loadPantry();
          showToast(`Restored ${deletedName} to Pantry!`);
        },
      });
    }
  };

  const handleSelectUnit = (unit: string) => {
    if (activeUnitCardId) {
      updatePantryItemUnit(activeUnitCardId, unit);
      loadPantry();
      setActiveUnitCardId(null);
      showToast(`Quantifier updated to '${unit}'`);
    }
  };

  // Real Search & Filter Logic
  const getFilteredCards = () => {
    let result = cards.filter((c) => {
      if (selectedCat !== "all" && c.category.toLowerCase() !== selectedCat.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = c.name.toLowerCase().includes(q);
        const matchMalay = c.nameMalay ? c.nameMalay.toLowerCase().includes(q) : false;
        const matchCat = c.category.toLowerCase().includes(q);
        const matchNote = c.culinaryNote ? c.culinaryNote.toLowerCase().includes(q) : false;
        return matchName || matchMalay || matchCat || matchNote;
      }
      return true;
    });

    result = [...result].sort((a, b) => {
      if (selectedSort === "name") {
        return a.name.localeCompare(b.name);
      } else if (selectedSort === "qty") {
        return b.quantity - a.quantity;
      } else if (selectedSort === "recent") {
        return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      }
      return 0;
    });

    return result;
  };

  const displayedCards = getFilteredCards();

  return (
    <div
      data-zw-theme={theme}
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden flex items-center justify-center p-0 sm:p-2 bg-[var(--zw-bg)] font-['Plus_Jakarta_Sans',sans-serif] text-[var(--zw-fg)] select-none transition-colors duration-300"
    >
      
      {/* Hidden file input for uploading single or multi-photo batch images */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={isBatchMode}
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* Adaptive Responsive Container: Full-bleed on Phone & Tablet, Sleek Wide Shell on Large Desktop */}
      <div
        ref={appShellRef}
        data-testid="cincai-app-shell"
        className="w-full h-full xl:max-w-[1120px] xl:max-h-[920px] xl:h-[calc(100dvh-20px)] xl:rounded-[38px] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] neo-raised flex flex-col relative overflow-hidden bg-[var(--zw-bg)] text-foreground justify-between mx-auto shadow-2xl transition-all duration-300"
      >

        {/* Ultra-Thin Background Batch Progress Strip pinned to very top */}
        {batchItems.length > 0 && (() => {
          const total = batchItems.length;
          const done = batchItems.filter((b) => b.status === "ready" || b.status === "error").length;
          const pct = Math.round((done / total) * 100);
          const isStillWorking = done < total;
          return (
            <div className="absolute top-0 inset-x-0 z-50 pointer-events-none">
              <div className="w-full h-[3px] bg-black/10 overflow-hidden">
                <div
                  className="h-full bg-[#006948] transition-all duration-300 ease-out"
                  style={{ width: `${Math.max(8, pct)}%` }}
                />
              </div>
              <div className="flex justify-center pt-1">
                <button
                  onClick={() => {
                    if (!isStillWorking) openBatchReview();
                  }}
                  className={`pointer-events-auto px-2.5 py-0.5 rounded-full text-[9px] font-extrabold shadow-sm flex items-center gap-1 transition-all ${
                    isStillWorking
                      ? "bg-slate-900/80 text-white"
                      : "bg-[#006948] text-white cursor-pointer hover:scale-105 animate-pulse"
                  }`}
                  type="button"
                >
                  <span
                    className={`material-symbols-outlined ${isStillWorking ? "animate-spin" : ""}`}
                    style={{ fontSize: "10px" }}
                  >
                    {isStillWorking ? "sync" : "fact_check"}
                  </span>
                  <span>
                    {isStillWorking
                      ? `Analyzing Batch ${done}/${total}...`
                      : `Batch Ready (${total}) • Verify`}
                  </span>
                </button>
              </div>
            </div>
          );
        })()}
        
        {/* 4-Screen Horizontal Carousel Viewport (Matches Bottom Nav Order: Scanner | Pantry | Cook | Grocery) */}
        <div className="flex-1 min-h-0 overflow-hidden relative">
          <div
            className="flex w-[500%] h-full will-change-transform"
            style={{
              transform: `translateX(-${activeTabIndex * 20}%)`,
              transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {/* ========================================================= */}
            {/* VIEW 4: DIGITAL PANTRY TAB (Index 1 -> order-2)           */}
            {/* ========================================================= */}
            <section
              aria-hidden={activeTab !== "pantry"}
              className={`w-1/5 h-full shrink-0 flex flex-col overflow-hidden relative order-2 ${
                activeTab !== "pantry" ? "pointer-events-none" : ""
              }`}
            >
              {/* Uniform Header Bar */}
              <header className="h-16 px-3.5 flex items-center justify-between neo-bar-top backdrop-blur-md rounded-t-[32px] z-20 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl neo-raised overflow-hidden flex items-center justify-center shrink-0 p-0.5 bg-[#EA580C]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/icons/icon-192.png"
                      alt="CincAI Mascot Logo"
                      className="w-full h-full object-cover rounded-[13px]"
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-foreground tracking-tight truncate">
                      CincAI
                    </span>
                    <span className="text-[9.5px] text-[#006948] font-semibold truncate">
                      Smart Stock AI Pantry
                    </span>
                  </div>
                </div>

                {/* Header Right Actions: Guided Tour (?), Theme Settings & Fullscreen Toggle */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    data-testid="open-tour-help-btn"
                    data-tour="pantry-help-btn"
                    onClick={() => setHelpTab("pantry")}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                      helpTab === "pantry" ? "neo-sunken text-[#004730]" : "neo-raised-sm text-foreground hover:text-[#004730] active:scale-95"
                    }`}
                    title="How Pantry Works"
                    aria-label="How Pantry Works"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-base">help</span>
                  </button>

                  {resolvedNavVariant === "classic" && (
                    <>
                      <button
                        onClick={() => setIsThemeModalOpen(true)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          isThemeModalOpen ? "neo-sunken text-[#004730]" : "neo-raised-sm text-foreground hover:text-[#004730] active:scale-95"
                        }`}
                        title="Theme & Style Settings"
                        aria-label="Theme & Style Settings"
                        type="button"
                      >
                        <span className="material-symbols-outlined text-base">settings</span>
                      </button>

                      <button
                        onClick={toggleFullscreen}
                        className="w-9 h-9 rounded-full neo-raised-sm flex items-center justify-center text-foreground hover:text-[#004730] active:scale-95 transition-all cursor-pointer"
                        title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                        type="button"
                      >
                        <span className="material-symbols-outlined text-base">
                          {isFullscreen ? "fullscreen_exit" : "fullscreen"}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </header>

            {/* Main Scrollable Content */}
            <div className="flex-1 p-3 flex flex-col gap-3.5 overflow-y-auto no-scrollbar relative">

              {/* 1. Digital Pantry Summary Card: Adaptive per Theme */}
              <section
                data-tour="pantry-summary"
                className={`w-full rounded-2xl p-3.5 flex flex-col gap-2.5 shrink-0 transition-all duration-300 ${
                  isPandanHero ? "neo-pandan-hero" : "neo-raised"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center ${
                        isPandanHero
                          ? "neo-pandan-sunken text-amber-300"
                          : "neo-sunken text-[#004730]"
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">kitchen</span>
                    </div>
                    <span
                      className={`text-xs tracking-tight ${
                        isPandanHero ? "font-extrabold text-white" : "font-bold text-foreground"
                      }`}
                    >
                      Digital Pantry
                    </span>
                  </div>
                  {/* Dynamic Relative Time Pill */}
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isPandanHero
                        ? "neo-pandan-sunken text-amber-200"
                        : "neo-sunken text-[#004730]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                        isPandanHero ? "bg-amber-300" : "bg-[#004730]"
                      }`}
                    ></span>
                    <span>Updated {lastUpdatedText}</span>
                  </span>
                </div>

                {/* Stored Items Sunken Well */}
                <div
                  className={`w-full rounded-xl py-2.5 px-4 flex items-center justify-between ${
                    isPandanHero ? "neo-pandan-sunken" : "neo-sunken"
                  }`}
                >
                  <span
                    className={`text-xs font-black uppercase tracking-wider ${
                      isPandanHero ? "text-emerald-100/85" : "text-muted"
                    }`}
                  >
                    STORED ITEMS
                  </span>
                  <span
                    className={`font-extrabold tracking-tight ${
                      isPandanHero ? "text-lg text-white" : "text-base text-foreground"
                    }`}
                    id="pantryTotalItemsCount"
                  >
                    {cards.length}
                  </span>
                </div>

                {/* Action Buttons Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    data-tour="pantry-generate-btn"
                    onClick={startMealFlow}
                    className={`rounded-xl p-2.5 flex items-center justify-center gap-1.5 text-center cursor-pointer group transition-all ${
                      isPandanHero
                        ? "neo-amber-cta"
                        : "text-white active:scale-95 shadow-md"
                    }`}
                    style={isPandanHero ? undefined : { backgroundColor: palette.primaryBg }}
                    title="Jom Cook!"
                    type="button"
                  >
                    <span
                      className={`material-symbols-outlined text-base font-bold group-hover:rotate-12 transition-transform ${
                        isPandanHero ? "text-[#142419]" : "text-white"
                      }`}
                    >
                      skillet
                    </span>
                    <span
                      className={`text-xs font-black tracking-tight ${
                        isPandanHero ? "text-[#142419]" : "text-white"
                      }`}
                    >
                      Jom Cook!
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab("scanner");
                      setShowPopOutCard(false);
                    }}
                    className={`rounded-xl p-2.5 flex items-center justify-center gap-1.5 text-center cursor-pointer group transition-all ${
                      isPandanHero
                        ? "neo-emerald-glass-btn"
                        : "text-white active:scale-95 shadow-md"
                    }`}
                    style={isPandanHero ? undefined : { backgroundColor: palette.pantryAddBg }}
                    title="Add Item (Quick Log)"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-base font-bold text-white group-hover:scale-110 transition-transform">
                      photo_camera
                    </span>
                    <span className="text-xs font-black tracking-tight text-white">Add Item</span>
                  </button>
                </div>
              </section>

              {/* 2. Unified Controls Bar: Filter on Left, Sort & Grid/List on Right */}
              <div
                data-tour="pantry-controls"
                className="flex items-center justify-between gap-2 pt-1 pb-1 shrink-0 relative z-30"
              >
                
                {/* Category Filter Dropdown Trigger */}
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    data-sfx="pop"
                    onClick={() => {
                      setIsFilterMenuOpen(!isFilterMenuOpen);
                      setIsSortMenuOpen(false);
                    }}
                    className="h-8 px-3 rounded-xl neo-raised-sm flex items-center gap-1.5 text-foreground hover:text-[#004730] active:scale-95 transition-all cursor-pointer"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-sm text-[#004730]">{selectedCatIcon}</span>
                    <span className="text-xs font-bold text-foreground">
                      {selectedCat === "all" ? `All (${cards.length})` : selectedCatLabel}
                    </span>
                    <span
                      className={`material-symbols-outlined text-sm text-muted transition-transform duration-200 ${
                        isFilterMenuOpen ? "rotate-180" : ""
                      }`}
                    >
                      expand_more
                    </span>
                  </button>

                  {/* Filter Menu */}
                  {isFilterMenuOpen && (
                    <div className="absolute left-0 top-10 w-48 py-1.5 rounded-2xl neo-raised bg-[var(--zw-bg)] shadow-2xl flex flex-col gap-0.5 z-50">
                      <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        Category Filter
                      </div>
                      
                      <button
                        onClick={() => {
                          setSelectedCat("all");
                          setSelectedCatLabel(`All (${cards.length})`);
                          setSelectedCatIcon("apps");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "all"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-[#004730]">apps</span>
                          <span>All Items</span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full neo-sunken font-bold text-muted">
                          {cards.length}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCat("produce");
                          setSelectedCatLabel("Produce");
                          setSelectedCatIcon("eco");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "produce"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-emerald-700">eco</span>
                          <span>Produce</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCat("proteins");
                          setSelectedCatLabel("Proteins");
                          setSelectedCatIcon("set_meal");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "proteins"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-amber-700">set_meal</span>
                          <span>Proteins</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCat("seasoning");
                          setSelectedCatLabel("Seasoning");
                          setSelectedCatIcon("soup_kitchen");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "seasoning"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-rose-700">soup_kitchen</span>
                          <span>Seasoning</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCat("dairy");
                          setSelectedCatLabel("Dairy & Eggs");
                          setSelectedCatIcon("egg_alt");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "dairy"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-yellow-700">egg_alt</span>
                          <span>Dairy & Eggs</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCat("staples");
                          setSelectedCatLabel("Staples");
                          setSelectedCatIcon("rice_bowl");
                          setIsFilterMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 transition-all cursor-pointer ${
                          selectedCat === "staples"
                            ? "font-bold text-[#004730] bg-white/40"
                            : "font-medium text-foreground hover:bg-white/50"
                        }`}
                        type="button"
                      >
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm text-orange-700">rice_bowl</span>
                          <span>Staples</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Right: Sort & Grid View Toggle */}
                <div className="flex items-center gap-2">
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setIsSortMenuOpen(!isSortMenuOpen);
                        setIsFilterMenuOpen(false);
                      }}
                      className="w-8 h-8 rounded-xl neo-raised-sm flex items-center justify-center text-foreground active:scale-95 transition-all cursor-pointer"
                      title="Sort Pantry"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base">swap_vert</span>
                    </button>

                    {isSortMenuOpen && (
                      <div className="absolute right-0 top-10 w-44 py-1.5 rounded-2xl neo-raised bg-[var(--zw-bg)] shadow-2xl flex flex-col gap-0.5 z-50">
                        <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">Sort By</div>
                        
                        {/* Recently Added */}
                        <button
                          onClick={() => {
                            setSelectedSort("recent");
                            setIsSortMenuOpen(false);
                            showToast("Sorted by: Recently Added");
                          }}
                          className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 cursor-pointer ${
                            selectedSort === "recent"
                              ? "font-bold text-[#004730] bg-white/40"
                              : "font-medium text-foreground hover:bg-white/50"
                          }`}
                          type="button"
                        >
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-sm">schedule</span>
                            <span>Recently Added</span>
                          </div>
                        </button>

                        {/* Item Name (A-Z) */}
                        <button
                          onClick={() => {
                            setSelectedSort("name");
                            setIsSortMenuOpen(false);
                            showToast("Sorted by: Item Name (A-Z)");
                          }}
                          className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 cursor-pointer ${
                            selectedSort === "name"
                              ? "font-bold text-[#004730] bg-white/40"
                              : "font-medium text-foreground hover:bg-white/50"
                          }`}
                          type="button"
                        >
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-sm">sort_by_alpha</span>
                            <span>Item Name (A-Z)</span>
                          </div>
                        </button>

                        {/* Quantity / Portion */}
                        <button
                          onClick={() => {
                            setSelectedSort("qty");
                            setIsSortMenuOpen(false);
                            showToast("Sorted by: Quantity");
                          }}
                          className={`flex items-center justify-between px-3 py-2 text-xs rounded-xl mx-1 cursor-pointer ${
                            selectedSort === "qty"
                              ? "font-bold text-[#004730] bg-white/40"
                              : "font-medium text-foreground hover:bg-white/50"
                          }`}
                          type="button"
                        >
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-sm">inventory_2</span>
                            <span>Quantity</span>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* List / Grid View Toggle: Default to Grid View */}
                  <div className="flex items-center p-0.5 rounded-xl neo-sunken">
                    <button
                      onClick={() => setViewMode("grid")}
                      className={`w-8 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        viewMode === "grid" ? "neo-raised-sm text-[#004730]" : "text-muted hover:text-foreground"
                      }`}
                      title="Grid View"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base font-bold">grid_view</span>
                    </button>
                    <button
                      onClick={() => setViewMode("list")}
                      className={`w-8 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        viewMode === "list" ? "neo-raised-sm text-[#004730]" : "text-muted hover:text-foreground"
                      }`}
                      title="List View"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base font-bold">view_list</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* 2b. Permanent Pantry Search Bar (Same sleek style as Cook tab search bar) */}
              <div
                data-testid="pantry-inline-search"
                className="w-full neo-sunken rounded-2xl px-3 py-1.5 flex items-center gap-2 shrink-0 ring-1 ring-[#006948]/15"
              >
                <span className="material-symbols-outlined text-base text-[#004730]">search</span>
                <input
                  type="text"
                  placeholder="Search pantry ingredients, Malay names, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-0 outline-none w-full text-[11px] font-semibold text-[#1E293B] placeholder:text-[#94A3B8]"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="w-5 h-5 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground active:scale-90 cursor-pointer"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-xs">close</span>
                  </button>
                )}
              </div>

              {/* 3. Pantry Item Cards (Displays Real User Captured Photos) */}
              {cards.length === 0 ? (
                /* Pure Neumorphic Clean Empty State */
                <div className="w-full neo-raised rounded-3xl p-6 flex flex-col items-center justify-center text-center gap-3 my-4">
                  <div className="w-16 h-16 rounded-2xl neo-sunken flex items-center justify-center text-[#004730]">
                    <span className="material-symbols-outlined text-3xl">kitchen</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-extrabold text-foreground">Aiyo, your fridge is empty lah!</h3>
                    <p className="text-xs text-muted font-normal max-w-[240px] leading-relaxed">
                      Snap your groceries here so we can track your stock and suggest sedap meals.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setActiveTab("scanner");
                      setShowPopOutCard(false);
                    }}
                    className="mt-2 px-5 py-2.5 rounded-xl bg-[#004730] text-white text-xs font-black flex items-center gap-2 active:scale-95 transition-all shadow-md cursor-pointer"
                    style={{
                      boxShadow: "4px 4px 10px rgba(0, 71, 48, 0.4), 3px 3px 8px rgba(163, 177, 198, 0.6), -3px -3px 8px rgba(255, 255, 255, 0.9)",
                    }}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-base">photo_camera</span>
                    <span>Scan First Item</span>
                  </button>
                </div>
              ) : displayedCards.length === 0 ? (
                /* Search No Results State */
                <div className="w-full neo-raised rounded-3xl p-6 flex flex-col items-center justify-center text-center gap-2 my-4">
                  <span className="material-symbols-outlined text-3xl text-muted">search_off</span>
                  <span className="text-xs font-bold text-foreground">
                    No ingredients matching &ldquo;{searchQuery}&rdquo;
                  </span>
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-xs font-extrabold text-[#004730] underline hover:opacity-80 cursor-pointer mt-1"
                    type="button"
                  >
                    Clear Search Filter
                  </button>
                </div>
              ) : (
                <div className={viewMode === "grid" ? "pantry-grid-mode gap-2.5 pb-20" : "flex flex-col gap-2 pb-20"}>
                  {displayedCards.map((card, cardIdx) => {
                    const catVisual = getPantryCategoryVisual(card.category);
                    if (viewMode === "list") {
                      return (
                        <article
                          key={card.id}
                          data-tour={cardIdx === 0 ? "pantry-first-card" : undefined}
                          data-testid="pantry-list-row"
                          className="neo-pantry-card w-full rounded-2xl px-2.5 py-2 flex items-center gap-2.5"
                        >
                          {/* Compact 44px Thumbnail */}
                          <div
                            onClick={() => setSelectedItemForDetail(card)}
                            className="w-11 h-11 rounded-xl neo-sunken p-0.5 shrink-0 overflow-hidden relative cursor-pointer active:scale-95 transition-all bg-[var(--zw-sunken)]"
                            title="View item details"
                          >
                            {card.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={card.imageUrl}
                                alt={card.name}
                                className="w-full h-full object-cover rounded-[10px]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xl">
                                {card.emoji}
                              </div>
                            )}
                          </div>

                          {/* Title + Malay + Category */}
                          <div
                            onClick={() => setSelectedItemForDetail(card)}
                            className="flex flex-col min-w-0 flex-1 cursor-pointer"
                          >
                            <h4 className="text-xs font-extrabold text-foreground truncate leading-tight">
                              {card.name}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span
                                className="px-1.5 py-[1px] rounded-full text-[8px] font-extrabold uppercase tracking-wide shrink-0 border"
                                style={{
                                  backgroundColor: catVisual.pillBg,
                                  color: catVisual.pillText,
                                  borderColor: catVisual.pillBorder,
                                }}
                              >
                                {catVisual.label}
                              </span>
                              {card.nameMalay &&
                                card.nameMalay.toLowerCase() !== card.name.toLowerCase() && (
                                  <span className="text-[10px] text-muted font-medium truncate">
                                    {card.nameMalay}
                                  </span>
                                )}
                            </div>
                          </div>

                          {/* Compact Inline Stepper + Unit Pill + Delete */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => adjustCardQty(card.id, -1)}
                              className="w-6 h-6 rounded-full neo-raised-sm flex items-center justify-center text-rose-600 active:scale-90 cursor-pointer"
                              type="button"
                              title="Decrease"
                            >
                              <span className="material-symbols-outlined text-[13px] font-black">remove</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveUnitCardId(card.id)}
                              className="h-6 px-2 rounded-full neo-sunken inline-flex items-center gap-0.5 text-[10.5px] font-extrabold text-[#004730] cursor-pointer active:scale-95"
                              title="Tap to change unit"
                            >
                              <span>{card.quantity}</span>
                              <span className="opacity-80 max-w-[44px] truncate">{card.unit}</span>
                              <span className="material-symbols-outlined text-[11px] opacity-60">expand_more</span>
                            </button>
                            <button
                              onClick={() => adjustCardQty(card.id, 1)}
                              className="w-6 h-6 rounded-full bg-[#004730] text-white flex items-center justify-center active:scale-90 shadow-xs cursor-pointer"
                              type="button"
                              title="Increase"
                            >
                              <span className="material-symbols-outlined text-[13px] font-bold">add</span>
                            </button>
                            <button
                              onClick={() => setCardToDelete(card)}
                              className="w-6 h-6 rounded-full text-muted hover:text-rose-600 flex items-center justify-center active:scale-90 cursor-pointer ml-0.5"
                              title="Delete"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[14px]">delete_outline</span>
                            </button>
                          </div>
                        </article>
                      );
                    }
                    return (
                    <article
                      key={card.id}
                      data-tour={cardIdx === 0 ? "pantry-first-card" : undefined}
                      className="neo-pantry-card w-full rounded-2xl p-3 flex flex-col gap-2"
                    >
                      <div className="card-media-row flex items-center gap-3">
                        {/* Clickable Card Photo Box: Displays Real Photo Captured by User */}
                        <div
                          onClick={() => setSelectedItemForDetail(card)}
                          className="card-photo-box w-14 h-14 rounded-xl neo-sunken p-0.5 shrink-0 overflow-hidden relative cursor-pointer group active:scale-95 transition-all bg-[var(--zw-sunken)]"
                          title="Click to view full picture & details"
                        >
                          {card.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={card.imageUrl}
                              alt={card.name}
                              className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl">
                              {card.emoji}
                            </div>
                          )}
                          <div className="absolute top-1 left-1 bg-white/95 rounded-full w-4 h-4 flex items-center justify-center text-[9px] shadow-sm">
                            {card.emoji}
                          </div>
                          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="material-symbols-outlined text-white text-base drop-shadow-md">zoom_in</span>
                          </div>
                        </div>

                        <div className="card-info-box flex flex-col min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h4
                              onClick={() => setSelectedItemForDetail(card)}
                              className="text-xs font-extrabold text-foreground truncate cursor-pointer hover:text-[#004730]"
                            >
                              {card.name}
                            </h4>
                            <button
                              onClick={() => setCardToDelete(card)}
                              className="w-7 h-7 shrink-0 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-rose-600 active:scale-90 cursor-pointer"
                              title="Delete"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-sm">delete_outline</span>
                            </button>
                          </div>
                          {(showFoodAccents ||
                            (card.nameMalay &&
                              card.nameMalay.toLowerCase() !== card.name.toLowerCase())) && (
                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              {showFoodAccents && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full text-[7.5px] font-extrabold uppercase tracking-wide shrink-0 border"
                                  style={{
                                    backgroundColor: catVisual.pillBg,
                                    color: catVisual.pillText,
                                    borderColor: catVisual.pillBorder,
                                  }}
                                >
                                  <span
                                    className="material-symbols-outlined shrink-0"
                                    style={{ fontSize: "10px", lineHeight: 1 }}
                                  >
                                    {catVisual.icon}
                                  </span>
                                  <span>{catVisual.label}</span>
                                </span>
                              )}
                              {card.nameMalay &&
                                card.nameMalay.toLowerCase() !== card.name.toLowerCase() && (
                                  <span className="text-[10px] text-muted font-medium truncate">
                                    {card.nameMalay}
                                  </span>
                                )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Stepper Row: Flat Quantifier on Left, Stepper Controls with Exact Height on Right */}
                      <div className="card-stepper-row flex items-center justify-between pt-1 border-t border-black/5">
                        <button
                          type="button"
                          onClick={() => setActiveUnitCardId(card.id)}
                          className="card-unit-trigger inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-xs font-extrabold text-[#004730] hover:bg-black/5 active:scale-95 transition-all cursor-pointer"
                          title="Click to choose quantifier"
                        >
                          <span className="portion-unit text-xs font-extrabold text-[#004730]">{card.unit}</span>
                          <span className="material-symbols-outlined text-xs text-[#004730]/70 leading-none">expand_more</span>
                        </button>

                        <div className="stepper-controls flex items-center gap-2 w-full">
                          <button
                            onClick={() => adjustCardQty(card.id, -1)}
                            className="w-7 h-7 shrink-0 rounded-full neo-raised-sm flex items-center justify-center text-rose-600 active:scale-90 cursor-pointer"
                            type="button"
                            title="Decrease"
                          >
                            <span className="material-symbols-outlined text-xs font-black text-rose-600">remove</span>
                          </button>
                          
                          {/* Number Block: Set to exact h-7 (same height/thickness as the w-7 h-7 buttons) */}
                          <div className="h-7 min-h-[28px] max-h-[28px] neo-sunken rounded-full px-2 flex-1 text-center flex items-center justify-center leading-none">
                            <span className="portion-val text-xs font-extrabold text-foreground">{card.quantity}</span>
                          </div>

                          <button
                            onClick={() => adjustCardQty(card.id, 1)}
                            className="w-7 h-7 shrink-0 rounded-full bg-[#004730] text-white flex items-center justify-center active:scale-90 shadow-sm cursor-pointer"
                            type="button"
                            title="Increase"
                          >
                            <span className="material-symbols-outlined text-xs font-bold text-white">add</span>
                          </button>
                        </div>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}

            </div>
            </section>

            {/* ========================================================= */}
            {/* VIEW 1: LIVE SCANNER HUD TAB (Index 0 -> order-1)         */}
            {/* ========================================================= */}
            <section
              aria-hidden={activeTab !== "scanner"}
              className={`w-1/5 h-full shrink-0 flex flex-col overflow-hidden relative order-1 ${
                activeTab !== "scanner" ? "pointer-events-none" : ""
              }`}
            >
            {/* Uniform Header Bar (Icon + Title + Fullscreen, no Back/Home) */}
            <header className="h-16 px-3.5 flex items-center justify-between neo-bar-top backdrop-blur-md rounded-t-[32px] z-20 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl neo-raised flex items-center justify-center text-[#004730] shrink-0">
                  <span className="material-symbols-outlined text-xl">photo_camera</span>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-foreground tracking-tight truncate">
                    Scanner Hud
                  </span>
                  <span className="text-[9.5px] text-[#006948] font-semibold truncate">
                    Point at fresh ingredients
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setHelpTab("scanner")}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    helpTab === "scanner" ? "neo-sunken text-[#004730]" : "neo-raised-sm text-foreground hover:text-[#004730] active:scale-95"
                  }`}
                  title="How Scanner Works"
                  aria-label="How Scanner Works"
                  type="button"
                >
                  <span className="material-symbols-outlined text-base">help</span>
                </button>
                {resolvedNavVariant === "classic" && (
                  <button
                    onClick={toggleFullscreen}
                    className="w-9 h-9 rounded-full neo-raised-sm flex items-center justify-center text-foreground hover:text-[#004730] active:scale-95 transition-all cursor-pointer"
                    title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-base">
                      {isFullscreen ? "fullscreen_exit" : "fullscreen"}
                    </span>
                  </button>
                )}
              </div>
            </header>

            {/* Main Content Slot */}
            <div className="flex-1 flex flex-col relative w-full px-3 overflow-y-auto no-scrollbar py-2">
              <div className="flex flex-col w-full pb-20 space-y-3.5">
                
                {/* Top Utility Controls Bar */}
                <div className="flex items-center justify-between gap-2 w-full pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      aria-label="Toggle Torch"
                      onClick={toggleTorch}
                      className={`h-10 w-10 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isTorchOn ? "neo-sunken text-[#004730]" : "neo-raised-sm text-foreground"
                      }`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-lg">
                        {isTorchOn ? "flash_on" : "flash_off"}
                      </span>
                    </button>

                    <button
                      aria-label="Switch Camera"
                      onClick={toggleCameraFacing}
                      className="h-10 w-10 rounded-full neo-raised-sm flex items-center justify-center text-foreground active:scale-95 transition-all cursor-pointer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-lg">flip_camera_ios</span>
                    </button>
                  </div>

                  {/* Zoom Pills: Dynamic 1x, 1.5x, 2x, 3x Functional Zoom */}
                  <div className="flex items-center gap-1 p-1 rounded-full neo-sunken">
                    {["1x", "1.5x", "2x", "3x"].map((z) => (
                      <button
                        key={z}
                        onClick={() => handleSetZoom(z)}
                        className={`w-7 h-7 rounded-full text-[10px] flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                          zoomLevel === z
                            ? "bg-[#004730] text-white font-bold shadow-sm"
                            : "text-muted font-medium hover:text-foreground"
                        }`}
                        type="button"
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Smart Scanner Tip Pill (Controlled by Settings → Smart Scanner Tips) */}
                {smartHintsEnabled && !smartHintDismissed && (
                  <div className="w-full rounded-2xl neo-raised-sm px-3 py-2 flex items-center justify-between gap-2 animate-pop-up">
                    <button
                      type="button"
                      onClick={() => {
                        if (cards.length === 0) {
                          setIsBatchMode(true);
                          showToast("Batch Mode ON — snap multiple items!");
                        } else if (cards.length < 4) {
                          setIsBarcodeModalOpen(true);
                        } else {
                          setIsManualModalOpen(true);
                        }
                      }}
                      className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer active:opacity-80"
                    >
                      <span className="w-7 h-7 rounded-xl neo-sunken flex items-center justify-center text-[#EA580C] shrink-0">
                        <span className="material-symbols-outlined text-sm">tips_and_updates</span>
                      </span>
                      <span className="text-[11px] font-semibold text-foreground/85 leading-snug">
                        {cards.length === 0 ? (
                          <>Big grocery haul? Tap <strong className="text-[#004730]">Batch Mode</strong> to scan multiple items.</>
                        ) : cards.length < 4 ? (
                          <>Scanning sauces or jars? Tap <strong className="text-[#004730]">Barcode</strong> for instant lookup.</>
                        ) : (
                          <>Adding spices fast? Tap <strong className="text-[#004730]">Manual</strong> for 1-tap quick pick.</>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSmartHintDismissed(true)}
                      className="w-6 h-6 rounded-full neo-sunken flex items-center justify-center text-muted hover:text-foreground shrink-0 cursor-pointer"
                      aria-label="Dismiss tip"
                    >
                      <span className="material-symbols-outlined text-xs">close</span>
                    </button>
                  </div>
                )}

                {/* Viewfinder Frame Section (Real Camera Feed + Freeze on Capture; capped cleanly on Tablet) */}
                <div className="w-full md:max-w-[460px] md:mx-auto neo-raised rounded-2xl p-2.5 relative flex flex-col">
                  <div className="relative w-full rounded-xl overflow-hidden bg-slate-900 shadow-inner aspect-square">
                    {/* 1. Live Camera Video Stream (Kept persistently mounted to preserve stream) */}
                    <video
                      ref={videoRef}
                      playsInline
                      autoPlay
                      muted
                      className={`w-full h-full object-cover select-none ${isCameraActive ? "block" : "hidden"}`}
                      style={{
                        transform: `scale(${numZoom})`,
                        transformOrigin: "center center",
                        transition: "transform 0.25s ease-out",
                      }}
                    />

                    {/* 2. Static Frozen Frame Overlay (Appears instantly when AI scan triggers) */}
                    {isScanning && capturedPhotoUrl && (
                      <div className="absolute inset-0 z-10 overflow-hidden bg-slate-900 pointer-events-none">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={capturedPhotoUrl}
                          alt="Captured Static Frame"
                          className="w-full h-full object-cover select-none"
                        />
                      </div>
                    )}

                    {/* 3. Real Camera Loading / Error State (No fake fallback picture) */}
                    {!isCameraActive && !isScanning && (
                      <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-center p-4 gap-3">
                        {cameraError ? (
                          <>
                            <div className="w-12 h-12 rounded-2xl neo-sunken flex items-center justify-center text-rose-500 bg-slate-800">
                              <span className="material-symbols-outlined text-2xl">no_photography</span>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-xs font-bold text-white">Camera Access Required</span>
                              <span className="text-[10px] text-slate-300 max-w-[220px] leading-relaxed">
                                {cameraError}
                              </span>
                            </div>
                            <button
                              onClick={() => startCamera()}
                              className="px-4 py-2 rounded-xl bg-[#004730] text-white text-[11px] font-extrabold active:scale-95 transition-all shadow-md cursor-pointer"
                              type="button"
                            >
                              Retry Camera Permission
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="w-10 h-10 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-bold text-white">
                                {isCameraStarting ? "Starting camera stream..." : "Initializing camera..."}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Please allow browser camera access
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    <div className="absolute inset-0 bg-black/10 pointer-events-none"></div>

                    {/* Viewfinder Reticle with Pulsing Scanning Beam */}
                    {!isScanning && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl border border-[#006948]/40 animate-reticle">
                          <span className="absolute -top-1 -left-1 w-6 h-6 border-t-2 border-l-2 border-[#006948] rounded-tl-lg"></span>
                          <span className="absolute -top-1 -right-1 w-6 h-6 border-t-2 border-r-2 border-[#006948] rounded-tr-lg"></span>
                          <span className="absolute -bottom-1 -left-1 w-6 h-6 border-b-2 border-l-2 border-[#006948] rounded-bl-lg"></span>
                          <span className="absolute -bottom-1 -right-1 w-6 h-6 border-b-2 border-r-2 border-[#006948] rounded-br-lg"></span>
                          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-[#006948] to-transparent opacity-80 animate-pulse"></div>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-2 h-2 rounded-full bg-[#006948] ring-4 ring-[#006948]/20"></div>
                          </div>
                          <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold">
                            {isCameraActive ? "Point camera at ingredient" : "Waiting for camera..."}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Option A1: Instant Bottom Glass Dock HUD (Appears immediately on snap, z-20 above frozen frame) */}
                    {isScanning && (
                      <>
                        {/* Subtle horizontal scan laser */}
                        <div className="absolute inset-x-3 top-1/3 z-20 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-pulse pointer-events-none" />
                        <div
                          data-testid="scan-thinking-panel"
                          className="absolute inset-x-2 bottom-2 z-20 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 p-2 text-white shadow-2xl space-y-1.5 animate-pop-up"
                          style={{
                            backgroundImage:
                              "linear-gradient(rgba(16, 185, 129, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 185, 129, 0.06) 1px, transparent 1px)",
                            backgroundSize: "16px 16px",
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                              <span className="text-[10.5px] font-bold truncate text-white/95">
                                {scanStatusStep || "Analyzing frame..."}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-black text-emerald-300 shrink-0">
                              {scanProgress}%
                            </span>
                          </div>

                          {scanTrace.length > 0 && (
                            <div className="grid grid-cols-3 gap-1">
                              {scanTrace.map((step) => {
                                const chipCls =
                                  step.status === "success"
                                    ? "bg-emerald-500/30 border-emerald-400 text-emerald-200"
                                    : step.status === "running"
                                      ? "bg-emerald-500/20 border-emerald-400 text-emerald-200 animate-pulse"
                                      : step.status === "escalated"
                                        ? "bg-amber-500/25 border-amber-400 text-amber-200"
                                        : step.status === "failed"
                                          ? "bg-rose-500/25 border-rose-400 text-rose-200"
                                          : step.status === "skipped"
                                            ? "bg-white/5 border-white/10 text-white/35"
                                            : "bg-white/5 border-white/10 text-white/50";
                                return (
                                  <div
                                    key={step.id}
                                    className={`rounded-lg border px-1.5 py-1 text-center transition-all ${chipCls}`}
                                  >
                                    <div className="font-mono text-[8.5px] opacity-75 leading-none truncate">
                                      {step.label}
                                    </div>
                                    <div className="text-[9.5px] font-bold truncate mt-0.5 leading-tight">
                                      {step.detail}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-400 transition-all duration-300 ease-out"
                              style={{ width: `${scanProgress}%` }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-2 pb-1 text-center">
                    <span className="material-symbols-outlined text-[#006948] text-base">center_focus_strong</span>
                    <span className="text-[11px] text-muted font-medium">Keep ingredients centered for optimal detection</span>
                  </div>
                </div>

                {/* Batch Scan Active Queue Strip (Clear Done -> Review & Add CTA) */}
                {(isBatchMode || batchItems.length > 0) && (
                  <div
                    data-testid="batch-queue-strip"
                    className="w-full neo-sunken rounded-2xl p-2.5 flex flex-col gap-2 animate-pop-up border border-[#004730]/15"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#006948] animate-pulse shrink-0" />
                        <span className="text-[11px] font-extrabold text-[#004730] truncate">
                          Batch Mode · {batchItems.length} snapped
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {batchItems.length > 0 ? (
                          <button
                            data-testid="batch-done-verify-btn"
                            onClick={openBatchReview}
                            className="px-3 py-1.5 rounded-xl bg-[#004730] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer active:scale-95 transition-all"
                            type="button"
                          >
                            <span>
                              Done · Review ({batchItems.filter((b) => b.status === "ready" || b.status === "error").length}/{batchItems.length})
                            </span>
                            <span className="material-symbols-outlined text-xs">arrow_forward</span>
                          </button>
                        ) : null}
                        <button
                          data-testid="batch-exit-btn"
                          onClick={() => {
                            if (batchItems.length > 0) {
                              setShowClearBatchModal(true);
                            } else {
                              setIsBatchMode(false);
                              showToast("Exited Batch Mode");
                            }
                          }}
                          className="w-7 h-7 rounded-xl neo-raised-sm flex items-center justify-center text-muted hover:text-rose-600 cursor-pointer active:scale-90 transition-all"
                          title="Exit Batch Mode"
                          aria-label="Exit Batch Mode"
                          type="button"
                        >
                          <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                      </div>
                    </div>

                    {batchItems.length === 0 ? (
                      <p className="text-[10.5px] text-muted font-medium">
                        Snap multiple ingredients with the shutter button. When finished, tap <strong className="text-[#004730]">Done · Review</strong> to add them all to your Pantry.
                      </p>
                    ) : (
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                        {batchItems.map((b) => (
                          <div
                            key={b.id}
                            className="relative w-11 h-11 rounded-xl neo-raised-sm overflow-hidden shrink-0"
                            title={b.name}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={b.imageUrl} alt={b.name} className="w-full h-full object-cover" />
                            <span
                              className={`absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-white shadow-xs ${
                                b.status === "ready"
                                  ? "bg-[#006948]"
                                  : b.status === "error"
                                  ? "bg-amber-500"
                                  : "bg-slate-800"
                              }`}
                            >
                              <span
                                className={`material-symbols-outlined ${
                                  b.status === "queued" || b.status === "analyzing" ? "animate-spin" : ""
                                }`}
                                style={{ fontSize: "10px" }}
                              >
                                {b.status === "ready"
                                  ? "check"
                                  : b.status === "error"
                                  ? "priority_high"
                                  : "sync"}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Shutter & Mode Action Deck */}
                <div className="w-full neo-raised rounded-2xl p-4 flex flex-col space-y-4">
                  <div
                    data-tour="scanner-deck"
                    className="w-full neo-sunken rounded-2xl p-3 flex items-center justify-around"
                  >
                    {/* Functional Upload Button: Picks file from gallery/disk */}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center gap-1 p-2.5 min-w-[72px] rounded-xl neo-raised-sm active:scale-95 transition-all text-foreground cursor-pointer group"
                      type="button"
                      title="Upload photo from gallery"
                    >
                      <span className="material-symbols-outlined text-2xl text-muted group-hover:text-[#004730] transition-colors">photo_library</span>
                      <span className="text-[10px] font-semibold text-muted group-hover:text-[#004730] transition-colors">Upload</span>
                    </button>

                    {/* Central Shutter Button: Spins ONLY when model is ready, fast spins when scanning */}
                    <div className="flex flex-col items-center">
                      <div className="relative w-20 h-20 flex items-center justify-center">
                        <div className="absolute inset-0 rounded-full flex items-center justify-center pointer-events-none">
                          <svg
                            className={`w-full h-full transition-all duration-300 ${
                              modelStatus !== "ready"
                                ? "" // STOPS MOVING if model is loading
                                : isScanning
                                ? "animate-[spin_0.75s_linear_infinite]"
                                : "animate-[spin_3.5s_linear_infinite]"
                            }`}
                            viewBox="0 0 80 80"
                          >
                            <circle cx="40" cy="40" r="34" fill="none" stroke="#004730" strokeWidth="3.5" opacity="0.2" />
                            <circle
                              cx="40"
                              cy="40"
                              r="34"
                              fill="none"
                              stroke="url(#shutterGradV3b)"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                              strokeDasharray="140 75"
                            />
                            <defs>
                              <linearGradient id="shutterGradV3b" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#004730" />
                                <stop offset="50%" stopColor="#00855D" />
                                <stop offset="100%" stopColor="#38B2AC" />
                              </linearGradient>
                            </defs>
                          </svg>
                        </div>

                        {/* Central AI Scan Shutter Button: Green Background with White Camera Icon */}
                        <button
                          onClick={triggerShutter}
                          disabled={isScanning || (!demoMode && !isCameraActive && modelStatus !== "ready")}
                          className="relative z-10 h-14 w-14 rounded-full bg-[#004730] flex items-center justify-center shadow-lg active:scale-90 transition-all cursor-pointer group"
                          style={{
                            boxShadow: "4px 4px 12px rgba(0, 71, 48, 0.45), -2px -2px 8px rgba(255, 255, 255, 0.7)",
                          }}
                          type="button"
                          title={demoMode ? "Demo AI Scan (Auto-Uploads Tester Photo)" : modelStatus === "ready" ? "Snap & Identify" : "Loading Model Core..."}
                        >
                          <span className="material-symbols-outlined text-white text-3xl font-bold group-hover:scale-105 transition-transform">
                            photo_camera
                          </span>
                        </button>
                      </div>
                      <span className="text-[10px] font-bold text-foreground mt-1.5">
                        {isScanning ? "Scanning..." : modelStatus === "ready" ? "AI Scan" : "Loading..."}
                      </span>
                    </div>

                    {/* Manual Entry (Two Modes: Quick Grid + Type Custom) */}
                    <button
                      onClick={() => setIsManualModalOpen(true)}
                      className="flex flex-col items-center justify-center gap-1 p-2.5 min-w-[72px] rounded-xl neo-raised-sm active:scale-95 transition-all text-foreground cursor-pointer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-2xl text-[#004730]">keyboard</span>
                      <span className="text-[10px] font-semibold text-foreground">Manual</span>
                    </button>
                  </div>

                  {/* Secondary Pills */}
                  <div data-tour="scanner-extra-modes" className="flex items-center gap-2">
                    {/* Batch Scan Toggle */}
                    <button
                      onClick={() => {
                        setIsBatchMode((prev) => {
                          const next = !prev;
                          showToast(
                            next
                              ? "Batch Scan ON: Snap or upload multiple items!"
                              : "Batch Scan paused"
                          );
                          return next;
                        });
                      }}
                      className={`flex-1 py-2.5 px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer ${
                        isBatchMode
                          ? "bg-[#004730] text-white shadow-sm"
                          : "neo-raised-sm text-foreground hover:text-[#004730]"
                      }`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base">burst_mode</span>
                      <span>
                        {batchItems.length > 0 ? `Batch (${batchItems.length})` : "Batch Scan"}
                      </span>
                    </button>

                    {/* Scan Barcode */}
                    <button
                      onClick={() => setIsBarcodeModalOpen(true)}
                      className="flex-1 py-2.5 px-3 rounded-full neo-raised-sm text-[11px] font-semibold text-foreground hover:text-[#004730] flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base">barcode_scanner</span>
                      <span>Scan Barcode</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>

            {/* ========================================================= */}
            {/* VIEW 2: POP-OUT DETECTION CARD                            */}
            {/* ========================================================= */}
            {showPopOutCard && (
              <div className="absolute inset-x-0 bottom-0 top-16 z-30 bg-black/50 backdrop-blur-sm flex flex-col justify-end animate-pop-up overflow-hidden">
                {/* Background Dimmed Scene */}
                {capturedPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={capturedPhotoUrl}
                    alt={detectedItemName}
                    className="absolute inset-0 w-full h-full object-cover filter blur-sm opacity-50 pointer-events-none"
                  />
                ) : null}
                <div className="absolute inset-0 bg-black/40 pointer-events-none"></div>

                {/* POP-OUT CARD */}
                <div className="relative z-10 w-full bg-[var(--zw-bg)] rounded-t-[36px] neo-raised p-4 flex flex-col gap-3.5 overflow-y-auto max-h-[88%] no-scrollbar pb-24 shadow-2xl">
                  {/* Sheet Handle & Close */}
                  <div className="flex items-center justify-between w-full pt-0.5">
                    <div className="w-7 h-7"></div>
                    <div className="w-12 h-1.5 neo-sunken rounded-full mx-auto"></div>
                    <button
                      onClick={() => setShowPopOutCard(false)}
                      className="w-7 h-7 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground active:scale-90 transition-all cursor-pointer"
                      type="button"
                      title="Close"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>

                  {/* 1. COMPLETELY DETACHED BIG SQUARE IMAGE */}
                  <div
                    ref={scannerPreviewRef}
                    className={`w-48 h-48 aspect-square mx-auto rounded-3xl neo-raised p-2 overflow-hidden relative shrink-0 my-0.5 bg-[var(--zw-sunken)] transition-all duration-500 ${
                      isAddingPopOut ? "scale-75 opacity-35" : ""
                    }`}
                  >
                    {capturedPhotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={capturedPhotoUrl}
                        alt={detectedItemName}
                        className="w-full h-full object-cover rounded-2xl shadow-inner"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">
                        {detectedEmoji}
                      </div>
                    )}
                    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md flex items-center gap-1.5 text-[10px] font-bold text-white shadow-md">
                      <span className="material-symbols-outlined text-xs text-emerald-400">photo_camera</span>
                      <span>Captured</span>
                    </div>
                  </div>

                  {/* 2. REDESIGNED PRODUCT INFO CARD */}
                  <div
                    ref={scannerInfoCardRef}
                    className={`p-4 rounded-3xl neo-raised flex flex-col items-center text-center gap-2 shrink-0 transition-all duration-500 ${
                      isAddingPopOut ? "scale-95 opacity-60" : ""
                    }`}
                  >
                    {/* Badges Row */}
                    <div className="flex items-center justify-center gap-2.5">
                      <span className="px-3 py-1 rounded-full neo-sunken text-[#006948] text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                        <span>{detectedEmoji}</span>
                        <span className="capitalize">{detectedCategory}</span>
                      </span>
                      <span className="px-3 py-1 rounded-full neo-sunken text-foreground text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>{detectedConfidence}% Match</span>
                      </span>
                    </div>

                    {/* Centered Product Name */}
                    <h2 className="text-xl font-extrabold text-[#003824] tracking-tight leading-snug">
                      {detectedItemName} {detectedMalayName ? `(${detectedMalayName})` : ""}
                    </h2>

                    {/* Sub-badge: Real Detected Engine */}
                    <div className="flex items-center gap-1.5 text-[11px] text-muted font-semibold">
                      <span className="material-symbols-outlined text-xs text-[#006948]">memory</span>
                      <span>Detected by {detectedEngineUsed}</span>
                    </div>
                  </div>

                  {/* 3. Portion Count Stepper (Red Minus, Flat Quantifier, Green Font Plus) */}
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <div className="flex items-center justify-center text-center">
                      <span className="text-xs font-bold text-foreground">Portion Count</span>
                    </div>

                    {/* Sunken Track holding [-] [ Number + Unit ] [+] */}
                    <div className="w-full h-14 rounded-2xl neo-sunken p-1.5 flex items-center justify-between relative">
                      {/* Left Minus Button (Red font color text) */}
                      <button
                        onClick={() => setPopPortion((p) => Math.max(1, p - 1))}
                        className="w-11 h-11 rounded-xl neo-raised-button flex items-center justify-center text-rose-600 font-black active:scale-90 transition-transform shrink-0 cursor-pointer"
                        type="button"
                        title="Decrease"
                      >
                        <span className="material-symbols-outlined text-base font-black text-rose-600">remove</span>
                      </button>

                      {/* Center Count */}
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                        <div className="relative flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => setIsPopUnitOpen(!isPopUnitOpen)}
                            className="relative flex items-center justify-center px-3 py-1 rounded-xl hover:bg-white/30 active:scale-95 transition-all cursor-pointer group"
                            title="Click to choose quantifier"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-lg font-black text-[#004730] tracking-tight">{popPortion}</span>
                              <span className="text-lg font-black text-[#004730] tracking-tight">{popUnit}</span>
                            </div>
                            <span className="material-symbols-outlined text-xs text-[#004730]/60 group-hover:text-[#004730] transition-transform absolute left-full ml-1 top-1/2 -translate-y-1/2 pointer-events-none">
                              expand_more
                            </span>
                          </button>

                          {/* Quantifier Dropdown Menu */}
                          {isPopUnitOpen && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-36 py-1 bg-[var(--zw-bg)] neo-raised rounded-2xl text-left shadow-2xl max-h-48 overflow-y-auto no-scrollbar">
                              <div className="px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-muted">Select Unit</div>
                              {QUANTIFIER_LIST.map((q) => (
                                <button
                                  key={q.unit}
                                  type="button"
                                  onClick={() => {
                                    setPopUnit(q.unit);
                                    setIsPopUnitOpen(false);
                                    showToast(`Quantifier: ${q.unit}`);
                                  }}
                                  className={`w-full px-3 py-1.5 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                    popUnit === q.unit
                                      ? "bg-[#004730] text-white"
                                      : "text-foreground hover:bg-[#004730] hover:text-white"
                                  }`}
                                >
                                  <span>{q.unit}</span>
                                  <span className="text-[9px] opacity-60">{q.en}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Plus Button (Raised Neumorphic with Green Font Color) */}
                      <button
                        onClick={() => setPopPortion((p) => p + 1)}
                        className="w-11 h-11 rounded-xl neo-raised-button flex items-center justify-center text-[#004730] font-black active:scale-90 transition-transform shrink-0 cursor-pointer shadow-sm"
                        type="button"
                        title="Increase"
                      >
                        <span className="material-symbols-outlined text-base font-black text-[#004730]">add</span>
                      </button>
                    </div>
                  </div>

                  {/* 4. Carved-In Notes Field (Clean, No default text, greyed-out placeholder "add notes here") */}
                  <div className="flex items-center gap-2.5 p-3 rounded-2xl neo-sunken text-xs text-foreground shrink-0">
                    <span className="material-symbols-outlined text-[#004730] text-lg shrink-0">edit_note</span>
                    <input
                      type="text"
                      placeholder="add notes here"
                      value={popNote}
                      onChange={(e) => setPopNote(e.target.value)}
                      className="bg-transparent border-0 outline-none w-full text-xs font-semibold text-foreground placeholder:text-muted/60"
                    />
                    {popNote && (
                      <button
                        type="button"
                        onClick={() => setPopNote("")}
                        className="w-5 h-5 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground active:scale-90 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-xs">close</span>
                      </button>
                    )}
                  </div>

                  {/* 5. Add to Pantry Button (Rich Dark Green) */}
                  <button
                    data-tour="popout-add-pantry"
                    onClick={handleConfirmAddPopOut}
                    disabled={isAddingPopOut}
                    className="w-full shrink-0 h-14 rounded-2xl text-white font-black text-base tracking-wide flex items-center justify-center gap-2.5 cursor-pointer select-none bg-[#004730] hover:bg-[#003824] active:scale-98 transition-all disabled:bg-[#006948]"
                    style={{
                      boxShadow: "5px 5px 14px rgba(0, 71, 48, 0.45), 3px 3px 8px rgba(163, 177, 198, 0.6), -3px -3px 8px rgba(255, 255, 255, 0.9)",
                    }}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-2xl text-white font-bold">
                      {isAddingPopOut ? "check_circle" : "inventory_2"}
                    </span>
                    <span>{isAddingPopOut ? "Docking to Pantry..." : "Add to Pantry"}</span>
                  </button>

                  {/* 6. Bulging Out Gemini Vision Block: Galaxy Coloured Button */}
                  <div
                    data-tour="popout-recheck-gemini"
                    className="p-3.5 rounded-2xl neo-bulge flex items-center justify-between gap-3 shrink-0"
                  >
                    <div className="flex flex-col min-w-0 text-left pl-1">
                      <span className="text-xs font-black text-foreground truncate">Wrong ingredient?</span>
                      <span className="text-[10px] text-muted font-medium truncate">Re-check with one tap!</span>
                    </div>

                    <button
                      onClick={triggerGeminiRecheck}
                      disabled={isRecheckingGemini}
                      className="px-3.5 py-2 rounded-xl text-white text-[11px] font-black flex items-center gap-1.5 active:scale-95 transition-all shrink-0 cursor-pointer disabled:opacity-60"
                      style={{
                        background: "linear-gradient(135deg, #1e3a8a 0%, #4338ca 32%, #7e22ce 68%, #d946ef 100%)",
                        boxShadow: "0 4px 14px rgba(126, 34, 206, 0.5), 2px 2px 6px rgba(163, 177, 198, 0.5), -2px -2px 6px rgba(255, 255, 255, 0.8)",
                      }}
                      type="button"
                    >
                      {/* Google Gemini 4-Pointed Star */}
                      <svg className={`w-3.5 h-3.5 text-cyan-300 shrink-0 ${isRecheckingGemini ? "animate-spin" : "animate-pulse"}`} viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 24C12 17.373 6.627 12 0 12C6.627 12 12 6.627 12 0C12 6.627 17.373 12 24 12C17.373 12 12 17.373 12 24Z" />
                      </svg>
                      <span className="tracking-tight text-white font-extrabold">
                        {isRecheckingGemini ? "Checking..." : "Gemini Vision"}
                      </span>
                    </button>
                  </div>

                  {/* Semi-Transparent Technical Processing Overlay for Gemini Vision Recheck */}
                  {isRecheckingGemini && (
                    <div
                      data-testid="gemini-recheck-overlay"
                      role="status"
                      aria-live="polite"
                      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-6 animate-modal-backdrop-in"
                      style={{
                        backgroundImage:
                          "linear-gradient(rgba(16, 185, 129, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 185, 129, 0.06) 1px, transparent 1px)",
                        backgroundSize: "22px 22px",
                      }}
                    >
                      <div className="relative w-full max-w-[300px] rounded-2xl bg-slate-900/85 border border-emerald-400/30 p-5 shadow-2xl text-white flex flex-col items-center gap-3.5">
                        {/* Corner Tech Brackets */}
                        <span className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-emerald-400 rounded-tl-md"></span>
                        <span className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-emerald-400 rounded-tr-md"></span>
                        <span className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-emerald-400 rounded-bl-md"></span>
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-emerald-400 rounded-br-md"></span>

                        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-emerald-300 uppercase">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                          <span>GEMINI VISION // CLOUD</span>
                        </div>

                        <div className="relative w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center">
                          <span className="material-symbols-outlined text-3xl text-emerald-300 animate-spin">
                            autorenew
                          </span>
                        </div>

                        <div className="text-center space-y-1">
                          <p className="text-sm font-extrabold tracking-tight text-white">
                            Re-checking with Gemini Vision
                          </p>
                          <p className="font-mono text-[11px] text-slate-300">
                            {recheckStage}
                          </p>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full w-2/3 rounded-full bg-emerald-400 animate-pulse"
                            style={{
                              boxShadow: "0 0 12px rgba(52, 211, 153, 0.7)",
                            }}
                          ></div>
                        </div>

                        <span className="font-mono text-[9.5px] text-slate-400 tracking-wider uppercase">
                          Tier 3 Multimodal Verification Active
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 7. Old Rescan and Scan Next Buttons */}
                  <div className="grid grid-cols-2 gap-3 pt-0.5 shrink-0">
                    {/* Rescan: clean replay arrow button */}
                    <button
                      onClick={() => {
                        setShowPopOutCard(false);
                        triggerShutter();
                      }}
                      className="py-2.5 px-3 rounded-full neo-raised-sm text-xs font-bold text-foreground hover:text-[#004730] flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base">replay</span>
                      <span>Rescan</span>
                    </button>

                    {/* Scan Next: qr_code_scanner button */}
                    <button
                      onClick={() => {
                        setShowPopOutCard(false);
                        showToast("Point camera at next ingredient...");
                      }}
                      className="py-2.5 px-3 rounded-full neo-raised-sm text-xs font-bold text-[#004730] flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-base">qr_code_scanner</span>
                      <span>Scan Next</span>
                    </button>
                  </div>

                </div>
              </div>
            )}
            </section>

            {/* ========================================================= */}
            {/* VIEW 5: COOK NOW (Index 2 -> order-3)                     */}
            {/* ========================================================= */}
            <section
              aria-hidden={activeTab !== "cook-now"}
              className={`w-1/5 h-full shrink-0 flex flex-col overflow-hidden relative order-3 ${
                activeTab !== "cook-now" ? "pointer-events-none" : ""
              }`}
            >
            {mealFlowStep === "cuisines" && (
              <div
                key="step-cuisines"
                className={`flex-1 flex flex-col overflow-hidden ${
                  mealStepDir === "back" ? "animate-slide-in-left" : ""
                }`}
              >
                <CuisinePreferenceView
                  cuisinesState={cuisinesState}
                  setCuisinesState={setCuisinesState}
                  appliancesState={appliancesState}
                  onNext={() => {
                    setMealStepDir("forward");
                    setMealFlowStep("appliances");
                  }}
                  onBack={() => {
                    setMealStepDir(null);
                    setActiveTab("pantry");
                  }}
                  matchCount={matchCount}
                />
              </div>
            )}

            {mealFlowStep === "appliances" && (
              <div
                key="step-appliances"
                className={`flex-1 flex flex-col overflow-hidden ${
                  mealStepDir === "forward" ? "animate-slide-in-right" : ""
                }`}
              >
                <KitchenSetupView
                  cuisinesState={cuisinesState}
                  appliancesState={appliancesState}
                  setAppliancesState={setAppliancesState}
                  onBack={() => {
                    setMealStepDir("back");
                    setMealFlowStep("cuisines");
                  }}
                  onViewRecipes={goToRecipesWithTransition}
                  matchCount={matchCount}
                />
              </div>
            )}

            {mealFlowStep === "prompt" && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <header className="h-16 px-3.5 flex items-center justify-between neo-bar-top backdrop-blur-md rounded-t-[32px] z-20 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl neo-raised flex items-center justify-center text-[#004730] shrink-0">
                      <span className="material-symbols-outlined text-xl">skillet</span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-foreground tracking-tight truncate">
                        Cook Recipes
                      </span>
                      <span className="text-[9.5px] font-semibold text-[#006948] truncate">
                        Curated for your kitchen
                      </span>
                    </div>
                  </div>
                </header>
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-20 h-20 rounded-full neo-sunken flex items-center justify-center mb-4 text-[#004730]">
                  <span className="material-symbols-outlined text-4xl">skillet</span>
                </div>
                <h2 className="text-lg font-extrabold text-foreground tracking-tight mb-1.5">
                  Ready to Cook?
                </h2>
                <p className="text-xs text-muted leading-relaxed max-w-xs mb-6">
                  Pick your cravings and kitchen tools to match local recipes from your Pantry.
                </p>
                <button
                  onClick={startMealFlow}
                  className="w-full max-w-xs py-3.5 px-5 rounded-2xl bg-[#004730] text-white font-extrabold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md cursor-pointer"
                  type="button"
                >
                  <span className="material-symbols-outlined text-lg">skillet</span>
                  <span>Jom Cook!</span>
                </button>
                </div>
              </div>
            )}

            {mealFlowStep === "recipes" && (
              <RecipeMatchesView
                cuisinesState={cuisinesState}
                appliancesState={appliancesState}
                pantryItems={cards}
                storedSnapshot={generatedSnapshot}
                forcedEngineMode={tourCookMode}
                onEngineModeChange={setCurrentCookMode}
                onGoToCuisines={handleGoToCuisines}
                onAddPantryItems={handleAddPantryItemsFromCook}
                onRegenerate={startMealFlow}
                onSelectRecipe={handleSelectRecipeFromCook}
                onOpenHelp={() => setHelpTab("cook")}
                themeId={theme}
              />
            )}
            </section>

            {/* ========================================================= */}
            {/* VIEW 6: SMART GROCERY RESTOCK (Index 3 -> order-4)        */}
            {/* ========================================================= */}
            <section
              aria-hidden={activeTab !== "grocery"}
              className={`w-1/5 h-full shrink-0 flex flex-col overflow-hidden relative order-4 ${
                activeTab !== "grocery" ? "pointer-events-none" : ""
              }`}
            >
              <GroceryRestockView
                groceryItems={groceryItems}
                setGroceryItems={setGroceryItems}
                onPantryRefresh={loadPantry}
                onGoToPantry={() => setActiveTab("pantry")}
                onStartMealLookup={() => {
                  setMealFlowStep(hasGeneratedMeals ? "recipes" : "prompt");
                  setActiveTab("cook-now");
                }}
                showToast={showToast}
                onOpenHelp={() => setHelpTab("grocery")}
                themeId={theme}
              />
            </section>

            {/* ========================================================= */}
            {/* VIEW 7: FULL-SCREEN SETTINGS TAB (Index 4 -> order-5)     */}
            {/* ========================================================= */}
            <section
              aria-hidden={activeTab !== "settings"}
              className={`w-1/5 h-full shrink-0 flex flex-col overflow-hidden relative order-5 ${
                activeTab !== "settings" ? "pointer-events-none" : ""
              }`}
            >
              <SettingsView
                currentTheme={theme}
                onSelectTheme={(next) => {
                  handleSelectTheme(next);
                  const label = THEME_OPTIONS.find((t) => t.id === next)?.name || next;
                  showToast(`Theme switched to ${label}`);
                }}
                pantryCount={cards.length}
                groceryCount={pendingGroceryCount}
                onReplayOnboarding={() => {
                  setActiveTab("pantry");
                  setIsOnboardingOpen(true);
                }}
                onClearPantry={() => {
                  if (typeof window !== "undefined") {
                    localStorage.removeItem("zerowaste_chef_pantry_items_v1");
                  }
                  setCards([]);
                }}
                onClearGrocery={() => {
                  if (typeof window !== "undefined") {
                    localStorage.removeItem("zerowaste_chef_grocery_v1");
                  }
                  setGroceryItems([]);
                }}
                showToast={showToast}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
              />
            </section>
          </div>
        </div>

        <TabHelpModal tab={helpTab} onClose={() => setHelpTab(null)} />

        {/* ========================================================= */}
        {/* BOTTOM NAV: CLASSIC 4-TAB (/), NOTCH 5-TAB (/test10), OR MERGED 5-TAB (/test11) */}
        {/* ========================================================= */}
        {(activeTab !== "cook-now" || mealFlowStep === "recipes" || mealFlowStep === "prompt") && resolvedNavVariant === "classic" && (
          <nav className="relative mt-2 mb-1 mx-1 h-16 px-1.5 rounded-3xl bg-[var(--zw-bg)] neo-raised grid grid-cols-4 items-center gap-0 shrink-0 z-40 border-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2 bottom-2 left-1.5 rounded-2xl neo-crater"
              style={{
                width: "calc((100% - 12px) / 4)",
                transform: `translateX(${Math.min(activeTabIndex, 3) * 100}%)`,
                transition: "transform 360ms cubic-bezier(0.34, 1.38, 0.64, 1)",
              }}
            />
            <button
              data-sfx="nav"
              onClick={() => {
                setSelectedRecipeForDetail(null);
                setActiveTab("scanner");
                setShowPopOutCard(false);
              }}
              className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center transition-colors duration-200 cursor-pointer ${
                activeTab === "scanner" ? "font-bold text-[#004730]" : "text-muted hover:text-foreground active:scale-95"
              }`}
              type="button"
            >
              <span className={`material-symbols-outlined text-2xl leading-none transition-transform duration-300 ${activeTab === "scanner" ? "scale-110 -translate-y-0.5" : "scale-100"}`}>
                photo_camera
              </span>
              <span className="text-[10px] font-bold mt-0.5 leading-none">Scanner</span>
            </button>
            <button
              data-nav-tab="pantry"
              data-sfx="nav"
              onClick={() => {
                setSelectedRecipeForDetail(null);
                loadPantry();
                setActiveTab("pantry");
              }}
              className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center transition-colors duration-200 cursor-pointer ${
                activeTab === "pantry" ? "font-bold text-[#004730]" : "text-muted hover:text-foreground active:scale-95"
              } ${navDockPulse?.tab === "pantry" ? "animate-nav-dock-bounce text-[#006948]" : ""}`}
              type="button"
            >
              {navDockPulse?.tab === "pantry" && (
                <React.Fragment key={navDockPulse.id}>
                  <span className="absolute inset-1 rounded-2xl border-2 border-[#006948] pointer-events-none animate-nav-ring-pulse" />
                  <span className="absolute -top-2.5 left-1/2 px-2 py-0.5 rounded-full bg-[#006948] text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50">
                    {navDockPulse.badgeText}
                  </span>
                </React.Fragment>
              )}
              <span className={`material-symbols-outlined text-2xl leading-none transition-transform duration-300 ${activeTab === "pantry" ? "scale-110 -translate-y-0.5" : "scale-100"}`}>
                kitchen
              </span>
              <span className="text-[10px] font-bold mt-0.5 leading-none">Pantry</span>
            </button>
            <button
              data-sfx="nav"
              onClick={() => {
                setSelectedRecipeForDetail(null);
                setActiveTab("cook-now");
                setMealFlowStep(hasGeneratedMeals ? "recipes" : "prompt");
              }}
              className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center transition-colors duration-200 cursor-pointer ${
                activeTab === "cook-now" ? "font-bold text-[#004730]" : "text-muted hover:text-foreground active:scale-95"
              }`}
              type="button"
            >
              <span className={`material-symbols-outlined text-2xl leading-none transition-transform duration-300 ${activeTab === "cook-now" ? "scale-110 -translate-y-0.5" : "scale-100"}`}>
                skillet
              </span>
              <span className="text-[10px] font-bold mt-0.5 leading-none">Cook</span>
            </button>
            <button
              data-nav-tab="grocery"
              data-sfx="nav"
              onClick={() => {
                setSelectedRecipeForDetail(null);
                setGroceryItems(getGroceryList());
                setActiveTab("grocery");
              }}
              className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center transition-colors duration-200 cursor-pointer ${
                activeTab === "grocery" ? "font-bold text-[#004730]" : "text-muted hover:text-foreground active:scale-95"
              } ${navDockPulse?.tab === "grocery" ? "animate-nav-dock-bounce text-[#006948]" : ""}`}
              type="button"
            >
              {navDockPulse?.tab === "grocery" && (
                <React.Fragment key={navDockPulse.id}>
                  <span className="absolute inset-1 rounded-2xl border-2 border-[#006948] pointer-events-none animate-nav-ring-pulse" />
                  <span className={`absolute -top-2.5 left-1/2 px-2 py-0.5 rounded-full text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50 ${navDockPulse.tone === "orange" ? "bg-[#EA580C]" : "bg-[#006948]"}`}>
                    {navDockPulse.badgeText}
                  </span>
                </React.Fragment>
              )}
              <span className={`material-symbols-outlined text-2xl leading-none transition-transform duration-300 ${activeTab === "grocery" ? "scale-110 -translate-y-0.5" : "scale-100"}`}>
                shopping_cart
              </span>
              <span className="text-[10px] font-semibold mt-0.5 leading-none">Grocery</span>
              {pendingGroceryCount > 0 && (
                <span className="text-[8px] font-extrabold px-1.5 rounded-full bg-[#004730] text-white absolute top-1 right-1.5 shadow-xs">
                  {pendingGroceryCount}
                </span>
              )}
            </button>
          </nav>
        )}

        {(activeTab !== "cook-now" || mealFlowStep === "recipes" || mealFlowStep === "prompt") && resolvedNavVariant === "merged" && (() => {
          const activeNavIdx = activeTabIndex;
          return (
            <nav className="relative mt-2 mb-1 mx-1 h-16 px-1.5 rounded-3xl bg-[var(--zw-bg)] neo-raised grid grid-cols-5 items-center gap-0 shrink-0 z-40 border-0 select-none">
              <style>{`
                @keyframes laserSweepM { 0%, 100% { transform: translateY(-3px); opacity: 0.7; } 50% { transform: translateY(4px); opacity: 1; } }
                @keyframes steamRiseM { 0% { transform: translateY(2px); opacity: 0.2; } 50% { transform: translateY(-2px); opacity: 1; } 100% { transform: translateY(-4px); opacity: 0; } }
                @keyframes panTossM { 0% { transform: rotate(0deg); } 35% { transform: rotate(-16deg) translateY(-2px); } 70% { transform: rotate(8deg); } 100% { transform: rotate(0deg); } }
                @keyframes cartRaceM { 0% { transform: translateX(-10px) skewX(-12deg); opacity: 0.4; } 55% { transform: translateX(3px) skewX(5deg); opacity: 1; } 100% { transform: translateX(0) skewX(0deg); } }
                @keyframes cartSmokeM { 0% { transform: translateX(0) scale(0.4); opacity: 0; } 30% { transform: translateX(-4px) scale(1); opacity: 0.85; } 100% { transform: translateX(-11px) translateY(-2px) scale(1.35); opacity: 0; } }
                @keyframes fridgeDoorM { 0% { transform: scaleX(1) skewY(0deg); } 40% { transform: scaleX(0.32) skewY(-12deg); } 75% { transform: scaleX(0.38) skewY(-10deg); } 100% { transform: scaleX(1) skewY(0deg); } }
                @keyframes fridgeGlowM { 0%, 100% { opacity: 0; } 40%, 75% { opacity: 1; } }
                @keyframes gearCWM { from { transform: rotate(0deg); } to { transform: rotate(180deg); } }
                @keyframes gearCCWM { from { transform: rotate(0deg); } to { transform: rotate(-180deg); } }
                .m-laser { animation: laserSweepM 1.1s ease-in-out infinite; }
                .m-steam-1 { animation: steamRiseM 1.1s ease-out infinite; }
                .m-steam-2 { animation: steamRiseM 1.1s ease-out 0.35s infinite; }
                .m-pan { transform-origin: 12px 15px; animation: panTossM 520ms cubic-bezier(0.34,1.56,0.64,1); }
                .m-cart { animation: cartRaceM 560ms cubic-bezier(0.22,1,0.36,1) forwards; }
                .m-smoke-1 { animation: cartSmokeM 560ms ease-out forwards; }
                .m-smoke-2 { animation: cartSmokeM 560ms ease-out 100ms forwards; }
                .m-fridge-door { transform-origin: 5px 12px; animation: fridgeDoorM 780ms cubic-bezier(0.34,1.3,0.64,1) forwards; }
                .m-fridge-glow { animation: fridgeGlowM 780ms ease-in-out forwards; }
                .m-gear-cw { transform-origin: 9.5px 14.5px; animation: gearCWM 650ms cubic-bezier(0.34,1.3,0.64,1); }
                .m-gear-ccw { transform-origin: 16.5px 8.5px; animation: gearCCWM 650ms cubic-bezier(0.34,1.3,0.64,1); }
              `}</style>

              {/* Signature Sliding Sunken Crater Indicator (from Classic Nav!) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2 bottom-2 left-1.5 rounded-2xl neo-crater"
                style={{
                  width: "calc((100% - 12px) / 5)",
                  transform: `translateX(${activeNavIdx * 100}%)`,
                  transition: "transform 360ms cubic-bezier(0.34, 1.38, 0.64, 1)",
                }}
              />

              {/* 1. Scan */}
              <button
                data-sfx="nav"
                onClick={() => {
                  setSelectedRecipeForDetail(null);
                  setActiveTab("scanner");
                  setShowPopOutCard(false);
                }}
                className="relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center cursor-pointer"
                type="button"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 0 ? "#004730" : "#64748B"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ${activeNavIdx === 0 ? "scale-110 -translate-y-0.5" : ""}`}>
                  <path d="M4 8V6a2 2 0 0 1 2-2h2" /><path d="M16 4h2a2 2 0 0 1 2 2v2" />
                  <path d="M20 16v2a2 2 0 0 1-2 2h-2" /><path d="M8 20H6a2 2 0 0 1-2-2v-2" />
                  <line x1="6" y1="12" x2="18" y2="12" stroke={activeNavIdx === 0 ? "#EA580C" : "#64748B"} strokeWidth="2.4" className={activeNavIdx === 0 ? "m-laser" : ""} />
                </svg>
                <span className={`text-[9.5px] font-extrabold mt-0.5 leading-none ${activeNavIdx === 0 ? "text-[#004730]" : "text-muted"}`}>Scan</span>
              </button>

              {/* 2. Pantry */}
              <button
                data-nav-tab="pantry"
                data-sfx="nav"
                onClick={() => {
                  setSelectedRecipeForDetail(null);
                  loadPantry();
                  setActiveTab("pantry");
                }}
                className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center cursor-pointer ${navDockPulse?.tab === "pantry" ? "animate-nav-dock-bounce" : ""}`}
                type="button"
              >
                {navDockPulse?.tab === "pantry" && (
                  <React.Fragment key={navDockPulse.id}>
                    <span className="absolute inset-1 rounded-2xl border-2 border-[#006948] pointer-events-none animate-nav-ring-pulse" />
                    <span className="absolute -top-2.5 left-1/2 px-2 py-0.5 rounded-full bg-[#006948] text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50">
                      {navDockPulse.badgeText}
                    </span>
                  </React.Fragment>
                )}
                <div key={activeNavIdx === 1 ? "mf-on" : "mf-off"}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 1 ? "#004730" : "#64748B"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ${activeNavIdx === 1 ? "scale-110 -translate-y-0.5" : ""}`}>
                    <rect x="5" y="3" width="14" height="18" rx="3" fill={activeNavIdx === 1 ? "#FDE047" : "none"} fillOpacity="0.45" className={activeNavIdx === 1 ? "m-fridge-glow" : "opacity-0"} />
                    <rect x="5" y="3" width="14" height="18" rx="3" />
                    <g className={activeNavIdx === 1 ? "m-fridge-door" : ""}>
                      <rect x="5" y="3" width="14" height="18" rx="3" fill={activeNavIdx === 1 ? "var(--zw-bg, #E0E5EC)" : "none"} />
                      <line x1="5" y1="10" x2="19" y2="10" />
                      <line x1="9" y1="6.5" x2="9" y2="7.5" stroke={activeNavIdx === 1 ? "#006948" : "#64748B"} strokeWidth="2.4" />
                      <line x1="9" y1="13" x2="9" y2="16" stroke={activeNavIdx === 1 ? "#006948" : "#64748B"} strokeWidth="2.4" />
                    </g>
                  </svg>
                </div>
                <span className={`text-[9.5px] font-extrabold mt-0.5 leading-none ${activeNavIdx === 1 ? "text-[#004730]" : "text-muted"}`}>Pantry</span>
              </button>

              {/* 3. Cook (Center Hero) */}
              <button
                data-sfx="nav"
                onClick={() => {
                  setSelectedRecipeForDetail(null);
                  setActiveTab("cook-now");
                  setMealFlowStep(hasGeneratedMeals ? "recipes" : "prompt");
                }}
                className="relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center cursor-pointer"
                type="button"
              >
                <div key={activeNavIdx === 2 ? "mc-on" : "mc-off"}>
                  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 2 ? "#EA580C" : "#004730"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ${activeNavIdx === 2 ? "scale-110 -translate-y-0.5" : ""}`}>
                    <path d="M8 7c0-1.5 1-2 1-3" className={activeNavIdx === 2 ? "m-steam-1" : ""} stroke="#EA580C" />
                    <path d="M13 7c0-1.5 1-2 1-3" className={activeNavIdx === 2 ? "m-steam-2" : ""} stroke="#EA580C" />
                    <g className={activeNavIdx === 2 ? "m-pan" : ""}>
                      <path d="M3 13h13a1 1 0 0 1 1 1v1a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2z" />
                      <line x1="17" y1="14" x2="22" y2="12" strokeWidth="2.4" />
                    </g>
                  </svg>
                </div>
                <span className={`text-[9.5px] font-extrabold mt-0.5 leading-none ${activeNavIdx === 2 ? "text-[#EA580C]" : "text-[#004730]"}`}>Cook</span>
              </button>

              {/* 4. Grocery */}
              <button
                data-nav-tab="grocery"
                data-sfx="nav"
                onClick={() => {
                  setSelectedRecipeForDetail(null);
                  setGroceryItems(getGroceryList());
                  setActiveTab("grocery");
                }}
                className={`relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center cursor-pointer ${navDockPulse?.tab === "grocery" ? "animate-nav-dock-bounce" : ""}`}
                type="button"
              >
                {navDockPulse?.tab === "grocery" && (
                  <React.Fragment key={navDockPulse.id}>
                    <span className="absolute inset-1 rounded-2xl border-2 border-[#006948] pointer-events-none animate-nav-ring-pulse" />
                    <span className={`absolute -top-2.5 left-1/2 px-2 py-0.5 rounded-full text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50 ${navDockPulse.tone === "orange" ? "bg-[#EA580C]" : "bg-[#006948]"}`}>
                      {navDockPulse.badgeText}
                    </span>
                  </React.Fragment>
                )}
                <div key={activeNavIdx === 3 ? "mg-on" : "mg-off"}>
                  <svg width="24" height="22" viewBox="0 0 26 24" fill="none" stroke={activeNavIdx === 3 ? "#004730" : "#64748B"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" overflow="visible" className={`transition-transform duration-300 ${activeNavIdx === 3 ? "scale-110 -translate-y-0.5" : ""}`}>
                    {activeNavIdx === 3 && (
                      <>
                        <circle cx="5" cy="18" r="2.2" fill="#94A3B8" stroke="none" className="m-smoke-1" />
                        <circle cx="2" cy="15" r="1.6" fill="#CBD5E1" stroke="none" className="m-smoke-2" />
                      </>
                    )}
                    <g className={activeNavIdx === 3 ? "m-cart" : ""}>
                      <circle cx="10" cy="20" r="1.5" fill={activeNavIdx === 3 ? "#EA580C" : "#64748B"} />
                      <circle cx="18" cy="20" r="1.5" fill={activeNavIdx === 3 ? "#EA580C" : "#64748B"} />
                      <path d="M3 4h3l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L21.5 8H7" />
                    </g>
                  </svg>
                </div>
                <span className={`text-[9.5px] font-extrabold mt-0.5 leading-none ${activeNavIdx === 3 ? "text-[#004730]" : "text-muted"}`}>Grocery</span>
                {pendingGroceryCount > 0 && (
                  <span className="text-[8px] font-black min-w-[16px] h-[16px] px-1 rounded-full bg-[#EA580C] text-white flex items-center justify-center absolute top-0.5 right-1 shadow-xs">
                    {pendingGroceryCount}
                  </span>
                )}
              </button>

              {/* 5. Settings */}
              <button
                data-sfx="nav"
                onClick={() => {
                  setSelectedRecipeForDetail(null);
                  setActiveTab("settings");
                }}
                className="relative z-10 h-12 rounded-2xl flex flex-col items-center justify-center cursor-pointer"
                type="button"
              >
                <div key={activeNavIdx === 4 ? "ms-on" : "ms-off"}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 4 ? "#004730" : "#64748B"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ${activeNavIdx === 4 ? "scale-110 -translate-y-0.5" : ""}`}>
                    <g className={activeNavIdx === 4 ? "m-gear-cw" : ""}>
                      <circle cx="9.5" cy="14.5" r="3" />
                      <path d="M9.5 9.5v1.5M9.5 18v1.5M4.5 14.5H6M13 14.5h1.5M6 11l1 1M12 17l1 1M13 11l-1 1M7 17l-1 1" />
                    </g>
                    <g className={activeNavIdx === 4 ? "m-gear-ccw" : ""} stroke={activeNavIdx === 4 ? "#EA580C" : "#64748B"}>
                      <circle cx="16.5" cy="8.5" r="2.2" />
                      <path d="M16.5 4.8v1.2M16.5 11v1.2M12.8 8.5H14M19 8.5h1.2" />
                    </g>
                  </svg>
                </div>
                <span className={`text-[9.5px] font-extrabold mt-0.5 leading-none ${activeNavIdx === 4 ? "text-[#004730]" : "text-muted"}`}>Settings</span>
              </button>
            </nav>
          );
        })()}

        {(activeTab !== "cook-now" || mealFlowStep === "recipes" || mealFlowStep === "prompt") && resolvedNavVariant === "notch" && (() => {
          const activeNavIdx = activeTabIndex;

          // Center X of the active slot in a 500-unit wide SVG (slots at 50, 150, 250, 350, 450)
          const cx = activeNavIdx * 100 + 50;
          const notchPath = `M 0 20 Q 0 0 24 0 L ${cx - 64} 0 C ${cx - 38} 0 ${cx - 36} 46 ${cx} 46 C ${cx + 36} 46 ${cx + 38} 0 ${cx + 64} 0 L 476 0 Q 500 0 500 20 L 500 66 Q 500 84 476 84 L 24 84 Q 0 84 0 66 Z`;

          return (
            <nav className="relative mt-5 mb-1 mx-1 h-[66px] shrink-0 z-40 overflow-visible select-none">
              <style>{`
                @keyframes laserSweep {
                  0%, 100% { transform: translateY(-4px); opacity: 0.7; }
                  50% { transform: translateY(5px); opacity: 1; }
                }
                @keyframes steamRise {
                  0% { transform: translateY(2px); opacity: 0.2; }
                  50% { transform: translateY(-2px); opacity: 1; }
                  100% { transform: translateY(-4px); opacity: 0; }
                }
                @keyframes panToss {
                  0% { transform: rotate(0deg); }
                  35% { transform: rotate(-16deg) translateY(-2px); }
                  70% { transform: rotate(8deg); }
                  100% { transform: rotate(0deg); }
                }
                @keyframes cartRace {
                  0% { transform: translateX(-14px) skewX(-14deg); opacity: 0.3; }
                  55% { transform: translateX(3px) skewX(6deg); opacity: 1; }
                  80% { transform: translateX(-1px) skewX(-2deg); }
                  100% { transform: translateX(0) skewX(0deg); }
                }
                @keyframes cartSmoke {
                  0% { transform: translateX(0) scale(0.4); opacity: 0; }
                  30% { transform: translateX(-4px) scale(1); opacity: 0.9; }
                  100% { transform: translateX(-12px) translateY(-3px) scale(1.4); opacity: 0; }
                }
                @keyframes fridgeDoorSwing {
                  0% { transform: scaleX(1) skewY(0deg); }
                  40% { transform: scaleX(0.32) skewY(-12deg); }
                  75% { transform: scaleX(0.38) skewY(-10deg); }
                  100% { transform: scaleX(1) skewY(0deg); }
                }
                @keyframes fridgeGlow {
                  0%, 100% { opacity: 0; }
                  40%, 75% { opacity: 1; }
                }
                @keyframes gearCW {
                  from { transform: rotate(0deg); }
                  to { transform: rotate(180deg); }
                }
                @keyframes gearCCW {
                  from { transform: rotate(0deg); }
                  to { transform: rotate(-180deg); }
                }
                .svg-laser { animation: laserSweep 1.1s ease-in-out infinite; }
                .svg-steam-1 { animation: steamRise 1.1s ease-out infinite; }
                .svg-steam-2 { animation: steamRise 1.1s ease-out 0.35s infinite; }
                .svg-pan { transform-origin: 12px 15px; animation: panToss 520ms cubic-bezier(0.34,1.56,0.64,1); }
                .svg-cart-race { animation: cartRace 560ms cubic-bezier(0.22,1,0.36,1) forwards; }
                .svg-smoke-1 { animation: cartSmoke 560ms ease-out forwards; }
                .svg-smoke-2 { animation: cartSmoke 560ms ease-out 100ms forwards; }
                .svg-fridge-door { transform-origin: 5px 12px; animation: fridgeDoorSwing 780ms cubic-bezier(0.34,1.3,0.64,1) forwards; }
                .svg-fridge-glow { animation: fridgeGlow 780ms ease-in-out forwards; }
                .svg-gear-cw { transform-origin: 9.5px 14.5px; animation: gearCW 650ms cubic-bezier(0.34,1.3,0.64,1); }
                .svg-gear-ccw { transform-origin: 16.5px 8.5px; animation: gearCCW 650ms cubic-bezier(0.34,1.3,0.64,1); }
              `}</style>

              {/* Real Curved SVG Notch Bar with Soft Neumorphism */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{
                  filter:
                    "drop-shadow(0px -3px 6px rgba(255,255,255,0.82)) drop-shadow(0px 8px 16px rgba(163,177,198,0.58))",
                }}
                viewBox="0 0 500 84"
                preserveAspectRatio="none"
              >
                <path
                  d={notchPath}
                  fill="var(--zw-bg, #E0E5EC)"
                  style={{ transition: "d 360ms cubic-bezier(0.34, 1.38, 0.64, 1)" }}
                />
              </svg>

              {/* Sliding Floating Active Circle (Neumorphic Raised) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 h-full flex items-start justify-center z-10"
                style={{
                  width: "20%",
                  transform: `translateX(${activeNavIdx * 100}%)`,
                  transition: "transform 400ms cubic-bezier(0.34, 1.45, 0.64, 1)",
                }}
              >
                <div
                  className={`-mt-6 w-[52px] h-[52px] rounded-full transition-colors duration-300 ${
                    activeNavIdx === 2
                      ? "bg-[#EA580C] shadow-[0_10px_22px_rgba(234,88,12,0.42),-4px_-4px_10px_rgba(255,255,255,0.75)]"
                      : "bg-[#004730] shadow-[0_10px_22px_rgba(0,71,48,0.38),-4px_-4px_10px_rgba(255,255,255,0.75)]"
                  }`}
                />
              </div>

              {/* 5 Interactive Tab Buttons with Custom Animated SVGs */}
              <div className="relative z-20 w-full h-full grid grid-cols-5 items-center">
                {/* 1. Scan Tab (Index 0) — Viewfinder + Sweeping Laser */}
                <button
                  data-sfx="nav"
                  onClick={() => {
                    setSelectedRecipeForDetail(null);
                    setActiveTab("scanner");
                    setShowPopOutCard(false);
                  }}
                  className="relative h-full flex flex-col items-center justify-center cursor-pointer"
                  type="button"
                >
                  <div className={`transition-transform duration-300 ${activeNavIdx === 0 ? "-translate-y-[25px]" : "translate-y-0"}`}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 0 ? "#FFFFFF" : "#94A3B8"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 8V6a2 2 0 0 1 2-2h2" />
                      <path d="M16 4h2a2 2 0 0 1 2 2v2" />
                      <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
                      <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
                      <line x1="6" y1="12" x2="18" y2="12" stroke={activeNavIdx === 0 ? "#34D399" : "#94A3B8"} strokeWidth="2.4" className={activeNavIdx === 0 ? "svg-laser" : ""} />
                    </svg>
                  </div>
                  <span className={`text-[9.5px] font-extrabold leading-none mt-1 ${activeNavIdx === 0 ? "text-[#004730]" : "text-slate-400"}`}>
                    Scan
                  </span>
                </button>

                {/* 2. Pantry Tab (Index 1) — Animated Fridge */}
                <button
                  data-nav-tab="pantry"
                  data-sfx="nav"
                  onClick={() => {
                    setSelectedRecipeForDetail(null);
                    loadPantry();
                    setActiveTab("pantry");
                  }}
                  className={`relative h-full flex flex-col items-center justify-center cursor-pointer ${navDockPulse?.tab === "pantry" ? "animate-nav-dock-bounce" : ""}`}
                  type="button"
                >
                  {navDockPulse?.tab === "pantry" && (
                    <span key={navDockPulse.id} className="absolute -top-5 left-1/2 px-2 py-0.5 rounded-full bg-[#006948] text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50">
                      {navDockPulse.badgeText}
                    </span>
                  )}
                  <div key={activeNavIdx === 1 ? "f-on" : "f-off"} className={`transition-transform duration-300 ${activeNavIdx === 1 ? "-translate-y-[25px]" : "translate-y-0"}`}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 1 ? "#FFFFFF" : "#94A3B8"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      {/* Fridge Interior Glow & Shelves (visible when door opens!) */}
                      <rect x="5" y="3" width="14" height="18" rx="3" fill={activeNavIdx === 1 ? "#FDE047" : "none"} fillOpacity="0.35" className={activeNavIdx === 1 ? "svg-fridge-glow" : "opacity-0"} />
                      <line x1="7" y1="14" x2="17" y2="14" stroke="#FDE047" strokeWidth="1.5" className={activeNavIdx === 1 ? "svg-fridge-glow" : "opacity-0"} />
                      {/* Fridge Outer Body */}
                      <rect x="5" y="3" width="14" height="18" rx="3" />
                      {/* Swinging Fridge Door */}
                      <g className={activeNavIdx === 1 ? "svg-fridge-door" : ""}>
                        <rect x="5" y="3" width="14" height="18" rx="3" fill={activeNavIdx === 1 ? "#004730" : "none"} />
                        <line x1="5" y1="10" x2="19" y2="10" />
                        <line x1="9" y1="6.5" x2="9" y2="7.5" stroke={activeNavIdx === 1 ? "#34D399" : "#94A3B8"} strokeWidth="2.4" />
                        <line x1="9" y1="13" x2="9" y2="16" stroke={activeNavIdx === 1 ? "#34D399" : "#94A3B8"} strokeWidth="2.4" />
                      </g>
                    </svg>
                  </div>
                  <span className={`text-[9.5px] font-extrabold leading-none mt-1 ${activeNavIdx === 1 ? "text-[#004730]" : "text-slate-400"}`}>
                    Pantry
                  </span>
                </button>

                {/* 3. Cook Tab — CENTER HERO (Index 2) — Pan Toss + Rising Steam */}
                <button
                  data-sfx="nav"
                  onClick={() => {
                    setSelectedRecipeForDetail(null);
                    setActiveTab("cook-now");
                    setMealFlowStep(hasGeneratedMeals ? "recipes" : "prompt");
                  }}
                  className="relative h-full flex flex-col items-center justify-center cursor-pointer"
                  type="button"
                >
                  <div key={activeNavIdx === 2 ? "c-on" : "c-off"} className={`transition-transform duration-300 ${activeNavIdx === 2 ? "-translate-y-[25px]" : "translate-y-0"}`}>
                    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 2 ? "#FFFFFF" : "#EA580C"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 7c0-1.5 1-2 1-3" className={activeNavIdx === 2 ? "svg-steam-1" : ""} stroke={activeNavIdx === 2 ? "#FDE047" : "#EA580C"} />
                      <path d="M13 7c0-1.5 1-2 1-3" className={activeNavIdx === 2 ? "svg-steam-2" : ""} stroke={activeNavIdx === 2 ? "#FDE047" : "#EA580C"} />
                      <g className={activeNavIdx === 2 ? "svg-pan" : ""}>
                        <path d="M3 13h13a1 1 0 0 1 1 1v1a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2z" />
                        <line x1="17" y1="14" x2="22" y2="12" strokeWidth="2.4" />
                      </g>
                    </svg>
                  </div>
                  <span className={`text-[9.5px] font-extrabold leading-none mt-1 ${activeNavIdx === 2 ? "text-[#EA580C]" : "text-[#EA580C]/85"}`}>
                    Cook
                  </span>
                </button>

                {/* 4. Grocery Tab (Index 3) — Rolling Cart */}
                <button
                  data-nav-tab="grocery"
                  data-sfx="nav"
                  onClick={() => {
                    setSelectedRecipeForDetail(null);
                    setGroceryItems(getGroceryList());
                    setActiveTab("grocery");
                  }}
                  className={`relative h-full flex flex-col items-center justify-center cursor-pointer ${navDockPulse?.tab === "grocery" ? "animate-nav-dock-bounce" : ""}`}
                  type="button"
                >
                  {navDockPulse?.tab === "grocery" && (
                    <span key={navDockPulse.id} className={`absolute -top-5 left-1/2 px-2 py-0.5 rounded-full text-white text-[10px] font-extrabold shadow-sm pointer-events-none whitespace-nowrap animate-nav-badge-float z-50 ${navDockPulse.tone === "orange" ? "bg-[#EA580C]" : "bg-[#006948]"}`}>
                      {navDockPulse.badgeText}
                    </span>
                  )}
                  <div key={activeNavIdx === 3 ? "g-on" : "g-off"} className={`transition-transform duration-300 ${activeNavIdx === 3 ? "-translate-y-[25px]" : "translate-y-0"}`}>
                    <svg width="26" height="24" viewBox="0 0 26 24" fill="none" stroke={activeNavIdx === 3 ? "#FFFFFF" : "#94A3B8"} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" overflow="visible">
                      {/* Speed Smoke Puffs Trailing Behind Cart */}
                      {activeNavIdx === 3 && (
                        <>
                          <circle cx="5" cy="18" r="2.2" fill="#E2E8F0" stroke="none" className="svg-smoke-1" />
                          <circle cx="2" cy="15" r="1.6" fill="#CBD5E1" stroke="none" className="svg-smoke-2" />
                        </>
                      )}
                      <g className={activeNavIdx === 3 ? "svg-cart-race" : ""}>
                        <circle cx="10" cy="20" r="1.5" fill={activeNavIdx === 3 ? "#34D399" : "#94A3B8"} />
                        <circle cx="18" cy="20" r="1.5" fill={activeNavIdx === 3 ? "#34D399" : "#94A3B8"} />
                        <path d="M3 4h3l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L21.5 8H7" />
                      </g>
                    </svg>
                  </div>
                  <span className={`text-[9.5px] font-extrabold leading-none mt-1 ${activeNavIdx === 3 ? "text-[#004730]" : "text-slate-400"}`}>
                    Grocery
                  </span>
                  {pendingGroceryCount > 0 && (
                    <span
                      className={`text-[9px] font-black min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white flex items-center justify-center absolute shadow-md border-2 border-white transition-all duration-300 z-30 ${
                        activeNavIdx === 3
                          ? "-top-[24px] right-2 scale-105"
                          : "top-1.5 right-1.5 scale-100"
                      }`}
                    >
                      {pendingGroceryCount}
                    </span>
                  )}
                </button>

                {/* 5. Settings Tab (Index 4) — Dual Interlocking Spinning Gears */}
                <button
                  data-sfx="nav"
                  onClick={() => {
                    setSelectedRecipeForDetail(null);
                    setActiveTab("settings");
                  }}
                  className="relative h-full flex flex-col items-center justify-center cursor-pointer"
                  type="button"
                >
                  <div key={activeNavIdx === 4 ? "s-on" : "s-off"} className={`transition-transform duration-300 ${activeNavIdx === 4 ? "-translate-y-[25px]" : "translate-y-0"}`}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={activeNavIdx === 4 ? "#FFFFFF" : "#94A3B8"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <g className={activeNavIdx === 4 ? "svg-gear-cw" : ""}>
                        <circle cx="9.5" cy="14.5" r="3" />
                        <path d="M9.5 9.5v1.5M9.5 18v1.5M4.5 14.5H6M13 14.5h1.5M6 11l1 1M12 17l1 1M13 11l-1 1M7 17l-1 1" />
                      </g>
                      <g className={activeNavIdx === 4 ? "svg-gear-ccw" : ""} stroke={activeNavIdx === 4 ? "#34D399" : "#94A3B8"}>
                        <circle cx="16.5" cy="8.5" r="2.2" />
                        <path d="M16.5 4.8v1.2M16.5 11v1.2M12.8 8.5H14M19 8.5h1.2" />
                      </g>
                    </svg>
                  </div>
                  <span className={`text-[9.5px] font-extrabold leading-none mt-1 ${activeNavIdx === 4 ? "text-[#004730]" : "text-slate-400"}`}>
                    Settings
                  </span>
                </button>
              </div>
            </nav>
          );
        })()}

        {/* Unique Contextual Transition Screens Between Meal Flow Steps */}
        {transitionVariant && (
          <MealTransitionModal
            variant={transitionVariant}
            pantryCount={cards.length}
            cuisineLabels={selectedCuisineLabels}
            applianceCount={selectedApplianceCount}
            matchCount={matchCount}
            onComplete={() => {
              const finished = transitionVariant;
              setTransitionVariant(null);
              if (finished === "start") {
                setMealFlowStep("cuisines");
                setActiveTab("cook-now");
              } else if (finished === "to-recipes") {
                setHasGeneratedMeals(true);
                try {
                  localStorage.setItem(
                    "zerowaste_chef_meal_plan_v1",
                    JSON.stringify({
                      hasGenerated: true,
                      cuisinesState,
                      appliancesState,
                    })
                  );
                } catch {
                  // ignore storage errors
                }
                setMealFlowStep("recipes");
                showToast(`${matchCount} recipes curated for your kitchen!`);
              }
            }}
          />
        )}

        {/* Module 2 Recipe Detail & Interactive Cooking Mode Modal */}
        {selectedRecipeForDetail && (
          <RecipeDetailModal
            recipe={selectedRecipeForDetail}
            appliancesState={appliancesState}
            onClose={() => {
              setSelectedRecipeForDetail(null);
              setIsRecipeInCookMode(false);
            }}
            onSubTabChange={(sub) => setIsRecipeInCookMode(sub === "steps")}
            onFinishCooking={handleFinishCooking}
            onGroceryUpdated={(addedCount, recipeName) => {
              setGroceryItems(getGroceryList());
              showToast(
                addedCount > 0
                  ? `Added ${addedCount} missing item${addedCount > 1 ? "s" : ""} for ${recipeName}`
                  : "Missing items are already in your Grocery List"
              );
            }}
          />
        )}

        {/* ========================================================= */}
        {/* POPUPS & MODALS                                           */}
        {/* ========================================================= */}
        
        {/* 1. Item Picture & Info Modal (Displays User's Real Photo) */}
        {selectedItemForDetail && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs transition-opacity animate-pop-up"
            onClick={() => setSelectedItemForDetail(null)}
          >
            <div
              className="w-full max-w-[340px] rounded-[32px] neo-raised bg-[var(--zw-bg)] p-5 flex flex-col gap-4 shadow-2xl relative max-h-[85vh] overflow-y-auto no-scrollbar"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedItemForDetail(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full neo-raised-sm flex items-center justify-center text-muted hover:text-foreground active:scale-90 transition-all cursor-pointer z-10"
                type="button"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>

              {/* Large Image View */}
              <div className="w-full h-48 rounded-2xl neo-sunken p-1 overflow-hidden relative shrink-0 bg-[var(--zw-sunken)]">
                {selectedItemForDetail.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedItemForDetail.imageUrl}
                    alt={selectedItemForDetail.name}
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-5xl">
                    {selectedItemForDetail.emoji}
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 text-xs font-black shadow-md flex items-center gap-1 text-slate-800">
                  <span>{selectedItemForDetail.emoji}</span>
                  <span className="capitalize">{selectedItemForDetail.category}</span>
                </div>
              </div>

              {/* Ingredient Title & Details */}
              <div className="flex flex-col gap-1 text-left">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-foreground tracking-tight">
                    {selectedItemForDetail.name}
                  </h3>
                  <span className="text-xs font-black px-2.5 py-0.5 rounded-full neo-sunken text-[#004730]">
                    {selectedItemForDetail.quantity} {selectedItemForDetail.unit}
                  </span>
                </div>
                <span className="text-xs font-semibold text-muted">
                  {selectedItemForDetail.nameMalay}
                </span>
                <span className="text-[11px] font-medium text-emerald-800 mt-0.5">
                  Added on {new Date(selectedItemForDetail.dateAdded).toLocaleDateString()}
                </span>
              </div>

              {/* Culinary & Storage Info Box */}
              <div className="p-3.5 rounded-2xl neo-sunken text-left flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#004730]">
                  <span className="material-symbols-outlined text-sm">info</span>
                  <span>Culinary Notes &amp; Storage</span>
                </div>
                <p className="text-[11px] text-muted leading-relaxed font-normal">
                  {selectedItemForDetail.culinaryNote ||
                    "Fresh Malaysian kitchen staple. Keep refrigerated or stored in a cool dry pantry shelf to preserve maximum freshness."}
                </p>
              </div>

              {/* Close CTA */}
              <button
                onClick={() => setSelectedItemForDetail(null)}
                className="w-full py-3 rounded-2xl bg-[#004730] text-white text-xs font-black active:scale-95 transition-all shadow-md cursor-pointer"
                type="button"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* 2. Apple-Style Slide-Up Wheel Quantifier Picker for Pantry Cards */}
        {activeUnitCardId && (
          <WheelUnitPickerModal
            title="Select Quantifier"
            options={QUANTIFIER_LIST}
            currentUnit={cards.find((c) => c.id === activeUnitCardId)?.unit || "biji"}
            onSelect={(unit) => handleSelectUnit(unit)}
            onClose={() => setActiveUnitCardId(null)}
          />
        )}

        {/* 3. Apple-Style Slide-Up Wheel Quantifier Picker for Pop-Out Card */}
        {isPopUnitOpen && (
          <WheelUnitPickerModal
            title="Select Quantifier"
            options={QUANTIFIER_LIST}
            currentUnit={popUnit}
            onSelect={(unit) => {
              setPopUnit(unit);
              setIsPopUnitOpen(false);
              showToast(`Quantifier changed to '${unit}'`);
            }}
            onClose={() => setIsPopUnitOpen(false)}
          />
        )}

        {/* 4. Neumorphic Delete Confirmation Modal */}
        {cardToDelete && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-black/40 backdrop-blur-xs transition-opacity">
            <div className="w-full max-w-[300px] rounded-3xl neo-raised bg-[var(--zw-bg)] p-5 flex flex-col items-center text-center gap-3.5 shadow-2xl">
              <div className="w-12 h-12 rounded-2xl neo-sunken flex items-center justify-center text-rose-600">
                <span className="material-symbols-outlined text-2xl font-bold">delete_forever</span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-extrabold text-foreground">Remove Ingredient?</h3>
                <p className="text-xs text-muted font-medium">
                  Are you sure you want to remove{" "}
                  <span className="font-extrabold text-[#004730]">{cardToDelete.name}</span> from your Digital Pantry?
                </p>
              </div>
              <div className="flex items-center gap-2.5 w-full pt-1">
                <button
                  onClick={() => setCardToDelete(null)}
                  className="flex-1 py-2.5 rounded-xl neo-raised-sm text-xs font-bold text-muted hover:text-foreground active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold active:scale-95 transition-all shadow-md cursor-pointer"
                  type="button"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4b. Neumorphic Clear Batch Confirmation Modal */}
        {showClearBatchModal && (
          <div
            data-testid="clear-batch-confirm-modal"
            className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-black/45 backdrop-blur-xs animate-modal-backdrop-in"
            onClick={() => setShowClearBatchModal(false)}
          >
            <div
              className="w-full max-w-[305px] rounded-3xl neo-raised bg-[var(--zw-bg)] p-5 flex flex-col items-center text-center gap-3.5 shadow-2xl animate-pop-up"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Clear Batch Confirmation"
            >
              <div className="w-12 h-12 rounded-2xl neo-sunken flex items-center justify-center text-amber-600">
                <span className="material-symbols-outlined text-2xl font-bold">burst_mode</span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-extrabold text-foreground">
                  Clear {batchItems.length} Snapped Item{batchItems.length === 1 ? "" : "s"}?
                </h3>
                <p className="text-xs text-muted font-medium leading-relaxed">
                  Exiting batch mode will discard the {batchItems.length} photo
                  {batchItems.length === 1 ? "" : "s"} you&apos;ve snapped so far.
                </p>
              </div>
              <div className="flex items-center gap-2.5 w-full pt-1">
                <button
                  onClick={() => setShowClearBatchModal(false)}
                  className="flex-1 py-2.5 rounded-xl neo-raised-sm text-xs font-bold text-[#004730] active:scale-95 transition-all cursor-pointer"
                  type="button"
                >
                  Keep Scanning
                </button>
                <button
                  data-testid="confirm-clear-batch-btn"
                  onClick={() => {
                    setShowClearBatchModal(false);
                    setBatchItems([]);
                    setIsBatchMode(false);
                    showToast("Batch queue cleared.");
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold active:scale-95 transition-all shadow-md cursor-pointer"
                  type="button"
                >
                  Clear &amp; Exit
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Neumorphic Non-Food Rejection Modal (Active when isFood === false) */}
        {showNonFoodModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-black/50 backdrop-blur-xs transition-opacity animate-pop-up">
            <div className="w-full max-w-[320px] rounded-3xl neo-raised bg-[var(--zw-bg)] p-5 flex flex-col items-center text-center gap-3.5 shadow-2xl">
              <div className="w-14 h-14 rounded-2xl neo-sunken flex items-center justify-center text-amber-600 bg-amber-500/10">
                <span className="material-symbols-outlined text-3xl font-bold">no_meals</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-100/70 px-2.5 py-0.5 rounded-full inline-block self-center">
                  Non-Food Item
                </span>
                <h3 className="text-sm font-extrabold text-foreground">No Food Ingredient Found</h3>
                <p className="text-xs text-muted font-medium leading-relaxed px-1">
                  {nonFoodReason ||
                    "The item scanned does not appear to be an edible food or kitchen ingredient."}
                </p>
                <p className="text-[10px] text-muted/70 italic pt-1">
                  CincAI is designed specifically to catalog pantry groceries, produce, spices, and cooking ingredients.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowNonFoodModal(false);
                  setNonFoodReason("");
                }}
                className="w-full py-3 rounded-xl bg-[#004730] text-white text-xs font-black active:scale-95 transition-all shadow-md cursor-pointer mt-1"
                type="button"
              >
                Scan Food Ingredient
              </button>
            </div>
          </div>
        )}

        {/* Theme Settings Modal */}
        {isThemeModalOpen && (
          <ThemeSettingsModal
            currentTheme={theme}
            onSelectTheme={(next) => {
              handleSelectTheme(next);
              const label = THEME_OPTIONS.find((t) => t.id === next)?.name || next;
              showToast(`Theme switched to ${label}`);
            }}
            onReplayOnboarding={() => setIsOnboardingOpen(true)}
            onClose={() => setIsThemeModalOpen(false)}
          />
        )}

        {/* First-Time User Interactive Mascot Onboarding Mission */}
        {isOnboardingOpen && (
          <OnboardingSpotlight
            containerRef={appShellRef}
            themeId={theme}
            liveState={{
              activeTab: activeTab === "settings" ? "pantry" : activeTab,
              showPopOutCard,
              pantryCount: cards.length,
              pantryTotalQty: cards.reduce((sum, c) => sum + Number(c.quantity || 0), 0),
              mealFlowStep,
              cookMode: currentCookMode,
              hasOpenRecipe: Boolean(selectedRecipeForDetail),
              isRecipeInCookMode,
              groceryCount: groceryItems.length,
              groceryTotalQty: groceryItems.reduce((sum, g) => sum + Number(g.quantity || 0), 0),
              groceryCheckedCount: groceryItems.filter((g) => g.checked).length,
            }}
            onPrepareTourStart={handlePrepareTourStart}
            onNavigateStep={handleOnboardingNavigate}
            onOpenFirstRecipe={handleOpenFirstRecipeForTour}
            onTriggerDemoBanana={handleTriggerDemoBananaScan}
            onStockDemoDish={handleStockDemoDish}
            onAddDemoGroceryItem={handleAddDemoGroceryItem}
            onSelectTheme={(next) => {
              handleSelectTheme(next);
              const label = THEME_OPTIONS.find((t) => t.id === next)?.name || next;
              showToast(`Theme switched to ${label}`);
            }}
            onComplete={handleOnboardingComplete}
          />
        )}

        {/* Manual Entry Dual-Mode Modal (Quick Pick Grid & Type Custom) */}
        {isManualModalOpen && (
          <ManualPantryModal
            onClose={() => setIsManualModalOpen(false)}
            onAddItems={handleManualAddItems}
            quantifierList={QUANTIFIER_LIST}
          />
        )}

        {/* Barcode Scanner & Open Food Facts Lookup Modal */}
        {isBarcodeModalOpen && (
          <BarcodeScannerModal
            onClose={() => setIsBarcodeModalOpen(false)}
            onProductFound={handleBarcodeProductFound}
            onFallbackToPhotoScan={() => {
              setIsBarcodeModalOpen(false);
              setActiveTab("scanner");
              showToast("Switched to AI Photo Scanner — snap a picture of the product!");
            }}
          />
        )}

        {/* Background Batch Scan One-by-One Verify Modal */}
        {isBatchReviewOpen && batchItems.length > 0 && (
          <BatchReviewModal
            items={batchItems}
            onUpdateItem={(id, patch) =>
              setBatchItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
            }
            onRecheckGemini={handleRecheckBatchWithGemini}
            onFinishBatch={handleCommitBatchApproved}
            onClose={() => setIsBatchReviewOpen(false)}
            quantifierList={QUANTIFIER_LIST}
          />
        )}

        {/* One-Click PWA Fullscreen Install Banner */}
        <PwaInstallBanner />

        {/* Toast Notification Pill (Centered container; slides up from bottom with live tick draw & optional Undo) */}
        {toastState && (
          <div className="absolute bottom-[84px] inset-x-0 flex justify-center px-4 pointer-events-none z-50">
            <div
              key={toastState.id}
              className={`pointer-events-auto px-4 py-2.5 rounded-full bg-slate-900/95 text-white text-xs font-bold shadow-2xl flex items-center gap-2.5 border border-white/15 backdrop-blur-md max-w-full ${
                toastState.exiting ? "animate-toast-out" : "animate-toast-in"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-tick-draw"
                  />
                </svg>
              </span>
              <span className="leading-snug">{toastState.msg}</span>
              {toastState.action && (
                <button
                  onClick={() => {
                    const cb = toastState.action?.onClick;
                    dismissToast();
                    cb?.();
                  }}
                  className="ml-1 px-2.5 py-1 rounded-full bg-amber-400 text-[#142419] text-[10.5px] font-black uppercase tracking-wide hover:bg-amber-300 active:scale-95 transition-all cursor-pointer shrink-0"
                  type="button"
                >
                  {toastState.action.label}
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
