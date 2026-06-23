# HMS Billing & Admission — Implementation Plan
_Last updated: 2026-04-28 | Status: Pending_

---

## Overview

Four phases to implement full OPD Billing, IPD Admission Workflow, Doctor's Orders
auto-billing, and Ward Pricing management. Each phase is independently deployable.

```
Phase 1 → Foundation models + BillingService + OPD trigger
Phase 2 → Admission flow (sidebar, ward selection, bed assignment)
Phase 3 → Doctor orders auto-billing (medicines + labs + daily charges)
Phase 4 → Itemised billing UI + Ward pricing manager
```

---

## Phase 1 — Foundation

> **Goal:** Create the data layer and billing service. Wire OPD auto-billing to the
> existing appointment completion endpoint. No new UI required.

### 1.1 — New DB Models

**File: `backend/db/models/ward.py`** _(create)_
```
Ward
  id                UUID  PK
  name              String(100)          "General Ward A", "ICU"
  ward_code         String(20)  UNIQUE   "WARD_A", "ICU"
  total_beds        Integer
  bed_rate_per_day  Float                charge per bed per day
  nurse_rate_per_day Float               nursing charge per day
  is_active         Boolean  default=True
  notes             Text  nullable
  created_at / updated_at
```

**File: `backend/db/models/bed.py`** _(create)_
```
Bed
  id                   UUID  PK
  ward_id              UUID  FK → wards.id
  bed_number           String(20)  UNIQUE   "ICU-01", "A-101"
  status               String(20)  default='available'
                         values: available | occupied | maintenance
  current_patient_id   UUID  FK → users.id  nullable
  created_at / updated_at
```

**File: `backend/db/models/admission.py`** _(create)_
```
Admission
  id                UUID  PK
  admission_number  String(30)  UNIQUE    "ADM-20260428-001"
  patient_id        UUID  FK → users.id
  admitted_by       UUID  FK → users.id   (front desk staff)
  doctor_id         UUID  FK → users.id   nullable
  ward_id           UUID  FK → wards.id
  bed_id            UUID  FK → beds.id
  admission_date    DateTime  default=now()
  discharge_date    DateTime  nullable
  admission_type    String(30)   elective | emergency | maternity | day_care
  admission_reason  Text
  status            String(20)  default='admitted'
                      values: admitted | discharged | transferred
  invoice_id        UUID  FK → invoices.id  nullable   (master IPD bill)
  notes             Text  nullable
  created_at / updated_at
```

**File: `backend/db/models/invoice_line_item.py`** _(create)_
```
InvoiceLineItem
  id            UUID  PK
  invoice_id    UUID  FK → invoices.id
  charge_type   String(30)
                  consultation | bed | ward | nurse | medicine | lab | procedure | other
  description   Text
  quantity      Float  default=1.0
  unit_price    Float
  amount        Float   (quantity × unit_price — store denormalised for audit)
  reference_id  UUID  nullable   (prescription.id / lab_request.id / admission.id)
  date          Date   (the date this charge applies to)
  created_at
```

- [ ] Create `backend/db/models/ward.py`
- [ ] Create `backend/db/models/bed.py`
- [ ] Create `backend/db/models/admission.py`
- [ ] Create `backend/db/models/invoice_line_item.py`

---

### 1.2 — Update Existing Models

**File: `backend/db/models/invoice.py`** _(update)_
```diff
+ invoice_type   String(20)  default='opd'    values: opd | ipd
+ admission_id   UUID  FK → admissions.id  nullable
```

**File: `backend/db/models/patient.py`** _(update)_
```diff
+ current_admission_id  UUID  FK → admissions.id  nullable
  # keep bed_number — sync it during admit/discharge for quick lookup
```

- [ ] Add `invoice_type` + `admission_id` columns to `Invoice`
- [ ] Add `current_admission_id` column to `PatientProfile`

---

### 1.3 — Register Models in `db/__init__.py`

- [ ] Import Ward, Bed, Admission, InvoiceLineItem so `init_db()` creates their tables

---

### 1.4 — BillingService

**File: `backend/services/billing_service.py`** _(create)_

