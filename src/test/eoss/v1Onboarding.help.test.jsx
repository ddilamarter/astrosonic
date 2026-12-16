/**
 * v1.0 Onboarding Pass 2: Help / Field Manual modal and 5-step spotlight walkthrough interaction contract.
 */
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore.js';
import { HelpManualModal } from '../../components/Modal/HelpManualModal.jsx';
import { GuidedWalkthrough, WALKTHROUGH_STEPS } from '../../components/Modal/GuidedWalkthrough.jsx';

const memoryStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
};
globalThis.localStorage = memoryStorage();

describe('v1 Onboarding Pt2: Help & Field Manual modal', () => {
  beforeEach(() => {
    useAppStore.setState({ activeModal: null, walkthroughStep: 0 });
  });

  it('renders the Launch Interactive Walkthrough CTA above a single Cockpit Map view', () => {
    const { container } = render(<HelpManualModal onClose={() => {}} />);
    expect(screen.getByText('Launch Interactive Walkthrough')).toBeTruthy();
    expect(screen.getByText('Cockpit Map (C0–C3)')).toBeTruthy();
    expect(container.querySelector('[data-slot="help-cockpit-map"]')).toBeTruthy();
  });

  it('removes the legacy tabs and the tab switcher', () => {
    const { container } = render(<HelpManualModal onClose={() => {}} />);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Quickstart & Recipes' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Controls & Backups' })).toBeNull();
    expect(container.querySelector('[data-slot="help-tab-quickstart"]')).toBeNull();
    expect(container.querySelector('[data-slot="help-tab-controls"]')).toBeNull();
    expect(container.querySelector('[data-slot="eoss-control-manifest"]')).toBeNull();
  });

  it('expands Zone C0–C3 with the structured bold sub-bullets', () => {
    render(<HelpManualModal onClose={() => {}} />);
    for (const zone of ['Zone C0: Conductor Bar', 'Zone C1: Observatory & Track Manager', 'Zone C2: Channel Inspector & Rule The Cosmos', 'Zone C3: Master Bus & Export']) {
      expect(screen.getByText(zone)).toBeTruthy();
    }
    for (const bullet of ['Beats (BPM & TAP):', 'Bars (1/2–16 Bars):', 'Key:', 'Global Scope:', 'Observatory (24 Sets):', 'User Vault & Data Set Conditioning:', 'Track Manager (Up to 4 Tracks):', 'Track Strips (VOL, PAN, TILT & M/S):', 'Phrase Visualizer (TRACK | MASTER):', 'Rack Mode ([ FX ACTIVE ] / [ RAW ]):', 'Amalgamation Lab (CV Matrix):', '7 Modular Processors (Pitch, Filter, Overdrive, Rhythm, Delay, Reverb, Stereo Field + Sound Shapers):', 'Bus Meter (OUT L/R + GR):', 'Master COMP & 4-Band EQ:', 'Spatial (Width & Mono-Maker) & Limiter:', 'Export & Render (.wav, .mid, Auto-bundle Manifest):']) {
      expect(screen.getByText(bullet)).toBeTruthy();
    }
  });

  it('Launch Walkthrough closes Help and starts step 1', () => {
    useAppStore.setState({ activeModal: 'HELP' });
    render(<HelpManualModal onClose={() => {}} />);
    fireEvent.click(screen.getByText('Launch Interactive Walkthrough'));
    const s = useAppStore.getState();
    expect(s.activeModal).toBeNull();
    expect(s.walkthroughStep).toBe(1);
  });
});

describe('v1 Onboarding Pt2: 5-step spotlight walkthrough', () => {
  it('Step 1 spotlights Zone C0: Conductor Bar with all five C0 items', () => {
    const step1 = WALKTHROUGH_STEPS[0];
    expect(step1.title).toBe('Zone C0: Conductor Bar');
    expect(step1.slot).toBe('c0-conductor-bar');
    for (const term of ['Beats', 'BPM', 'TAP', 'Bars', 'Key', 'Presets', 'Session Save']) {
      expect(step1.tip).toContain(term);
    }
  });

  beforeEach(() => {
    useAppStore.setState({ walkthroughStep: 1 });
  });

  it('defines exactly 5 steps', () => {
    expect(WALKTHROUGH_STEPS.length).toBe(5);
  });

  it('shows the step counter and advances with Next / Back', () => {
    render(<GuidedWalkthrough />);
    expect(screen.getByText('1 / 5')).toBeTruthy();
    fireEvent.click(screen.getByText('Next'));
    expect(useAppStore.getState().walkthroughStep).toBe(2);
    fireEvent.click(screen.getByText('Back'));
    expect(useAppStore.getState().walkthroughStep).toBe(1);
  });

  it('clamps at the last step and disables Next there', () => {
    useAppStore.setState({ walkthroughStep: 5 });
    render(<GuidedWalkthrough />);
    expect(screen.getByText('5 / 5')).toBeTruthy();
    expect(screen.getByText('Next').disabled).toBe(true);
  });

  it('Close ends the walkthrough (walkthroughStep returns to 0)', () => {
    render(<GuidedWalkthrough />);
    fireEvent.click(screen.getByText('Close'));
    expect(useAppStore.getState().walkthroughStep).toBe(0);
  });
});
