import React from "react";
import SelfTrainedTesterClient from "@/components/SelfTrainedTesterClient";

export const metadata = {
  title: "CincAI | Self-Trained 15-Class CNN Tester",
  description:
    "Isolated test sandbox running only CincAI's self-trained 15-class TensorFlow.js Malaysian produce CNN with zero external APIs.",
};

export default function SelfTrainedPage() {
  return <SelfTrainedTesterClient />;
}
