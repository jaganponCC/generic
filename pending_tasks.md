# MediCare+ Hospital — Pending Tasks
_Last updated: 2026-04-27_

---

## 🔴 Critical / In-Progress

| # | Area | Task | Notes |
|---|------|------|-------|
| 1 | **Auto Handoff** | When a nurse submits a handoff, automatically assign the next available nurse (most recently logged-in, with `on_duty` status). | Backend: query nurse login timestamps, POST /nurse/handoff should trigger reassignment. Frontend: show "Reassigned to: [Nurse Name]" after submit. |
| 2 | **Nurse Duty Time** | Record nurse login / logout timestamps; display cumulative duty hours in NurseDashboard. | Backend: `nurse_sessions` table or field on nurse model. Frontend: show "On duty: 4h 32m" in sidebar or status bar. |
| 3 | **Front Desk Dashboard** | `FrontDeskDashboard.jsx` is a stub — needs full implementation: patient registration, OPD queue management, appointment booking on behalf of patients, and bed status overview. | Route already registered in App.jsx. Backend routes are at `/auth/frontdesk/...`. |

---

## 🟡 High Priority

| # | Area | Task | Notes |
|---|------|------|-------|
| 4 | **Doctor Dashboard — AI chat** | The Doctor's AI assistant already hits `/doctor/chatbot` but the UI uses a generic `ask_nurse_assistant` function. Wire up `ask_with_system_prompt` with `get_doctor_prompt()` in `doctor_routes.py`. | See `backend/routes/doctor_routes.py` chatbot endpoint. |
| 5 | **Patient Dashboard — AI chat** | Patient chatbot endpoint (`/patient/chatbot`) exists but the frontend `PatientDashboard.jsx` calls a generic endpoint. Update to use `ask_with_system_prompt` with patient-scoped context (own records only). | |
| 6 | **SuperAdmin — Deactivate vs Delete** | All "Delete" buttons in SuperAdminDashboard have been changed to "Deactivate" in the UI, but confirm the backend PATCH `/admin/deactivate/...` endpoints return `is_active: false` and don't hard-delete. | Test: deactivated users should not be able to log in. |
| 7 | **Nurse-Patient Reassignment on Handoff** | Backend handoff endpoint should check if the current nurse is going off-duty and auto-assign the next nurse. `POST /nurse/handoffs` should accept `trigger_reassignment: true`. | Related to task #1. |
| 8 | **Doctor Dashboard — Appointment calendar** | The calendar currently shows all appointments in a monthly grid. Need to add: click-to-expand day view, drag-to-reschedule (optional), and colour-coded status (pending/confirmed/completed). | `AppointmentCalendar.jsx` — grid is now fixed (7-column CSS grid). |
| 9 | **Manager Dashboard — Real data** | `ManagerDashboard.jsx` shows mock/empty stats cards. Wire up real aggregation from `/manager/stats` — bed occupancy, OPD queue count, staff count, revenue YTD. | `GET /manager/stats` exists; check response shape matches frontend fields. |

---

## 🟢 Medium Priority

| # | Area | Task | Notes |
|---|------|------|-------|
| 10 | **Landing Page — Appointment booking flow** | "Book Appointment" button on landing page links to `/login`. Build an optional public-facing booking form (name, phone, department, preferred date) that creates a `pending` appointment without requiring login. | New page: `/book-appointment`. |
| 11 | **Lab Dashboard — QC Log view** | LabDashboard only has Requests and Overview tabs. Add a QC Log view where technicians record quality-control run results (pass/fail, reagent lot, equipment ID). | Backend: `POST /lab/qc`, `GET /lab/qc`. |
| 12 | **Pharmacist Dashboard — Controlled substances log** | Add a dedicated Controlled Substances tab with dual-verification modal and shift reconciliation report. | Backend: `POST /pharmacist/controlled`, `GET /pharmacist/controlled`. |
| 13 | **Vendor Dashboard — Invoice submission** | Vendors can view POs but cannot submit invoices against them through the UI. Add Invoice tab with "Submit Invoice" form tied to an open PO. | Backend: `POST /vendor/invoices`. |
| 14 | **SuperAdmin — Audit log viewer** | Add a read-only Audit Log view in SuperAdminDashboard listing all `is_active` toggle events, login attempts, and role changes. | Backend: `GET /admin/audit-logs`. |
| 15 | **Mobile responsiveness audit** | All dashboards use a fixed sidebar layout that collapses on small screens via `DashboardLayout`. Verify sidebar drawer opens/closes correctly on mobile for NurseDashboard, DoctorDashboard, and SuperAdminDashboard. | |
| 16 | **Password reset flow** | No "Forgot Password?" link exists on the login page. Add the link and build the reset email flow (send token → verify → set new password). | Backend: `POST /auth/forgot-password`, `POST /auth/reset-password`. |

