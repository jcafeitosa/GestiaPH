import type { AppThemePalette } from "@gestiaph/contracts/app-appearance";

function clear(color: string, percent: number): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

function mix(color: string, other: string, percent: number): string {
  return `color-mix(in srgb, ${color}, ${other} ${percent}%)`;
}

function paletteTokens({ scheme, colors }: AppThemePalette): Record<string, string> {
  const raised = scheme === "light" ? mix(colors.canvas, "#ffffff", 70) : colors.surface;
  const tabsBar = scheme === "light" ? mix(colors.canvas, colors.surface, 30) : colors.surface;
  return {
    "--gestiaph-bg-canvas": colors.canvas,
    "--gestiaph-bg-canvas-clear": clear(colors.canvas, 0),
    "--gestiaph-bg-frame": colors.frame,
    "--gestiaph-bg-sidebar": colors.sidebar,
    "--gestiaph-bg-native-sidebar": colors.sidebar,
    "--gestiaph-bg-sheet": raised,
    "--gestiaph-bg-sheet-inset": colors.frame,
    "--gestiaph-bg-grouped": raised,
    "--gestiaph-bg-surface": raised,
    "--gestiaph-bg-surface-raised": mix(raised, colors.text, 3),
    "--gestiaph-bg-control": raised,
    "--gestiaph-bg-control-hover": mix(raised, colors.text, 4),
    "--gestiaph-bg-control-active": mix(raised, colors.text, 8),
    "--gestiaph-tabs-bar-bg": tabsBar,
    "--gestiaph-tabs-pill-bg": scheme === "light" ? raised : mix(colors.surface, colors.text, 8),
    "--gestiaph-marketplace-detail-bg": colors.frame,
    "--gestiaph-bg-overlay": clear(colors.canvas, 92),
    "--gestiaph-bg-glass": clear(raised, 76),
    "--gestiaph-scroll-edge-overlay": clear(colors.canvas, 72),

    "--gestiaph-border": clear(colors.border, 35),
    "--gestiaph-border-strong": clear(colors.border, 50),
    "--gestiaph-border-grouped": colors.border,
    "--gestiaph-dialog-ring": clear(colors.border, 70),
    "--gestiaph-image-outline": clear(colors.border, 60),
    "--gestiaph-hover": clear(colors.text, 5),

    "--gestiaph-text-primary": colors.text,
    "--gestiaph-text-secondary": mix(colors.text, colors.textMuted, 25),
    "--gestiaph-text-muted": colors.textMuted,
    "--gestiaph-text-dim": mix(colors.textMuted, colors.canvas, 30),
    "--gestiaph-text-placeholder": colors.textMuted,
    "--gestiaph-text-readable": colors.textMuted,
    "--gestiaph-text-grouped-secondary": colors.textMuted,
    "--gestiaph-settings-text-muted": colors.textMuted,

    "--gestiaph-surface-light": colors.text,
    "--gestiaph-text-on-light": colors.canvas,
    "--gestiaph-text-muted-on-light": clear(colors.canvas, 64),
    "--gestiaph-text-dim-on-light": clear(colors.canvas, 40),
    "--gestiaph-border-on-light": clear(colors.canvas, 16),

    "--gestiaph-accent": colors.accent,
    "--gestiaph-accent-hover": mix(colors.accent, colors.text, 15),
    "--gestiaph-accent-text": colors.accent,
    "--gestiaph-accent-soft": clear(colors.accent, 16),
    "--gestiaph-accent-strong": clear(colors.accent, 34),
    "--gestiaph-text-on-accent": colors.accentForeground,

    "--gestiaph-success": colors.success,
    "--gestiaph-success-text": colors.success,
    "--gestiaph-success-soft": clear(colors.success, 14),
    "--gestiaph-success-wash": clear(colors.success, 6),
    "--gestiaph-warning": colors.warning,
    "--gestiaph-warning-text": colors.warning,
    "--gestiaph-warning-soft": clear(colors.warning, 14),
    "--gestiaph-danger": colors.danger,
    "--gestiaph-danger-hover": mix(colors.danger, colors.text, 15),
    "--gestiaph-danger-text": colors.danger,
    "--gestiaph-danger-soft": clear(colors.danger, 14),
    "--gestiaph-danger-soft-hover": clear(colors.danger, 22),
    "--gestiaph-danger-focus": clear(colors.danger, 36),
    "--gestiaph-danger-border": clear(colors.danger, 45),
  };
}

let applied: string[] = [];

export function applyThemePalette(palette: AppThemePalette | null): void {
  const style = document.documentElement.style;
  for (const name of applied) style.removeProperty(name);
  applied = [];
  if (palette === null) return;
  for (const [name, value] of Object.entries(paletteTokens(palette))) {
    style.setProperty(name, value);
    applied.push(name);
  }
}
