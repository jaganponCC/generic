"""Dental clinic inventory — stock levels, consumption, treatment-linked usage."""

from __future__ import annotations

import logging
import uuid

from db.models.inventory import InventoryItem
from db.models.inventory_transaction import InventoryTransaction
from services.dental_billing_service import _slug_id

logger = logging.getLogger(__name__)

# treatment catalog id → list of (inventory sku or name key, qty per procedure)
TREATMENT_USAGE_MAP = {
    'dental-consultation': [('lidocaine-cartridge', 1)],
    'scaling-polishing': [('prophy-paste-tube', 1), ('nitrile-gloves-m', 1)],
    'dental-filling-composite': [('composite-resin-a2', 1), ('bonding-agent', 1), ('nitrile-gloves-m', 1)],
    'root-canal-treatment-anterior': [('gutta-percha-pack', 1), ('endo-files-set', 1)],
    'root-canal-treatment-molar': [('gutta-percha-pack', 2), ('endo-files-set', 1)],
    'crown-metal-ceramic': [('crown-metal-ceramic-unit', 1)],
    'crown-zirconia-ceramic': [('crown-zirconia-unit', 1)],
    'tooth-extraction-simple': [('gauze-pack', 1), ('surgical-gloves', 1)],
    'surgical-extraction-impaction': [('gauze-pack', 2), ('surgical-gloves', 1)],
    'dental-implant-single': [('implant-kit-standard', 1)],
}

DEFAULT_DENTAL_INVENTORY = [
    ('lidocaine-cartridge', 'Lidocaine Cartridges', 'medicines', 120, 'cartridges', 25, 8.0),
    ('composite-resin-a2', 'Composite Resin A2', 'general_supplies', 45, 'syringes', 15, 450.0),
    ('crown-zirconia-unit', 'Zirconia Crown (lab unit)', 'general_supplies', 18, 'units', 5, 4500.0),
    ('crown-metal-ceramic-unit', 'Metal Ceramic Crown Unit', 'general_supplies', 12, 'units', 4, 2800.0),
    ('nitrile-gloves-m', 'Nitrile Gloves (M)', 'general_supplies', 80, 'boxes', 20, 350.0),
    ('prophy-paste-tube', 'Prophy Paste', 'general_supplies', 30, 'tubes', 8, 280.0),
    ('gutta-percha-pack', 'Gutta Percha Points', 'general_supplies', 25, 'packs', 6, 320.0),
    ('endo-files-set', 'Endo File Set (single use)', 'general_supplies', 40, 'sets', 10, 180.0),
    ('bonding-agent', 'Bonding Agent', 'general_supplies', 22, 'bottles', 6, 890.0),
    ('gauze-pack', 'Sterile Gauze Pack', 'general_supplies', 200, 'packs', 40, 45.0),
    ('surgical-gloves', 'Surgical Gloves', 'general_supplies', 60, 'pairs', 15, 25.0),
    ('implant-kit-standard', 'Dental Implant Kit', 'medical_equipment', 8, 'kits', 2, 12000.0),
    ('dental-bib-roll', 'Patient Bibs', 'general_supplies', 50, 'rolls', 10, 420.0),
    ('impression-material', 'Alginate Impression Material', 'lab_supplies', 35, 'packs', 8, 650.0),
]


def seed_dental_inventory(session) -> int:
    """Idempotent seed of dental consumables."""
    added = 0
    for sku, name, cat, qty, unit, reorder, price in DEFAULT_DENTAL_INVENTORY:
        row = session.query(InventoryItem).filter(
            (InventoryItem.sku == sku) | (InventoryItem.name == name)
        ).first()
        if row:
            if not row.sku:
                row.sku = sku
            continue
        session.add(InventoryItem(
            id=uuid.uuid4(),
            name=name,
            category=cat,
            sku=sku,
            quantity=qty,
            unit=unit,
            reorder_level=reorder,
            unit_price=price,
            is_active=True,
        ))
        added += 1
    return added


