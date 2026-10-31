# Track Manager Expansion Behavior Fix

## Summary
Fixed Track Manager so new tracks append downward with internal scrolling, preventing crowding of the DatasetLibrary component. The Track Manager now maintains a fixed scroll container that doesn't expand upward.

---

## Changes Made

### 1. **DatasetLibrary.jsx** (Line 62)
**File:** `src/components/Library/DatasetLibrary.jsx`

**Change:** Added `flex-shrink-0` to the outer card container

```jsx
// BEFORE:
<div className="w-full min-w-0 flex flex-col overflow-hidden bg-space-dark border border-space-border rounded-lg">

// AFTER:
<div className="w-full min-w-0 flex flex-col overflow-hidden bg-space-dark border border-space-border rounded-lg flex-shrink-0">
```

**Purpose:** Locks the DatasetLibrary's vertical size so it cannot be compressed when sibling components (TrackManager) expand or contract.

---

### 2. **TrackManager.jsx** - Header Section (Line 80)
**File:** `src/components/TrackManager.jsx`

**Change:** Added `flex-shrink-0` to the header container

```jsx
// BEFORE:
<div className="px-4 py-3 border-b border-space-border flex items-center justify-between">

// AFTER:
<div className="px-4 py-3 border-b border-space-border flex items-center justify-between flex-shrink-0">
```

**Purpose:** Keeps the header and track count badge fixed at the top.

---

### 3. **TrackManager.jsx** - Track List Container (Line 91)
**File:** `src/components/TrackManager.jsx`

**Change:** Replaced track list container with explicit scroll constraints

```jsx
// BEFORE:
<div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">

// AFTER:
<div className="flex-1 min-h-0 overflow-y-auto max-h-[280px] p-4 flex flex-col gap-2 pr-1">
```

**Key Classes:**
- `flex-1` - Takes available flex space
- `min-h-0` - CRITICAL: Allows overflow in flex-col
- `overflow-y-auto` - Shows scrollbar when needed
- `max-h-[280px]` - Caps height at 280px
- `p-4` - Internal padding
- `gap-2` - Track item spacing
- `pr-1` - Right padding for scrollbar

---

### 4. **TrackManager.jsx** - Add Button (Line 113)
**File:** `src/components/TrackManager.jsx`

**Change:** Added `flex-shrink-0` to add button container

```jsx
// BEFORE:
<div className="p-4 border-t border-space-border">

// AFTER:
<div className="p-4 border-t border-space-border flex-shrink-0">
```

**Purpose:** Locks the add button at the bottom.

---

## How It Works

### Track List Scrolling Flow
```
┌─────────────────────────────────┐
│ TrackManager (flex-col)         │
├─────────────────────────────────┤
│ Header (flex-shrink-0)          │ ← Fixed, won't compress
│ ├─ Volume2 icon                 │
│ ├─ "Track Manager" title        │
│ └─ "{N} Tracks" badge           │
├─────────────────────────────────┤
│ Track List (flex-1, min-h-0)    │ ← Takes space, capped at 280px
│ max-h-[280px], overflow-y-auto  │
│ ├─ Track 1                      │
│ ├─ Track 2                      │
│ ├─ Track 3                      │
│ │  ▼ (scrollbar appears here)   │
│ ├─ Track 4                      │
│ └─ Track N                      │
├─────────────────────────────────┤
│ Add Button (flex-shrink-0)      │ ← Fixed at bottom
│ "+ Add Celestial Track"         │
└─────────────────────────────────┘
```

### When Adding Tracks
1. Click button → `handleAdd()` executes
2. New track appended to end: `setTracks([...tracks, newTrack])`
3. DOM re-renders with new TrackCard
4. If total height > 280px → scrollbar activates
5. DatasetLibrary remains visible (flex-shrink-0)
6. Button stays at bottom (flex-shrink-0)

---

## Technical Details: Why `min-h-0` Matters

In flexbox containers with `flex-direction: column`:

**Without `min-h-0`:**
```
<div style="display: flex; flex-direction: column; max-height: 280px">
  <div style="flex: 1; overflow-y: auto"> ← Ignores max-h, stretches to content
```
Result: Container expands beyond 280px ❌

**With `min-h-0`:**
```
<div style="display: flex; flex-direction: column; max-height: 280px">
  <div style="flex: 1; min-height: 0; overflow-y: auto"> ← Respects max-h ✓
```
Result: Container respects 280px max height ✅

This is a critical Flexbox pattern!

---

## Files Modified Summary

| File | Line | Change | Type |
|------|------|--------|------|
| DatasetLibrary.jsx | 62 | Added `flex-shrink-0` | CSS |
| TrackManager.jsx | 80 | Added `flex-shrink-0` to header | CSS |
| TrackManager.jsx | 91 | Changed track list classes | CSS |
| TrackManager.jsx | 113 | Added `flex-shrink-0` to button | CSS |

---

## Verification

✅ All changes are CSS-only (className additions)
✅ No JavaScript logic modified
✅ No audio engine/Zustand changes
✅ New tracks still append to end (handleAdd unchanged)
✅ DatasetLibrary has `flex-shrink-0` on outer container
✅ TrackManager uses `flex-1 min-h-0 max-h-[280px]` for internal scroll

---

## Constraints Met

✅ NO `npm run dev` or background processes launched
✅ NO audio engine state altered
✅ NO Zustand hooks modified
✅ NO DSP logic touched
✅ New tracks append downward
✅ Internal scrolling prevents expansion
✅ DatasetLibrary never crowded
