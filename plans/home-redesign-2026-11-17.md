# Northstar homepage — final local acceptance, 17 November 2026

**Status: done within the requested homepage UI scope.** The actual local homepage now contains the white/black LuxAlgo-inspired layout, warm unobstructed animated Three.js opening, and redesigned BCTC/Learn/AI floating cards. Mobile cards flow vertically; global preferences, educational disclosures, prices and public callbacks are preserved.

- [x] Integrate the composition, warm scene and floating-card changes while preserving prior work and staging.
- [x] Resolve theme contrast, notes-heading reference, sticky navigation and decorative mobile overflow.
- [x] Inspect the actual final desktop/mobile cards and settled curriculum/pricing destinations.
- [x] Independent code/visual review and v2 addendum accepted; final same-source served recheck passed **42/42**, source identity **20/20**, loaded assets **17/17**.
- [x] Preserve the earlier 86/86 actual-served card checks, 264/264 contrast samples and the original eight failing extended assertions, with their final reconciliation.
- [x] Parent scoped lint/CSS/build checks and final evidence verification passed; images/video archived for handoff.

Evidence and limits: [acceptance record](../output/qa/home-redesign-integrated/ACCEPTANCE.md). Physical devices, Safari and authenticated/billing flows remain outside the verified scope; the pre-existing favicon 404 remains. No commit, push, publication or deployment. Notion was unavailable.

All sections below preserve historical phase handoffs. Their pending integration/review labels are **historical**, not the current task status.

---

# Floating-card recovery — completed 17 November 2026

User requirement: “các thẻ nổi cần design lại”. Continue the interrupted component, preserve the accepted warm 3D opening and LuxAlgo-style white/black layout.

- Done: recovered `HomeProductPreview.jsx`; connected three distinct company-aware product windows, pale contextual cards, learning checkpoint and notebook paper depth. Small-screen cards stay in document flow; stage and controls remain clear.
- Done: retained the current serving two-selector theme-cascade fix; reproduced old mixed-theme contrast 1.015:1 and verified 264/264 final samples (minimum 6.29:1), plus all four workspace-storage return checks.
- Done: 72/72 focused actual-browser checks at 1440/768/390, both home themes. Tabs, company selection, existing auth-gated CTAs, motion/reduced motion and no-WebGL fallback pass. Scoped ESLint, 74 CSS files and production build pass.
- Evidence: `/tmp/northstar-home-cards-final/`; exact current baseline/final hashes, current-baseline patch and original-baseline patch, scripts/results, matched before/after screenshots. Native worktree imports accepted warm context; integrate only the scoped artifact patch, not its raw HEAD diff.
- Boundary: no scene engine, navigation, API/auth, global preferences or pricing changes. Parent integrates and performs independent final QA on actual localhost:8000; this task verified isolated http://127.0.0.1:4186 only. No installation, staging, commit, push or deployment. Notion unavailable; not saved there.

---

# Northstar home redesign — research and implementation handoff

## Current correction: warm opening + moving imagery — 17 November 2026

**Current request takes priority:** “Bố cực layout và hình nảh chuyển động nữa”. The white/black pass had been integrated into the serving checkout but was not accepted. LuxAlgo's broad dark/orange opening is required before the white product story; white alone and the historical teal scene are insufficient. Preserve Northstar Edu content and original pricing, one genuine unobstructed 3D subject, concise copy outside its viewport, and the existing application contracts.

**Completed in isolated worktree `fb6fd71f`; parent application/retest/review remains pending.** Exact current dirty files from `/Users/mac/Documents/Dự án Agent Tài chính` were copied first, including staged scene additions and earlier error cleanup. No HEAD-only reconstruction. Patch package: `/tmp/northstar-luxalgo-warm-final/`. Compare its baseline hashes before applying; this iteration never stages or writes the serving source.

