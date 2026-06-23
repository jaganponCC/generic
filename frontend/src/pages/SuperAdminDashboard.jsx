import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { API_BASE, ADMIN_AUTH_ROLE, getAuthHeaders, formatDate, connectSocket, getRoleAuth, setRoleAuth, setClinicalWorkspace, logout as authLogout } from '../utils/api';
import { CLINIC_NAME, DENTAL_SPECIALIZATIONS } from '../config/dentalDomain';
import { jsPDF } from 'jspdf';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import ProfileModal from '../components/ProfileModal';
import RoleChatPanel from '../components/RoleChatPanel';
import ProcurementPanel from '../components/procurement/ProcurementPanel';
import DashboardLayout from '../layout/DashboardLayout';
import AppNotification from '../components/ui/AppNotification';
import StatCard from '../components/ui/StatCard';
import PageHeader from '../components/ui/PageHeader';
import StatusChip from '../components/ui/StatusChip';
import BoltIcon from '@mui/icons-material/Bolt';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import Switch from '@mui/material/Switch';

import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import BedOutlinedIcon from '@mui/icons-material/BedOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import DatasetOutlinedIcon from '@mui/icons-material/DatasetOutlined';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import InputAdornment from '@mui/material/InputAdornment';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Stack from '@mui/material/Stack';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import FilterListIcon from '@mui/icons-material/FilterList';
import OutlinedInput from '@mui/material/OutlinedInput';
import Avatar from '@mui/material/Avatar';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import ToggleButton from '@mui/material/ToggleButton';
import ReplayOutlinedIcon from '@mui/icons-material/ReplayOutlined';

import ProcedureMixDonut from '../components/admin/ProcedureMixDonut';
import AdminPatientsPanel from '../components/admin/AdminPatientsPanel';
import AdminAuditLogsPanel from '../components/admin/AdminAuditLogsPanel';
import AdminReportsPanel from '../components/admin/AdminReportsPanel';

const PROCEDURE_MIX_COLORS = ['#1d4ed8', '#f59e0b', '#0f172a', '#10b981', '#8b5cf6'];

/** Map GET /admin/tasks rows to the same task card shape used in dashboard overview. */
const normalizeAdminTaskApiRow = (row) => ({
    id: String(row.task_id || row.id || ''),
    title: row.title || 'Task',
    description: typeof row.description === 'string' ? row.description.slice(0, 80) : '',
    patient_id: row.patient_display_id || '',
    patient_name: row.patient_name || '',
    doctor_name: row.doctor_name || 'Clinic',
    priority: row.priority || 'normal',
    status: row.status || 'pending',
});

const ADMIN_VIEWS = new Set([
    'dashboard', 'doctors', 'patients', 'logs', 'procurement', 'vendors',
    'billing', 'business-ai', 'reports',
]);

const CHAIR_SHIFT_OPTIONS = ['full', 'morning', 'afternoon'];

/** Rows for chairs 1..n; each dentist at most once (lowest-numbered chair keeps a duplicate dentist). */
function normalizeDefaultRosterForChairCount(roster, chairCount) {
    const n = Math.max(1, Math.min(12, Number(chairCount) || 1));
    const seenDoc = new Set();
    const out = [];
    for (let c = 1; c <= n; c += 1) {
        const found = (roster || []).find((r) => Number(r?.chair) === c);
        let doctorId = found?.doctor_id != null ? String(found.doctor_id) : '';
        if (doctorId && seenDoc.has(doctorId)) doctorId = '';
        if (doctorId) seenDoc.add(doctorId);
        let shift = (found?.shift != null ? String(found.shift) : 'full').toLowerCase();
        if (!CHAIR_SHIFT_OPTIONS.includes(shift)) shift = 'full';
        out.push({ chair: c, doctor_id: doctorId, shift });
    }
    return out;
}

