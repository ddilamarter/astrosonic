// Sound Shaper hardware plate (VolcaShaperSplit ENABLE / STEP button language).
// Shared by the C2 Visualizer header and the C0 Header so both use identical machined tokens.
// Base carries layout, border and type only; ON / OFF / RECESSED each own their surface and shadow.
export const SHAPER_PLATE_BASE = 'btn-hw whitespace-nowrap shrink-0 inline-flex items-center justify-center';
export const SHAPER_SIZE_LG = 'btn-hw-lg';
export const SHAPER_SIZE_SM = 'btn-hw-sm';
// Raised plate (Sound Shaper OFF): milled gradient with top specular highlight.
export const SHAPER_PLATE_OFF = '';
// Lit plate (Sound Shaper ON): cyan-accented recessed glow.
export const SHAPER_PLATE_ON = 'is-active';
// Dark recessed plate (toggle OFF): sunk into the chassis, no lit edge.
export const SHAPER_PLATE_RECESSED = '';
