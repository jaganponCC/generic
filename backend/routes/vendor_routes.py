# vendor_routes.py - Vendor API Routes

from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from datetime import datetime
import logging

from auth import vendor_required, validate_credentials_pg
from db import get_session_factory
from db.models.user import User
from db.models.procurement import PurchaseRequest, Quotation, PurchaseOrder
from db.models.vendor_profile import VendorProfile

logger = logging.getLogger(__name__)
vendor_bp = Blueprint('vendor', __name__)

# ============ VENDOR AUTH ============

@vendor_bp.route('/login', methods=['POST'])
def vendor_login():
    """Vendor login logic."""
    try:
        data = request.json
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return jsonify({'success': False, 'error': 'Email and password required'}), 400
        
        user = validate_credentials_pg(email, password, role_key='vendor')
        if not user:
            return jsonify({'success': False, 'error': 'Invalid credentials or vendor not approved'}), 401

        access_token = create_access_token(
            identity=str(user.id),
            additional_claims={'role': 'vendor', 'email': user.email}
        )

        return jsonify({
            'success': True,
            'access_token': access_token,
            'user': user.to_dict()
        }), 200
        
    except Exception as e:
        logger.error(f"Vendor login failed: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ VENDOR DASHBOARD ============

@vendor_bp.route('/dashboard', methods=['GET'])
@vendor_required
def get_vendor_dashboard():
    """Get vendor dashboard data - RFQs and orders."""
    try:
        vendor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            # Open RFQs (all approved requests)
            open_requests = s.query(PurchaseRequest).filter_by(status='approved', is_deleted=False).order_by(PurchaseRequest.created_at.desc()).limit(20).all()
            
            # My Quotations
            my_quotations = s.query(Quotation).filter_by(vendor_id=vendor_id, is_deleted=False).order_by(Quotation.created_at.desc()).limit(20).all()
            
            # My Orders
            my_orders = s.query(PurchaseOrder).filter_by(vendor_id=vendor_id, is_deleted=False).order_by(PurchaseOrder.created_at.desc()).limit(20).all()
            
            stats = {
                'total_quotations': s.query(Quotation).filter_by(vendor_id=vendor_id).count(),
                'won_orders': s.query(PurchaseOrder).filter_by(vendor_id=vendor_id).count(),
                'pending_delivery': s.query(PurchaseOrder).filter(PurchaseOrder.vendor_id == vendor_id, PurchaseOrder.status.in_(['created', 'sent', 'acknowledged', 'shipped'])).count()
            }
            
            return jsonify({
                'success': True,
                'open_requests': [r.to_dict() for r in open_requests],
                'my_quotations': [q.to_dict() for q in my_quotations],
                'my_orders': [o.to_dict() for o in my_orders],
                'stats': stats
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ QUOTATIONS ============

@vendor_bp.route('/quotations', methods=['POST'])
@vendor_required
def submit_quotation():
    try:
        vendor_id = get_jwt_identity()
        data = request.json
        Session = get_session_factory()
        with Session() as s:
            # Check if already quoted
            existing = s.query(Quotation).filter_by(request_id=data['request_id'], vendor_id=vendor_id).first()
            if existing:
                return jsonify({'success': False, 'error': 'Already submitted a quotation for this request'}), 400
            
            new_quote = Quotation(
                request_id=data['request_id'],
                vendor_id=vendor_id,
                items=data.get('items', []),
                total_amount=float(data['total_amount']),
                notes=data.get('notes', '')
            )
            s.add(new_quote)
            s.commit()
            return jsonify({'success': True, 'message': 'Quotation submitted', 'quotation': new_quote.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ VENDOR PROFILE ============

@vendor_bp.route('/profile', methods=['GET'])
@vendor_required
def get_vendor_profile():
    try:
        vendor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            v = s.query(User).filter_by(id=vendor_id).first()
            if not v: return jsonify({'success': False, 'error': 'Not found'}), 404
            vd = v.to_dict()
            if v.vendor_profile: vd.update(v.vendor_profile.to_dict())
            return jsonify({'success': True, 'vendor': vd})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