- [x] Dark charcoal opening, warm orange light and bronze/amber/copper/champagne materials. White desktop header is 68px. Short copy above the canvas, caption/company controls below it. No obscuring headline, seasonal campaign or copied sales claim.
- [x] At 1280×800, canvas is 1206×417.84 at y=202: 95.0% of content width, 49.2% of viewport area. Mobile 390×844 canvas starts at y=326, below the required 650px limit. Complete subject visually inspected. Exactly one canvas.
- [x] White centered product introduction and black pill actions preserved; segmented HTML illustrations now accompany BCTC/learning/AI inspectors. Two alternating feature rows, curriculum and price content preserved. Product-introduction capture has 63.6% near-white pixels; first feature crop 66.8% (RGB channels ≥225, spread ≤30; compositional measure, not a similarity score).
- [x] Added restrained one-shot section entrances, tab-preview transitions and hover feedback, all removed under reduced motion. Ticker selection, pause/resume, automatic motion, offscreen suspension and fallback behavior verified. Scene lifecycle/environment/camera/world/geometry/materials code and prior error tests are byte-identical to the serving baseline.
- [x] Scoped ESLint exit 0; CSS parser 74 files / 0 failures; Vite production build exit 0. Native config loader reuses existing dependencies; nothing installed. `git diff --check` passes.
- [x] Playwright MCP: 50/50 checks across 1440×900, 1280×800, 768×1024, 390×844 in light/dark; no horizontal overflow; no uncaught page errors. Checks cover selected ticker + canvas identity, keyboard tabs/focus, automatic/paused/reduced/offscreen drawing, context loss/no-WebGL, public auth destinations, route unmount and restored single canvas. Dark preview list contrast fixed and measured ≥8.05:1 in both themes.
- [x] Screenshots, exact browser report and repeatable script in `/tmp/northstar-luxalgo-warm-final/evidence/`. Native WebM is 8 seconds, 1206×418; browser-decoded frames at 1s/6s differ. It captures actual WebGL motion/color selection, not HTML or CSS atmosphere. Full-page Playwright recording failed only because its FFmpeg binary is absent; no install attempted.
- [ ] Parent: verify exact baseline SHA-256 manifest, apply scoped patch without altering staging, let normal serving mechanism rebuild, verify localhost:8000 asset identity and repeat smoke/visual review.
- [ ] Independent acceptance and authenticated/physical-device/performance evidence remain outside this isolated frontend handoff. API responses were intercepted. Do not describe localhost:8000 as verified by this iteration.

Changed paths: HomePage.jsx, HomeSparkleSections.jsx (notes-heading ID only), home.css, scene/state.js, scene/scene.css, homepage DESIGN.md and this plan. ConnectedWorkspaceNav.jsx and all other copied files are unchanged relative to the serving baseline. No commits/push/deploy/dependencies. Notion tools were unavailable; repository correction is not saved to Notion.

Everything below is historical context and is not a fresh authorization or the current visual direction.

## Superseded white-product pass — 17 November 2026

**Historical white-product interpretation, superseded by the warm-opening correction above:** “Màu sắc đã như trang LuxAlgo đâu, UI UX thiết kế như trang đó”. Deliver a white/off-white introduction, near-black hierarchy and solid black pill CTA, neutral navigation, warm restrained glow and substantial dark product/scene previews. Preserve original Northstar Edu content; do not copy the seasonal campaign or its claims.

**F1/F2 implemented and verified in isolated native worktree `794dfa0f`; serving-checkout integration is pending.** Baseline is the current dirty serving files at HEAD `6e7930a6c9d01b351cff5bda555c1335484d5eae`, not HEAD-only source. Existing staged scene additions and both error-path fixes were copied intact and not edited. Patch and exact before/after hashes: `/tmp/northstar-edu-luxalgo/`.

