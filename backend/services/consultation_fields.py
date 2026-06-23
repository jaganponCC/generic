"""Map dental consultation API fields to persisted SOAP columns."""


def consultation_payload_from_request(data: dict) -> dict:
    """Accept new dental field names (and legacy SOAP keys) for storage."""
    return {
        'chief_complaint': (data.get('teeth_affected') or data.get('chief_complaint') or '').strip(),
        'subjective': (data.get('next_steps') or data.get('subjective') or '').strip(),
        'objective': (data.get('additional_notes') or data.get('objective') or '').strip(),
        'assessment': (data.get('diagnosis') or data.get('assessment') or '').strip(),
        'plan': (data.get('treatment') or data.get('plan') or '').strip(),
    }


def consultation_to_api(row) -> dict:
    """Expose dental consultation fields on API responses."""
    return {
        'id': str(row.id),
        'patient_id': str(row.patient_id),
        'doctor_id': str(row.doctor_id),
        'consultation_date': row.consultation_date.isoformat() if row.consultation_date else None,
        'chief_complaint': row.chief_complaint or '',
        'subjective': row.subjective or '',
        'objective': row.objective or '',
        'assessment': row.assessment or '',
        'plan': row.plan or '',
        'icd10_code': row.icd10_code or '',
        'icd10_description': row.icd10_description or '',
        'follow_up_date': row.follow_up_date.isoformat() if row.follow_up_date else None,
        'status': row.status,
        'created_at': row.created_at.isoformat() if row.created_at else None,
        'diagnosis': row.assessment or '',
        'treatment': row.plan or '',
        'teeth_affected': row.chief_complaint or '',
        'next_steps': row.subjective or '',
        'additional_notes': row.objective or '',
    }
