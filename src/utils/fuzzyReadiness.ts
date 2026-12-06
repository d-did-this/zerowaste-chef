/**
 * BITI 3123 — Mamdani Fuzzy Inference Engine for Recipe Cookability & Readiness
 *
 * Pipeline:
 * 1. Fuzzification:
 *    - Ingredient Match % (0..100): Low / Medium / High
 *    - Cooking Time (mins):         Quick / Moderate / Long
 *    - Appliance Readiness:         Ready (1.0) / Missing (0.0)
 * 2. Rule Evaluation (18 Mamdani IF-THEN rules using MIN implication & MAX aggregation)
 * 3. Defuzzification (Centroid / Center of Gravity over 0..100 output universe)
 * 4. Linguistic Output Badge:
 *    - >= 78: "Cook Now"
 *    - 60..77: "Quick Prep"
 *    - 40..59: "Needs Prep"
 *    - < 40:   "Plan Ahead"
 */

export type FuzzyReadinessTier = "cook-now" | "quick-prep" | "needs-prep" | "plan-ahead";

export interface FuzzyReadinessResult {
  score: number; // 0..100 defuzzified centroid score
  label: "Cook Now" | "Quick Prep" | "Needs Prep" | "Plan Ahead";
  tier: FuzzyReadinessTier;
  badgeColors: { bg: string; text: string };
  memberships: {
    match: { low: number; medium: number; high: number };
    time: { quick: number; moderate: number; long: number };
    appliance: { ready: number; missing: number };
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Trapezoidal membership function [a, b, c, d] */
function trapmf(x: number, a: number, b: number, c: number, d: number): number {
  if (x <= a || x >= d) {
    if (x === a && a === b) return 1;
    if (x === d && c === d) return 1;
    return 0;
  }
  if (x >= b && x <= c) return 1;
  if (x > a && x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

/** Triangular membership function [a, b, c] */
function trimf(x: number, a: number, b: number, c: number): number {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  if (x > a && x < b) return (x - a) / (b - a);
  return (c - x) / (c - b);
}

export function parsePrepMinutes(prepTime: string): number {
  const match = prepTime.match(/(\d+)/);
  if (!match) return 30;
  const parsed = parseInt(match[1], 10);
  if (Number.isNaN(parsed)) return 30;
  if (/hour|hr/i.test(prepTime)) return clamp(parsed * 60, 5, 180);
  return clamp(parsed, 5, 180);
}

// Output fuzzy set centers for fast, exact discrete centroid defuzzification
type OutputSet = "planAhead" | "needsPrep" | "quickPrep" | "cookNow";

function outputMembership(y: number, setName: OutputSet): number {
  switch (setName) {
    case "planAhead":
      return trapmf(y, 0, 0, 22, 42);
    case "needsPrep":
      return trimf(y, 28, 50, 68);
    case "quickPrep":
      return trimf(y, 55, 72, 86);
    case "cookNow":
      return trapmf(y, 76, 88, 100, 100);
  }
}

export function evaluateFuzzyReadiness(
  matchPercentage: number,
  prepTimeOrMinutes: string | number,
  appliancesReady: boolean
): FuzzyReadinessResult {
  const m = clamp(Number.isFinite(matchPercentage) ? matchPercentage : 0, 0, 100);
  const t =
    typeof prepTimeOrMinutes === "number"
      ? clamp(prepTimeOrMinutes, 5, 180)
      : parsePrepMinutes(prepTimeOrMinutes);

  // 1. Fuzzification
  const match = {
    low: trapmf(m, 0, 0, 35, 58),
    medium: trimf(m, 42, 68, 86),
    high: trapmf(m, 76, 90, 100, 100),
  };

  const time = {
    quick: trapmf(t, 0, 0, 18, 30),
    moderate: trimf(t, 22, 40, 62),
    long: trapmf(t, 50, 75, 180, 180),
  };

  const appliance = {
    ready: appliancesReady ? 1 : 0,
    missing: appliancesReady ? 0 : 1,
  };

  // 2. Mamdani IF-THEN Rule Base (18 rules: 3 match x 3 time x 2 appliance)
  const fired: Record<OutputSet, number> = {
    planAhead: 0,
    needsPrep: 0,
    quickPrep: 0,
    cookNow: 0,
  };

  const addRule = (strength: number, out: OutputSet) => {
    if (strength > fired[out]) fired[out] = strength;
  };

  // --- Appliance READY rules ---
  addRule(Math.min(match.high, time.quick, appliance.ready), "cookNow");
  addRule(Math.min(match.high, time.moderate, appliance.ready), "cookNow");
  addRule(Math.min(match.high, time.long, appliance.ready), "quickPrep");

  addRule(Math.min(match.medium, time.quick, appliance.ready), "cookNow");
  addRule(Math.min(match.medium, time.moderate, appliance.ready), "quickPrep");
  addRule(Math.min(match.medium, time.long, appliance.ready), "needsPrep");

  addRule(Math.min(match.low, time.quick, appliance.ready), "needsPrep");
  addRule(Math.min(match.low, time.moderate, appliance.ready), "planAhead");
  addRule(Math.min(match.low, time.long, appliance.ready), "planAhead");

  // --- Appliance MISSING rules (penalizes readiness gracefully) ---
  addRule(Math.min(match.high, time.quick, appliance.missing), "needsPrep");
  addRule(Math.min(match.high, time.moderate, appliance.missing), "needsPrep");
  addRule(Math.min(match.high, time.long, appliance.missing), "planAhead");

  addRule(Math.min(match.medium, time.quick, appliance.missing), "needsPrep");
  addRule(Math.min(match.medium, time.moderate, appliance.missing), "planAhead");
  addRule(Math.min(match.medium, time.long, appliance.missing), "planAhead");

  addRule(Math.min(match.low, time.quick, appliance.missing), "planAhead");
  addRule(Math.min(match.low, time.moderate, appliance.missing), "planAhead");
  addRule(Math.min(match.low, time.long, appliance.missing), "planAhead");

  // 3. Centroid (Center of Gravity) Defuzzification across y = 0..100 (step 2)
  let numerator = 0;
  let denominator = 0;
  for (let y = 0; y <= 100; y += 2) {
    const agg = Math.max(
      Math.min(fired.planAhead, outputMembership(y, "planAhead")),
      Math.min(fired.needsPrep, outputMembership(y, "needsPrep")),
      Math.min(fired.quickPrep, outputMembership(y, "quickPrep")),
      Math.min(fired.cookNow, outputMembership(y, "cookNow"))
    );
    numerator += y * agg;
    denominator += agg;
  }

  const rawScore = denominator > 0 ? numerator / denominator : 0;
  const score = Math.round(clamp(rawScore, 0, 100));

  // 4. Linguistic Readiness Badge
  if (score >= 78) {
    return {
      score,
      label: "Cook Now",
      tier: "cook-now",
      badgeColors: { bg: "#DCFCE7", text: "#166534" },
      memberships: { match, time, appliance },
    };
  }
  if (score >= 60) {
    return {
      score,
      label: "Quick Prep",
      tier: "quick-prep",
      badgeColors: { bg: "#CCFBF1", text: "#0F766E" },
      memberships: { match, time, appliance },
    };
  }
  if (score >= 40) {
    return {
      score,
      label: "Needs Prep",
      tier: "needs-prep",
      badgeColors: { bg: "#FEF3C7", text: "#92400E" },
      memberships: { match, time, appliance },
    };
  }
  return {
    score,
    label: "Plan Ahead",
    tier: "plan-ahead",
    badgeColors: { bg: "#F1F5F9", text: "#475569" },
    memberships: { match, time, appliance },
  };
}
