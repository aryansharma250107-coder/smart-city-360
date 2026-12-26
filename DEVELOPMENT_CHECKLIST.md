# SmartCity360 — Development Checklist & Architecture Status

## Live Runtime Architecture (AI Studio)
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (`Plus Jakarta Sans`, `Public Sans`, `IBM Plex Mono`)
- **Backend API**: Node.js + Express (`server.ts`) with Zod request validation & audit logging
- **Database**: Cloud SQL for **PostgreSQL** (`asia-southeast1`) with Drizzle ORM (25 normalized relational tables, FKs, indexes)
- **Authentication**: Firebase Authentication (Google Sign-In) with server-side ID token verification via `firebase-admin`
- **AI Integration**: Server-side Google Gemini API (`gemini-helium` via `@google/genai` Interactions API)
- **GIS & Mapping**: Google Maps Platform (`@vis.gl/react-google-maps` + `AdvancedMarker`)
- **Charts & Exports**: Chart.js (`react-chartjs-2`), PDF export (`jspdf` + `jspdf-autotable`), Excel export (`xlsx`)

## Standalone Django + MySQL Implementation (`django_backend/`)
Because AI Studio executes Node.js/PostgreSQL rather than Python/Django/MySQL directly, a separate Django REST Framework + MySQL reference blueprint is included under `/django_backend/`. It is **not** executed by this runtime.

## Completed Modules (Live Full-Stack)
- [x] **Public Portal Homepage** — Hero, live civic stats strip, service search, tracking lookup, department directory, city map, announcements, schemes, emergency contacts, feedback, FAQ, contact form
- [x] **Module 1: Citizen Management** — Profile management, ward/address, household size, ID verification status
- [x] **Module 2: Complaint Management** — 7-stage workflow (`Submitted → Verified → Assigned → In Progress → Resolved → Citizen Feedback → Closed`), unique tracking IDs, GPS pin picker, image/PDF validation, AI triage, escalation, audit history, PDF/Excel export
- [x] **Module 3: Department Management** — 9 municipal departments, registration form, SLA hours, head officers, complaint metrics
- [x] **Module 4: Waste Management** — Routes, EV fleet vehicles, drivers, segregation %, monthly recycling tonnage, status updates
- [x] **Module 5: Water Supply Management** — Supply schedules, pressure controls, pH/turbidity/TDS/chlorine quality logs, outage notices
- [x] **Module 6: Road & Infrastructure Management** — Capital projects, contractors, budgets, progress updates
- [x] **Module 7: Electricity & Streetlight Management** — Pole inventory, fixture specs, operational/faulty/maintenance toggles
- [x] **Module 8: Public Health Management** — Inspections, sanitation, mosquito control drives, health camps
- [x] **Module 9: Traffic & Transportation** — Incident logging, blockages, signal faults, clearance updates
- [x] **Module 10: Emergency Management** — Request logging & non-operational civic simulation desk with safety disclaimers
- [x] **Module 11: Field Worker Management** — Staff roster, shift attendance check-in, work order assignment & status updates
- [x] **Module 12: Government Schemes & Services** — Scheme directory, online application submission, officer approve/reject review
- [x] **Module 13: Public Announcement Management** — Publish, pin, target by ward, delete civic notices & alerts
- [x] **Module 14: AI-Powered Smart City Assistant** — Citizen chatbot, explainable complaint triage & duplicate warnings, executive management briefing generator
- [x] **Module 15: GIS & Map Management** — Interactive Google Maps Platform layers (complaints, departments, streetlights, GPS complaint picker)
- [x] **Module 16: Notification Management** — Live DB notification drawer with read-state tracking
- [x] **Module 17: Feedback & Rating** — Citizen ratings and department service reviews
- [x] **Module 18: Financial & Budget Management** — Allocations, utilization bars, vendor expense approval updating department utilization
- [x] **Module 19: Reports & Analytics** — Chart.js visualizations + real downloadable PDF & Excel exports
- [x] **Module 20: Super Admin Management** — User directory, ID verification toggles, contact inbox, immutable audit log trail

