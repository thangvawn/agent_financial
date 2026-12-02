# Northstar Edu homepage

Updated 17 November 2026. The latest request for LuxAlgo-like color, composition and moving imagery supersedes the earlier all-white opening and historical teal direction. This system is scoped to the homepage; its original educational copy, actions and prices remain Northstar's.

## GSAP follow-up, current implementation

The user explicitly requested the installed GSAP skills for the public homepage. `home-refinements.css` evolves the existing visual system; `useHomeMotion.js` owns GSAP React lifecycles, scoped timelines and ScrollTrigger. `HomeQuestions.jsx` adds native disclosure questions and the closing learning action. Current Docker-served UI: http://localhost:8080/. The isolated preview ports 4187/4188 were stopped at the user’s subsequent request. This supersedes the older layout measurements and motion implementation recorded below. The previous verification section remains historical evidence.

The opening now has a two-line heading and a learning CTA before the separate 3D stage. The product facts form a four-column row (two columns on mobile). Icon tabs and a second company picker let visitors try the product without returning to the opening. Both pickers share the same state. The curriculum uses two columns on desktop, one on smaller screens. The original product content, scene modules, shared navigation and prices are preserved.

Verified results: 213/213 UI checks, 9/9 GSAP lifecycle checks, 72 sampled CSS text/background combinations (minimum 5.82:1), scoped ESLint, 75-file CSS syntax check and production build. Evidence and limits: `output/playwright/gsap-home/ACCEPTANCE.md` from the repository root. No authenticated flow, billing, physical-device, Safari or full WCAG claim. Subsequently, the frontend Docker service was recreated to install the new dependencies and rebuild the shared dist. Nine Docker UI smoke checks passed, and served homepage asset hashes match the verified preview. Details: `output/docker/2026-11-17-gsap/REPORT.md`. Backend readiness remains degraded due to the previously missing panel artifact.

## Composition

A compact neutral header leads to a charcoal opening with a short introduction, a wide warm 3D stage, then a separate caption/company-control row. The copy and ticker controls never overlay the subject. The only canvas is the original modular Three.js instrument. The opening links to the white product introduction below it.

The centered product introduction retains its black pill/outlined actions and segmented BCTC Lab / Learn Hub / AI tabs. Each tab changes a layered product window and a contextual mini-card, with one accessible tabpanel visible at a time. The stage stays mounted independently of those tabs; selecting FPT/HPG/VCB updates its material accent and the product example. A selected ticker is written in both the window heading and mini-card. BCTC uses a normalized CFO/LNST comparison for FPT/HPG and a labeled banking diagram for VCB; Learn Hub shows its lesson index; Socratic shows the company-specific prompt. All example numbers and conversations remain explicitly illustrative.

The following two feature rows alternate text/preview and preview/text. The learning window has a separate checkpoint card; the notebook uses a three-sheet paper stack. Keep large white/off-white surroundings, localized warm light, curriculum rows, and the original pricing comparison. Do not copy LuxAlgo's logo, seasonal sale, urgency, discounts or product claims.

## Colors and type

Home light tokens: white `#fff`, off-white `#f6f6f5`, neutral ink `#181818`, muted `#606060`, solid action `#101010`. Home dark mode uses neutral `#141414` / `#1e1e1e` surfaces and off-white text. The opening uses charcoal `#100e0c`, an amber `#f2c28f` CTA and localized amber/orange stage light in both themes. Keep warm color inside the stage, its controls and restrained product accents.

Scene materials use bronze, neutral brown, amber, copper and champagne: FPT `#f1a24e`, HPG `#e87540`, VCB `#ecd4a2`. Palette changes are confined to `scene/state.js`; fallback and pause-control tokens are in `scene/scene.css`. World lighting, materials implementation, geometry, camera, environment, lifecycle and error cleanup are unchanged. The existing cool rim light can produce a small reflected highlight; it is not the dominant material/chrome color.

Reuse the installed Inter/sans stack. Opening h1 is 38–60px, 38px on mobile; the centered product heading is 40–68px, 37px on mobile. Copy stays outside the canvas. Data uses tabular numerals. Only the printable notebook uses Georgia. Dark preview lists and AI dialogue explicitly set their text colors to avoid inheriting the light page's muted list color.

## Responsive layout

Homepage removes the inherited 1240px content cap. Opening gutters are `clamp(20px, 4vw, 64px)` on desktop and 16px on mobile; stage height is 340–438px desktop, 360px tablet and 280px mobile. Product and feature content stays at 1160px maximum. Header is 68px on desktop; existing two-row mobile/tablet navigation remains available.

