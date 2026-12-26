export type FraudAssessment = {
  score: number;
  decision: "allow" | "review" | "block";
  reasons: string[];
};

export function assessFraudRisk(input: {
  amountCents: number;
  declaredValue: number;
  origin: string;
  destination: string;
  accountAgeDays: number;
  recentPaymentsCount?: number;
}) {
  let score = 0;
  const reasons: string[] = [];

  if (input.amountCents >= 100_000) {
    score += 25;
    reasons.push("High transaction amount");
  }

  if (input.declaredValue >= 10_000) {
    score += 30;
    reasons.push("High declared value");
  }

  if (input.accountAgeDays < 1) {
    score += 25;
    reasons.push("New account");
  }

  const recentPaymentsCount = input.recentPaymentsCount ?? 0;
  if (recentPaymentsCount >= 5) {
    score += 30;
    reasons.push("High payment velocity");
  } else if (recentPaymentsCount >= 3) {
    score += 15;
    reasons.push("Elevated payment velocity");
  }

  if (input.amountCents > 0 && input.declaredValue > 0) {
    const declaredValueCents = input.declaredValue * 100;
    if (declaredValueCents > input.amountCents * 100) {
      score += 15;
      reasons.push("Declared value significantly exceeds payment amount");
    }
  }

  if (
    input.origin.toLowerCase() === input.destination.toLowerCase()
  ) {
    score += 10;
    reasons.push("Origin and destination match");
  }

  const decision =
    score >= 60 ? "block" : score >= 30 ? "review" : "allow";

  return {
    score,
    decision,
    reasons,
  } satisfies FraudAssessment;
}
