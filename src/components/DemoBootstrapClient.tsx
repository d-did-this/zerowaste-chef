"use client";

import React, { useEffect, useState } from "react";
import OfficialV3Client from "@/components/OfficialV3Client";

const DEMO_PANTRY_ITEMS = [
  {
    id: "demo-p1",
    name: "Chicken",
    nameMalay: "Ayam Segar",
    emoji: "🍗",
    category: "Proteins",
    quantity: 500,
    unit: "g",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Fresh lean poultry for stir-fry or curry",
    imageUrl: "/benchmark/v3/chicken.jpg",
  },
  {
    id: "demo-p2",
    name: "Broccoli",
    nameMalay: "Brokoli",
    emoji: "🥦",
    category: "Produce",
    quantity: 2,
    unit: "pcs",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Crisp green florets",
    imageUrl: "/benchmark/v3/broccoli.jpg",
  },
  {
    id: "demo-p3",
    name: "Salmon",
    nameMalay: "Ikan Salmon",
    emoji: "🐟",
    category: "Proteins",
    quantity: 300,
    unit: "g",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Fresh fillet for pan-searing or air frying",
    imageUrl: "/benchmark/v3/salmon.jpg",
  },
  {
    id: "demo-p4",
    name: "Mushroom",
    nameMalay: "Cendawan",
    emoji: "🍄",
    category: "Produce",
    quantity: 200,
    unit: "g",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Umami-rich mushrooms",
    imageUrl: "/benchmark/v3/mushroom.jpg",
  },
  {
    id: "demo-p5",
    name: "Sweet Peppers",
    nameMalay: "Lada Benggala",
    emoji: "🫑",
    category: "Produce",
    quantity: 3,
    unit: "biji",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Sweet crunchy bell peppers",
    imageUrl: "/benchmark/v3/sweet_peppers.jpg",
  },
  {
    id: "demo-p6",
    name: "Potato",
    nameMalay: "Kentang",
    emoji: "🥔",
    category: "Produce",
    quantity: 4,
    unit: "biji",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Great for Malaysian curry or soup",
    imageUrl: "/benchmark/v3/potato.jpg",
  },
  {
    id: "demo-p7",
    name: "Garlic",
    nameMalay: "Bawang Putih",
    emoji: "🧄",
    category: "Produce",
    quantity: 6,
    unit: "ulas",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Essential aromatic base",
    imageUrl: "/benchmark/v3/cabbage.jpg",
  },
  {
    id: "demo-p8",
    name: "Sweet Corn",
    nameMalay: "Jagung Manis",
    emoji: "🌽",
    category: "Produce",
    quantity: 2,
    unit: "batang",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Fresh Cameron Highlands sweet corn",
    imageUrl: "/benchmark/v3/sweet_corn.jpg",
  },
  {
    id: "demo-p9",
    name: "Cucumber",
    nameMalay: "Timun",
    emoji: "🥒",
    category: "Produce",
    quantity: 2,
    unit: "batang",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Crisp side for Nasi Lemak or sambal",
    imageUrl: "/benchmark/v3/cucumber.jpg",
  },
  {
    id: "demo-p10",
    name: "Lemons",
    nameMalay: "Lemon",
    emoji: "🍋",
    category: "Produce",
    quantity: 3,
    unit: "biji",
    dateAdded: "2026-12-29T00:00:00Z",
    culinaryNote: "Zesty citrus finish",
    imageUrl: "/benchmark/v3/lemons.jpg",
  },
];

export default function DemoBootstrapClient() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("zerowaste_chef_onboarding_done_v1", "1");
      localStorage.setItem("cincai_pwa_banner_dismissed", "true");
      localStorage.setItem("zerowaste_chef_pantry_items_v1", JSON.stringify(DEMO_PANTRY_ITEMS));
      localStorage.setItem("zerowaste_chef_pantry_last_updated", String(Date.now()));
    } catch {
      // ignore storage errors
    }
    setReady(true);
  }, []);

  if (!ready) return null;

  return <OfficialV3Client demoMode />;
}
