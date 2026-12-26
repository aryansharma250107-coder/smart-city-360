# SmartCity360 — Standalone Django + DRF + MySQL Backend Blueprint

This directory provides a clean starting blueprint for deploying **SmartCity360** separately on **Python 3.11+ / Django 5 / Django REST Framework / MySQL 8** with **SimpleJWT** authentication.

> **Important**: This AI Studio live preview runs on **Node.js / Express + Cloud SQL PostgreSQL** (`server.ts` and `src/db/schema.ts`). The files inside `django_backend/` are **not** executed inside AI Studio.

## Recommended Modular App Layout
```text
django_backend/
├── smartcity360/       # settings.py, urls.py, wsgi.py
├── accounts/           # CustomUser, 7 Roles, JWT auth
├── citizens/           # CitizenProfile, verification docs
├── departments/        # Department, DepartmentEmployee
├── complaints/         # Complaint, Category, History, Assignment
├── waste_management/   # WasteRoute, Vehicle, CollectionLog
├── water_management/   # WaterSupplySchedule, QualityRecord
├── infrastructure/     # InfrastructureProject, RoadMaintenance
├── electricity/        # Streetlight, PowerFault
├── transportation/     # TrafficIncident, TransitNotice
├── emergency/          # EmergencyRequest (simulation desk)
├── employees/          # FieldWorkerAttendance, Task
├── government_services/# GovernmentScheme, SchemeApplication
├── announcements/      # Announcement
├── ai_assistant/       # Gemini API server-side views
├── maps/               # GIS GeoJSON endpoints
├── notifications/      # Notification preferences & queue
├── feedback/           # CitizenFeedback
├── finance/            # DepartmentBudget, ProjectExpense
├── analytics/          # Aggregated KPIs, PDF/Excel views
└── audit/              # Immutable AuditLog middleware
```

## REST API Contract Parity (Matches Express `/api/*`)
| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/public/overview/` | GET | Homepage stats, departments, schemes, notices |
| `/api/public/track/<tracking_id>/` | GET | Public complaint status timeline |
| `/api/public/map-points/` | GET | Map markers for offices, complaints, lights |
| `/api/complaints/` | GET, POST | Filterable complaints list & filing |
| `/api/complaints/<id>/status/` | PATCH | Workflow stage transition + worker assignment |
| `/api/departments/` | GET, POST | Department directory & registration |
| `/api/operations/waste/` | GET, POST, PATCH | Waste collection routes |
| `/api/operations/water/` | GET, PATCH | Water schedules & lab QA |
| `/api/operations/infrastructure/` | GET, POST, PATCH | Capital projects & progress |
| `/api/operations/electricity/` | GET, PATCH | Streetlight status updates |
| `/api/operations/health/` | GET, POST | Public health inspections & camps |
| `/api/operations/traffic/` | GET, POST, PATCH | Traffic incident reporting |
| `/api/emergency/` | GET, POST, PATCH | Non-operational emergency request logs |
| `/api/field-workers/` | GET | Staff roster, tasks & attendance |
| `/api/schemes/` | GET | Government schemes & applications |
| `/api/announcements/` | GET, POST, DELETE | Civic notices & advisories |
| `/api/finance/` | GET | Budgets & expense approval requests |
| `/api/analytics/` | GET | Aggregated metrics for Chart.js & exports |
| `/api/ai/triage-complaint/` | POST | Gemini explainable complaint triage |
| `/api/ai/chat/` | POST | Gemini citizen assistant chat |
| `/api/ai/management-report/` | POST | Gemini executive briefing |

## Local Setup (Separate Environment)
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export MYSQL_DATABASE=smartcity360 MYSQL_USER=root MYSQL_PASSWORD=change_me MYSQL_HOST=127.0.0.1
python manage.py makemigrations && python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```
