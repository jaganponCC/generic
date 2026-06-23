# appointment_service.py — Schedule-Driven Appointment Service (PostgreSQL)

from __future__ import annotations

import uuid as uuid_std
from datetime import datetime, timedelta, date, time
from typing import Any, Optional, Tuple

from sqlalchemy import not_

from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.appointment import Appointment
from db.models.doctor_profile import DoctorProfile
from db.models.doctor_schedule import DoctorSchedule
from db.models.department import Specialization
import logging

logger = logging.getLogger(__name__)

_BLOCKED_STATUSES = ('cancelled', 'rejected')

# Appointment rows in these statuses are ignored when checking duplicate visits for one calendar day.
_PATIENT_DAY_OPEN_STATUSES = ('cancelled', 'rejected')

# Completed / in-progress bookings still occupy the patient's day (no second OPD booking same day).
_PATIENT_SCHEDULE_CLOSED_STATUSES = ('cancelled', 'rejected', 'completed')


def _minutes_from_midnight(t: time) -> int:
    return int(t.hour) * 60 + int(t.minute)


def appointment_interval_minutes(
    start_time: time | None,
    end_time: time | None = None,
    estimated_duration_min: Optional[int] = None,
    *,
    default_duration_min: int = 30,
) -> tuple[int, int]:
    """Return [start,end) minute-of-day bounds for overlap checks."""
    if not start_time:
        raise ValueError('start_time required')
    sm = _minutes_from_midnight(start_time)
    if end_time:
        em = max(_minutes_from_midnight(end_time), sm + 15)
        return sm, em
    dur = int(estimated_duration_min) if estimated_duration_min is not None else default_duration_min
    return sm, sm + max(dur, 15)


def patient_booking_conflict(
    session,
    patient_id,
    appt_date: date,
    start_time: time,
    *,
    end_time: time | None = None,
    estimated_duration_min: Optional[int] = None,
    exclude_appointment_id=None,
    default_duration_min: int = 30,
) -> Optional[str]:
    """
    If this patient already has an active appointment overlapping [start,end) on appt_date,
    return an error message. Otherwise None.
    """
    try:
        pid = uuid_std.UUID(str(patient_id))
    except (ValueError, TypeError, AttributeError):
        return None

    try:
        nw_s, nw_e = appointment_interval_minutes(
            start_time,
            end_time,
            estimated_duration_min,
            default_duration_min=default_duration_min,
        )
    except ValueError:
        return None

    q = session.query(Appointment).filter(
        Appointment.patient_id == pid,
        Appointment.date == appt_date,
        Appointment.is_active == True,
        Appointment.start_time.isnot(None),
        not_(Appointment.status.in_(tuple(_PATIENT_SCHEDULE_CLOSED_STATUSES))),
    )
    if exclude_appointment_id is not None:
        try:
            exid = uuid_std.UUID(str(exclude_appointment_id))
            q = q.filter(Appointment.id != exid)
        except (ValueError, TypeError, AttributeError):
            pass

    for a in q.all():
        if not a.start_time:
            continue
        os_min, oe_min = appointment_interval_minutes(
            a.start_time,
            a.end_time,
            a.estimated_duration_min,
            default_duration_min=default_duration_min,
        )
        if nw_s < oe_min and os_min < nw_e:
            return (
                'This patient already has an appointment overlapping that date and time. '
                'Cancel or reschedule the existing booking first.'
            )
    return None