def _find_item(session, item_id: str = None, sku: str = None, name: str = None):
    if item_id:
        return session.query(InventoryItem).filter_by(id=item_id, is_active=True).first()
    if sku:
        return session.query(InventoryItem).filter_by(sku=sku, is_active=True).first()
    if name:
        return session.query(InventoryItem).filter(InventoryItem.name.ilike(name), InventoryItem.is_active == True).first()
    return None


def adjust_stock(
    session,
    item_id: str,
    delta: int,
    transaction_type: str,
    reason: str = '',
    performed_by=None,
    reference_type: str = None,
    reference_id: str = None,
) -> dict:
    item = _find_item(session, item_id=item_id)
    if not item:
        raise ValueError('Inventory item not found')
    delta = int(delta)
    new_qty = int(item.quantity or 0) + delta
    if new_qty < 0:
        raise ValueError(f'Insufficient stock for {item.name} (have {item.quantity}, need {abs(delta)})')
    item.quantity = new_qty
    tx = InventoryTransaction(
        id=uuid.uuid4(),
        item_id=item.id,
        transaction_type=transaction_type,
        quantity=abs(delta),
        quantity_after=new_qty,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        performed_by=performed_by,
    )
    session.add(tx)
    session.flush()
    _notify_stock_change(item, transaction_type)
    return item.to_dict()


def consume_stock(
    session,
    item_id: str,
    quantity: int,
    reason: str = '',
    performed_by=None,
    reference_type: str = None,
    reference_id: str = None,
) -> dict:
    qty = int(quantity)
    if qty <= 0:
        raise ValueError('quantity must be positive')
    return adjust_stock(
        session, item_id, -qty, 'consume', reason, performed_by, reference_type, reference_id,
    )


def restock_item(session, item_id: str, quantity: int, reason: str = '', performed_by=None) -> dict:
    qty = int(quantity)
    if qty <= 0:
        raise ValueError('quantity must be positive')
    return adjust_stock(session, item_id, qty, 'restock', reason, performed_by)


def consume_for_procedures(
    session,
    procedures: list,
    performed_by=None,
    reference_id: str = None,
) -> list[dict]:
    """Reduce inventory when doctor submits bill procedures."""
    results = []
    for proc in procedures or []:
        tid = (proc.get('id') or proc.get('treatment_id') or '').strip()
        if not tid and proc.get('name'):
            tid = _slug_id(proc.get('name'))
        usages = TREATMENT_USAGE_MAP.get(tid) or []
        for sku, per_qty in usages:
            item = _find_item(session, sku=sku)
            if not item:
                continue
            try:
                consume_stock(
                    session,
                    str(item.id),
                    per_qty,
                    reason=f"Procedure: {proc.get('name') or tid}",
                    performed_by=performed_by,
                    reference_type='opd_bill',
                    reference_id=reference_id,
                )
                results.append({'sku': sku, 'quantity': per_qty, 'item': item.name})
            except ValueError as e:
                logger.warning('Inventory consume skipped: %s', e)
                results.append({'sku': sku, 'error': str(e)})
    return results


def list_transactions(session, limit: int = 100) -> list[dict]:
    rows = (
        session.query(InventoryTransaction)
        .order_by(InventoryTransaction.created_at.desc())
        .limit(limit)
        .all()
    )
    out = []
    for tx in rows:
        item = session.query(InventoryItem).filter_by(id=tx.item_id).first()
        out.append(tx.to_dict(item_name=item.name if item else ''))
    return out


def low_stock_items(session, limit: int = 10) -> list[dict]:
    items = (
        session.query(InventoryItem)
        .filter(InventoryItem.is_active == True)
        .filter(InventoryItem.quantity <= InventoryItem.reorder_level)
        .order_by(InventoryItem.quantity.asc())
        .limit(limit)
        .all()
    )
    return [i.to_dict() for i in items]


def _notify_stock_change(item: InventoryItem, action: str):
    try:
        from services.socket_service import notify_inventory_updated, notify_low_stock
        payload = {**item.to_dict(), 'current_quantity': int(item.quantity or 0), 'action': action}
        notify_inventory_updated(payload, action=action)
        if item.quantity <= item.reorder_level:
            notify_low_stock(payload)
    except Exception as e:
        logger.debug('Inventory socket notify skipped: %s', e)
