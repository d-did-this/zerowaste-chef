"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type * as tfType from "@tensorflow/tfjs";

interface ClassMeta {
  display: string;
  malay: string;
  emoji: string;
}

const LABEL_META: Record<string, ClassMeta> = {
  avocodo: { display: "Avocado", malay: "Avokado", emoji: "🥑" },
  avocado: { display: "Avocado", malay: "Avokado", emoji: "🥑" },
  "bitter gourd": { display: "Bitter Gourd", malay: "Peria", emoji: "🥒" },
  cauliflower: { display: "Cauliflower", malay: "Bunga Kubis", emoji: "🥦" },
  cucumber: { display: "Cucumber", malay: "Timun", emoji: "🥒" },
  egg: { display: "Egg", malay: "Telur Ayam", emoji: "🥚" },
  eggplant: { display: "Eggplant", malay: "Terung", emoji: "🍆" },
  garlic: { display: "Garlic", malay: "Bawang Putih", emoji: "🧄" },
  ginger: { display: "Ginger", malay: "Halia", emoji: "🫚" },
  lemon: { display: "Lemon", malay: "Lemon", emoji: "🍋" },
  lemongrass: { display: "Lemongrass", malay: "Serai", emoji: "🌿" },
  okra: { display: "Okra", malay: "Bendi", emoji: "🫑" },
  potatoes: { display: "Potatoes", malay: "Kentang", emoji: "🥔" },
  "red chili": { display: "Red Chili", malay: "Cili Merah", emoji: "🌶️" },
  shallot: { display: "Shallot", malay: "Bawang Merah", emoji: "🧅" },
  "star anise": { display: "Star Anise", malay: "Bunga Lawang", emoji: "⭐" },
  other: { display: "Other (Escalate)", malay: "Lain-lain → Gemini Vision", emoji: "🔍" },
};

interface PredictionRow {
  rawLabel: string;
  display: string;
  malay: string;
  emoji: string;
  confidence: number;
}

function getLabelMeta(raw: string): ClassMeta {
  const key = raw.trim().toLowerCase();
  return LABEL_META[key] || { display: raw, malay: raw, emoji: "🥬" };
}

