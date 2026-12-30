import React from "react";
import OfficialV3Client from "@/components/OfficialV3Client";

export const metadata = {
  title: "CincAI | Smart AI Pantry & Malaysian Recipe Matchmaker",
  description:
    "CincAI flagship release featuring pure soft neumorphic design, smart AI pantry scanner, rule-based Malaysian recipe matchmaking, and closed-loop smart grocery restocking.",
};

export default function Home() {
  return <OfficialV3Client tier3PrimaryProvider="groq" navVariant="merged" />;
}
