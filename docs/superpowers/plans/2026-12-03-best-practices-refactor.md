# Polaroid Memories Best-Practices Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix verified bugs, accessibility gaps, animation/rendering inefficiencies, dead template assets, and production bundle leakage identified during the Vercel React, Composition, Web Design Guidelines, and Ponytail audit.

**Architecture:** Preserve the existing zero-dependency React 19 + TypeScript + Vite + vanilla CSS architecture. Consolidate duplicated modal dialog behavior into one lightweight `ModalBackdrop` component, eliminate dead interactive code in `EjectBay`, stabilize callbacks and dev-only imports in `App.tsx`, upgrade CSS focus/motion/compositor rules in `src/styles/polaroid.css`, and clean up HTML metadata and unused Vite template files.

**Tech Stack:** React 19.3, TypeScript 6, Vite 8 (with `babel-plugin-react-compiler`), Vanilla CSS, Node native test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-11-25-polaroid-memories-modular-react-design.md`

## Global Constraints

- Zero new external dependencies (`package.json` `dependencies` stays `react` and `react-dom` only).
- Preserve all existing `test/sanity.test.mjs` assertions: `touch-action: manipulation;`, `will-change: transform`, `translateZ(0)`, no `blur(4px)`, `.shutter-btn` has `font-size: inherit;`, `DEFAULT_CONFIG` + `images/tole.webp` in `src/data/memories.ts`, and production JS bundle `< 300kB`.
- Preserve 1:1 visual aesthetic, `--u` proportional scaling, procedural Web Audio SFX, and interactive flows.
- Keep `npm run lint` (`eslint .`) and `npm run build` (`tsc -b && vite build`) passing cleanly after every task.

## Review Focus

- Closing `PolaroidModal` via `Escape` or backdrop click must reset `selectedPrintIndex` to `null` and restore keyboard focus to the print card that opened it.
- Collapsing `EjectBay` (`isEjecting === false`) must leave zero invisible focusable elements in the tab order, and clicking while ejecting must not cause errors or broken states.
- Users with OS `prefers-reduced-motion: reduce` enabled must see no continuous pulse rings or abrupt camera/card motion while still being able to complete all 4 shots and read the letter.
- Production build (`npm run build`) must not include `EditorModal` or `BrandFooter` strings in `dist/assets/*.js`, while `npm run dev` still opens `EditorModal` and shows `BrandFooter`.
- Submitting `EditorModal` with whitespace-only fields must preserve existing values, and long `recipient` / `stickyNote` strings must wrap or truncate without overflowing the camera or modal cards.

---

### Task 1: Fix `EjectBay` Dead Interaction & Phantom Tab Stop

**Files:**
- Modify: `src/components/EjectBay.tsx:1-46`
- Modify: `src/components/PolaroidCamera.tsx:5-33,111-116`
- Modify: `src/App.tsx:134-140,206-219`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Produces: `EjectBayProps = { isEjecting: boolean; isDeveloped: boolean; memory: Memory | null }`
- Produces: `PolaroidCameraProps` without `onEjectingCardClick`

- [ ] **Step 1: Write the failing test in `test/sanity.test.mjs`**

Add a test asserting `src/components/EjectBay.tsx` does not expose `tabIndex={0}` or `role="button"` on an always-mounted element (`!ejectBayFile.includes('tabIndex={0}')` and `ejectBayFile.includes('aria-hidden={!isEjecting}')`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL because `EjectBay.tsx` currently has `tabIndex={0}` and lacks `aria-hidden`.

- [ ] **Step 3: Remove dead click handler and phantom focus stop**

- In `src/components/EjectBay.tsx`: remove `onCardClick` prop, remove `role="button"`, `tabIndex={0}`, `title`, `onClick`, `onKeyDown` from `.ejecting-card`, and add `aria-hidden={!isEjecting}` on `.eject-bay`.
- In `src/components/PolaroidCamera.tsx`: remove `onEjectingCardClick` from `PolaroidCameraProps`, destructuring, and `<EjectBay />`.
- In `src/App.tsx`: remove `handleEjectingCardClick` and `onEjectingCardClick={handleEjectingCardClick}` prop.

- [ ] **Step 4: Run test, lint, and build to verify**

Run: `node --test test/sanity.test.mjs` and `cmd /c npm run lint` and `cmd /c npm run build`
Expected: PASS (4/4 tests), 0 lint errors, clean build.

- [ ] **Step 5: Commit**

```bash
git add src/components/EjectBay.tsx src/components/PolaroidCamera.tsx src/App.tsx test/sanity.test.mjs
git commit -m "fix(camera): remove unreachable ejecting card button and phantom tab stop"
```

---

### Task 2: Consolidate Modal Shell (`ModalBackdrop`) & Fix Focus/Escape/Form Semantics

**Files:**
- Create: `src/components/ModalBackdrop.tsx`
- Modify: `src/components/PolaroidModal.tsx:1-95`
- Modify: `src/components/LetterModal.tsx:1-44`
- Modify: `src/components/EditorModal.tsx:1-118`
- Modify: `src/components/PrintsGrid.tsx:1-40`
- Modify: `src/App.tsx:171-180,250-280`
- Modify: `src/styles/polaroid.css:715-780,940-1189`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Produces (`src/components/ModalBackdrop.tsx`):
  ```ts
  export interface ModalBackdropProps {
    ariaLabel: string;
    onClose: () => void;
    children: ReactNode;
  }
  export function ModalBackdrop({ ariaLabel, onClose, children }: ModalBackdropProps): JSX.Element
  ```
- Consumes: `PolaroidModal`, `LetterModal`, `EditorModal` drop the redundant `isOpen` prop (`App.tsx` already mounts them conditionally) and render inside `<ModalBackdrop ariaLabel="..." onClose={onClose}>`.

- [ ] **Step 1: Write the failing test in `test/sanity.test.mjs`**

Add assertions checking:
- `src/components/ModalBackdrop.tsx` exists and handles `Escape` + `overscroll-behavior: contain` exists in `src/styles/polaroid.css`.
- `src/components/PrintsGrid.tsx` uses semantic `<button type="button"` instead of `<div role="button"`.
- `src/components/EditorModal.tsx` inputs include `name=` and `autoComplete="off"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL because `ModalBackdrop.tsx` does not exist yet and `PrintsGrid.tsx` uses `<div role="button">`.

- [ ] **Step 3: Implement `ModalBackdrop` and update modals + `PrintsGrid`**

- Create `src/components/ModalBackdrop.tsx`:
  - Save `document.activeElement as HTMLElement | null` on mount and restore focus on unmount (`previousFocus?.focus?.()`).
  - Move focus into the dialog container (`tabIndex={-1}` on `.modal-backdrop` or first focusable child) on mount, lock `document.body.style.overflow = 'hidden'` while mounted (restore previous value on unmount), trap `Tab`/`Shift+Tab` within focusable descendants of the modal, and invoke `onClose` on `Escape` keydown or backdrop click (`e.target === e.currentTarget`).
- Update `src/components/PolaroidModal.tsx`:
  - Remove `isOpen` prop; wrap content in `<ModalBackdrop ariaLabel="Detail foto polaroid" onClose={onClose}>`.
  - Replace `<div className="flip-scene" role="button" tabIndex={0}>` with `<button type="button" className="flip-scene" ...>` (with `text-align: inherit; border: none; background: none; padding: 0;` in CSS so appearance is identical) and explicit `width={736} height={652} decoding="async"` on `<img>`.
- Update `src/components/LetterModal.tsx`:
  - Remove `isOpen` prop; wrap in `<ModalBackdrop ariaLabel="Surat personal" onClose={onClose}>`; change `<h3 className="letter-salutation">` to `<h2 className="letter-salutation">`.
- Update `src/components/EditorModal.tsx`:
  - Remove `isOpen` prop; wrap in `<ModalBackdrop ariaLabel="Kustomisasi demo GiftKuy" onClose={onClose}>`; change `<p className="editor-title">` to `<h2 className="editor-title">`; add `name` and `autoComplete="off"` to all 4 fields (`recipient`, `sender`, `stickyNote`, `letterBody`).
- Update `src/components/PrintsGrid.tsx`:
  - Replace `<div role="button" tabIndex={0}>` with `<button type="button" className="polaroid-print">` (removing `handleKeyDown`), and add `width={736} height={652} decoding="async"` on `<img>`.
- Update `src/App.tsx`:
  - Remove global `window.addEventListener('keydown', ...)` Escape effect (now owned by `ModalBackdrop`, which ensures `PolaroidModal`'s `onClose` also clears `selectedPrintIndex`).
  - Remove `isOpen` props from `<PolaroidModal>`, `<LetterModal>`, `<EditorModal>`.
- Update `src/styles/polaroid.css`:
  - Add `overscroll-behavior: contain;` to `.modal-backdrop`, `.letter-sheet`, and `.editor-card`.
  - Reset button defaults on `.polaroid-print` (`border: none; text-align: inherit;`) and `.flip-scene` (`border: none; background: transparent; padding: 0; text-align: inherit;`).

- [ ] **Step 4: Run test, lint, and build to verify**

Run: `node --test test/sanity.test.mjs` and `cmd /c npm run lint` and `cmd /c npm run build`
Expected: PASS, 0 lint errors, clean build.

- [ ] **Step 5: Commit**

```bash
git add src/components/ModalBackdrop.tsx src/components/PolaroidModal.tsx src/components/LetterModal.tsx src/components/EditorModal.tsx src/components/PrintsGrid.tsx src/App.tsx src/styles/polaroid.css test/sanity.test.mjs
git commit -m "feat(a11y): extract ModalBackdrop with focus trap, scroll lock, and semantic buttons"
```

---

### Task 3: CSS Accessibility, `prefers-reduced-motion`, Compositor Optimization & Typography

**Files:**
- Modify: `src/styles/polaroid.css`
- Modify: `src/components/PolaroidCamera.tsx:41-48`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Visual styling and `--u` proportional units remain unchanged; CSS gains `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, compositor-only `.ejecting-photo-frame` developing overlay, and long-text wrapping guards.

- [ ] **Step 1: Write the failing test in `test/sanity.test.mjs`**

Add assertions checking `src/styles/polaroid.css` includes:
- `@media (prefers-reduced-motion: reduce)`
- `:focus-visible` rule for interactive controls (including `.shutter-btn:focus-visible`)
- `.ejecting-photo-frame::after` (opacity overlay instead of `will-change: filter` animation on `img`)
And keep all existing CSS assertions intact.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL because `prefers-reduced-motion`, `:focus-visible`, and `::after` overlay are not present yet.

- [ ] **Step 3: Apply CSS & copy fixes**

- In `src/styles/polaroid.css`:
  - Add `:focus-visible` outline (`outline: 2px solid #ffd8a3; outline-offset: 3px;`) on `.shutter-btn:focus-visible`, `.pill-btn:focus-visible`, `.ghost-btn:focus-visible`, `.primary-btn:focus-visible`, `.brand-cta:focus-visible`, `.polaroid-print:focus-visible`, `.folded-envelope:focus-visible`, and `.flip-scene:focus-visible`.
  - Replace `.ejecting-photo-frame img` `will-change: filter; filter: ...; transition: filter ...;` with a compositor-only `.ejecting-photo-frame::after` chemical film overlay (`background: #172126; opacity: 0.92; transition: opacity 2.2s ease-out;`) that transitions to `opacity: 0;` when `.ejecting-photo-frame.developed::after` applies.
  - Add `overflow-wrap: break-word;` on `.sticky-note`, `.big-caption`, and `.back-note`.
  - Add `@media (prefers-reduced-motion: reduce)` block disabling `.shutter-pulse` animation and collapsing transitions/animations on `.polaroid-camera`, `.flash-overlay`, `.eject-bay`, `.ejecting-card`, `.ejecting-photo-frame::after`, `.polaroid-print`, `.letter-reward-wrap`, `.flip-card`, and `.toast` to minimal instant/opacity fades.
- In `src/components/PolaroidCamera.tsx:42,46`: replace `'...'` with `'…'`.

- [ ] **Step 4: Run test, lint, and build to verify**

Run: `node --test test/sanity.test.mjs` and `cmd /c npm run lint` and `cmd /c npm run build`
Expected: PASS, 0 lint errors, clean build.

- [ ] **Step 5: Commit**

```bash
git add src/styles/polaroid.css src/components/PolaroidCamera.tsx test/sanity.test.mjs
git commit -m "fix(ui): add focus-visible rings, reduced-motion support, and compositor photo develop"
```

---

### Task 4: Re-render Stability, Edge-Case Guards, Dev-Only Bundle Pruning & Asset Cleanup

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/audio/soundEffects.ts:17-20`
- Modify: `index.html:1-16`
- Create (replace): `public/favicon.svg` (minimal Polaroid-themed SVG icon instead of Vite logo)
- Delete: `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- `App.tsx` stabilizes callbacks passed to memoized children (`handleOpenEditor`, `handleCloseModal`, `handlePlayFlipSound`), guards `totalShots > 0` before showing `LetterReward` / reload button, clears stale timer refs on completion, and lazy-loads `EditorModal` & `BrandFooter` only when `import.meta.env.DEV` is true.

- [ ] **Step 1: Write the failing test in `test/sanity.test.mjs`**

Add assertions checking:
- `index.html` uses `<html lang="id">` and `<meta name="theme-color"`.
- `dist/assets/*.js` does NOT contain `'Kustomisasi Demo'` or `'MADE WITH GIFTKUY'` (dev-only UI excluded from main production chunk).
- Unused Vite template files (`src/App.css`, `src/assets/vite.svg`, `src/assets/react.svg`, `src/assets/hero.png`, `public/icons.svg`) do not exist.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL on `lang="id"`, theme-color, dev strings in `dist`, and leftover template files.

- [ ] **Step 3: Implement App optimizations, HTML metadata, and cleanup**

- In `src/App.tsx`:
  - Replace static imports of `EditorModal` and `BrandFooter` with conditional `lazy()` gated by `import.meta.env.DEV` (wrapped in `<Suspense fallback={null}>`), so Rollup/Rolldown never bundles dev UI into `dist/assets/index-*.js`.
  - Memoize `handleOpenEditor`, `handleClosePolaroid`, `handleCloseModal`, `handlePlayFlipSound` with `useCallback`, and store latest `config.recipient` in a ref (`recipientRef`) so `handleShutter` does not recreate when `config.recipient` changes mid-roll.
  - Clear `shutterTimersRef.current = []` inside `t3` on completion, and use `{ once: true, passive: true }` for `warmupAudio` on `pointerdown`.
  - Guard `LetterReward` and reload button with `totalShots > 0 && currentShot === totalShots`.
- In `src/audio/soundEffects.ts:18`: guard `audioCtx.resume().catch(() => {})`.
- In `index.html`:
  - Change `<html lang="en">` to `<html lang="id">`.
  - Add `<meta name="theme-color" content="#251a13" />`.
  - Remove `Newsreader` from the Google Fonts URL (or keep only `Caveat`, `Inter`, `JetBrains Mono` used in production; `BrandFooter` falls back gracefully to `Georgia, serif` in dev).
- Replace `public/favicon.svg` with a clean Polaroid frame SVG (`#f6efe2` paper + `#2a211b` lens square + `#d94632` red accent dot).
- Delete unused template files: `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg`.

- [ ] **Step 4: Run build, lint, and tests to verify**

Run: `cmd /c npm run build` then `cmd /c npm run lint` then `node --test test/sanity.test.mjs`
Expected: Build succeeds cleanly, lint passes, all sanity tests pass, and `dist/assets/index-*.js` excludes dev editor/footer strings.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(perf): prune dev-only code from prod bundle, stabilize callbacks, and clean assets"
```