## 7 Role-Based Dashboards (Interactive Preview)
- [x] Super Administrator
- [x] Municipal Commissioner
- [x] Department Administrator
- [x] Department Officer
- [x] Field Worker
- [x] Citizen
- [x] Emergency Response Officer

## Turn 2 Upgrade Audit & Next-Gen V2 Enhancements (Incremental)
- **Existing Working Modules Preserved**: All 20 Turn 1 modules, 25 original PostgreSQL tables, REST routes, Firebase Auth, Google Maps, Gemini AI, PDF/Excel exports, and 7 role previews preserved intact without breaking changes.
- **Database Evolution**: Extended Cloud SQL PostgreSQL schema from **25 → 33 tables** (`parking_zones`, `environmental_readings`, `public_facilities`, `citizen_documents`, `citizen_rewards`, `contractors`, `digital_service_requests`, `qr_checkpoints`) plus **9 new columns** (`complaints`: `sla_due_at`, `before_photo_data_url`, `after_photo_data_url`, `qr_source_code`; `field_worker_tasks`: `check_in_lat`, `check_in_lng`, `check_in_at`, `before_photo_data_url`, `after_photo_data_url`).
- **Role-Based Navigation**: Expanded from **20 → 29 authorized modules** across all 7 roles in `src/lib/roles.ts` and `GovernanceWorkspace.tsx`.

### 20 Advanced Features Added
- [x] **1. Integrated City Command Center** — Centralized KPI strip, ward hotspot load, SLA watchlist, recent audit feed (`CommandCenterView.tsx`, `GET /api/command-center`)
- [x] **2. Interactive GIS Map with Complaint Heatmaps** — Native `google.maps.Circle` weighted hotspot overlay (no deprecated `HeatmapLayer`) + Public Facilities layer toggle (`CityMap.tsx`)
- [x] **3. Multilingual AI Citizen Assistant** — Supports **Gujarati (ગુજરાતી)**, **Hindi (हिन्दी)**, and **English** across AI chat and UI chrome (`i18n.tsx`, `preferences.tsx`, `POST /api/ai/chat`)
- [x] **4. Predictive Complaint Analytics** — Server-side Gemini (`gemini-helium`) structured risk forecast from live ward/department trends (`POST /api/ai/predictive-analytics`)
- [x] **5. Smart Categorization & Duplicate Detection** — AI triage recommendations & matching active complaint checks (`POST /api/ai/triage-complaint`)
- [x] **6. SLA-Based Complaint Escalation Automation** — Automatic `sla_due_at` calculation & one-click SLA breach escalation sweep (`POST /api/complaints/run-sla-escalation`)
- [x] **7. Field Worker Task Tracking & GPS Check-Ins** — Live geolocation check-in coordinates/timestamp per work order (`POST /api/field-workers/tasks/:id/checkin`)
- [x] **8. Before-and-After Work Verification Photos** — Upload & preview before/after proof on both field tasks and complaints (`PATCH /api/complaints/:id/status`, `PATCH /api/field-workers/tasks/:id`)
- [x] **9. Smart Traffic & Parking Management** — Real-time parking hubs, EV charging bays, operator slot adjustment (`ParkingModule`, `/api/operations/parking`)
- [x] **10. Environmental Monitoring Dashboard** — Ward AQI, PM2.5/PM10, noise dB, CO₂, temperature/humidity telemetry + Chart.js visualization (`EnvironmentModule`, `/api/operations/environment`)
- [x] **11. Digital Citizen Service Center** — Online requests for certificates, permits, and licenses with officer status tracking (`ServiceCenterModule`, `/api/service-center`)
- [x] **12. Government Scheme Application Tracking** — Scheme catalog, application workflow, and review queue (`SchemesModule`)
- [x] **13. Smart Budget & Contractor Management** — Department budget tracking + registered municipal contractors panel (`FinanceModule`, `ContractorsPanel`, `/api/contractors`)
- [x] **14. Public Transparency & Open-Data Portal** — PII-free anonymized datasets exportable as CSV, JSON, Excel, and PDF (`TransparencyModule`, `/api/open-data/:dataset`)
- [x] **15. QR-Code Public Complaint Registration** — Printable ward QR codes (`qrcode` package) pre-filling complaint modal via `?qr=CODE` (`QrCodesModule`, `/api/qr-checkpoints`)
- [x] **16. Ward-Wise City Performance Analytics** — Side-by-side resolution rate, AQI, parking load, projects & service requests with CSV export (`WardAnalyticsModule`, `/api/analytics/wards`)
- [x] **17. Public Facility Finder** — Searchable directory of hospitals, libraries, parks, EV stations, transit hubs, and water ATMs (`FacilitiesModule`, `/api/facilities`)
- [x] **18. Digital Document Vault** — Per-account PDF/image uploads (2 MB limit), download, delete, and officer verification (`DocumentVaultModule`, `/api/documents`)
- [x] **19. Citizen Feedback & Reward System** — Automatic civic points for complaints (+50/+60 QR) and feedback (+30) with leaderboard (`RewardsLeaderboard`, `/api/rewards`)
- [x] **20. Accessibility & Low-Bandwidth Mode** — Dark mode, font scaling (`A`/`A+`/`A++`), high-contrast toggle, and low-bandwidth mode (hides non-essential images while preserving `.qr-essential` QR codes) (`PreferencesBar.tsx`, `index.css`)

