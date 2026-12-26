# SmartCity360 — Enterprise AI-Powered Smart City Management System

SmartCity360 is a full-stack digital governance platform connecting citizens, municipal officers, field workers, emergency coordinators, and administrators across **37 role-authorized modules** backed by **48 PostgreSQL tables**.

## Core Capabilities

- **7 Role Workspaces**: Super Administrator, Municipal Commissioner, Department Administrator, Department Officer, Field Worker, Citizen, and Emergency Response Officer.
- **Enterprise Governance (V4)**: Multi-City & Zone Management, Smart 5-Factor Ward Rankings, Smart SLA Rule Engine with reminder/escalation sweeps, Contractor Work Orders (progress photos, quality inspections, ratings, payment status), Public Transport & Road Closures, Disaster Preparedness & Resource Directory, Digital Twin spatial visualization, and Security/DevOps Ops Console.
- **AI Intelligence (Gemini)**: Multilingual citizen assistant (English, Hindi, Gujarati), complaint triage & duplicate detection, multimodal image analysis (pothole, garbage, drainage, road damage presets with mandatory human verification), smart service recommendations, predictive analytics, and executive briefings.
- **Accessibility & Citizen UX**: Keyboard skip-to-content navigation, `aria-live` status announcements, Web Speech API voice-to-text complaint entry (EN/HI/GU), dark mode, font scaling, high-contrast mode, and low-bandwidth mode.
- **Enterprise Security & Observability**: Firebase ID token verification on protected routes, Zod request validation, parameterized Drizzle ORM queries, safe HTTP security headers, persistent `error_logs`, `audit_logs`, logical JSON snapshot backups, in-process background SLA monitor, and OpenAPI 3.0.3 explorer (`/api/docs/openapi.json`).

## Live vs. Demonstration Components

| Component | Mode | Notes |
| --- | --- | --- |
| Cloud SQL / PostgreSQL (48 tables) | **Live** | All complaints, budgets, rankings, transit, work orders, audits, backups persisted |
| Firebase Authentication | **Live** | Google sign-in & server-side bearer token verification |
| Google Gemini API | **Live (server proxy)** | Executed server-side via `GEMINI_API_KEY` |
| Google Maps Platform GIS | **Live** | Requires `VITE_GOOGLE_MAPS_API_KEY` |
| Digital Twin Telemetry | **Hybrid / Simulated** | Roads, complaints, facilities & projects from DB; IoT/fleet streams simulated |
| Disaster & Emergency Dispatch | **Simulated** | Coordination log only — not connected to live fire/police/ambulance dispatch |
| `/django_backend/` Blueprint | **Reference Code** | Standalone Django/DRF/MySQL reference export alongside the live Node/Express/PG runtime |

## Environment Variables

Configure via `.env` (never commit real secrets — see `.env.example`):

- `DATABASE_URL` — PostgreSQL connection string
- `GEMINI_API_KEY` — Server-side Gemini API key
- `APP_URL` — Public application URL
- `VITE_GOOGLE_MAPS_API_KEY` — Browser-scoped Google Maps Platform key
- `POSTGRES_PASSWORD` — Required when running via `docker-compose.yml`

## Local & Docker Deployment

```bash
# Development (install, build, run)
npm install
npm run build
npm run start

# Automated API Smoke Tests
BASE_URL=http://localhost:3000 npx tsx tests/api-smoke.test.ts

# Docker Compose (App + PostgreSQL 16)
docker compose up --build -d
```

## API Documentation

- Health probe: `GET /api/health`
- OpenAPI 3.0.3 schema: `GET /api/docs/openapi.json`
- Interactive Swagger/API Explorer: Workspace → **Security & DevOps**