| Method | Trigger | What it does |
|--------|---------|--------------|
| `create_opd_bill(appointment)` | PATCH /appointments status→completed | Creates Invoice (type=opd) + LineItem(consultation) |
| `create_admission_bill(admission)` | POST /admissions | Creates master Invoice (type=ipd) + Day-1 bed+nurse LineItems |
| `add_medicine_charges(prescription, admission)` | POST /doctor/prescriptions (if admitted) | Adds LineItem per medicine |
| `add_lab_charge(lab_request, admission)` | POST /lab/requests (if admitted) | Adds LineItem for test |
| `apply_daily_ward_charges(admission)` | Discharge OR nightly cron | Fills in bed+nurse LineItems for all unbilled days |
| `finalize_discharge_bill(admission)` | PATCH /admissions/<id>/discharge | Calls apply_daily_ward_charges → totals invoice |

**Idempotency keys (prevent double-billing):**
```
OPD:    unique on (patient_id, service_code='OPD_CONSULT', date, invoice_type='opd')
Daily:  unique on (invoice_id, charge_type IN ('bed','nurse'), date)
        use reference_id = f"DAY-{admission.id}-{date.isoformat()}"
```

- [ ] Create `backend/services/billing_service.py` with all 6 methods
- [ ] Add idempotency guard to `create_opd_bill`
- [ ] Add idempotency guard to daily charge loop

---

### 1.5 — Wire OPD Trigger

**File: `backend/routes/front_desk_routes.py`** _(update)_

```python
# PATCH /appointments/<appt_id>/status
# When new_status == 'completed':
from services.billing_service import BillingService
BillingService().create_opd_bill(appointment)
```

- [ ] Import and call `create_opd_bill` in the status-patch route
- [ ] Ensure failure of billing does NOT block the status update (try/except + log)

---

### 1.6 — Seed Default Wards

**File: `backend/db/seeds/seed_wards.py`** _(create)_
```
General Ward    WARD_GEN    bed=800   nurse=400
Ward A          WARD_A      bed=1000  nurse=500
Ward B          WARD_B      bed=1000  nurse=500
ICU             ICU         bed=4000  nurse=2000
Pediatrics      PEDS        bed=1200  nurse=600
Emergency       EMRG        bed=2000  nurse=800
Maternity       MAT         bed=1500  nurse=700
```

- [ ] Create `backend/db/seeds/seed_wards.py`
- [ ] Call from `app.py` `init_db` block (skip if wards already exist)

---

### Phase 1 Checklist Summary

- [ ] 1.1 — Four new model files created
- [ ] 1.2 — Invoice + PatientProfile updated
- [ ] 1.3 — Models registered in db/__init__.py
- [ ] 1.4 — BillingService created
- [ ] 1.5 — OPD trigger wired in appointment status route
- [ ] 1.6 — Default wards seeded
- [ ] Docker build passes, tables created on startup

---

---

## Phase 2 — Admission Flow

> **Goal:** Front desk can admit patients through a 3-step form. Ward + bed availability
> is live. Master IPD invoice is created automatically on admission.

### 2.1 — Admission & Ward Backend Routes

**File: `backend/routes/front_desk_routes.py`** _(update — add sections)_

#### Ward endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/frontdesk/wards` | List all wards + bed availability counts |
| POST | `/api/frontdesk/wards` | Create a new ward |
| PUT | `/api/frontdesk/wards/<ward_id>` | Update ward name / rates |
| GET | `/api/frontdesk/wards/<ward_id>/beds` | All beds in ward with status |
| POST | `/api/frontdesk/wards/<ward_id>/beds` | Add a bed to a ward |
| PUT | `/api/frontdesk/beds/<bed_id>` | Update bed status / number |

#### Admission endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/frontdesk/admissions` | List admissions (filter: active / all / patient_id) |
| POST | `/api/frontdesk/admissions` | Create admission (wraps Steps 1–3 atomically) |
| GET | `/api/frontdesk/admissions/<id>` | Admission detail + running bill summary |
| PATCH | `/api/frontdesk/admissions/<id>/discharge` | Discharge: finalise bill, free bed |

