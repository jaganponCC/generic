# reminder_jobs.py — Appointment reminders via PostgreSQL

from datetime import datetime, timedelta, date
from logger_config import logger

_scheduler = None


def start_reminder_scheduler(app):
    global _scheduler
    if _scheduler is not None:
        return
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        _scheduler = BackgroundScheduler(daemon=True)
        _scheduler.add_job(
            func=_check_and_send_reminders,
            trigger='interval',
            minutes=30,
            id='appointment_reminders',
            name='Send appointment reminders',
            replace_existing=True,
            kwargs={'app': app}
        )
        _scheduler.start()
        logger.info("Appointment reminder scheduler started (runs every 30 minutes)")
    except ImportError:
        logger.warning("APScheduler not installed — reminder jobs disabled")
    except Exception as e:
        logger.error(f"Failed to start reminder scheduler: {e}")


def _check_and_send_reminders(app=None):
    try:
        from db import get_session_factory
        from db.models.appointment import Appointment
        from db.models.user import User

        now = datetime.now()
        tomorrow = (now + timedelta(hours=24)).date()
        today = now.date()

        Session = get_session_factory()
        with Session() as s:
            upcoming = (
                s.query(Appointment)
                .filter(
                    Appointment.status == 'confirmed',
                    Appointment.date >= today,
                    Appointment.date <= tomorrow,
                    Appointment.is_active == True,
                )
                .all()
            )

            if not upcoming:
                return

            logger.info(f"Found {len(upcoming)} appointments needing reminders")

            for appt in upcoming:
                patient = s.query(User).filter_by(id=appt.patient_id).first()
                doctor = s.query(User).filter_by(id=appt.doctor_id).first()
                if patient:
                    _send_reminder(appt, patient, doctor)

    except Exception as e:
        logger.error(f"Reminder check error: {e}")


def _send_reminder(appt, patient, doctor):
    appt_date = appt.date.isoformat() if appt.date else ''
    appt_time = appt.start_time.strftime('%I:%M %p') if appt.start_time else ''
    patient_name = patient.full_name
    doctor_name = f"Dr. {doctor.full_name}" if doctor else 'Doctor'
    patient_phone = patient.phone or ''
    patient_email = patient.email or ''

    msg = (
        f"Appointment Reminder\n\n"
        f"Dear {patient_name},\n"
        f"Your appointment with {doctor_name} is confirmed:\n"
        f"Date: {appt_date}\n"
        f"Time: {appt_time}\n\n"
        f"Please arrive 10 minutes early."
    )

    if patient_phone:
        try:
            from services.notification_service import NotificationService
            NotificationService.send_whatsapp_text(patient_phone, msg)
            logger.info(f"WhatsApp reminder sent to {patient_phone} for appt {appt.id}")
        except Exception as e:
            logger.warning(f"WhatsApp reminder failed for {appt.id}: {e}")

    if patient_email:
        try:
            from services.email_service import EmailService
            EmailService.send_appointment_reminder(
                patient_email, patient_name, doctor_name, appt_date, appt_time, str(appt.id)
            )
            logger.info(f"Email reminder sent to {patient_email} for appt {appt.id}")
        except Exception as e:
            logger.warning(f"Email reminder failed for {appt.id}: {e}")
