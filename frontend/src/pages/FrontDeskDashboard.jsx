import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { API_BASE, getAuthHeaders, authFetch, getRoleAuth, fmtDate, connectSocket, logout as authLogout } from '../utils/api';
import AppNotification from '../components/ui/AppNotification';
import {
    OPD_CLINICAL_SERVICES,
    VISIT_CATEGORIES,
    NON_CLINICAL_SERVICES,
    isNonClinicalVisit,
    defaultServiceForCategory,
    bookableVisitServices,
} from '../config/dentalDomain';
import PageHeader from '../components/ui/PageHeader';
import { formatTime12h, formatHmString12h } from '../utils/dateFormat';
import StatCard from '../components/ui/StatCard';
import StatusChip from '../components/ui/StatusChip';

import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ReceiptOutlinedIcon from '@mui/icons-material/ReceiptOutlined';
import QueueOutlinedIcon from '@mui/icons-material/QueueOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import PaymentOutlinedIcon from '@mui/icons-material/PaymentOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import HotelOutlinedIcon from '@mui/icons-material/HotelOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import HealthAndSafetyOutlinedIcon from '@mui/icons-material/HealthAndSafetyOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import SendIcon from '@mui/icons-material/Send';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';


import HistoryIcon from '@mui/icons-material/History';
import PhoneIcon from '@mui/icons-material/Phone';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import logoImage from '../assets/logo.png';
import { CLINIC_NAME } from '../config/dentalDomain';
import DentalDateField from '../components/ui/DentalDateField';
import FrontDeskInvoicePreview from '../components/frontdesk/FrontDeskInvoicePreview';

import { alpha } from '@mui/material/styles';

import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';

import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActions from '@mui/material/CardActions';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Avatar from '@mui/material/Avatar';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import Alert from '@mui/material/Alert';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import LinearProgress from '@mui/material/LinearProgress';
import Tooltip from '@mui/material/Tooltip';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import ThemeToggle from '../components/ThemeToggle';
import OpdQueueKanban, { OpdQueueList } from '../components/frontdesk/OpdQueueKanban';
import useRealtimeEvents from '../hooks/useRealtimeEvents';
import { useNow } from '../hooks/useNow';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';

/** Group bookable slots in the Front Desk modal (DoctorSchedule-derived shifts). */
const BOOK_DIALOG_SHIFT_ORDER = ['Morning', 'Afternoon', 'Evening', 'Night', 'Other'];

/** Matches backend `%A` (English). Index = dayjs `day()` (0 = Sunday). */
const JS_DAY_TO_ENGLISH_WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const PAYMENT_MODES = [
    { id: 'cash', label: 'Cash' },
    { id: 'upi', label: 'UPI' },
    { id: 'card', label: 'Card' },
    { id: 'cheque', label: 'Cheque' },
];

const localIsoDate = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/** OPD tokens in these states block duplicate queue entries for the same patient. */
const OPD_ACTIVE_QUEUE_STATUSES = ['waiting', 'calling', 'in-consultation'];

const shiftIsoDate = (iso, days) => {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + days);
    return localIsoDate(d);
};

/** Success toast text for `/billing/.../payment` + socket `payment_recorded` (guards bogus "0"/empty messages). */
function billingPaymentToastText(data) {
    if (!data || typeof data !== 'object') return 'Payment recorded';
    const raw = typeof data.message === 'string' ? data.message.trim() : '';
    const amtRaw = data.amount;
    const amt = amtRaw !== undefined && amtRaw !== null && amtRaw !== '' ? Number(amtRaw) : NaN;
    const inv = typeof data.invoice_number === 'string' && data.invoice_number.trim() ? data.invoice_number.trim() : '';
    const pname = typeof data.patient_name === 'string' && data.patient_name.trim() ? `${data.patient_name.trim()} — ` : '';
    const bad = raw === '' || raw === '0';
    const hasAmt = Number.isFinite(amt) && amt > 0;
    let core;
    if (!bad && raw) core = raw;
    else if (hasAmt) {
        core = `Payment of ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} recorded${inv ? ` (${inv})` : ''}`;
    } else core = 'Payment recorded';
    return `${pname}${core}`;
}