def _intervals_overlap_mm(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    """Half-open [start, end) in minutes-from-midnight."""
    return a_start < b_end and b_start < a_end


def doctor_calendar_conflict(
    session,
    doctor_id,
    appt_date: date,
    start_time: time,
    *,
    end_time: time | None = None,
    estimated_duration_min: Optional[int] = None,
    exclude_appointment_id=None,
    default_duration_min: int = 30,
) -> Optional[str]:
    """
    If placing a booking on doctor_id's calendar on appt_date would overlap another
    non-cancelled/rejected booking (using each row's duration), return an error string.
    """
    try:
        nw_s, nw_e = appointment_interval_minutes(
            start_time,
            end_time,
            estimated_duration_min,
            default_duration_min=default_duration_min,
        )
    except ValueError:
        return None

    appts = (
        session.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.date == appt_date,
            Appointment.status.notin_(_BLOCKED_STATUSES),
            Appointment.is_active == True,
            Appointment.start_time.isnot(None),
        )
        .all()
    )
    exclude_uuid = None
    if exclude_appointment_id is not None:
        try:
            exclude_uuid = uuid_std.UUID(str(exclude_appointment_id))
        except (ValueError, TypeError, AttributeError):
            pass

    for a in appts:
        if exclude_uuid is not None and a.id == exclude_uuid:
            continue
        if not a.start_time:
            continue
        os_min, oe_min = appointment_interval_minutes(
            a.start_time,
            a.end_time,
            a.estimated_duration_min,
            default_duration_min=default_duration_min,
        )
        if _intervals_overlap_mm(nw_s, nw_e, os_min, oe_min):
            return (
                'This time overlaps an existing booking for this dentist. '
                'Choose another start time that fits around scheduled treatments.'
            )
    return None


def doctor_busy_intervals_minutes(
    session,
    doctor_id,
    appt_date: date,
    *,
    exclude_appointment_id=None,
    default_duration_min: int = 30,
) -> list[tuple[int, int]]:
    """Intervals [start,end) in minutes from midnight for active bookings blocking the chair."""
    appts = (
        session.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.date == appt_date,
            Appointment.status.notin_(_BLOCKED_STATUSES),
            Appointment.is_active == True,
            Appointment.start_time.isnot(None),
        )
        .all()
    )
    exclude_uuid = None
    if exclude_appointment_id is not None:
        try:
            exclude_uuid = uuid_std.UUID(str(exclude_appointment_id))
        except (ValueError, TypeError, AttributeError):
            pass
    intervals: list[tuple[int, int]] = []
    for a in appts:
        if exclude_uuid is not None and a.id == exclude_uuid:
            continue
        try:
            s_m, e_m = appointment_interval_minutes(
                a.start_time,
                a.end_time,
                a.estimated_duration_min,
                default_duration_min=default_duration_min,
            )
        except ValueError:
            continue
        intervals.append((s_m, e_m))
    return intervals


def patient_same_day_appointment_conflict(
    session,
    patient_id,
    appt_date: date,
    *,
    exclude_appointment_id=None,
) -> Optional[str]:
    """
    Enforce one OPD/clinical visit booking per patient per calendar day across all doctors.
    Cancelled/rejected appointments do not block; rescheduling an appointment should pass
    exclude_appointment_id so its row is ignored.
    """
    try:
        pid = uuid_std.UUID(str(patient_id))
    except (ValueError, TypeError, AttributeError):
        return None

    q = session.query(Appointment).filter(
        Appointment.patient_id == pid,
        Appointment.date == appt_date,
        Appointment.is_active == True,
        not_(Appointment.status.in_(tuple(_PATIENT_DAY_OPEN_STATUSES))),
    )
    if exclude_appointment_id is not None:
        try:
            exid = uuid_std.UUID(str(exclude_appointment_id))
            q = q.filter(Appointment.id != exid)
        except (ValueError, TypeError, AttributeError):
            pass

    if q.limit(1).first() is not None:
        return (
            'This patient already has a clinical visit booked for this date. '
            'Cancel/reschedule that appointment before booking another on the same day.'
        )
    return None


def _shift_for_hour(hour: int) -> str:
    if 6  <= hour < 12: return 'Morning'
    if 12 <= hour < 17: return 'Afternoon'
    if 17 <= hour < 21: return 'Evening'
    return 'Night'


def _generate_slots(start_str: str, end_str: str, slot_minutes: int) -> list:
    """Generate list of {start, end, shift} from HH:MM strings."""
    slots = []
    try:
        cur   = datetime.strptime(start_str, '%H:%M')
        end   = datetime.strptime(end_str,   '%H:%M')
        delta = timedelta(minutes=max(slot_minutes, 15))
        while cur + delta <= end:
            slots.append({
                'start': cur.strftime('%H:%M'),
                'end':   (cur + delta).strftime('%H:%M'),
                'shift': _shift_for_hour(cur.hour),
            })
            cur += delta
    except Exception as e:
        logger.error(f'_generate_slots error: {e}')
    return slots