## Turn 3 V3 Intelligent Digital Governance Upgrades (Incremental)
- **Database Evolution**: Extended Cloud SQL PostgreSQL schema from **33 → 37 tables** (`community_suggestions`, `civic_polls`, `poll_votes`, `eco_participation`) plus **3 new columns** on `field_worker_tasks` (`supervisor_status`, `supervisor_note`, `supervisor_reviewed_at`). Idempotent `runV3Seed()` populates starter suggestions, polls, and eco pledges.
- **Role-Based Navigation**: Expanded from **29 → 30 authorized modules** with the new **Citizen Engagement** hub (`engagement`).
- **A. City Command Center**: Added live **Department SLA Efficiency** metrics and **Capital Infrastructure Progress** bars (`CommandCenterView.tsx`, `GET /api/command-center`).
- **B. Multimodal AI Intelligence**: Added **Image-Based Complaint Analysis** (Gemini `gemini-helium` vision intake in both `AiAssistantPanel.tsx` and `ComplaintModal.tsx`, `POST /api/ai/analyze-image-complaint`) and multilingual **Smart Service Recommendations** (`POST /api/ai/recommendations`) with direct module navigation links.
- **C. Enriched GIS City Map**: Added **8 Ward Polygon Boundaries** overlay (`window.google.maps.Polygon`), **Road Works**, **Waste Hubs**, and **Emergency Service Hubs (Simulated)** toggles/markers/InfoWindows (`CityMap.tsx`, `GET /api/public/map-points`).
- **E. Field Operations Supervisor Approval**: Added supervisor status badge, review notes, **Approve**, and **Request Revision** workflow controls per task (`OperationsModules.tsx`, `PATCH /api/field-workers/tasks/:id/supervisor-review`).
- **H. Citizen Engagement Hub**: New `CitizenEngagementModule.tsx` uniting **Community Suggestions** (submit +25 pts, upvote, staff status review), **Public Polls** (duplicate-vote guard via `poll_votes`, real percentage bars, staff poll creator), and **Environmental Participation Pledges** (+40 pts awarded directly into `citizen_rewards`).

