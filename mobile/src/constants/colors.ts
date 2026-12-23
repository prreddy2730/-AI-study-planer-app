/**
 * Design token palette — dark premium theme inspired by the web app.
 * All color usage should reference these tokens, never hardcoded hex strings.
 */
export const COLORS = {
  // ── Background hierarchy (macOS Sonoma Ocean Cyan Frosted Glass) ────────
  BG_DEEP: '#ECF7FB',        // Canvas
  BG_SURFACE: 'rgba(255, 255, 255, 0.74)',     // Frosted Card / Surface Level 1
  BG_ELEVATED: 'rgba(235, 249, 255, 0.90)',    // Elevated Surface Level 2
  BG_OVERLAY: 'rgba(232, 247, 254, 0.94)',     // Modal / Sheet Overlay Level 3
  BG_BORDER: 'rgba(148, 163, 184, 0.28)',      // Subtle hairline divider
  BG_BORDER_STRONG: 'rgba(2, 132, 199, 0.34)', // Strong divider

  // ── Single Primary Brand Accent (Ocean Cyan & Aqua) ───────────────────────
  PRIMARY: '#0284C7',        // Ocean Cyan
  PRIMARY_LIGHT: '#0EA5E9',
  PRIMARY_DARK: '#0369A1',
  PRIMARY_GLOW: 'rgba(2, 132, 199, 0.14)',

  // ── Secondary accent ──────────────────────────────────────────────────────
  SECONDARY: '#06B6D4',      // Aqua Cyan
  SECONDARY_LIGHT: '#67E8F9',
  SECONDARY_DARK: '#0891B2',

  // ── Semantic colors (Restrained status pills) ─────────────────────────────
  SUCCESS: '#059669',
  WARNING: '#D97706',
  DANGER: '#DC2626',
  INFO: '#0284C7',

  // ── Text hierarchy ────────────────────────────────────────────────────────
  TEXT_PRIMARY: '#111827',
  TEXT_SECONDARY: '#475569',
  TEXT_MUTED: '#64748B',
  TEXT_INVERSE: '#FFFFFF',

  // ── Difficulty levels (subjects) ──────────────────────────────────────────
  DIFFICULTY_1: '#10B981', // Easy
  DIFFICULTY_2: '#34D399',
  DIFFICULTY_3: '#F59E0B', // Medium
  DIFFICULTY_4: '#F97316',
  DIFFICULTY_5: '#EF4444', // Hard

  // ── Tab bar ───────────────────────────────────────────────────────────────
  TAB_ACTIVE: '#0284C7',
  TAB_INACTIVE: '#64748B',
  TAB_BG: 'rgba(255, 255, 255, 0.78)',

  // ── Transparent overlays ─────────────────────────────────────────────────
  OVERLAY_LIGHT: 'rgba(255, 255, 255, 0.45)',
  OVERLAY_DARK: 'rgba(15, 23, 42, 0.45)',
} as const;

export type ColorKey = keyof typeof COLORS;
