// Added on top of the carrier's price.
export const MARGIN_PERCENT = 20;

export function withMargin(carrierCharge: number) {
  return Math.round(carrierCharge * (100 + MARGIN_PERCENT));
}