## Turn 4 V4 Final Enterprise Upgrade (Incremental)
- **Database Evolution**: Extended Cloud SQL PostgreSQL schema from **37 → 48 tables** (`cities`, `city_zones`, `ward_rankings`, `sla_rules`, `contractor_work_orders`, `bus_routes`, `road_closures`, `disaster_incidents`, `emergency_resources`, `error_logs`, `database_backups`). All 11 tables pushed and verified live via `cloudsql.UpdateSchema` + `cloudsql.ExecuteSql`. Idempotent `runV4Seed()` populates cities, zones, ward rankings, SLA rules, contractor work orders, bus routes, road closures, simulated disasters, and emergency resources.
- **Role-Based Navigation**: Expanded from **30 → 37 authorized modules** across `src/lib/roles.ts` and `GovernanceWorkspace.tsx`.
- [x] **1. Multi-City Management** (`MultiCityModule`, `/api/cities`, `/api/cities/zones`) — Multiple cities, zones/wards, city admins, cross-city Chart.js benchmarking.
- [x] **2. Smart Ward Ranking** (`WardRankingModule`, `/api/ward-rankings`, `/api/ward-rankings/recalculate`) — Cleanliness, resolution, infrastructure, public service, and satisfaction scores with live recalculation plus CSV/PDF export.
- [x] **3. AI Image Recognition Enhancements** (`AiAssistantPanel.tsx`) — Added Pothole Detection, Garbage Identification, Drainage Issue, and Road Damage presets plus explicit human verification confirmation checkbox.
- [x] **4. Smart SLA Engine** (`SlaEngineModule`, `/api/sla/rules`, `/api/sla/alerts`, `/api/sla/send-reminders`) — Department rule matrix, overdue/at-risk alerts, reminder dispatch, and Excel export.
- [x] **5. Digital Twin** (`DigitalTwinModule`, `/api/digital-twin/state`) — Interactive spatial schematic & GIS map toggle with layer filters, click-to-inspect telemetry drawer, and clear hybrid/simulated disclaimer.
- [x] **6. Contractor Work Orders** (`ContractorsPanel` in `SmartCityModulesV2.tsx`, `/api/contractors/work-orders`) — Project assignments, budget allocation, progress photos, quality inspections, contractor ratings, and payment status tracking.
- [x] **7. Public Transport Management** (`PublicTransportModule`, `/api/transit/bus-routes`, `/api/transit/road-closures`) — Bus routes, stops, EV fleet stats, road closures/diversions, and cross-links to Traffic & Parking.
- [x] **8. Environment Quick-Report** (`EnvironmentModule`) — Added quick pollution/leak/outage report shortcut opening the existing complaint modal without duplicating modules.
- [x] **9. Disaster Management (Simulated)** (`DisasterManagementModule`, `/api/disaster/incidents`, `/api/disaster/resources`) — Flood/fire/cyclone/heatwave incident logging, risk zones, coordination status updates, resource directory, and explicit non-operational safety warning.
- [x] **10. Accessibility & Voice Assistance** (`ComplaintModal.tsx`, `App.tsx`, `GovernanceWorkspace.tsx`) — Added Web Speech API voice-to-text complaint entry (EN/HI/GU) with browser fallback, keyboard skip-to-content link, and `aria-live` status announcements.
- [x] **11. Security, Observability & DevOps** (`EnterpriseSystemModule`, `src/lib/openapi.ts`, `Dockerfile`, `docker-compose.yml`, `tests/api-smoke.test.ts`, `README.md`) — Disabled `x-powered-by`, added safe HTTP security headers, persistent 5xx `error_logs`, logical JSON `database_backups`, background SLA monitor job telemetry, OpenAPI 3.0.3 catalog, multi-stage Docker build, Compose stack, and automated API smoke test suite.

## Explicitly Incomplete / Non-Operational External Integrations
- **Live Emergency Dispatch (Fire/Ambulance/Police)**: Intentionally NOT integrated. Marked strictly as a simulation/logging desk and simulated GIS hub overlay.
- **Email SMTP Dispatch**: Notifications are persisted in-app in PostgreSQL; external SMTP email delivery requires configuring an authorized email provider in production.
- **Django / MySQL Execution**: Provided as a standalone blueprint under `/django_backend/`; the live preview runs on Express + Cloud SQL PostgreSQL.
- **Production RBAC Hardening**: In this evaluation workspace, signed-in accounts can switch between the 7 role dashboards for testing via `/api/auth/switch-role` (logged in `audit_logs`). Disable self-service role switching before public municipal deployment and enforce server-managed role claims.
