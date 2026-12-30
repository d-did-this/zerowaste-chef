import React from "react";
import OfficialV3Client from "@/components/OfficialV3Client";

export const metadata = {
  title: "CincAI Chef — Cook Smarter, Waste Nothing",
  description:
    "Scan your fridge with AI, cook 250+ authentic Malaysian recipes with what you have, and shop only what's missing. Free, no download needed.",
};

export default function Home() {
  return <OfficialV3Client tier3PrimaryProvider="groq" navVariant="merged" />;
}
