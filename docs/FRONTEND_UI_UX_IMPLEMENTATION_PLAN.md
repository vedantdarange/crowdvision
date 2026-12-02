# CrowdVision UI/UX Implementation Plan

Use this document as an instruction prompt for an AI coding agent. Implement the phases below in the existing repository, then validate the completed work.

## Objective and scope

Upgrade every existing frontend page with consistent components, clear state feedback, restrained animation, and polished interactions. Preserve the frosted lavender design language and the seriousness of a real-time crowd safety platform.

Before editing, inspect repository instructions, current source, package versions, routes, branch, and Git status. Preserve unrelated changes.

- Work within `frontend/` and update `STATUS_FRONTEND.md`.
- Create `fe/f10-ui-ux-polish` unless instructed otherwise; if it already exists, inspect it before choosing whether to reuse it.
- Preserve authentication, permissions, backend contracts, realtime behavior, reporting, camera capture, and detection.
- Do not modify `backend/` or `contract/`.
- Do not commit or push unless explicitly requested.
- Do not invent measurements, history, progress percentages, capacity, safety scores, or unsupported actions.
- Keep existing functionality available throughout implementation.

Inspect each referenced component's current source, dependencies, and license before adoption. Adapt visual behavior to CrowdVision rather than importing showcase layouts wholesale. The research recommendations are source-level assessments, not proof that every external component has been tested with this checkout.

## Existing stack and adoption strategy

The researched frontend uses React 19, TypeScript, Vite, Tailwind 4, shadcn/Radix, Sonner, Recharts, MapLibre, Lucide, React Hook Form, Zod, TanStack Query, and Zustand. Confirm installed versions before implementation.

- Build on existing dependencies first.
- Choose Radix variants of shadcn components to match the current application.
- Reuse Lucide rather than adding another icon library.
- Add at most one general animation engine: `motion`.
- Prefer CSS or existing Radix transitions when they are sufficient.
- Do not migrate the application to HeroUI or another complete design system.
- Do not add virtualization for small paginated tables.
- Preserve accessible dialog, sheet, focus, and keyboard behavior when adapting visual examples.
- Choose one animated-number implementation at most.

### Licensing checkpoints

Verify exact versions and copied files; preserve required notices.