- [x] White default homepage and working light/dark switch scoped to `northstar.home.theme`; shared workspace preference is unchanged. Homepage system recorded in `frontend/src/features/home/pages/DESIGN.md`.
- [x] Original centered Edu introduction, black/outlined pill actions, accessible product tabs, unobstructed genuine Three.js observatory, synchronized FPT/HPG/VCB illustration, substantial learning/notes demonstrations, curriculum rows and existing pricing.
- [x] Scoped ESLint (0 errors/warnings), CSS parser (74 files, 0 failures), production Vite build. Use `--configLoader native` with the read-only dependency symlink; ordinary config bundling cannot write its temp file.
- [x] Running isolated build at `http://127.0.0.1:4183/`. Playwright MCP was available and used successfully despite the earlier CUA/browser blocker. 39 behavior checks passed: both themes at 1440×900, 1280×800, 768×1024, 390×844; no horizontal overflow; scene starts at y=543 on mobile; keyboard tabs/company selection; scene appearance, motion/pause/reduced-motion/offscreen behavior; fallback; public auth destinations and route cleanup.
- [x] Captures and repeatable script: `.playwright-mcp/home-redesign/` in worktree `794dfa0f`, copied to `/tmp/northstar-edu-luxalgo/evidence/`. Screenshot capture resets scroll/visibility after full-page resizing so the WebGL frame is present. Initial blank capture artifacts are not final evidence.
- [ ] L1: compare before hashes and apply the scoped patch without staging/resetting existing work; rebuild with the serving watcher's usual mechanism; verify actual localhost:8000 asset identity.
- [ ] Q1: final serving-build QA, real authenticated post-login return where authorized, touch/physical-device evidence and remaining performance budgets. Isolated API calls were intercepted; no real user data was changed.
- [ ] R1: independent final code/design review. The frontend's 39 checks and screenshot inspection are implementation verification, not independent approval.
- [ ] L2: parent final delivery after integration and review. No push/publish/deploy, dependency install or Notion write has occurred.

## Active execution plan — 17 November 2026, 18:10 ICT

**Authorized and in progress.** User explicitly requested `/goal`: plan, delegate and implement a running redesigned homepage inspired by LuxAlgo, with original design and an emphasis on Edu. All configured specialists now use available Codex accounts; the earlier model/approval blocker and status below are historical. No new approval gate. The existing conversation goal owns continuation; this file is the repository implementation plan.

- [x] Reference and product context inspected; direction selected: Northstar's own Edu observatory.
- [x] Modular scene and standalone 22/22 QA recovered; this is not integrated-page acceptance.
- [x] Planner proposal reviewed in full and adapted to the assigned ownership below.
- [x] F1/F2 — **Frontend** (`794dfa0f`, replacement for the unrecovered prior delegation): isolated implementation and browser verification complete; scoped patch ready. See the latest correction/handoff above. Main serving integration remains L1.
- [x] R0 — **Reviewer** (`e8cc5794fd1b4c0a`): completed read-only scene review, verdict needs changes. Found render-error RAF scheduling leak and initial-sizing observer/listener leak. Prior standalone QA omitted both paths and did not record current source hashes.
- [x] C1 — **Coder** (`bc7c6b120e0a4de3`): both R0 defects reproduced (0/2), fixed (2/2), and ordinary scene browser checks passed in isolated Chromium149/SwiftShader. Leader reviewed all report/patch and applied the five-file scoped patch after merge tool correctly refused conflicts with existing staged additions. Main staging preserved; production hashes match child evidence. Main-source regression rerun and final integrated review remain required.
- [ ] L1 — **Leader**: inspect reports/diffs, integrate sequentially while preserving unrelated work/staging, verify served asset identity and decisive build/style checks.
- [ ] Q1 — **Tester**, after integration: repeatable browser checks and captures under `output/qa/home-redesign-integrated/`, covering responsive layout, themes, selection, accessible controls, scene motion/fallback and existing public navigation/auth-return behavior.
- [ ] R1 — **Reviewer**, after final implementation: audit final diff and QA evidence for correctness, originality, Edu emphasis, truthful claims and regressions. Fixes return to the owning specialist.
- [ ] L2 — **Leader**: inspect final-state evidence, update plan/memory, deliver the running local homepage with verification limits. No commit/push/publish/deploy.

**Design intent:** learning leads; company examples bridge concepts to BCTC practice, AI questions and notes. Use the latest white/neutral homepage identity, a home-scoped light/dark preference, concise introductory copy, ranked actions, substantial product demonstrations and unobstructed 3D. The earlier teal preference is superseded for this surface. Use original copy/composition/assets, not LuxAlgo artwork, campaigns, testimonials, user counts or guarantees. Preserve prices, callbacks and product meaning. Hardcoded figures and scene are explicitly illustrative.

**Acceptance at the served final build:**