class AppointmentService:
    def __init__(self):
        self.Session = get_session_factory()

    # ── Services ──────────────────────────────────────────────────────────────

    def get_services(self):
        with self.Session() as s:
            specs = s.query(Specialization).all()
            return [{'service_id': str(sp.id), 'service_name': sp.name, 'category': 'Consultation'} for sp in specs]

    # ── Doctors ───────────────────────────────────────────────────────────────

    def get_active_doctors(self, date_str: str = None, department: str = None, specialization_name: str = None):
        """
        Return active doctors. If date_str is given, each doctor includes
        available_on_date (bool) and slots_available (int) for that date.
        Optionally filter by department or specialization_name.
        """
        target_day = None
        if date_str:
            try:
                target_day = date.fromisoformat(date_str).strftime('%A')
            except ValueError:
                pass

        with self.Session() as s:
            from services.clinical_doctor import clinical_practitioner_users
            doctors = clinical_practitioner_users(s, active_only=True)

            result = []
            for d in doctors:
                prof      = d.doctor_profile
                dept_name = (prof.department     or '') if prof else ''
                spec_name = (prof.specialization or 'General') if prof else 'General'

                if department         and dept_name != department:         continue
                if specialization_name and spec_name != specialization_name: continue

                schedules = s.query(DoctorSchedule).filter_by(doctor_id=d.id, is_available=True).all()

                available_on_date = False
                slots_available   = 0

                if target_day:
                    day_scheds = [sc for sc in schedules if sc.day_of_week == target_day]
                    if day_scheds:
                        available_on_date = True
                        try:
                            avail_date = date.fromisoformat(date_str)
                        except ValueError:
                            avail_date = None
                        busy: list[tuple[int, int]] = []
                        if avail_date:
                            busy = doctor_busy_intervals_minutes(s, str(d.id), avail_date)
                        for sc in day_scheds:
                            dur = max(int(sc.slot_duration or 30), 15)
                            for sl in _generate_slots(sc.start_time, sc.end_time, dur):
                                st = datetime.strptime(sl['start'], '%H:%M').time()
                                et = datetime.strptime(sl['end'], '%H:%M').time()
                                gs, ge = _minutes_from_midnight(st), _minutes_from_midnight(et)
                                if not any(
                                    _intervals_overlap_mm(gs, ge, bs, be) for bs, be in busy
                                ):
                                    slots_available += 1

                result.append({
                    'user_id':           str(d.id),
                    'full_name':         d.full_name,
                    'email':             d.email or '',
                    'specialization':    spec_name,
                    'department':        dept_name,
                    'license_number':    (prof.license_number or '') if prof else '',
                    'has_schedule':      len(schedules) > 0,
                    'available_on_date': available_on_date,
                    'slots_available':   slots_available,
                })

        return result

    def get_doctors_by_service(self, service_id):
        with self.Session() as s:
            spec = s.query(Specialization).filter_by(id=service_id).first()
            if not spec:
                return []
        return self.get_active_doctors(specialization_name=spec.name)

    # ── Availability ──────────────────────────────────────────────────────────

    def get_doctor_availability(self, doctor_id: str, date_str: str) -> dict:
        """
        Return slots for a doctor on a date — one grid cell per configured slot_duration (often 30 min).
        Each slot marks available=False if its time span overlaps any active booking interval
        (using stored end_time / estimated_duration).
        """
        try:
            target_date = date.fromisoformat(date_str)
        except ValueError:
            return {'available': False, 'message': 'Invalid date format'}

        target_day = target_date.strftime('%A')

        with self.Session() as s:
            schedules = s.query(DoctorSchedule).filter_by(
                doctor_id=doctor_id, day_of_week=target_day, is_available=True
            ).order_by(DoctorSchedule.start_time).all()

            if not schedules:
                return {
                    'available':    False,
                    'date':         date_str,
                    'day_of_week':  target_day,
                    'slots':        [],
                    'message':      f'Doctor is not working on {target_day}s',
                }

            booked_busy = doctor_busy_intervals_minutes(s, doctor_id, target_date)
            all_slots = []
            for sc in schedules:
                dur = max(int(sc.slot_duration or 30), 15)
                for sl in _generate_slots(sc.start_time, sc.end_time, dur):
                    st = datetime.strptime(sl['start'], '%H:%M').time()
                    et = datetime.strptime(sl['end'], '%H:%M').time()
                    gs, ge = _minutes_from_midnight(st), _minutes_from_midnight(et)
                    overlaps = any(
                        _intervals_overlap_mm(gs, ge, bs, be) for bs, be in booked_busy
                    )
                    sl['available'] = not overlaps
                    all_slots.append(sl)

            all_slots.sort(key=lambda x: x['start'])

            return {
                'available':   any(sl['available'] for sl in all_slots),
                'date':        date_str,
                'day_of_week': target_day,
                'slots':       all_slots,
                'message':     '',
            }

    def check_slot_available(
        self,
        doctor_id: str,
        date_str: str,
        start_time_str: str,
        *,
        patient_id: Optional[str] = None,
        end_time: Any = None,
        estimated_duration_min: Optional[int] = None,
        exclude_appointment_id: Optional[str] = None,
    ) -> Tuple[bool, str]:
        """Returns (True, '') if the slot is free, (False, error_msg) otherwise."""
        try:
            target_day = date.fromisoformat(date_str).strftime('%A')
            appt_date = date.fromisoformat(date_str)
        except ValueError:
            return False, 'Invalid date'

        with self.Session() as s:
            schedules = s.query(DoctorSchedule).filter_by(
                doctor_id=doctor_id, day_of_week=target_day, is_available=True
            ).all()
            if not schedules:
                return False, f'Doctor is not working on {target_day}s'

            norm = (start_time_str or '').strip()
            if len(norm) >= 5:
                norm = norm[:5]
            else:
                return False, 'Invalid appointment time'

            # Verify the time is actually a valid slot within the schedule window
            valid_slots = set()
            for sc in schedules:
                for sl in _generate_slots(sc.start_time, sc.end_time, sc.slot_duration or 30):
                    valid_slots.add(sl['start'])

            if norm not in valid_slots:
                return False, 'Selected time is outside the doctor\'s working hours'

            try:
                start_slot = time.fromisoformat((start_time_str or '').strip())
            except ValueError:
                try:
                    start_slot = datetime.strptime(norm, '%H:%M').time()
                except ValueError:
                    return False, 'Invalid appointment time'

            d_cal = doctor_calendar_conflict(
                s,
                doctor_id,
                appt_date,
                start_slot,
                end_time=end_time,
                estimated_duration_min=estimated_duration_min,
                exclude_appointment_id=exclude_appointment_id,
            )
            if d_cal:
                return False, d_cal

            if patient_id:
                same_day = patient_same_day_appointment_conflict(
                    s,
                    patient_id,
                    appt_date,
                    exclude_appointment_id=exclude_appointment_id,
                )
                if same_day:
                    return False, same_day

                pend = patient_booking_conflict(
                    s,
                    patient_id,
                    appt_date,
                    start_slot,
                    end_time=end_time,
                    estimated_duration_min=estimated_duration_min,
                    exclude_appointment_id=exclude_appointment_id,
                )
                if pend:
                    return False, pend

        return True, ''

    # ── WhatsApp booking ──────────────────────────────────────────────────────

    def book_appointment_from_wa(self, patient_id, doctor_id, date_str, time_str, service_name='Consultation'):
        try:
            with self.Session() as s:
                import datetime as _dt

                raw_t = (time_str or '').strip()
                try:
                    st = _dt.time.fromisoformat(raw_t)
                except ValueError:
                    st = datetime.strptime(raw_t[:5], '%H:%M').time()

                pend = patient_same_day_appointment_conflict(s, patient_id, date.fromisoformat(date_str))
                if pend:
                    logger.info('book_appointment_from_wa blocked (same-day visit): %s', pend)
                    raise ValueError(pend)
                d_cal = doctor_calendar_conflict(
                    s, doctor_id, date.fromisoformat(date_str), st, estimated_duration_min=30,
                )
                if d_cal:
                    logger.info('book_appointment_from_wa blocked (doctor calendar): %s', d_cal)
                    raise ValueError(d_cal)
                pend = patient_booking_conflict(s, patient_id, date.fromisoformat(date_str), st)
                if pend:
                    logger.info('book_appointment_from_wa blocked (patient overlap): %s', pend)
                    raise ValueError(pend)

                appt = Appointment(
                    patient_id=patient_id,
                    doctor_id=doctor_id,
                    service_name=service_name,
                    date=date.fromisoformat(date_str),
                    start_time=st,
                    status='pending',
                    created_by='whatsapp',
                )
                s.add(appt)
                s.commit()
                return appt.to_dict()
        except ValueError:
            raise
        except Exception as e:
            logger.error(f'book_appointment_from_wa error: {e}')
            return None

    # ── Internal helpers ──────────────────────────────────────────────────────

    # ── Extra helpers (used by voice/WhatsApp booking) ────────────────────────

    @staticmethod
    def format_time_ampm(time_val) -> str:
        """Convert HH:MM string or time object to 12-hour format (e.g. '09:00' → '9:00 AM')."""
        try:
            if hasattr(time_val, 'hour'):
                h, m = time_val.hour, time_val.minute
            else:
                parts = str(time_val).split(':')
                h, m = int(parts[0]), int(parts[1])
            period = 'AM' if h < 12 else 'PM'
            return f"{h % 12 or 12}:{m:02d} {period}"
        except Exception:
            return str(time_val)

    def get_available_shifts(self, doctor_id: str, date_str: str) -> list:
        """Return shift blocks (start/end/shift) that have at least one free slot."""
        avail = self.get_doctor_availability(doctor_id, date_str)
        if not avail.get('available'):
            return []
        shift_bounds = {}
        for sl in avail.get('slots', []):
            if not sl.get('available'):
                continue
            shift = sl['shift']
            if shift not in shift_bounds:
                shift_bounds[shift] = {'start': sl['start'], 'end': sl['end'], 'shift': shift}
            else:
                shift_bounds[shift]['end'] = sl['end']
        return list(shift_bounds.values())

    def get_shift_slots(self, doctor_id: str, date_str: str, start: str, end: str) -> list:
        """Return available slots within a specific HH:MM time window."""
        avail = self.get_doctor_availability(doctor_id, date_str)
        return [
            sl for sl in avail.get('slots', [])
            if sl.get('available') and sl['start'] >= start and sl['end'] <= end
        ]

    def get_spoken_shifts(self, doctor_id: str, date_str: str) -> tuple:
        """
        Return (spoken_str, shifts_list) for the doctor on the given date.
        spoken_str is empty string if the doctor has no availability.
        """
        avail = self.get_doctor_availability(doctor_id, date_str)
        if not avail.get('available'):
            return '', []

        free_slots = [sl for sl in avail.get('slots', []) if sl.get('available')]
        if not free_slots:
            return '', []

        shift_groups: dict = {}
        for sl in free_slots:
            shift_groups.setdefault(sl['shift'], []).append(sl['start'])

        with self.Session() as s:
            doc = s.query(User).filter_by(id=doctor_id).first()
            doctor_name = doc.full_name if doc else 'the doctor'

        parts = []
        shifts_list = []
        for shift, times in shift_groups.items():
            first = self.format_time_ampm(times[0])
            last  = self.format_time_ampm(times[-1])
            parts.append(f"{shift}: {first} to {last}")
            shifts_list.append({'start': times[0], 'end': times[-1], 'shift': shift})

        spoken = (
            f"Doctor {doctor_name} is available on {date_str} in the following shifts: "
            f"{', '.join(parts)}. Which time would you prefer?"
        )
        return spoken, shifts_list

    def get_patient_appointments(self, patient_id: str) -> list:
        """Return all active appointments for a patient, most recent first."""
        with self.Session() as s:
            appts = s.query(Appointment).filter(
                Appointment.patient_id == patient_id,
                Appointment.is_active  == True,
            ).order_by(Appointment.date.desc(), Appointment.start_time.desc()).all()
            return [a.to_dict() for a in appts]

    def get_doctor_schedules(self, doctor_id: str) -> list:
        """Return the doctor's weekly schedule rows as dicts (for display/voice)."""
        with self.Session() as s:
            rows = s.query(DoctorSchedule).filter_by(
                doctor_id=doctor_id, is_available=True
            ).order_by(DoctorSchedule.day_of_week).all()
            return [
                {
                    'day_of_week': r.day_of_week,
                    'start_time':  r.start_time,
                    'end_time':    r.end_time,
                    'slot_duration': r.slot_duration or 30,
                }
                for r in rows
            ]
