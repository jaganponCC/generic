# public_routes.py — Unauthenticated dental product metadata

from flask import Blueprint, jsonify
from services.dental_domain import get_public_catalog

public_bp = Blueprint('public_bp', __name__)


@public_bp.route('/dental-catalog', methods=['GET'])
def dental_catalog():
    """Departments, specializations, treatments, experts — dental clinic scope only."""
    return jsonify({'success': True, **get_public_catalog()}), 200
