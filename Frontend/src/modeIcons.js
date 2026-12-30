/**
 * Shared UI icon & short label mapping for Bodhi AI modes.
 * Mode names, descriptions, welcome messages, and suggested prompts
 * come from the backend via GET /api/modes (no system prompts on frontend).
 */

export const MODE_ICON_MAP = {
  general: "fa-compass-drafting",
  coding: "fa-code",
  study: "fa-book-open",
  interview: "fa-user-tie",
  writing: "fa-pen-nib",
};

export const MODE_SHORT_LABEL_MAP = {
  general: "General",
  coding: "Coding",
  study: "Study",
  interview: "Interview",
  writing: "Writing",
};

export const MODE_ACCENT_MAP = {
  general: "#6366f1",
  coding: "#3b82f6",
  study: "#10b981",
  interview: "#f59e0b",
  writing: "#ec4899",
};

export function getModeIcon(modeId) {
  return MODE_ICON_MAP[modeId] || MODE_ICON_MAP.general;
}

export function getModeShortLabel(modeId) {
  return MODE_SHORT_LABEL_MAP[modeId] || MODE_SHORT_LABEL_MAP.general;
}

export function getModeAccent(modeId) {
  return MODE_ACCENT_MAP[modeId] || MODE_ACCENT_MAP.general;
}
