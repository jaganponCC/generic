/** dd/mm/yyyy display ↔ ISO yyyy-mm-dd for API */

export function isoToDisplay(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    return `${m[3]}/${m[2]}/${m[1]}`;
}

export function displayToIso(display) {
    if (!display || typeof display !== 'string') return '';
    const t = display.trim();
    const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return '';
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    const y = m[3];
    return `${y}-${mo}-${d}`;
}

export function formatDisplayDate(value) {
    if (!value) return '';
    if (typeof value === 'string' && value.includes('-') && value.length >= 10) {
        return isoToDisplay(value.slice(0, 10));
    }
    try {
        const dt = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(dt.getTime())) return '';
        const dd = String(dt.getDate()).padStart(2, '0');
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mm}/${dt.getFullYear()}`;
    } catch {
        return '';
    }
}

export function maskDateInput(raw) {
    const digits = String(raw || '').replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** 12-hour clock with AM/PM (explicit; avoids locales that default to 24-hour). */
export function formatTime12h(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });
}

/** `HH:mm` / `HH:mm:ss` strings → localized 12h label (appointment slot picker). */
export function formatHmString12h(isoHm) {
    const parts = String(isoHm ?? '').trim().split(':');
    const h = Number.parseInt(parts[0], 10);
    const m = Number.parseInt(parts[1] ?? '0', 10);
    if (Number.isNaN(h) || Number.isNaN(m)) return '';
    return formatTime12h(new Date(2000, 0, 1, h, m, 0, 0));
}
