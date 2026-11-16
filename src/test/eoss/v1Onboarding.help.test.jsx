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

  it('renders the Launch Interactive Walkthrough CTA and three tabs', () => {
    render(<HelpManualModal onClose={() => {}} />);
    expect(screen.getByText('Launch Interactive Walkthrough')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Quickstart & Recipes' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Cockpit Map (C0–C3)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Controls & Backups' })).toBeTruthy();
  });

  it('switches tabs and shows the matching guide content', () => {
    const { container } = render(<HelpManualModal onClose={() => {}} />);
    expect(container.querySelector('[data-slot="help-tab-quickstart"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Cockpit Map (C0–C3)' }));
    expect(container.querySelector('[data-slot="help-tab-cockpit"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Controls & Backups' }));
    expect(container.querySelector('[data-slot="help-tab-controls"]')).toBeTruthy();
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