- 1440×900, 1280×800, 768×1024 and 390×844 in light/dark; no horizontal overflow or inaccessible essential navigation. Desktop first viewport includes primary action and scene; mobile scene starts by document y≤650.
- FPT/HPG/VCB work by pointer, keyboard and touch; content and scene presentation agree. Theme switch retains selection. HTML controls and CTA work without WebGL.
- Learning, generic BCTC overview, onboarding/pricing, registration and section anchors retain actual public destinations. Check auth return paths without altering real user data; distinguish public redirect/component evidence from real authenticated end-to-end sessions.
- One WebGL canvas. Default visible animation, pause/resume, reduced motion, offscreen/hidden suspension and repeated mount/unmount cleanup. Exercise no-WebGL/context-loss fallback and inspect console errors.
- Check existing scene budgets (DPR≤1.5, ≤40 draw calls, ≤30k triangles), record frame measurements and renderer environment; software-rendered checks do not certify physical phones.
- Scoped ESLint, project CSS validation and production build pass. Independent review has no unresolved acceptance blocker. Capture evidence and limits without claiming whole-product certification.

Planner was read-only: it supplied a proposal, not a repository edit or test result. Leader applied this adapted plan. Notion is unavailable; no Notion write is claimed.

## Historical reference and pre-goal status — LuxAlgo, 17 November 2026

**User-requested:** redesign the introductory homepage using <https://www.luxalgo.com/> as a reference. Inspected the live site with Playwright on 17 November 2026; the web-fetch tool returned HTTP 404, so findings below come from the rendered browser, not search snippets.

- The current first hero is a seasonal Black Friday campaign. Its promotions, countdown, guarantees, testimonials, customer counts and giant text over a space background do not belong in Northstar.
- The following product introduction uses a concise headline, two clearly ranked actions, a restrained fact strip, selectable product categories and a large interface preview. Later sections pair short feature explanations with substantial product demonstrations and generous whitespace.
- **Adaptation selected by leader under the implementation request:** retain Northstar's teal identity and shared light/dark themes; use a compact introduction beside the unobstructed existing Three.js observatory, move the fact strip below it, and replace repeated card grids with distinct learning/BCTC/AI product sections. Preserve all working callbacks and commercial data. Label hardcoded company figures as illustrative; the generic BCTC callback must have a generic label.
- **Acceptance:** 390/768/1440 widths without home-content overflow; mobile scene starts within 650px; accessible ticker selection updates visible content and scene; animation pause and reduced motion work; no-WebGL fallback preserves actions; navigation, learning, BCTC and onboarding retain destinations; both themes; scoped lint, CSS parsing and build plus integrated browser QA.
- **Current blocker:** retrying the Frontend specialist returned `Antigravity ACP does not offer model gemini-4-hydrogen-high`. User approval is pending to use the working Codex specialist or change Frontend's model. No provider/model was silently changed. This reference update is planning evidence, not implemented UI.
- Browser evidence: `../.playwright-mcp/page-2026-11-17T10-51-17-935Z.png` (campaign), `../.playwright-mcp/page-2026-11-17T10-52-33-569Z.png` (product introduction), `../.playwright-mcp/page-2026-11-17T10-52-51-137Z.png` (feature section), `../.playwright-mcp/page-2026-11-17T10-53-03-500Z.png` (current Northstar desktop baseline). These are local browser captures; there is no new production deployment or Notion write.

**Status, 17 November 2026: research complete; leader selected Direction A, “Market Observatory”, under the user's redesign request.** [x] Research and baseline browser QA; [x] standalone modular Three.js scene merged with 22/22 independent Chromium/SwiftShader checks; [x] scoped ESLint, 74-file CSS syntax check and main-app build; [ ] homepage composition/integration and mobile nav fixes; [ ] integrated browser QA and reviewer signoff. Frontend delegation failed because its configured model was unavailable; the user has an unanswered choice to allow the working Codex agent or change Frontend's model. Reviewer delegation also failed due unsupported ACP read-only mode. Do not treat scene-only QA as completed homepage work. The preexisting four UI files remain unchanged. Root's post-merge standalone browser rerun was blocked by sandbox EPERM on localhost binding. Evidence: `output/qa/home-scene-independent/qa-report.json`; scene integration is `./scene/HomeMarketScene.jsx`, default component with `activeTicker` prop and a parent with a definite height. Next: resolve the pending agent choice, design against the serving checkout's dirty source, integrate the scene, fix mobile navigation, and test the actual home page. Original research below records proposed interfaces, not the final implemented scene contract. No push/deploy performed; no Notion tools available.

