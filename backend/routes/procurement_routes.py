# procurement_routes.py - Procurement API Routes (Admin/Staff)

import logging
from flask import Blueprint, request, jsonify
from datetime import datetime

from auth import (token_required, admin_required, get_current_user)
from db import get_session_factory
from db.models.user import User
from db.models.procurement import PurchaseRequest, Quotation, PurchaseOrder
from db.models.inventory import InventoryItem
from db.models.role import Role
from services.inventory_service import consume_stock, restock_item, list_transactions

procurement_bp = Blueprint('procurement', __name__)
logger = logging.getLogger(__name__)

# ============ INVENTORY MANAGEMENT ============

@procurement_bp.route('/inventory', methods=['GET'])
@token_required
def get_inventory():
    try:
        Session = get_session_factory()
        with Session() as s:
            items = s.query(InventoryItem).filter_by(is_active=True).all()
            return jsonify({'success': True, 'items': [i.to_dict() for i in items]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@procurement_bp.route('/inventory', methods=['POST'])
@token_required
def add_inventory_item():
    try:
        data = request.json
        Session = get_session_factory()
        with Session() as s:
            new_item = InventoryItem(
                name=data['name'], category=data['category'],
                sku=data.get('sku') or None,
                quantity=data.get('quantity', 0), unit=data.get('unit', 'pcs'),
                reorder_level=data.get('reorder_level', 10),
                unit_price=float(data.get('unit_price', 0)),
                is_active=True,
            )
            s.add(new_item)
            s.commit()
            return jsonify({'success': True, 'item': new_item.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@procurement_bp.route('/inventory/<item_id>', methods=['PUT'])
@token_required
def update_inventory_item(item_id):
    try:
        data = request.json or {}
        Session = get_session_factory()
        with Session() as s:
            item = s.query(InventoryItem).filter_by(id=item_id, is_active=True).first()
            if not item:
                return jsonify({'success': False, 'error': 'Not found'}), 404
            for field in ('name', 'category', 'unit', 'sku', 'supplier', 'description'):
                if field in data:
                    setattr(item, field, data[field])
            if 'quantity' in data:
                item.quantity = int(data['quantity'])
            if 'reorder_level' in data:
                item.reorder_level = int(data['reorder_level'])
            if 'unit_price' in data:
                item.unit_price = float(data['unit_price'])
            s.commit()
            return jsonify({'success': True, 'item': item.to_dict()})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@procurement_bp.route('/inventory/consume', methods=['POST'])
@token_required
def consume_inventory():
    try:
        data = request.json or {}
        current_user = get_current_user()
        Session = get_session_factory()
        with Session() as s:
            item = consume_stock(
                s,
                data['item_id'],
                data['quantity'],
                reason=data.get('reason', ''),
                performed_by=current_user.get('user_id'),
                reference_type='manual',
            )
            s.commit()
            return jsonify({'success': True, 'item': item})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@procurement_bp.route('/inventory/restock', methods=['POST'])
@token_required
def restock_inventory():
    try:
        data = request.json or {}
        current_user = get_current_user()
        Session = get_session_factory()
        with Session() as s:
            item = restock_item(
                s,
                data['item_id'],
                data['quantity'],
                reason=data.get('reason', 'Manual restock'),
                performed_by=current_user.get('user_id'),
            )
            s.commit()
            return jsonify({'success': True, 'item': item})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@procurement_bp.route('/inventory/transactions', methods=['GET'])
@token_required
def get_inventory_transactions():
    try:
        limit = min(int(request.args.get('limit', 100)), 500)
        Session = get_session_factory()
        with Session() as s:
            txs = list_transactions(s, limit=limit)
            return jsonify({'success': True, 'transactions': txs})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ PURCHASE REQUESTS ============

@procurement_bp.route('/requests', methods=['GET'])
@token_required
def get_purchase_requests():
    try:
        Session = get_session_factory()
        with Session() as s:
            requests = s.query(PurchaseRequest).filter_by(is_deleted=False).order_by(PurchaseRequest.created_at.desc()).all()
            return jsonify({'success': True, 'requests': [r.to_dict() for r in requests]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@procurement_bp.route('/requests', methods=['POST'])
@token_required
def create_purchase_request():
    try:
        current_user = get_current_user()
        data = request.json
        Session = get_session_factory()
        with Session() as s:
            new_req = PurchaseRequest(
                request_number=f"REQ-{datetime.now().strftime('%Y%m%d%H%M%S')}",
                requester_id=current_user['user_id'],
                items=data.get('items', []),
                priority=data.get('priority', 'normal'),
                notes=data.get('notes', '')
            )
            s.add(new_req)
            s.commit()
            return jsonify({'success': True, 'request': new_req.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@procurement_bp.route('/requests/<request_id>/approve', methods=['PUT'])
@admin_required
def approve_purchase_request(request_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            req = s.query(PurchaseRequest).filter_by(id=request_id).first()
            if req:
                req.status = 'approved'
                s.commit()
                return jsonify({'success': True, 'message': 'Request approved'})
            return jsonify({'success': False, 'error': 'Not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ PURCHASE ORDERS ============

@procurement_bp.route('/orders', methods=['GET'])
@admin_required
def get_purchase_orders():
    try:
        Session = get_session_factory()
        with Session() as s:
            orders = s.query(PurchaseOrder).filter_by(is_deleted=False).order_by(PurchaseOrder.created_at.desc()).all()
            return jsonify({'success': True, 'orders': [o.to_dict() for o in orders]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
