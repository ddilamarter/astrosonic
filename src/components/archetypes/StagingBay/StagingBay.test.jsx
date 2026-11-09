import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import StagingBay from './StagingBay.jsx';
import { analyzeColumn, prepare } from './sanitizerDsp.js';

const q = (c, s) => c.querySelectorAll(`[data-slot="${s}"]`);

describe('StagingBay L4-VLT-SAN', () => {
  it('factory tab is read-only', () => {
    const { container } = render(<StagingBay />);
    expect(q(container, 'btn-assign-track').length).toBe(0);
    expect(q(container, 'vault-row')[0].querySelectorAll('button').length).toBe(0);
    fireEvent.click(q(container, 'vault-row')[0]);
    expect(q(container, 'btn-audition').length).toBe(1);
    expect(q(container, 'btn-edit-prep')[0].disabled).toBe(true);
    expect(q(container, 'btn-rename')[0].disabled).toBe(true);
    expect(q(container, 'btn-delete')[0].disabled).toBe(true);
  });

  it('custom edit opens drawer, draft persists across datasets, save clears it', () => {
    const { container } = render(<StagingBay />);
    fireEvent.click(q(container, 'vault-tab-custom')[0]);
    fireEvent.click(q(container, 'vault-row')[0]);
    fireEvent.click(q(container, 'btn-edit-prep')[0]);
    const drawer = q(container, 'sanitizer-drawer')[0];
    expect(drawer.getAttribute('data-open')).toBe('true');

    fireEvent.click(container.querySelector('[data-slot="prep-octave"][data-value="SUB"]'));
    expect(q(container, 'draft-indicator').length).toBe(1);

    expect(q(container, 'rail-item').length).toBe(0);
    expect(container.querySelector('[data-slot="prep-octave"][data-value="SUB"]').getAttribute('aria-pressed')).toBe('true');
    expect(q(container, 'pitch-readout')[0].textContent).toContain('Floor: 20 Hz');

    fireEvent.click(q(container, 'btn-save-vault')[0]);
    expect(q(container, 'draft-indicator').length).toBe(0);
    expect(drawer.getAttribute('data-open')).toBe('false');
  });

  it('sanitizer layout: scope curtains, 5 knobs, compact fader', () => {
    const { container } = render(<StagingBay />);
    fireEvent.click(q(container, 'vault-tab-custom')[0]);
    fireEvent.click(q(container, 'vault-row')[0]);
    fireEvent.click(q(container, 'btn-edit-prep')[0]);
    expect(q(container, 'scope-floor').length).toBe(1);
    expect(q(container, 'scope-ceiling').length).toBe(1);
    expect(q(container, 'prep-knob-strip')[0].querySelectorAll('[role="slider"]').length).toBe(5);
    expect(q(container, 'sanitizer-volume-fader-cap').length).toBe(1);
    expect(q(container, 'asset-display-name').length).toBe(1);
  });

  it('flags dead channels', () => {
    const { container } = render(<StagingBay />);
    fireEvent.click(q(container, 'vault-tab-custom')[0]);
    fireEvent.click(q(container, 'vault-row')[0]);
    fireEvent.click(q(container, 'btn-edit-prep')[0]);
    fireEvent.change(q(container, 'sanitizer-column')[0], { target: { value: 'proton_temperature' } });
    expect(q(container, 'channel-badge')[0].getAttribute('data-state')).toBe('silent');
  });

  it('dsp: flatline detection and flatline prepares to zeros', () => {
    expect(analyzeColumn([5, 5, 5]).silent).toBe(true);
    expect(prepare([5, 5, 5], {}).every((x) => x === 0)).toBe(true);
  });
});
