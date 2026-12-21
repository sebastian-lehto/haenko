/**
 * Internal estimates for the Workers AI free daily allowance.
 * Update reservationNeuronsPerCall after comparing D1 call counts with the
 * Cloudflare Workers AI dashboard for the same UTC day.
 */
export const AI_QUOTA_POLICY = {
  dailyLimitNeurons: 10_000,
  reservationNeuronsPerCall: 75,
} as const;
