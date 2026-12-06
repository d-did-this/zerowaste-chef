"use client";

import React, { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "cincai_pwa_banner_dismissed_v1";

export default function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Already running fullscreen standalone -> never show banner
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    if (localStorage.getItem(DISMISS_KEY) === "true") return;

    const ua = window.navigator.userAgent || "";
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    if (ios) {
      setIsIosSafari(true);
      setDismissed(false);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    try {
      localStorage.setItem(DISMISS_KEY, "true");
    } catch {
      // ignore storage error
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
          setDismissed(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    if (isIosSafari) {
      setShowIosGuide((prev) => !prev);
    }
  };

  if (dismissed || (!deferredPrompt && !isIosSafari)) return null;

  return (
    <div
      data-testid="pwa-install-banner"
      className="absolute bottom-[82px] inset-x-3 z-40 animate-pop-up pointer-events-auto"
    >
      <div className="rounded-2xl bg-[#004730] text-white p-2.5 shadow-2xl border border-emerald-400/25 flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="CincAI App Icon"
            className="w-10 h-10 rounded-xl border border-white/20 shrink-0 shadow-sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold leading-tight truncate">
              Install CincAI Fullscreen App
            </p>
            <p className="text-[10px] text-emerald-100/85 font-medium truncate mt-0.5">
              {isIosSafari
                ? "Add to Home Screen for fullscreen mode"
                : "One-tap install · Launches 100% fullscreen"}
            </p>
          </div>
          <button
            onClick={handleInstallClick}
            disabled={installing}
            className="px-3 py-1.5 rounded-xl bg-white text-[#004730] text-[11px] font-black shrink-0 active:scale-95 transition-all shadow-sm cursor-pointer disabled:opacity-70"
            type="button"
          >
            {installing ? "..." : isIosSafari ? "How?" : "Install"}
          </button>
          <button
            onClick={handleDismiss}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 shrink-0 cursor-pointer"
            aria-label="Dismiss install banner"
            type="button"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>

        {showIosGuide && (
          <div className="rounded-xl bg-black/25 px-3 py-2 text-[10.5px] text-emerald-50 space-y-1 border border-white/10">
            <div className="font-bold">To install fullscreen on iPhone / iPad:</div>
            <div>1. Tap the <strong>Share</strong> icon (square with arrow) in Safari.</div>
            <div>2. Scroll down and tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</div>
          </div>
        )}
      </div>
    </div>
  );
}
