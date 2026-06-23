import { io } from 'socket.io-client';

// API base URL — prefer /api (Vite/nginx proxy); fallback to direct backend in dev
export const API_BASE = import.meta.env.VITE_API_BASE || '/api';
/** Socket.IO: use current page origin so nginx can proxy /socket.io (avoids stale localhost build URLs). */
const SOCKET_URL =
    typeof window !== 'undefined'
        ? window.location.origin
        : (import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');

// Dental-only specializations (see config/dentalDomain.js)
export { DENTAL_SPECIALIZATIONS as SPECIALIZATIONS } from '../config/dentalDomain';

// ============ Role-Specific Auth Helpers ============

/** Canonical DB role for system administrator (login stores this key). */
export const ADMIN_AUTH_ROLE = 'system_admin';

/** Legacy/alternate keys that share the same session token. */
export const ROLE_AUTH_ALIASES = {
    system_admin: ['system_admin', 'super_admin'],
    super_admin: ['system_admin', 'super_admin'],
};

export const resolveAuthRoles = (role) => {
    if (!role) return [];
    return ROLE_AUTH_ALIASES[role] || [role];
};

export const isAdminRole = (role) => role === 'system_admin' || role === 'super_admin';

export const CLINICAL_WORKSPACE_KEY = 'clinical_workspace';

/** Chief dentist / clinic admin with a doctor profile can use the OPD dashboard. */
export const canActAsClinicalDoctor = (user) => Boolean(
    user?.is_clinical_doctor || user?.has_doctor_profile,
);

export const getClinicalWorkspace = () =>
    sessionStorage.getItem(CLINICAL_WORKSPACE_KEY) || 'admin';

export const setClinicalWorkspace = (mode) => {
    sessionStorage.setItem(CLINICAL_WORKSPACE_KEY, mode === 'doctor' ? 'doctor' : 'admin');
};

/** Token for /api/doctor when logged in as clinical admin. */
export const getClinicalDoctorToken = () => {
    const { token, user } = getRoleAuth(ADMIN_AUTH_ROLE);
    if (token && canActAsClinicalDoctor(user)) return token;
    return pickRoleToken('doctor') || sessionStorage.getItem('token');
};

const pickRoleToken = (role) => {
    for (const key of resolveAuthRoles(role)) {
        const t = sessionStorage.getItem(`${key}_token`);
        if (t) return t;
    }
    return sessionStorage.getItem('token');
};

const pickRoleUserStr = (role) => {
    for (const key of resolveAuthRoles(role)) {
        const u = sessionStorage.getItem(`${key}_user`);
        if (u) return u;
    }
    return sessionStorage.getItem('user');
};

/**
 * Save token and user for a specific role.
 * Keys: `${role}_token`, `${role}_user`
 * Uses sessionStorage so each tab has its own isolated session.
 * Also sets the generic `token`/`user` keys for backward compatibility.
 */
export const setRoleAuth = (role, token, user, options = {}) => {
    sessionStorage.setItem(`${role}_token`, token);
    sessionStorage.setItem(`${role}_user`, JSON.stringify(user));
    // Also set generic keys (used by PrivateRoute fallback)
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(user));
    if (
        !options.preserveWorkspace
        && isAdminRole(user?.role)
        && canActAsClinicalDoctor(user)
        && !sessionStorage.getItem(CLINICAL_WORKSPACE_KEY)
    ) {
        setClinicalWorkspace('admin');
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('clinical-auth-updated'));
    }
};

/**
 * Get token and user for a specific role.
 * Falls back to generic keys if role-specific not found.
 */
export const getRoleAuth = (role) => {
    const token = role ? pickRoleToken(role) : sessionStorage.getItem('token');
    const userStr = role ? pickRoleUserStr(role) : sessionStorage.getItem('user');
    let user = null;
    try { user = userStr ? JSON.parse(userStr) : null; } catch { user = null; }
    if (user && typeof user !== 'object') user = null;
    return { token, user };
};

/**
 * Clear only a specific role's auth data.
 * Does NOT clear other roles' tokens.
 */
export const clearRoleAuth = (role) => {
    for (const key of resolveAuthRoles(role)) {
        sessionStorage.removeItem(`${key}_token`);
        sessionStorage.removeItem(`${key}_user`);
    }
    const genericUser = JSON.parse(sessionStorage.getItem('user') || '{}');
    const cleared = resolveAuthRoles(role);
    if (cleared.includes(genericUser.role)) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
    }
};

/**
 * Remove every stored credential (any `*_token` / `*_user`, legacy `token`/`user`, clinical workspace).
 * Use before a fresh login so a previous user's role-specific keys cannot shadow the next session.
 */
export function purgeSessionCredentials() {
    try {
        const keysSnapshot = [];
        for (let i = 0; i < sessionStorage.length; i += 1) {
            const k = sessionStorage.key(i);
            if (k) keysSnapshot.push(k);
        }
        for (const key of keysSnapshot) {
            if (key.endsWith('_token') || key.endsWith('_user')) {
                sessionStorage.removeItem(key);
            }
        }
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        sessionStorage.removeItem(CLINICAL_WORKSPACE_KEY);
    } catch (_) {
        /* ignore */
    }
}

