# routes/pharmacist_routes.py — Pharmacist API

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import date

from auth import pharmacist_required, role_required
from db import get_session_factory
from db.models.prescription import Prescription
from db.models.prescription_order import PrescriptionOrder, PrescriptionItem
from db.models.user import User
from db.models.inventory import InventoryItem

pharmacist_bp = Blueprint('pharmacist', __name__)


# ── Prescriptions ──

@pharmacist_bp.route('/prescriptions', methods=['GET'])
@role_required('pharmacist', 'doctor', 'system_admin')
def get_prescriptions():
    """Active prescription orders queue with all medicine items."""
    session = get_session_factory()()
    try:
        status = request.args.get('status', 'active')
        orders = (
            session.query(PrescriptionOrder)
            .filter(PrescriptionOrder.status == status)
            .order_by(PrescriptionOrder.created_at.desc())
            .limit(100)
            .all()
        )
        result = []
        for o in orders:
            d = o.to_dict()
            patient = session.query(User).filter(User.id == o.patient_id).first()
            doctor = session.query(User).filter(User.id == o.doctor_id).first()
            d['patient_name'] = patient.full_name if patient else 'Unknown'
            d['doctor_name'] = doctor.full_name if doctor else 'Unknown'
            result.append(d)
        return jsonify({'success': True, 'prescriptions': result}), 200
    finally:
        session.close()


@pharmacist_bp.route('/prescriptions/<order_id>/dispense', methods=['PUT'])
@pharmacist_required
def dispense_prescription(order_id):
    """Mark a prescription order as dispensed."""
    import uuid as _uuid
    session = get_session_factory()()
    try:
        order = session.query(PrescriptionOrder).filter(
            PrescriptionOrder.id == _uuid.UUID(order_id)
        ).first()
        if not order:
            return jsonify({'success': False, 'error': 'Prescription not found'}), 404

        order.status = 'dispensed'
        order.dispensed_by = get_jwt_identity()
        order.dispensed_at = date.today()
        session.commit()

        return jsonify({'success': True, 'message': 'Prescription dispensed', 'prescription': order.to_dict()}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── Inventory ──

@pharmacist_bp.route('/inventory', methods=['GET'])
@pharmacist_required
def get_inventory():
    """List medication inventory."""
    session = get_session_factory()()
    try:
        items = session.query(InventoryItem).order_by(InventoryItem.name).all()
        return jsonify({'success': True, 'inventory': [i.to_dict() for i in items]}), 200
    finally:
        session.close()


@pharmacist_bp.route('/inventory', methods=['POST'])
@pharmacist_required
def add_inventory_item():
    """Add new inventory item."""
    session = get_session_factory()()
    try:
        data = request.get_json()
        if not data.get('name'):
            return jsonify({'success': False, 'error': 'Item name is required'}), 400

        item = InventoryItem(
            name=data['name'].strip(),
            category=data.get('category', '').strip() or None,
            sku=data.get('sku', '').strip() or None,
            quantity=int(data.get('quantity', 0)),
            unit=data.get('unit', '').strip() or None,
            unit_price=float(data.get('unit_price', 0)),
            reorder_level=int(data.get('reorder_level', 10)),
            supplier=data.get('supplier', '').strip() or None,
            description=data.get('description', '').strip() or None,
        )
        session.add(item)
        session.commit()
        return jsonify({'success': True, 'message': 'Item added', 'item': item.to_dict()}), 201
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@pharmacist_bp.route('/inventory/<item_id>', methods=['PUT'])
@pharmacist_required
def update_inventory_item(item_id):
    """Update inventory item quantity or details."""
    session = get_session_factory()()
    try:
        data = request.get_json()
        item = session.query(InventoryItem).filter(InventoryItem.id == item_id).first()
        if not item:
            return jsonify({'success': False, 'error': 'Item not found'}), 404

        for field in ['name', 'category', 'sku', 'unit', 'supplier', 'description']:
            if field in data:
                setattr(item, field, data[field].strip() if isinstance(data[field], str) else data[field])
        for field in ['quantity', 'reorder_level']:
            if field in data:
                setattr(item, field, int(data[field]))
        if 'unit_price' in data:
            item.unit_price = float(data['unit_price'])

        session.commit()
        return jsonify({'success': True, 'message': 'Item updated', 'item': item.to_dict()}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── Pharmacist Chatbot ────────────────────────────────────────────────────────
@pharmacist_bp.route('/chatbot', methods=['POST'])
@pharmacist_required
def pharmacist_chatbot():
    """AI assistant for pharmacists using role-specific system prompt."""
    from services.chatbot import ask_with_system_prompt
    from services.role_prompts import get_system_prompt
    from flask_jwt_extended import get_jwt_identity, get_jwt

    try:
        data      = request.get_json() or {}
        messages  = data.get('messages', [])
        stats     = data.get('context', {})

        user_id   = get_jwt_identity()
        session   = get_session_factory()()
        try:
            user_row  = session.query(User).filter(User.id == user_id).first()
            user_data = {
                'full_name':     user_row.full_name if user_row else 'Pharmacist',
                'pharmacy_unit': stats.get('pharmacy_unit', 'Outpatient Pharmacy'),
            }
        finally:
            session.close()

        system_prompt = get_system_prompt('pharmacist', user_data, stats)
        answer = ask_with_system_prompt(system_prompt, messages)
        return jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
