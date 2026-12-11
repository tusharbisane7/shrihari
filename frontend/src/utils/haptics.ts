// src/utils/haptics.ts

type HapticPattern = number | number[];

const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const trigger = (pattern: HapticPattern) => {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore on browsers/devices blocking vibration prior to gesture
  }
};

export const haptics = {
  /** Short crisp tick for general taps (categories, links, minus, clear) */
  tap: () => trigger(18),

  /** Medium pulse for switches / filters */
  select: () => trigger(30),

  /** Long celebratory double-pulse when adding food to the cart */
  foodAdd: () => trigger([110, 45, 160]),
};

/**
 * Call once in App.tsx (or MenuPage) to give all interactive buttons/links
 * an automatic light tap vibration across the entire mobile web app.
 */
export function initGlobalTapHaptics() {
  if (typeof document === 'undefined' || !canVibrate()) return () => {};

  const handlePointerDown = (event: PointerEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const interactive = target.closest(
      'button, a, [role="button"], input[type="submit"], input[type="button"]'
    ) as HTMLElement | null;

    if (!interactive || interactive.hasAttribute('disabled')) return;

    // Skip if element handles its own longer food-add vibration
    if (interactive.dataset.haptic === 'food-add') return;

    haptics.tap();
  };

  document.addEventListener('pointerdown', handlePointerDown, { passive: true });
  return () => document.removeEventListener('pointerdown', handlePointerDown);
}