**POST /admissions — atomic transaction:**
```
1. Validate bed.status == 'available'
2. Create Admission record
3. Set bed.status = 'occupied', bed.current_patient_id = patient.id
4. Set patient_profile.current_admission_id = admission.id
5. Set patient_profile.bed_number = bed.bed_number
6. Call BillingService.create_admission_bill(admission)
   → creates Invoice(ipd) + LineItems for Day 1 bed + nurse
7. Set admission.invoice_id = invoice.id
8. COMMIT (all-or-nothing)
```

**PATCH /admissions/<id>/discharge — atomic transaction:**
```
1. Call BillingService.apply_daily_ward_charges(admission)
2. Call BillingService.finalize_discharge_bill(admission)
3. Set admission.status = 'discharged', discharge_date = now()
4. Set bed.status = 'available', bed.current_patient_id = null
5. Set patient_profile.current_admission_id = null
6. COMMIT
```

- [ ] Add ward CRUD endpoints to `front_desk_routes.py`
- [ ] Add admission CRUD + discharge endpoints
- [ ] Enforce atomic transaction (rollback on any step failure)
- [ ] Return bed grid data (available count, occupied count) in GET /wards

---

### 2.2 — Frontend: Admissions Sidebar Item

**File: `frontend/src/pages/FrontDeskDashboard.jsx`** _(update)_

Add to `sidebarGroups`:
```jsx
{ id: 'admissions', icon: <LocalHospitalOutlinedIcon />, label: 'Admissions' }
{ id: 'wards',      icon: <HotelOutlinedIcon />,         label: 'Ward Management' }
```

- [ ] Add `admissions` and `wards` to sidebar items list
- [ ] Add state: `const [admissions, setAdmissions] = useState([])`
- [ ] Add `loadAdmissions()` function calling GET /api/frontdesk/admissions
- [ ] Add `loadWards()` function calling GET /api/frontdesk/wards
- [ ] Render admissions view panel (table of active admissions)

---

### 2.3 — Frontend: Admission Multi-Step Form

**File: `frontend/src/components/AdmissionForm.jsx`** _(create)_

Three-step MUI Stepper:

**Step 0 — Patient Formalities**
```
• Search / select patient  (reuse patient search from BookAppointment)
• Display: name, DOB, blood group, emergency contact
• Fields:
    Admission Type    Select: Elective | Emergency | Maternity | Day Care
    Treating Doctor   Select (optional)
    Admission Reason  TextField (multiline)
    Notes             TextField (optional)
```

**Step 1 — Ward Selection**
```
• Grid of Ward cards showing:
    Ward name
    Bed Rate / day   ₹{bed_rate_per_day}
    Nurse Rate / day ₹{nurse_rate_per_day}
    Available beds   {count} / {total_beds}  (colour: green/amber/red)
• Click card to select ward
• Fetch GET /api/frontdesk/wards/<id>/beds on selection
```

**Step 2 — Bed Assignment**
```
• Grid of bed buttons inside selected ward:
    Green  = available  (clickable)
    Red    = occupied   (disabled, tooltip: "Patient: [name]")
    Grey   = maintenance (disabled)
• Click available bed → highlight selection
• Show summary card:
    Patient: [name]
    Ward:    [ward name]
    Bed:     [bed_number]
    Est. Day-1 Charge: ₹{bed_rate + nurse_rate}
• [Confirm Admission] button → POST /api/frontdesk/admissions
```

- [ ] Create `frontend/src/components/AdmissionForm.jsx`
- [ ] Wire to `FrontDeskDashboard` — open from "+ Admit Patient" button
- [ ] On success: show admission number, refresh admissions list

---

### 2.4 — Frontend: Admissions List View

Inside `FrontDeskDashboard` admissions panel:

```
Table columns:
  Adm. No. | Patient | Ward / Bed | Doctor | Admitted On | Days | Est. Bill | Status | Actions
Actions:
  [View Bill]    → navigate to billing view with patient pre-selected
  [Discharge]    → confirmation dialog → PATCH /admissions/<id>/discharge
```

- [ ] Build admissions table in `FrontDeskDashboard`
- [ ] Add discharge confirmation dialog
- [ ] Show days admitted counter (computed from admission_date)

---