const SuperAdminDashboard = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialView = searchParams.get('view');
    const [user, setUser] = useState(null);
    const [view, setView] = useState(
        initialView && ADMIN_VIEWS.has(initialView) ? initialView : 'dashboard',
    );
    const [stats, setStats] = useState({ total_patients: 0, total_doctors: 0, total_handoffs: 0, pending_vendors: 0, total_vendors: 0 });
    const [dashboardOverview, setDashboardOverview] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [handoffs, setHandoffs] = useState([]);
    const [nurses, setNurses] = useState([]);
    const [nurseAssignments, setNurseAssignments] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [logs, setLogs] = useState([]);

    const [loading, setLoading] = useState(false);
    const [notification, setNotification] = useState(null);
    const [showCreateDoctor, setShowCreateDoctor] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [procurementRefreshKey, setProcurementRefreshKey] = useState(0);

    const [doctorForm, setDoctorForm] = useState({
        email: '', password: '', full_name: '', specialization: '', license_number: '', department: '', phone: ''
    });

    // Billing settings state
    const [billingSettings, setBillingSettings] = useState(null);
    const [chairConfig, setChairConfig] = useState(null);
    /** Free-typing string for chair count — avoids `Number('') || 4` snapping the field while editing */
    const [chairCountInput, setChairCountInput] = useState('');
    const [chairDoctors, setChairDoctors] = useState([]);
    const [chairSaving, setChairSaving] = useState(false);
    const [billingSaving, setBillingSaving]     = useState(false);
    const [seedingData, setSeedingData]         = useState(false);
    const [newLabRate,  setNewLabRate]          = useState({ name: '', cost: '' });
    const [newOpCost,   setNewOpCost]           = useState({ name: '', cost: '', duration_minutes: 30 });

    const [analyticsPeriod, setAnalyticsPeriod] = useState('weekly');
    const [showAddTask, setShowAddTask] = useState(false);
    const [showStaffAppraisal, setShowStaffAppraisal] = useState(false);
    const [taskForm, setTaskForm] = useState({ title: '', description: '', patient_id: '', priority: 'normal' });
    const [taskManagerTab, setTaskManagerTab] = useState('active');
    const [completedTasksList, setCompletedTasksList] = useState([]);
    const [completedTasksLoading, setCompletedTasksLoading] = useState(false);
    const [taskSaving, setTaskSaving] = useState(false);
    const [receiptDownloadingId, setReceiptDownloadingId] = useState(null);
    const [tallyExporting, setTallyExporting] = useState(false);
    const [showVendorForm, setShowVendorForm] = useState(false);
    const [showVendorDetail, setShowVendorDetail] = useState(null);
    const [editingVendorId, setEditingVendorId] = useState(null);
    const [vendorSaving, setVendorSaving] = useState(false);
    const [vendorForm, setVendorForm] = useState({
        email: '', password: 'vendor123', company_name: '', contact_person: '', phone: '',
        category: 'general', gst_number: '', auto_approve: true,
    });

    const showNotify = useCallback((msg, type = 'info') => {
        setNotification({ message: msg, type });
        setTimeout(() => setNotification(null), 3000);
    }, []);

    useEffect(() => {
        setClinicalWorkspace('admin');
        const { user: u, token } = getRoleAuth(ADMIN_AUTH_ROLE);
        if (u) setUser(u);
        if (token) {
            fetch(`${API_BASE}/user/profile`, { headers: getAuthHeaders(ADMIN_AUTH_ROLE) })
                .then(res => res.json())
                .then(data => {
                    if (data.success && data.user) {
                        setUser(data.user);
                        setRoleAuth(ADMIN_AUTH_ROLE, token, data.user, { preserveWorkspace: true });
                    }
                })
                .catch(() => {});
        }
        connectSocket(ADMIN_AUTH_ROLE);
        loadData();
    }, []);

    // Deep link or first paint with ?view=billing (sidebar onViewChange loads when user clicks)
    useEffect(() => {
        if (view !== 'billing') return;
        if (!billingSettings) loadBillingSettings();
        if (!chairConfig) loadChairConfig();
    }, [view]);

    useRealtimeEvents({
        'quotation_submitted': (data) => { showNotify(data.message, 'info'); loadData(); setProcurementRefreshKey(k => k + 1); },
        'order_status_update': (data) => { showNotify(data.message, 'info'); loadData(); setProcurementRefreshKey(k => k + 1); },
        'procurement_updated': (data) => { showNotify(data.message, 'info'); setProcurementRefreshKey(k => k + 1); },
        'low_stock_alert': (data) => { showNotify(data.message, 'error'); loadData(); setProcurementRefreshKey(k => k + 1); },
        'restock_request': (data) => { showNotify(data.message, 'info'); loadData(); setProcurementRefreshKey(k => k + 1); },
        'inventory_updated': (data) => { showNotify(`Inventory ${data.action || 'updated'}: ${data.name || 'item'}`, 'info'); setProcurementRefreshKey(k => k + 1); },
        'opd_queue_updated': () => loadOverview(analyticsPeriod),
        'visit_bill_locked': () => loadOverview(analyticsPeriod),
    }, null, null, ADMIN_AUTH_ROLE);

    const loadOverview = useCallback(async (period = analyticsPeriod) => {
        try {
            const res = await fetch(`${API_BASE}/admin/dashboard-overview?period=${period}`, {
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            if (!res.ok) throw new Error(`Status: ${res.status}`);
            const data = await res.json();
            if (data.success) setDashboardOverview(data.overview);
        } catch {
            showNotify('Failed to refresh dashboard overview', 'error');
        }
    }, [analyticsPeriod, showNotify]);

    const loadCompletedTasksForManager = useCallback(async () => {
        setCompletedTasksLoading(true);
        try {
            const res = await fetch(`${API_BASE}/admin/tasks?status=completed`, {
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                showNotify(data.error || 'Could not load completed tasks', 'error');
                setCompletedTasksList([]);
                return;
            }
            setCompletedTasksList((data.tasks || []).map(normalizeAdminTaskApiRow));
        } catch {
            showNotify('Could not load completed tasks', 'error');
            setCompletedTasksList([]);
        } finally {
            setCompletedTasksLoading(false);
        }
    }, [showNotify]);

    useEffect(() => {
        if (view !== 'dashboard' || taskManagerTab !== 'completed') return;
        loadCompletedTasksForManager();
    }, [view, taskManagerTab, loadCompletedTasksForManager]);

    const handleAnalyticsPeriod = (period) => {
        setAnalyticsPeriod(period);
        loadOverview(period);
    };

    const completeTask = async (taskId) => {
        try {
            const res = await fetch(`${API_BASE}/admin/tasks/${taskId}`, {
                method: 'PATCH',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'completed' }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Task marked done', 'success');
                await loadOverview(analyticsPeriod);
                await loadCompletedTasksForManager();
                setTaskManagerTab('completed');
            } else {
                showNotify(data.error || 'Could not complete task', 'error');
            }
        } catch {
            showNotify('Could not complete task', 'error');
        }
    };

    const reopenAdminTask = async (taskId) => {
        try {
            const res = await fetch(`${API_BASE}/admin/tasks/${taskId}`, {
                method: 'PATCH',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'pending' }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Task moved back to Active', 'success');
                await loadOverview(analyticsPeriod);
                await loadCompletedTasksForManager();
                setTaskManagerTab('active');
            } else {
                showNotify(data.error || 'Could not reopen task', 'error');
            }
        } catch {
            showNotify('Could not reopen task', 'error');
        }
    };

    const downloadProcedureReceiptPdf = useCallback(async (row) => {
        if (!row?.invoice_id) {
            showNotify('No invoice on file for this visit yet.', 'warning');
            return;
        }
        setReceiptDownloadingId(row.invoice_id);
        try {
            const res = await fetch(`${API_BASE}/admin/invoices/${row.invoice_id}/receipt-data`, {
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                showNotify(data.error || 'Could not load receipt data', 'error');
                return;
            }
            const {
                clinic_name: clinicName,
                invoice,
                patient,
                line_items: lineItems,
                payments,
                paid_total: paidTotal,
                balance_due: balanceDue,
            } = data;
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            const margin = 14;
            let y = 18;

            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.text('Payment receipt', pageWidth / 2, y, { align: 'center' });
            y += 7;
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.text(clinicName || CLINIC_NAME, pageWidth / 2, y, { align: 'center' });
            y += 10;

            doc.setFontSize(10);
            doc.text(`Invoice: ${invoice.invoice_number}`, margin, y);
            doc.text(`Date: ${formatDate(invoice.created_at)}`, pageWidth - margin, y, { align: 'right' });
            y += 6;
            doc.text(`Status: ${(invoice.status || '').toUpperCase()}`, margin, y);
            y += 8;

            doc.setFont('helvetica', 'bold');
            doc.text('Patient', margin, y);
            y += 6;
            doc.setFont('helvetica', 'normal');
            doc.text(patient?.full_name || '—', margin, y);
            y += 5;
            if (patient?.patient_display_id) {
                doc.text(`MRN: ${patient.patient_display_id}`, margin, y);
                y += 5;
            }
            y += 4;

            doc.setFont('helvetica', 'bold');
            doc.text('Line items', margin, y);
            y += 6;
            doc.setFont('helvetica', 'normal');
            const colDesc = margin;
            const colQty = pageWidth - 72;
            const colAmt = pageWidth - margin;
            if (!lineItems?.length) {
                const desc = ((invoice.description || row.procedure || 'Dental services') || 'Services').toString().trim() || 'Services';
                doc.text(desc.length > 90 ? `${desc.slice(0, 87)}…` : desc, colDesc, y);
                doc.text('1', colQty, y);
                doc.text(
                    `Rs.${Number(invoice.total || 0).toLocaleString('en-IN')}`,
                    colAmt,
                    y,
                    { align: 'right' },
                );
                y += 7;
            } else {
                lineItems.forEach((item) => {
                    const raw = (item.description || item.charge_type || '—').toString();
                    const lines = doc.splitTextToSize(raw.substring(0, 240), 78);
                    doc.text(lines, colDesc, y);
                    doc.text(String(item.quantity ?? 1), colQty, y);
                    doc.text(
                        `Rs.${Number(item.amount || 0).toLocaleString('en-IN')}`,
                        colAmt,
                        y,
                        { align: 'right' },
                    );
                    y += Math.max(7, lines.length * 5 + 1);
                });
            }
            y += 4;
            doc.line(margin, y, pageWidth - margin, y);
            y += 8;
            doc.setFont('helvetica', 'bold');
            doc.text(`Total: Rs.${Number(invoice.total || 0).toLocaleString('en-IN')}`, colAmt, y, { align: 'right' });
            y += 7;
            doc.setFont('helvetica', 'normal');
            doc.text(`Paid: Rs.${Number(paidTotal || 0).toLocaleString('en-IN')}`, colAmt, y, { align: 'right' });
            y += 6;
            doc.setFont('helvetica', 'bold');
            doc.text(`Balance due: Rs.${Number(balanceDue || 0).toLocaleString('en-IN')}`, colAmt, y, { align: 'right' });
            y += 10;

            if (payments?.length) {
                doc.setFont('helvetica', 'bold');
                doc.text('Payments', margin, y);
                y += 6;
                doc.setFont('helvetica', 'normal');
                payments.forEach((p) => {
                    const bits = [
                        formatDate(p.created_at),
                        p.method || 'Payment',
                        `Rs.${Number(p.amount || 0).toLocaleString('en-IN')}`,
                    ];
                    if (p.reference) bits.push(`Ref ${p.reference}`);
                    const line = bits.join(' · ');
                    doc.text(line.length > 100 ? `${line.slice(0, 97)}…` : line, margin, y);
                    y += 5;
                });
            }

            const safeName = (invoice.invoice_number || 'receipt').replace(/[^\w-]+/g, '_');
            doc.save(`Receipt_${safeName}.pdf`);
            showNotify('Receipt downloaded', 'success');
        } catch {
            showNotify('Could not download receipt', 'error');
        } finally {
            setReceiptDownloadingId(null);
        }
    }, [showNotify]);

    const downloadTallyReport = useCallback(async () => {
        setTallyExporting(true);
        try {
            const res = await fetch(`${API_BASE}/admin/export/tally`, {
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const ct = (res.headers.get('Content-Type') || '').toLowerCase();
            if (!res.ok) {
                const err = ct.includes('application/json')
                    ? await res.json().catch(() => ({}))
                    : { error: await res.text().catch(() => '') };
                showNotify(err.error || 'Could not generate Tally export', 'error');
                return;
            }
            const blob = await res.blob();
            const cd = res.headers.get('Content-Disposition') || '';
            const m = /filename="([^"]+)"/i.exec(cd) || /filename=([^;\s]+)/i.exec(cd);
            let filename = `khincha-dental-tally-${new Date().toISOString().slice(0, 10)}.csv`;
            if (m?.[1]) filename = m[1].trim();
            const url = URL.createObjectURL(blob);
            try {
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.rel = 'noopener';
                document.body.appendChild(a);
                a.click();
                a.remove();
            } finally {
                URL.revokeObjectURL(url);
            }
            showNotify('Tally export downloaded (CSV)', 'success');
        } catch {
            showNotify('Could not download Tally export', 'error');
        } finally {
            setTallyExporting(false);
        }
    }, [showNotify]);

    const handleCreateTask = async (e) => {
        e.preventDefault();
        const title = taskForm.title.trim();
        if (!title) {
            showNotify('Enter a task title', 'error');
            return;
        }
        setTaskSaving(true);
        try {
            const res = await fetch(`${API_BASE}/admin/tasks`, {
                method: 'POST',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title,
                    description: taskForm.description.trim(),
                    patient_id: taskForm.patient_id || undefined,
                    priority: taskForm.priority,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Task added', 'success');
                setShowAddTask(false);
                setTaskForm({ title: '', description: '', patient_id: '', priority: 'normal' });
                loadOverview(analyticsPeriod);
                setTaskManagerTab('active');
            } else {
                showNotify(data.error || 'Could not create task', 'error');
            }
        } catch {
            showNotify('Could not create task', 'error');
        }
        setTaskSaving(false);
    };

    const loadData = async () => {
        setLoading(true);
        const headers = getAuthHeaders(ADMIN_AUTH_ROLE);
        try {
            const fetchData = async (url, setter, field = null) => {
                try {
                    const res = await fetch(`${API_BASE}${url}`, { headers });
                    if (!res.ok) throw new Error(`Status: ${res.status}`);
                    const data = await res.json();
                    if (data.success || res.ok) { setter(field ? data[field] : data); return true; }
                } catch (err) { }
                return false;
            };
            await Promise.allSettled([
                loadOverview(analyticsPeriod),
                fetchData('/admin/stats',            (data) => setStats(data.stats)),
                fetchData('/admin/doctors',           (data) => setDoctors(data.doctors)),
                fetchData('/admin/nurses',            (data) => setNurses(data.nurses)),
                fetchData('/admin/patients',          (data) => setPatients(Array.isArray(data.patients) ? data.patients : [])),
                fetchData('/admin/appointment-logs',  (data) => setLogs(Array.isArray(data.logs) ? data.logs : [])),
                fetchData('/admin/vendors',           (data) => setVendors(data.vendors || [])),
                fetchData('/admin/nurse-assignments', (data) => setNurseAssignments(data.assignments || [])),
            ]);
        } catch (error) { showNotify('Some data failed to load', 'error'); }
        setLoading(false);
    };

    const loadBillingSettings = async () => {
        try {
            const [settingsRes, treatmentsRes] = await Promise.all([
                fetch(`${API_BASE}/admin/billing-settings`, { headers: getAuthHeaders(ADMIN_AUTH_ROLE) }),
                fetch(`${API_BASE}/admin/treatments`, { headers: getAuthHeaders(ADMIN_AUTH_ROLE) }),
            ]);
            const settingsData = await settingsRes.json();
            const treatmentsData = await treatmentsRes.json();
            if (settingsData.success) {
                const merged = { ...settingsData.settings };
                if (treatmentsData.success && treatmentsData.treatments?.length) {
                    merged.operation_costs = treatmentsData.treatments;
                }
                if (!merged.operation_costs?.length) {
                    merged.operation_costs = treatmentsData.treatments || [];
                }
                setBillingSettings(merged);
            }
        } catch { showNotify('Failed to load billing settings', 'error'); }
    };

    const saveBillingSettings = async () => {
        if (!billingSettings) return;
        setBillingSaving(true);
        try {
            const res  = await fetch(`${API_BASE}/admin/billing-settings`, {
                method: 'PUT',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    default_doctor_fee: billingSettings.default_doctor_fee,
                    medicine_default:   billingSettings.medicine_default,
                    doctor_fees:        billingSettings.doctor_fees,
                    lab_rates:          billingSettings.lab_rates,
                    operation_costs:    billingSettings.operation_costs,
                }),
            });
            const data = await res.json();
            if (data.success) {
                if (billingSettings.operation_costs?.length) {
                    await fetch(`${API_BASE}/admin/treatments`, {
                        method: 'PUT',
                        headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                        body: JSON.stringify({ treatments: billingSettings.operation_costs }),
                    });
                }
                showNotify('Treatment catalog & billing saved!', 'success');
            } else showNotify(data.error || 'Save failed', 'error');
        } catch { showNotify('Error saving settings', 'error'); }
        setBillingSaving(false);
    };

    const handleNormalizeDemoData = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/admin/normalize-demo-data`, {
                method: 'POST',
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Demo data updated to dental labels', 'success');
                loadData();
            } else showNotify(data.error || 'Normalize failed', 'error');
        } catch { showNotify('Error normalizing data', 'error'); }
        setLoading(false);
    };

    const handleSeedDemoData = async () => {
        if (!window.confirm('This will create demo doctors, nurses, patients, appointments, prescriptions, lab requests, vitals, and bills across all wards. Existing records will be skipped. Continue?')) return;
        setSeedingData(true);
        try {
            const res  = await fetch(`${API_BASE}/admin/seed-demo-data`, {
                method: 'POST',
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const data = await res.json();
            if (data.success) {
                const s = data.results?.summary || {};
                showNotify(`Demo data seeded! Created: ${s.created || 0}, Skipped: ${s.skipped || 0}`, 'success');
                loadData();
                if (view === 'billing') loadBillingSettings();
            } else showNotify(data.error || 'Seed failed', 'error');
        } catch { showNotify('Error seeding data', 'error'); }
        setSeedingData(false);
    };

    // Billing helpers
    const setBillingDocFee = (userId, val) => setBillingSettings(prev => ({
        ...prev, doctor_fees: { ...prev.doctor_fees, [userId]: Number(val) || 0 },
        doctors_enriched: prev.doctors_enriched.map(d => d.user_id === userId ? { ...d, fee: Number(val) || 0, is_override: true } : d),
    }));
    const addLabRate = () => {
        if (!newLabRate.name || !newLabRate.cost) return;
        setBillingSettings(prev => ({ ...prev, lab_rates: [...(prev.lab_rates || []), { name: newLabRate.name, cost: Number(newLabRate.cost) }] }));
        setNewLabRate({ name: '', cost: '' });
    };
    const removeLabRate = (idx) => setBillingSettings(prev => ({ ...prev, lab_rates: prev.lab_rates.filter((_, i) => i !== idx) }));
    const addOpCost = () => {
        if (!newOpCost.name || !newOpCost.cost) return;
        const slug = newOpCost.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'treatment';
        setBillingSettings(prev => ({
            ...prev,
            operation_costs: [...(prev.operation_costs || []), {
                id: slug,
                name: newOpCost.name,
                cost: Number(newOpCost.cost),
                category: newOpCost.category || 'general',
                duration_minutes: Number(newOpCost.duration_minutes) || 30,
                active: true,
            }],
        }));
        setNewOpCost({ name: '', cost: '', category: 'general', duration_minutes: 30 });
    };
    const removeOpCost = (idx) => setBillingSettings(prev => ({ ...prev, operation_costs: prev.operation_costs.filter((_, i) => i !== idx) }));

    const handleCreateDoctor = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/auth/doctor/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(doctorForm)
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Doctor created successfully!', 'success');
                setShowCreateDoctor(false);
                setDoctorForm({ email: '', password: '', full_name: '', specialization: '', license_number: '', department: '', phone: '' });
                loadData();
            } else {
                showNotify(data.error || 'Failed to create doctor', 'error');
            }
        } catch (error) {
            showNotify('Error creating doctor', 'error');
        }
        setLoading(false);
    };

    const handleApproveVendor = async (id) => {
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/admin/vendors/${id}/approve`, { method: 'PUT', headers: getAuthHeaders(ADMIN_AUTH_ROLE) });
            const data = await res.json();
            if (data.success) { showNotify('Vendor approved successfully', 'success'); loadData(); }
            else showNotify(data.error || 'Approval failed', 'error');
        } catch (error) { showNotify('Error approving vendor', 'error'); }
        setLoading(false);
    };

    const handleRejectVendor = async (id) => {
        const reason = window.prompt('Enter rejection reason (optional):');
        if (reason === null) return;
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/admin/vendors/${id}/reject`, {
                method: 'PUT',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify({ reason })
            });
            const data = await res.json();
            if (data.success) { showNotify('Vendor rejected', 'success'); loadData(); }
            else showNotify(data.error || 'Rejection failed', 'error');
        } catch (error) { showNotify('Error rejecting vendor', 'error'); }
        setLoading(false);
    };

    const openVendorForm = (vendor = null) => {
        if (vendor) {
            setEditingVendorId(vendor.user_id);
            setVendorForm({
                email: vendor.email || '',
                password: '',
                company_name: vendor.company_name || '',
                contact_person: vendor.contact_person || vendor.full_name || '',
                phone: vendor.phone || '',
                category: vendor.category || vendor.business_type || 'general',
                gst_number: vendor.gst_number || '',
                auto_approve: !!vendor.is_approved,
            });
        } else {
            setEditingVendorId(null);
            setVendorForm({
                email: '', password: 'vendor123', company_name: '', contact_person: '', phone: '',
                category: 'general', gst_number: '', auto_approve: true,
            });
        }
        setShowVendorForm(true);
    };

    const handleSaveVendor = async (e) => {
        e.preventDefault();
        if (!vendorForm.company_name.trim() || !vendorForm.email.trim()) {
            showNotify('Company name and email are required', 'error');
            return;
        }
        setVendorSaving(true);
        try {
            const url = editingVendorId
                ? `${API_BASE}/admin/vendors/${editingVendorId}`
                : `${API_BASE}/admin/vendors`;
            const payload = { ...vendorForm, business_type: vendorForm.category };
            if (editingVendorId && !payload.password) delete payload.password;
            const res = await fetch(url, {
                method: editingVendorId ? 'PUT' : 'POST',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showNotify(editingVendorId ? 'Vendor updated' : 'Vendor added', 'success');
                setShowVendorForm(false);
                setEditingVendorId(null);
                loadData();
            } else {
                showNotify(data.error || 'Could not save vendor', 'error');
            }
        } catch {
            showNotify('Could not save vendor', 'error');
        }
        setVendorSaving(false);
    };

    const openVendorDetail = async (userId) => {
        try {
            const res = await fetch(`${API_BASE}/admin/vendors/${userId}`, { headers: getAuthHeaders(ADMIN_AUTH_ROLE) });
            const data = await res.json();
            if (data.success) setShowVendorDetail(data.vendor);
            else showNotify(data.error || 'Could not load vendor', 'error');
        } catch {
            showNotify('Could not load vendor', 'error');
        }
    };

    const handleDeactivate = async (type, id) => {
        if (!window.confirm(`Deactivate this ${type}? The record will be preserved.`)) return;
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/admin/${type}s/${id}`, { method: 'DELETE', headers: getAuthHeaders(ADMIN_AUTH_ROLE) });
            const data = await res.json();
            if (data.success) { showNotify(`${type.charAt(0).toUpperCase() + type.slice(1)} deactivated`, 'success'); loadData(); }
            else showNotify(data.error || 'Deactivate failed', 'error');
        } catch (error) { showNotify('Error deactivating', 'error'); }
        setLoading(false);
    };

    const handleLogout = () => { authLogout(ADMIN_AUTH_ROLE); };

    /** Merge UI chair count input + roster trim/pad — works even if the user edits the field without pressing Enter */
    const resolveChairPayloadFromForm = () => {
        if (!chairConfig) return null;
        const raw = String(chairCountInput).replace(/\D/g, '');
        let n = raw === '' ? Number(chairConfig.chair_count) : parseInt(raw, 10);
        if (!Number.isFinite(n) || n < 1) n = Number(chairConfig.chair_count) || 4;
        n = Math.max(1, Math.min(12, n));
        const default_roster = normalizeDefaultRosterForChairCount(chairConfig.default_roster, n);
        return { ...chairConfig, chair_count: n, default_roster };
    };

    const assignDentistToChair = useCallback((chairNum, doctorIdRaw) => {
        const nextId = doctorIdRaw === '' ? '' : String(doctorIdRaw);
        setChairConfig((prev) => {
            if (!prev) return prev;
            let roster = [...(prev.default_roster || [])];
            roster = roster.map((r) => {
                const c = Number(r.chair);
                if (nextId && c !== chairNum && String(r.doctor_id || '') === nextId)
                    return { ...r, doctor_id: '' };
                return r;
            });
            const idx = roster.findIndex((r) => Number(r.chair) === chairNum);
            const prevRow = idx >= 0 ? roster[idx] : { chair: chairNum, doctor_id: '', shift: 'full' };
            const entry = { chair: chairNum, doctor_id: nextId, shift: prevRow.shift || 'full' };
            if (idx >= 0) roster[idx] = entry;
            else roster.push(entry);
            return { ...prev, default_roster: roster };
        });
    }, []);

    // Load billing settings when switching to that view
    const loadChairConfig = async () => {
        try {
            const res = await fetch(`${API_BASE}/admin/opd-chair-config`, { headers: getAuthHeaders(ADMIN_AUTH_ROLE) });
            const data = await res.json();
            if (data.success) {
                const cc = Number(data.config.chair_count) || 4;
                const default_roster = normalizeDefaultRosterForChairCount(data.config.default_roster, cc);
                setChairConfig({ ...data.config, chair_count: cc, default_roster });
                setChairCountInput(String(cc));
                setChairDoctors(data.doctors || []);
            }
        } catch { showNotify('Failed to load chair roster', 'error'); }
    };

    const saveChairConfig = async () => {
        const payload = resolveChairPayloadFromForm();
        if (!payload) return;
        setChairConfig(payload);
        setChairCountInput(String(payload.chair_count));
        setChairSaving(true);
        try {
            const res = await fetch(`${API_BASE}/admin/opd-chair-config`, {
                method: 'PUT',
                headers: { ...getAuthHeaders(ADMIN_AUTH_ROLE), 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                const cc = Number(data.config.chair_count) || 4;
                const default_roster = normalizeDefaultRosterForChairCount(data.config.default_roster, cc);
                setChairConfig({ ...data.config, chair_count: cc, default_roster });
                setChairCountInput(String(cc));
                showNotify('Consultation chairs saved', 'success');
            } else showNotify(data.error || 'Save failed', 'error');
        } catch { showNotify('Error saving chairs', 'error'); }
        setChairSaving(false);
    };

    const handleViewChange = (v) => {
        if (!ADMIN_VIEWS.has(v)) return;
        setView(v);
        setSearchParams(v === 'dashboard' ? {} : { view: v }, { replace: true });
        if (v === 'billing') {
            if (!billingSettings) loadBillingSettings();
            if (!chairConfig) loadChairConfig();
            else {
                const cc = Number(chairConfig.chair_count) || 4;
                setChairCountInput(String(cc));
                setChairConfig({
                    ...chairConfig,
                    chair_count: cc,
                    default_roster: normalizeDefaultRosterForChairCount(chairConfig.default_roster, cc),
                });
            }
        }
    };

    const sidebarGroups = [
        {
            label: 'Staff',
            items: [
                { id: 'doctors',          icon: <LocalHospitalOutlinedIcon fontSize="small" />,  label: 'Doctors' },
            ]
        },
        {
            label: 'Clinical',
            items: [
                { id: 'patients', icon: <PeopleOutlineOutlinedIcon fontSize="small" />, label: 'Patients' },
                { id: 'logs',     icon: <HistoryOutlinedIcon fontSize="small" />,       label: 'Audit Logs' },
            ]
        },
        {
            label: 'Operations',
            items: [
                { id: 'procurement', icon: <Inventory2OutlinedIcon fontSize="small" />, label: 'Procurement' },
                { id: 'vendors',     icon: <StorefrontOutlinedIcon fontSize="small" />, label: 'Vendors', badge: stats.pending_vendors },
                { id: 'billing',     icon: <ReceiptLongOutlinedIcon fontSize="small" />,label: 'Treatment & Billing' },
                { id: 'business-ai', icon: <SmartToyOutlinedIcon fontSize="small" />, label: 'Business Advisor' },
            ]
        },
        {
            label: 'System',
            items: [
                { id: 'dashboard', icon: <DashboardOutlinedIcon fontSize="small" />, label: 'Overview' },
                { id: 'reports',   icon: <BarChartOutlinedIcon fontSize="small" />,  label: 'Reports' },
            ]
        }
    ];

    return (
        <DashboardLayout
            title={CLINIC_NAME}
            showWorkspaceSwitch
            sidebarGroups={sidebarGroups}
            activeView={view}
            onViewChange={handleViewChange}
            user={user}
            adminTodaySummary={dashboardOverview?.today_summary}
            adminRevenueMtd={dashboardOverview?.stats?.revenue_mtd}
            onLogout={handleLogout}
            onProfileClick={() => setShowProfile(true)}
            disablePadding={view === 'dashboard'}
        >
            {/* Dashboard Overview */}
            {view === 'dashboard' && (
                <Box sx={{ flexGrow: 1 }}>
                    <Grid container spacing={0}>
                        {/* Left Column */}
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Box sx={{ bgcolor: '#ffffff', p: { xs: 2, md: 3 }, borderRight: { md: '1px solid #e2e8f0' }, minHeight: 'calc(100vh - 64px)' }}>
                                {/* Doctor's Feed */}
                                <Box sx={{ mb: 4 }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Typography variant="subtitle1" fontWeight={500} color="#334155" sx={{ letterSpacing: 2, fontSize: '15px', fontFamily: 'monospace' }}>Doctor's Feed</Typography>
                                        <Chip
                                            label={`${(dashboardOverview?.doctors_feed || []).filter(d => d.on_duty).length} on duty / ${(dashboardOverview?.doctors_feed || []).length} dentists`}
                                            size="small"
                                            sx={{ bgcolor: '#e0e7ff', fontWeight: 700, fontSize: '11px', height: '24px', color: '#1d4ed8', borderRadius: '12px' }}
                                        />
                                    </Box>
                                    <Stack spacing={2}>
                                        {(dashboardOverview?.doctors_feed || []).length === 0 && (
                                            <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                                                Loading live dentist status…
                                            </Typography>
                                        )}
                                        {(dashboardOverview?.doctors_feed || []).map((doc) => (
                                        <Box key={doc.id || doc.name} sx={{ display: 'flex', alignItems: 'center', p: 1.5, borderRadius: '8px', bgcolor: '#fff', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)', opacity: doc.on_duty ? 1 : 0.85 }}>
                                            <Box sx={{ position: 'relative', display: 'inline-block' }}>
                                                <Avatar sx={{ width: 44, height: 44, bgcolor: doc.color || '#1d4ed8' }}>{(doc.name || '?')[0]}</Avatar>
                                                <Box sx={{ position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: '50%', bgcolor: doc.color || '#1d4ed8', border: '2px solid #fff' }} />
                                            </Box>
                                            <Box sx={{ ml: 2, flexGrow: 1, minWidth: 0 }}>
                                                <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#0f172a', fontFamily: 'monospace', fontSize: '15px', letterSpacing: 0.5 }}>{doc.name}</Typography>
                                                <Typography variant="body2" sx={{ fontSize: '12px', color: doc.color || '#64748b', mt: 0.5 }}>{doc.activity}</Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                                                    {[doc.specialization, doc.chair_number ? `Chair ${doc.chair_number}` : null].filter(Boolean).join(' · ')}
                                                </Typography>
                                            </Box>
                                        </Box>
                                        ))}
                                    </Stack>
                                </Box>

                                <Divider sx={{ my: 4 }} />

                                {/* Task Manager */}
                                <Box sx={{ mb: 4 }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Typography variant="subtitle1" fontWeight={700} color="#0f172a" sx={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: '14px', fontFamily: 'monospace' }}>Task Manager</Typography>
                                        <IconButton size="small" onClick={() => { setShowAddTask(true); setTaskManagerTab('active'); }} aria-label="Add task"><AddIcon sx={{ fontSize: 20, color: '#1d4ed8' }} /></IconButton>
                                    </Box>
                                    <ToggleButtonGroup
                                        exclusive
                                        fullWidth
                                        value={taskManagerTab}
                                        onChange={(_, next) => { if (next) setTaskManagerTab(next); }}
                                        sx={{
                                            mb: 2,
                                            bgcolor: '#f1f5f9',
                                            p: 0.5,
                                            borderRadius: '10px',
                                            border: 'none',
                                            gap: 0.5,
                                            '& .MuiToggleButton-root': {
                                                flex: 1,
                                                py: 0.875,
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                fontSize: '13px',
                                                fontFamily: 'monospace',
                                                border: 'none',
                                                borderRadius: '8px !important',
                                                '&.Mui-selected': {
                                                    bgcolor: '#ffffff',
                                                    color: '#1d4ed8',
                                                    boxShadow: '0 1px 3px rgba(15,23,42,0.12)',
                                                },
                                            },
                                        }}
                                    >
                                        <ToggleButton value="active">Active</ToggleButton>
                                        <ToggleButton value="completed">Completed</ToggleButton>
                                    </ToggleButtonGroup>
                                    <Stack spacing={2}>
                                        {taskManagerTab === 'active' && (
                                        <>
                                        {(dashboardOverview?.tasks || []).length === 0 && (
                                            <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                                                No active tasks right now.
                                            </Typography>
                                        )}
                                        {(dashboardOverview?.tasks || []).map((task) => {
                                            const urgent = task.priority === 'urgent' || task.priority === 'stat';
                                            return (
                                        <Box key={task.id} sx={{ p: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', bgcolor: '#ffffff', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                            <Box sx={{ width: 40, height: 40, borderRadius: '8px', bgcolor: urgent ? '#fee2e2' : '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                {urgent ? <AssignmentOutlinedIcon sx={{ fontSize: 20, color: '#ef4444' }} /> : <LocalHospitalOutlinedIcon sx={{ fontSize: 20, color: '#f59e0b' }} />}
                                            </Box>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography variant="subtitle2" fontWeight={700} sx={{ fontSize: '15px', color: '#0f172a', mb: 0.5 }}>{task.title}</Typography>
                                                {task.description && (
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>{task.description}</Typography>
                                                )}
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                                                    {task.patient_id && (
                                                        <Typography component="span" variant="caption" sx={{ fontSize: '11px', color: '#64748b', bgcolor: '#f8fafc', px: 1, py: 0.5, border: '1px solid #e2e8f0', borderRadius: 1, fontFamily: 'monospace' }}>ID: {task.patient_id}</Typography>
                                                    )}
                                                    {task.patient_name && (
                                                        <Typography component="span" variant="caption" sx={{ fontSize: '12px', color: '#64748b' }}>{task.patient_name}</Typography>
                                                    )}
                                                    <Typography variant="caption" sx={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <PersonOutlineOutlinedIcon sx={{ fontSize: 14 }}/> {task.doctor_name || 'Clinic'}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    startIcon={<CheckCircleOutlinedIcon sx={{ fontSize: 16 }} />}
                                                    onClick={() => completeTask(task.id)}
                                                    sx={{ mt: 1.5, textTransform: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '12px', bgcolor: '#1d4ed8', '&:hover': { bgcolor: '#1e40af' } }}
                                                >
                                                    Done
                                                </Button>
                                            </Box>
                                        </Box>
                                        );})}
                                        </>
                                        )}
                                        {taskManagerTab === 'completed' && (
                                        <>
                                            {completedTasksLoading && (
                                                <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                                                    <CircularProgress size={28} sx={{ color: '#1d4ed8' }} />
                                                </Box>
                                            )}
                                            {!completedTasksLoading && completedTasksList.length === 0 && (
                                                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                                                    No completed tasks yet. Mark one done from Active — you will jump here automatically.
                                                </Typography>
                                            )}
                                            {!completedTasksLoading && completedTasksList.map((task) => (
                                        <Box key={task.id} sx={{ p: '16px', borderRadius: '12px', border: '1px solid #bbf7d0', bgcolor: '#f0fdf4', display: 'flex', alignItems: 'flex-start', gap: '12px', opacity: 0.97 }}>
                                            <Box sx={{ width: 40, height: 40, borderRadius: '8px', bgcolor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <CheckCircleOutlinedIcon sx={{ fontSize: 22, color: '#16a34a' }} />
                                            </Box>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.25 }}>
                                                    <Typography variant="subtitle2" fontWeight={700} sx={{ fontSize: '15px', color: '#0f172a' }}>{task.title}</Typography>
                                                    <Chip label="Done" size="small" sx={{ height: '22px', fontSize: '11px', fontWeight: 700, bgcolor: '#bbf7d0', color: '#166534', border: 'none' }} />
                                                </Box>
                                                {task.description && (
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>{task.description}</Typography>
                                                )}
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                                                    {task.patient_id && (
                                                        <Typography component="span" variant="caption" sx={{ fontSize: '11px', color: '#64748b', bgcolor: '#ffffff', px: 1, py: 0.5, border: '1px solid #bbf7d0', borderRadius: 1, fontFamily: 'monospace' }}>ID: {task.patient_id}</Typography>
                                                    )}
                                                    {task.patient_name && (
                                                        <Typography component="span" variant="caption" sx={{ fontSize: '12px', color: '#64748b' }}>{task.patient_name}</Typography>
                                                    )}
                                                    <Typography variant="caption" sx={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <PersonOutlineOutlinedIcon sx={{ fontSize: 14 }}/> {task.doctor_name || 'Clinic'}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    size="small"
                                                    variant="text"
                                                    startIcon={<ReplayOutlinedIcon sx={{ fontSize: 16 }} />}
                                                    onClick={() => reopenAdminTask(task.id)}
                                                    sx={{ mt: 1.5, textTransform: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '12px', color: '#1d4ed8' }}
                                                >
                                                    Move back to Active
                                                </Button>
                                            </Box>
                                        </Box>
                                            ))}
                                        </>
                                        )}
                                    </Stack>
                                </Box>

                                <Divider sx={{ my: 4 }} />

                                {/* Reception Monitor */}
                                <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', mb: 3 }}>
                                        <AccessTimeIcon sx={{ fontSize: 20, color: '#475569' }} />
                                        <Typography variant="subtitle1" fontWeight={700} color="#0f172a" sx={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: '14px', fontFamily: 'monospace' }}>14-Day Lab Clock</Typography>
                                    </Box>
                                    
                                    <Box sx={{ mb: 3, p: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
                                        <Stack spacing={2}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2, borderBottom: '1px solid #f1f5f9' }}>
                                                <Box>
                                                    <Typography variant="body1" fontWeight={700} color="#1a1a2e" sx={{ fontSize: '14px' }}>R. Gupta</Typography>
                                                    <Typography variant="caption" color="#94a3b8" sx={{ fontSize: '12px' }}>Crown Prep</Typography>
                                                </Box>
                                                <Typography variant="caption" fontWeight={700} sx={{ color: '#f59e0b', fontSize: '13px' }}>2 Days Left</Typography>
                                            </Box>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Box>
                                                    <Typography variant="body1" fontWeight={700} color="#1a1a2e" sx={{ fontSize: '14px' }}>S. Menon</Typography>
                                                    <Typography variant="caption" color="#94a3b8" sx={{ fontSize: '12px' }}>Denture Try-in</Typography>
                                                </Box>
                                                <Typography variant="caption" fontWeight={700} sx={{ color: '#10b981', fontSize: '13px' }}>5 Days Left</Typography>
                                            </Box>
                                        </Stack>
                                    </Box>

                                    <Box sx={{ p: '16px', borderRadius: '12px', bgcolor: '#fef2f2', border: '1px solid #fecaca' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', mb: 1 }}>
                                            <WarningAmberOutlinedIcon sx={{ fontSize: 20, color: '#dc2626' }} />
                                            <Typography variant="body1" fontWeight={700} color="#dc2626" sx={{ fontSize: '14px' }}>Reconciliation Alert</Typography>
                                        </Box>
                                        <Typography variant="caption" sx={{ color: '#7f1d1d', display: 'block', mb: 1.5, fontSize: '12px', lineHeight: 1.5 }}>
                                            Cash drawer short by ₹4500.00. Review<br/>required.
                                        </Typography>
                                        <Button variant="outlined" size="small" fullWidth sx={{ color: '#dc2626', borderColor: '#fecaca', bgcolor: '#fff', fontWeight: 600, '&:hover': { bgcolor: '#fef2f2', borderColor: '#dc2626' } }}>
                                            Verify Log
                                        </Button>
                                    </Box>
                                </Box>
                            </Box>
                        </Grid>

                        {/* Center Column */}
                        <Grid size={{ xs: 12, md: 6 }}>
                            <Box sx={{ p: { xs: 2, md: 4 } }}>
                                <Stack spacing={3}>
                                    {/* Quick Actions */}
                                <Card sx={{ borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: 'none', bgcolor: '#ffffff' }}>
                                    <CardContent sx={{ p: '24px !important', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <BoltIcon sx={{ color: '#1d4ed8', fontSize: 28 }} />
                                            <Typography variant="h6" fontWeight={700} sx={{ color: '#1a1a2e', fontSize: '18px' }}>Quick Actions</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 1.5 }}>
                                            <Button variant="contained" startIcon={<CheckCircleOutlinedIcon />} sx={{ bgcolor: '#1d4ed8', '&:hover': { bgcolor: '#1e3a8a' }, textTransform: 'none', px: 3, borderRadius: '8px', fontWeight: 600, boxShadow: 'none' }}>
                                                One Tap Reconcile
                                            </Button>
                                            <Button variant="outlined" startIcon={<FavoriteBorderOutlinedIcon />} sx={{ color: '#1d4ed8', borderColor: '#bfdbfe', textTransform: 'none', px: 2, borderRadius: '8px', fontWeight: 600, bgcolor: '#fff', '&:hover': { bgcolor: '#eff6ff', borderColor: '#1d4ed8' } }}>
                                                Gratitude Loop
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>

                                {/* Charts Row */}
                                <Grid container spacing={2}>
                                    {/* Performance Analytics */}
                                    <Grid size={{ xs: 12 }}>
                                        <Card sx={{ borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: 'none', bgcolor: '#ffffff' }}>
                                            <CardContent sx={{ p: '24px !important' }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
                                                    <Box>
                                                        <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#1a1a2e' }}>Performance Analytics</Typography>
                                                        <Typography variant="caption" color="#9ca3af" sx={{ fontSize: '12px' }}>
                                                            Completed visits — {dashboardOverview?.analytics_period_label || 'Last 7 days'}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', border: '1px solid #e2e8f0', p: 0.5, borderRadius: '8px' }}>
                                                        {['daily', 'weekly', 'monthly'].map((p) => (
                                                            <Typography
                                                                key={p}
                                                                variant="caption"
                                                                onClick={() => handleAnalyticsPeriod(p)}
                                                                sx={{
                                                                    px: 1.5,
                                                                    py: 0.5,
                                                                    cursor: 'pointer',
                                                                    borderRadius: '4px',
                                                                    fontWeight: analyticsPeriod === p ? 700 : 600,
                                                                    color: analyticsPeriod === p ? '#0f172a' : '#64748b',
                                                                    bgcolor: analyticsPeriod === p ? '#f1f5f9' : 'transparent',
                                                                    textTransform: 'capitalize',
                                                                    userSelect: 'none',
                                                                }}
                                                            >
                                                                {p === 'daily' ? 'Daily' : p === 'weekly' ? 'Weekly' : 'Monthly'}
                                                            </Typography>
                                                        ))}
                                                    </Box>
                                                </Box>

                                                {(() => {
                                                    const perf = dashboardOverview?.doctor_performance || [];
                                                    const peak = dashboardOverview?.performance_chart_max ?? 1;
                                                    const yTicks = [peak, Math.ceil(peak * 0.75), Math.ceil(peak * 0.5), Math.ceil(peak * 0.25), 0]
                                                        .filter((v, i, a) => a.indexOf(v) === i);
                                                    return (
                                                <>
                                                <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
                                                    <Stack direction="row" alignItems="center" spacing={0.75}>
                                                        <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: '#1d4ed8' }} />
                                                        <Typography variant="caption" color="text.secondary">Completed visits</Typography>
                                                    </Stack>
                                                    <Stack direction="row" alignItems="center" spacing={0.75}>
                                                        <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: '#0f172a' }} />
                                                        <Typography variant="caption" color="text.secondary">Scheduled in period</Typography>
                                                    </Stack>
                                                </Stack>
                                                <Box sx={{ height: 220, display: 'flex', alignItems: 'flex-end', justifyContent: perf.length > 6 ? 'flex-start' : 'space-around', gap: 1, position: 'relative', mb: 2, overflowX: 'auto' }}>
                                                    <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 28, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', zIndex: 0, pointerEvents: 'none' }}>
                                                        {yTicks.map(val => (
                                                            <Box key={val} sx={{ display: 'flex', alignItems: 'center' }}>
                                                                <Typography variant="caption" sx={{ width: 24, fontSize: '10px', color: '#94a3b8' }}>{val}</Typography>
                                                                <Box sx={{ flexGrow: 1, borderBottom: '1px solid #f1f5f9', ml: 1 }} />
                                                            </Box>
                                                        ))}
                                                    </Box>
                                                    {perf.length === 0 ? (
                                                        <Typography variant="body2" color="text.secondary" sx={{ m: 'auto', zIndex: 1 }}>No visit data for this period.</Typography>
                                                    ) : perf.map(doc => (
                                                        <Box key={doc.full_name || doc.name} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1, height: '100%', justifyContent: 'flex-end', minWidth: 56, flexShrink: 0 }}>
                                                            <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.5, height: 'calc(100% - 28px)' }}>
                                                                <Tooltip title={`${doc.full_name || doc.name}: ${doc.completed ?? 0} completed`} arrow>
                                                                    <Box sx={{ width: 18, height: `${doc.pct_completed ?? 4}%`, minHeight: 4, bgcolor: '#1d4ed8', borderRadius: '4px 4px 0 0', cursor: 'default' }} />
                                                                </Tooltip>
                                                                <Tooltip title={`${doc.full_name || doc.name}: ${doc.scheduled ?? 0} scheduled`} arrow>
                                                                    <Box sx={{ width: 18, height: `${doc.pct_scheduled ?? 4}%`, minHeight: 4, bgcolor: '#0f172a', borderRadius: '4px 4px 0 0', cursor: 'default' }} />
                                                                </Tooltip>
                                                            </Box>
                                                            <Tooltip title={doc.full_name || doc.name} arrow>
                                                                <Typography variant="caption" sx={{ mt: 1.5, fontSize: '11px', color: '#64748b', fontWeight: 600, maxWidth: 52, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.name}</Typography>
                                                            </Tooltip>
                                                        </Box>
                                                    ))}
                                                </Box>
                                                </>
                                                    );
                                                })()}
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                    
                                    {/* Procedure Mix & Clinic Revenue side-by-side */}
                                    <Grid size={{ xs: 12, sm: 6 }}>
                                        <Card sx={{ borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: 'none', bgcolor: '#ffffff', height: '100%' }}>
                                            <CardContent sx={{ p: '24px !important', display: 'flex', flexDirection: 'column', height: '100%' }}>
                                                <Box sx={{ mb: 2 }}>
                                                    <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#1a1a2e' }}>Procedure Mix</Typography>
                                                    <Typography variant="caption" color="#9ca3af" sx={{ fontSize: '12px' }}>
                                                        {dashboardOverview?.procedure_mix_source === 'billed_procedures'
                                                            ? 'From billed treatments (last 30 days)'
                                                            : 'From appointment types booked (last 30 days)'}
                                                    </Typography>
                                                </Box>
                                                
                                                <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', gap: 2, my: 2, flexWrap: 'wrap' }}>
                                                    <Stack spacing={1.5} sx={{ flex: 1, minWidth: 160 }}>
                                                        {(dashboardOverview?.procedure_mix || []).length === 0 ? (
                                                            <Typography variant="body2" color="text.secondary">No procedure data for the last 30 days.</Typography>
                                                        ) : (dashboardOverview?.procedure_mix || []).map((proc, i) => (
                                                        <Box key={`${proc.name}-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: PROCEDURE_MIX_COLORS[i % PROCEDURE_MIX_COLORS.length] }} />
                                                            <Typography variant="caption" color="#64748b" sx={{ fontSize: '13px' }}>
                                                                {proc.name} — {proc.count} visits ({proc.pct ?? proc.slice_pct ?? 0}%)
                                                            </Typography>
                                                        </Box>
                                                        ))}
                                                    </Stack>
                                                    <ProcedureMixDonut
                                                        mix={dashboardOverview?.procedure_mix}
                                                        total={dashboardOverview?.stats?.procedure_total}
                                                    />
                                                </Box>
                                            </CardContent>
                                        </Card>
                                    </Grid>

                                    <Grid size={{ xs: 12, sm: 6 }}>
                                        <Card sx={{ borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: 'none', bgcolor: '#ffffff', height: '100%' }}>
                                            <CardContent sx={{ p: '24px !important', display: 'flex', flexDirection: 'column', height: '100%' }}>
                                                <Box sx={{ mb: 2 }}>
                                                    <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#1a1a2e' }}>Clinic-wide Revenue</Typography>
                                                    <Typography variant="caption" color="#9ca3af" sx={{ fontSize: '12px' }}>MTD vs Target</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
                                                    <Typography variant="h4" fontWeight={800} sx={{ color: '#1a1a2e' }}>₹{((dashboardOverview?.stats?.revenue_mtd ?? 0) / 100000).toFixed(1)}L</Typography>
                                                    <Typography variant="body2" fontWeight={700} sx={{ color: '#10b981', display: 'flex', alignItems: 'center' }}>↑ 12%</Typography>
                                                </Box>
                                                <Stack spacing={1.5} sx={{ mt: 'auto' }}>
                                                    <Button
                                                        variant="outlined"
                                                        endIcon={tallyExporting ? <CircularProgress size={16} color="inherit" /> : <FileDownloadOutlinedIcon />}
                                                        disabled={tallyExporting}
                                                        onClick={downloadTallyReport}
                                                        sx={{ color: '#475569', borderColor: '#e2e8f0', textTransform: 'none', justifyContent: 'space-between', px: 2 }}
                                                    >
                                                        Export Tally Report
                                                    </Button>
                                                    <Button variant="outlined" endIcon={<GroupsOutlinedIcon />} onClick={() => setShowStaffAppraisal(true)} sx={{ color: '#475569', borderColor: '#e2e8f0', textTransform: 'none', justifyContent: 'space-between', px: 2 }}>
                                                        Staff Appraisals
                                                    </Button>
                                                </Stack>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                </Grid>

                                {/* Recent Procedures */}
                                <Card sx={{ borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', border: 'none', bgcolor: '#ffffff' }}>
                                    <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
                                        <Box sx={{ p: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f0f0f5' }}>
                                            <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#1a1a2e' }}>Recent Procedures</Typography>
                                            <Box sx={{ display: 'flex', gap: 1 }}>
                                                <OutlinedInput 
                                                    placeholder="Filter patients..."
                                                    size="small"
                                                    startAdornment={<InputAdornment position="start"><SearchIcon sx={{ fontSize: 16 }} /></InputAdornment>}
                                                    sx={{ height: 32, fontSize: 13, borderRadius: '8px', bgcolor: '#f5f7fa', border: 'none' }}
                                                />
                                                <Button variant="outlined" size="small" startIcon={<FilterListIcon />} sx={{ height: 32, color: '#1e293b', borderColor: '#e5e7eb', bgcolor: '#f5f7fa', textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}>
                                                    Filter
                                                </Button>
                                            </Box>
                                        </Box>
                                        <TableContainer>
                                            <Table sx={{ minWidth: 650 }}>
                                                <TableHead sx={{ bgcolor: '#f9fafb' }}>
                                                    <TableRow>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Patient ID</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Patient Name</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Procedure</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Doctor</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Status</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }}>Amount</TableCell>
                                                        <TableCell sx={{ color: '#6b7280', fontWeight: 700, fontSize: '12px', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid #f0f0f5', py: 2 }} align="center">Receipt</TableCell>
                                                    </TableRow>
                                                </TableHead>
                                                <TableBody>
                                                    {(dashboardOverview?.recent_procedures || []).map((row, i) => {
                                                        const color = row.status === 'Paid' ? 'success' : row.status === 'Pending' ? 'warning' : 'primary';
                                                        const hasInvoice = Boolean(row.invoice_id);
                                                        return (
                                                        <TableRow key={row.appointment_id || row.invoice_id || `rp-${i}`} sx={{ '&:hover': { bgcolor: '#f9fafb' }, '&:last-child td, &:last-child th': { border: 0 } }}>
                                                            <TableCell sx={{ py: 2.2, fontSize: '13px', color: '#6b7280', borderBottom: '1px solid #f0f0f5' }}>{row.patient_display_id || '—'}</TableCell>
                                                            <TableCell sx={{ py: 2.2, fontSize: '13px', fontWeight: 700, color: '#1a1a2e', borderBottom: '1px solid #f0f0f5' }}>{row.patient_name}</TableCell>
                                                            <TableCell sx={{ py: 2.2, fontSize: '13px', color: '#6b7280', maxWidth: 120, borderBottom: '1px solid #f0f0f5' }}>{row.procedure}</TableCell>
                                                            <TableCell sx={{ py: 2.2, fontSize: '13px', color: '#9ca3af', borderBottom: '1px solid #f0f0f5' }}>{row.doctor_name}</TableCell>
                                                            <TableCell sx={{ py: 2.2, borderBottom: '1px solid #f0f0f5' }}>
                                                                <Chip label={(row.status || '').toUpperCase()} size="small" variant="outlined" sx={{ height: 20, fontSize: '10px', fontWeight: 700, borderRadius: '4px', borderColor: color === 'success' ? '#10b981' : color === 'primary' ? '#1d4ed8' : '#f59e0b', color: color === 'success' ? '#10b981' : color === 'primary' ? '#1d4ed8' : '#f59e0b' }} />
                                                            </TableCell>
                                                            <TableCell sx={{ py: 2.2, fontSize: '13px', fontWeight: 700, color: '#1a1a2e', borderBottom: '1px solid #f0f0f5' }}>₹{row.amount?.toLocaleString('en-IN')}</TableCell>
                                                            <TableCell sx={{ py: 2.2, borderBottom: '1px solid #f0f0f5' }} align="center">
                                                                <Tooltip title={hasInvoice ? 'Download receipt (PDF)' : 'No invoice on file for this visit'}>
                                                                    <span>
                                                                        <IconButton
                                                                            size="small"
                                                                            disabled={!hasInvoice || receiptDownloadingId === row.invoice_id}
                                                                            onClick={() => downloadProcedureReceiptPdf(row)}
                                                                            aria-label="Download receipt PDF"
                                                                            sx={{ color: '#6b7280', '&:hover': { color: '#1d4ed8' } }}
                                                                        >
                                                                            {receiptDownloadingId === row.invoice_id ? (
                                                                                <CircularProgress size={18} sx={{ color: '#1d4ed8' }} />
                                                                            ) : (
                                                                                <FileDownloadOutlinedIcon sx={{ fontSize: 18 }} />
                                                                            )}
                                                                        </IconButton>
                                                                    </span>
                                                                </Tooltip>
                                                            </TableCell>
                                                        </TableRow>
                                                    );})}
                                                </TableBody>
                                            </Table>
                                        </TableContainer>
                                    </CardContent>
                                </Card>
                                </Stack>
                            </Box>
                        </Grid>

                        {/* Right Column */}
                        <Grid size={{ xs: 12, md: 3 }}>
                            <Box sx={{ bgcolor: '#ffffff', p: { xs: 2, md: 3 }, borderLeft: { md: '1px solid #e2e8f0' }, minHeight: 'calc(100vh - 64px)' }}>
                                <Stack spacing={3}>
                                    {/* Smart Inventory */}
                                    <Box>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Typography variant="subtitle1" fontWeight={500} color="#334155" sx={{ letterSpacing: 2, fontSize: '15px', fontFamily: 'monospace' }}>Smart Inventory</Typography>
                                        <Typography
                                            variant="subtitle1"
                                            fontWeight={500}
                                            color="#1d4ed8"
                                            onClick={() => handleViewChange('procurement')}
                                            sx={{ cursor: 'pointer', letterSpacing: 2, fontSize: '15px', fontFamily: 'monospace' }}
                                        >
                                            View All
                                        </Typography>
                                    </Box>
                                    <Stack spacing={1.5}>
                                        {(dashboardOverview?.inventory_alerts || []).length === 0 && (
                                            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>All stock levels healthy.</Typography>
                                        )}
                                        {(dashboardOverview?.inventory_alerts || []).slice(0, 4).map((item, i) => {
                                            const pct = item.reorder_level
                                                ? Math.min(100, Math.round((item.quantity / (item.reorder_level * 2)) * 100))
                                                : 50;
                                            const critical = item.is_out_of_stock || item.quantity <= 0;
                                            return (
                                                <Box key={item.item_id || i} sx={{ p: '18px', borderRadius: '12px', border: `1px solid ${critical ? '#fecaca' : '#fde68a'}`, bgcolor: '#fff' }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                                                        <Typography variant="body2" fontWeight={700} sx={{ fontSize: '13px', color: '#1a1a2e' }}>{item.name}</Typography>
                                                        <Button size="small" onClick={() => handleViewChange('procurement')} sx={{ minWidth: 0, px: 1.5, py: 0, height: '20px', fontSize: '10px', bgcolor: '#fee2e2', color: '#dc2626', fontWeight: 700, borderRadius: '6px' }}>Order</Button>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.5 }}>
                                                        <WarningAmberOutlinedIcon sx={{ fontSize: 14, color: '#dc2626' }} />
                                                        <Typography variant="caption" color="#dc2626" fontWeight={700} sx={{ fontSize: '11px' }}>
                                                            {critical ? 'Out of stock' : 'Low stock'} ({item.quantity} {item.unit} left)
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ width: '100%', height: 6, bgcolor: '#f3f4f6', borderRadius: '4px' }}>
                                                        <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: critical ? '#dc2626' : '#f59e0b', borderRadius: '4px' }} />
                                                    </Box>
                                                </Box>
                                            );
                                        })}
                                        {(dashboardOverview?.recent_inventory_activity || []).length > 0 && (
                                            <Box sx={{ p: '18px', borderRadius: '12px', border: '1px solid #e5e7eb', bgcolor: '#fafbfd' }}>
                                                <Typography variant="body2" fontWeight={700} sx={{ fontSize: '13px', mb: 1.2, color: '#1a1a2e' }}>Recent usage</Typography>
                                                {(dashboardOverview.recent_inventory_activity || []).slice(0, 4).map((tx, i) => (
                                                    <Box key={tx.transaction_id || i} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75, pb: 0.75, borderBottom: i < 3 ? '1px solid #e5e7eb' : 0 }}>
                                                        <Typography variant="caption" color="#6b7280" sx={{ fontSize: '12px' }}>{tx.item_name}</Typography>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#1d4ed8', fontSize: '12px' }}>-{tx.quantity}</Typography>
                                                    </Box>
                                                ))}
                                            </Box>
                                        )}
                                    </Stack>
                                </Box>

                                {/* Barcode Audit */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700} color="#1d4ed8" sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '11px', mb: 2 }}>Barcode Audit</Typography>
                                    <Box sx={{ p: '18px', borderRadius: '12px', bgcolor: '#0f172a', display: 'flex', alignItems: 'center', gap: 2 }}>
                                        <Box sx={{ width: 40, height: 40, borderRadius: '8px', bgcolor: 'rgba(56, 189, 248, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <QrCodeScannerOutlinedIcon sx={{ color: '#06b6d4', fontSize: 24 }} />
                                        </Box>
                                        <Box>
                                            <Typography variant="caption" sx={{ color: '#9ca3af', fontSize: '10px', fontWeight: 700 }}>LAST SCAN: 10:42 AM</Typography>
                                            <Typography variant="body2" sx={{ color: '#bae6fd', fontWeight: 700, fontSize: '13px' }}>Implant Kit #4402</Typography>
                                        </Box>
                                    </Box>
                                </Box>

                                {/* Next Term Forecast */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700} color="#1d4ed8" sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '11px', mb: 2 }}>Next Term Forecast</Typography>
                                    <Box sx={{ p: '20px', borderRadius: '12px', bgcolor: '#f9fafb', border: '1px solid #e5e7eb' }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
                                            <Typography variant="caption" color="#6b7280" fontWeight={700} sx={{ fontSize: '12px' }}>Project Expense</Typography>
                                            <Typography variant="subtitle1" fontWeight={800} color="#1d4ed8" sx={{ fontSize: '14px' }}>₹73,400.00</Typography>
                                        </Box>
                                        <Stack spacing={2}>
                                            <Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                                                    <Typography variant="caption" color="#6b7280" sx={{ fontSize: '12px', fontWeight: 600 }}>Salaries</Typography>
                                                    <Typography variant="caption" fontWeight={700} sx={{ color: '#1a1a2e', fontSize: '12px' }}>64%</Typography>
                                                </Box>
                                                <Box sx={{ width: '100%', height: 6, bgcolor: '#e5e7eb', borderRadius: '3px' }}>
                                                    <Box sx={{ width: '64%', height: '100%', bgcolor: '#1d4ed8', borderRadius: '3px' }} />
                                                </Box>
                                            </Box>
                                            <Box>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                                                    <Typography variant="caption" color="#6b7280" sx={{ fontSize: '12px', fontWeight: 600 }}>Stocks & Labs</Typography>
                                                    <Typography variant="caption" fontWeight={700} sx={{ color: '#1a1a2e', fontSize: '12px' }}>23%</Typography>
                                                </Box>
                                                <Box sx={{ width: '100%', height: 6, bgcolor: '#e5e7eb', borderRadius: '3px' }}>
                                                    <Box sx={{ width: '23%', height: '100%', bgcolor: '#d1d5db', borderRadius: '3px' }} />
                                                </Box>
                                            </Box>
                                        </Stack>
                                    </Box>
                                </Box>

                                {/* Price Bot */}
                                <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                        <SmartToyOutlinedIcon sx={{ color: '#1d4ed8', fontSize: 20 }} />
                                        <Typography variant="subtitle2" fontWeight={700} color="#1a1a2e" sx={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: 1 }}>Price Bot</Typography>
                                        <Box sx={{ ml: 'auto' }}>
                                            <Chip label="Deal Found" size="small" sx={{ bgcolor: '#dcfce7', color: '#10b981', fontWeight: 700, fontSize: '10px', height: 20 }} />
                                        </Box>
                                    </Box>
                                    <Box sx={{ p: '18px', borderRadius: '12px', border: '1px solid #e5e7eb', bgcolor: '#ffffff', mb: 2 }}>
                                        <Box sx={{ mb: 2 }}>
                                            <Typography variant="subtitle2" fontWeight={800} color="#1a1a2e" sx={{ fontSize: '14px' }}>3M Filtek Supreme Ultra</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 1, mb: 2.5 }}>
                                            <Box sx={{ flex: 1, p: '10px', bgcolor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                <Typography variant="caption" sx={{ fontSize: '10px', color: '#64748b', display: 'block', mb: 0.5, fontWeight: 600 }}>Lead Supplier</Typography>
                                                <Typography variant="body2" fontWeight={700} sx={{ fontSize: '14px', color: '#94a3b8', textDecoration: 'line-through' }}>₹4,200.00</Typography>
                                            </Box>
                                            <Box sx={{ flex: 1, p: '10px', bgcolor: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
                                                <Typography variant="caption" sx={{ fontSize: '10px', color: '#10b981', display: 'block', mb: 0.5, fontWeight: 600 }}>Online Hub</Typography>
                                                <Typography variant="body2" fontWeight={700} color="#10b981" sx={{ fontSize: '14px' }}>₹3,999.99</Typography>
                                            </Box>
                                        </Box>
                                        <Button variant="contained" fullWidth sx={{ bgcolor: '#1d4ed8', '&:hover': { bgcolor: '#1e3a8a' }, textTransform: 'none', borderRadius: '8px', fontWeight: 600, boxShadow: 'none' }}>
                                            Approve Purchase
                                        </Button>
                                    </Box>
                                    
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3, pt: 2, borderTop: '1px solid #e2e8f0' }}>
                                        <Typography variant="caption" color="#64748b">Global Mobile Access</Typography>
                                        <Switch size="small" defaultChecked color="primary" />
                                    </Box>
                                    </Box>
                                </Stack>
                            </Box>
                        </Grid>
                    </Grid>
                </Box>
            )}

            {/* Doctors */}
            {view === 'doctors' && (
                <Stack spacing={3}>
                    <PageHeader onBack={() => handleViewChange('dashboard')} title="Medical Staff (Doctors)" actionLabel="+ Add Doctor" onAction={() => setShowCreateDoctor(true)} />
                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead><TableRow>
                                <TableCell>Name</TableCell><TableCell>Specialization</TableCell><TableCell>Department</TableCell><TableCell>Status</TableCell><TableCell>Actions</TableCell>
                            </TableRow></TableHead>
                            <TableBody>
                                {doctors.length === 0 && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6 }}><Typography color="text.secondary">No doctors found.</Typography></TableCell></TableRow>}
                                {doctors.map((d, i) => (
                                    <TableRow key={d.user_id || i} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>
                                            {d.full_name}
                                            {d.is_chief_admin && (
                                                <Chip label="Chief / Admin" size="small" sx={{ ml: 1, height: 22, fontWeight: 700 }} color="primary" variant="outlined" />
                                            )}
                                        </TableCell>
                                        <TableCell>{d.specialization || '-'}</TableCell>
                                        <TableCell>{d.department || '-'}</TableCell>
                                        <TableCell><StatusChip status={d.is_active === false ? 'inactive' : 'active'} /></TableCell>
                                        <TableCell>
                                            {d.is_chief_admin ? (
                                                <Typography variant="caption" color="text.secondary">Clinic admin account</Typography>
                                            ) : (
                                                <Button size="small" color="error" variant="outlined" startIcon={<BlockOutlinedIcon fontSize="small" />} onClick={() => handleDeactivate('doctor', d.user_id)} disabled={d.is_active === false}>
                                                    {d.is_active === false ? 'Deactivated' : 'Deactivate'}
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            {/* Procurement */}
            {view === 'procurement' && (
                <ProcurementPanel showNotify={showNotify} refreshTrigger={procurementRefreshKey} />
            )}

            {/* Patients */}
            {view === 'patients' && (
                <AdminPatientsPanel
                    onBack={() => handleViewChange('dashboard')}
                    showNotify={showNotify}
                    onDeactivate={handleDeactivate}
                />
            )}

            {/* Audit Logs */}
            {view === 'logs' && (
                <AdminAuditLogsPanel
                    onBack={() => handleViewChange('dashboard')}
                    showNotify={showNotify}
                />
            )}

            {/* Reports */}
            {view === 'reports' && (
                <AdminReportsPanel onBack={() => handleViewChange('dashboard')} />
            )}

            {/* ── Billing Settings ──────────────────────────────────────────── */}
            {view === 'billing' && (
                <Stack spacing={3}>
                    <PageHeader
                        onBack={() => handleViewChange('dashboard')}
                        title="Billing Settings"
                        actionLabel={billingSaving ? 'Saving…' : 'Save All Changes'}
                        onAction={saveBillingSettings}
                        actionDisabled={billingSaving || !billingSettings}
                        actionIcon={<SaveOutlinedIcon fontSize="small" />}
                    />

                    {!billingSettings ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
                    ) : (
                        <Grid container spacing={3}>

                            {/* Consultation chairs — front desk roster */}
                            <Grid size={{ xs: 12 }}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <LocalHospitalOutlinedIcon color="primary" />
                                                <Typography variant="h6" fontWeight={700}>Consultation chairs</Typography>
                                            </Box>
                                            <Button variant="contained" size="small" disabled={chairSaving || !chairConfig} onClick={saveChairConfig}>
                                                {chairSaving ? 'Saving…' : 'Save chairs'}
                                            </Button>
                                        </Box>
                                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                            Sets how many OPD chairs appear on the front desk board and which dentist is on each chair. Each dentist may be assigned to at most one chair; choosing someone already seated frees their previous chair. Dentists already on another chair are omitted from other dropdowns (unassigned clinicians and the dentist already on this chair only). Daily overrides remain available for locum shifts (API: daily_overrides).
                                        </Typography>
                                        {!chairConfig ? (
                                            <CircularProgress size={24} />
                                        ) : (
                                            <Stack spacing={2}>
                                                <TextField
                                                    size="small"
                                                    type="text"
                                                    inputMode="numeric"
                                                    label="Number of chairs"
                                                    value={chairCountInput}
                                                    onChange={(e) => {
                                                        const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                                                        setChairCountInput(digits);
                                                    }}
                                                    onBlur={() => {
                                                        const p = resolveChairPayloadFromForm();
                                                        if (p) {
                                                            setChairConfig(p);
                                                            setChairCountInput(String(p.chair_count));
                                                        }
                                                    }}
                                                    helperText="1–12 chairs. Tab out or click away to update the list below."
                                                    sx={{ maxWidth: 220 }}
                                                />
                                                {Array.from({ length: chairConfig.chair_count || 4 }, (_, i) => {
                                                    const chairNum = i + 1;
                                                    const row = (chairConfig.default_roster || []).find(r => Number(r.chair) === chairNum) || { chair: chairNum, doctor_id: '', shift: 'full' };
                                                    const currentSeatId = String(row.doctor_id || '');
                                                    const dentistOptionsForChair = chairDoctors.filter((d) => {
                                                        const did = String(d.id);
                                                        if (did === currentSeatId) return true;
                                                        const seatedElsewhere = (chairConfig.default_roster || []).some(
                                                            (r) => Number(r.chair) !== chairNum && String(r.doctor_id || '') === did && did !== '',
                                                        );
                                                        return !seatedElsewhere;
                                                    });
                                                    return (
                                                        <Box key={chairNum} sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                                                            <Typography variant="body2" sx={{ width: 72, fontWeight: 700 }}>Chair {chairNum}</Typography>
                                                            <TextField
                                                                select
                                                                size="small"
                                                                label="Dentist"
                                                                value={row.doctor_id || ''}
                                                                onChange={e => assignDentistToChair(chairNum, e.target.value)}
                                                                sx={{ minWidth: 220 }}
                                                            >
                                                                <MenuItem value="">— Unassigned —</MenuItem>
                                                                {dentistOptionsForChair.map(d => (
                                                                    <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
                                                                ))}
                                                            </TextField>
                                                            <TextField
                                                                select
                                                                size="small"
                                                                label="Shift"
                                                                value={row.shift || 'full'}
                                                                onChange={e => {
                                                                    const roster = [...(chairConfig.default_roster || [])];
                                                                    const idx = roster.findIndex(r => Number(r.chair) === chairNum);
                                                                    const entry = { ...row, chair: chairNum, shift: e.target.value };
                                                                    if (idx >= 0) roster[idx] = entry;
                                                                    else roster.push(entry);
                                                                    setChairConfig({ ...chairConfig, default_roster: roster });
                                                                }}
                                                                sx={{ minWidth: 140 }}
                                                            >
                                                                <MenuItem value="full">Full day</MenuItem>
                                                                <MenuItem value="morning">Morning (&lt; 2pm)</MenuItem>
                                                                <MenuItem value="afternoon">Afternoon (2pm+)</MenuItem>
                                                            </TextField>
                                                        </Box>
                                                    );
                                                })}
                                            </Stack>
                                        )}
                                    </CardContent>
                                </Card>
                            </Grid>

                            {/* OPD default fees — no wards/beds (dental clinic) */}
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                            <MedicalServicesOutlinedIcon color="primary" />
                                            <Typography variant="h6" fontWeight={700}>OPD default charges</Typography>
                                        </Box>
                                        <Stack spacing={2}>
                                            {[
                                                { label: 'Consultation fee (per visit)', key: 'default_doctor_fee' },
                                                { label: 'Medicine (per Rx line)',    key: 'medicine_default' },
                                            ].map(({ label, key }) => (
                                                <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                    <Typography variant="body2" sx={{ width: 200, fontWeight: 500 }}>{label}</Typography>
                                                    <TextField
                                                        size="small"
                                                        type="number"
                                                        value={billingSettings[key] ?? ''}
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, [key]: Number(e.target.value) || 0 }))}
                                                        InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
                                                        sx={{ flex: 1 }}
                                                    />
                                                </Box>
                                            ))}
                                        </Stack>
                                    </CardContent>
                                </Card>

                                {/* Seed Demo Data Card */}
                                <Card variant="outlined" sx={{ mt: 2, borderColor: 'warning.main', borderStyle: 'dashed' }}>
                                    <CardContent>
                                        <Typography variant="subtitle1" fontWeight={700} color="warning.dark" sx={{ mb: 0.5 }}>Populate Demo Data</Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                            Seeds dental clinic demo data. Use Fix Labels if you still see hospital text (Chest Pain, Liver Function Test, CBC, etc.) — runs on every server start too.
                                        </Typography>
                                        <Stack spacing={1}>
                                            <Button
                                                variant="outlined"
                                                color="primary"
                                                onClick={handleNormalizeDemoData}
                                                disabled={loading}
                                                fullWidth
                                            >
                                                Fix Dental Demo Labels
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="warning"
                                                startIcon={seedingData ? <CircularProgress size={16} color="inherit" /> : <DatasetOutlinedIcon />}
                                                onClick={handleSeedDemoData}
                                                disabled={seedingData}
                                                fullWidth
                                            >
                                                {seedingData ? 'Seeding…' : 'Seed Demo Data'}
                                            </Button>
                                        </Stack>
                                    </CardContent>
                                </Card>
                            </Grid>

                            {/* Per-Doctor Fees */}
                            <Grid size={{ xs: 12 }}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                            <LocalHospitalOutlinedIcon color="primary" />
                                            <Typography variant="h6" fontWeight={700}>Individual Doctor Consultation Fees</Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                                                — overrides the default doctor fee above
                                            </Typography>
                                        </Box>
                                        <TableContainer>
                                            <Table size="small">
                                                <TableHead>
                                                    <TableRow>
                                                        <TableCell>Doctor</TableCell>
                                                        <TableCell>Specialization</TableCell>
                                                        <TableCell sx={{ width: 180 }}>Fee per Visit</TableCell>
                                                        <TableCell align="center">Override</TableCell>
                                                    </TableRow>
                                                </TableHead>
                                                <TableBody>
                                                    {(billingSettings.doctors_enriched || []).map(d => (
                                                        <TableRow key={d.user_id}>
                                                            <TableCell><Typography variant="body2" fontWeight={500}>{d.full_name}</Typography></TableCell>
                                                            <TableCell><Typography variant="caption" color="text.secondary">{d.specialization}</Typography></TableCell>
                                                            <TableCell>
                                                                <TextField
                                                                    size="small"
                                                                    type="number"
                                                                    value={d.fee}
                                                                    onChange={e => setBillingDocFee(d.user_id, e.target.value)}
                                                                    InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
                                                                />
                                                            </TableCell>
                                                            <TableCell align="center">
                                                                {d.is_override
                                                                    ? <Chip label="Custom" color="primary" size="small" />
                                                                    : <Chip label="Default" variant="outlined" size="small" />}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                    {(billingSettings.doctors_enriched || []).length === 0 && (
                                                        <TableRow><TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                                                            <Typography color="text.secondary">No doctors found. Seed demo data first.</Typography>
                                                        </TableCell></TableRow>
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </TableContainer>
                                    </CardContent>
                                </Card>
                            </Grid>

                            {/* Lab Test Rates */}
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                            <ScienceOutlinedIcon color="primary" />
                                            <Typography variant="h6" fontWeight={700}>Dental imaging rates</Typography>
                                        </Box>
                                        <Stack spacing={1}>
                                            {(billingSettings.lab_rates || []).map((lr, idx) => (
                                                <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <TextField size="small" value={lr.name} label="Test name"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, lab_rates: prev.lab_rates.map((r, i) => i === idx ? { ...r, name: e.target.value } : r) }))}
                                                        sx={{ flex: 2 }} />
                                                    <TextField size="small" type="number" value={lr.cost} label="₹ Cost"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, lab_rates: prev.lab_rates.map((r, i) => i === idx ? { ...r, cost: Number(e.target.value) } : r) }))}
                                                        sx={{ flex: 1 }} />
                                                    <IconButton size="small" color="error" onClick={() => removeLabRate(idx)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                                                </Box>
                                            ))}
                                        </Stack>
                                        <Box sx={{ display: 'flex', gap: 1, mt: 2, pt: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                                            <TextField size="small" placeholder="New test name" value={newLabRate.name}
                                                onChange={e => setNewLabRate(p => ({ ...p, name: e.target.value }))} sx={{ flex: 2 }} />
                                            <TextField size="small" type="number" placeholder="Cost" value={newLabRate.cost}
                                                onChange={e => setNewLabRate(p => ({ ...p, cost: e.target.value }))} sx={{ flex: 1 }} />
                                            <Button variant="outlined" size="small" onClick={addLabRate} sx={{ whiteSpace: 'nowrap' }}>+ Add</Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>

                            {/* Operation Costs */}
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Card variant="outlined">
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                            <MedicalServicesOutlinedIcon color="error" />
                                            <Typography variant="h6" fontWeight={700}>Treatment Plans &amp; Costs</Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                                Doctors select from this list during treatment planning. Approx. minutes per procedure feed booking duration estimates.
                                            </Typography>
                                        </Box>
                                        <Stack spacing={1}>
                                            {(billingSettings.operation_costs || []).length === 0 ? (
                                                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                                                    No treatments yet — add below or run Seed Demo Data, then Save.
                                                </Typography>
                                            ) : (billingSettings.operation_costs || []).map((op, idx) => (
                                                <Box key={op.id || idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                    <TextField size="small" value={op.name || ''} label="Treatment"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, operation_costs: prev.operation_costs.map((r, i) => i === idx ? { ...r, name: e.target.value } : r) }))}
                                                        sx={{ flex: 2, minWidth: 140 }} />
                                                    <TextField size="small" value={op.category || 'general'} label="Category"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, operation_costs: prev.operation_costs.map((r, i) => i === idx ? { ...r, category: e.target.value } : r) }))}
                                                        sx={{ flex: 1, minWidth: 100 }} />
                                                    <TextField size="small" type="number" value={op.cost ?? ''} label="₹"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, operation_costs: prev.operation_costs.map((r, i) => i === idx ? { ...r, cost: Number(e.target.value) } : r) }))}
                                                        sx={{ width: 90 }} />
                                                    <TextField size="small" type="number" value={op.duration_minutes ?? 30} label="Min"
                                                        onChange={e => setBillingSettings(prev => ({ ...prev, operation_costs: prev.operation_costs.map((r, i) => i === idx ? { ...r, duration_minutes: Number(e.target.value) } : r) }))}
                                                        sx={{ width: 72 }} inputProps={{ min: 5, step: 5 }} />
                                                    <IconButton size="small" color="error" onClick={() => removeOpCost(idx)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                                                </Box>
                                            ))}
                                        </Stack>
                                        <Box sx={{ display: 'flex', gap: 1, mt: 2, pt: 2, borderTop: '1px dashed', borderColor: 'divider' }}>
                                            <TextField size="small" placeholder="New procedure" value={newOpCost.name}
                                                onChange={e => setNewOpCost(p => ({ ...p, name: e.target.value }))} sx={{ flex: 2 }} />
                                            <TextField size="small" type="number" placeholder="Cost" value={newOpCost.cost}
                                                onChange={e => setNewOpCost(p => ({ ...p, cost: e.target.value }))} sx={{ flex: 1 }} />
                                            <TextField size="small" type="number" placeholder="Min" value={newOpCost.duration_minutes}
                                                onChange={e => setNewOpCost(p => ({ ...p, duration_minutes: e.target.value }))} sx={{ width: 72 }} />
                                            <Button variant="outlined" size="small" onClick={addOpCost} sx={{ whiteSpace: 'nowrap' }}>+ Add</Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>

                        </Grid>
                    )}

                    {/* Save floater */}
                    {billingSettings && (
                        <Box sx={{ position: 'sticky', bottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
                            <Button
                                variant="contained"
                                size="large"
                                startIcon={billingSaving ? <CircularProgress size={18} color="inherit" /> : <SaveOutlinedIcon />}
                                onClick={saveBillingSettings}
                                disabled={billingSaving}
                                sx={{ boxShadow: 4 }}
                            >
                                {billingSaving ? 'Saving…' : 'Save All Changes'}
                            </Button>
                        </Box>
                    )}
                </Stack>
            )}

            {/* Business Advisor — system admin only */}
            {view === 'business-ai' && (
                <RoleChatPanel
                    endpoint="/admin/ai/business"
                    placeholder="Ask about treatment pricing, packages, inventory, margins, market trends…"
                    greeting="Clinic Business Advisor"
                    subtitle="Pricing, billing, inventory, and dental market guidance for Khincha Dental Centre. Use admin@hospital.com."
                    getHeaders={() => getAuthHeaders(ADMIN_AUTH_ROLE)}
                    user={user}
                />
            )}

            {/* Vendors */}
            {view === 'vendors' && (
                <Stack spacing={3}>
                    <PageHeader
                        onBack={() => handleViewChange('dashboard')}
                        title="Vendor Management"
                        actionLabel="Add Vendor"
                        onAction={() => openVendorForm()}
                        actionIcon={<AddOutlinedIcon fontSize="small" />}
                    />

                    {vendors.filter(v => !v.is_approved && !v.is_rejected).length > 0 && (
                        <Box>
                            <Typography variant="h6" fontWeight={700} color="warning.main" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                 Approval Requests
                                <Chip label={vendors.filter(v => !v.is_approved && !v.is_rejected).length} color="warning" size="small" />
                            </Typography>
                            <Grid container spacing={2}>
                                {vendors.filter(v => !v.is_approved && !v.is_rejected).map((v, i) => (
                                    <Grid size={{ xs: 12, md: 6 }} key={i}>
                                        <Card sx={{ border: 2, borderColor: 'warning.light', '&:hover': { borderColor: 'warning.main' }, transition: 'border-color 0.2s' }}>
                                            <CardContent>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                                                    <Box>
                                                        <Typography variant="subtitle1" fontWeight={700}>{v.company_name}</Typography>
                                                        <Typography variant="caption" color="text.secondary">{v.email}</Typography>
                                                    </Box>
                                                    <StatusChip status="pending" />
                                                </Box>
                                                <Grid container spacing={1} sx={{ mb: 2 }}>
                                                    <Grid size={6}><Typography variant="caption" color="text.secondary">Contact:</Typography> <Typography variant="body2">{v.contact_person || '-'}</Typography></Grid>
                                                    <Grid size={6}><Typography variant="caption" color="text.secondary">Phone:</Typography> <Typography variant="body2">{v.phone || '-'}</Typography></Grid>
                                                    <Grid size={6}><Typography variant="caption" color="text.secondary">Category:</Typography> <Typography variant="body2">{v.category || 'general'}</Typography></Grid>
                                                    <Grid size={6}><Typography variant="caption" color="text.secondary">GST:</Typography> <Typography variant="body2">{v.gst_number || '-'}</Typography></Grid>
                                                </Grid>
                                                <Stack direction="row" spacing={1.5}>
                                                    <Button variant="contained" size="small" fullWidth startIcon={<CheckCircleOutlinedIcon fontSize="small" />} onClick={() => handleApproveVendor(v.user_id)}>Approve</Button>
                                                    <Button variant="outlined" color="error" size="small" fullWidth startIcon={<CancelOutlinedIcon fontSize="small" />} onClick={() => handleRejectVendor(v.user_id)}>Reject</Button>
                                                </Stack>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                ))}
                            </Grid>
                        </Box>
                    )}

                    <Typography variant="h6" fontWeight={700}>All Vendors</Typography>
                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead><TableRow>
                                <TableCell>Company</TableCell><TableCell>Contact</TableCell><TableCell>Category</TableCell><TableCell>Status</TableCell><TableCell>Actions</TableCell>
                            </TableRow></TableHead>
                            <TableBody>
                                {vendors.map((v, i) => (
                                    <TableRow key={i} hover>
                                        <TableCell sx={{ fontWeight: 500 }}>{v.company_name}</TableCell>
                                        <TableCell>
                                            {v.contact_person}<br />
                                            <Typography variant="caption" color="text.secondary">{v.email}</Typography>
                                        </TableCell>
                                        <TableCell sx={{ textTransform: 'capitalize' }}>{v.category || 'general'}</TableCell>
                                        <TableCell>
                                            <StatusChip status={v.is_approved ? 'approved' : v.is_rejected ? 'rejected' : 'pending'} />
                                        </TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={1} flexWrap="wrap">
                                                <Button size="small" variant="text" onClick={() => openVendorDetail(v.user_id)}>Details</Button>
                                                <Button size="small" variant="outlined" onClick={() => openVendorForm(v)}>Edit</Button>
                                                {!v.is_approved && !v.is_rejected && (
                                                    <Button size="small" variant="contained" onClick={() => handleApproveVendor(v.user_id)}>Approve</Button>
                                                )}
                                                <Button size="small" color="error" variant="outlined" startIcon={<BlockOutlinedIcon fontSize="small" />} onClick={() => handleDeactivate('vendor', v.user_id)}>Deactivate</Button>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {vendors.length === 0 && (
                                    <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6 }}><Typography color="text.secondary">No vendors registered.</Typography></TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            {/* Vendor Add/Edit */}
            <Dialog open={showVendorForm} onClose={() => setShowVendorForm(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>{editingVendorId ? 'Update Vendor' : 'Add Vendor'}</DialogTitle>
                <DialogContent>
                    <Box component="form" id="vendor-form" onSubmit={handleSaveVendor} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                        <TextField label="Company name" required value={vendorForm.company_name} onChange={(e) => setVendorForm({ ...vendorForm, company_name: e.target.value })} />
                        <TextField label="Contact person" value={vendorForm.contact_person} onChange={(e) => setVendorForm({ ...vendorForm, contact_person: e.target.value })} />
                        <TextField label="Email" type="email" required value={vendorForm.email} onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })} />
                        <TextField label="Phone" value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} />
                        <TextField label="Category" value={vendorForm.category} onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })} placeholder="pharma, equipment, lab…" />
                        <TextField label="GST number" value={vendorForm.gst_number} onChange={(e) => setVendorForm({ ...vendorForm, gst_number: e.target.value })} />
                        {!editingVendorId && (
                            <TextField label="Password" type="password" value={vendorForm.password} onChange={(e) => setVendorForm({ ...vendorForm, password: e.target.value })} />
                        )}
                        {editingVendorId && (
                            <TextField label="New password (optional)" type="password" value={vendorForm.password} onChange={(e) => setVendorForm({ ...vendorForm, password: e.target.value })} />
                        )}
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setShowVendorForm(false)}>Cancel</Button>
                    <Button type="submit" form="vendor-form" variant="contained" disabled={vendorSaving}>{vendorSaving ? 'Saving…' : 'Save'}</Button>
                </DialogActions>
            </Dialog>

            {/* Vendor Detail */}
            <Dialog open={!!showVendorDetail} onClose={() => setShowVendorDetail(null)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Vendor Details</DialogTitle>
                <DialogContent>
                    {showVendorDetail && (
                        <Stack spacing={1.5} sx={{ pt: 1 }}>
                            <Typography variant="h6" fontWeight={700}>{showVendorDetail.company_name}</Typography>
                            <Typography variant="body2"><strong>Contact:</strong> {showVendorDetail.contact_person}</Typography>
                            <Typography variant="body2"><strong>Email:</strong> {showVendorDetail.email}</Typography>
                            <Typography variant="body2"><strong>Phone:</strong> {showVendorDetail.phone || '—'}</Typography>
                            <Typography variant="body2"><strong>Category:</strong> {showVendorDetail.category || 'general'}</Typography>
                            <Typography variant="body2"><strong>GST:</strong> {showVendorDetail.gst_number || '—'}</Typography>
                            <StatusChip status={showVendorDetail.is_approved ? 'approved' : showVendorDetail.is_rejected ? 'rejected' : 'pending'} />
                            {showVendorDetail.rejection_reason && (
                                <Typography variant="body2" color="error.main">Rejection: {showVendorDetail.rejection_reason}</Typography>
                            )}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setShowVendorDetail(null)}>Close</Button>
                    {showVendorDetail && (
                        <Button variant="outlined" onClick={() => { openVendorForm(showVendorDetail); setShowVendorDetail(null); }}>Edit</Button>
                    )}
                </DialogActions>
            </Dialog>

            {/* Add Task Dialog */}
            <Dialog open={showAddTask} onClose={() => setShowAddTask(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Add Task</DialogTitle>
                <DialogContent>
                    <Box component="form" id="add-task-form" onSubmit={handleCreateTask} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                        <TextField
                            label="Task title"
                            required
                            value={taskForm.title}
                            onChange={e => setTaskForm({ ...taskForm, title: e.target.value })}
                        />
                        <TextField
                            label="Description (optional)"
                            multiline
                            minRows={2}
                            value={taskForm.description}
                            onChange={e => setTaskForm({ ...taskForm, description: e.target.value })}
                        />
                        <FormControl fullWidth>
                            <InputLabel>Patient (optional)</InputLabel>
                            <Select
                                label="Patient (optional)"
                                value={taskForm.patient_id}
                                onChange={e => setTaskForm({ ...taskForm, patient_id: e.target.value })}
                            >
                                <MenuItem value="">First available patient</MenuItem>
                                {patients.map(p => (
                                    <MenuItem key={p.user_id} value={p.user_id}>{p.full_name}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <FormControl fullWidth>
                            <InputLabel>Priority</InputLabel>
                            <Select
                                label="Priority"
                                value={taskForm.priority}
                                onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}
                            >
                                <MenuItem value="normal">Normal</MenuItem>
                                <MenuItem value="urgent">Urgent</MenuItem>
                                <MenuItem value="stat">Stat</MenuItem>
                            </Select>
                        </FormControl>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowAddTask(false)}>Cancel</Button>
                    <Button type="submit" form="add-task-form" variant="contained" disabled={taskSaving}>
                        {taskSaving ? 'Saving…' : 'Add Task'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Staff Appraisals Dialog */}
            <Dialog open={showStaffAppraisal} onClose={() => setShowStaffAppraisal(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Staff Appraisals
                    <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
                        {dashboardOverview?.analytics_period_label || 'Last 7 days'} — completed OPD visits per dentist
                    </Typography>
                </DialogTitle>
                <DialogContent dividers>
                    <TableContainer>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Dentist</TableCell>
                                    <TableCell>Specialization</TableCell>
                                    <TableCell align="right">Completed visits</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {(dashboardOverview?.staff_appraisals || []).map((row) => (
                                    <TableRow key={row.user_id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>
                                            {row.full_name}
                                            {row.is_chief_admin && (
                                                <Chip label="Chief" size="small" sx={{ ml: 1, height: 20, fontSize: '10px' }} />
                                            )}
                                        </TableCell>
                                        <TableCell>{row.specialization}</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 700 }}>{row.completed_visits}</TableCell>
                                    </TableRow>
                                ))}
                                {(dashboardOverview?.staff_appraisals || []).length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                                            <Typography color="text.secondary">No clinical staff data for this period.</Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowStaffAppraisal(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Create Doctor Dialog */}
            <Dialog open={showCreateDoctor} onClose={() => setShowCreateDoctor(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Register New Doctor</DialogTitle>
                <DialogContent>
                    <Box component="form" id="create-doctor-form" onSubmit={handleCreateDoctor} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
                        <TextField label="Full Name" required onChange={e => setDoctorForm({ ...doctorForm, full_name: e.target.value })} value={doctorForm.full_name} />
                        <TextField label="Email" type="email" required onChange={e => setDoctorForm({ ...doctorForm, email: e.target.value })} value={doctorForm.email} />
                        <TextField label="Password" type="password" required autoComplete="new-password" onChange={e => setDoctorForm({ ...doctorForm, password: e.target.value })} value={doctorForm.password} />
                        <TextField select label="Specialization" onChange={e => setDoctorForm({ ...doctorForm, specialization: e.target.value })} value={doctorForm.specialization || 'General Dentist'}>
                            {DENTAL_SPECIALIZATIONS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                        </TextField>
                        <TextField label="License Number" onChange={e => setDoctorForm({ ...doctorForm, license_number: e.target.value })} value={doctorForm.license_number} />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowCreateDoctor(false)}>Cancel</Button>
                    <Button type="submit" form="create-doctor-form" variant="contained">Create Account</Button>
                </DialogActions>
            </Dialog>

            {/* Notification */}
            <AppNotification
                open={!!notification}
                message={notification?.message || ''}
                type={notification?.type}
                onClose={() => setNotification(null)}
            />

            {/* Profile Modal */}
            <ProfileModal
                isOpen={showProfile}
                onClose={() => setShowProfile(false)}
                user={{ ...user, role: 'superadmin' }}
                onUpdate={(updatedUser) => setUser(updatedUser)}
            />
        </DashboardLayout>
    );
};

export default SuperAdminDashboard;