const FrontDeskDashboard = () => {
    const navbarClockMs = useNow(1000);
    const [user, setUser] = useState(null);
    const [view, setView] = useState('dashboard');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [notification, setNotification] = useState(null);
    const showNotify = useCallback((msg, type = 'info') => setNotification({ message: msg, type }), []);

    // Data
    const [, setStats] = useState({});
    const [dashboardOverview, setDashboardOverview] = useState(null);
    const [dashboardViewDate, setDashboardViewDate] = useState(() => localIsoDate());
    const [appointmentGridMode, setAppointmentGridMode] = useState('day');
    const [patients, setPatients] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [queue, setQueue] = useState([]);
    const [upcomingAppointments, setUpcomingAppointments] = useState([]);
    const [queueDateIso, setQueueDateIso] = useState(null);
    const [apptFilter, setApptFilter] = useState('');

    // Patient registration
    const [showRegisterPatient, setShowRegisterPatient] = useState(false);
    /** After POST /patients from Book Appointment, select new patient and keep booking dialog. */
    const registerPatientReturnToBookingRef = useRef(false);
    const [regForm, setRegForm] = useState({
        full_name: '', email: '', phone: '', gender: 'Male', date_of_birth: '', blood_group: '',
        insurance_id: '', emergency_contact: '', allergy_alert: '', dietary_notes: '', primary_diagnosis: '',
        password: 'patient123',
    });
    const [regLoading, setRegLoading] = useState(false);

    // Appointment booking
    const [showBookAppt, setShowBookAppt] = useState(false);
    const [apptForm, setApptForm] = useState({
        patient_id: '', doctor_id: '', date: '', start_time: '',
        service_name: 'Dental Consultation', visit_category: 'clinical', notes: '',
        estimated_duration_min: null,
        booking_urgency: 'casual',
    });
    const [bookingOptions, setBookingOptions] = useState(null);
    const [patientNextPlan, setPatientNextPlan] = useState(null);
    const [visitorQuick, setVisitorQuick] = useState({ full_name: '', phone: '' });
    const [apptLoading, setApptLoading] = useState(false);
    const [bookDialogSlotsLoading, setBookDialogSlotsLoading] = useState(false);
    const [bookDialogSlots, setBookDialogSlots] = useState([]);
    const [bookDialogSlotsError, setBookDialogSlotsError] = useState('');
    /** null = dentist not chosen (no roster filter); [] after load = no schedule rows → block all dates */
    const [bookDoctorWorkingDays, setBookDoctorWorkingDays] = useState(null);
    const [bookDoctorScheduleLoading, setBookDoctorScheduleLoading] = useState(false);

    // Queue
    const [showAddQueue, setShowAddQueue] = useState(false);
    const [queueForm, setQueueForm] = useState({ patient_name: '', patient_id: '', reason: 'General Consultation', doctor_id: '', priority: 'normal' });
    const [queueLoading, setQueueLoading] = useState(false);
    const [queueViewMode, setQueueViewMode] = useState('kanban');
    const [doctorsViewMode, setDoctorsViewMode] = useState('table');
    const [doctorsAttendanceDate, setDoctorsAttendanceDate] = useState(() => localIsoDate());
    const [serverToday, setServerToday] = useState(() => localIsoDate());
    const [attendanceSaving, setAttendanceSaving] = useState(null);

    // Billing
    const [billingSearch, setBillingSearch] = useState('');
    const [globalSearch, setGlobalSearch] = useState('');
    const [globalSearchResults, setGlobalSearchResults] = useState({ patients: [], appointments: [], queue: [] });
    const [globalSearchLoading, setGlobalSearchLoading] = useState(false);
    const [showGlobalSearch, setShowGlobalSearch] = useState(false);
    const [contactSearch, setContactSearch] = useState('');
    const [registrySearch, setRegistrySearch] = useState('');
    const globalSearchTimer = useRef(null);
    const [selectedBillPatient, setSelectedBillPatient] = useState(null);
    const [bill, setBill] = useState(null);
    const [billLoading, setBillLoading] = useState(false);
    const [showInsuranceEdit, setShowInsuranceEdit] = useState(false);
    const [insuranceForm, setInsuranceForm] = useState({ provider: '', policy_number: '', coverage_percent: 0 });
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [payForm, setPayForm] = useState({ amount: '', method: 'cash', reference: '', notes: '', invoice_id: '' });
    const [pendingBills, setPendingBills] = useState([]);
    const [pendingBillsLoading, setPendingBillsLoading] = useState(false);
    const [invoiceGenPatientId, setInvoiceGenPatientId] = useState('');
    const [invoiceGenBill, setInvoiceGenBill] = useState(null);
    const [invoiceGenLoading, setInvoiceGenLoading] = useState(false);
    const [showInvoicePreview, setShowInvoicePreview] = useState(false);
    const [payLoading, setPayLoading] = useState(false);
    const [billSaving, setBillSaving] = useState(false);
    const [discount, setDiscount] = useState(0);
    const [otherCharges, setOtherCharges] = useState(0);
    const [showManualChargeDialog, setShowManualChargeDialog] = useState(false);
    const [manualChargeForm, setManualChargeForm] = useState({ description: '', charge_type: 'procedure', quantity: 1, unit_price: '', notes: '' });

    // AI chat
    const [chatMsgs, setChatMsgs] = useState([]);
    const [chatQ, setChatQ] = useState('');
    const [chatLoading, setChatLoading] = useState(false);
    const chatEndRef = useRef(null);
    /** After local POST /payment, suppress duplicate socket `payment_recorded` toast briefly. */
    const paymentRecordedToastQuietUntilRef = useRef(0);

    const fdHeaders = () => getAuthHeaders('front_desk');

    const handleAuthError = (err) => {
        if (err?.status === 401) {
            showNotify('Session expired — please log in again as Front Desk', 'error');
            authLogout('front_desk', { redirect: '/login' });
            return true;
        }
        return false;
    };

    useEffect(() => {
        const { user: u } = getRoleAuth('front_desk');
        if (u) setUser(u);
        loadStats();
        loadDashboardOverview();
        loadPatients();
        loadDoctors();
        loadAppointments();
        loadQueue();
        loadPendingBills();
        connectSocket('front_desk');
    }, []);

    const switchQueuePatient = async (queueId, { doctor_id, emergency }) => {
        try {
            const r = await authFetch(`${API_BASE}/frontdesk/queue/${queueId}/switch`, {
                method: 'PATCH',
                headers: fdHeaders(),
                body: JSON.stringify({ doctor_id, emergency }),
            }, 'front_desk');
            const d = await r.json();
            if (d.success) {
                showNotify(d.patient_name ? `Switched to ${d.doctor_name || 'dentist'}` : 'Patient switched', 'success');
                loadQueue();
                loadDashboardOverview();
            } else {
                showNotify(d.error || 'Switch failed', 'error');
            }
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Switch failed', 'error');
        }
    };

    useRealtimeEvents({
        patient_call_requested: (data) => {
            const msg = data.message || `Call patient: ${data.patient_name} (Token #${data.token})`;
            showNotify(msg, 'warning');
            loadQueue();
            loadDashboardOverview();
        },
        opd_call_next: (data) => {
            const msg = data.message
                || (data.calling?.patient_name && `Doctor ready — Call Now: ${data.calling.patient_name} (Token #${data.calling.token})`)
                || (data.patient_name && data.status === 'calling' && `Call Now — ${data.patient_name} (Token #${data.token})`)
                || (data.calling?.patient_name ? `Doctor queued: ${data.calling.patient_name}` : null)
                || 'Next patient moved to Call Now — call them in when they arrive.';
            showNotify(msg, 'warning');
            loadQueue();
            loadDashboardOverview();
        },
        opd_queue_updated: () => {
            loadQueue();
            loadDashboardOverview();
        },
        payment_recorded: (data) => {
            loadStats();
            loadDashboardOverview();
            loadPendingBills();
            const pid = data?.patient_id;
            const openPatient = bill?.patient_id;
            if (view === 'billing' && pid && openPatient && String(pid) === String(openPatient)) {
                loadBill(pid);
            }
            if (typeof Date.now === 'function' && Date.now() < paymentRecordedToastQuietUntilRef.current) return;
            showNotify(billingPaymentToastText(data), 'success');
        },
        visit_bill_recalled: (data) => {
            showNotify(data?.message || 'Bill recalled — doctor is editing.', 'warning');
            loadStats();
            loadDashboardOverview();
            loadQueue();
            loadPendingBills();
            const pid = data?.patient_id;
            const openPatient = bill?.patient_id;
            if (view === 'billing' && pid && openPatient && String(pid) === String(openPatient)) {
                loadBill(pid);
            }
        },
        visit_bill_locked: (data) => {
            showNotify(data.message || 'Doctor locked visit bill', 'info');
            loadStats();
            loadDashboardOverview();
            loadQueue();
            loadPendingBills();
        },
        schedule_updated: () => {
            loadDashboardOverview(dashboardViewDate, appointmentGridMode);
        },
    }, showNotify, null, 'front_desk');

    useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMsgs]);

    const loadStats = async () => {
        try {
            const r = await authFetch(`${API_BASE}/frontdesk/stats`, { headers: fdHeaders() }, 'front_desk');
            const d = await r.json();
            if (d.success) setStats(d.stats);
            else if (!handleAuthError({ status: r.status })) showNotify(d.error || 'Could not load stats', 'error');
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Could not load stats', 'error');
        }
    };
    const loadDashboardOverview = async (dateIso, mode) => {
        const d = dateIso || dashboardViewDate;
        const m = mode || appointmentGridMode;
        try {
            const q = new URLSearchParams({ date: d, mode: m });
            const r = await authFetch(`${API_BASE}/frontdesk/dashboard-overview?${q}`, { headers: fdHeaders() }, 'front_desk');
            const data = await r.json();
            if (data.success) {
                setDashboardOverview(data.overview);
                if (data.overview?.server_today) setServerToday(data.overview.server_today);
            } else if (!handleAuthError({ status: r.status })) {
                showNotify(data.error || 'Could not load OPD overview', 'error');
            }
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Could not load OPD overview — check connection and try again', 'error');
        }
    };

    const setDashboardDate = (iso, mode = appointmentGridMode) => {
        setDashboardViewDate(iso);
        setAppointmentGridMode(mode);
        loadDashboardOverview(iso, mode);
    };

    const shiftDashboardDate = (deltaDays) => {
        const step = appointmentGridMode === 'week' ? deltaDays * 7 : deltaDays;
        setDashboardDate(shiftIsoDate(dashboardViewDate, step));
    };
    const loadPatients = async (q) => {
        try {
            const url = q
                ? `${API_BASE}/frontdesk/patients?q=${encodeURIComponent(q)}`
                : `${API_BASE}/frontdesk/patients`;
            const r = await fetch(url, { headers: fdHeaders(), cache: 'no-store' });
            let d;
            try {
                d = await r.json();
            } catch {
                showNotify('Could not load patients — invalid server response (check backend logs).', 'error');
                return;
            }
            if (!r.ok || !d.success) {
                showNotify(d.error || 'Could not load patients', 'error');
                return;
            }
            setPatients(d.patients || []);
        } catch {
            showNotify('Could not load patients', 'error');
        }
    };

    const filterPatientRow = (p, query) => {
        if (!query?.trim()) return true;
        const s = query.trim().toLowerCase();
        return [p.name, p.phone, p.email, p.patient_id, p.allergy_alert].some(
            v => (v || '').toLowerCase().includes(s)
        );
    };

    const runGlobalSearch = (query) => {
        if (globalSearchTimer.current) clearTimeout(globalSearchTimer.current);
        const q = (query || '').trim();
        if (q.length < 2) {
            setGlobalSearchResults({ patients: [], appointments: [], queue: [] });
            setShowGlobalSearch(false);
            return;
        }
        globalSearchTimer.current = setTimeout(async () => {
            setGlobalSearchLoading(true);
            try {
                const r = await fetch(`${API_BASE}/frontdesk/search?q=${encodeURIComponent(q)}`, { headers: fdHeaders() });
                const d = await r.json();
                if (d.success) {
                    setGlobalSearchResults(d);
                    setShowGlobalSearch(true);
                } else {
                    showNotify(d.error || 'Search failed', 'error');
                }
            } catch {
                showNotify('Search failed', 'error');
            }
            setGlobalSearchLoading(false);
        }, 300);
    };

    const registryPatients = patients.filter(p => filterPatientRow(p, registrySearch));

    const contactList = (() => {
        const q = contactSearch.trim();
        if (patients.length) {
            const rows = q ? patients.filter(p => filterPatientRow(p, q)) : patients;
            return rows.slice(0, 20).map(p => ({
                id: p.id,
                name: p.name,
                phone: p.phone,
                email: p.email,
                patient_id: p.patient_id,
                balance_label: null,
                balance_status: 'paid',
            }));
        }
        const seeded = dashboardOverview?.billing_contacts || [];
        if (!q) return seeded;
        return seeded.filter(p => filterPatientRow({
            name: p.name,
            phone: p.phone,
            email: p.email,
            patient_id: p.readable_patient_id || p.patient_id,
        }, q));
    })();
    const loadDoctors = async (dateIso) => {
        const d = dateIso || doctorsAttendanceDate || serverToday || localIsoDate();
        try {
            const r = await authFetch(
                `${API_BASE}/frontdesk/doctors?date=${encodeURIComponent(d)}`,
                { headers: fdHeaders() },
                'front_desk',
            );
            const data = await r.json();
            if (data.success) {
                setDoctors(data.doctors || []);
                if (data.server_today) setServerToday(data.server_today);
            }
        } catch (e) { handleAuthError(e); }
    };

    const toggleDoctorAttendance = async (doctorId, present) => {
        const markDate = serverToday || localIsoDate();
        setAttendanceSaving(doctorId);
        setDoctors(prev => prev.map(doc => (
            doc.id === doctorId ? { ...doc, on_duty: present, is_available: present } : doc
        )));
        try {
            const r = await authFetch(`${API_BASE}/frontdesk/doctor-attendance`, {
                method: 'PUT',
                headers: fdHeaders(),
                body: JSON.stringify({
                    date: markDate,
                    doctor_id: doctorId,
                    present,
                }),
            }, 'front_desk');
            const data = await r.json();
            if (data.success) {
                showNotify(present ? 'Doctor marked on duty — chair enabled' : 'Doctor marked off duty — chair disabled', 'success');
                loadDoctors(markDate);
                loadDashboardOverview(dashboardViewDate, appointmentGridMode);
                loadQueue();
            } else {
                showNotify(data.error || 'Could not update attendance', 'error');
                loadDoctors(markDate);
            }
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Could not update attendance', 'error');
            loadDoctors(markDate);
        }
        setAttendanceSaving(null);
    };
    const loadAppointments = async (filterDate) => {
        try {
            const url = filterDate
                ? `${API_BASE}/frontdesk/appointments?date=${filterDate}`
                : `${API_BASE}/frontdesk/appointments`;
            const r = await fetch(url, { headers: fdHeaders(), cache: 'no-store' });
            const d = await r.json();
            if (d.success) setAppointments(d.appointments || []);
            else if (!handleAuthError({ status: r.status })) showNotify(d.error || 'Could not load appointments', 'error');
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Could not load appointments', 'error');
        }
    };
    const loadQueue = async () => {
        try {
            const r = await fetch(`${API_BASE}/frontdesk/queue`, { headers: fdHeaders(), cache: 'no-store' });
            const d = await r.json();
            if (d.success) {
                setQueue(d.queue || []);
                setUpcomingAppointments(d.upcoming_appointments || []);
                setQueueDateIso(d.date ? String(d.date).slice(0, 10) : null);
            } else if (!handleAuthError({ status: r.status })) showNotify(d.error || 'Could not load queue', 'error');
        } catch (e) {
            if (!handleAuthError(e)) showNotify('Could not load queue', 'error');
        }
    };
    const handleViewChange = (v) => {
        setView(v);
        if (v === 'dashboard')   { loadStats(); loadDashboardOverview(dashboardViewDate, appointmentGridMode); loadQueue(); loadAppointments(); }
        if (v === 'patients')    loadPatients();
        if (v === 'appointments'){ loadDoctors(); loadAppointments(); }
        if (v === 'queue')       loadQueue();
        if (v === 'billing') { loadPatients(); loadPendingBills(); }
        if (v === 'doctors') {
            const d = serverToday || localIsoDate();
            setDoctorsAttendanceDate(d);
            loadDoctors(d);
        }
    };

    // ── Register Patient ──
    const handleRegisterPatient = async () => {
        if (!regForm.full_name) { showNotify('Patient name required', 'warning'); return; }
        setRegLoading(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/patients`, { method: 'POST', headers: fdHeaders(), body: JSON.stringify(regForm) });
            const d = await r.json();
            if (d.success) {
                const clinicId = d.patient?.patient_id || 'saved';
                const userId = d.patient?.id;
                const returnToBooking = registerPatientReturnToBookingRef.current;
                registerPatientReturnToBookingRef.current = false;

                await loadPatients();
                loadStats();
                loadDashboardOverview();
                setRegForm({
                    full_name: '', email: '', phone: '', gender: 'Male', date_of_birth: '', blood_group: '',
                    insurance_id: '', emergency_contact: '', allergy_alert: '', dietary_notes: '', primary_diagnosis: '',
                    password: 'patient123',
                });
                setShowRegisterPatient(false);

                if (returnToBooking && userId) {
                    onBookPatientChange(String(userId));
                    showNotify(`Patient registered (${clinicId}). Complete date and time, then book.`, 'success');
                } else {
                    showNotify(`Patient registered (${clinicId})`, 'success');
                    setView('patients');
                }
            }
            else showNotify(d.error || 'Registration failed', 'error');
        } catch { showNotify('Error registering patient', 'error'); }
        setRegLoading(false);
    };

    // ── Book Appointment ──
    const loadBookingOptions = async () => {
        try {
            const r = await fetch(`${API_BASE}/frontdesk/booking-options`, { headers: fdHeaders() });
            const d = await r.json();
            if (d.success) setBookingOptions(d);
        } catch { /* use dentalDomain fallbacks */ }
        await loadPatients();
    };

    const closeRegisterPatientDialog = () => {
        registerPatientReturnToBookingRef.current = false;
        setShowRegisterPatient(false);
    };

    const openRegisterPatientFromBooking = () => {
        registerPatientReturnToBookingRef.current = true;
        setShowRegisterPatient(true);
    };

    const loadPatientNextPlan = async (patientId) => {
        if (!patientId) {
            setPatientNextPlan(null);
            return;
        }
        try {
            const r = await fetch(`${API_BASE}/frontdesk/patients/${patientId}/next-visit-plan`, { headers: fdHeaders() });
            const d = await r.json();
            if (d.success && d.next_visit_plan?.has_plan) {
                const plan = d.next_visit_plan;
                setPatientNextPlan(plan);
                setApptForm(f => ({
                    ...f,
                    patient_id: patientId,
                    doctor_id: plan.doctor_id || f.doctor_id,
                    service_name: plan.service_label || f.service_name,
                    notes: plan.notes || f.notes,
                    estimated_duration_min: plan.total_minutes,
                }));
            } else {
                setPatientNextPlan(null);
            }
        } catch {
            setPatientNextPlan(null);
        }
    };

    const onBookPatientChange = (patientId) => {
        setApptForm(f => ({ ...f, patient_id: patientId }));
        loadPatientNextPlan(patientId);
    };

    const handleQuickVisitor = async () => {
        if (!visitorQuick.full_name.trim()) { showNotify('Contact name required', 'warning'); return; }
        setApptLoading(true);
        try {
            const contact = apptForm.visit_category;
            const r = await fetch(`${API_BASE}/frontdesk/patients`, {
                method: 'POST',
                headers: fdHeaders(),
                body: JSON.stringify({
                    full_name: visitorQuick.full_name.trim(),
                    phone: visitorQuick.phone.trim(),
                    contact_type: contact,
                    gender: 'Other',
                }),
            });
            const d = await r.json();
            if (d.success) {
                await loadPatients();
                setApptForm(f => ({ ...f, patient_id: d.patient.id }));
                setVisitorQuick({ full_name: '', phone: '' });
                showNotify('Contact added — select doctor and time', 'success');
            } else showNotify(d.error || 'Could not add contact', 'error');
        } catch { showNotify('Error adding contact', 'error'); }
        setApptLoading(false);
    };

    const handleBookAppt = async () => {
        if (!apptForm.patient_id || !apptForm.doctor_id || !apptForm.date || !apptForm.start_time) {
            showNotify('Patient, doctor, date, and time are required', 'warning');
            return;
        }
        const payload = {
            ...apptForm,
            service_name: patientNextPlan?.service_label
                || defaultServiceForCategory(apptForm.visit_category, apptForm.service_name),
            estimated_duration_min: apptForm.estimated_duration_min || patientNextPlan?.total_minutes,
            apply_next_visit_plan: !!patientNextPlan?.has_plan,
        };
        setApptLoading(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/appointments`, { method: 'POST', headers: fdHeaders(), body: JSON.stringify(payload) });
            const d = await r.json();
            if (d.success) {
                showNotify('Appointment booked!', 'success');
                setShowBookAppt(false);
                setApptForm({
                    patient_id: '', doctor_id: '', date: '', start_time: '',
                    service_name: 'Dental Consultation', visit_category: 'clinical', notes: '',
                    estimated_duration_min: null,
                    booking_urgency: 'casual',
                });
                setPatientNextPlan(null);
                loadAppointments();
                loadStats();
                loadDashboardOverview();
            } else showNotify(d.error || 'Booking failed', 'error');
        } catch { showNotify('Error booking appointment', 'error'); }
        setApptLoading(false);
    };

    /** Load dentist weekday roster — calendar greys dates outside DoctorSchedule working days */
    useEffect(() => {
        if (!showBookAppt || !apptForm.doctor_id) {
            setBookDoctorWorkingDays(null);
            setBookDoctorScheduleLoading(false);
            return;
        }
        let cancelled = false;
        setBookDoctorScheduleLoading(true);
        setBookDoctorWorkingDays(null);
        (async () => {
            try {
                const r = await fetch(
                    `${API_BASE}/frontdesk/doctors/${encodeURIComponent(apptForm.doctor_id)}/schedule-summary`,
                    { headers: fdHeaders(), cache: 'no-store' },
                );
                const data = await r.json();
                if (cancelled) return;
                if (data.success) {
                    setBookDoctorWorkingDays(Array.isArray(data.working_days_of_week) ? data.working_days_of_week : []);
                } else if (!handleAuthError({ status: r.status })) {
                    setBookDoctorWorkingDays([]);
                }
            } catch (e) {
                if (!cancelled && !handleAuthError(e)) setBookDoctorWorkingDays([]);
            }
            if (!cancelled) setBookDoctorScheduleLoading(false);
        })();
        return () => { cancelled = true; };
    }, [showBookAppt, apptForm.doctor_id]);

    /** Load discrete schedule slots (matches backend validation) when booking dialog dentist + date are set */
    useEffect(() => {
        if (!showBookAppt) {
            setBookDialogSlots([]);
            setBookDialogSlotsError('');
            setBookDialogSlotsLoading(false);
            return;
        }
        const doctorId = apptForm.doctor_id;
        const dateIso = apptForm.date;
        if (!doctorId || !dateIso) {
            setBookDialogSlots([]);
            setBookDialogSlotsError('');
            setBookDialogSlotsLoading(false);
            setApptForm((f) => (f.start_time ? { ...f, start_time: '' } : f));
            return;
        }
        let cancelled = false;
        setBookDialogSlotsLoading(true);
        setBookDialogSlotsError('');
        setBookDialogSlots([]);
        (async () => {
            try {
                const r = await fetch(
                    `${API_BASE}/frontdesk/doctors/${encodeURIComponent(doctorId)}/availability?date=${encodeURIComponent(dateIso)}`,
                    { headers: fdHeaders(), cache: 'no-store' },
                );
                const data = await r.json();
                if (cancelled) return;
                if (data.success) {
                    setBookDialogSlots(data.slots || []);
                    const msg = (data.message || '').trim();
                    setBookDialogSlotsError(data.available === false && msg ? msg : '');
                } else if (!handleAuthError({ status: r.status })) {
                    setBookDialogSlotsError(data.error || 'Could not load this dentist\'s hours for this date');
                }
            } catch (e) {
                if (!cancelled && !handleAuthError(e)) setBookDialogSlotsError('Could not load this dentist\'s hours');
            }
            if (!cancelled) setBookDialogSlotsLoading(false);
        })();
        return () => { cancelled = true; };
    }, [showBookAppt, apptForm.doctor_id, apptForm.date]);

    /** Clear time if slots changed and selection is no longer a valid open slot */
    useEffect(() => {
        if (bookDialogSlotsLoading || !showBookAppt) return;
        const hm = (apptForm.start_time || '').slice(0, 5);
        if (!hm || !bookDialogSlots.length) return;
        const ok = bookDialogSlots.some((s) => s.available && s.start === hm);
        if (!ok) setApptForm((f) => ({ ...f, start_time: '' }));
    }, [showBookAppt, bookDialogSlotsLoading, bookDialogSlots, apptForm.start_time]);

    const bookedSlotHints = useMemo(() => (
        bookDialogSlots.filter((s) => !s.available).map((s) => formatHmString12h(s.start)).filter(Boolean).join(', ')
    ), [bookDialogSlots]);

    const hasOpenBookSlot = useMemo(() => bookDialogSlots.some((s) => s.available), [bookDialogSlots]);

    const bookSlotSelectItems = useMemo(() => {
        const free = bookDialogSlots.filter((s) => s.available);
        const buckets = Object.fromEntries(BOOK_DIALOG_SHIFT_ORDER.map((sh) => [sh, []]));
        free.forEach((s) => {
            const key = BOOK_DIALOG_SHIFT_ORDER.includes(s.shift) ? s.shift : 'Other';
            buckets[key].push(s);
        });
        const nodes = [];
        BOOK_DIALOG_SHIFT_ORDER.forEach((sh) => {
            const list = (buckets[sh] || []).sort((a, b) => a.start.localeCompare(b.start));
            if (!list.length) return;
            nodes.push(<ListSubheader key={`bdd-sub-${sh}`} sx={{ fontWeight: 800, typography: 'caption', lineHeight: 2 }}>{sh}</ListSubheader>);
            list.forEach((sl) =>
                nodes.push(<MenuItem key={`bdd-${sh}-${sl.start}`} value={sl.start}>{formatHmString12h(sl.start)}</MenuItem>),
            );
        });
        return nodes;
    }, [bookDialogSlots]);

    // ── Update Appointment Status ──
    const updateApptStatus = async (id, status) => {
        try {
            const r = await fetch(`${API_BASE}/frontdesk/appointments/${id}/status`, { method: 'PATCH', headers: fdHeaders(), body: JSON.stringify({ status }) });
            const d = await r.json();
            if (d.success) { showNotify(`Appointment ${status}`, 'success'); loadAppointments(); loadStats(); }
            else showNotify(d.error, 'error');
        } catch { showNotify('Error updating appointment', 'error'); }
    };

    const patientIdsInActiveQueue = useMemo(() => new Set(
        queue
            .filter(q => OPD_ACTIVE_QUEUE_STATUSES.includes((q.status || '').toLowerCase()))
            .map(q => String(q.patient_id))
            .filter(Boolean),
    ), [queue]);

    const patientsEligibleForQueue = useMemo(
        () => patients.filter(p => !patientIdsInActiveQueue.has(String(p.id))),
        [patients, patientIdsInActiveQueue],
    );

    const openAddQueueDialog = () => {
        loadQueue();
        setQueueForm({ patient_name: '', patient_id: '', reason: 'General Consultation', doctor_id: '', priority: 'normal' });
        setShowAddQueue(true);
    };

    // ── Queue ──
    const handleAddQueue = async () => {
        if (!queueForm.patient_name) { showNotify('Patient name required', 'warning'); return; }
        if (!queueForm.patient_id) {
            showNotify('Select a registered patient from the list (or register a new patient first)', 'warning');
            return;
        }
        if (patientIdsInActiveQueue.has(String(queueForm.patient_id))) {
            showNotify('This patient is already in the OPD queue (waiting, call now, or in consultation)', 'warning');
            return;
        }
        setQueueLoading(true);
        try {
            const doctor = doctors.find(d => d.id === queueForm.doctor_id);
            const r = await fetch(`${API_BASE}/frontdesk/queue`, { method: 'POST', headers: fdHeaders(), body: JSON.stringify({ ...queueForm, doctor_name: doctor?.name || '' }) });
            const d = await r.json();
            if (d.success) { showNotify(`Token #${d.token} issued`, 'success'); setShowAddQueue(false); setQueueForm({ patient_name: '', patient_id: '', reason: 'General Consultation', doctor_id: '', priority: 'normal' }); loadQueue(); loadStats(); }
            else showNotify(d.error, 'error');
        } catch { showNotify('Error adding to queue', 'error'); }
        setQueueLoading(false);
    };

    const updateQueueStatus = async (qId, status) => {
        const sid = String(qId);
        if (sid.startsWith('appt-') && status === 'waiting') {
            const appointment_id = sid.replace(/^appt-/, '');
            try {
                const r = await fetch(`${API_BASE}/frontdesk/queue/check-in-appointment`, {
                    method: 'POST',
                    headers: fdHeaders(),
                    body: JSON.stringify({ appointment_id }),
                });
                const d = await r.json();
                if (d.success) {
                    const tok = d.entry?.token ?? d.entry?.token_number;
                    const name = d.entry?.patient_name || 'Patient';
                    showNotify(
                        typeof tok !== 'undefined' ? `${name} checked in — Waiting (#${tok})` : `${name} checked in`,
                        'success',
                    );
                    loadQueue();
                    loadStats();
                    loadDashboardOverview();
                } else {
                    showNotify(d.error || 'Could not check in appointment', 'error');
                }
            } catch {
                showNotify('Error checking in appointment', 'error');
            }
            return;
        }

        try {
            const r = await fetch(`${API_BASE}/frontdesk/queue/${qId}/status`, { method: 'PATCH', headers: fdHeaders(), body: JSON.stringify({ status }) });
            const d = await r.json();
            if (d.success) {
                loadQueue();
                loadStats();
                loadDashboardOverview();
            } else {
                showNotify(d.error || 'Could not update queue', 'error');
            }
        } catch {
            showNotify('Error updating queue', 'error');
        }
    };

    // ── Billing ──
    const loadPendingBills = async () => {
        setPendingBillsLoading(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/billing/pending`, { headers: fdHeaders() });
            const d = await r.json();
            if (d.success) setPendingBills(d.invoices || []);
        } catch { showNotify('Could not load pending bills', 'error'); }
        setPendingBillsLoading(false);
    };

    /** Patients currently seated in consultation (OPD queue) — sidebar invoice reflects this row, not a manual pick list */
    const invoiceGenConsultPatients = useMemo(() => [...queue.filter((q) => (q.status || '').toLowerCase() === 'in-consultation')]
        .sort((a, b) => (Number(a.token) || 0) - (Number(b.token) || 0)), [queue]);

    useEffect(() => {
        if (invoiceGenConsultPatients.length === 0) {
            setInvoiceGenPatientId('');
            return;
        }
        setInvoiceGenPatientId((prev) => {
            const p = prev ? String(prev) : '';
            if (p && invoiceGenConsultPatients.some((q) => String(q.patient_id) === p)) return prev;
            return String(invoiceGenConsultPatients[0].patient_id);
        });
    }, [invoiceGenConsultPatients]);

    const loadInvoiceGenBill = async (patientId) => {
        if (!patientId) {
            setInvoiceGenBill(null);
            return;
        }
        setInvoiceGenLoading(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/billing/${patientId}`, { headers: fdHeaders(), cache: 'no-store' });
            const d = await r.json();
            if (d.success) setInvoiceGenBill(d.bill);
            else {
                setInvoiceGenBill(null);
                showNotify(d.error || 'No bill found for this patient', 'error');
            }
        } catch {
            setInvoiceGenBill(null);
            showNotify('Could not load invoice details', 'error');
        }
        setInvoiceGenLoading(false);
    };

    useEffect(() => {
        loadInvoiceGenBill(invoiceGenPatientId);
        // invoice load is keyed only by resolved patient id; loader is intentionally stable-ish
        // eslint-disable-next-line react-hooks/exhaustive-deps -- loadInvoiceGenBill uses latest fdHeaders/showNotify via closure each run
    }, [invoiceGenPatientId]);

    const invoiceGenDisplayPatientName = useMemo(() => {
        if (!invoiceGenPatientId) return '';
        const row = invoiceGenConsultPatients.find((q) => String(q.patient_id) === String(invoiceGenPatientId));
        return row?.patient_name || '';
    }, [invoiceGenConsultPatients, invoiceGenPatientId]);

    const openInvoicePreview = () => {
        if (!invoiceGenPatientId) {
            showNotify('No patient is in consultation yet — seat the patient or refresh the queue.', 'warning');
            return;
        }
        if (!invoiceGenBill?.line_items?.length) {
            showNotify('No invoice for this patient. Ask the doctor to submit the bill first.', 'warning');
            return;
        }
        setShowInvoicePreview(true);
    };

    const invoiceGenProcedures = useMemo(
        () => (invoiceGenBill?.line_items || []).filter(i => ['procedure', 'consultation'].includes(i.charge_type)),
        [invoiceGenBill],
    );
    const invoiceGenMaterials = useMemo(
        () => (invoiceGenBill?.line_items || []).filter(i => i.charge_type === 'medicine'),
        [invoiceGenBill],
    );

    const openPendingBill = async (inv) => {
        if (!inv?.patient_id) return;
        const p = patients.find(x => x.id === inv.patient_id) || { id: inv.patient_id, name: inv.patient_name, patient_id: inv.patient_display_id };
        setSelectedBillPatient(p);
        setBillingSearch(inv.patient_name || '');
        setView('billing');
        await loadBill(inv.patient_id);
    };

    const loadBill = async (patientId) => {
        setBillLoading(true); setBill(null);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/billing/${patientId}`, { headers: fdHeaders() });
            const d = await r.json();
            if (d.success) {
                setBill(d.bill);
                setInsuranceForm(d.bill.insurance || { provider: '', policy_number: '', coverage_percent: 0 });
                setDiscount(d.bill.discount || 0);
                setOtherCharges(d.bill.other_charges || 0);
            }
            else showNotify(d.error, 'error');
        } catch { showNotify('Error loading bill', 'error'); }
        setBillLoading(false);
    };

    const saveBill = async () => {
        if (!bill) return;
        setBillSaving(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/billing/${bill.patient_id}`, { method: 'POST', headers: fdHeaders(), body: JSON.stringify({ insurance: insuranceForm, discount, other_charges: otherCharges }) });
            const d = await r.json();
            if (d.success) { showNotify('Bill saved', 'success'); loadBill(bill.patient_id); setShowInsuranceEdit(false); }
            else showNotify(d.error, 'error');
        } catch { showNotify('Error saving bill', 'error'); }
        setBillSaving(false);
    };

    const openPaymentModal = (amount, invoiceId = '') => {
        setPayForm({
            amount: String(amount ?? ''),
            method: 'cash',
            reference: '',
            notes: '',
            invoice_id: invoiceId || '',
        });
        setShowPaymentModal(true);
    };

    const selectPaymentMode = (modeId) => {
        setPayForm(f => ({ ...f, method: modeId, reference: f.method === modeId ? f.reference : '' }));
    };

    const recordPayment = async () => {
        if (!payForm.amount || parseFloat(payForm.amount) <= 0) { showNotify('Enter a valid amount', 'warning'); return; }
        if (!PAYMENT_MODES.some(m => m.id === payForm.method)) {
            showNotify('Select a payment mode (Cash, UPI, Card, or Cheque)', 'warning');
            return;
        }
        if (['upi', 'card', 'cheque'].includes(payForm.method) && !payForm.reference?.trim()) {
            const labels = { upi: 'UPI transaction ID', card: 'card reference', cheque: 'cheque number' };
            showNotify(`Enter ${labels[payForm.method] || 'reference'}`, 'warning');
            return;
        }
        setPayLoading(true);
        try {
            const invoiceIdForPayment = String(payForm.invoice_id || bill?.primary_invoice_id || '').trim();
            const payload = {
                amount: parseFloat(payForm.amount),
                method: payForm.method,
                reference: (payForm.reference || '').trim(),
                notes: (payForm.notes || '').trim(),
            };
            if (invoiceIdForPayment) {
                payload.invoice_id = invoiceIdForPayment;
            }
            const r = await fetch(`${API_BASE}/frontdesk/billing/${bill.patient_id}/payment`, {
                method: 'POST',
                headers: fdHeaders(),
                body: JSON.stringify(payload),
            });
            const d = await r.json();
            if (d.success) {
                paymentRecordedToastQuietUntilRef.current = Date.now() + 2800;
                showNotify(billingPaymentToastText(d), 'success');
                setShowPaymentModal(false);
                setPayForm({ amount: '', method: 'cash', reference: '', notes: '', invoice_id: '' });
                loadBill(bill.patient_id);
                loadPatients();
                loadDashboardOverview();
                loadPendingBills();
            }
            else showNotify(d.error, 'error');
        } catch { showNotify('Error recording payment', 'error'); }
        setPayLoading(false);
    };

    const addManualCharge = async () => {
        if (!manualChargeForm.description.trim() || !manualChargeForm.unit_price) {
            showNotify('Description and unit price are required', 'warning'); return;
        }
        if (!bill) return;
        const invoice = bill.invoices?.find(i => String(i.id) === String(bill.primary_invoice_id || ''))
            || bill.invoices?.find(i => i.invoice_type === 'opd')
            || bill.invoices?.[0];
        if (!invoice) { showNotify('No invoice found for this patient', 'error'); return; }
        try {
            const r = await fetch(`${API_BASE}/frontdesk/invoices/${invoice.id}/line-items`, {
                method: 'POST', headers: fdHeaders(),
                body: JSON.stringify({
                    ...manualChargeForm,
                    quantity: parseFloat(manualChargeForm.quantity) || 1,
                    unit_price: parseFloat(manualChargeForm.unit_price),
                })
            });
            const d = await r.json();
            if (d.success) {
                showNotify('Charge added', 'success');
                setShowManualChargeDialog(false);
                setManualChargeForm({ description: '', charge_type: 'procedure', quantity: 1, unit_price: '', notes: '' });
                loadBill(bill.patient_id);
            } else showNotify(d.error || 'Failed to add charge', 'error');
        } catch { showNotify('Error adding charge', 'error'); }
    };

    // ── AI Chat ──
    const handleChat = async (e) => {
        e.preventDefault();
        if (!chatQ.trim()) return;
        const q = chatQ; setChatQ('');
        setChatMsgs(m => [...m, { type: 'user', text: q }]);
        setChatLoading(true);
        try {
            const r = await fetch(`${API_BASE}/frontdesk/chatbot`, { method: 'POST', headers: fdHeaders(), body: JSON.stringify({ question: q }) });
            const d = await r.json();
            setChatMsgs(m => [...m, { type: 'bot', text: d.answer || d.error || 'No response' }]);
        } catch { setChatMsgs(m => [...m, { type: 'bot', text: 'Error getting response' }]); }
        setChatLoading(false);
    };

    const sidebarGroups = [{
        label: 'Front Desk',
        items: [
            { id: 'dashboard',    icon: <DashboardOutlinedIcon fontSize="small" />,         label: 'Dashboard' },
            { id: 'patients',     icon: <PeopleOutlinedIcon fontSize="small" />,             label: 'Patients' },
            { id: 'doctors',      icon: <LocalHospitalOutlinedIcon fontSize="small" />,      label: 'Doctors' },
            { id: 'appointments', icon: <CalendarTodayOutlinedIcon fontSize="small" />,      label: 'Appointments' },
            { id: 'queue',        icon: <QueueOutlinedIcon fontSize="small" />,              label: 'OPD Queue' },
            { id: 'billing',      icon: <ReceiptOutlinedIcon fontSize="small" />,            label: 'Billing' },
            { id: 'ai',           icon: <SmartToyOutlinedIcon fontSize="small" />,           label: 'AI Assistant' },
        ]
    }];

    const APPT_COLOR = { pending: 'warning', confirmed: 'primary', completed: 'success', cancelled: 'error', no_show: 'default' };
    const QUEUE_COLOR = { waiting: 'warning', 'in-consultation': 'primary', done: 'success', cancelled: 'error' };
    const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

    // ─────────────────────────────────────────────────────────────────────────

    return (
        <Box sx={{ display: 'flex', flexDirection: 'row', height: '100vh', bgcolor: 'background.default', overflow: 'hidden', color: 'text.primary' }}>

            {/* ── SIDEBAR (Left side, from starting of the page) ── */}
            <Box
                sx={{
                    width: sidebarCollapsed ? 0 : 260,
                    minWidth: sidebarCollapsed ? 0 : 260,
                    flexShrink: 0,
                    overflow: 'hidden',
                    transition: 'width 0.3s ease, min-width 0.3s ease',
                    bgcolor: 'background.paper',
                    ...(sidebarCollapsed
                        ? {}
                        : { borderRight: 1, borderRightColor: 'divider', borderRightStyle: 'solid' }),
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                }}
            >
                <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', minHeight: 60, borderBottom: 1, borderColor: 'divider', whiteSpace: 'nowrap' }}>
                    <Typography variant="subtitle1" fontWeight={800} color="text.primary">Front Desk</Typography>
                </Box>
                <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', px: 1.5, py: 1 }}>
                    {sidebarGroups.map((group, gi) => (
                        <List key={gi} disablePadding subheader={<ListSubheader disableSticky sx={{ fontSize: '0.68rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.disabled', lineHeight: 2.5, bgcolor: 'transparent', px: 1.5, whiteSpace: 'nowrap' }}>{group.label}</ListSubheader>}>
                            {group.items.map(item => (
                                <ListItemButton key={item.id} selected={view === item.id} onClick={() => handleViewChange(item.id)}
                                    sx={{ borderRadius: 1.5, mb: 0.5, py: 0.8, bgcolor: view === item.id ? 'primary.lighter' : 'transparent', '&:hover': { bgcolor: view === item.id ? 'primary.lighter' : 'action.hover' }, whiteSpace: 'nowrap' }}>
                                    <ListItemIcon sx={{ minWidth: 36, color: view === item.id ? 'primary.main' : 'text.disabled' }}>{item.icon}</ListItemIcon>
                                    <ListItemText primary={item.label} primaryTypographyProps={{ variant: 'body2', fontWeight: view === item.id ? 700 : 500, color: view === item.id ? 'primary.main' : 'text.secondary' }} />
                                </ListItemButton>
                            ))}
                        </List>
                    ))}
                </Box>
                <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider', whiteSpace: 'nowrap' }}>
                    <ListItemButton onClick={() => { authLogout('front_desk'); }}
                        sx={{ borderRadius: 1.5, color: 'error.main', '&:hover': { bgcolor: 'action.hover' } }}>
                        <ListItemIcon sx={{ minWidth: 36, color: 'error.main' }}><LogoutIcon fontSize="small" /></ListItemIcon>
                        <ListItemText primary="Logout" primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }} />
                    </ListItemButton>
                </Box>
            </Box>

            {/* ── MAIN CONTENT AREA (Navbar + Columns) ── */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                {/* ── NAVBAR (adjacent to Sidebar, top of page) ── */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', px: 2.5, py: 1, minHeight: 60, flexShrink: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                            <IconButton edge="start" onClick={() => setSidebarCollapsed(c => !c)} sx={{ color: 'text.secondary' }}><MenuIcon /></IconButton>
                            <Box component="img" src={logoImage} alt={CLINIC_NAME} sx={{ height: 32, width: 'auto', objectFit: 'contain' }} />
                            <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column' }}>
                                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontFamily: 'monospace', fontSize: '0.7rem' }}>
                                    {new Date(`${dashboardViewDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                    {dashboardOverview?.is_today === false ? ' (selected)' : ''}
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontFamily: 'monospace', fontSize: '0.7rem' }}>
                                    {formatTime12h(new Date(navbarClockMs))}
                                </Typography>
                            </Box>
                            <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' }, height: 32, alignSelf: 'center', mx: 0.5 }} />
                            <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
                                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block', mb: -0.5, fontSize: '0.65rem' }}>Department</Typography>
                                <Typography variant="subtitle2" sx={{ color: 'text.primary', fontWeight: 800 }}>Front Office</Typography>
                            </Box>
                            <Box sx={{ display: { xs: 'none', xl: 'flex' }, alignItems: 'center', bgcolor: 'background.default', border: 1, borderColor: 'divider', borderRadius: 6, px: 2, py: 0.5, gap: 1.5 }}>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem' }}><Box component="span" sx={{ color: 'success.main', fontWeight: 800 }}>{dashboardOverview?.stats?.scheduled ?? 0}</Box> Scheduled</Typography>
                                <Typography variant="caption" sx={{ color: 'text.disabled' }}>|</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem' }}><Box component="span" sx={{ color: 'secondary.main', fontWeight: 800 }}>{dashboardOverview?.stats?.arrived ?? 0}</Box> Arrived</Typography>
                                <Typography variant="caption" sx={{ color: 'text.disabled' }}>|</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem' }}><Box component="span" sx={{ color: 'warning.main', fontWeight: 800 }}>{dashboardOverview?.stats?.pending ?? 0}</Box> Pending</Typography>
                            </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, flexShrink: 0 }}>
                            <Box sx={{ position: 'relative', display: { xs: 'none', sm: 'block' } }}>
                                <TextField
                                    size="small"
                                    placeholder="Search patients, appts, queue..."
                                    value={globalSearch}
                                    onChange={e => { setGlobalSearch(e.target.value); runGlobalSearch(e.target.value); }}
                                    onFocus={() => globalSearch.trim().length >= 2 && setShowGlobalSearch(true)}
                                    onBlur={() => setTimeout(() => setShowGlobalSearch(false), 200)}
                                    InputProps={{
                                        startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 20, color: 'text.disabled' }} /></InputAdornment>,
                                        endAdornment: globalSearchLoading ? <InputAdornment position="end"><CircularProgress size={16} /></InputAdornment> : null,
                                        sx: { bgcolor: 'background.paper', borderRadius: 8, width: { md: 180, lg: 260 }, '& fieldset': { borderColor: 'divider' }, fontSize: '0.8rem', height: 36 },
                                    }}
                                />
                                {showGlobalSearch && (globalSearchResults.patients?.length > 0 || globalSearchResults.appointments?.length > 0 || globalSearchResults.queue?.length > 0) && (
                                    <Paper elevation={8} sx={{ position: 'absolute', top: 40, right: 0, zIndex: 1300, width: 320, maxHeight: 360, overflow: 'auto', borderRadius: 2, p: 1 }}>
                                        {globalSearchResults.patients?.length > 0 && (
                                            <>
                                                <Typography variant="caption" sx={{ px: 1, fontWeight: 800, color: 'text.secondary' }}>PATIENTS</Typography>
                                                {globalSearchResults.patients.map(p => (
                                                    <ListItemButton key={p.id} dense onMouseDown={() => { setView('patients'); setRegistrySearch(p.name); setShowGlobalSearch(false); }}>
                                                        <ListItemText primary={p.name} secondary={[p.patient_id, p.phone].filter(Boolean).join(' · ')} />
                                                    </ListItemButton>
                                                ))}
                                            </>
                                        )}
                                        {globalSearchResults.appointments?.length > 0 && (
                                            <>
                                                <Typography variant="caption" sx={{ px: 1, fontWeight: 800, color: 'text.secondary', mt: 1, display: 'block' }}>APPOINTMENTS</Typography>
                                                {globalSearchResults.appointments.map(a => (
                                                    <ListItemButton key={a.id} dense onMouseDown={() => { setView('appointments'); setShowGlobalSearch(false); }}>
                                                        <ListItemText primary={`${a.patient_name} — ${a.service}`} secondary={`${a.date} ${a.start_time}`} />
                                                    </ListItemButton>
                                                ))}
                                            </>
                                        )}
                                        {globalSearchResults.queue?.length > 0 && (
                                            <>
                                                <Typography variant="caption" sx={{ px: 1, fontWeight: 800, color: 'text.secondary', mt: 1, display: 'block' }}>QUEUE</Typography>
                                                {globalSearchResults.queue.map(q => (
                                                    <ListItemButton key={q.id} dense onMouseDown={() => { setView('queue'); setShowGlobalSearch(false); }}>
                                                        <ListItemText primary={`#${q.token} ${q.patient_name}`} secondary={q.status} />
                                                    </ListItemButton>
                                                ))}
                                            </>
                                        )}
                                    </Paper>
                                )}
                            </Box>
                            <Button variant="contained" color="primary" size="small" sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 2, height: 36, whiteSpace: 'nowrap', display: { xs: 'none', md: 'inline-flex' } }} startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => setShowBookAppt(true)}>Book Appointment</Button>
                            <ThemeToggle />
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Box sx={{ textAlign: 'right' }}>
                                    <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 800, display: 'block', mb: -0.2 }}>{user?.full_name || 'Ananya Desai'}</Typography>
                                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.65rem' }}>Front Office</Typography>
                                </Box>
                                <Avatar src="https://i.pravatar.cc/150?img=5" sx={{ width: 32, height: 32 }} />
                            </Box>
                        </Box>
                    </Box>

                    {/* ── SCROLLABLE CONTENT BODY ── */}
                    <Box sx={{ flex: 1, overflowY: 'auto', bgcolor: 'background.default', p: view === 'dashboard' ? 0 : { xs: 2, md: 3 } }}>
                        {view === 'dashboard' && (
                            <Box sx={{ display: 'flex', minHeight: '100%', gap: { xs: 2, md: 3 }, alignItems: 'stretch' }}>
                    {/* COLUMN 1: LEFT (ROOM STATUS, WAITING QUEUE, ARRIVALS) */}
                    <Box
                        sx={{
                            width: { xs: '100%', lg: '24%' },
                            minWidth: { xs: 'auto', lg: 300 },
                            maxWidth: { lg: 360 },
                            flexShrink: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                            bgcolor: 'background.paper',
                            borderRight: 1,
                            borderColor: 'divider',
                            p: 2.5,
                        }}
                    >
                        {/* Room Status */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>
                                <MedicalServicesOutlinedIcon sx={{ fontSize: 18, color: 'success.main' }} /> CONSULTATION CHAIRS
                                <Chip label={`${(dashboardOverview?.rooms || []).length} chairs`} size="small" sx={{ ml: 'auto', height: 20, fontWeight: 700, fontSize: '0.65rem' }} />
                            </Typography>
                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                    gap: 1.25,
                                }}
                            >
                                {(dashboardOverview?.rooms || []).map((room) => {
                                    const enabled = room.chair_enabled !== false;
                                    const statusColors = {
                                        WITH_PATIENT: '#3b82f6',
                                        CALLING: '#f59e0b',
                                        AVAILABLE: '#10b981',
                                        OCCUPIED: '#3b82f6',
                                        READY: '#10b981',
                                        OFF_DUTY: '#94a3b8',
                                        UNASSIGNED: '#cbd5e1',
                                    };
                                    const color = statusColors[room.status] || '#64748b';
                                    const icon = !enabled || room.status === 'OFF_DUTY' || room.status === 'UNASSIGNED'
                                        ? <CancelOutlinedIcon sx={{ fontSize: 18 }} />
                                        : room.status === 'WITH_PATIENT' || room.status === 'OCCUPIED'
                                        ? <PersonOutlineIcon sx={{ fontSize: 18 }} />
                                        : room.status === 'CALLING'
                                            ? <NotificationsActiveOutlinedIcon sx={{ fontSize: 18 }} />
                                            : <CheckCircleOutlineIcon sx={{ fontSize: 18 }} />;
                                    const doctorLabel = room.doctor_name || 'Unassigned';
                                    const chairLabel = room.chair_label || room.bed_number || 'Chair';
                                    const statusLabel = room.status_label || room.status || '—';
                                    return (
                                    <Card
                                        key={room.chair_label || room.id}
                                        sx={(theme) => ({
                                            minHeight: 112,
                                            height: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            bgcolor: 'background.paper',
                                            border: `1px solid ${theme.palette.divider}`,
                                            borderLeft: `4px solid ${enabled ? color : theme.palette.grey[500]}`,
                                            borderRadius: 1.5,
                                            opacity: enabled ? 1 : 0.85,
                                            boxShadow: theme.palette.mode === 'dark' ? 'none' : '0 1px 2px rgba(15, 23, 42, 0.06)',
                                        })}
                                    >
                                        <CardContent sx={{ p: 1.25, flex: 1, display: 'flex', flexDirection: 'column', '&:last-child': { pb: 1.25 } }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
                                                <Typography
                                                    noWrap
                                                    title={chairLabel}
                                                    sx={{ color: 'text.secondary', fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.04em', flex: 1, minWidth: 0 }}
                                                >
                                                    {chairLabel}
                                                </Typography>
                                                <Box sx={{ color, display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</Box>
                                            </Box>
                                            <Tooltip title={doctorLabel} placement="top">
                                                <Typography
                                                    noWrap
                                                    sx={{ color: 'text.primary', fontWeight: 800, fontSize: '0.8rem', lineHeight: 1.25, mb: 0.5 }}
                                                >
                                                    {doctorLabel}
                                                </Typography>
                                            </Tooltip>
                                            {room.patient_name ? (
                                                <Tooltip title={room.patient_name} placement="top">
                                                    <Typography
                                                        noWrap
                                                        sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.72rem', lineHeight: 1.3, mb: 0.25 }}
                                                    >
                                                        {room.patient_name}
                                                    </Typography>
                                                </Tooltip>
                                            ) : (
                                                <Typography sx={{ color: 'text.disabled', fontSize: '0.72rem', lineHeight: 1.3, mb: 0.25 }}>
                                                    No patient
                                                </Typography>
                                            )}
                                            {room.service ? (
                                                <Tooltip title={room.service} placement="top">
                                                    <Typography
                                                        noWrap
                                                        sx={{ color: 'primary.dark', fontWeight: 600, fontSize: '0.68rem', lineHeight: 1.25, mb: 0.75 }}
                                                    >
                                                        {room.service}
                                                    </Typography>
                                                </Tooltip>
                                            ) : (
                                                <Box sx={{ flex: 1, minHeight: 4 }} />
                                            )}
                                            <Chip
                                                label={statusLabel}
                                                size="small"
                                                sx={{
                                                    mt: 'auto',
                                                    alignSelf: 'flex-start',
                                                    maxWidth: '100%',
                                                    height: 22,
                                                    fontSize: '0.68rem',
                                                    fontWeight: 800,
                                                    bgcolor: `${color}18`,
                                                    color,
                                                    '& .MuiChip-label': { px: 1, overflow: 'hidden', textOverflow: 'ellipsis' },
                                                }}
                                            />
                                        </CardContent>
                                    </Card>
                                );})}
                            </Box>
                            {(dashboardOverview?.rooms || []).length === 0 && (
                                <Typography variant="body2" sx={{ color: 'text.disabled', fontSize: '0.8rem', py: 1 }}>
                                    No chairs configured. Ask admin to set up consultation chairs.
                                </Typography>
                            )}
                        </Box>

                        {/* Waiting Queue */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>
                                WAITING QUEUE
                                <Box sx={(theme) => ({ ml: 'auto', bgcolor: alpha(theme.palette.warning.main, theme.palette.mode === 'dark' ? 0.18 : 0.12), color: 'warning.dark', px: 1, py: 0.2, borderRadius: 4, fontSize: '0.7rem', fontWeight: 800 })}>
                                    {dashboardOverview?.stats?.queue_waiting ?? queue.filter(q => q.status === 'waiting').length ?? 0}
                                </Box>
                            </Typography>
                            <Stack spacing={1.5}>
                                {(dashboardOverview?.waiting_queue || []).slice(0, 5).map((p, i) => (
                                    <Card key={p.queue_id || i} sx={(theme) => ({ borderRadius: 2, border: `1px solid ${theme.palette.divider}`, borderLeft: `4px solid ${theme.palette.warning.main}` })}>
                                        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.2 }}>
                                                <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'text.primary' }}>{p.name}</Typography>
                                                <Chip label={p.status === 'waiting' ? 'Waiting' : p.status} size="small" sx={(theme) => ({ height: 18, fontSize: '0.6rem', fontWeight: 700, bgcolor: alpha(theme.palette.warning.main, theme.palette.mode === 'dark' ? 0.2 : 0.12), color: 'warning.dark' })} />
                                            </Box>
                                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 0.5, fontSize: '0.7rem' }}>{p.time} • {p.doctor}</Typography>
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 1.5, display: 'block' }}>{p.procedure}</Typography>
                                            {i === 0 && (
                                                <Button fullWidth variant="contained" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', textTransform: 'none', fontWeight: 600, borderRadius: 1.5, py: 0.5 }} startIcon={<NotificationsActiveOutlinedIcon sx={{ fontSize: 16 }}/>} onClick={() => setView('queue')}>
                                                    Open OPD queue
                                                </Button>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                            </Stack>
                            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700, cursor: 'pointer', mt: 1.5, display: 'block', fontFamily: 'monospace' }} onClick={() => setView('queue')}>View All -{'>'}</Typography>
                        </Box>

                        {/* Today's Arrivals */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>
                                {dashboardOverview?.is_today !== false ? "TODAY'S ARRIVALS" : 'ARRIVALS'}
                                <Box sx={(theme) => ({ ml: 'auto', bgcolor: alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.2 : 0.12), color: 'success.dark', px: 1, py: 0.2, borderRadius: 4, fontSize: '0.7rem', fontWeight: 800 })}>{dashboardOverview?.stats?.arrived ?? dashboardOverview?.arrivals?.length ?? 0}</Box>
                            </Typography>
                            <Stack spacing={1}>
                                {(dashboardOverview?.arrivals || []).slice(0, 5).map((p, i) => (
                                    <Box key={i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'background.paper' }}>
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'text.primary' }}>{p.name}</Typography>
                                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>{p.details}</Typography>
                                        </Box>
                                        <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 800 }}>{p.time}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700, cursor: 'pointer', mt: 1.5, display: 'block', fontFamily: 'monospace' }} onClick={() => setView('appointments')}>View All -{'>'}</Typography>
                        </Box>
                    </Box>

                    {/* COLUMN 2: CENTER (GRID, BOOKING, PATIENTS) */}
                    <Box sx={{ flex: 1, minWidth: 500, display: 'flex', flexDirection: 'column', gap: 3, py: 3 }}>
                        {/* Appointment Grid */}
                        <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, flexShrink: 0 }}>
                            <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: 3 } }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                                    <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary', display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <CalendarTodayOutlinedIcon color="primary" /> Appointment Grid
                                    </Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, border: '1px solid', borderColor: 'divider', borderRadius: 2, px: 1, py: 0.5, bgcolor: 'background.default' }}>
                                            <Typography component="span" role="button" tabIndex={0} onClick={() => shiftDashboardDate(-1)} onKeyDown={e => e.key === 'Enter' && shiftDashboardDate(-1)} sx={{ cursor: 'pointer', fontWeight: 700, color: 'text.secondary', userSelect: 'none' }}>{'<'}</Typography>
                                            <Typography variant="body2" sx={{ fontWeight: 700, px: 1, color: 'text.primary', minWidth: 120, textAlign: 'center' }}>
                                                {dashboardOverview?.appointment_grid?.date || new Date(`${dashboardViewDate}T12:00:00`).toLocaleDateString()}
                                            </Typography>
                                            <Typography component="span" role="button" tabIndex={0} onClick={() => shiftDashboardDate(1)} onKeyDown={e => e.key === 'Enter' && shiftDashboardDate(1)} sx={{ cursor: 'pointer', fontWeight: 700, color: 'text.secondary', userSelect: 'none' }}>{'>'}</Typography>
                                            <Button size="small" variant="text" sx={{ minWidth: 0, px: 0.5, fontSize: '0.7rem', fontWeight: 700 }} onClick={() => setDashboardDate(localIsoDate())}>Today</Button>
                                        </Box>
                                        <Box sx={{ display: 'flex', border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                                            <Button
                                                size="small"
                                                disableElevation
                                                onClick={() => setDashboardDate(dashboardViewDate, 'day')}
                                                sx={(theme) => ({
                                                    borderRadius: 0,
                                                    fontWeight: 700,
                                                    px: 2,
                                                    minWidth: 60,
                                                    ...(appointmentGridMode === 'day'
                                                        ? {
                                                            bgcolor: theme.palette.primary.main,
                                                            color: theme.palette.primary.contrastText,
                                                            '&:hover': { bgcolor: theme.palette.primary.dark },
                                                          }
                                                        : {
                                                            bgcolor: theme.palette.background.paper,
                                                            color: theme.palette.text.secondary,
                                                            '&:hover': { bgcolor: theme.palette.action.hover },
                                                          }),
                                                })}
                                            >
                                                Day
                                            </Button>
                                            <Button
                                                size="small"
                                                disableElevation
                                                onClick={() => setDashboardDate(dashboardViewDate, 'week')}
                                                sx={(theme) => ({
                                                    borderRadius: 0,
                                                    fontWeight: 600,
                                                    px: 2,
                                                    minWidth: 60,
                                                    ...(appointmentGridMode === 'week'
                                                        ? {
                                                            bgcolor: theme.palette.primary.main,
                                                            color: theme.palette.primary.contrastText,
                                                            '&:hover': { bgcolor: theme.palette.primary.dark },
                                                          }
                                                        : {
                                                            bgcolor: theme.palette.background.paper,
                                                            color: theme.palette.text.secondary,
                                                            '&:hover': { bgcolor: theme.palette.action.hover },
                                                          }),
                                                })}
                                            >
                                                Week
                                            </Button>
                                        </Box>
                                    </Box>
                                </Box>

                                {/* Appointment Grid Layout — from API */}
                                <Box sx={{ overflowX: 'auto' }}>
                                    {(() => {
                                        const grid = dashboardOverview?.appointment_grid;
                                        const docs = grid?.doctors?.length ? grid.doctors : doctors.slice(0, 3).map(d => ({ id: d.id, name: d.name }));
                                        const docColors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];
                                        /** Match backend `_status_chip` / appointment "in chair" states */
                                        const apptInProgress = (st) => {
                                            const s = (st || '').toLowerCase();
                                            return ['in-consultation', 'in_progress', 'in progress', 'calling'].includes(s);
                                        };
                                        const cols = `80px ${docs.map(() => '1fr').join(' ')}`;
                                        const rows = grid?.rows?.length ? grid.rows : [];
                                        return (
                                <Box
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: cols,
                                        gap: '8px 12px',
                                        gridAutoRows: 'minmax(44px, auto)',
                                        minWidth: 450,
                                    }}
                                >
                                    {/* Row 1: headers */}
                                    <Box sx={{ gridColumn: 1, gridRow: 1, color: 'text.disabled', fontSize: '0.75rem', fontWeight: 600, textAlign: 'center', py: 1, bgcolor: 'background.default', borderRadius: 1.5 }}>
                                        {appointmentGridMode === 'week' ? 'Day' : 'Time'}
                                    </Box>
                                    {docs.map((d, i) => (
                                        <Box
                                            key={d.id}
                                            sx={{
                                                gridColumn: i + 2,
                                                gridRow: 1,
                                                bgcolor: docColors[i % 4] + '18',
                                                color: docColors[i % 4],
                                                borderRadius: 1.5,
                                                textAlign: 'center',
                                                py: 1,
                                                fontWeight: 700,
                                                fontSize: '0.8rem',
                                            }}
                                        >
                                            {d.name}
                                        </Box>
                                    ))}
                                    {rows.length === 0 ? (
                                        <Box sx={{ gridColumn: `1 / span ${docs.length + 1}`, gridRow: 2, py: 4, textAlign: 'center', color: 'text.disabled' }}>
                                            {appointmentGridMode === 'week' ? 'No appointments this week' : 'No appointments for this day'}
                                        </Box>
                                    ) : (
                                        rows.map((row, ri) => {
                                            const headerRows = 1;
                                            const bodyRowNum = headerRows + ri + 1;
                                            return (
                                            <React.Fragment key={row.time}>
                                                <Box
                                                    sx={{
                                                        gridColumn: 1,
                                                        gridRow: bodyRowNum,
                                                        color: 'text.secondary',
                                                        fontSize: '0.75rem',
                                                        fontWeight: 700,
                                                        textAlign: 'center',
                                                        py: appointmentGridMode === 'day' ? 3 : 1.5,
                                                        bgcolor: 'background.default',
                                                        borderRadius: 1.5,
                                                    }}
                                                >
                                                    {row.time_label || row.time}
                                                </Box>
                                                {docs.map((d, i) => {
                                                    const cell = row.cells?.[d.id];
                                                    const accent = docColors[i % 4];
                                                    const column = i + 2;

                                                    if (appointmentGridMode === 'day' && cell?.spanned) {
                                                        return null;
                                                    }

                                                    const inProg = Boolean(cell && !cell.spanned && apptInProgress(cell.status));
                                                    const rs = appointmentGridMode === 'day'
                                                        ? Number(cell?.row_span_slots) || (cell ? 1 : 0)
                                                        : 1;
                                                    const doctorGridRow = appointmentGridMode === 'day' && rs > 1
                                                        ? `${bodyRowNum} / span ${rs}`
                                                        : bodyRowNum;

                                                    return (
                                                        <Box
                                                            key={`${d.id}-${row.time}`}
                                                            sx={{
                                                                gridColumn: column,
                                                                gridRow: doctorGridRow,
                                                                alignSelf: 'stretch',
                                                                bgcolor: inProg ? `${accent}26` : 'background.default',
                                                                borderRadius: 2,
                                                                p: cell && !cell.spanned ? 1.5 : 0,
                                                                minHeight: cell && !cell.spanned ? 'auto' : 48,
                                                                borderLeft: cell && !cell.spanned ? `4px solid ${accent}` : 'none',
                                                                ...(inProg ? { boxShadow: `inset 0 0 0 1px ${accent}55` } : {}),
                                                            }}
                                                        >
                                                            {cell && !cell.spanned && (
                                                                <>
                                                                    <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'text.primary' }}>{cell.patient_name}</Typography>
                                                                    <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', mb: 0.5 }}>{cell.service}</Typography>
                                                                    {(cell.duration_label || cell.duration_min) && (
                                                                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75, fontWeight: 600 }}><AccessTimeIcon sx={{ fontSize: 13 }} />{cell.duration_label || `${cell.duration_min} min`}</Typography>
                                                                    )}
                                                                    <Chip
                                                                        label={cell.status_label}
                                                                        size="small"
                                                                        sx={{
                                                                            height: 18,
                                                                            fontSize: '0.6rem',
                                                                            fontWeight: 700,
                                                                            ...(inProg
                                                                                ? {
                                                                                      bgcolor: accent,
                                                                                      color: 'primary.contrastText',
                                                                                      border: 'none',
                                                                                      '& .MuiChip-label': { px: 0.85 },
                                                                                  }
                                                                                : {}),
                                                                        }}
                                                                    />
                                                                </>
                                                            )}
                                                        </Box>
                                                    );
                                                })}
                                            </React.Fragment>
                                            );
                                        })
                                    )}
                                </Box>
                                        );
                                    })()}
                                </Box>
                            </CardContent>
                        </Card>

                        {/* Patient Contact Management */}
                        <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, flexShrink: 0 }}>
                            <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: 3 } }}>
                                <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary', display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                                    <PersonOutlineIcon sx={{ color: 'info.main' }} /> Patient Contact Management
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        placeholder="Search by name, phone or ID..."
                                        value={contactSearch}
                                        onChange={e => setContactSearch(e.target.value)}
                                        sx={{ '& fieldset': { borderRadius: 1.5, borderColor: 'divider' } }}
                                    />
                                    <Button variant="contained" sx={{ bgcolor: 'primary.main', minWidth: 48, borderRadius: 1.5, boxShadow: 'none' }} onClick={() => loadPatients(contactSearch)}><SearchIcon /></Button>
                                </Box>
                                <Stack spacing={2}>
                                    {contactList.length === 0 ? (
                                        <Typography variant="body2" color="text.secondary">No patients match your search.</Typography>
                                    ) : contactList.map((p, i) => (
                                        <Box key={p.id || p.patient_id || i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2, bgcolor: 'action.hover' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                                <Box>
                                                    <Typography variant="subtitle2" fontWeight={800} color="text.primary">{p.name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{p.email || p.phone}</Typography>
                                                </Box>
                                            </Box>
                                            <Box sx={{ display: 'flex', gap: 2, mb: 1.5 }}>
                                                {p.phone && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}><PhoneIcon sx={{ fontSize: 14 }}/> {p.phone}</Typography>}
                                                {p.email && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>✉ {p.email}</Typography>}
                                            </Box>
                                            <Divider sx={{ mb: 1.5, borderColor: 'divider' }} />
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Chip
                                                    label={p.balance_label || 'Registered'}
                                                    size="small"
                                                    sx={(theme) => ({
                                                        fontWeight: 700,
                                                        fontSize: '0.65rem',
                                                        height: 20,
                                                        ...(p.balance_status === 'due'
                                                            ? { bgcolor: alpha(theme.palette.error.main, 0.15), color: theme.palette.error.main }
                                                            : { bgcolor: alpha(theme.palette.success.main, 0.18), color: theme.palette.success.dark }),
                                                    })}
                                                />
                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                    <Button size="small" sx={(theme) => ({ bgcolor: alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.2 : 0.14), color: 'success.dark', fontWeight: 700, borderRadius: 1.5, textTransform: 'none', px: 1.5, minWidth: 0, boxShadow: 'none' })} startIcon={<ChatBubbleOutlineIcon sx={{ fontSize: 14 }}/>}>WhatsApp</Button>
                                                    <Button size="small" sx={(theme) => ({ bgcolor: alpha(theme.palette.secondary.main, theme.palette.mode === 'dark' ? 0.2 : 0.12), color: 'secondary.dark', fontWeight: 700, borderRadius: 1.5, textTransform: 'none', px: 1.5, minWidth: 0, boxShadow: 'none' })} startIcon={<ChatBubbleOutlineIcon sx={{ fontSize: 14 }}/>}>SMS</Button>
                                                </Box>
                                            </Box>
                                        </Box>
                                    ))}
                                </Stack>
                            </CardContent>
                        </Card>
                    </Box>

                    {/* COLUMN 3: RIGHT (BILLING, LAB CLOCK, RECONCILIATION, GENERATE INVOICE) */}
                    <Box
                        sx={{
                            width: '22%',
                            minWidth: 260,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                            bgcolor: 'background.paper',
                            borderLeft: 1,
                            borderLeftColor: 'divider',
                            p: 2.5,
                        }}
                    >
                        {/* Billing Actions */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>BILLING ACTIONS</Typography>
                            <Stack spacing={1.5}>
                                <Button fullWidth variant="contained" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 1.5, py: 1, justifyContent: 'space-between', fontWeight: 600, textTransform: 'none' }} startIcon={<ReceiptOutlinedIcon sx={{ fontSize: 18 }} />} endIcon={<Box>{'>'}</Box>} onClick={() => setView('billing')}>
                                    Generate Invoice
                                </Button>
                                <Button fullWidth variant="outlined" sx={{ borderColor: 'divider', color: 'text.primary', borderRadius: 1.5, py: 1, justifyContent: 'space-between', fontWeight: 600, textTransform: 'none', bgcolor: 'background.default' }} startIcon={<HistoryIcon sx={{ fontSize: 18 }} />} endIcon={<Chip label={String(dashboardOverview?.billing_summary?.pending_payments ?? 0)} size="small" sx={(theme) => ({ height: 20, bgcolor: alpha(theme.palette.error.main, 0.12), color: 'error.main', fontWeight: 800, fontSize: '0.65rem' })}/>} onClick={() => { loadPendingBills(); setView('billing'); }}>
                                    Pending Payments
                                </Button>
                                <Card sx={(theme) => ({
                                        border: '1px solid',
                                        borderColor: alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.45 : 0.35),
                                        bgcolor: alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.12 : 0.06),
                                        borderRadius: 2,
                                        boxShadow: 'none',
                                    })}
                                    >
                                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Today's Collection</Typography>
                                        <Typography variant="h4" sx={{ color: 'success.main', fontWeight: 800, mt: 0.5 }}>₹{(dashboardOverview?.billing_summary?.today_collection ?? 0).toLocaleString('en-IN')}</Typography>
                                    </CardContent>
                                </Card>
                            </Stack>
                        </Box>

                        {/* 14-Day Lab Clock */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, display: 'flex', alignItems: 'center', gap: 1, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>
                                14-DAY LAB CLOCK
                                <Box sx={(theme) => ({ ml: 'auto', bgcolor: alpha(theme.palette.warning.main, theme.palette.mode === 'dark' ? 0.18 : 0.12), color: 'warning.dark', px: 1, py: 0.2, borderRadius: 4, fontSize: '0.7rem', fontWeight: 800 })}>{(dashboardOverview?.lab_clock || []).length} Alerts</Box>
                            </Typography>
                            <Stack spacing={1.5}>
                                {(dashboardOverview?.lab_clock || []).map((lab, i) => (
                                <Card key={i} sx={(theme) => ({
                                        borderRadius: 2,
                                        bgcolor: 'background.paper',
                                        border: `1px solid ${theme.palette.divider}`,
                                        borderLeft: `4px solid ${lab.days_remaining <= 1 ? theme.palette.error.main : theme.palette.warning.main}`,
                                    })}
                                    >
                                    <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                            <Typography variant="subtitle2" fontWeight={800} sx={{ color: 'text.primary' }}>{lab.patient_name}</Typography>
                                            <Chip
                                                label={`Day ${lab.days_remaining}`}
                                                size="small"
                                                sx={(theme) => ({
                                                    height: 20,
                                                    fontWeight: 700,
                                                    fontSize: '0.65rem',
                                                    ...(lab.days_remaining <= 1
                                                        ? { bgcolor: alpha(theme.palette.error.main, 0.15), color: theme.palette.error.main }
                                                        : { bgcolor: alpha(theme.palette.warning.main, 0.15), color: theme.palette.warning.dark }),
                                                })}
                                            />
                                        </Box>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1, fontSize: '0.7rem' }}>{lab.procedure}</Typography>
                                    </CardContent>
                                </Card>
                                ))}
                            </Stack>
                            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700, cursor: 'pointer', mt: 1.5, display: 'block', fontFamily: 'monospace' }}>View All -{'>'}</Typography>
                        </Box>

                        {/* Daily Reconciliation — live from OPD billing */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>DAILY RECONCILIATION</Typography>
                            <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
                                <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: 3 } }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                                        Doctor-submitted bills today vs payments recorded today
                                    </Typography>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                                        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>Expected (billed today)</Typography>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: 'text.primary' }}>
                                            ₹{(dashboardOverview?.billing_summary?.expected_today ?? 0).toLocaleString('en-IN')}
                                        </Typography>
                                    </Box>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, pl: 0.5 }}>
                                        {dashboardOverview?.billing_summary?.billed_today_count ?? 0} doctor-submitted invoice(s)
                                    </Typography>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                                        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>Actual (collected today)</Typography>
                                        <Typography variant="subtitle1" sx={{ color: 'success.main', fontWeight: 800 }}>
                                            ₹{(dashboardOverview?.billing_summary?.today_collection ?? 0).toLocaleString('en-IN')}
                                        </Typography>
                                    </Box>
                                    {(dashboardOverview?.billing_summary?.expected_today ?? 0) > 0 && (
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                                            <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>Collection rate</Typography>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: (dashboardOverview?.billing_summary?.collection_pct ?? 0) >= 80 ? 'success.dark' : 'warning.main' }}>
                                                {dashboardOverview?.billing_summary?.collection_pct ?? 0}%
                                            </Typography>
                                        </Box>
                                    )}
                                    <Divider sx={{ mb: 2, borderColor: 'divider' }} />
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                        <Typography variant="body2" sx={{ color: 'text.primary', fontWeight: 800 }}>Awaiting collection</Typography>
                                        <Typography variant="subtitle1" sx={{ color: 'warning.main', fontWeight: 800 }}>
                                            {dashboardOverview?.billing_summary?.pending_payments ?? 0}
                                        </Typography>
                                    </Box>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                                        ₹{(dashboardOverview?.billing_summary?.pending_balance_total ?? 0).toLocaleString('en-IN')} outstanding on submitted bills
                                    </Typography>
                                    <Button fullWidth variant="outlined" size="small" sx={{ borderColor: 'divider', textTransform: 'none', fontWeight: 700 }} onClick={() => { loadDashboardOverview(); loadPendingBills(); }}>
                                        Refresh totals
                                    </Button>
                                </CardContent>
                            </Card>
                        </Box>
                        
                        {/* Generate Invoice */}
                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', mb: 2, textTransform: 'uppercase', letterSpacing: 1, fontSize: '0.8rem' }}>GENERATE INVOICE</Typography>
                            <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3 }}>
                                <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: 3 } }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 0.5, display: 'block' }}>Patient (in consultation)</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Current patient"
                                        value={invoiceGenDisplayPatientName || (invoiceGenConsultPatients.length === 0 ? 'No patient is in consultation' : '')}
                                        slotProps={{
                                            htmlInput: { readOnly: true, 'aria-readonly': true },
                                            inputLabel: { shrink: true },
                                        }}
                                        sx={{ mb: invoiceGenConsultPatients.length > 1 ? 1 : 1.5, '& fieldset': { borderRadius: 1.5, borderColor: 'divider' }, '& input': { cursor: 'default' } }}
                                    />
                                    {invoiceGenConsultPatients.length > 1 && (
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                                            Multiple consultations — tap a token to invoice that patient:
                                        </Typography>
                                    )}
                                    {invoiceGenConsultPatients.length > 1 && (
                                        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5} sx={{ mb: 1.5 }}>
                                            {invoiceGenConsultPatients.map((q) => {
                                                const active = String(invoiceGenPatientId) === String(q.patient_id);
                                                return (
                                                    <Chip
                                                        key={q.queue_id || `${q.token}-${q.patient_id}`}
                                                        size="small"
                                                        label={`#${q.token} ${q.patient_name}`}
                                                        onClick={() => setInvoiceGenPatientId(String(q.patient_id))}
                                                        sx={{
                                                            fontWeight: 700,
                                                            fontSize: '0.65rem',
                                                            cursor: 'pointer',
                                                            ...(active ? { bgcolor: 'primary.main', color: 'primary.contrastText', '&:hover': { bgcolor: 'primary.dark' } } : {}),
                                                        }}
                                                    />
                                                );
                                            })}
                                        </Stack>
                                    )}
                                    {invoiceGenConsultPatients.length === 0 && (
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                                            When reception moves someone to <strong>In consultation</strong>, their name appears here automatically. Pending bills remain under Billing → Pending bills.
                                        </Typography>
                                    )}
                                    <Button size="small" variant="text" sx={{ mb: 1.5, textTransform: 'none', fontWeight: 700 }} onClick={loadQueue}>
                                        Refresh queue
                                    </Button>

                                    {invoiceGenLoading && <Box sx={{ textAlign: 'center', py: 2 }}><CircularProgress size={22} /></Box>}

                                    {invoiceGenBill && !invoiceGenLoading && (
                                        <>
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 0.5, display: 'block' }}>Treatments & consultation</Typography>
                                            <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, boxShadow: 'none', p: 1.5, mb: 2 }}>
                                                {invoiceGenProcedures.length === 0 ? (
                                                    <Typography variant="caption" color="text.secondary">No procedure lines on this bill</Typography>
                                                ) : invoiceGenProcedures.map((line, i) => (
                                                    <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', mb: i < invoiceGenProcedures.length - 1 ? 0.75 : 0 }}>
                                                        <Typography variant="caption" sx={{ color: 'text.secondary', pr: 1 }}>{line.description}</Typography>
                                                        <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 700, flexShrink: 0 }}>{fmt(line.amount)}</Typography>
                                                    </Box>
                                                ))}
                                                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.6rem', display: 'block', mt: 1 }}>From doctor-submitted bill</Typography>
                                            </Card>

                                            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 0.5, display: 'block' }}>Materials / medicines</Typography>
                                            <Card sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, boxShadow: 'none', p: 1.5, mb: 2 }}>
                                                {invoiceGenMaterials.length === 0 ? (
                                                    <Typography variant="caption" color="text.secondary">No material lines on this bill</Typography>
                                                ) : invoiceGenMaterials.map((line, i) => (
                                                    <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', mb: i < invoiceGenMaterials.length - 1 ? 0.75 : 0 }}>
                                                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{line.description}</Typography>
                                                        <Typography variant="caption" sx={{ color: 'text.primary', fontWeight: 700 }}>{fmt(line.amount)}</Typography>
                                                    </Box>
                                                ))}
                                            </Card>

                                            <Box sx={(theme) => ({
                                                    bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.06),
                                                    borderRadius: 1.5,
                                                    p: 2,
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    mb: 2,
                                                    border: '1px solid',
                                                    borderColor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.35 : 0.28),
                                                })}
                                            >
                                                <Box>
                                                    <Typography variant="subtitle2" fontWeight={800} color="text.primary">Balance due</Typography>
                                                    {invoiceGenBill.invoice_number && (
                                                        <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>{invoiceGenBill.invoice_number}</Typography>
                                                    )}
                                                </Box>
                                                <Typography variant="h5" sx={{ color: 'primary.main', fontWeight: 800 }}>{fmt(invoiceGenBill.balance)}</Typography>
                                            </Box>
                                        </>
                                    )}

                                    <Button
                                        fullWidth
                                        variant="contained"
                                        disabled={!invoiceGenBill || invoiceGenLoading}
                                        sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 1.5, py: 1.5, textTransform: 'none', fontWeight: 700, boxShadow: 'none' }}
                                        startIcon={<PrintOutlinedIcon />}
                                        onClick={openInvoicePreview}
                                    >
                                        Generate & Print
                                    </Button>
                                </CardContent>
                            </Card>
                        </Box>
                    </Box>
                </Box>
            )}

            {/* ── Patients ── */}
            {view === 'patients' && (
                <Stack spacing={3}>
                    <PageHeader title="Patient Registry" subtitle="Register and manage patients"
                        actionLabel="Register Patient" onAction={() => setShowRegisterPatient(true)} actionIcon={<AddIcon />} />
                    <Box sx={{ display: 'flex', gap: 1, maxWidth: 480 }}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Filter by name, phone, ID, allergy..."
                            value={registrySearch}
                            onChange={e => setRegistrySearch(e.target.value)}
                            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
                        />
                        <Button variant="outlined" onClick={() => loadPatients(registrySearch)}>Search</Button>
                        <Button variant="text" onClick={() => { setRegistrySearch(''); loadPatients(); }}>Reset</Button>
                    </Box>
                    <Typography variant="caption" color="text.secondary">{registryPatients.length} of {patients.length} patients</Typography>
                    {registryPatients.length === 0 ? (
                        <Alert severity="info" variant="outlined">{patients.length === 0 ? 'No patients registered yet.' : 'No patients match your filter.'}</Alert>
                    ) : (
                        <TableContainer component={Paper} variant="outlined">
                            <Table>
                                <TableHead>
                                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                                        {['Patient ID', 'Name', 'Phone', 'Gender', 'DOB', 'Blood', 'Insurance', 'Actions'].map(h => (
                                            <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</TableCell>
                                        ))}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {registryPatients.map((p) => (
                                        <TableRow key={p.id} hover>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{p.patient_id || '—'}</TableCell>
                                            <TableCell fontWeight={600}>{p.name}</TableCell>
                                            <TableCell>{p.phone || '—'}</TableCell>
                                            <TableCell>{p.gender || '—'}</TableCell>
                                            <TableCell>{fmtDate(p.date_of_birth)}</TableCell>
                                            <TableCell><Chip label={p.blood_group || '—'} size="small" variant="outlined" /></TableCell>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{p.insurance_id || '—'}</TableCell>
                                            <TableCell>
                                                <Button size="small" variant="outlined" color="secondary" onClick={() => { setSelectedBillPatient(p); setBillingSearch(p.name); loadBill(p.id); setView('billing'); }}>Billing</Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Stack>
            )}

            {/* ── Doctors Availability ── */}
            {view === 'doctors' && (
                <Stack spacing={3}>
                    <PageHeader title="Doctor Availability" subtitle="Mark attendance when the dentist arrives — their chair stays disabled until on duty. Use Book Appointment in the top bar to schedule visits." />
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                        <DentalDateField
                            size="small"
                            label="Attendance date"
                            value={doctorsAttendanceDate}
                            onChange={val => { setDoctorsAttendanceDate(val); loadDoctors(val); }}
                            helperText={doctorsAttendanceDate === serverToday ? 'Toggles enabled' : `View only — mark attendance on ${serverToday}`}
                        />
                        {doctorsAttendanceDate !== serverToday && (
                            <Button size="small" variant="outlined" onClick={() => { setDoctorsAttendanceDate(serverToday); loadDoctors(serverToday); }}>
                                Use today ({serverToday})
                            </Button>
                        )}
                        <Typography variant="caption" color="text.secondary">
                            Toggle <strong>On duty</strong> when the dentist checks in (today only: {serverToday}). Off-duty dentists cannot be booked and their chair stays disabled.
                        </Typography>
                        {doctorsAttendanceDate !== serverToday && (
                            <Alert severity="info" sx={{ flex: 1, minWidth: 200 }}>
                                Attendance can only be changed for today ({serverToday}). Select that date to enable toggles.
                            </Alert>
                        )}
                        <ViewModeToggle value={doctorsViewMode} onChange={setDoctorsViewMode} modes={['table', 'grid', 'list']} />
                    </Stack>
                    {doctorsViewMode === 'table' ? (
                        <TableContainer component={Paper} variant="outlined">
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        {['Doctor', 'Chair', 'Specialization', 'Appts', 'Fee', 'On duty'].map(h => (
                                            <TableCell key={h}>{h}</TableCell>
                                        ))}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {doctors.map(d => (
                                        <TableRow key={d.id} hover sx={{ opacity: d.on_duty ? 1 : 0.85 }}>
                                            <TableCell sx={{ fontWeight: 600 }}>
                                                {d.name}
                                                {d.is_chief_admin && (
                                                    <Chip label="Chief" size="small" color="primary" variant="outlined" sx={{ ml: 1, height: 20, fontSize: '0.65rem' }} />
                                                )}
                                            </TableCell>
                                            <TableCell>{d.chair_number ? `Chair ${d.chair_number}` : '—'}</TableCell>
                                            <TableCell>{d.specialization || 'General'}</TableCell>
                                            <TableCell>{d.today_appointments}</TableCell>
                                            <TableCell>{fmt(d.consultation_fee)}</TableCell>
                                            <TableCell>
                                                <Stack direction="row" alignItems="center" spacing={0.5}>
                                                    <Switch
                                                        size="small"
                                                        checked={!!d.on_duty}
                                                        disabled={attendanceSaving === d.id || !d.can_mark_attendance}
                                                        onChange={e => toggleDoctorAttendance(d.id, e.target.checked)}
                                                    />
                                                    <Chip
                                                        label={d.on_duty ? 'On duty' : 'Not arrived'}
                                                        size="small"
                                                        color={d.on_duty ? 'success' : 'default'}
                                                        variant="outlined"
                                                    />
                                                </Stack>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    ) : doctorsViewMode === 'grid' ? (
                        <Grid container spacing={2.5}>
                            {doctors.map(d => (
                                <Grid key={d.id} size={{ xs: 12, sm: 6, md: 4 }}>
                                    <Card sx={{ border: '1px solid', borderColor: d.on_duty ? 'success.light' : 'divider', opacity: d.on_duty ? 1 : 0.8, '&:hover': { boxShadow: 4 }, transition: 'all 0.2s' }}>
                                        <CardContent>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                                                <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: d.on_duty ? 'primary.main' : 'grey.400', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', fontWeight: 700, flexShrink: 0 }}>
                                                    {d.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
                                                </Box>
                                                <Switch
                                                    size="small"
                                                    checked={!!d.on_duty}
                                                    disabled={attendanceSaving === d.id || !d.can_mark_attendance}
                                                    onChange={e => toggleDoctorAttendance(d.id, e.target.checked)}
                                                />
                                            </Box>
                                            <Stack direction="row" alignItems="center" spacing={0.5} flexWrap="wrap">
                                                <Typography variant="subtitle1" fontWeight={700}>{d.name}</Typography>
                                                {d.is_chief_admin && <Chip label="Chief" size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />}
                                            </Stack>
                                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{d.specialization || 'General'}</Typography>
                                            <Stack spacing={0.5}>
                                                <Typography variant="caption" color="text.secondary">Today's appointments: <strong>{d.today_appointments}</strong></Typography>
                                                <Typography variant="caption" color="text.secondary">Consultation fee: <strong>{fmt(d.consultation_fee)}</strong></Typography>
                                            </Stack>
                                        </CardContent>
                                        <CardActions sx={{ pt: 0, px: 2, pb: 1.5 }}>
                                            <Chip label={d.on_duty ? 'On duty' : 'Not arrived'} size="small" color={d.on_duty ? 'success' : 'default'} />
                                        </CardActions>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    ) : (
                        <Stack spacing={1}>
                            {doctors.map(d => (
                                <Card key={d.id} variant="outlined">
                                    <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
                                            <Box>
                                                <Stack direction="row" alignItems="center" spacing={0.5} flexWrap="wrap">
                                                    <Typography fontWeight={700}>{d.name}</Typography>
                                                    {d.is_chief_admin && <Chip label="Chief" size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />}
                                                </Stack>
                                                <Typography variant="body2" color="text.secondary">{d.specialization} · {d.today_appointments} appts today · {fmt(d.consultation_fee)}</Typography>
                                            </Box>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Switch
                                                    size="small"
                                                    checked={!!d.on_duty}
                                                    disabled={attendanceSaving === d.id || !d.can_mark_attendance}
                                                    onChange={e => toggleDoctorAttendance(d.id, e.target.checked)}
                                                />
                                                <Chip label={d.on_duty ? 'On duty' : 'Not arrived'} size="small" color={d.on_duty ? 'success' : 'default'} variant="outlined" />
                                            </Stack>
                                        </Stack>
                                    </CardContent>
                                </Card>
                            ))}
                        </Stack>
                    )}
                </Stack>
            )}

            {/* ── Appointments ── */}
            {view === 'appointments' && (
                <Stack spacing={3}>
                    <PageHeader title="Appointments" subtitle="Manage all patient-doctor appointments. Use Book Appointment in the top bar to create new bookings." />
                    <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                        <DentalDateField size="small" label="Filter by date"
                            value={apptFilter} onChange={val => { setApptFilter(val); loadAppointments(val); }} sx={{ minWidth: 180 }} />
                        {apptFilter && <Button size="small" onClick={() => { setApptFilter(''); loadAppointments(); }}>Clear</Button>}
                        <Button size="small" startIcon={<RefreshIcon />} onClick={() => loadAppointments(apptFilter)}>Refresh</Button>
                    </Stack>
                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'action.hover' }}>
                                    {['Date', 'Time', 'Patient', 'Doctor', 'Service', 'Type', 'Status', 'Actions'].map(h => (
                                        <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</TableCell>
                                    ))}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {appointments.length === 0 ? (
                                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 6 }}><Typography color="text.secondary">No appointments found.</Typography></TableCell></TableRow>
                                ) : appointments.map(a => (
                                    <TableRow key={a.id} hover sx={{ bgcolor: a.status === 'pending' ? 'warning.50' : 'transparent' }}>
                                        <TableCell>{fmtDate(a.date)}</TableCell>
                                        <TableCell sx={{ fontFamily: 'monospace' }}>{a.start_time?.slice(0, 5)}</TableCell>
                                        <TableCell fontWeight={500}>{a.patient_name || '—'}</TableCell>
                                        <TableCell>{a.doctor_name || '—'}</TableCell>
                                        <TableCell>{a.service_name || 'Consultation'}</TableCell>
                                        <TableCell>
                                            <Chip
                                                label={(a.booking_urgency || 'casual') === 'urgent' ? 'Urgent' : 'Casual'}
                                                size="small"
                                                variant="outlined"
                                                color={(a.booking_urgency || 'casual') === 'urgent' ? 'error' : 'default'}
                                                sx={{ textTransform: 'capitalize', fontWeight: 700 }}
                                            />
                                        </TableCell>
                                        <TableCell><Chip label={a.status} size="small" color={APPT_COLOR[a.status] || 'default'} variant="outlined" sx={{ textTransform: 'capitalize' }} /></TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={0.5}>
                                                {a.status === 'pending' && <Tooltip title="Confirm"><IconButton size="small" color="primary" onClick={() => updateApptStatus(a.id, 'confirmed')}><CheckCircleOutlineIcon fontSize="small" /></IconButton></Tooltip>}
                                                {a.status === 'confirmed' && <Tooltip title="Mark Completed"><IconButton size="small" color="success" onClick={() => updateApptStatus(a.id, 'completed')}><CheckCircleOutlineIcon fontSize="small" /></IconButton></Tooltip>}
                                                {!['cancelled', 'completed'].includes(a.status) && <Tooltip title="Cancel"><IconButton size="small" color="error" onClick={() => updateApptStatus(a.id, 'cancelled')}><CancelOutlinedIcon fontSize="small" /></IconButton></Tooltip>}
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            {/* ── OPD Queue ── */}
            {view === 'queue' && (
                <Stack spacing={3}>
                    <PageHeader title="OPD Queue" subtitle={`Today — ${fmtDate(queueDateIso ? `${queueDateIso}T12:00:00` : new Date().toISOString())} · Appointments → Waiting → Call Now → Consultation → Done`}
                        actionLabel="Add Patient" onAction={openAddQueueDialog} actionIcon={<AddIcon />} />
                    <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                        <Chip label={`${upcomingAppointments.length} appts`} size="small" color="info" variant="outlined" />
                        <Chip label={`${queue.filter(q => q.status === 'waiting').length} waiting`} size="small" color="warning" variant="outlined" />
                        <Chip label={`${queue.filter(q => q.status === 'in-consultation').length} in consult`} size="small" color="primary" variant="outlined" />
                        <Chip label={`${queue.filter(q => q.status === 'done').length} done`} size="small" color="success" variant="outlined" />
                        <Box sx={{ flex: 1 }} />
                        <ViewModeToggle value={queueViewMode} onChange={setQueueViewMode} modes={['kanban', 'list']} />
                        <Button size="small" startIcon={<RefreshIcon />} onClick={loadQueue}>Refresh</Button>
                    </Stack>
                    {queueViewMode === 'kanban' ? (
                        <OpdQueueKanban
                            queue={queue}
                            upcomingAppointments={upcomingAppointments}
                            queueDateIso={queueDateIso}
                            doctors={doctors}
                            onStatusChange={updateQueueStatus}
                            onSwitchPatient={switchQueuePatient}
                            onBlocked={(msg) => showNotify(msg, 'warning')}
                        />
                    ) : (
                        <OpdQueueList
                            queue={queue}
                            upcomingAppointments={upcomingAppointments}
                            queueDateIso={queueDateIso}
                            doctors={doctors}
                            onStatusChange={updateQueueStatus}
                            onSwitchPatient={switchQueuePatient}
                            onBlocked={(msg) => showNotify(msg, 'warning')}
                        />
                    )}
                </Stack>
            )}

            {/* ── Billing ── */}
            {view === 'billing' && (
                <Stack spacing={3}>
                    <PageHeader title="Patient Billing" subtitle="Collect OPD invoices submitted by doctors" />

                    {/* Pending doctor-submitted bills */}
                    <Card variant="outlined" sx={{ borderColor: 'warning.light' }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="subtitle1" fontWeight={700}>Pending bills (doctor submitted)</Typography>
                                <Button size="small" startIcon={<RefreshIcon />} onClick={loadPendingBills} disabled={pendingBillsLoading}>Refresh</Button>
                            </Box>
                            {pendingBillsLoading ? <CircularProgress size={24} /> : pendingBills.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">No unpaid OPD invoices awaiting collection.</Typography>
                            ) : (
                                <Stack spacing={1}>
                                    {pendingBills.map(inv => (
                                        <Paper key={inv.id} variant="outlined" sx={{ p: 1.5, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }} onClick={() => openPendingBill(inv)}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                                                <Box>
                                                    <Typography variant="body2" fontWeight={700}>{inv.patient_name}</Typography>
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{inv.invoice_number}</Typography>
                                                </Box>
                                                <Box sx={{ textAlign: 'right' }}>
                                                    <Typography variant="body2" fontWeight={800} color="primary.main">₹{(inv.balance ?? inv.total ?? 0).toLocaleString('en-IN')}</Typography>
                                                    <Chip label={inv.status || 'unpaid'} size="small" sx={{ height: 20, mt: 0.5 }} />
                                                </Box>
                                            </Box>
                                        </Paper>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {/* Patient Search */}
                    <Card>
                        <CardContent>
                            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Select Patient</Typography>
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                <TextField fullWidth size="small" placeholder="Search patient name…" value={billingSearch}
                                    onChange={e => setBillingSearch(e.target.value)}
                                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} />
                                <TextField fullWidth select size="small" label="Or pick from list" value={selectedBillPatient?.id || ''}
                                    onChange={e => { const p = patients.find(x => x.id === e.target.value); setSelectedBillPatient(p || null); if (p) loadBill(p.id); }}>
                                    {patients.filter(p => !billingSearch || p.name.toLowerCase().includes(billingSearch.toLowerCase())).map(p => (
                                        <MenuItem key={p.id} value={p.id}>{p.name} — {p.patient_id || p.id.slice(0, 8)}</MenuItem>
                                    ))}
                                </TextField>
                            </Stack>
                        </CardContent>
                    </Card>

                    {billLoading && <Box sx={{ textAlign: 'center', py: 6 }}><CircularProgress /></Box>}

                    {bill && !billLoading && (
                        <Stack spacing={2.5}>
                            {/* Bill Header */}
                            <Card sx={{ background: 'linear-gradient(135deg, #0C61B6 0%, #1a7fd4 100%)', color: 'primary.contrastText' }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
                                        <Box>
                                            <Typography variant="h5" fontWeight={800}>{bill.patient_name}</Typography>
                                            <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} flexWrap="wrap">
                                                <Chip label={bill.patient_display_id || bill.patient_id} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'primary.contrastText', fontFamily: 'monospace', fontSize: '0.7rem' }} />
                                                <Chip label="OPD — Dental" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'primary.contrastText' }} />
                                                {(bill.invoice_number || bill.bill_id) && (
                                                    <Chip label={bill.invoice_number || bill.bill_id} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.25)', color: 'primary.contrastText', fontFamily: 'monospace', fontWeight: 700 }} />
                                                )}
                                            </Stack>
                                            {(bill.invoices || []).length > 0 && (
                                                <Stack direction="row" spacing={0.5} sx={{ mt: 1 }} flexWrap="wrap">
                                                    {bill.invoices.map(inv => (
                                                        <Chip key={inv.id} size="small" variant="outlined"
                                                            label={`${inv.invoice_number} · ₹${(inv.total || 0).toLocaleString('en-IN')} (${inv.status})`}
                                                            sx={{ borderColor: 'rgba(255,255,255,0.4)', color: 'primary.contrastText', fontSize: '0.65rem' }} />
                                                    ))}
                                                </Stack>
                                            )}
                                        </Box>
                                        <Stack direction="row" spacing={1} alignItems="center">
                                            <Chip label={bill.status?.toUpperCase()} size="small" sx={{ bgcolor: bill.status === 'paid' ? 'success.main' : bill.status === 'partial' ? 'warning.main' : 'background.paper', color: bill.status === 'paid' || bill.status === 'partial' ? 'common.white' : 'primary.main', fontWeight: 700 }} />
                                        </Stack>
                                    </Box>
                                </CardContent>
                            </Card>

                            <Grid container spacing={2.5}>
                                {/* Line items */}
                                <Grid size={{ xs: 12, md: 7 }}>
                                    <Card>
                                        <CardContent>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                                <Typography variant="h6" fontWeight={700}>Bill Breakdown</Typography>
                                                <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setShowManualChargeDialog(true)}>Add Charge</Button>
                                            </Box>
                                            <TableContainer>
                                                <Table size="small">
                                                    <TableHead>
                                                        <TableRow>
                                                            <TableCell sx={{ fontWeight: 700, width: 24 }}></TableCell>
                                                            <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                                                            <TableCell align="center" sx={{ fontWeight: 700 }}>Qty</TableCell>
                                                            <TableCell align="right" sx={{ fontWeight: 700 }}>Unit</TableCell>
                                                            <TableCell align="right" sx={{ fontWeight: 700 }}>Amount</TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {(() => {
                                                            const icons = { consultation: <LocalHospitalOutlinedIcon fontSize="small" />, medicine: <MedicationOutlinedIcon fontSize="small" />, lab: <ScienceOutlinedIcon fontSize="small" />, procedure: <ReceiptOutlinedIcon fontSize="small" />, discount: <ReceiptOutlinedIcon fontSize="small" /> };
                                                            const colors = { consultation: 'success', medicine: 'warning', lab: 'secondary', procedure: 'primary', discount: 'success', other: 'text' };
                                                            const groups = {};
                                                            (bill.line_items || []).forEach(item => {
                                                                const g = item.charge_type || 'other';
                                                                if (g === 'bed' || g === 'nurse') return;
                                                                if (!groups[g]) groups[g] = [];
                                                                groups[g].push(item);
                                                            });
                                                            const groupLabels = { consultation: 'Consultation', medicine: 'Medicines', lab: 'Lab / Imaging', procedure: 'Dental treatments', discount: 'Doctor concession', other: 'Other' };
                                                            return Object.entries(groups).map(([gtype, gitems]) => [
                                                                <TableRow key={`hdr-${gtype}`} sx={{ bgcolor: 'action.selected' }}>
                                                                    <TableCell colSpan={5} sx={{ py: 0.5 }}>
                                                                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: `${colors[gtype] || 'text'}.main` }}>
                                                                            {icons[gtype] || <ReceiptOutlinedIcon fontSize="small" />}
                                                                            <Typography variant="caption" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>{groupLabels[gtype] || gtype}</Typography>
                                                                        </Stack>
                                                                    </TableCell>
                                                                </TableRow>,
                                                                ...gitems.map((item, i) => (
                                                                    <TableRow key={`${gtype}-${i}`} hover>
                                                                        <TableCell />
                                                                        <TableCell>
                                                                            <Typography variant="body2">{item.description}</Typography>
                                                                            {item.date && <Typography variant="caption" color="text.secondary">{item.date}</Typography>}
                                                                        </TableCell>
                                                                        <TableCell align="center"><Typography variant="body2">{item.quantity ?? 1}</Typography></TableCell>
                                                                        <TableCell align="right"><Typography variant="body2">{fmt(item.unit_price)}</Typography></TableCell>
                                                                        <TableCell align="right"><Typography variant="body2" fontWeight={600}>{fmt(item.amount)}</Typography></TableCell>
                                                                    </TableRow>
                                                                ))
                                                            ]);
                                                        })()}
                                                        {otherCharges > 0 && (
                                                            <TableRow><TableCell /><TableCell colSpan={3}>Other charges</TableCell><TableCell align="right" sx={{ fontWeight: 600 }}>{fmt(otherCharges)}</TableCell></TableRow>
                                                        )}
                                                        {discount > 0 && (
                                                            <TableRow><TableCell /><TableCell colSpan={3} sx={{ color: 'success.main' }}>Discount</TableCell><TableCell align="right" sx={{ color: 'success.main', fontWeight: 600 }}>− {fmt(discount)}</TableCell></TableRow>
                                                        )}
                                                        <TableRow sx={{ bgcolor: 'action.hover' }}>
                                                            <TableCell /><TableCell colSpan={3} sx={{ fontWeight: 800 }}>Subtotal</TableCell>
                                                            <TableCell align="right" sx={{ fontWeight: 800 }}>{fmt(bill.subtotal)}</TableCell>
                                                        </TableRow>
                                                    </TableBody>
                                                </Table>
                                            </TableContainer>
                                        </CardContent>
                                    </Card>
                                </Grid>

                                {/* Summary + Insurance */}
                                <Grid size={{ xs: 12, md: 5 }}>
                                    <Stack spacing={2}>
                                        {/* Charges summary */}
                                        <Card>
                                            <CardContent>
                                                <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>Charges Summary</Typography>
                                                {[
                                                    { label: 'Consultation',  icon: <LocalHospitalOutlinedIcon />,    key: 'consultation', color: 'success.main' },
                                                    { label: 'Treatments',    icon: <ReceiptOutlinedIcon />,          key: 'procedure',    color: 'primary.main' },
                                                    { label: 'Lab / Imaging', icon: <ScienceOutlinedIcon />,          key: 'lab',          color: 'secondary.main' },
                                                    { label: 'Medicines',     icon: <MedicationOutlinedIcon />,       key: 'medicine',     color: 'warning.main' },
                                                    { label: 'Other',        icon: <ReceiptOutlinedIcon />,           key: 'other',       color: 'text.secondary' },
                                                    { label: 'Concession',    icon: <ReceiptOutlinedIcon />,          key: 'discount',     color: 'success.main' },
                                                ].filter(c => Math.abs(bill.subtotals?.[c.key] || 0) > 0.001).map(c => (
                                                    <Box key={c.label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                        <Stack direction="row" spacing={1} alignItems="center" sx={{ color: c.color, fontSize: '0.85rem' }}>{c.icon}<Typography variant="body2">{c.label}</Typography></Stack>
                                                        <Typography variant="body2" fontWeight={600} sx={c.key === 'discount' ? { color: 'success.main' } : {}}>
                                                            {c.key === 'discount' ? `− ${fmt(Math.abs(bill.subtotals?.[c.key] || 0))}` : fmt(bill.subtotals?.[c.key] || 0)}
                                                        </Typography>
                                                    </Box>
                                                ))}
                                            {bill.invoice_number && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontFamily: 'monospace' }}>
                                                    Invoice: {bill.invoice_number}
                                                </Typography>
                                            )}
                                            {(bill.submitted_invoices?.length > 0) && (
                                                <Alert severity="info" sx={{ mt: 1, fontSize: '0.8rem' }}>
                                                    <span>Doctor submitted bill — collect {fmt(bill.balance)} at desk.</span>
                                                    {bill.other_unpaid_invoices?.length > 0 && (
                                                        <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                                                            {bill.other_unpaid_invoices.length} older unpaid invoice(s) not included in this view.
                                                        </Typography>
                                                    )}
                                                </Alert>
                                            )}
                                            </CardContent>
                                        </Card>

                                        {/* Insurance */}
                                        <Card sx={{ border: '1px solid', borderColor: bill.insurance?.provider ? 'success.light' : 'divider' }}>
                                            <CardContent>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                                    <Typography variant="subtitle1" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><HealthAndSafetyOutlinedIcon color="success" /> Insurance</Typography>
                                                    <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => setShowInsuranceEdit(true)}>Edit</Button>
                                                </Box>
                                                {bill.insurance?.provider ? (
                                                    <Stack spacing={0.5}>
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" color="text.secondary">Provider</Typography><Typography variant="body2" fontWeight={600}>{bill.insurance.provider}</Typography></Box>
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" color="text.secondary">Policy No.</Typography><Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'monospace' }}>{bill.insurance.policy_number}</Typography></Box>
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" color="text.secondary">Coverage</Typography><Typography variant="body2" fontWeight={600} color="success.main">{bill.insurance.coverage_percent}%</Typography></Box>
                                                        <Divider sx={{ my: 1 }} />
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" color="text.secondary">Insurance pays</Typography><Typography variant="body2" fontWeight={700} color="success.main">{fmt(bill.insurance_claim)}</Typography></Box>
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" fontWeight={700}>Patient pays</Typography><Typography variant="body2" fontWeight={800} color="primary.main">{fmt(bill.patient_responsibility)}</Typography></Box>
                                                    </Stack>
                                                ) : (
                                                    <Alert severity="warning" variant="outlined" sx={{ fontSize: '0.8rem' }}>No insurance on file. Click Edit to add insurance details.</Alert>
                                                )}
                                            </CardContent>
                                        </Card>

                                        {/* Total Due */}
                                        <Card sx={{ background: 'linear-gradient(135deg, #0f1f36 0%, #1a2d45 100%)', color: 'primary.contrastText' }}>
                                            <CardContent>
                                                <Stack spacing={1}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" sx={{ opacity: 0.7 }}>Subtotal</Typography><Typography variant="body2">{fmt(bill.subtotal)}</Typography></Box>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" sx={{ opacity: 0.7 }}>Insurance claim</Typography><Typography variant="body2" color="success.light">− {fmt(bill.insurance_claim)}</Typography></Box>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" sx={{ opacity: 0.7 }}>Paid</Typography><Typography variant="body2" color="success.light">− {fmt(bill.paid_amount)}</Typography></Box>
                                                    <Divider sx={{ borderColor: 'rgba(255,255,255,0.15)' }} />
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="h6" fontWeight={800}>Balance Due</Typography><Typography variant="h5" fontWeight={900} sx={{ color: bill.balance > 0 ? 'warning.light' : 'success.light' }}>{fmt(bill.balance)}</Typography></Box>
                                                    {bill.balance > 0 && <LinearProgress variant="determinate" value={Math.min(100, (bill.paid_amount / bill.patient_responsibility) * 100)} sx={{ borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)', '& .MuiLinearProgress-bar': { bgcolor: 'success.light' } }} />}
                                                </Stack>
                                            </CardContent>
                                        </Card>

                                        <Stack direction="row" spacing={1.5}>
                                            <Button fullWidth variant="contained" startIcon={<PaymentOutlinedIcon />} onClick={() => openPaymentModal(bill.balance || '', bill.primary_invoice_id || '')} disabled={(Number(bill.balance) || 0) <= 0.02}>Collect payment</Button>
                                            <Button fullWidth variant="outlined" startIcon={billSaving ? <CircularProgress size={16} /> : <SaveOutlinedIcon />} onClick={saveBill} disabled={billSaving}>Save Bill</Button>
                                        </Stack>
                                    </Stack>
                                </Grid>
                            </Grid>
                        </Stack>
                    )}
                </Stack>
            )}

            {/* ── AI Assistant ── */}
            {view === 'ai' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 130px)', position: 'relative' }}>
                    <Box sx={{ flex: 1, overflowY: 'auto', pb: 14 }}>
                        {chatMsgs.length === 0 ? (
                            <Stack spacing={3} alignItems="center" justifyContent="center" sx={{ minHeight: '60vh', textAlign: 'center' }}>
                                <Box><SmartToyOutlinedIcon sx={{ fontSize: 56, color: 'primary.main', opacity: 0.6 }} /></Box>
                                <Box><Typography variant="h5" fontWeight={700}>Front Desk AI Assistant</Typography><Typography color="text.secondary" sx={{ mt: 0.5 }}>Ask about dental billing, appointments, treatment packages, or clinic procedures.</Typography></Box>
                                <Grid container spacing={1.5} sx={{ maxWidth: 700 }}>
                                    {['Explain crown pricing tiers', 'What is included in scaling package?', 'How to apply treatment catalog costs?', 'How to handle walk-in tooth pain?'].map((s, i) => (
                                        <Grid key={i} size={{ xs: 12, sm: 6 }}>
                                            <Card variant="outlined" sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }} onClick={() => setChatQ(s)}>
                                                <CardContent sx={{ py: 1.5 }}><Typography variant="body2">{s}</Typography></CardContent>
                                            </Card>
                                        </Grid>
                                    ))}
                                </Grid>
                            </Stack>
                        ) : (
                            <Box sx={{ maxWidth: 720, mx: 'auto', pb: 4 }}>
                                <Stack spacing={2.5}>
                                    {chatMsgs.map((m, i) => (
                                        <Box key={i} sx={{ display: 'flex', flexDirection: m.type === 'user' ? 'row-reverse' : 'row', gap: 1.5 }}>
                                            <Box sx={{ width: 34, height: 34, borderRadius: '50%', bgcolor: m.type === 'bot' ? 'primary.main' : 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                {m.type === 'bot' ? <SmartToyOutlinedIcon sx={{ fontSize: 16, color: 'primary.contrastText' }} /> : <PersonOutlineOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
                                            </Box>
                                            <Card sx={{ maxWidth: '80%', bgcolor: m.type === 'user' ? 'primary.main' : 'background.paper', color: m.type === 'user' ? 'primary.contrastText' : 'text.primary', borderRadius: m.type === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px' }}>
                                                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{m.text}</Typography></CardContent>
                                            </Card>
                                        </Box>
                                    ))}
                                    {chatLoading && <Box sx={{ display: 'flex', gap: 1.5 }}><Box sx={{ width: 34, height: 34, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><SmartToyOutlinedIcon sx={{ fontSize: 16, color: 'primary.contrastText' }} /></Box><Card><CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}><CircularProgress size={16} /></CardContent></Card></Box>}
                                    <div ref={chatEndRef} />
                                </Stack>
                            </Box>
                        )}
                    </Box>
                    <Box sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 700, px: 2 }}>
                        <Box component="form" onSubmit={handleChat} sx={{ display: 'flex', gap: 1, p: 1, bgcolor: 'background.paper', borderRadius: 3, boxShadow: 6, border: 1, borderColor: 'divider' }}>
                            <TextField fullWidth size="small" value={chatQ} onChange={e => setChatQ(e.target.value)} placeholder="Ask about billing, appointments, insurance…" sx={{ '& .MuiOutlinedInput-notchedOutline': { border: 'none' } }} />
                            <IconButton type="submit" disabled={chatLoading || !chatQ.trim()} sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', '&:hover': { bgcolor: 'primary.dark' } }}><SendIcon fontSize="small" /></IconButton>
                        </Box>
                    </Box>
                </Box>
            )}

            {/* ════ Modals ════ */}

            {/* Register Patient */}
            <Dialog open={showRegisterPatient} onClose={closeRegisterPatientDialog} maxWidth="md" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}><PersonOutlineOutlinedIcon color="primary" /> Register New Patient</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ pt: 1 }}>
                        <Grid size={6}><TextField label="Full Name *" fullWidth size="small" value={regForm.full_name} onChange={e => setRegForm(f => ({ ...f, full_name: e.target.value }))} /></Grid>
                        <Grid size={6}><TextField label="Email" type="email" fullWidth size="small" value={regForm.email} onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))} /></Grid>
                        <Grid size={6}><TextField label="Phone" fullWidth size="small" value={regForm.phone} onChange={e => setRegForm(f => ({ ...f, phone: e.target.value }))} /></Grid>
                        <Grid size={6}><TextField label="Gender" select fullWidth size="small" value={regForm.gender} onChange={e => setRegForm(f => ({ ...f, gender: e.target.value }))}><MenuItem value="Male">Male</MenuItem><MenuItem value="Female">Female</MenuItem><MenuItem value="Other">Other</MenuItem></TextField></Grid>
                        <Grid size={6}><DentalDateField label="Date of Birth" fullWidth size="small" value={regForm.date_of_birth} onChange={val => setRegForm(f => ({ ...f, date_of_birth: val }))} /></Grid>
                        <Grid size={6}><TextField label="Blood Group" select fullWidth size="small" value={regForm.blood_group} onChange={e => setRegForm(f => ({ ...f, blood_group: e.target.value }))}>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => <MenuItem key={g} value={g}>{g}</MenuItem>)}</TextField></Grid>
                        <Grid size={6}><TextField label="Insurance ID" fullWidth size="small" value={regForm.insurance_id} onChange={e => setRegForm(f => ({ ...f, insurance_id: e.target.value }))} /></Grid>
                        <Grid size={6}><TextField label="Emergency Contact" fullWidth size="small" value={regForm.emergency_contact} onChange={e => setRegForm(f => ({ ...f, emergency_contact: e.target.value }))} placeholder="Name — Phone" /></Grid>
                        <Grid size={12}><TextField label="Known Allergies" fullWidth size="small" value={regForm.allergy_alert} onChange={e => setRegForm(f => ({ ...f, allergy_alert: e.target.value }))} placeholder="e.g. Penicillin, Latex — or None" helperText="Saved to patient allergy report for doctor & nurse dashboards" /></Grid>
                        <Grid size={12}><TextField label="Dietary Notes" fullWidth size="small" value={regForm.dietary_notes} onChange={e => setRegForm(f => ({ ...f, dietary_notes: e.target.value }))} placeholder="e.g. Low sodium, Diabetic diet" /></Grid>
                        <Grid size={12}><TextField label="Primary Diagnosis / Notes" fullWidth size="small" multiline rows={2} value={regForm.primary_diagnosis} onChange={e => setRegForm(f => ({ ...f, primary_diagnosis: e.target.value }))} /></Grid>
                        <Grid size={12}><TextField label="Password (default: patient123)" fullWidth size="small" value={regForm.password} onChange={e => setRegForm(f => ({ ...f, password: e.target.value }))} /></Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={closeRegisterPatientDialog}>Cancel</Button>
                    <Button variant="contained" onClick={handleRegisterPatient} disabled={regLoading} startIcon={regLoading ? <CircularProgress size={16} color="inherit" /> : <AddCircleOutlineIcon />}>Register Patient</Button>
                </DialogActions>
            </Dialog>

            {/* Book Appointment */}
            <Dialog open={showBookAppt} onClose={() => setShowBookAppt(false)} maxWidth="sm" fullWidth TransitionProps={{ onEnter: loadBookingOptions }}>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}><CalendarTodayOutlinedIcon color="primary" /> Book Appointment</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField
                            select fullWidth size="small" label="Visit type *"
                            value={apptForm.visit_category}
                            onChange={e => {
                                const vc = e.target.value;
                                setApptForm(f => ({
                                    ...f,
                                    visit_category: vc,
                                    service_name: defaultServiceForCategory(vc, f.service_name),
                                    patient_id: '',
                                }));
                            }}
                        >
                            {(bookingOptions?.visit_categories || VISIT_CATEGORIES).map(v => (
                                <MenuItem key={v.id} value={v.id}>{v.label}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select
                            fullWidth
                            size="small"
                            label="Booking type *"
                            value={apptForm.booking_urgency || 'casual'}
                            onChange={e => setApptForm(f => ({ ...f, booking_urgency: e.target.value }))}
                            helperText="Casual for routine visits; urgent helps staff prioritise the slot."
                        >
                            <MenuItem value="casual">Casual (routine)</MenuItem>
                            <MenuItem value="urgent">Urgent</MenuItem>
                        </TextField>
                        {isNonClinicalVisit(apptForm.visit_category) ? (
                            <>
                                <Alert severity="info" sx={{ py: 0.5 }}>
                                    No dental billing for this visit — doctor will save discussion notes only.
                                </Alert>
                                <TextField fullWidth size="small" label="Contact name *" value={visitorQuick.full_name} onChange={e => setVisitorQuick(v => ({ ...v, full_name: e.target.value }))} />
                                <Stack direction="row" spacing={1}>
                                    <TextField fullWidth size="small" label="Phone" value={visitorQuick.phone} onChange={e => setVisitorQuick(v => ({ ...v, phone: e.target.value }))} />
                                    <Button variant="outlined" onClick={handleQuickVisitor} disabled={apptLoading}>Add contact</Button>
                                </Stack>
                                <TextField select fullWidth size="small" label="Contact *" value={apptForm.patient_id} onChange={e => setApptForm(f => ({ ...f, patient_id: e.target.value }))}>
                                    <MenuItem value="">— Select —</MenuItem>
                                    {patients.map(p => <MenuItem key={p.id} value={p.id}>{p.name} ({p.patient_id})</MenuItem>)}
                                </TextField>
                                <TextField fullWidth size="small" label="Purpose" value={apptForm.service_name} disabled helperText={NON_CLINICAL_SERVICES[apptForm.visit_category]} />
                            </>
                        ) : (
                            <>
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'flex-start' }}>
                                    <TextField
                                        select
                                        fullWidth
                                        size="small"
                                        label="Patient *"
                                        value={apptForm.patient_id}
                                        onChange={e => onBookPatientChange(e.target.value)}
                                        sx={{ flex: 1 }}
                                    >
                                        <MenuItem value="">— Select —</MenuItem>
                                        {patients.map(p => (
                                            <MenuItem key={p.id} value={p.id}>
                                                {p.name} ({p.patient_id}){p.has_next_visit_plan ? ' • Next visit planned' : ''}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        startIcon={<PersonAddAltOutlinedIcon />}
                                        onClick={openRegisterPatientFromBooking}
                                        sx={{ mt: { xs: 0, sm: '3px' }, flexShrink: 0, whiteSpace: 'nowrap' }}
                                    >
                                        New patient
                                    </Button>
                                </Stack>
                                <Typography variant="caption" color="text.secondary">
                                    Saves the patient immediately; they stay selected here so you can finish the booking.
                                </Typography>
                                {patientNextPlan?.has_plan && (
                                    <Alert severity="success" sx={{ py: 0.5 }}>
                                        <Typography variant="subtitle2" fontWeight={800}>Doctor&apos;s plan for next visit</Typography>
                                        <Typography variant="body2" sx={{ mt: 0.5 }}>
                                            {(patientNextPlan.treatments || []).map(t => t.name).join(', ')}
                                        </Typography>
                                        <Typography variant="caption" display="block" sx={{ mt: 0.5, fontWeight: 700 }}>
                                            {patientNextPlan.duration_summary}
                                            {patientNextPlan.doctor_name ? ` • With ${patientNextPlan.doctor_name}` : ''}
                                        </Typography>
                                    </Alert>
                                )}
                                <TextField
                                    select
                                    fullWidth
                                    size="small"
                                    label="Procedure / service *"
                                    value={apptForm.service_name}
                                    onChange={e => {
                                        const name = e.target.value;
                                        const opt = bookableVisitServices(bookingOptions).find(s => s.name === name);
                                        setApptForm(f => ({
                                            ...f,
                                            service_name: name,
                                            estimated_duration_min: opt?.duration_minutes || f.estimated_duration_min,
                                        }));
                                    }}
                                    helperText={patientNextPlan?.has_plan
                                        ? 'Pre-filled from doctor\'s plan — shown on the dentist schedule'
                                        : 'Visit type or treatment from clinic plans'}
                                >
                                    <MenuItem value="">— Select procedure —</MenuItem>
                                    {[...new Set(bookableVisitServices(bookingOptions).map(s => s.group))].flatMap(group => {
                                        const opts = bookableVisitServices(bookingOptions).filter(s => s.group === group);
                                        if (!opts.length) return [];
                                        return [
                                            <MenuItem key={`hdr-${group}`} disabled sx={{ fontWeight: 800, opacity: 1, fontSize: '0.75rem' }}>
                                                {group}
                                            </MenuItem>,
                                            ...opts.map(s => (
                                                <MenuItem key={s.name} value={s.name}>
                                                    {s.name}{s.duration_minutes ? ` (~${s.duration_minutes} min)` : ''}
                                                </MenuItem>
                                            )),
                                        ];
                                    })}
                                </TextField>
                                {(patientNextPlan?.total_minutes || apptForm.estimated_duration_min) ? (
                                    <Alert severity="info" icon={<AccessTimeIcon fontSize="small" />} sx={{ py: 0.5 }}>
                                        Approx. visit duration: <strong>{patientNextPlan?.total_minutes || apptForm.estimated_duration_min} minutes</strong>
                                        {patientNextPlan?.consultation_minutes > 0 && (
                                            <> (consultation ~{patientNextPlan.consultation_minutes} min + treatment ~{patientNextPlan.treatment_minutes} min)</>
                                        )}
                                        — share with the patient when confirming the slot.
                                    </Alert>
                                ) : null}
                            </>
                        )}
                        <TextField
                            select
                            fullWidth
                            size="small"
                            label="Dentist (who they are meeting) *"
                            value={apptForm.doctor_id}
                            onChange={(e) => {
                                const id = e.target.value;
                                setBookDoctorWorkingDays(null);
                                setApptForm((f) => ({ ...f, doctor_id: id, date: '', start_time: '' }));
                            }}
                        >
                            <MenuItem value="">— Select dentist —</MenuItem>
                            {doctors.map(d => <MenuItem key={d.id} value={d.id}>{d.name} — {d.specialization} {!d.is_available ? '(Full today)' : ''}</MenuItem>)}
                        </TextField>
                        <Grid container spacing={2}>
                            <Grid size={6}>
                                <DentalDateField
                                    fullWidth
                                    size="small"
                                    label="Date *"
                                    value={apptForm.date}
                                    onChange={(val) => setApptForm((f) => ({ ...f, date: val }))}
                                    disablePast
                                    shouldDisableDate={(d) => {
                                        if (!d || !d.isValid() || !apptForm.doctor_id) return false;
                                        if (bookDoctorScheduleLoading) return false;
                                        if (!Array.isArray(bookDoctorWorkingDays)) return false;
                                        if (bookDoctorWorkingDays.length === 0) return true;
                                        const name = JS_DAY_TO_ENGLISH_WEEKDAY[d.day()];
                                        return !bookDoctorWorkingDays.includes(name);
                                    }}
                                    helperText={
                                        !apptForm.doctor_id
                                            ? 'Pick a dentist to enable only roster days.'
                                            : bookDoctorScheduleLoading
                                                ? 'Loading dentist schedule…'
                                                : Array.isArray(bookDoctorWorkingDays) && bookDoctorWorkingDays.length === 0
                                                    ? 'No weekly roster for this dentist — add schedule in Staff/Admin or choose another dentist.'
                                                    : Array.isArray(bookDoctorWorkingDays) && bookDoctorWorkingDays.length > 0
                                                        ? `Only ${bookDoctorWorkingDays.join(', ')} shown; other weekdays are unavailable.`
                                                        : ''
                                    }
                                />
                            </Grid>
                            <Grid size={6}>
                                <Stack spacing={1}>
                                    {bookDialogSlotsLoading ? (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 40 }}>
                                            <CircularProgress size={22} />
                                            <Typography variant="body2" color="text.secondary">Loading open slots…</Typography>
                                        </Box>
                                    ) : (!apptForm.doctor_id || !apptForm.date) ? (
                                        <TextField
                                            disabled
                                            fullWidth
                                            size="small"
                                            label="Appointment time *"
                                            value=""
                                            helperText="Choose dentist and date first."
                                        />
                                    ) : bookDialogSlotsError && bookDialogSlots.length === 0 ? (
                                        <Stack spacing={1}>
                                            <TextField disabled fullWidth size="small" label="Appointment time *" value="" />
                                            <Alert severity="warning" sx={{ py: 0.5 }}>{bookDialogSlotsError}</Alert>
                                        </Stack>
                                    ) : !hasOpenBookSlot && bookDialogSlots.length > 0 ? (
                                        <Stack spacing={1}>
                                            <TextField disabled fullWidth size="small" label="Appointment time *" value="" />
                                            <Alert severity="warning" sx={{ py: 0.5 }}>
                                                All slots are booked for this roster — choose another dentist or date.
                                            </Alert>
                                            {!!bookedSlotHints && (
                                                <Typography variant="caption" color="text.secondary">
                                                    Taken: {bookedSlotHints}
                                                </Typography>
                                            )}
                                        </Stack>
                                    ) : (
                                        <>
                                            <TextField
                                                select
                                                fullWidth
                                                required
                                                size="small"
                                                label="Appointment time *"
                                                value={apptForm.start_time}
                                                onChange={(e) => setApptForm((f) => ({ ...f, start_time: e.target.value }))}
                                                helperText="Only times from this dentist's schedule grid are listed (aligned with bookings)."
                                                slotProps={{ select: { displayEmpty: true } }}
                                            >
                                                <MenuItem value="">— Pick an open slot —</MenuItem>
                                                {bookSlotSelectItems}
                                            </TextField>
                                            {!!bookedSlotHints && (
                                                <Typography variant="caption" color="text.secondary">
                                                    Already taken: {bookedSlotHints}
                                                </Typography>
                                            )}
                                        </>
                                    )}
                                </Stack>
                            </Grid>
                        </Grid>
                        <TextField fullWidth size="small" label={isNonClinicalVisit(apptForm.visit_category) ? 'Discussion notes / reminders' : 'Booking notes'} multiline rows={2} value={apptForm.notes} onChange={e => setApptForm(f => ({ ...f, notes: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowBookAppt(false)}>Cancel</Button>
                    <Button variant="contained" onClick={handleBookAppt} disabled={apptLoading} startIcon={apptLoading ? <CircularProgress size={16} color="inherit" /> : <CalendarTodayOutlinedIcon />}>Book Appointment</Button>
                </DialogActions>
            </Dialog>

            {/* Add to Queue */}
            <Dialog open={showAddQueue} onClose={() => setShowAddQueue(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}><QueueOutlinedIcon color="primary" /> Add Patient to OPD Queue</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField label="Patient Name *" fullWidth size="small" value={queueForm.patient_name} onChange={e => setQueueForm(f => ({ ...f, patient_name: e.target.value }))} />
                        <TextField select fullWidth size="small" label="Registered patient *" value={queueForm.patient_id} onChange={e => { const p = patientsEligibleForQueue.find(x => x.id === e.target.value); setQueueForm(f => ({ ...f, patient_id: e.target.value, patient_name: p?.name || f.patient_name })); }}>
                            <MenuItem value="">— Select patient —</MenuItem>
                            {patientsEligibleForQueue.map(p => <MenuItem key={p.id} value={p.id}>{p.name}{p.patient_id ? ` · ${p.patient_id}` : ''}</MenuItem>)}
                        </TextField>
                        {patientsEligibleForQueue.length === 0 && patients.length > 0 && (
                            <Typography variant="caption" color="text.secondary">
                                All registered patients are already in today&apos;s OPD queue. Complete or cancel their visit first.
                            </Typography>
                        )}
                        <TextField label="Reason / Chief Complaint" fullWidth size="small" value={queueForm.reason} onChange={e => setQueueForm(f => ({ ...f, reason: e.target.value }))} />
                        <TextField select fullWidth size="small" label="Preferred Doctor (optional)" value={queueForm.doctor_id} onChange={e => setQueueForm(f => ({ ...f, doctor_id: e.target.value }))}>
                            <MenuItem value="">Any Available</MenuItem>
                            {doctors.filter(d => d.is_available).map(d => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
                        </TextField>
                        <TextField select fullWidth size="small" label="Priority" value={queueForm.priority} onChange={e => setQueueForm(f => ({ ...f, priority: e.target.value }))}>
                            <MenuItem value="normal">Normal</MenuItem>
                            <MenuItem value="urgent">Urgent</MenuItem>
                            <MenuItem value="emergency">Emergency</MenuItem>
                        </TextField>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowAddQueue(false)}>Cancel</Button>
                    <Button variant="contained" onClick={handleAddQueue} disabled={queueLoading} startIcon={queueLoading ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}>Issue Token</Button>
                </DialogActions>
            </Dialog>

            {/* Insurance Edit */}
            <Dialog open={showInsuranceEdit} onClose={() => setShowInsuranceEdit(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Insurance Details</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField label="Insurance Provider" fullWidth size="small" value={insuranceForm.provider} onChange={e => setInsuranceForm(f => ({ ...f, provider: e.target.value }))} />
                        <TextField label="Policy Number" fullWidth size="small" value={insuranceForm.policy_number} onChange={e => setInsuranceForm(f => ({ ...f, policy_number: e.target.value }))} />
                        <TextField label="Coverage %" type="number" fullWidth size="small" value={insuranceForm.coverage_percent} onChange={e => setInsuranceForm(f => ({ ...f, coverage_percent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) }))} inputProps={{ min: 0, max: 100 }} />
                        <Divider />
                        <TextField label="Discount (₹)" type="number" fullWidth size="small" value={discount} onChange={e => setDiscount(parseFloat(e.target.value) || 0)} />
                        <TextField label="Other Charges (₹)" type="number" fullWidth size="small" value={otherCharges} onChange={e => setOtherCharges(parseFloat(e.target.value) || 0)} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowInsuranceEdit(false)}>Cancel</Button>
                    <Button variant="contained" onClick={saveBill} disabled={billSaving}>Save & Recalculate</Button>
                </DialogActions>
            </Dialog>

            {/* Record Payment */}
            <Dialog open={showPaymentModal} onClose={() => setShowPaymentModal(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}><PaymentOutlinedIcon color="primary" /> Confirm payment</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {bill && <Alert severity="info" variant="outlined">Balance due: <strong>{fmt(bill.balance)}</strong></Alert>}
                        <TextField label="Amount (₹) *" type="number" fullWidth size="small" value={payForm.amount} onChange={e => setPayForm(f => ({ ...f, amount: e.target.value }))} inputProps={{ min: 0, step: 0.01 }} />
                        <Box>
                            <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>Mode of payment *</Typography>
                            <Stack spacing={0.5}>
                                {PAYMENT_MODES.map(({ id, label }) => (
                                    <FormControlLabel
                                        key={id}
                                        control={
                                            <Checkbox
                                                checked={payForm.method === id}
                                                onChange={() => selectPaymentMode(id)}
                                                sx={{ '&.Mui-checked': { color: 'primary.main' } }}
                                            />
                                        }
                                        label={<Typography variant="body2" fontWeight={payForm.method === id ? 700 : 500}>{label}</Typography>}
                                        sx={(theme) => ({
                                            m: 0,
                                            px: 1.5,
                                            py: 0.75,
                                            borderRadius: 2,
                                            border: '1px solid',
                                            borderColor: payForm.method === id ? theme.palette.primary.main : theme.palette.divider,
                                            bgcolor: payForm.method === id ? alpha(theme.palette.primary.main, 0.1) : theme.palette.background.paper,
                                            width: '100%',
                                        })}
                                    />
                                ))}
                            </Stack>
                        </Box>
                        {payForm.method !== 'cash' && (
                            <TextField
                                label={
                                    payForm.method === 'upi' ? 'UPI transaction ID *'
                                        : payForm.method === 'card' ? 'Card / approval reference *'
                                            : 'Cheque number *'
                                }
                                fullWidth
                                size="small"
                                value={payForm.reference}
                                onChange={e => setPayForm(f => ({ ...f, reference: e.target.value }))}
                            />
                        )}
                        <TextField label="Notes (optional)" fullWidth size="small" multiline rows={2} value={payForm.notes} onChange={e => setPayForm(f => ({ ...f, notes: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowPaymentModal(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={recordPayment}
                        disabled={payLoading || !payForm.method}
                        startIcon={payLoading ? <CircularProgress size={16} color="inherit" /> : <PaymentOutlinedIcon />}
                        sx={{ fontWeight: 700, textTransform: 'none' }}
                    >
                        Confirm payment
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Manual Charge Dialog */}
            <Dialog open={showManualChargeDialog} onClose={() => setShowManualChargeDialog(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Add Manual Charge</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField label="Description *" fullWidth size="small" value={manualChargeForm.description}
                            onChange={e => setManualChargeForm(f => ({ ...f, description: e.target.value }))} />
                        <TextField select fullWidth size="small" label="Charge Type" value={manualChargeForm.charge_type}
                            onChange={e => setManualChargeForm(f => ({ ...f, charge_type: e.target.value }))}>
                            {['procedure', 'consultation', 'medicine', 'lab', 'other'].map(t => (
                                <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t.charAt(0).toUpperCase() + t.slice(1)}</MenuItem>
                            ))}
                        </TextField>
                        <Stack direction="row" spacing={1.5}>
                            <TextField label="Qty" type="number" size="small" value={manualChargeForm.quantity}
                                onChange={e => setManualChargeForm(f => ({ ...f, quantity: e.target.value }))} sx={{ width: 90 }} />
                            <TextField label="Unit Price (₹) *" type="number" fullWidth size="small" value={manualChargeForm.unit_price}
                                onChange={e => setManualChargeForm(f => ({ ...f, unit_price: e.target.value }))} />
                        </Stack>
                        <TextField label="Notes" fullWidth size="small" multiline rows={2} value={manualChargeForm.notes}
                            onChange={e => setManualChargeForm(f => ({ ...f, notes: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowManualChargeDialog(false)}>Cancel</Button>
                    <Button variant="contained" onClick={addManualCharge} startIcon={<AddIcon />}>Add Charge</Button>
                </DialogActions>
            </Dialog>

            <FrontDeskInvoicePreview
                open={showInvoicePreview}
                onClose={() => setShowInvoicePreview(false)}
                bill={invoiceGenBill}
            />

            <AppNotification open={!!notification} message={notification?.message ?? ''} type={notification?.type} onClose={() => setNotification(null)} />
            </Box>
        </Box>
    </Box>
    );
};

export default FrontDeskDashboard;