### Phase 2 Checklist Summary

- [ ] 2.1 — Ward + Admission backend routes
- [ ] 2.2 — Sidebar items added
- [ ] 2.3 — AdmissionForm multi-step component
- [ ] 2.4 — Admissions list + discharge action
- [ ] Docker build passes end-to-end

---

---

## Phase 3 — Doctor Orders Auto-Billing

> **Goal:** Every prescription and lab request for an admitted patient automatically
> adds a line item to that patient's open IPD invoice.

### 3.1 — Extend Doctor Prescription Endpoint

**File: `backend/routes/doctor_routes.py`** _(update)_

After saving prescription:
```python
# Check if patient is currently admitted
from services.billing_service import BillingService
from db.models.patient import PatientProfile

profile = s.query(PatientProfile).filter_by(user_id=patient_id).first()
if profile and profile.current_admission_id:
    admission = s.query(Admission).filter_by(id=profile.current_admission_id).first()
    if admission and admission.invoice_id:
        BillingService().add_medicine_charges(prescription, admission, session=s)
```

**Medicine unit price resolution (in order):**
```
1. Request body field: medicine.unit_price  (doctor can override)
2. Inventory lookup:   Inventory.unit_cost WHERE name ILIKE medicine.name LIMIT 1
3. billing_config:     medicine_default (₹200 default)
```

- [ ] Update prescription POST route to call `add_medicine_charges` when patient is admitted
- [ ] Implement unit price resolution (inventory → config → default)
- [ ] Log billing action to audit_log

---

### 3.2 — Extend Lab Request Endpoint

**File: `backend/routes/lab_routes.py`** _(update)_

After saving lab request:
```python
if profile and profile.current_admission_id:
    admission = ...
    BillingService().add_lab_charge(lab_request, admission, session=s)
```

**Lab rate resolution:**
```
1. billing_config.lab_map[test_name]   (exact match)
2. billing_config.default_lab_rate     (₹350 default)
```

- [ ] Update lab request POST route to call `add_lab_charge` when patient is admitted
- [ ] Implement test rate lookup from billing_config

---

### 3.3 — Daily Ward Charges Trigger

Two options — implement Option A now, Option B later:

**Option A: On-Discharge Calculation (implement now)**
```
When PATCH /admissions/<id>/discharge is called:
  apply_daily_ward_charges(admission) calculates all unbilled days at once.
  Simple — no background job needed.
```

**Option B: Nightly Cron (future)**
```
APScheduler job at 00:05 daily:
  For each admission WHERE status='admitted':
    apply_daily_ward_charges(admission)
    COMMIT
```

- [ ] Confirm Option A is wired in discharge route (Phase 2 already includes this)
- [ ] Add TODO comment in billing_service.py for future cron upgrade

---

### 3.4 — Doctor Dashboard: "Will Be Billed" Indicator

**File: `frontend/src/pages/DoctorDashboard.jsx`** _(update)_

In the prescription form, if the selected patient has an active admission:
```jsx
{patientIsAdmitted && (
  <Alert severity="info" icon={<ReceiptIcon />}>
    This patient is currently admitted. Prescribed medicines will be
    automatically added to their IPD bill.
  </Alert>
)}
```

- [ ] Check `patient.current_admission_id` when doctor selects a patient
- [ ] Show billing info banner in prescription form
- [ ] Show same banner in lab request form

---

### 3.5 — Pharmacist: Link Dispense to Billing

**File: `backend/routes/pharmacist_routes.py`** _(update)_

When pharmacist marks prescription as dispensed:
```
If prescription already has a LineItem (medicine charge already added at order time)
  → no action needed, charge was created at prescription time

If no LineItem exists yet (fallback for non-admitted walk-in with dispensed medicines)
  → optionally create OPD medicine charge
```

- [ ] Add check in dispense endpoint — avoid double-billing for admitted patients
- [ ] Document the intended flow in a code comment

---

### Phase 3 Checklist Summary

- [ ] 3.1 — Prescription POST → auto-add medicine line items
- [ ] 3.2 — Lab request POST → auto-add lab line item
- [ ] 3.3 — Daily ward charges on discharge (Option A confirmed)
- [ ] 3.4 — Doctor UI shows "will be billed" banner
- [ ] 3.5 — Pharmacist dispense doesn't double-bill admitted patients
- [ ] Docker build passes

