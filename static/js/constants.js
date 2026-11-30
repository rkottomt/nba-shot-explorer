// Thresholds shared across the frontend, defined once.

// Below this many attempts, a number is too noisy to judge. Used by the zone
// table (fades the ± cell) and, later, by the hexbin (gray hexes).
export const MIN_SAMPLE = 25;

// Differences smaller than this (in points per shot) are shown as neutral.
// 0.02 PPS is 1 point per 50 shots: less than a single make for most zone
// sample sizes, so coloring it would present noise as a real edge.
export const DEAD_ZONE = 0.02;