## 1. Current product and the actual problem

- **Product breadth:** market observation, watchlists, BCTC, news, learning and simulation already belong together (`PRODUCT.md:11`). The current dirty homepage concentrates on education: 42 lessons, VN30 examples, Socratic AI and A4 notes (`frontend/src/features/home/pages/HomePage.jsx:30`, `:77`). Treat those as existing copy, not independently verified capability/count claims.
- **Observed desktop:** public home at `http://localhost:8000/` has a long headline, four proof boxes, four metric boxes and a surrounding showcase; no canvas. Repeated rounded containers compete with the subject. The 104px top padding delays useful content (`home.css:6`); the 50/50 hero and repeated grids produce a generic promotional layout (`home.css:19`, `:36`, `:53`, `:69`). This is a design diagnosis, not user-research evidence.
- **Observed mobile, 390×844:** first CTA begins at y≈470; the useful company showcase begins at y≈935, below the first screen. Four stacked proof boxes cause the delay. The existing navigation also clips its rightmost items; record this as a separate shell issue rather than silently expanding home scope.
- **Truth boundary:** FPT/HPG/VCB metrics are hardcoded examples (`HomePage.jsx:12`), not a live feed. The BCTC CTA currently opens `overview`, regardless of selected ticker (`HomePage.jsx:68`). Do not promise ticker-specific navigation, live flows, correlations or returns that this interface does not provide.
- **Visual authority:** shared light/dark behavior is a confirmed requirement (`PRODUCT.md:29`). `DESIGN.md:3` identifies itself as a Revolut reference, with oversized marketing typography (`:394`), not an override of this brief's compact viewport/no-headline-overlay requirement. Use existing application tokens; do not import Revolut typography or rewrite global design files.

**Working ICP / wedge, inferred from existing product:** Vietnamese self-directed investors and finance learners who need to connect market context to company evidence and a practical learning task. The home should let them understand that connection and enter an existing workspace quickly. This is a positioning hypothesis, not validated demand or a competitor capability gap.

**Commercial scope:** preserve the current free/Pro/semester presentation and existing onboarding callback. Prices and allowances in `HomeSparkleSections.jsx:17` are implementation copy, not a verified billing contract. No new pricing, entitlement, checkout or monetization work. Competitor pricing was deliberately not researched for this visual redesign.

## 2. Primary-site observations and what to borrow

Inspected live public pages with Playwright: navigation, rendered screenshots and DOM content. Web search endpoint returned HTTP 404; browser inspection supplied the primary evidence. No logged-in competitor apps were tested and no claim is made about their underlying 3D libraries.