---

---

## Phase 4 — Billing UI & Ward Pricing Manager

> **Goal:** Front desk sees an itemised bill broken down by charge type. Ward pricing
> can be managed without touching SystemSetting JSON directly.

### 4.1 — Extend Billing API Response

**File: `backend/routes/front_desk_routes.py`** _(update — GET /billing/<patient_id>)_

Current response returns flat `invoices` + `payments` arrays.
New response adds grouped line items:

```json
{
  "success": true,
  "bill": {
    "patient_id": "...",
    "patient_name": "...",
    "patient_display_id": "PAT-001",
    "admission_number": "ADM-20260428-001",
    "admission_type": "elective",
    "ward": "General Ward A",
    "bed_number": "A-101",
    "admission_date": "2026-04-20",
    "days_admitted": 8,
    "status": "unpaid",
    "subtotals": {
      "consultation": 500.0,
      "bed": 6400.0,
      "nurse": 3200.0,
      "medicine": 1250.0,
      "lab": 700.0,
      "other": 0.0
    },
    "gross_total": 12050.0,
    "discount": 0.0,
    "other_charges": 0.0,
    "grand_total": 12050.0,
    "paid_amount": 5000.0,
    "balance": 7050.0,
    "line_items": [
      { "charge_type": "bed", "description": "Bed — Day 1", "quantity": 1,
        "unit_price": 800, "amount": 800, "date": "2026-04-20" },
      ...
    ],
    "payments": [ ... ]
  }
}
```

- [ ] Query `InvoiceLineItem` for the patient's open IPD invoice
- [ ] Group and sum by `charge_type`
- [ ] Return `line_items` array and `subtotals` dict
- [ ] Maintain backward-compat with OPD-only patients (empty line_items is fine)

---

### 4.2 — Frontend: Itemised Bill View

**File: `frontend/src/pages/FrontDeskDashboard.jsx`** _(update — billing view)_

Replace the current flat invoices table with grouped sections:

```
┌─ Bill Header Card ───────────────────────────────────────┐
│  Patient Name  [PAT-001]  [Ward A / Bed A-101]  [8 days] │
│  Status chip   Balance ₹7,050                            │
└──────────────────────────────────────────────────────────┘

┌─ Charge Breakdown ──────────┐  ┌─ Payments ─────────────┐
│  Consultation    ₹500       │  │  Cash  ₹5,000  Apr 22  │
│  Bed (8 days)   ₹6,400      │  │                        │
│  Nursing        ₹3,200      │  │  [+ Record Payment]    │
│  Medicines      ₹1,250      │  └────────────────────────┘
│  Lab Tests      ₹700        │
│  ─────────────────────────  │
│  Gross Total    ₹12,050     │
│  Discount       ₹0          │
│  Grand Total    ₹12,050     │
│  Paid           ₹5,000      │
│  Balance        ₹7,050      │
└─────────────────────────────┘

[+ Add Misc Charge]   [Apply Discount]   [Print Bill]
```

- [ ] Build subtotals summary card
- [ ] Build line items expandable table (grouped by charge_type, collapsible)
- [ ] Add "Add Misc Charge" button → POST /api/frontdesk/invoices/line-items
- [ ] Add "Apply Discount" button → negative line item
- [ ] Add "Print Bill" → browser `window.print()` with printable CSS class

---

### 4.3 — Ward Pricing Manager

**File: `frontend/src/pages/FrontDeskDashboard.jsx`** _(update — wards view)_

New "Ward Management" panel (view id: `'wards'`):

```
Tab 1: Wards
  Table: Ward Name | Code | Beds | Bed ₹/day | Nurse ₹/day | Occupied | Active | Edit
  [+ Add Ward] → inline form: name, code, total_beds, bed_rate, nurse_rate

Tab 2: Beds
  Select ward → grid of bed buttons
    Green = available   Red = occupied   Grey = maintenance
  [+ Add Bed]        → bed_number, ward
  [Set Maintenance]  → PUT /api/frontdesk/beds/<id> { status: 'maintenance' }
  [Set Available]    → PUT /api/frontdesk/beds/<id> { status: 'available' }
```