| Library | Adoption guidance | License source |
| --- | --- | --- |
| shadcn/ui | Primary component foundation; select Radix variants. | [MIT license](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) |
| Motion | Core animation only where justified; premium examples have separate terms. | [Repository](https://github.com/motiondivision/motion) |
| Motion Primitives | Selectively adapt source; verify React 19 typing and handler composition. | [Repository](https://github.com/ibelick/motion-primitives) |
| React Bits | MIT plus Commons Clause; inspect restrictions before copying. | [License](https://raw.githubusercontent.com/DavidHDev/react-bits/main/LICENSE.md) |
| Magic UI | Open-source components are MIT; paid templates are separate. | [License](https://github.com/magicuidesign/magicui/blob/main/LICENSE.md) |
| Aceternity UI | Resolve selected item's terms; use as a design reference when licensing is unclear. | [License](https://ui.aceternity.com/licence) |
| HeroUI | Current v3 research identified Apache-2.0; Pro is separate. Prefer pattern references over a second design system. | [v3 license](https://raw.githubusercontent.com/heroui-inc/heroui/v3/LICENSE) |
| 21st.dev | Verify each author's component license and source independently. | [Terms](https://21st.dev/terms) |
| NumberFlow | Optional slow aggregate transitions only. | [Repository](https://github.com/barvian/number-flow) |
| react-resizable-panels | Optional desktop workspace split; verify pinned API and peer dependencies. | [Repository](https://github.com/bvaughn/react-resizable-panels) |
| TanStack Table | Optional shared table behavior; verify current major version and recipe compatibility. | [Repository](https://github.com/TanStack/table) |

Do not install all referenced libraries. Several links are alternative implementations or visual references for behavior that can be built using the existing stack.

## Phase 1 — Design system and shared components

Inspect `src/index.css`, `src/app/layouts/shell.css`, `src/app/layouts/frost.css`, `src/app/layouts/AppShell.tsx`, `src/components/ui/`, and `src/components/status/`.

Implement:

1. Consolidate surface, border, shadow, typography, spacing, radius, and motion tokens. Reduce conflicting global overrides.
2. Preserve lavender surfaces and deep ink actions. Keep safety colors semantically distinct.
3. Define surface levels: application background, glass panel, inset content, overlay, and solid operational surface.
4. Keep maps, video, charts, and dense tables readable without excessive blur.
5. Improve small labels, timestamps, and mobile navigation text. Preserve touch targets of at least 44px.
6. Standardize button hover, press, disabled, pending, success, and error states.
7. Keep focus rings visible in both themes.
8. Preserve CSS reduced-motion handling and extend it to JavaScript animations.

References:

- [Radix color scale roles](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)
- [Motion accessibility](https://motion.dev/docs/react-accessibility)
- [Motion bundle-size guidance](https://motion.dev/docs/react-reduce-bundle-size)
- [Motion installation and Vite compatibility](https://motion.dev/docs/react-installation)
- [Lucide accessibility guidance](https://lucide.dev/guide/advanced/accessibility)

Acceptance: light and dark modes have consistent surfaces, readable text, visible focus, and distinct semantic safety colors.

## Phase 2 — Loading, empty, error, stale, and notification states

Inspect `EmptyState.tsx`, `ErrorFallback.tsx`, `SuspenseBoundary.tsx`, router `RouteLoading`, `app/providers.tsx`, `RealtimeProvider.tsx`, and `AlertCenter.tsx`.

Implement:

1. Replace generic loading blocks with page-shaped skeletons: map/list, camera/controls, table rows, analytics cards/charts, and form sections.
2. Distinguish no activity, no matching filters, not configured, loading, request failure, stale data, and offline states.
3. Give each empty/error state a relevant icon, concise explanation, and appropriate recovery action.
4. Preserve the matching reconnecting banner and actual connection behavior.
5. Keep last-known readings visible when stale, explicitly identified as stale. Do not imply that stale SAFE readings are current.
6. Standardize transactional Sonner notifications. Update one toast by ID through pending/success/error.
7. Keep unresolved CRITICAL/SOS notifications in persistent alert UI.
8. Prevent notifications from obscuring mobile navigation or important controls.
9. Show success only after acknowledgment of the operation.

References:

- [shadcn Empty](https://ui.shadcn.com/docs/components/radix/empty)
- [shadcn Skeleton](https://ui.shadcn.com/docs/components/radix/skeleton)
- [shadcn Alert](https://ui.shadcn.com/docs/components/radix/alert)
- [Sonner gallery](https://sonner.emilkowal.ski/)
- [shadcn Sonner](https://ui.shadcn.com/docs/components/radix/sonner)
- [Radix Progress](https://www.radix-ui.com/primitives/docs/components/progress)

Acceptance: production routes have appropriate loading, empty, error, and stale handling without invented data or misleading success states.

## Phase 3 — Navigation, tooltips, and restrained motion

Implement:

1. Improve parent-navigation highlighting on nested routes.
2. Preserve role-aware navigation, workspace switching, sidebar persistence, and mobile navigation.
3. Add a subtle selected-tab/navigation indicator driven by actual route or selection state.
4. Smooth sidebar label transitions without hover-to-expand behavior.
5. Replace bespoke timestamp popups with the existing Radix Tooltip wrapper.
6. Use a sensible tooltip delay; support keyboard focus and Escape dismissal.
7. Use short expansion/crossfade transitions for filters and secondary panels.
8. Preserve focus and scroll position during transitions.
9. Never remount video, maps, or live subscriptions merely to animate navigation.

References:

- [Motion Primitives Animated Background](https://motion-primitives.com/docs/animated-background)
- [Motion Primitives Transition Panel](https://motion-primitives.com/docs/transition-panel)
- [Motion layout and shared-element animations](https://motion.dev/docs/react-layout-animations)
- [Radix Tooltip](https://www.radix-ui.com/primitives/docs/components/tooltip)
- [Radix Toggle Group](https://www.radix-ui.com/primitives/docs/components/toggle-group)
- [Aceternity Sidebar](https://ui.aceternity.com/components/sidebar)
- [Magic UI Blur Fade](https://magicui.design/docs/components/blur-fade)

Adaptation rules:

- Animated wrappers must not overwrite `NavLink` handlers or semantics.
- Target 120–180ms for controls and 180–240ms for panels; tune against actual usability.
- Prefer opacity and small transforms. Avoid animated blur over operational content.
- Critical content appears immediately.
- Any stagger is short and limited to noncritical content.
- Shared-element transitions must not duplicate live maps, videos, or emergency controls.

## Phase 4 — Public pages

### `/` — Public overview

Enhance `PublicPages.tsx` and `ZoneMap.tsx`:

- Coordinate map selection with list selection.
- Add hover/focus feedback and a clear selected-zone outline.
- Show freshness adjacent to readings.
- Improve mobile zone-panel expansion, scrolling, and close affordance.
- Keep the keyboard-accessible zone list available when the map fails.
- Add subtle hover depth to the two quick-action cards.
- Optionally animate slow aggregate totals; never animate active risk or density readings.

References:

- [MapLibre feature-state hover](https://maplibre.org/maplibre-gl-js/docs/examples/create-a-hover-effect/)
- [MapLibre click popup](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-popup-on-click/)
- [React Bits Spotlight Card](https://reactbits.dev/components/spotlight-card)
- [NumberFlow](https://number-flow.barvian.me/)

Limit Spotlight behavior to a few noncritical cards. Maintain an independent keyboard focus outline and static touch behavior. Do not add perpetual pulsing markers.

### `/zones/:id`

- Create a dominant current-reading card.
- Group level, metric, trend, freshness, and stale state.
- Present nearby alternatives as compact cards using only available data.
- Keep advisory severity and guidance visible.

### `/advisories`

- Standardize severity, title, body, scope, and available timestamps.
- Display expiry only where supplied.
- Provide a contextual empty state.
- Do not delay urgent advisories for animation.

### `/help`

- Refine emergency contact rows, medical points, exits, and privacy panels.
- Preserve working `tel:` links.
- Keep emergency information immediately visible.
- Use static visual hierarchy rather than decorative animation.

Optional reference: [Magic UI Dot Pattern](https://magicui.design/docs/components/dot-pattern). If used, prefer a sparse static CSS/SVG pattern only in noncritical empty space.

## Phase 5 — Authentication and citizen reports

### `/login` and `/register`

- Standardize fields, helper text, validation, and server errors.
- Improve password visibility control.
- Keep submit-button width stable during pending states.
- Add clear session-restoration feedback.
- Preserve autocomplete and redirect behavior.

References:

- [shadcn Field](https://ui.shadcn.com/docs/components/radix/field)
- [Aceternity Stateful Button](https://ui.aceternity.com/components/stateful-button)

Borrow the stateful-button pattern into the existing Button; actual mutation state controls feedback, never a demonstration timer.

### `/report/crowd`

- Add a compact Location → Photo → Review orientation cue.
- Keep completed sections revisitable and preserve entered values.
- Improve camera/gallery selection, file details, preview, removal, and retry.
- Keep the privacy notice close to photo selection.
- Show truthful preparation/upload/counting stages.
- Use indeterminate progress when measured progress is unavailable.
- Preserve downscaling, validation, GPS handling, and preview cleanup.

References:

- [Aceternity File Upload](https://ui.aceternity.com/components/file-upload)
- [21st.dev Stepper by cnippet](https://21st.dev/@cnippet-dev/components/stepper)
- [HeroUI ProgressBar](https://heroui.com/en/docs/react/components/progress-bar)
- [Radix Progress](https://www.radix-ui.com/primitives/docs/components/progress)

Prefer adapting the upload appearance around the existing native input. Do not add dropzone, Motion, or another icon set unless necessary.

### `/report/sos`

- Preserve the direct emergency-type, location, optional-note, confirmation, and result flow.
- Improve hierarchy and actionable validation.
- Keep pending and successful submission states explicit.
- Preserve focus restoration.
- Do not add a stepper, countdown, theatrical animation, or delayed confirmation.

### `/my-reports`

- Improve report type/status hierarchy.
- Group location, reference, and time.
- Add expandable responder notes.
- Add copy-reference feedback.
- Use clear empty and error states.

References:

- [Aceternity Expandable Card](https://ui.aceternity.com/components/expandable-card)
- [Radix Collapsible](https://www.radix-ui.com/primitives/docs/components/collapsible)
- [Motion Primitives Text Morph](https://motion-primitives.com/docs/text-morph)

Use Radix for accessibility. Restrict text morphing to noncritical feedback such as “Copy” → “Copied.”

## Phase 6 — Police operations

### `/police`

- Establish hierarchy: emergencies, venue map, zone cards, source health.
- Give each zone card one dominant metric with thresholds, trend, freshness, and source availability.
- Add a compact threshold meter using actual configured thresholds.
- Keep exact values immediately readable.
- Separate “no sources configured” from “all sources offline.”

References:

- [HeroUI Meter](https://heroui.com/en/docs/react/components/meter)
- [Magic UI Animated Circular Progress Bar](https://magicui.design/docs/components/animated-circular-progress-bar)

Use meter semantics for a bounded measurement and progress semantics for a task. Never invent capacity or safety percentages. For source coverage, show numerator/denominator and handle zero configured sources.

### `/police/alerts`

- Improve filter grouping, active-filter chips, and Reset.
- Preserve server pagination and mobile cards.
- Keep rows stable during reading and interaction.
- Announce new alerts without delaying critical visibility.
- Standardize primary and secondary row actions.
- Retain deliberate resolution confirmation.

Reference: [shadcn Data Table](https://ui.shadcn.com/docs/components/radix/data-table).

Adopt a table abstraction only if shared sorting, column visibility, and filters justify it. Verify current TanStack version and recipe compatibility.

### `/police/alerts/:id`

- Improve the summary using compact definition lists.
- Build a semantic vertical event timeline with icon, actor, time, and note.
- Expand long notes without obscuring important state.
- Add copy-reference feedback and absolute-time tooltips.
- Render only recorded events.

References:

- [Aceternity Timeline](https://ui.aceternity.com/components/timeline)
- [Radix Collapsible](https://www.radix-ui.com/primitives/docs/components/collapsible)

### `/police/zones/:id`

- Replace old teal chart values with current theme tokens.
- Improve axis and threshold-label readability.
- Add subtle warning/critical threshold regions and clear legends.
- Preserve missing-data gaps and bounded history.
- Show freshness near the current metric.
- Keep live sample interpolation disabled.

References:

- [Recharts API: ReferenceArea, ReferenceLine, Tooltip](https://recharts.github.io/en-US/api/)
- [Radix Toggle Group](https://www.radix-ui.com/primitives/docs/components/toggle-group)

### `/police/monitor`

- Separate setup, live frame, and diagnostics.
- Preserve memoized HUD and overlay boundaries.
- Keep source, stream state, and last-result time visible.
- Place secondary diagnostics in a collapsible panel.
- Improve empty, paused, disconnected, busy, and failed-camera states.
- Consider a resizable desktop feed/control split with minimum sizes and reset.
- Retain a stacked mobile layout.
- Never remount the stream or animate telemetry values.
- Notify MapLibre of container-size changes where applicable.

References:

- [shadcn Resizable](https://ui.shadcn.com/docs/components/radix/resizable)
- [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels)
- [Radix Collapsible](https://www.radix-ui.com/primitives/docs/components/collapsible)
- [shadcn Combobox](https://ui.shadcn.com/docs/components/radix/combobox)

### `/police/reports`

- Coordinate selected report, map location, and summary.
- Improve desktop list/detail layout and mobile detail access.
- Keep SOS status explicit.
- Preserve focused-report behavior and filter semantics.
- Do not automatically scroll or reorder content during review.

### `/police/advisories`

- Add a live preview using the actual public advisory card.
- Show scope and expiry summary.
- Add character counts and consistent validation.
- Preserve server-confirmed submission and retraction.

### `/police/monitor-dev`

Reuse shared states and controls, but keep the development harness functional and lightweight.

## Phase 7 — Administration

### `/admin/zones`, `/admin/zones/new`, `/admin/zones/:id/edit`

- Improve map/property layout.
- Add clear geometry validity and available area feedback.
- Keep errors near relevant controls.
- Add a dirty-state save bar that does not obscure map tools.
- Preserve map and form state during layout changes.

### `/admin/sources`

- Distinguish configured active state, online health, and freshness.
- Improve zone/source search when lists are long.
- Keep short enum controls simple.
- Standardize creation, editing, validation, and mutation feedback.

### `/admin/users`

- Improve staff creation layout.
- Make role changes explicit and clearly confirmed where appropriate.
- Provide consistent pending, success, and error feedback.
- Preserve authorization rules.

### `/admin/settings`

- Add section navigation.
- Group related thresholds.
- Add a dirty-state save bar.
- Keep validation errors visible, including within expandable sections.
- Preserve validation and save semantics.

### `/admin/analytics`

- Improve KPI hierarchy.
- Convert reports-by-status into labeled horizontal bars.
- Improve peak-hour rows using supplied data only.
- Keep textual equivalents for charts.
- Animate aggregates only after deliberate range changes.
- Preserve no-data and export feedback.
- Do not manufacture sparklines, comparison percentages, or full hourly heatmaps without the required data.

References:

- [Recharts BarChart example](https://recharts.github.io/en-US/examples/SimpleBarChart/)
- [NumberFlow](https://number-flow.barvian.me/)
- [Magic UI Number Ticker](https://magicui.design/docs/components/number-ticker)

Choose one number-animation approach at most. Do not animate raw operational telemetry.

### `/admin/audit`

- Replace raw action identifiers with readable labels.
- Improve actor/entity cells and supported links.
- Add copy-reference feedback.
- Present structured details in a disclosure or panel.
- Retain raw details as a secondary inspection option.
- Preserve server filtering and pagination.

References:

- [shadcn Data Table](https://ui.shadcn.com/docs/components/radix/data-table)
- [TanStack Table React examples](https://tanstack.com/table/latest/docs/framework/react/examples)
- [Radix Collapsible](https://www.radix-ui.com/primitives/docs/components/collapsible)

### Forbidden and missing-page routes

Use the shared contextual empty/error composition with a clear explanation and valid return destination.

## Phase 8 — Performance, accessibility, and validation

Validate incrementally after each meaningful group of changes.

Required behavior:

- Keyboard access and visible focus.
- Correct dialog focus trapping and restoration.
- Reduced-motion support for CSS and JavaScript.
- Readable light/dark contrast, including translucent surfaces.
- No horizontal page overflow at mobile widths.
- No notification overlap with navigation or emergency actions.
- No websocket subscription or request changes caused solely by animation.
- No map/video remount during panel resize.
- No delayed CRITICAL/SOS visibility.
- No falsely animated measurement values.
- No fake progress percentages or fabricated analytics.
- No excessive blur layers or continuous effects on operational screens.

Run from `frontend/`:

```text
npm.cmd run format:check
npm.cmd run lint
node scripts/report-contrast.mjs
npm.cmd test
npm.cmd run build
```

Extend tests where behavior changes meaningfully: filter reset, field errors, navigation state, copy feedback, disclosure focus, stale readings, and mutation feedback. Do not weaken tests to hide regressions.

Inspect desktop and mobile layouts, both themes, and reduced-motion mode. Exercise representative loading, empty, error, stale, offline, pending, and success states. Report browser or backend verification limits honestly.

Measure production bundle changes if dependencies are added. Check camera and map responsiveness under realistic live updates before accepting new animation. Do not treat library size claims as measured application cost.

## Delivery requirements

Provide:

1. Page-by-page implementation summary.
2. Adopted components and direct source links.
3. New dependencies and retained license notices.
4. Actual validation results.
5. Performance and accessibility observations.
6. Any deferred improvement and its concrete reason.
7. Updated `STATUS_FRONTEND.md`.
8. Final `git status` showing the scope of changes.

Implement in these phases, keeping the application usable and reviewable after each phase. This is an implementation instruction: execute the changes and validation rather than returning another plan.