- **[Linear](https://linear.app/):** near-black surface, restrained hairlines, sparse navigation, large product interface preview followed by named workflow stages. Its current page presents a product-development system for teams and agents. **Borrow:** low-noise surfaces and an actual product story. **Adapt:** Northstar needs a much shorter introductory band; copying Linear's large headline would postpone the requested scene. Screenshot: `../.playwright-mcp/page-2026-11-17T10-16-27-934Z.png`; DOM snapshot: `../.playwright-mcp/page-2026-11-17T10-16-11-020Z.yml`.
- **[Stripe](https://stripe.com/):** pale background, a vivid sculptural color ribbon, large introductory text and specific financial-product demonstrations below. Two canvas elements were present; that does not establish Three.js usage. **Borrow:** one recognizable visual object and a deliberate contrast between expressive imagery and practical examples. **Adapt:** keep Northstar's object in its own viewport; Stripe's text/image overlap conflicts with this brief. Screenshot: `../.playwright-mcp/page-2026-11-17T10-17-01-323Z.png`; snapshot: `../.playwright-mcp/page-2026-11-17T10-16-47-282Z.yml`.
- **[Koyfin](https://www.koyfin.com/):** explicitly addresses advisors/investors, describes research/portfolio/report workflows and displays its dense financial interface. The page names dashboards, financial analysis, graphing, screening and macro dashboards. **Borrow:** recognizable financial work, clear task names and readable data evidence. **Adapt:** avoid its oversized centered introduction and do not imply Northstar has Koyfin's data coverage or advisor reporting. Screenshot: `../.playwright-mcp/page-2026-11-17T10-17-40-265Z.png`; snapshot: `../.playwright-mcp/page-2026-11-17T10-17-04-526Z.yml`.

**Concrete opportunity:** make the connection among Northstar's existing workspaces visible, while reducing the time/scroll needed to reach a useful example. The references establish design patterns, not proof of an unmet market need. Motion recommendations below are authored proposals; no competitor animation timing or performance was measured.

## 3. Two concrete directions

### A — Market Observatory / Đài quan sát tài chính — recommended

- **Composition:** keep existing navigation; below it, a compact introduction and action dock occupies about 38% of desktop width, with an unobstructed Three.js stage occupying 62%, approximately 380–430px high. Maximum content width around 1280px, 24–32px gutters. No text across the scene. Use a 32–40px heading and 16px body text, existing sans font; mono only for short metadata/numbers.
- **Scene:** a shallow, perspective market constellation: several staggered sector clusters, distinct solid nodes, restrained connecting arcs and a softly lit reference plane. Three prominent FPT/HPG/VCB nodes tie it to the current company example. Use geometry, lighting, depth and occlusion; avoid a particle cloud or a decorative rotating globe. Edges represent an **illustrative research structure**, not measured market correlations or capital flows; label this beside the viewport.
- **Interaction:** selecting a company in HTML highlights its node and incident illustrative edges, with a short camera settle; optional pointer node selection mirrors the same state. Keep ticker buttons, metrics and explanation in HTML outside the viewport. The existing four facts become a quiet compact strip after the scene; preserve the curriculum, workflow and price content below with fewer competing boxes.
- **Mobile:** introduction and primary action first, then a 240–280px scene, then company facts; move the proof strip below the scene. Aim for the scene's start within the first 650px at 390×844. Compact edge controls only: pause/resume, reset, caption. Keep the central subject clear.
- **Why this wins:** distinctive financial identity, useful company selection and a direct bridge between product breadth and the current learning/BCTC entry points. It adds the requested memorable 3D object without turning the home into a full market terminal. Main risk: an abstract network can imply financial relationships; explicit illustrative semantics and restrained labels are mandatory.

### B — Research Desk / Bàn nghiên cứu

- **Composition:** a structured two-column workbench: about 58% for the selected company, its metrics and Socratic prompt; about 42% for a 300–360px Three.js object. A narrow workflow rail below leads from learning to BCTC and notes. Same typography/theme tokens, less atmospheric contrast.
- **Scene:** three separate 3D document slabs representing balance sheet, income statement and cash flow, linked to a small company/sector network. Selecting a company subtly reorients the stack and changes the external HTML example; no text baked into textures, no fake charts.
- **Motion:** a short 250–350ms selection transition and a very small idle lighting/object movement; reduced-motion mode shows a composed still. Mobile keeps the company example before the smaller model.
- **Trade-off:** strongest match for today's educational copy and easiest to read; weaker expression of the broader financial-intelligence product and less satisfying for the explicitly requested immersive network. Choose this if the parent confirms that the home should focus exclusively on education.

## 4. Motion, scope and success criteria

**Motion thesis for A:** show focus moving through a research network. Default `running=true` while visible; slow, bounded orbital movement (roughly 0.01 rad/s) establishes depth. Company selection settles over 250–350ms. Buttons use 120–160ms feedback. No price count-up, flickering market values, automatic ticker selection, scroll hijacking or repeated section-reveal choreography.

- Stop nonessential loops offscreen/hidden; pause control is always available. Reduced motion disables idle orbit, camera travel and pointer parallax, retaining immediate selection/highlight feedback. Start with a useful static composition, not an empty scene awaiting animation.
- **Must ship:** one real WebGL scene, readable HTML example/control dock, current callbacks/auth behavior, light/dark support, keyboard equivalence, responsive layout, loading/error/no-WebGL fallback and teardown.
- **Non-goals:** new feeds or correlation engine, a 3D replacement for the heatmap, auth/router changes, new charts, new pricing/claims, R3F/WebGPU migration, postprocessing stack, asset downloads or a global navigation redesign.
- **Acceptance targets, not measured outcomes:** first action plus scene visible on 1440×900 and 1280×800; scene begins by y≤650 at 390×844; zero home-content horizontal overflow at 390 and 768 widths. Every retained CTA reaches its previous destination. Selection works using keyboard, pointer and touch without needing the canvas.
- **Performance target:** one canvas; DPR cap 1.5; start with ≤40 draw calls and ≤30k triangles, no bloom/shadow render passes. In a recorded 10-second visible run, target median frame interval ≤33ms on the test machine, report hardware/browser and misses. These are starting budgets, not evidence of mobile-device performance. Mount/unmount five times without accumulating canvases, listeners or active loops.
- **Validation of product value:** quick observation task: a user identifies the selected example and opens Learning or BCTC without a hint. Record completion and time; do not invent conversion/retention gains or add analytics infrastructure for this task.

## 5. Recommended interface and file ownership

**Frontend owner:** `frontend/src/features/home/pages/HomePage.jsx`, `HomeSparkleSections.jsx`, `home.css`. Own layout, all readable content, ticker controls, source/disclosure text, existing CTA callbacks, loading fallback, and shared theme/reduced-motion values. These files are already dirty in the serving checkout: inspect the current diff and integrate, never reset or replace from this worktree's older source. Keep `ConnectedWorkspaceNav.jsx` out of scope unless the parent separately assigns its existing mobile issue.

**Coder owner:** new isolated `frontend/src/features/home/components/MarketNetworkScene.jsx` and `frontend/src/features/home/scene/{state,world,cameras,interaction,main}.js`. `state` holds shared scene state; `world` builds geometry/materials/lights; `cameras` handles framing; `interaction` handles picking; `main` owns renderer/lifecycle. The React wrapper connects lifecycle and resize; no fetching, auth or routing inside the engine. Implement one complete responsibility per file, rather than placing the entire scene inside the page.

**Public component contract (proposal):** `MarketNetworkScene({ nodes, edges, activeNodeId, theme, reducedMotion, running = true, onSelectNode, onStatusChange, className })`.

- Nodes: stable `id`, display label, category and deterministic position; edges: `source`, `target`, explicitly `kind: 'illustrative'`. No unproven numerical edge weights. Parent owns selection; canvas and HTML changes use the same callback. No session/token props.
- Status callback: `ready | unsupported | error`; parent keeps meaningful HTML visible in all three states. Handle renderer startup failure and `webglcontextlost`, not just feature detection.
- Engine entry: `createMarketScene(host, options)` returns `setSelection`, `setTheme`, `setMotion`, `resize`, `dispose`. Theme and selection update existing objects, without rebuilding the renderer. Wrapper disposes observers, input handlers, animation loop, geometries/materials and renderer on unmount.
- Lazy-load the wrapper/engine and reuse the existing Three.js chunk. No CDN import, new package or React Three Fiber required. The visual must be genuine Three.js/WebGL, not a flat canvas substitute.

**Tester owner:** isolated browser verification, screenshots at 1440×900, 1280×800, 768×1024 and 390×844, both themes, reduced motion, no-WebGL/context-loss, keyboard/touch, public CTA/auth redirect and authenticated destination tests using approved QA auth. Test selection and lifecycle through UI/component behavior, not source-string checks. Preserve user data and existing staging.

**Reviewer owner:** independent final diff/behavior review: product truth, action parity, source labeling, cleanup, theme consistency, mobile reading order and whether the 3D subject remains unobstructed. Record remaining findings rather than equating a screenshot or build with full acceptance.

**Sequence:** parent selects direction/contracts → frontend composition and coder scene can proceed with separate file ownership → integrate → targeted behavioral tests plus `npm run lint`, `npm run lint:css`, `npm run build -- --emptyOutDir false` from `frontend/` → tester browser matrix → reviewer. Inspect available home tests before selecting a filter; do not claim unrelated tests prove this change.

## 6. Serving mechanism — important for implementation

`localhost:8000` is **Docker/Uvicorn serving a Vite production build**, not Vite HMR. Read-only `docker ps`/`docker inspect` verified `duanagenttaichinh-app-1` publishes 8000 and 8080; `duanagenttaichinh-frontend-1` already runs `npm run build -- --watch` after its startup install.

- Real bind mount source is `/Users/mac/Documents/Dự án Agent Tài chính/frontend` (Docker reports its Unicode-decomposed equivalent); output `frontend/dist` is mounted into the app. `docker-compose.override.yml:15` defines the frontend watcher and `:21` its command. **This research worktree is not the served checkout.** Changes here will not automatically appear at localhost:8000.
- FastAPI mounts `/assets` from `settings.frontend_dist` (`src/risk_dashboard/app/bootstrap/app_factory.py:58`). `_dashboard_html` reads its `index.html` and adds timestamp query parameters (`src/risk_dashboard/modules/system_surface/api/public.py:32`); public route aliases start at `:141`. The observed entry was `/assets/index-CDLn7B-o.js?v=…`.
- Existing callbacks pass through `AppShellRoutes.jsx:111`; protected navigation and post-auth return are owned by `AppShell.jsx:75`, `:94`, `:124`. Reuse them. Vite already separates `vendor-three` (`frontend/vite.config.js:13`). Reuse the running watcher or approved isolated QA setup; do not restart/install/deploy just to inspect this proposal.

## 7. Skill availability

- **Installed and read:** `/Users/mac/Library/Application Support/Agent VS Code/User/globalStorage/agent-team.agent-team/skills/threejs-fundamentals/SKILL.md`. Line 8 targets **r186**, while Northstar's lockfile and host installation are **0.185.1** (`frontend/package-lock.json:2818`, `frontend/package.json:24`). Use only APIs supported by the installed version; do not copy version-specific disposal/timer examples blindly or upgrade as part of this redesign.
- Same exact parent directory also contains `threejs-performance`, `threejs-animation`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-interaction`, `threejs-shaders`, `threejs-textures`, `threejs-loaders`, `threejs-postprocessing`, `threejs-react-three-fiber`, and `threejs-asset-pipeline`, each with `SKILL.md`. Found by filename search; these sibling skill bodies were not read.
- Read `brainstorming` and `product-strategy-research` through the IDE catalog; read `.agents/skills/impeccable/SKILL.md`, its new-work/motion guidance and the serving checkout's `.agents/skills/frontend-design/SKILL.md`. `impeccable context --target frontend/src/features/home/pages/HomePage.jsx` succeeded with downloads disabled. Hallmark was skimmed for relevant guidance, not run as a full audit. This delegated brief supplies direction constraints; no additional interview, child agent, canvas artifact or implementation is part of this handoff.

## 8. Evidence, revision and limits

- Checked both checkouts at HEAD `6e7930a6c9d01b351cff5bda555c1335484d5eae`. Worktree was initially clean; serving checkout has pre-existing changes to `.codex/config.toml`, HomePage, HomeSparkleSections, home.css and ConnectedWorkspaceNav, plus untracked skills. None were edited. SHA-256 of `git diff --` the four UI files: `499574256766103e40902204a0dd1bcc75666b311a2ab68bc3b6a0d38f8c279a`.
- All source line references above refer to the **serving checkout**, not this potentially older worktree. Read memory index and relevant theme/reader-3D histories; checked current source rather than treating memories as current runtime proof.
- CodeGraph MCP returned “off”. `python3 scripts/codegraph_explore.py HomePage` exited 0 but pointed at obsolete `frontend/src/pages/core/HomePage.jsx`; current files/routes were then verified directly. No reindex performed.
- Browser evidence: home desktop `../.playwright-mcp/page-2026-11-17T10-15-29-538Z.png`; mobile `../.playwright-mcp/page-2026-11-17T10-18-07-495Z.png`. Home console retrieval reported zero errors. Three.js availability does not imply it was running: the current home has **zero canvas elements**.
- Commands completed: `git status --short`, `git rev-parse HEAD`, targeted `rg`, CodeGraph fallback, read-only Docker inspection, skill context loader, browser navigation/evaluation/screenshots. An exploratory `rg` against guessed compose/route filenames exited 2; actual compose override and route sources were subsequently found and read. This was missing-path discovery, not an application failure.
- No build/tests, authenticated workflow tests, financial-source verification or performance benchmark were run for this documentation-only assignment. Notion tools were not available; this research has **not been saved to Notion**. The durable deliverable is this plan; browser captures are supplementary local evidence.
- Next action: parent chooses A/B, confirms shared component contract and assigns the named owners. The scoped research is complete; implementation and its acceptance remain future work.
