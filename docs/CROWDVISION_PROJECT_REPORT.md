# CrowdVision: Real-Time Crowd Safety Monitoring and Response

**Comprehensive project report**  
**Prepared:** 1 December 2026  
**Project:** CrowdVision  
**Report basis:** Repository documentation, frontend routes, database model inventory, recorded evaluation results, saved application screenshots, and external publications from 2023 onward.

> Evidence boundary: this report documents the available implementation and previously recorded results. No application tests or benchmarks were rerun for this report. Planned improvements are identified separately. Screenshots were refreshed on 1 December 2026 from the current working frontend using an isolated mock server; they show demonstration data, not operational incidents.

## Table of contents

1. [Abstract](#1-abstract)
2. [Introduction and problem statement](#2-introduction-and-problem-statement)
3. [Objectives and scope](#3-objectives-and-scope)
4. [Recent literature and technical context](#4-recent-literature-and-technical-context)
5. [Users and functional requirements](#5-users-and-functional-requirements)
6. [System architecture](#6-system-architecture)
7. [Technology stack](#7-technology-stack)
8. [Detection, density and alert methodology](#8-detection-density-and-alert-methodology)
9. [Data model and interfaces](#9-data-model-and-interfaces)
10. [Frontend modules and page inventory](#10-frontend-modules-and-page-inventory)
11. [Application images](#11-application-images)
12. [UI/UX and accessibility](#12-uiux-and-accessibility)
13. [Security, privacy and operational safeguards](#13-security-privacy-and-operational-safeguards)
14. [Testing and recorded evaluation](#14-testing-and-recorded-evaluation)
15. [Deployment and operation](#15-deployment-and-operation)
16. [Limitations and risk assessment](#16-limitations-and-risk-assessment)
17. [Prioritized future enhancements](#17-prioritized-future-enhancements)
18. [Conclusion](#18-conclusion)
19. [References published after 2022](#19-references-published-after-2022)
20. [Project evidence and glossary](#20-project-evidence-and-glossary)

## List of figures

- Figure 1: Logical architecture and information flow.
- Figure 2: Updated public map and zone directory.
- Figure 3: Updated police operations dashboard.
- Figure 4: Updated police alert queue.
- Figure 5: Updated camera monitoring interface.
- Figure 6: Updated mobile crowd report form.
- Figure 7: Updated mobile SOS interface.
- Figure 8: Updated administrative zone editor.
- Figure 9: Updated administrative analytics interface.

## 1. Abstract

CrowdVision is a web application that combines camera-based person detection, zone-level occupancy assessment, real-time alerts, citizen reports, and police response workflows. Its purpose is to help operators identify changing crowd conditions and coordinate review and response through a shared interface. Citizens can consult public advisories and zone information, submit crowd photographs with location information, and send structured SOS reports. Police users monitor feeds, handle alerts, review reports, and publish advisories. Administrators configure zones, sources, users and operational settings.

The implementation combines a React and TypeScript progressive web application with a Flask REST API, Socket.IO updates, SQLite persistence and an isolated Ultralytics detection process. Temporal smoothing, hysteresis and debounce rules reduce unstable warning transitions. The interface uses a frosted lavender visual theme while retaining distinct semantic safety colors.

The recorded evaluation demonstrates functioning application workflows and low GPU in-process latency on a small sample. It also exposes substantial dense-crowd undercounting against supplied image labels, whose provenance remains unverified. Accordingly, the project should be described as a decision-support prototype requiring further validation, rather than a proven autonomous crowd-safety system.

**Keywords:** crowd monitoring, person detection, occupancy, density, real-time alerts, geospatial interface, progressive web application, human oversight.

## 2. Introduction and problem statement

Crowd conditions can change quickly around entrances, stages, exits and narrow circulation areas. Operators need to understand where observations originate, how recent they are, whether thresholds have been crossed, and which incidents still require action. Camera viewing alone does not provide a structured incident history, and separate citizen messages can be difficult to correlate with monitored zones.

CrowdVision brings these activities into a common workflow: observe a source, derive a count, evaluate the corresponding zone, issue a stateful alert, record an operator response, and communicate public advice. Its value lies in connecting detection to operational review rather than displaying a count alone.

Three distinctions guide the design:

- **Occupancy is not cumulative footfall.** The system counts detections in a processed frame; it does not count unique visitors over time.
- **Missing observations are not safe conditions.** An unavailable source must produce an explicit stale or no-data indication.
- **A detected threshold event is not a confirmed emergency.** Operator review and local procedures remain necessary.

## 3. Objectives and scope

### 3.1 Objectives

| Objective | Project mechanism | Evidence needed for acceptance |
|---|---|---|
| Provide current zone awareness | Live map, zone cards, count/density, trend and freshness | Consistent REST and socket state, visible stale status |
| Reduce unstable alerts | Rolling median, hysteresis, debounce and clear hold | Scenario tests and labeled field sequences |
| Support accountable response | Alert queue, lifecycle actions and event history | Legal transitions, conflict handling and persistent records |
| Incorporate citizen observations | Crowd photo/GPS reports and structured SOS | Submission, review and privacy verification |
| Support controlled administration | Zone polygons, sources, roles, settings and audit | Authorization checks and validated changes |
| Deliver usable interfaces | Responsive PWA, light/dark themes and accessible controls | Browser, keyboard, assistive-technology and device checks |

### 3.2 Implemented scope

The repository includes public, citizen, police and administrator experiences; browser webcam and video-file sources; server-side inference; zone history; alert handling; advisory management; report review; push integration; and evaluation scripts.

### 3.3 Boundaries

The inspected implementation does not establish validated crowd-crush prediction, identity recognition, cross-camera person re-identification, automatic evacuation routing, or guaranteed emergency-service dispatch. These capabilities must not be implied by interface wording. Multi-camera values are combined using a maximum rule, not summed into a venue-wide unique population.

## 4. Recent literature and technical context

All dated external references in this report were published after 2022. Research publications provide context and possible evaluation directions; their reported results are not CrowdVision results.

| Publication | Relevant idea | Relationship to CrowdVision |
|---|---|---|
| Terven and colleagues, YOLO architecture review, 2023 [R1] | Development and tradeoffs of real-time object detectors | Context for the existing bounding-box detection approach; does not establish the identity or training provenance of the local weights |
| Liang and colleagues, CrowdCLIP, CVPR 2023 [R2] | Crowd counting using a vision-language model without labeled training images in its proposed framework | A research alternative for studying counting beyond conventional person boxes |
| CLIP-EBC, initial preprint 2024 [R3] | Enhanced blockwise classification for crowd counting | Candidate comparison approach for dense scenes; not an installed project dependency |
| Curriculum for Crowd Counting, 2024 [R4] | Investigation of curriculum learning for density estimation | Reinforces the need to evaluate training strategies and scene difficulty explicitly |
| NIST AI RMF 1.0, 2023 [R5] | Structured management of AI risks | Basis for documenting uncertainty, evaluation gaps and human oversight |
| WCAG 2.2, 2023 [R6] | Accessibility requirements for web content | Basis for keyboard, focus, contrast and target-size review |
| React 19 release, 2024 [R7] | Modern React capabilities | Technical context for the frontend framework; does not mean every new API is used |
| Tailwind CSS v4.0 release, 2025 [R8] | CSS-first customization and modern styling capabilities | Context for the token-driven visual theme |

The project-specific research implication is to compare counting approaches on verified, representative footage. A model that performs well on a published dataset may behave differently with CrowdVision's camera angles, compression, sparse frame sampling and lighting.

## 5. Users and functional requirements

| Audience | Main tasks | Important UX requirement |
|---|---|---|
| Public visitor | Consult map, zones, advisories and help | Understand risk and freshness without technical knowledge |
| Authenticated citizen | Submit crowd reports, send SOS, view own reports | Clear location handling, short forms and unambiguous submission feedback |
| Police operator | Monitor sources, prioritize alerts, respond, review reports and broadcast | Stable information placement, visible urgency and traceable actions |
| Administrator | Configure geography, sources, roles and thresholds; inspect analytics/audit | Explicit validation and clear consequences of changes |

An alert workflow begins with a confirmed zone transition. Operators can acknowledge, respond and resolve, with events retained in a timeline. Citizen crowd reports follow a separate verification workflow and do not directly generate or escalate zone alerts. SOS categories include medical, crush risk, fire, lost child and other.

Non-functional requirements include responsive rendering, bounded live state, graceful disconnection recovery, authorization enforcement, accessible interaction, and separation of expensive inference from web request handling.

## 6. System architecture

```mermaid
flowchart TD
    A[Citizen / police / administrator browser] -->|REST API| B[Flask application]
    A <-->|Socket.IO events| B
    A -->|JPEG frames from webcam or video| B
    B -->|Bounded detection requests| C[Spawned detection worker]
    C --> D[Ultralytics person detection or fake detector]
    D -->|Boxes and raw counts| C
    C -->|Results| B
    B --> E[ZoneEngine: smoothing and level evaluation]
    E --> F[Alert lifecycle and realtime emitter]
    F --> B
    B <--> G[(SQLite / SQLAlchemy)]
    F --> H[Web Push notification queue]
    H --> I[Browser service worker]
```

*Figure 1. Logical architecture derived from the repository. The diagram is conceptual; it is not a network deployment measurement.*

The backend uses Flask-SocketIO in threading mode. A spawned subprocess isolates inference work and avoids sharing a CUDA runtime through an unsafe fork. A background loop handles time-dependent state and sampling. The frontend uses REST for durable resources and Socket.IO for live observations and event propagation.

Current runtime state, leases and queues are associated with one web process. Running multiple independent web workers would require architectural changes to coordinate that state. The documented topology therefore requires a single web worker.

## 7. Technology stack

| Layer | Technologies present in the repository | Responsibility |
|---|---|---|
| Frontend foundation | React 19, TypeScript, Vite | Component rendering, typed development and production build |
| Styling and primitives | Tailwind CSS 4, Radix/shadcn components, Lucide | Theme, controls, accessible primitives and icons |
| Forms and validation | React Hook Form, Zod | Input state and schema validation |
| Client data | TanStack Query, Zustand | Server cache and local application state |
| Mapping | MapLibre, Turf, Terra Draw | Zone visualization, geometry and editing |
| Charts and feedback | Recharts, Sonner | Historical metrics and transient notifications |
| Realtime and PWA | Socket.IO client, Workbox, service worker | Live updates and browser notification integration |
| Backend | Flask, Flask-SocketIO | HTTP endpoints and socket transport |
| Persistence | SQLite, SQLAlchemy 2, Alembic | Relational data and schema migrations |
| Detection | Ultralytics, PyTorch, spawned worker | Person inference and model execution |
| Authentication | Argon2id and JWT | Password verification and authenticated requests |
| Verification | Vitest, Testing Library, axe-related checks, pytest, evaluation scripts | Behavior, accessibility checks and recorded experiments |

These are repository-observed technologies, not a recommendation to upgrade dependencies. Exact reproducible versions should come from the project manifests and lock files.

## 8. Detection, density and alert methodology

### 8.1 Frame processing

The browser obtains a webcam stream or local video, produces JPEG frames, and submits them at a configured capped rate. The documented default target is 3 frames per second. The frontend permits one frame in flight, tracks sequence and timing information, and displays detection boxes in an overlay aligned to the displayed video.

The live counting path uses person boxes after detection filtering. Tracker confirmation is not required for occupancy. This avoids dropping newly visible people while a tracker waits for consecutive observations.

### 8.2 Smoothing and aggregation

For a source at time t:

```text
raw_count(t)      = number of accepted person detections in the frame
smoothed_count(t) = median of the most recent N raw counts
source_density(t)= smoothed_count(t) / configured source coverage area
zone_metric(t)   = maximum applicable metric among online sources
```

The default smoothing window is five observations. Density uses people per square metre, while COUNT mode evaluates the smoothed count directly. Coverage must reflect the area actually observed; an inaccurate coverage value produces a misleading density even if the count is correct.

The maximum-source rule avoids simply adding overlapping views. It also means the displayed metric is not necessarily the total occupancy of disjoint areas observed by several cameras.

### 8.3 Level transitions

| Parameter | Documented default | Function |
|---|---:|---|
| Smoothing window | 5 frames | Reduce isolated count fluctuations |
| Hysteresis ratio | 0.85 | Require a lower metric before reducing the level |
| Upward debounce | 3 seconds | Require a sustained threshold crossing |
| Downward clear hold | 8 seconds | Avoid premature clearing |
| Stale timeout | 10 seconds | Mark a zone NO_DATA when observations expire |

With warning threshold W and critical threshold C, an upward candidate occurs at W or C. Downward transitions use W × 0.85 or C × 0.85, subject to the relevant timer. These values are software configuration defaults, not universal safety thresholds.

### 8.4 Incident lifecycle

The manual lifecycle supports NEW, ACKNOWLEDGED, RESPONDING and RESOLVED. AUTO_CLEARED is available under the documented warning-only conditions. Critical events are retained for review even when the observed condition later improves. Feed loss does not silently resolve an open incident. Events record changes such as escalation, notes, feed loss, restoration and reopening.

## 9. Data model and interfaces

| Entity | Main purpose | Conceptual relationship |
|---|---|---|
| User | Identity and role | Associated with submissions and operator actions |
| Zone | Polygon, area and thresholds | Has sources, historical samples and alerts |
| Source | Webcam/video configuration and coverage | Belongs to a zone |
| ZoneSample | Historical zone measurements | Supports zone charts |
| AlertModel | Incident state and peak observations | Belongs to a zone and has events |
| AlertEvent | Incident timeline entries | Belongs to an alert |
| Advisory | Public-facing operational guidance | May relate to a zone |
| Report | Citizen crowd/SOS submission and review | Associated with a reporter and optional zone |
| PushSubscription | Browser push delivery information | Associated with a user |
| AuditLog | Administrative action history | Records auditable changes |
| Settings | Operational configuration | Controls application behavior |

The API uses the `/api/v1` prefix and snake_case data fields. Resource groups cover authentication, users, zones, sources, alerts, advisories, reports, push subscriptions, settings, analytics, audit and health. Socket.IO runs on `/socket.io` and complements the REST resource model.

The shared contract is the primary reference for exact payloads and permissions. Client-side role guards improve navigation, but server authorization must remain the security boundary.

## 10. Frontend modules and page inventory

### 10.1 Public and citizen pages

| Route | Purpose | Interaction emphasis |
|---|---|---|
| `/` | Public live map and zone directory | Map/list selection, status and freshness |
| `/zones/:id` | Zone detail | Understand the current reading and related guidance |
| `/advisories` | Public announcements | Read current operational advice |
| `/help` | Help and emergency information | Find actionable contact and safety information |
| `/login`, `/register` | Sign-in and citizen registration | Validation, session feedback and preserved destinations |
| `/report/crowd` | Photo and location submission | Capture/upload, location and submission result |
| `/report/sos` | Structured urgent report | Short path to submission and clear confirmation |
| `/my-reports` | Citizen submission history | Review status and previous submissions |
| `/forbidden`, unmatched route | Access and missing-page feedback | Explain the problem and provide a recovery path |

### 10.2 Police pages

| Route | Purpose | Interaction emphasis |
|---|---|---|
| `/police` | Operations dashboard | Review active incidents and zone conditions |
| `/police/alerts` | Alert queue | Filter, prioritize and open incidents |
| `/police/alerts/:id` | Incident detail | Review timeline and execute lifecycle actions |
| `/police/zones/:id` | Live zone history | Inspect count/density trends and thresholds |
| `/police/monitor` | Camera/video control | Select source, start/stop, inspect overlay and diagnostics |
| `/police/reports` | Citizen report review | Inspect location and verify or dismiss submissions |
| `/police/advisories` | Advisory management | Compose and manage public guidance |
| `/police/monitor-dev` | Development-only monitor harness | Exercise capture/stream behavior; excluded from normal production scope |

### 10.3 Administrator pages

| Route | Purpose | Interaction emphasis |
|---|---|---|
| `/admin/zones` | Zone directory | Review and manage configured areas |
| `/admin/zones/new`, `/admin/zones/:id/edit` | Zone editor | Draw geometry, configure thresholds and save |
| `/admin/sources` | Source management | Configure coverage and distinguish active configuration from observed health |
| `/admin/users` | User management | Review identities and roles |
| `/admin/settings` | Operational settings | Validate changes and explain their effects |
| `/admin/analytics` | Aggregate reporting | Compare recorded operational measures |
| `/admin/audit` | Audit history | Inspect attributable administrative changes |

## 11. Application images

**Image provenance:** These eight screenshots were captured on 1 December 2026 from the current working frontend in headless Microsoft Edge using an isolated demonstration server. They show the upgraded frosted lavender design in light mode. Desktop captures use a 1440-pixel viewport and mobile captures a 390 × 1800-pixel viewport to display the full forms. Mobile location is simulated at the demonstration venue; no reports were submitted. Images include the full page. Counts, alerts, SOS entries and analytics are synthetic mock data. Operator screens were viewed with a demo administrator account, so administration navigation is visible. The camera monitor is shown idle; no physical camera or real inference was used. These captures document the working tree, including uncommitted UI improvements, rather than a tagged release. Map attribution is retained.

### 11.1 Public awareness

![Updated public map with zone list and safety labels](D:/Crowd-Vision/docs/screenshots/upgraded/public-map-desktop.png)

*Figure 2. Public map, zone directory, level legend and advisory area. Current frontend capture with demonstration data.*

### 11.2 Police operations

![Updated police operations dashboard](D:/Crowd-Vision/docs/screenshots/upgraded/police-dashboard-desktop.png)

*Figure 3. Operations dashboard for reviewing zone conditions and incidents. Current frontend capture with demonstration data.*

![Updated police alert queue](D:/Crowd-Vision/docs/screenshots/upgraded/police-alerts-desktop.png)

*Figure 4. Alert review interface. Current frontend capture with demonstration data.*

![Updated camera monitor with source setup and idle preview](D:/Crowd-Vision/docs/screenshots/upgraded/police-monitor-desktop.png)

*Figure 5. Source setup, preview and diagnostics. The stream is idle; the empty preview and no-data diagnostics do not represent an active detection run.*

### 11.3 Citizen reporting

![Updated mobile crowd-report interface](D:/Crowd-Vision/docs/screenshots/upgraded/crowd-report-mobile.png)

*Figure 6. Mobile crowd-report workflow. Current frontend capture with demonstration data.*

![Updated mobile SOS submission interface](D:/Crowd-Vision/docs/screenshots/upgraded/sos-mobile.png)

*Figure 7. Mobile SOS interface. Current frontend capture with demonstration data.*

### 11.4 Administration

![Updated administrator zone editor](D:/Crowd-Vision/docs/screenshots/upgraded/admin-zone-editor-desktop.png)

*Figure 8. Geographic zone configuration. Current frontend capture with demonstration data.*

![Updated administrator analytics interface](D:/Crowd-Vision/docs/screenshots/upgraded/admin-analytics-desktop.png)

*Figure 9. Administrative analytics. Updated demonstration capture; displayed seed values are not evaluation outcomes.*

## 12. UI/UX and accessibility

The F9 implementation introduces frosted lavender backgrounds, translucent surfaces, rounded controls and consistent public, operations and administrator styling. The reconnecting banner follows this theme while retaining an explicit warning that live data may be stale.

Safety meaning remains separate from decorative styling: SAFE is green, WARNING amber, CRITICAL red and NO_DATA neutral. SOS is an urgent report/action category, not an additional zone-level enum. Text and icons supplement color.

The documented frontend includes responsive navigation, mobile table alternatives, focus-return fixes, larger touch targets, lazy-loaded maps/charts, and explicit loading/error states. A polished appearance does not itself demonstrate accessibility conformance. WCAG 2.2, published in 2023, supplies the broader criteria for review, including visible focus and usable targets. [R6]

### Recorded contrast checks

| Text/background pair | Light ratio | Dark ratio |
|---|---:|---:|
| SAFE | 4.79:1 | 6.49:1 |
| WARNING | 6.84:1 | 6.29:1 |
| CRITICAL and SOS badges | 5.91:1 | 5.28:1 |
| Reconnecting text, conservative background bounds | 8.35:1 | 7.67:1 |

These figures come from the F9 status record and exceed the 4.5:1 threshold used by its script. They cover selected text pairs; they do not certify every control, overlay, map, focus indicator or translucent surface. Reduced-motion behavior, screen-reader flows and physical-device operation still require appropriate review.

## 13. Security, privacy and operational safeguards

Repository documentation describes Argon2id password hashing, JWT authentication, role-based access, input validation and endpoint rate limits. Production configuration checks reject default signing secrets, and frontend-serving startup includes a default-admin-password safeguard.

Live frames and crowd photographs are documented as processed in memory and discarded after inference. Report persistence retains derived information such as counts, coordinates, notes and reporter identifiers rather than the uploaded image. This reduces image retention but does not eliminate privacy concerns associated with location and identity.

The documented crowd-report request limit is 5 MiB for the complete multipart request, including overhead. The backend describes retention cleanup with a default 30-day report age setting and seven-day zone-sample retention. Deployment owners should confirm actual configured behavior and applicable obligations before operational use.

The root README includes an AGPL-3.0 notice associated with Ultralytics integration. This report records that repository statement; a distribution decision should verify the actual project license files, dependency terms and model-weight permissions.

## 14. Testing and recorded evaluation

### 14.1 Frontend verification record

The F9 status note records successful formatting, lint, contrast and production-build checks after the reconnecting-banner edit. It records **235 passing tests across 24 files**. The build includes TypeScript, client and service-worker compilation. Known output included jsdom canvas/media notices and bundle/deprecation warnings.

These are previously recorded results, not a new test run for this report. The documented command set is:

```powershell
cd frontend
npm.cmd run format:check
npm.cmd run lint
node scripts/report-contrast.mjs
npm.cmd test
npm.cmd run build
```

### 14.2 Counting accuracy

The evaluation document reports 20 supplied images with reference counts from 29 to 291. Label provenance is explicitly unverified. At image size 640 and confidence 0.35:

| Metric | Recorded value | Interpretation |
|---|---:|---|
| Mean absolute error | 111.200 people | Large average count discrepancy on this set |
| Root mean square error | 135.692 people | Large errors materially affect performance |
| Mean signed error | −111.200 people | Systematic undercount relative to supplied labels |
| Reported relative MAE | 89.10% | High relative error on this evaluation definition |
| Mean GPU inference time | 29.08 ms | Inference-only timing for this image run |

For reference, MAE averages `abs(predicted − reference)`; RMSE is the square root of the mean squared difference. Neither the reported relative error nor its complement should be presented as a general application “accuracy percentage.”

Increasing image size to 960 and lowering confidence to 0.25 produced a recorded MAE of 98.200, still a substantial error. Hyperparameter adjustment alone did not resolve dense-scene counting in the recorded experiment.

### 14.3 Latency

| Measurement | Recorded p50 | Recorded p95 | Boundary |
|---|---:|---:|---|
| GPU inference, video experiment | 15.53 ms | 68.55 ms | 20 samples; RTX 4060 laptop GPU |
| GPU in-process end-to-end | 24.00 ms | 83.11 ms | Excludes browser capture/encoding and network RTT |
| CPU in-process end-to-end | 41.77 ms | 2895.59 ms | 10 samples; substantial cold-start effect |
| Alert dispatch | 4.19 ms | 6.49 ms | 10 samples; smoothing/debounce disabled for isolation |

Worker startup was approximately 9.1 seconds in the GPU run and 10.7 seconds in the CPU run. Alert-dispatch timings are not the delay from a person entering a scene to an operator seeing an alert: normal smoothing, debounce, capture and transport add delay.

### 14.4 Alert stability and soak results

Synthetic boundary oscillation produced 1 engine level transition versus 27 naive transitions, a reported 96.3% reduction. The transient-spike scenario produced no engine false alarms versus three naive false alarms. These are controlled scenario outcomes, not demonstrated real-world false-alarm rates.

A 60-second soak passed in the recorded environment. Total post-warm-up RSS stayed near 1480.8 MB, with approximately 0.01% peak growth. The full 30-minute soak remained pending. Real-video missed-alarm recall also remained pending verified event labels.

## 15. Deployment and operation

Development uses a Vite frontend on port 5173 and backend on port 5000, with API/socket proxying. The frontend also has a mock mode for repeatable UI development. A single-origin demonstration build lets Flask serve the compiled frontend alongside the API.

The repository documents Python 3.11+ and Node.js 24+ as prerequisites. Setup includes environment configuration, database migrations, demo seeding where appropriate, model-path configuration, and frontend dependency installation/build. Secrets and operational credentials must not be copied into reports or screenshots.

The current runtime requires one web worker because the zone engine, stream leases, queues and notification state are process-local. The documented Windows entry point is intended for controlled demonstrations; it should not be represented as a validated high-concurrency deployment. Camera and push behavior outside localhost require a suitable secure context and device/browser support.

Operational monitoring should distinguish source availability, detector availability, application connectivity and data freshness. A connected browser can still be showing old observations if a source has stopped.

## 16. Limitations and risk assessment

| Limitation | Consequence | Recommended next evidence/action |
|---|---|---|
| Severe recorded dense-scene undercount | Potentially understated crowd conditions | Verify labels and benchmark dense-scene estimators |
| Small, unverified reference set | Uncertain generalization | Establish annotation provenance and stratified test scenes |
| Configured area used for density | Misleading density if coverage is wrong | Calibrate each view and document coverage assumptions |
| Maximum-source aggregation | Does not yield total occupancy across disjoint views | Clarify UI labels; evaluate aggregation changes separately |
| In-process latency tests | Browser/network delay omitted | Measure capture-to-display over realistic connections |
| Short soak only | Long-session stability unproven | Complete the documented 30-minute run and longer operational trials |
| Single-process runtime state | Scaling and failover constraints | Design shared state and ownership before horizontal scaling |
| Screenshot scope | Current light-mode mock captures do not establish dark-mode or physical-device behavior | Add dark-mode captures and real-device checks |
| Selected accessibility checks | Full accessibility not established | Conduct manual keyboard, screen-reader and device testing |
| Operator and notification dependencies | Alerts may not be heard or delivered as expected | Rehearse arming, permissions, disconnections and escalation procedures |

Risk management should track both model errors and workflow failures. NIST's 2023 framework provides a useful structure for this ongoing process, but referencing it does not imply certification or compliance. [R5]

## 17. Prioritized future enhancements

### Priority 0: correctness and operational clarity

1. Verify annotation provenance and create labeled video reference intervals.
2. Clearly expose stale data, source loss, detector failures and count/density units.
3. Complete full-path latency and long-duration stability measurements.
4. Rehearse critical-alert and SOS workflows with real operators and physical devices.

### Priority 1: cohesive UI refinement

1. Preserve lavender glass surfaces while improving information hierarchy and readable foregrounds.
2. Add route-shaped skeletons, contextual recovery states and durable critical-alert panels.
3. Refine selected navigation, keyboard focus, filters, dialogs and form feedback.
4. Keep camera previews stable during surrounding layout changes and avoid animating live safety values through fabricated intermediate numbers.
5. Maintain the refreshed light-mode screenshots and add a corresponding dark-mode set.

### Priority 2: evidence-led extensions

Compare density/point or blockwise approaches against the current detector using the same verified dataset. Prototype improvements separately, measure their accuracy and latency, and evaluate dependency/model licenses. Consider scaling work only after defining state ownership and incident consistency requirements.

The detailed page-by-page component plan is available in [Frontend UI/UX Implementation Plan](D:/Crowd-Vision/docs/FRONTEND_UI_UX_IMPLEMENTATION_PLAN.md). Its proposed enhancements are not represented here as already delivered.

## 18. Conclusion

CrowdVision integrates a substantial set of crowd-observation, reporting and incident-management workflows in one role-based application. Its current architecture supports live detection, zone assessment, persistent alert handling and responsive public/operator interfaces. The frosted lavender redesign supplies a consistent visual direction without changing safety-state semantics.

The strongest next step is to improve the evidence supporting operational decisions: verified counting data, realistic end-to-end measurements, longer stability runs and human usability exercises. The recorded dense-crowd errors are a material limitation. Interface polish and research-based model comparisons should proceed with that limitation visible, so the product remains understandable and its claims remain proportionate to the available evidence.

## 19. References published after 2022

External sources below were checked on 1 December 2026. Dates identify publication or initial preprint release, not access dates. Living documentation is listed through dated release material where possible.

- **[R1] 2023, initial preprint; revised 2024.** Terven, J., and Cordova-Esparza, D. *A Comprehensive Review of YOLO Architectures in Computer Vision: From YOLOv1 to YOLOv8 and YOLO-NAS.* [arXiv:2304.00501](https://arxiv.org/abs/2304.00501). Context: real-time object detection; not evidence about CrowdVision's specific weights.
- **[R2] 2023.** Liang and colleagues. *CrowdCLIP: Unsupervised Crowd Counting via Vision-Language Model.* CVPR 2023. [Official CVF paper](https://openaccess.thecvf.com/content/CVPR2023/papers/Liang_CrowdCLIP_Unsupervised_Crowd_Counting_via_Vision-Language_Model_CVPR_2023_paper.pdf). Context: research alternatives for crowd counting.
- **[R3] 2024, initial preprint.** *CLIP-EBC: CLIP Can Count Accurately through Enhanced Blockwise Classification.* [arXiv:2403.09281](https://arxiv.org/abs/2403.09281). Context: blockwise counting research; subsequent publication versions may differ.
- **[R4] 2024.** *Curriculum for Crowd Counting — Is it Worthy?* Submitted 15 January 2024. [arXiv:2401.07586](https://arxiv.org/abs/2401.07586). Context: training and density-estimation evaluation.
- **[R5] 2023.** National Institute of Standards and Technology. *Artificial Intelligence Risk Management Framework (AI RMF 1.0).* Published 26 January 2023. [NIST publication](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-ai-rmf-10). DOI: 10.6028/NIST.AI.100-1.
- **[R6] 2023.** World Wide Web Consortium. *Web Content Accessibility Guidelines (WCAG) 2.2.* Recommendation, 5 October 2023. [Dated W3C standard](https://www.w3.org/TR/2023/REC-WCAG22-20231005/).
- **[R7] 2024.** React Team. *React v19.* Published 5 December 2024. [Official release article](https://react.dev/blog/2024/12/05/react-19).
- **[R8] 2025.** Tailwind CSS. *Tailwind CSS v4.0.* Published 22 January 2025. [Official release article](https://tailwindcss.com/blog/tailwindcss-v4).

## 20. Project evidence and glossary

### 20.1 Internal evidence

Internal project records are separate from the dated external bibliography. They substantiate project-specific descriptions and measurements.

| Repository evidence | Use in this report |
|---|---|
| [Root README](D:/Crowd-Vision/README.md) | Architecture, setup, runtime and project license notice |
| [Shared contract](D:/Crowd-Vision/00_SHARED_CONTRACT.md) | Enums, aggregation, state transitions and API conventions |
| [Backend README](D:/Crowd-Vision/backend/README.md) | Deployment limitations, frame/report processing and retention |
| [Frontend package manifest](D:/Crowd-Vision/frontend/package.json) | Technology inventory and validation scripts |
| [Frontend router](D:/Crowd-Vision/frontend/src/app/router.tsx) | Actual page inventory |
| [Database models](D:/Crowd-Vision/backend/app/models/models.py) | Entity inventory |
| [Frontend status](D:/Crowd-Vision/STATUS_FRONTEND.md) | F9 theme, recorded checks and contrast results |
| [Evaluation report](D:/Crowd-Vision/docs/EVALUATION.md) | Accuracy, latency, flicker and soak figures and limitations |
| [Screenshot directory](D:/Crowd-Vision/docs/screenshots/upgraded) | Refreshed current-design demonstration images |
| [UI/UX implementation plan](D:/Crowd-Vision/docs/FRONTEND_UI_UX_IMPLEMENTATION_PLAN.md) | Planned component and interaction improvements |

### 20.2 Glossary

| Term | Meaning in this project |
|---|---|
| Occupancy | People detected in the current observed scene, not unique cumulative visitors |
| Density | Smoothed count divided by configured coverage area |
| Hysteresis | Different upward/downward transition boundaries to reduce oscillation |
| Debounce | Required persistence before confirming an upward level change |
| NO_DATA | No sufficiently recent valid source observation |
| MAE / RMSE | Count error measures against reference labels |
| p50 / p95 | Median and 95th-percentile measurements from the sampled run |
| RSS | Resident process memory; the soak record combines main and worker memory |
| PWA | Web application with service-worker and installability-related capabilities |
| RBAC | Role-based access control |

### 20.3 Document portability

Image and project links use absolute paths for the current Codex workspace. To share the report on another computer, include the `docs/screenshots/upgraded` assets and replace the `D:/Crowd-Vision/` prefix with the recipient's project location, or convert links to repository-relative paths during packaging. The architecture diagram requires a Markdown viewer with Mermaid support.
