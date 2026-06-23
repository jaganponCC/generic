-- v6: inventory is_active, vendor contact/GST, inventory_transactions table

ALTER TABLE inventory_items
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE inventory_items SET is_active = TRUE WHERE is_active IS NULL;

ALTER TABLE vendor_profiles
    ADD COLUMN IF NOT EXISTS contact_name VARCHAR(255);

ALTER TABLE vendor_profiles
    ADD COLUMN IF NOT EXISTS gst_number VARCHAR(50);

CREATE TABLE IF NOT EXISTS inventory_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    transaction_type VARCHAR(30) NOT NULL,
    quantity INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    reason TEXT,
    reference_type VARCHAR(50),
    reference_id VARCHAR(100),
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_inventory_transactions_item_id
    ON inventory_transactions(item_id);

CREATE INDEX IF NOT EXISTS ix_inventory_transactions_transaction_type
    ON inventory_transactions(transaction_type);
