// Drag / settle lifecycle for continuous drawer controls (05 FILTER corridor + resonance, 08 PAN corridor).
// Primitives open a gesture on pointer-down (released on window pointerup / pointercancel) or on wheel /
// keyboard (auto-settled after PARAM_GESTURE_SETTLE_MS of inactivity). useSynthEngine forwards live params
// every tick and commits ONE PCM regen when the gesture ends.
export const PARAM_GESTURE_SETTLE_MS = 180;

const activeKeys = new Set();
const pointerHeld = new Set();
const settleTimers = new Map();
const listeners = new Set();

const emit = (key, active) => { listeners.forEach((fn) => fn(key, active)); };

const clearSettle = (key) => {
  const timer = settleTimers.get(key);
  if (timer !== undefined) {
    clearTimeout(timer);
    settleTimers.delete(key);
  }
};

export function isParamGestureActive(key) {
  return activeKeys.has(key);
}

export function beginParamGesture(key) {
  clearSettle(key);
  if (activeKeys.has(key)) return;
  activeKeys.add(key);
  emit(key, true);
}

export function endParamGesture(key) {
  clearSettle(key);
  if (!activeKeys.delete(key)) return;
  emit(key, false);
}

// Discrete wheel / keyboard adjustment: active immediately, released after a quiet window (never while a pointer is held).
export function settleParamGesture(key, ms = PARAM_GESTURE_SETTLE_MS) {
  beginParamGesture(key);
  clearSettle(key);
  settleTimers.set(key, setTimeout(() => {
    settleTimers.delete(key);
    if (!pointerHeld.has(key)) endParamGesture(key);
  }, ms));
}

// Pointer drag: active from pointer-down until the window sees pointerup / pointercancel (window fallback).
export function beginPointerParamGesture(key) {
  beginParamGesture(key);
  pointerHeld.add(key);
  if (typeof window === 'undefined') return;
  const release = () => {
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    pointerHeld.delete(key);
    endParamGesture(key);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
}

export function subscribeParamGesture(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