The GSAP pass is checked at 1440×900, 768×1024, 390×844 and 360×800. The complete instrument stays separate from text and controls; its pause control remains in a corner. Current screenshots and measurements live in `output/playwright/gsap-home/`.

## Interaction and motion

- Original scene runs automatically while visible. Existing pause/resume, reduced-motion still frame, pointer response, offscreen suspension, no-WebGL fallback and context-loss cleanup are preserved.
- Product tabs keep roving focus and ArrowLeft/ArrowRight/Home/End operation. Ticker buttons retain `aria-pressed` and native keyboard activation. No color-only selection state.
- `useGSAP` scopes animations to the homepage. A timeline introduces the opening; ScrollTrigger reveals sections once with 24px travel over 700ms. Product timelines sequence the window, supporting card and chart bars. No global selector or scroll hijacking is added.
- `gsap.matchMedia` creates effects only for `prefers-reduced-motion: no-preference`. Changes to that preference revert every animation and ScrollTrigger. A disconnected ResizeObserver and killed debounced refresh handle layout changes from tabs and questions.
- Only keyboard `:focus-visible` finishes a reveal instantly. Pointer focus must not move a button between pointerdown and pointerup; doing so caused a reproduced lost first click on the closing CTA. Both motion hooks apply this safeguard. Context and media cleanup run on unmount and preview updates.
- Homepage preference stays under `northstar.home.theme`; shared `public-beta.theme` is untouched. `ConnectedWorkspaceNav.jsx` was copied from the exact current serving baseline and is not changed by this refinement.

## Floating cards (completed 17 November 2026)

Recovered `HomeProductPreview.jsx` from the interrupted worktree, retaining its company-aware content and callbacks. Window surfaces are charcoal with a thin border and two restrained shadows; supporting cards are warm paper with dark ink. The desktop mini-card overlaps only a reserved 24px gutter. At widths up to 900px both cards and the lesson checkpoint return to normal document flow. They never cover the independent 3D stage or a CTA. Notebook sheets are decorative CSS pseudo-elements behind its original content.

Keep state owned by HomePage. Tabs preserve roving focus and ArrowLeft/ArrowRight/Home/End; changing tabs mounts only the visible presentational content. The independent Three.js renderer stays mounted. The old 260ms CSS entrance is overridden by the scoped GSAP timeline. Heading h4 inherits the preview surface color explicitly so shared light-theme heading rules cannot hide it.

Preserve `.app-shell.app-shell--home[data-theme][data-home-theme]` and its dark counterpart. Their specificity must outrank the shared workspace aliases. This two-selector theme correction was already present in current serving source when recovery began; the cards patch retains it. Do not write `public-beta.theme` from homepage controls.

## Historical verification before the GSAP follow-up

Isolated production preview: http://127.0.0.1:4186/. Chrome 157.0.8103.79. Actual browser checks: 72/72 for the cards journey, including 1440×900, 768×1024 and 390×844 in both home themes, all three tab designs, keyboard control, company synchronization, CTA auth gates, auto-run/pause/resume, reduced motion, offscreen suspension and no-WebGL fallback. All sampled preview text is at least 6.29:1. There is no horizontal overflow, card overlap with controls, or card overlap with the 3D stage at tested widths.

Theme regression: 264/264 samples pass at 1440×900 across all four workspace/home combinations, top and scrolled, normal/hover/keyboard focus. Minimum contrast is 6.29:1. All four workspace-return checks preserve global storage and workspace colors. The old two selectors were reproduced through intercepted CSS: global light/home dark yielded #f4f7fa behind #f5f5f3 (1.015:1). Final CSS restores #141414 behind #f5f5f3.

Artifacts: `/tmp/northstar-home-cards-final/`: current and original baselines, recovered component, final patches, full SHA-256 source pairs, exact scripts/results, lint/CSS/build logs and matched before/after captures. Scoped ESLint, 74-file CSS syntax check and production build pass. Scene engine/module hashes, shared navigation, callbacks, prices and global preference implementation are unchanged from current serving source.

The initial motion test captured the pause-button hover transition inside the canvas screenshot; moving the pointer away and allowing that transition to settle produces stable screenshots and stable GPU counts. No application motion code changed.

This is implementation verification, not independent review. API calls were isolated. Actual localhost:8000, authenticated accounts, real billing/providers, physical devices, screen-reader behavior and whole-project tests are not claimed. No install, commit, staging mutation, push, publish or deploy. Notion tools were unavailable; this decision has not been saved to Notion.