- [ ] Build wards table with edit-in-place for rates
- [ ] Build bed grid for selected ward
- [ ] Save button calls PUT /api/frontdesk/wards/<id>
- [ ] Show occupied beds with patient name tooltip

---

### 4.4 — POST: Add Line Item Manually

**File: `backend/routes/front_desk_routes.py`** _(update)_

```
POST /api/frontdesk/invoices/<invoice_id>/line-items
  body: { charge_type, description, quantity, unit_price, date }
  → create InvoiceLineItem, recalculate invoice.total
  → return updated bill
```

- [ ] Add route for manual line item creation
- [ ] Recalculate `invoice.total` after insertion
- [ ] Restrict to non-discharged admissions (guard against editing finalised bills)

---

### Phase 4 Checklist Summary

- [ ] 4.1 — Billing API returns grouped line items + subtotals
- [ ] 4.2 — Frontend itemised bill view with grouped breakdown
- [ ] 4.3 — Ward Management UI (wards table + bed grid)
- [ ] 4.4 — Manual line item POST endpoint
- [ ] Docker build passes end-to-end

---

---

## Cross-Cutting Concerns

### Billing Accuracy Guards

| Risk | Guard |
|------|-------|
| Double OPD bill | Unique check: `patient_id + service_code + date` before insert |
| Double daily charge | Unique `reference_id = DAY-{admission_id}-{date}` per line item |
| Medicine price missing | Resolution chain: request body → inventory → billing_config default |
| Discharge before bill finalised | Wrap discharge in transaction; bill is finalised before bed freed |
| Rate change mid-stay | Line items immutable once written; new rate applies from next day only |
| Discount / waiver | Negative line item (charge_type='other', unit_price < 0) |

### API Security

All new routes inherit `@role_required('front_desk', 'system_admin', 'hospital_manager')`.
Doctor prescription billing hook runs server-side — front end cannot skip it.

### Database Migrations

Because `init_db()` calls `Base.metadata.create_all()`, new tables are created
automatically on container start. Existing tables are **not** dropped.
For the two column additions (Invoice + PatientProfile), add `nullable=True` so
the migration is safe on a live database with existing rows.

---

## File Change Index

| File | Change Type | Phase |
|------|-------------|-------|
| `backend/db/models/ward.py` | CREATE | 1.1 |
| `backend/db/models/bed.py` | CREATE | 1.1 |
| `backend/db/models/admission.py` | CREATE | 1.1 |
| `backend/db/models/invoice_line_item.py` | CREATE | 1.1 |
| `backend/db/models/invoice.py` | UPDATE — add 2 columns | 1.2 |
| `backend/db/models/patient.py` | UPDATE — add 1 column | 1.2 |
| `backend/db/__init__.py` | UPDATE — register 4 new models | 1.3 |
| `backend/services/billing_service.py` | CREATE | 1.4 |
| `backend/db/seeds/seed_wards.py` | CREATE | 1.6 |
| `backend/routes/front_desk_routes.py` | UPDATE — OPD trigger, ward/admission routes, billing API | 1.5, 2.1, 4.1, 4.4 |
| `backend/routes/doctor_routes.py` | UPDATE — prescription billing hook | 3.1 |
| `backend/routes/lab_routes.py` | UPDATE — lab billing hook | 3.2 |
| `backend/routes/pharmacist_routes.py` | UPDATE — dispense double-bill guard | 3.5 |
| `frontend/src/pages/FrontDeskDashboard.jsx` | UPDATE — sidebar, admissions view, billing UI, ward manager | 2.2, 2.4, 4.2, 4.3 |
| `frontend/src/components/AdmissionForm.jsx` | CREATE | 2.3 |

---

## Status Tracker

| Phase | Status | Completed |
|-------|--------|-----------|
| Phase 1 — Foundation | Pending | — |
| Phase 2 — Admission Flow | Pending | — |
| Phase 3 — Doctor Orders Billing | Pending | — |
| Phase 4 — Billing UI & Ward Pricing | Pending | — |
