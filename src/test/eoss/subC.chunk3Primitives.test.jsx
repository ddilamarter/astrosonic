/**
 * Chunk 3 primitive wiring: L2Fader opens a pointer gesture on pointer-down (released on window pointerup),
 * settles wheel / keyboard steps after the quiet window, and stays inert when gestureKey is omitted.
 */
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { L2Fader } from '../../components/Primitives/L2Fader.jsx';
import { SliderRow } from '../../components/Common/SliderRow.jsx';
import { isParamGestureActive, endParamGesture } from '../../utils/paramGesture.js';

const noop = () => {};

describe('Chunk 3 primitives: L2Fader gesture wiring', () => {
  afterEach(() => {
    endParamGesture('pitch');
    endParamGesture('overdrive');
    vi.useRealTimers();
  });

  it('L2Fader without gestureKey opens no gesture (optional prop is backward compatible)', () => {
    const { container } = render(<L2Fader value={50} onChange={noop} label="DRY/WET" dataSlot="l2-plain" />);
    fireEvent.pointerDown(container.querySelector('[role="slider"]'));
    expect(isParamGestureActive('pitch')).toBe(false);
    fireEvent.pointerUp(window);
  });

  it('L2Fader pointer-down opens the gesture and window pointerup releases it', () => {
    const { container } = render(<L2Fader value={50} onChange={noop} label="DRY/WET" gestureKey="pitch" />);
    fireEvent.pointerDown(container.querySelector('[role="slider"]'));
    expect(isParamGestureActive('pitch')).toBe(true);
    fireEvent.pointerUp(window);
    expect(isParamGestureActive('pitch')).toBe(false);
  });

  it('L2Fader wheel step opens the gesture and settles after the quiet window', () => {
    vi.useFakeTimers();
    const { container } = render(<L2Fader value={50} onChange={noop} label="DRY/WET" gestureKey="overdrive" dataSlot="l2-wheel" />);
    fireEvent.wheel(container.querySelector('[data-slot="l2-wheel-track"]'), { deltaY: -100 });
    expect(isParamGestureActive('overdrive')).toBe(true);
    vi.advanceTimersByTime(250);
    expect(isParamGestureActive('overdrive')).toBe(false);
  });

  it('L2Fader keyboard step settles the gesture after the quiet window', () => {
    vi.useFakeTimers();
    const { container } = render(<L2Fader value={50} onChange={noop} label="DRY/WET" gestureKey="pitch" />);
    fireEvent.keyDown(container.querySelector('[role="slider"]'), { key: 'ArrowRight' });
    expect(isParamGestureActive('pitch')).toBe(true);
    vi.advanceTimersByTime(250);
    expect(isParamGestureActive('pitch')).toBe(false);
  });

  it('SliderRow with a pitch gestureKey (Sound Shaper / drawer slider) opens and releases the gesture', () => {
    const { container } = render(<SliderRow label="TALK DEPTH" value={65} min={0} max={100} step={1} onChange={noop} gestureKey="pitch" />);
    const input = container.querySelector('input[type="range"]');
    fireEvent.pointerDown(input);
    expect(isParamGestureActive('pitch')).toBe(true);
    fireEvent.pointerUp(window);
    expect(isParamGestureActive('pitch')).toBe(false);
  });
});