// ============ Socket.IO Client ============

let socket = null;

/**
 * Connect to Socket.IO server and authenticate with JWT.
 * Pass role to use role-specific token. Returns the socket instance.
 */
export const connectSocket = (role) => {
    const token = role ? pickRoleToken(role) : sessionStorage.getItem('token');
    if (!token) return null;

    if (socket?.connected) {
        socket.emit('authenticate', { token });
        return socket;
    }

    if (socket) {
        socket.disconnect();
        socket = null;
    }

    socket = io(SOCKET_URL, {
        path: '/socket.io',
        transports: ['polling', 'websocket'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
        socket.emit('authenticate', { token });
    });

    socket.on('authenticated', () => {});
    socket.on('auth_error', () => {});
    socket.on('disconnect', () => {});

    return socket;
};

/**
 * Get the current socket instance. Returns null if not connected.
 */
export const getSocket = () => socket;

/**
 * Disconnect the socket (call on logout).
 */
export const disconnectSocket = (role) => {
    if (socket) {
        const userStr = role
            ? (sessionStorage.getItem(`${role}_user`) || sessionStorage.getItem('user'))
            : sessionStorage.getItem('user');
        const user = JSON.parse(userStr || '{}');
        socket.emit('leave', { user_id: user.user_id, role: user.role });
        socket.disconnect();
        socket = null;
    }
};

// ============ REST API Helpers ============

/**
 * Get auth headers. Pass role to use role-specific token.
 */
export const getAuthHeaders = (role) => {
    let token = role ? pickRoleToken(role) : sessionStorage.getItem('token');
    if (role === 'doctor' && !token) {
        token = getClinicalDoctorToken();
    }
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
};

/** Fetch with role token; returns null and triggers logout hint if 401. */
export const authFetch = async (url, options = {}, role = null) => {
    const token = role ? pickRoleToken(role) : sessionStorage.getItem('token');
    if (!token) {
        const err = new Error('Not logged in');
        err.status = 401;
        throw err;
    }
    const headers = { ...getAuthHeaders(role), ...(options.headers || {}) };
    const res = await fetch(url, { ...options, headers, cache: options.cache || 'no-store' });
    if (res.status === 401) {
        const err = new Error('Session expired or unauthorized');
        err.status = 401;
        throw err;
    }
    return res;
};

/** Doctor/OPD API calls — chief admin in My OPD uses their practitioner token. */
export const getDoctorApiHeaders = () => {
    const { user: adminU } = getRoleAuth(ADMIN_AUTH_ROLE);
    const clinicalToken = getClinicalDoctorToken();
    if (clinicalToken && canActAsClinicalDoctor(adminU) && isAdminRole(adminU?.role)) {
        return {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${clinicalToken}`,
        };
    }
    return getAuthHeaders('doctor');
};

export const checkAuth = (role) => {
    if (role) return !!pickRoleToken(role);
    return !!sessionStorage.getItem('token');
};

/**
 * End the session locally: disconnect socket, wipe all stored auth keys, redirect.
 */
export const logout = (role, opts = {}) => {
    disconnectSocket(role);
    purgeSessionCredentials();
    const redirect = opts.redirect ?? '/';
    window.location.href = redirect;
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Format any date-like value as DD/MM/YYYY
export const fmtDate = (dateString) => {
    if (!dateString) return '—';
    try {
        const s = String(dateString).split('T')[0];
        const parts = s.split('-');
        if (parts.length === 3) {
            const [y, m, d] = parts;
            return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
        }
        return dateString;
    } catch {
        return dateString;
    }
};

// Format datetime (with time) as "27 Apr 2026, 10:30 AM"
export const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        const d = String(date.getDate()).padStart(2,'0');
        const mon = MONTHS[date.getMonth()];
        const y = date.getFullYear();
        const h = date.getHours();
        const min = String(date.getMinutes()).padStart(2,'0');
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        return `${d} ${mon} ${y}, ${h12}:${min} ${period}`;
    } catch {
        return dateString;
    }
};

// Format 24h time string (e.g. '09:00', '22:30') to AM/PM (e.g. '9:00 AM', '10:30 PM')
export const formatTimeAmPm = (time24) => {
    if (!time24) return '';
    try {
        const [h, m] = time24.split(':').map(Number);
        const period = h >= 12 ? 'PM' : 'AM';
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        return m > 0 ? `${h12}:${String(m).padStart(2, '0')} ${period}` : `${h12}:00 ${period}`;
    } catch {
        return time24;
    }
};

// Check connection status to the backend
export const checkConnectionStatus = async () => {
    try {
        const res = await fetch(`${API_BASE}/health`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
        return { connected: res.ok };
    } catch {
        return { connected: false };
    }
};

// Handle authentication errors
export const handleAuthError = (error, showNotify) => {
    if (error?.response?.status === 401 || error?.message?.includes('401')) {
        logout();
    } else if (showNotify) {
        showNotify('Network error. Please try again.', 'error');
    }
};