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