---

## 🔵 Low Priority / Polish

| # | Area | Task | Notes |
|---|------|------|-------|
| 17 | **Landing Page — Appointment booking CTA** | The "Book Appointment" hero button currently navigates to `/login`. Once task #10 is done, update it to navigate to `/book-appointment`. | |
| 18 | **Theme toggle (dark mode)** | `ThemeToggle.jsx` component exists but dark mode tokens in `index.css` are defined under `.dark` class. Wire toggle to MUI `ThemeProvider` with `mode: 'dark'` and apply Mantis dark palette. | |
| 19 | **Notifications system** | In-app notification bell (top right) is present in `DashboardLayout` but the `/notifications` endpoint is not yet called. Connect it and show unread count badge. | Backend: `GET /notifications`, `PATCH /notifications/:id/read`. |
| 20 | **Doctor — SOAP note templates** | DoctorDashboard has an AI assistant but no structured note template UI. Add a "Draft SOAP Note" button per patient that pre-fills a structured text editor using the AI. | |
| 21 | **Handoff — PDF export** | Add "Export as PDF" to the ViewHandoffModal so nurses can print or share a handoff report. | Use `jsPDF` (already a dependency in VendorDashboard). |
| 22 | **Doctor Signup — specialisation field** | DoctorSignup form may be missing a `specialisation` dropdown. Confirm the field exists and maps to the backend `POST /auth/doctor/register` payload. | |
| 23 | **Error boundary** | No React error boundary wraps the dashboard pages. Add a top-level `ErrorBoundary` component so a single component crash doesn't blank the whole app. | |
| 24 | **Docker: volume-mount source code for dev** | Currently every code change requires `docker compose build`. Add a dev `docker-compose.override.yml` that volume-mounts `./frontend/src` and `./backend` so changes hot-reload without rebuilding. | |
| 25 | **Backend: rate limiting** | No rate limiting on login endpoints. Add `flask-limiter` to prevent brute-force attacks on `/auth/*/login`. | |

---

## ✅ Completed (this session)

- Login page redesigned: split-panel with Role dropdown + Email + Password (no dialog popup).
- Landing page hero: real `hero-hospital.jpg` background image with gradient overlay.
- Team cards use real doctor/nurse photos.
- Landing page navbar: proper fixed-header height, nav-link gap, 24/7 badge alignment fixed.
- Duplicate "Manage Slots" button removed from DoctorDashboard PageHeaders (kept in sidebar only).
- Reusable `RoleChatPanel` component created.
- AI chat panel added to Lab, Pharmacist, Manager, Vendor dashboards.
- Role-specific system prompts implemented for all 7 roles (`role_prompts.py`).
- `ask_with_system_prompt()` universal Groq function added to `chatbot.py`.
- Chatbot endpoints added: `/lab/chatbot`, `/pharmacist/chatbot`, `/manager/chatbot`, `/vendor/chatbot`.
- SuperAdmin: Deactivate replaces Delete for all staff; Add Nurse; Nurse-Patient assignment view.
- NurseDashboard: removed nurse management and inventory (admin-only features).
- AppointmentCalendar: fixed 7-column CSS grid (Sun/Sat same-column bug resolved).