function cropSquareCanvas(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  size = 224
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
      ? source.naturalWidth
      : source.width;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
      ? source.naturalHeight
      : source.height;

  const side = Math.min(sw, sh);
  const sx = Math.max(0, (sw - side) / 2);
  const sy = Math.max(0, (sh - side) / 2);
  ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

export default function SelfTrainedTesterClient() {
  const [modelStatus, setModelStatus] = useState<"loading" | "ready" | "error">("loading");
  const [statusMsg, setStatusMsg] = useState<string>("Loading self-trained TF.js model...");
  const [labels, setLabels] = useState<string[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [isCameraOn, setIsCameraOn] = useState<boolean>(false);
  const [isLiveLoop, setIsLiveLoop] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const tfRef = useRef<typeof tfType | null>(null);
  const modelRef = useRef<tfType.LayersModel | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    async function loadCustomModel() {
      try {
        const tf = await import("@tensorflow/tfjs");
        await tf.ready();
        const [model, meta] = await Promise.all([
          tf.loadLayersModel("/models/cincai-produce/model.json"),
          fetch("/models/cincai-produce/metadata.json").then((r) => {
            if (!r.ok) throw new Error("Failed to load metadata.json");
            return r.json();
          }),
        ]);
        if (!active) return;
        tfRef.current = tf;
        modelRef.current = model;
        setLabels(Array.isArray(meta?.labels) ? meta.labels : []);
        setModelStatus("ready");
        setStatusMsg("100% Local Self-Trained CNN Ready");
      } catch (err) {
        if (!active) return;
        setModelStatus("error");
        setStatusMsg(err instanceof Error ? err.message : "Failed to load model");
      }
    }
    void loadCustomModel();
    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const classifySource = useCallback(
    (source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement) => {
      const tf = tfRef.current;
      const model = modelRef.current;
      if (!tf || !model || labels.length === 0) return;

      const t0 = performance.now();
      const cropped = cropSquareCanvas(source, 224);
      const probs = tf.tidy(() => {
        const tensor = tf.browser.fromPixels(cropped).toFloat();
        const normalized = tensor.div(127.5).sub(1.0).expandDims(0);
        const out = model.predict(normalized) as tfType.Tensor;
        return Array.from(out.dataSync());
      });
      const dt = Math.round(performance.now() - t0);

      const rows: PredictionRow[] = labels
        .map((raw, idx) => {
          const meta = getLabelMeta(raw);
          return {
            rawLabel: raw,
            display: meta.display,
            malay: meta.malay,
            emoji: meta.emoji,
            confidence: Math.round((probs[idx] ?? 0) * 1000) / 10,
          };
        })
        .sort((a, b) => b.confidence - a.confidence);

      setPredictions(rows);
      setInferenceMs(dt);
    },
    [labels]
  );

  // Live continuous prediction loop when camera + Live Mode are enabled
  useEffect(() => {
    if (!isCameraOn || !isLiveLoop || modelStatus !== "ready") return;
    const id = setInterval(() => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        classifySource(videoRef.current);
      }
    }, 350);
    return () => clearInterval(id);
  }, [isCameraOn, isLiveLoop, modelStatus, classifySource]);

  const stopCamera = () => {
    setIsLiveLoop(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOn(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setPreviewUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 640 } },
      });
      streamRef.current = stream;
      setIsCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setCameraError("Camera unavailable — use Upload Photo below to test your model.");
    }
  };

  const handleSnapCamera = () => {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    const snap = cropSquareCanvas(videoRef.current, 448);
    setPreviewUrl(snap.toDataURL("image/jpeg", 0.9));
    classifySource(videoRef.current);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setPreviewUrl(dataUrl);
      const img = new Image();
      img.onload = () => classifySource(img);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const top = predictions[0] ?? null;

  return (
    <div
      data-zw-theme="pandan-hero"
      className="min-h-screen w-full bg-[var(--zw-bg)] text-[var(--zw-fg)] flex items-center justify-center p-3 font-['Plus_Jakarta_Sans',sans-serif]"
    >
      <div className="w-full max-w-[420px] rounded-[36px] neo-raised bg-[var(--zw-bg)] p-4 flex flex-col gap-3.5 shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl neo-sunken flex items-center justify-center text-[#004730] shrink-0">
              <span className="material-symbols-outlined text-xl">neurology</span>
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-foreground leading-tight truncate">
                CincAI Self-Trained CNN
              </h1>
              <p className="text-[10px] font-semibold text-[#006948] truncate">
                16-Class Local Model (15 + Other) • Zero API
              </p>
            </div>
          </div>

          <Link
            href="/official_v3.0"
            className="px-3 py-1.5 rounded-xl neo-raised-sm text-[10.5px] font-extrabold text-[#004730] hover:translate-y-[-1px] transition-all shrink-0"
          >
            Main App →
          </Link>
        </header>

        {/* Model Status Pill */}
        <div className="rounded-2xl neo-sunken px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                modelStatus === "ready"
                  ? "bg-emerald-500"
                  : modelStatus === "error"
                  ? "bg-rose-500"
                  : "bg-amber-400 animate-pulse"
              }`}
            />
            <span className="text-[11px] font-bold text-foreground truncate">{statusMsg}</span>
          </div>
          <span className="text-[9.5px] font-extrabold text-[#006948] shrink-0">
            {labels.length > 0 ? `${labels.length} Classes` : "..."}
          </span>
        </div>

        {/* Viewport: Camera or Uploaded Preview */}
        <div className="w-full aspect-square rounded-3xl neo-sunken overflow-hidden relative flex items-center justify-center bg-slate-900">
          {isCameraOn ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Test input" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center px-6 flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-4xl text-emerald-300">
                center_focus_strong
              </span>
              <p className="text-xs font-bold text-white/90">
                Upload a photo or start camera to test your self-trained CNN
              </p>
              <p className="text-[10px] text-white/60">
                Runs 100% in your browser via TensorFlow.js
              </p>
            </div>
          )}

          {inferenceMs !== null && (
            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 text-emerald-300 text-[10px] font-extrabold">
              {inferenceMs} ms • TF.js
            </span>
          )}
        </div>

        {cameraError && (
          <p className="text-[10.5px] font-bold text-rose-700 px-1">{cameraError}</p>
        )}

        {/* Controls */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadFile}
          className="hidden"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={modelStatus !== "ready"}
            className="py-2.5 px-3 rounded-2xl bg-[#004730] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            type="button"
          >
            <span className="material-symbols-outlined text-base">upload</span>
            <span>Upload Photo</span>
          </button>

          {!isCameraOn ? (
            <button
              onClick={startCamera}
              disabled={modelStatus !== "ready"}
              className="py-2.5 px-3 rounded-2xl neo-button text-[#004730] text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              type="button"
            >
              <span className="material-symbols-outlined text-base">photo_camera</span>
              <span>Start Camera</span>
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="py-2.5 px-3 rounded-2xl neo-button text-rose-600 text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-base">videocam_off</span>
              <span>Stop Camera</span>
            </button>
          )}
        </div>

        {isCameraOn && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleSnapCamera}
              className="py-2 px-3 rounded-xl bg-amber-600 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer active:scale-95"
              type="button"
            >
              <span className="material-symbols-outlined text-sm">shutter_speed</span>
              <span>Snap &amp; Classify</span>
            </button>
            <button
              onClick={() => setIsLiveLoop((p) => !p)}
              className={`py-2 px-3 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                isLiveLoop ? "bg-[#006948] text-white" : "neo-raised-sm text-foreground"
              }`}
              type="button"
            >
              <span className="material-symbols-outlined text-sm">autorenew</span>
              <span>{isLiveLoop ? "Live: ON" : "Live: OFF"}</span>
            </button>
          </div>
        )}

        {/* Top Prediction Highlight Card */}
        {top && (
          <div
            data-testid="selftrained-top-prediction"
            className="rounded-2xl p-3.5 neo-pandan-hero flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl neo-pandan-sunken flex items-center justify-center text-2xl shrink-0">
                {top.emoji}
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">
                  Top Prediction
                </span>
                <h2 className="text-base font-extrabold text-white leading-tight truncate">
                  {top.display}
                </h2>
                <p className="text-[10.5px] text-emerald-100/85 font-semibold truncate">
                  {top.malay}
                </p>
              </div>
            </div>
            <div className="px-3 py-2 rounded-2xl neo-pandan-sunken text-center shrink-0">
              <span className="text-base font-extrabold text-amber-300 leading-none block">
                {top.confidence.toFixed(1)}%
              </span>
              <span className="text-[8px] font-bold uppercase text-emerald-100/80 block mt-0.5">
                Conf.
              </span>
            </div>
          </div>
        )}

        {/* Top 5 Breakdown */}
        {predictions.length > 0 && (
          <div className="rounded-2xl neo-sunken p-3 flex flex-col gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted">
              Top 5 Class Probabilities
            </span>
            {predictions.slice(0, 5).map((row) => (
              <div key={row.rawLabel} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-foreground">
                    {row.emoji} {row.display}{" "}
                    <span className="text-muted font-medium">({row.malay})</span>
                  </span>
                  <span className="text-[#004730] font-extrabold tabular-nums">
                    {row.confidence.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#006948] transition-all duration-300"
                    style={{ width: `${Math.max(1, row.confidence)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
