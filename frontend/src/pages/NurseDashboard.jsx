import React, { useState, useEffect, useCallback, useRef, Component } from 'react';

// Error Boundary — catches any crash inside PatientsVitalsModal without blanking the dashboard
class VitalsErrorBoundary extends Component {
    constructor(props) { super(props); this.state = { hasError: false, error: null }; }
    static getDerivedStateFromError(error) { return { hasError: true, error }; }
    componentDidCatch(error, info) { console.error('[VitalsModal crash]', error, info); }
    render() {
        if (this.state.hasError) {
            return (
                <div style={{ padding: 24, textAlign: 'center', color: '#888' }}>
                    <p style={{ fontSize: '2rem' }}><WarningAmberOutlinedIcon sx={{ fontSize: 32 }} /></p>
                    <p>Vitals panel encountered a display error. Please reload and try again.</p>
                    <button onClick={() => this.setState({ hasError: false, error: null })} style={{ marginTop: 8, cursor: 'pointer' }}>Retry</button>
                </div>
            );
        }
        return this.props.children;
    }
}
import { API_BASE, getAuthHeaders, logout, checkConnectionStatus, formatDate, handleAuthError, connectSocket } from '../utils/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import ViewHandoffModal from '../components/ViewHandoffModal';
import PatientsVitalsModal from '../components/PatientsVitalsModal';
import TaskCard from '../components/TaskCard';
import { taskService } from '../services/taskService';
import HandoffFormModal from '../components/HandoffFormModal';
import ProfileModal from '../components/ProfileModal';
import RequestItemModal from '../components/procurement/RequestItemModal';
import PatientEditModal from '../components/PatientEditModal';
import DashboardLayout from '../layout/DashboardLayout';
import AppNotification from '../components/ui/AppNotification';
import StatCard from '../components/ui/StatCard';
import PageHeader from '../components/ui/PageHeader';
import StatusChip from '../components/ui/StatusChip';
import DoctorAvailabilityPanel from '../components/nurse/DoctorAvailabilityPanel';


import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import DeviceThermostatOutlinedIcon from '@mui/icons-material/DeviceThermostatOutlined';
import AirOutlinedIcon from '@mui/icons-material/AirOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActions from '@mui/material/CardActions';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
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
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Divider from '@mui/material/Divider';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import Paper from '@mui/material/Paper';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Alert from '@mui/material/Alert';
import Tooltip from '@mui/material/Tooltip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import SendIcon from '@mui/icons-material/Send';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import RefreshIcon from '@mui/icons-material/Refresh';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import ScheduleIcon from '@mui/icons-material/Schedule';
import SwapHorizOutlinedIcon from '@mui/icons-material/SwapHorizOutlined';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';

const NurseDashboard = () => {
    const [view, setView] = useState('dashboard');
    const viewRef = useRef('dashboard');
    useEffect(() => { viewRef.current = view; }, [view]);

    const [stats, setStats] = useState({});
    const [tasks, setTasks] = useState([]);
    const [nurseStatus, setNurseStatus] = useState('online');
    const [taskFilter, setTaskFilter] = useState('all');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectingTask, setRejectingTask] = useState(null);
    const [showRequestItemModal, setShowRequestItemModal] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [newTasksCount, setNewTasksCount] = useState(0);
    const lastTaskCheckRef = useRef(new Date().toISOString());
    const [patients, setPatients] = useState([]);
    const [handoffs, setHandoffs] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientHistory, setPatientHistory] = useState([]);
    const [selectedHandoff, setSelectedHandoff] = useState(null);
    const [patientsWithVitals, setPatientsWithVitals] = useState([]);

    const [notification, setNotification] = useState(null);
    const [loading, setLoading] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState({ connected: false });
    const [searchQuery, setSearchQuery] = useState('');
    const [user, setUser] = useState({});

    const [showCreatePatient, setShowCreatePatient] = useState(false);
    const [vitalsHistory, setVitalsHistory] = useState([]);

    // Wards
    const [wards, setWards] = useState([]);
    const [selectedWard, setSelectedWard] = useState(null);
    const [wardDetail, setWardDetail] = useState({ ward: {}, patients: [], total_pending: 0 });
    const [wardLoading, setWardLoading] = useState(false);
    const [wardsLoaded, setWardsLoaded] = useState(false);

    // Assignments
    const [assignments, setAssignments] = useState([]);
    const [allNurses, setAllNurses] = useState([]);
    const [allPatientsFlat, setAllPatientsFlat] = useState([]);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [assigningPatient, setAssigningPatient] = useState(null);
    const [assignForm, setAssignForm] = useState({ nurse_id: '', ward_id: '', note: '', create_handoff: false });
    const [assignSubmitting, setAssignSubmitting] = useState(false);
    const [showCreateHandoff, setShowCreateHandoff] = useState(false);
    const [showViewHandoff, setShowViewHandoff] = useState(false);
    const [showPatientsVitals, setShowPatientsVitals] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [showEditPatient, setShowEditPatient] = useState(false);
    const [showVitalsEdit, setShowVitalsEdit] = useState(false);
    const [vitalsForm, setVitalsForm] = useState({ heart_rate: '', blood_pressure: '', temperature: '', oxygen_saturation: '', respiratory_rate: '', note: '' });
    const [vitalsSubmitting, setVitalsSubmitting] = useState(false);
    const [activityLog, setActivityLog] = useState([]);
    const [handoffForm, setHandoffForm] = useState({ patient_id: '', shift: '', transcript: '' });

    const [chatQuestion, setChatQuestion] = useState('');
    const [chatMessages, setChatMessages] = useState([]);
    const [chatLoading, setChatLoading] = useState(false);
    const chatEndRef = useRef(null);

    // Clinical features
    const [briefing, setBriefing] = useState(null);
    const [clinicalFlags, setClinicalFlags] = useState({});
    const [clinicalFlagsSubmitting, setClinicalFlagsSubmitting] = useState(false);
    const [showFlagsEditor, setShowFlagsEditor] = useState(false);
    const [editFlags, setEditFlags] = useState({});
    const [editAcuity, setEditAcuity] = useState('low');

    // Handoff grouped view
    const [handoffView, setHandoffView] = useState('grouped'); // 'grouped' | 'timeline'
    const [handoffPatient, setHandoffPatient] = useState(null);
    const [handoffSearch, setHandoffSearch] = useState('');
    const [handoffNurseFilter, setHandoffNurseFilter] = useState('');
    const [showPatientHandoff, setShowPatientHandoff] = useState(false);
    const [handoffFormPatient, setHandoffFormPatient] = useState(null); // patient for the locked-patient handoff modal

    // Head nurse: task creation
    const [showCreateTask, setShowCreateTask] = useState(false);
    const [taskForm, setTaskForm] = useState({ assigned_to: '', patient_id: '', description: '', priority: 'normal' });
    const [taskFormSubmitting, setTaskFormSubmitting] = useState(false);


    const showNotify = useCallback((msg, type = 'info') => setNotification({ message: msg, type }), []);

    // --- Vital Status Helpers ---
    const VITAL_RANGES = { heart_rate: { min: 60, max: 100 }, temperature: { min: 97, max: 99 }, oxygen_saturation: { min: 95, max: 100 }, respiratory_rate: { min: 12, max: 20 } };

    const isVitalAbnormal = (vitalType, value) => {
        if (!value) return false;
        let numVal = value;
        if (typeof value === 'string') numVal = parseFloat(value.replace(/[^\d.]/g, ''));
        if (vitalType === 'blood_pressure' && typeof value === 'string') {
            const parts = value.split('/');
            if (parts.length === 2) { const s = parseInt(parts[0]), d = parseInt(parts[1]); return s > 140 || s < 90 || d > 90 || d < 60; }
            return false;
        }
        const range = VITAL_RANGES[vitalType];
        if (!range || isNaN(numVal)) return false;
        return numVal < range.min || numVal > range.max;
    };

    const calculateAge = (dateOfBirth) => {
        if (!dateOfBirth) return null;
        try { const dob = new Date(dateOfBirth), today = new Date(); let age = today.getFullYear() - dob.getFullYear(); if (today.getMonth() - dob.getMonth() < 0 || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) age--; return age >= 0 ? age : null; } catch { return null; }
    };

    const renderVitalValue = (val) => {
        if (!val) return '--';
        if (typeof val === 'object') {
            if (!val.value && (val.systolic || val.diastolic)) return `${val.systolic || '?'}/${val.diastolic || '?'} ${val.unit || ''}`.trim();
            const v = val.value || val.val || '--', u = val.unit || '';
            return u ? `${v} ${u}` : v;
        }
        return val;
    };

    // --- Initialize & Polling ---
    useEffect(() => {
        try { const u = JSON.parse(sessionStorage.getItem('user')); if (u && typeof u === 'object') setUser(u); } catch {}
        fetch(`${API_BASE}/nurse/profile`, { headers: getAuthHeaders() })
            .then(r => r.json()).then(d => { if (d.success) { const u = d.user || d.profile; if (u) { setUser(u); sessionStorage.setItem('user', JSON.stringify(u)); } } }).catch(() => {});
        loadDashboardData(); loadTasks(); checkConnection(); connectSocket('nurse'); loadShiftBriefing();
        const interval = setInterval(() => { checkConnection(); refreshData(); }, 5000);
        return () => clearInterval(interval);
    }, []);

    useRealtimeEvents({
        'task_assigned': (data) => { showNotify(` New task: ${data.message || data.description}`, 'info'); loadTasks(); loadDashboardData(); },
        'appointment_status': (data) => { showNotify(` Appointment ${data.status}: ${data.date || ''}`, 'info'); },
        'inventory_updated': (data) => { showNotify(`Inventory ${data.action || 'updated'}: ${data.name || 'item'}`, 'info'); }
    }, null, null, 'nurse');

    const refreshData = () => { loadDashboardData(); loadTasks(); if (viewRef.current === 'patients') loadPatients(); if (viewRef.current === 'handoffs') loadHandoffs(); };
    useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMessages]);

    const checkConnection = async () => { const status = await checkConnectionStatus(); setConnectionStatus(status); };

    const loadDashboardData = async () => { try { const res = await fetch(`${API_BASE}/nurse/stats`, { headers: getAuthHeaders() }); const data = await res.json(); if (data.success) setStats(data.stats); } catch (e) { handleAuthError(e, showNotify); } };
    const loadPatients = async () => { try { const res = await fetch(`${API_BASE}/nurse/patients`, { headers: getAuthHeaders() }); const data = await res.json(); if (data.success) setPatients(data.patients); } catch (e) { handleAuthError(e, showNotify); } };
    const loadHandoffs = async () => {
        const isHN = (() => { try { const u = JSON.parse(sessionStorage.getItem('user')); return u?.role === 'head_nurse'; } catch { return false; } })();
        try {
            const url = isHN ? `${API_BASE}/nurse/handoffs?all=true` : `${API_BASE}/nurse/handoffs`;
            const res = await fetch(url, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setHandoffs(data.handoffs);
        } catch (e) { handleAuthError(e, showNotify); }
    };
    const searchPatients = async () => { if (!searchQuery.trim()) { loadPatients(); return; } try { const res = await fetch(`${API_BASE}/nurse/patients/search?q=${encodeURIComponent(searchQuery)}`, { headers: getAuthHeaders() }); const data = await res.json(); if (data.success) setPatients(data.patients); } catch (e) { handleAuthError(e, showNotify); } };
    const loadPatientsWithVitals = async () => { try { const res = await fetch(`${API_BASE}/nurse/patients/with-vitals`, { headers: getAuthHeaders() }); if (!res.ok) { throw new Error(`HTTP error! status: ${res.status}`); } const data = await res.json(); if (data.success) { // Filter out any null/non-object entries to prevent React child crash
            const safePatients = (Array.isArray(data.patients) ? data.patients : []).filter(p => p != null && typeof p === 'object'); setPatientsWithVitals(safePatients); setShowPatientsVitals(true); } else { showNotify(data.error || 'Failed to load vitals from server', 'error'); } } catch (e) { showNotify('Failed to load vitals: ' + e.message, 'error'); handleAuthError(e, showNotify); } };
    const loadTasks = async () => { try { const data = await taskService.getNurseTasks(); if (data.success) setTasks(data.tasks); } catch {} };
    const handleCompleteTask = async (taskId) => { try { const res = await taskService.updateTaskStatus(taskId, 'completed'); if (res.success) { showNotify('Task marked completed! ', 'success'); setTasks(prev => prev.filter(t => t.task_id !== taskId)); loadDashboardData(); } else showNotify(res.error || 'Failed', 'error'); } catch (e) { showNotify(`Failed: ${e.message}`, 'error'); } };
    const handleRejectTask = async () => { if (!rejectingTask) return; try { const res = await fetch(`${API_BASE}/nurse/tasks/${rejectingTask.task_id || rejectingTask._id}/reject`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ reason: rejectReason || 'No reason provided' }) }); const data = await res.json(); if (data.success) { showNotify(data.message || 'Task rejected', 'success'); setShowRejectModal(false); setRejectingTask(null); setRejectReason(''); loadTasks(); } else showNotify(data.error || 'Failed', 'error'); } catch { showNotify('Error rejecting task', 'error'); } };
    const handleStatusChange = async (newStatus) => { try { const res = await taskService.updateNurseStatus(newStatus); if (res.success) { setNurseStatus(newStatus); showNotify(`Status: ${newStatus.toUpperCase()}`, 'success'); if (res.reassigned_tasks > 0) { showNotify(`️ ${res.reassigned_tasks} tasks reassigned`, 'warning'); loadTasks(); } } else showNotify(res.error, 'error'); } catch { showNotify('Failed to update status', 'error'); } };
    const handleCreatePatient = async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const data = Object.fromEntries(f.entries());
        if (data.allergies && !data.allergy_alert) {
            data.allergy_alert = String(data.allergies).split(',').map(a => a.trim()).filter(Boolean).join(', ');
        }
        delete data.allergies;
        delete data.confirm_password;
        if (data.password !== f.get('confirm_password')) {
            showNotify('Passwords do not match!', 'error');
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/nurse/patients`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(data) });
            const result = await res.json();
            if (result.success) {
                showNotify('Patient created!', 'success');
                setShowCreatePatient(false);
                loadPatients();
                loadDashboardData();
                e.target.reset();
            } else showNotify(result.error, 'error');
        } catch {
            showNotify('Failed to create patient', 'error');
        }
    };
    const handleDeactivatePatient = async (patientId) => { if (!window.confirm('Deactivate this patient record?')) return; try { const res = await fetch(`${API_BASE}/nurse/patients/${patientId}`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ is_active: false }) }); const result = await res.json(); if (result.success) { showNotify('Patient deactivated', 'success'); loadPatients(); loadDashboardData(); } else showNotify(result.error, 'error'); } catch { showNotify('Failed to deactivate', 'error'); } };
    const handleCreateHandoff = async (startData) => { showNotify('Creating handoff...', 'info'); try { const res = await fetch(`${API_BASE}/nurse/handoffs`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(startData) }); const result = await res.json(); if (result.success) { showNotify('Handoff saved!', 'success'); setShowCreateHandoff(false); loadHandoffs(); loadDashboardData(); } else showNotify(result.error, 'error'); } catch { showNotify('Failed to save handoff', 'error'); } };
    const viewPatientDetails = async (patientId) => {
        setLoading(true);
        try {
            const [pRes, hRes, aRes, vRes] = await Promise.all([
                fetch(`${API_BASE}/nurse/patients/${patientId}`, { headers: getAuthHeaders() }),
                fetch(`${API_BASE}/nurse/handoffs?patient_id=${patientId}`, { headers: getAuthHeaders() }),
                fetch(`${API_BASE}/nurse/patients/${patientId}/activity`, { headers: getAuthHeaders() }),
                fetch(`${API_BASE}/nurse/patients/${patientId}/vitals/history`, { headers: getAuthHeaders() }),
            ]);
            const pData = await pRes.json(), hData = await hRes.json(), aData = await aRes.json(), vData = await vRes.json();
            if (pData.success && hData.success) {
                setSelectedPatient(pData.patient);
                setPatientHistory(hData.handoffs.reverse());
                setActivityLog(aData.success ? aData.activity : []);
                setVitalsHistory(vData.success ? vData.vitals_history : []);
                setClinicalFlags(pData.patient?.clinical_flags || {});
                setView('details');
            } else {
                showNotify(pData.error || hData.error || 'Failed to load', 'error');
            }
        } catch { showNotify('Error loading details', 'error'); }
        setLoading(false);
    };

    const handleUpdateVitals = async () => {
        const vitals = {};
        if (vitalsForm.heart_rate) vitals.heart_rate = vitalsForm.heart_rate;
        if (vitalsForm.blood_pressure) vitals.blood_pressure = vitalsForm.blood_pressure;
        if (vitalsForm.temperature) vitals.temperature = vitalsForm.temperature;
        if (vitalsForm.oxygen_saturation) vitals.oxygen_saturation = vitalsForm.oxygen_saturation;
        if (vitalsForm.respiratory_rate) vitals.respiratory_rate = vitalsForm.respiratory_rate;
        if (!Object.keys(vitals).length) { showNotify('Enter at least one vital', 'warning'); return; }
        setVitalsSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/nurse/patients/${selectedPatient.patient_id}/vitals`, {
                method: 'POST', headers: getAuthHeaders(),
                body: JSON.stringify({ vitals, note: vitalsForm.note })
            });
            const data = await res.json();
            if (data.success) {
                showNotify(data.message || 'Vitals updated!', 'success');
                setShowVitalsEdit(false);
                setVitalsForm({ heart_rate: '', blood_pressure: '', temperature: '', oxygen_saturation: '', respiratory_rate: '', note: '' });
                viewPatientDetails(selectedPatient.patient_id);
            } else { showNotify(data.error || 'Failed to save vitals', 'error'); }
        } catch { showNotify('Error saving vitals', 'error'); }
        setVitalsSubmitting(false);
    };

    const loadWards = async () => {
        try {
            const res = await fetch(`${API_BASE}/nurse/wards`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setWards(data.wards);
        } catch (e) { handleAuthError(e, showNotify); }
        finally { setWardsLoaded(true); }
    };

    const openWard = async (wardId) => {
        setWardLoading(true);
        setSelectedWard(wardId);
        try {
            const res = await fetch(`${API_BASE}/nurse/wards/${wardId}/patients`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setWardDetail({ ward: data.ward, patients: data.patients, total_pending: data.total_pending });
            else showNotify(data.error || 'Failed to load ward', 'error');
        } catch { showNotify('Error loading ward', 'error'); }
        setWardLoading(false);
        setView('ward-detail');
    };

    const loadAssignments = async () => {
        try {
            const [aRes, nRes, pRes] = await Promise.all([
                fetch(`${API_BASE}/nurse/assignments`, { headers: getAuthHeaders() }),
                fetch(`${API_BASE}/nurse/list`, { headers: getAuthHeaders() }),
                fetch(`${API_BASE}/nurse/patients`, { headers: getAuthHeaders() }),
            ]);
            const aData = await aRes.json(), nData = await nRes.json(), pData = await pRes.json();
            if (aData.success) setAssignments(aData.assignments);
            if (nData.success) setAllNurses(nData.nurses);
            if (pData.success) setAllPatientsFlat(pData.patients);
        } catch (e) { handleAuthError(e, showNotify); }
    };

    const handleAssignSubmit = async () => {
        if (!assignForm.nurse_id) { showNotify('Select a nurse', 'warning'); return; }
        const patientId = assigningPatient?.patient_id || assignForm.patient_id;
        if (!patientId) { showNotify('Select a patient', 'warning'); return; }
        setAssignSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/nurse/assignments`, {
                method: 'POST', headers: getAuthHeaders(),
                body: JSON.stringify({ patient_id: patientId, ...assignForm })
            });
            const data = await res.json();
            if (data.success) {
                showNotify(data.message, 'success');
                setShowAssignModal(false);
                setAssignForm({ nurse_id: '', ward_id: '', note: '', create_handoff: false });
                loadAssignments();
                if (selectedWard) openWard(selectedWard);
            } else showNotify(data.error || 'Assignment failed', 'error');
        } catch { showNotify('Error saving assignment', 'error'); }
        setAssignSubmitting(false);
    };

    const viewHandoff = async (handoffId) => { try { const res = await fetch(`${API_BASE}/nurse/handoffs/${handoffId}`, { headers: getAuthHeaders() }); const data = await res.json(); if (data.success) { setSelectedHandoff(data.handoff); setShowViewHandoff(true); } else showNotify(data.error || 'Failed to load', 'error'); } catch { showNotify('Error loading handoff', 'error'); } };
    const handleChatSubmit = async (e) => { e.preventDefault(); if (!chatQuestion.trim()) return; const q = chatQuestion; setChatMessages(prev => [...prev, { type: 'user', text: q }]); setChatQuestion(''); setChatLoading(true); try { const res = await fetch(`${API_BASE}/nurse/chatbot/all-patients`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify({ question: q }) }); const data = await res.json(); setChatMessages(prev => [...prev, { type: 'bot', text: data.success ? data.answer : data.error }]); } catch { setChatMessages(prev => [...prev, { type: 'bot', text: 'Error getting response' }]); } setChatLoading(false); };


    const handleViewChange = (newView) => {
        setView(newView);
        if (newView === 'dashboard') loadDashboardData();
        else if (newView === 'patients') loadPatients();
        else if (newView === 'handoffs') { loadHandoffs(); setHandoffView('grouped'); setHandoffPatient(null); setHandoffSearch(''); setHandoffNurseFilter(''); }
        else if (newView === 'wards') setView('dashboard');
        else if (newView === 'assignments') loadAssignments();
        else if (newView === 'nurses') loadAssignments();
    };

    const isHeadNurse = user?.role === 'head_nurse';

    const sidebarGroups = isHeadNurse ? [
        {
            label: 'Navigation',
            items: [
                { id: 'dashboard',   icon: <DashboardOutlinedIcon fontSize="small" />,   label: 'Dashboard' },
                { id: 'patients',    icon: <PeopleOutlinedIcon fontSize="small" />,       label: 'All Patients' },
                { id: 'nurses',      icon: <PersonOutlineOutlinedIcon fontSize="small" />, label: 'Assistants' },
                { id: 'assignments', icon: <SwapHorizOutlinedIcon fontSize="small" />,    label: 'Assignments' },
                { id: 'doctors',     icon: <MedicalServicesOutlinedIcon fontSize="small" />, label: 'Doctor Availability' },
            ]
        },
        {
            label: 'Quick Actions',
            items: [
                { id: '_request', icon: <Inventory2OutlinedIcon fontSize="small" />,  label: 'Request Supply' },
            ]
        }
    ] : [
        {
            label: 'Navigation',
            items: [
                { id: 'dashboard', icon: <DashboardOutlinedIcon fontSize="small" />,  label: 'Dashboard' },
                { id: 'patients',  icon: <PeopleOutlinedIcon fontSize="small" />,     label: 'My Patients' },
                { id: 'doctors',   icon: <MedicalServicesOutlinedIcon fontSize="small" />, label: 'Doctor Availability' },
            ]
        },
        {
            label: 'Quick Actions',
            items: [
                { id: '_request', icon: <Inventory2OutlinedIcon fontSize="small" />,  label: 'Request Supply' },
            ]
        }
    ];

    const handleSidebarSelect = (id) => {
        if (id === '_vitals') { loadPatientsWithVitals(); return; }
        if (id === '_request') { setShowRequestItemModal(true); return; }
        handleViewChange(id);
    };

    // --- Connection status indicator ---
    const connectionIndicator = (
        <Chip
            size="small"
            label={connectionStatus.connected ? 'ONLINE' : 'OFFLINE'}
            color={connectionStatus.connected ? 'success' : 'error'}
            variant="outlined"
            sx={{ fontWeight: 700, fontSize: '0.65rem', letterSpacing: '0.05em' }}
        />
    );

    // --- Vital style helper ---
    const getVitalStyle = (k) => {
        const l = k.toLowerCase();
        if (l.includes('heart') || l.includes('pulse') || l.includes('hr')) return { icon: <FavoriteBorderOutlinedIcon fontSize="small" />, color: 'error.main', bg: 'rgba(255,77,79,0.08)' };
        if (l.includes('pressure') || l.includes('bp')) return { icon: <WaterDropOutlinedIcon fontSize="small" />, color: 'secondary.main', bg: 'rgba(114,46,209,0.08)' };
        if (l.includes('temp')) return { icon: <DeviceThermostatOutlinedIcon fontSize="small" />, color: 'warning.main', bg: 'rgba(255,152,0,0.08)' };
        if (l.includes('oxygen') || l.includes('spo2')) return { icon: <AirOutlinedIcon fontSize="small" />, color: 'info.main', bg: 'rgba(3,169,244,0.08)' };
        if (l.includes('respiratory') || l.includes('resp')) return { icon: <AutoFixHighOutlinedIcon fontSize="small" />, color: 'primary.main', bg: 'rgba(24,144,255,0.08)' };
        return { icon: <MonitorHeartOutlinedIcon fontSize="small" />, color: 'text.secondary', bg: 'action.hover' };
    };

    // ── NEWS Score (National Early Warning Score 2) ──────────────────────────
    const computeNEWS = (vitals) => {
        if (!vitals) return null;
        let score = 0;
        const rr = parseFloat(vitals.respiratory_rate);
        if (!isNaN(rr)) {
            if (rr <= 8 || rr >= 25) score += 3;
            else if (rr >= 21) score += 2;
            else if (rr >= 9 && rr <= 11) score += 1;
        }
        const spo2 = parseFloat(vitals.oxygen_saturation);
        if (!isNaN(spo2)) {
            if (spo2 <= 91) score += 3;
            else if (spo2 <= 93) score += 2;
            else if (spo2 <= 95) score += 1;
        }
        const sbp = parseFloat(String(vitals.blood_pressure || '').split('/')[0]);
        if (!isNaN(sbp)) {
            if (sbp <= 90 || sbp >= 220) score += 3;
            else if (sbp <= 100) score += 2;
            else if (sbp <= 110) score += 1;
        }
        const hr = parseFloat(vitals.heart_rate);
        if (!isNaN(hr)) {
            if (hr <= 40 || hr >= 131) score += 3;
            else if (hr >= 111) score += 2;
            else if (hr <= 50 || (hr >= 91 && hr <= 110)) score += 1;
        }
        const temp = parseFloat(vitals.temperature);
        if (!isNaN(temp)) {
            if (temp <= 35.0) score += 3;
            else if (temp <= 36.0) score += 1;
            else if (temp >= 39.1) score += 2;
            else if (temp >= 38.1) score += 1;
        }
        return score;
    };

    const getAcuityFromNEWS = (score) => {
        if (score === null || score === undefined) return null;
        if (score >= 7) return 'critical';
        if (score >= 5) return 'high';
        if (score >= 1) return 'medium';
        return 'low';
    };

    const ACUITY_CONFIG = {
        critical: { color: 'error',   label: 'CRITICAL', bg: 'rgba(245,34,45,0.12)'  },
        high:     { color: 'warning', label: 'HIGH',     bg: 'rgba(250,140,22,0.12)' },
        medium:   { color: 'info',    label: 'MEDIUM',   bg: 'rgba(24,144,255,0.12)' },
        low:      { color: 'success', label: 'LOW',      bg: 'rgba(82,196,26,0.12)'  },
    };

    const getTrend = (curr, prev) => {
        const a = parseFloat(String(curr || '').split('/')[0]);
        const b = parseFloat(String(prev || '').split('/')[0]);
        if (isNaN(a) || isNaN(b) || Math.abs(a - b) < 0.5) return '→';
        return a > b ? '↑' : '↓';
    };

    const FLAG_DEFS = [
        { key: 'fall_risk',           label: 'Fall Risk',           icon: '⚠️' },
        { key: 'pressure_ulcer_risk', label: 'Pressure Ulcer Risk', icon: '🩹' },
        { key: 'sundowning_risk',     label: 'Sundowning Risk',     icon: '🌙' },
        { key: 'icu_delirium',        label: 'ICU Delirium',        icon: '🧠' },
        { key: 'isolation',           label: 'Isolation',           icon: '🦠' },
        { key: 'nil_by_mouth',        label: 'Nil by Mouth',        icon: '🚫' },
    ];

    // ── Clinical loaders ──────────────────────────────────────────────────────
    const loadShiftBriefing = async () => {
        try {
            const res = await fetch(`${API_BASE}/nurse/shift-briefing`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setBriefing(data.briefing);
        } catch {}
    };

    const loadClinicalFlags = async (patientId) => {
        try {
            const res = await fetch(`${API_BASE}/nurse/patients/${patientId}/clinical-flags`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setClinicalFlags(data.flags || {});
        } catch {}
    };

    const acknowledgeHandoff = async (handoffId, onSuccess) => {
        try {
            const res = await fetch(`${API_BASE}/nurse/handoffs/${handoffId}`, {
                method: 'PATCH', headers: getAuthHeaders(),
                body: JSON.stringify({ status: 'completed', acknowledged_by: user?.full_name || 'Nurse' })
            });
            const data = await res.json();
            if (data.success) { showNotify('Handoff acknowledged ✓', 'success'); if (onSuccess) onSuccess(data.handoff); }
            else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error acknowledging handoff', 'error'); }
    };

    const handleCreateTask = async () => {
        if (!taskForm.assigned_to || !taskForm.description.trim()) { showNotify('Select a nurse and enter a description', 'warning'); return; }
        setTaskFormSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/nurse/tasks/create`, {
                method: 'POST', headers: getAuthHeaders(),
                body: JSON.stringify(taskForm)
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Task assigned!', 'success');
                setShowCreateTask(false);
                setTaskForm({ assigned_to: '', patient_id: '', description: '', priority: 'normal' });
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error assigning task', 'error'); }
        setTaskFormSubmitting(false);
    };

    const saveClinicalFlags = async (patientId, flags, acuity) => {
        setClinicalFlagsSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/nurse/patients/${patientId}/clinical-flags`, {
                method: 'PUT', headers: getAuthHeaders(),
                body: JSON.stringify({ flags, acuity_level: acuity })
            });
            const data = await res.json();
            if (data.success) { showNotify('Clinical flags updated', 'success'); setShowFlagsEditor(false); }
            else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error saving flags', 'error'); }
        setClinicalFlagsSubmitting(false);
    };

    return (
        <DashboardLayout
            title="Nurse Station"
            sidebarGroups={sidebarGroups}
            activeView={view}
            onViewChange={handleSidebarSelect}
            user={{ ...user, role: user?.role || 'nurse' }}
            onLogout={logout}
            onProfileClick={() => setShowProfile(true)}
            headerActions={connectionIndicator}
        >
            {/* ─── Dashboard View (Chat + Stats) ─── */}
            {view === 'dashboard' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 130px)', position: 'relative' }}>
                    {/* Chat Area */}
                    <Box sx={{ flex: 1, overflowY: 'auto', pb: 14 }}>
                        {chatMessages.length === 0 ? (
                            <Stack spacing={4} alignItems="center" justifyContent="center" sx={{ minHeight: '60vh', textAlign: 'center' }}>
                                <Box>
                                    <Typography variant="h3" fontWeight={700} sx={{ background: 'linear-gradient(135deg, #1890ff, #096dd9)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                                        Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}, {user?.full_name?.split(' ')[0] || 'Nurse'}.
                                    </Typography>
                                    <Typography color="text.secondary" variant="h6">Here's your shift overview.</Typography>
                                </Box>

                                {/* Tasks Section */}
                                <Card sx={{ width: '100%', maxWidth: 900 }}>
                                    <CardContent>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                            <Typography variant="h6" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><AssignmentOutlinedIcon /> Upcoming Tasks ({tasks.length})</Typography>
                                            <Button size="small" startIcon={<RefreshIcon />} onClick={loadTasks}>Refresh</Button>
                                        </Box>
                                        <Grid container spacing={2} sx={{ maxHeight: 320, overflowY: 'auto' }}>
                                            {tasks.length === 0 ? (
                                                <Grid size={12}><Box sx={{ py: 6, textAlign: 'center' }}><CheckCircleOutlinedIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} /><Typography color="text.secondary">All caught up!</Typography></Box></Grid>
                                            ) : tasks.map((task, i) => (
                                                <Grid size={{ xs: 12, md: 6 }} key={`${task.task_id || task._id}-${i}`}>
                                                    <TaskCard task={task} onComplete={handleCompleteTask} />
                                                </Grid>
                                            ))}
                                        </Grid>
                                    </CardContent>
                                </Card>

                                {/* ── Shift Briefing Panel ── */}
                                {briefing && (
                                    <Box sx={{ width: '100%', maxWidth: 900 }}>
                                        <Card sx={{ border: '1px solid', borderColor: briefing.my_urgent_tasks > 0 ? 'error.main' : 'divider' }}>
                                            <CardContent sx={{ pb: '12px !important' }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                                    <Typography variant="subtitle1" fontWeight={800} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <NotificationsActiveOutlinedIcon color={briefing.my_urgent_tasks > 0 ? 'error' : 'primary'} fontSize="small" />
                                                        {briefing.current_shift} Shift Briefing
                                                    </Typography>
                                                    <Stack direction="row" spacing={1}>
                                                        <Chip label={`${briefing.nurse_ratio.nurses} nurses / ${briefing.nurse_ratio.patients} patients`} size="small" variant="outlined" />
                                                        <Chip label={`${briefing.my_pending_tasks} tasks pending`} size="small" color={briefing.my_urgent_tasks > 0 ? 'error' : 'default'} variant={briefing.my_urgent_tasks > 0 ? 'filled' : 'outlined'} />
                                                    </Stack>
                                                </Box>
                                                {briefing.high_acuity_patients.length > 0 && (
                                                    <Box>
                                                        <Typography variant="caption" fontWeight={700} color="error.main" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                            ⚠ {briefing.high_acuity_patients.length} HIGH-ACUITY PATIENTS REQUIRE ATTENTION
                                                        </Typography>
                                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                                                            {briefing.high_acuity_patients.map(p => (
                                                                <Chip key={p.patient_id}
                                                                    label={`${p.patient_name} · ${(p.acuity_level || '').toUpperCase()}`}
                                                                    size="small"
                                                                    color={p.acuity_level === 'critical' ? 'error' : 'warning'}
                                                                    variant="filled"
                                                                    onClick={() => viewPatientDetails(p.patient_id)}
                                                                    sx={{ cursor: 'pointer' }}
                                                                />
                                                            ))}
                                                        </Stack>
                                                    </Box>
                                                )}
                                                {briefing.high_acuity_patients.length === 0 && (
                                                    <Typography variant="caption" color="success.main" fontWeight={600}>✓ No high-acuity patients flagged this shift.</Typography>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </Box>
                                )}

                                {/* Quick Stats */}
                                <Grid container spacing={2.5} sx={{ maxWidth: 900 }}>
                                    <Grid size={{ xs: 12, md: 4 }}><StatCard title="Total Patients" value={stats.total_patients || 0} icon={<PeopleOutlinedIcon sx={{ fontSize: 32 }} />} onClick={() => handleViewChange('patients')} /></Grid>
                                    <Grid size={{ xs: 12, md: 4 }}><StatCard title="Total Handoffs" value={stats.total_handoffs || 0} icon={<AssignmentOutlinedIcon sx={{ fontSize: 32 }} />} onClick={() => handleViewChange('handoffs')} /></Grid>
                                    <Grid size={{ xs: 12, md: 4 }}><StatCard title="Active Monitoring" value={stats.active_patients || 0} icon={<MonitorHeartOutlinedIcon sx={{ fontSize: 32 }} />} onClick={loadPatientsWithVitals} /></Grid>
                                </Grid>

                                {/* AI Suggestions */}
                                <Box sx={{ width: '100%', maxWidth: 900 }}>
                                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 0.5 }}><SmartToyOutlinedIcon fontSize="small" /> AI Suggestions</Typography>
                                    <Grid container spacing={1.5}>
                                        {[
                                            { icon: <WarningAmberOutlinedIcon fontSize="small" />, text: 'Abnormal vitals check' },
                                            { icon: <AssignmentOutlinedIcon fontSize="small" />, text: 'Summarize recent handoffs' },
                                            { icon: <MedicationOutlinedIcon fontSize="small" />, text: 'Medication review' },
                                            { icon: <PeopleOutlinedIcon fontSize="small" />, text: 'Patient census overview' }
                                        ].map((s, i) => (
                                            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
                                                <Card variant="outlined" sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main', boxShadow: 2 }, transition: 'all 0.2s' }} onClick={() => setChatQuestion(s.text)}>
                                                    <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5 }}>
                                                        <Box sx={{ fontSize: '1.3rem', display: 'flex', alignItems: 'center' }}>{s.icon}</Box>
                                                        <Typography variant="body2">{s.text}</Typography>
                                                    </CardContent>
                                                </Card>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </Box>

                                {/* Quick Actions */}
                                <Stack direction="row" spacing={2}>
                                    <Button variant="outlined" startIcon={<AssignmentOutlinedIcon />} onClick={() => { loadPatients(); setShowCreateHandoff(true); }}>Record Handoff</Button>
                                    <Button variant="outlined" startIcon={<MonitorHeartOutlinedIcon />} onClick={loadPatientsWithVitals}>View All Vitals</Button>
                                </Stack>
                            </Stack>
                        ) : (
                            <Box sx={{ maxWidth: 720, mx: 'auto', pb: 4 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'flex-end', position: 'sticky', top: 0, zIndex: 10, pt: 1 }}>
                                    <IconButton size="small" onClick={() => setChatMessages([])} sx={{ bgcolor: 'background.paper', boxShadow: 1, '&:hover': { color: 'error.main' } }}><CloseIcon fontSize="small" /></IconButton>
                                </Box>
                                <Stack spacing={2.5}>
                                    {chatMessages.map((msg, idx) => (
                                        <Box key={idx} sx={{ display: 'flex', flexDirection: msg.type === 'user' ? 'row-reverse' : 'row', gap: 1.5, alignItems: 'flex-start' }}>
                                            <Box sx={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '1rem', bgcolor: msg.type === 'bot' ? 'primary.main' : 'action.hover', color: msg.type === 'bot' ? '#fff' : 'text.secondary' }}>
                                                {msg.type === 'bot' ? <SmartToyOutlinedIcon fontSize="small" /> : (user?.full_name || 'U')[0].toUpperCase()}
                                            </Box>
                                            <Card sx={{ maxWidth: '85%', bgcolor: msg.type === 'user' ? 'primary.main' : 'background.paper', color: msg.type === 'user' ? '#fff' : 'text.primary', borderRadius: msg.type === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px' }}>
                                                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{msg.text}</Typography>
                                                </CardContent>
                                            </Card>
                                        </Box>
                                    ))}
                                    {chatLoading && (
                                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                            <Box sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><SmartToyOutlinedIcon fontSize="small" /></Box>
                                            <Card><CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}><CircularProgress size={18} /></CardContent></Card>
                                        </Box>
                                    )}
                                    <div ref={chatEndRef} />
                                </Stack>
                            </Box>
                        )}
                    </Box>

                    {/* Chat Input */}
                    <Box sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 720, px: 2, zIndex: 20 }}>
                        <Box component="form" onSubmit={handleChatSubmit} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, bgcolor: 'background.paper', borderRadius: 3, boxShadow: 6, border: 1, borderColor: 'divider' }}>
                            <TextField
                                fullWidth size="small" value={chatQuestion} onChange={(e) => setChatQuestion(e.target.value)}
                                placeholder="Ask about vitals, summarize handoffs, draft a note..."
                                sx={{ '& .MuiOutlinedInput-notchedOutline': { border: 'none' } }}
                            />
                            <IconButton type="submit" disabled={chatLoading || !chatQuestion.trim()} color="primary" sx={{ bgcolor: 'primary.main', color: '#fff', '&:hover': { bgcolor: 'primary.dark' }, '&:disabled': { opacity: 0.4 } }}>
                                <SendIcon fontSize="small" />
                            </IconButton>
                        </Box>
                        <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 0.5, opacity: 0.7 }}>
                            AI assistance can make mistakes. Verify clinical details.
                        </Typography>
                    </Box>
                </Box>
            )}

            {/* ─── Patients View ─── */}
            {view === 'patients' && (
                <Stack spacing={3}>
                    <PageHeader title="Patients Directory" subtitle="View patient records and history" />
                    <TextField
                        fullWidth placeholder="Search by name, ID, or room number..." value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && searchPatients()}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                            endAdornment: searchQuery ? <InputAdornment position="end"><IconButton size="small" onClick={() => { setSearchQuery(''); loadPatients(); }}><CloseIcon fontSize="small" /></IconButton></InputAdornment> : null
                        }}
                    />
                    <Grid container spacing={2.5}>
                        {patients.length === 0 ? (
                            <Grid item xs={12}><Box sx={{ textAlign: 'center', py: 10, border: '2px dashed', borderColor: 'divider', borderRadius: 3 }}><PersonOutlineOutlinedIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} /><Typography variant="h6" color="text.secondary">No patients found</Typography></Box></Grid>
                        ) : patients.map(p => (
                            <Grid item key={p.patient_id}>
                                {(() => {
                                    const newsScore = computeNEWS(p.latest_vitals);
                                    const acuity = p.acuity_level || getAcuityFromNEWS(newsScore) || 'low';
                                    const acuityCfg = ACUITY_CONFIG[acuity] || ACUITY_CONFIG.low;
                                    return (
                                    <Card sx={{ width: 272, display: 'flex', flexDirection: 'column', cursor: 'pointer', border: '1px solid', borderColor: acuity === 'critical' ? 'error.main' : acuity === 'high' ? 'warning.main' : 'divider', '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' }, transition: 'all 0.2s' }} onClick={() => viewPatientDetails(p.patient_id)}>
                                    <CardContent sx={{ display: 'flex', flexDirection: 'column', flex: 1, pb: '8px !important' }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography variant="subtitle1" fontWeight={700} noWrap sx={{ color: 'primary.main' }}>{p.patient_name || p.name}</Typography>
                                                <Chip label={p.patient_id} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.65rem', mt: 0.5 }} />
                                            </Box>
                                            <Stack spacing={0.5} alignItems="flex-end" sx={{ flexShrink: 0, ml: 1 }}>
                                                {p.room_number ? <Chip label={`Rm ${p.room_number}`} color="primary" size="small" variant="outlined" /> : <Chip label="No Room" size="small" />}
                                                <Chip label={acuityCfg.label} size="small" color={acuityCfg.color} variant="filled" sx={{ fontSize: '0.6rem', height: 18 }} />
                                                {newsScore !== null && <Chip label={`NEWS ${newsScore}`} size="small" variant="outlined" color={newsScore >= 5 ? 'error' : newsScore >= 1 ? 'warning' : 'success'} sx={{ fontSize: '0.6rem', height: 18 }} />}
                                            </Stack>
                                        </Box>
                                        <Stack spacing={0.4} sx={{ mb: 1 }}>
                                            <Typography variant="body2" color="text.secondary"><CalendarTodayOutlinedIcon sx={{ fontSize: 12, mr: 0.5, verticalAlign: 'middle' }} />{formatDate(p.date_of_birth)}{calculateAge(p.date_of_birth) !== null && <Typography component="span" variant="body2" color="primary.main" fontWeight={700}> ({calculateAge(p.date_of_birth)} yrs)</Typography>}</Typography>
                                            <Typography variant="body2" color="text.secondary" noWrap><MedicationOutlinedIcon sx={{ fontSize: 12, mr: 0.5, verticalAlign: 'middle' }} />{p.diagnosis || 'No Diagnosis'}</Typography>
                                        </Stack>
                                        {/* Latest vitals compact strip */}
                                        {p.latest_vitals && Object.values(p.latest_vitals).some(Boolean) && (
                                            <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                                                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                                    {p.latest_vitals.heart_rate && <Chip size="small" icon={<FavoriteBorderOutlinedIcon />} label={renderVitalValue(p.latest_vitals.heart_rate)} color="error" variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />}
                                                    {p.latest_vitals.blood_pressure && <Chip size="small" icon={<WaterDropOutlinedIcon />} label={renderVitalValue(p.latest_vitals.blood_pressure)} color="secondary" variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />}
                                                    {p.latest_vitals.temperature && <Chip size="small" icon={<DeviceThermostatOutlinedIcon />} label={renderVitalValue(p.latest_vitals.temperature)} color="warning" variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />}
                                                    {p.latest_vitals.oxygen_saturation && <Chip size="small" icon={<AirOutlinedIcon />} label={renderVitalValue(p.latest_vitals.oxygen_saturation)} color="info" variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />}
                                                </Stack>
                                            </Box>
                                        )}
                                    </CardContent>
                                    <CardActions sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 1 }}>
                                        <Button size="small" fullWidth variant="outlined">View Details</Button>
                                    </CardActions>
                                </Card>
                                    );
                                })()}
                            </Grid>
                        ))}
                    </Grid>
                </Stack>
            )}

            {/* ─── Wards View ─── */}
            {view === 'wards' && (
                <Stack spacing={3}>
                    <PageHeader title="Wards" subtitle="Patient distribution across hospital wards" />
                    <Grid container spacing={2.5}>
                        {!wardsLoaded ? (
                            <Grid size={12}><Box sx={{ textAlign: 'center', py: 8 }}><CircularProgress /></Box></Grid>
                        ) : wards.length === 0 ? (
                            <Grid size={12}><Alert severity="info" variant="outlined">No active wards found. Wards are created by the manager in Ward Management.</Alert></Grid>
                        ) : wards.map(w => (
                            <Grid key={w.ward_id} size={{ xs: 12, sm: 6, md: 4 }}>
                                <Card
                                    sx={{ cursor: 'pointer', border: '1px solid', borderColor: w.pending_tasks > 0 ? 'warning.main' : 'divider',
                                        position: 'relative', overflow: 'visible',
                                        '&:hover': { boxShadow: 6, transform: 'translateY(-3px)' }, transition: 'all 0.2s' }}
                                    onClick={() => openWard(w.ward_id)}
                                >
                                    {w.pending_tasks > 0 && (
                                        <Box sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'warning.main', color: '#fff',
                                            borderRadius: '50%', width: 26, height: 26, display: 'flex', alignItems: 'center',
                                            justifyContent: 'center', fontSize: '0.72rem', fontWeight: 700, boxShadow: 3, zIndex: 1 }}>
                                            {w.pending_tasks}
                                        </Box>
                                    )}
                                    <CardContent>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                                            <Box sx={{ width: 44, height: 44, borderRadius: 2, display: 'flex', alignItems: 'center',
                                                justifyContent: 'center', bgcolor: w.color + '18', flexShrink: 0 }}>
                                                <MeetingRoomOutlinedIcon sx={{ color: w.color, fontSize: 22 }} />
                                            </Box>
                                            <Box>
                                                <Typography variant="subtitle1" fontWeight={700}>{w.name}</Typography>
                                                <Typography variant="caption" color="text.secondary">Floor {w.floor} · Rooms {w.room_range}</Typography>
                                            </Box>
                                        </Box>
                                        <Grid container spacing={1.5}>
                                            <Grid size={4}>
                                                <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'action.hover', borderRadius: 1.5 }}>
                                                    <Typography variant="h5" fontWeight={800} color="primary.main">{w.patient_count}</Typography>
                                                    <Typography variant="caption" color="text.secondary">Patients</Typography>
                                                </Box>
                                            </Grid>
                                            <Grid size={4}>
                                                <Box sx={{ textAlign: 'center', p: 1, bgcolor: w.pending_tasks > 0 ? 'warning.50' : 'action.hover', borderRadius: 1.5 }}>
                                                    <Typography variant="h5" fontWeight={800} color={w.pending_tasks > 0 ? 'warning.main' : 'text.secondary'}>{w.pending_tasks}</Typography>
                                                    <Typography variant="caption" color="text.secondary">Pending</Typography>
                                                </Box>
                                            </Grid>
                                            <Grid size={4}>
                                                <Box sx={{ textAlign: 'center', p: 1, bgcolor: 'action.hover', borderRadius: 1.5 }}>
                                                    <Typography variant="h5" fontWeight={800} color="success.main">{w.nurse_count}</Typography>
                                                    <Typography variant="caption" color="text.secondary">Nurses</Typography>
                                                </Box>
                                            </Grid>
                                        </Grid>
                                        <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Chip label={`Cap: ${w.capacity}`} size="small" variant="outlined" />
                                            <Chip label={w.type} size="small"
                                                color={w.type === 'critical' ? 'error' : w.type === 'emergency' ? 'warning' : 'default'}
                                                variant={w.type === 'general' ? 'outlined' : 'filled'} />
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </Stack>
            )}

            {/* ─── Ward Detail View ─── */}
            {view === 'ward-detail' && (
                <Stack spacing={3}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                        <Button startIcon={<ArrowBackIcon />} onClick={() => { setView('wards'); loadWards(); }} sx={{ color: 'text.secondary' }}>Back to Wards</Button>
                        <Typography variant="h5" fontWeight={700}>{wardDetail.ward?.name || 'Ward'}</Typography>
                        <Chip label={`Floor ${wardDetail.ward?.floor}`} size="small" variant="outlined" />
                        <Chip label={`Rooms ${wardDetail.ward?.room_range}`} size="small" variant="outlined" />
                        {wardDetail.total_pending > 0 && (
                            <Chip icon={<NotificationsActiveOutlinedIcon />} label={`${wardDetail.total_pending} pending tasks`} color="warning" size="small" />
                        )}
                    </Box>

                    {wardLoading ? (
                        <Box sx={{ textAlign: 'center', py: 8 }}><CircularProgress /></Box>
                    ) : wardDetail.patients.length === 0 ? (
                        <Alert severity="info" variant="outlined">No patients currently in this ward.</Alert>
                    ) : (
                        <Grid container spacing={2.5}>
                            {wardDetail.patients.map(p => (
                                <Grid key={p.patient_id} size={{ xs: 12, sm: 6, md: 4 }}>
                                    <Card sx={{ border: '1px solid', borderColor: p.pending_task_count > 0 ? 'warning.main' : 'divider',
                                        position: 'relative', overflow: 'visible',
                                        '&:hover': { boxShadow: 4 }, transition: 'all 0.2s' }}>
                                        {p.pending_task_count > 0 && (
                                            <Box sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'warning.main', color: '#fff',
                                                borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center',
                                                justifyContent: 'center', fontSize: '0.68rem', fontWeight: 700, zIndex: 1 }}>
                                                {p.pending_task_count}
                                            </Box>
                                        )}
                                        <CardContent sx={{ pb: '12px !important' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography variant="subtitle2" fontWeight={700} noWrap
                                                        sx={{ cursor: 'pointer', color: 'primary.main' }}
                                                        onClick={() => viewPatientDetails(p.patient_id)}>
                                                        {p.patient_name}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">{p.patient_id}</Typography>
                                                </Box>
                                                <Chip label={`Rm ${p.room_number || '—'}`} size="small" variant="outlined" sx={{ ml: 1, flexShrink: 0 }} />
                                            </Box>
                                            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mb: 1 }}>{p.diagnosis || 'No diagnosis'}</Typography>

                                            {/* Assigned nurse */}
                                            <Box sx={{ mb: 1 }}>
                                                {p.assigned_nurse ? (
                                                    <Chip icon={<PersonOutlineOutlinedIcon />} label={p.assigned_nurse.nurse_name} size="small" color="primary" variant="outlined" />
                                                ) : (
                                                    <Chip label="Unassigned" size="small" color="warning" variant="outlined" />
                                                )}
                                            </Box>

                                            {/* Latest vitals strip */}
                                            {p.latest_vitals && Object.values(p.latest_vitals).some(Boolean) && (
                                                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                                                    {p.latest_vitals.heart_rate && <Chip size="small" icon={<FavoriteBorderOutlinedIcon />} label={renderVitalValue(p.latest_vitals.heart_rate)} color="error" variant="outlined" sx={{ height: 20, fontSize: '0.6rem' }} />}
                                                    {p.latest_vitals.blood_pressure && <Chip size="small" icon={<WaterDropOutlinedIcon />} label={renderVitalValue(p.latest_vitals.blood_pressure)} color="secondary" variant="outlined" sx={{ height: 20, fontSize: '0.6rem' }} />}
                                                    {p.latest_vitals.temperature && <Chip size="small" icon={<DeviceThermostatOutlinedIcon />} label={renderVitalValue(p.latest_vitals.temperature)} color="warning" variant="outlined" sx={{ height: 20, fontSize: '0.6rem' }} />}
                                                </Stack>
                                            )}

                                            {/* Pending tasks */}
                                            {p.pending_tasks.length > 0 && (
                                                <Box sx={{ mt: 1, p: 1, bgcolor: 'warning.50', borderRadius: 1, border: '1px solid', borderColor: 'warning.200' }}>
                                                    <Typography variant="caption" fontWeight={700} color="warning.dark" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                                                        <NotificationsActiveOutlinedIcon sx={{ fontSize: 12 }} /> Pending Tasks
                                                    </Typography>
                                                    <Stack spacing={0.25}>
                                                        {p.pending_tasks.slice(0, 3).map((t, i) => (
                                                            <Typography key={i} variant="caption" color="text.secondary" noWrap>• {t.title}</Typography>
                                                        ))}
                                                        {p.pending_tasks.length > 3 && <Typography variant="caption" color="warning.main">+{p.pending_tasks.length - 3} more</Typography>}
                                                    </Stack>
                                                </Box>
                                            )}
                                        </CardContent>
                                        <CardActions sx={{ pt: 0, px: 2, pb: 1.5, gap: 1 }}>
                                            <Button size="small" variant="outlined" fullWidth onClick={() => viewPatientDetails(p.patient_id)}>Details</Button>
                                            <Button size="small" variant="outlined" color="secondary" fullWidth startIcon={<SwapHorizOutlinedIcon />}
                                                onClick={() => { setAssigningPatient(p); setAssignForm({ nurse_id: p.assigned_nurse?.nurse_id || '', ward_id: selectedWard || '', note: '', create_handoff: false }); setShowAssignModal(true); }}>
                                                {p.assigned_nurse ? 'Reassign' : 'Assign'}
                                            </Button>
                                        </CardActions>
                                    </Card>
                                </Grid>
                            ))}
                        </Grid>
                    )}
                </Stack>
            )}

            {/* ─── Assignments View ─── */}
            {view === 'assignments' && (
                <Stack spacing={3}>
                    <PageHeader title="Nurse–Patient Assignments" subtitle="Assign and reassign patients to nurses" />
                    <Grid container spacing={2.5}>
                        <Grid size={{ xs: 12, md: 7 }}>
                            <Card>
                                <CardContent>
                                    <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Patients</Typography>
                                    <Stack spacing={1.5}>
                                        {allPatientsFlat.length === 0 ? (
                                            <Alert severity="info" variant="outlined">No patients found.</Alert>
                                        ) : allPatientsFlat.map(p => {
                                            const asgn = assignments.find(a => a.patient_id === p.patient_id);
                                            return (
                                                <Box key={p.patient_id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                    p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2, flexWrap: 'wrap', gap: 1 }}>
                                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                                        <Typography variant="subtitle2" fontWeight={700}>{p.patient_name}</Typography>
                                                        <Stack direction="row" spacing={1} sx={{ mt: 0.25 }}>
                                                            <Typography variant="caption" color="text.secondary">{p.patient_id}</Typography>
                                                            {p.room_number && <Typography variant="caption" color="text.secondary">· Rm {p.room_number}</Typography>}
                                                        </Stack>
                                                    </Box>
                                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                                        {asgn ? (
                                                            <Chip icon={<PersonOutlineOutlinedIcon />} label={asgn.nurse_name} size="small" color="primary" variant="outlined" />
                                                        ) : (
                                                            <Chip label="Unassigned" size="small" color="warning" variant="outlined" />
                                                        )}
                                                        <Button size="small" variant="outlined" startIcon={<SwapHorizOutlinedIcon />}
                                                            onClick={() => { setAssigningPatient(p); setAssignForm({ nurse_id: asgn?.nurse_id || '', ward_id: asgn?.ward_id || '', note: '', create_handoff: false }); setShowAssignModal(true); }}>
                                                            {asgn ? 'Reassign' : 'Assign'}
                                                        </Button>
                                                    </Stack>
                                                </Box>
                                            );
                                        })}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                        <Grid size={{ xs: 12, md: 5 }}>
                            <Card>
                                <CardContent>
                                    <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Nurses</Typography>
                                    <Stack spacing={1.5}>
                                        {allNurses.length === 0 ? (
                                            <Alert severity="info" variant="outlined">No nurses found.</Alert>
                                        ) : allNurses.map(n => (
                                            <Box key={n.user_id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                                                <Box>
                                                    <Typography variant="subtitle2" fontWeight={700}>{n.full_name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{n.shift || 'Day'} shift · {n.department || 'General'}</Typography>
                                                </Box>
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Chip label={`${n.assigned_count} patients`} size="small" variant="outlined" />
                                                    <Chip label={n.on_duty ? 'On Duty' : 'Off'} size="small" color={n.on_duty ? 'success' : 'default'} variant="outlined" />
                                                </Stack>
                                            </Box>
                                        ))}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </Stack>
            )}

            {/* ─── Nurses Management View (Head Nurse only) ─── */}
            {view === 'nurses' && isHeadNurse && (
                <Stack spacing={3}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                        <Box>
                            <Typography variant="h5" fontWeight={800}>Nursing Team</Typography>
                            <Typography variant="body2" color="text.secondary">Manage individual nurses, workloads, and task assignments</Typography>
                        </Box>
                        <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setTaskForm({ assigned_to: '', patient_id: '', description: '', priority: 'normal' }); setShowCreateTask(true); }}>
                            Assign Task
                        </Button>
                    </Box>

                    <Grid container spacing={2.5}>
                        {allNurses.filter(n => n.nurse_id !== user?.user_id).length === 0 ? (
                            <Grid size={12}><Alert severity="info" variant="outlined">No individual nurses registered. Use the signup page to add nurses with the "Nurse" role.</Alert></Grid>
                        ) : allNurses.filter(n => {
                            try { const u = JSON.parse(sessionStorage.getItem('user')); return n.user_id !== u?.user_id; } catch { return true; }
                        }).map(n => {
                            const nurseAssignments = assignments.filter(a => a.nurse_id === n.user_id);
                            return (
                                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={n.user_id}>
                                    <Card sx={{ border: '1px solid', borderColor: n.on_duty ? 'success.main' : 'divider', transition: 'all 0.2s', '&:hover': { boxShadow: 6 } }}>
                                        <CardContent>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                                                <Box>
                                                    <Typography variant="subtitle1" fontWeight={700}>{n.full_name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{n.department || 'General'} · {n.shift || 'Day'} Shift</Typography>
                                                </Box>
                                                <Stack spacing={0.5} alignItems="flex-end">
                                                    <Chip label={n.on_duty ? 'On Duty' : 'Off Duty'} size="small" color={n.on_duty ? 'success' : 'default'} variant={n.on_duty ? 'filled' : 'outlined'} />
                                                    <Chip label={`${n.assigned_count} patients`} size="small" color={n.assigned_count > 6 ? 'error' : n.assigned_count > 3 ? 'warning' : 'default'} variant="outlined" />
                                                </Stack>
                                            </Box>
                                            {nurseAssignments.length > 0 && (
                                                <Box sx={{ mb: 1.5 }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>ASSIGNED PATIENTS</Typography>
                                                    <Stack spacing={0.5}>
                                                        {nurseAssignments.slice(0, 3).map(a => (
                                                            <Box key={a.assignment_id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1, py: 0.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                                                                <Typography variant="caption" fontWeight={600}>{a.patient_name || a.patient_id}</Typography>
                                                                <Button size="small" sx={{ fontSize: '0.6rem', py: 0, minWidth: 0, px: 0.75 }}
                                                                    onClick={() => { setAssigningPatient({ patient_id: a.patient_id, patient_name: a.patient_name }); setAssignForm({ nurse_id: a.nurse_id, ward_id: a.ward_id || '', note: '', create_handoff: false }); setShowAssignModal(true); }}>
                                                                    Reassign
                                                                </Button>
                                                            </Box>
                                                        ))}
                                                        {nurseAssignments.length > 3 && <Typography variant="caption" color="text.secondary">+{nurseAssignments.length - 3} more</Typography>}
                                                    </Stack>
                                                </Box>
                                            )}
                                        </CardContent>
                                        <CardActions sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 1, gap: 1 }}>
                                            <Button size="small" variant="outlined" startIcon={<AssignmentOutlinedIcon />}
                                                onClick={() => { setTaskForm({ assigned_to: n.user_id, patient_id: '', description: '', priority: 'normal' }); setShowCreateTask(true); }}>
                                                Assign Task
                                            </Button>
                                            <Button size="small" variant="outlined" startIcon={<SwapHorizOutlinedIcon />}
                                                onClick={() => { setAssigningPatient(null); setAssignForm({ nurse_id: n.user_id, ward_id: '', note: '', create_handoff: false }); setShowAssignModal(true); }}>
                                                Assign Patient
                                            </Button>
                                        </CardActions>
                                    </Card>
                                </Grid>
                            );
                        })}
                    </Grid>
                </Stack>
            )}

            {/* ─── Doctor Availability ─── */}
            {view === 'doctors' && (
                <DoctorAvailabilityPanel showNotify={showNotify} />
            )}

            {/* ─── Handoffs View ─── */}
            {view === 'handoffs' && (
                <Stack spacing={3}>
                    {handoffView === 'grouped' ? (() => {
                        // Group all handoffs by patient
                        const map = {};
                        handoffs.forEach(h => {
                            const key = h.patient_id;
                            if (!map[key]) map[key] = { patient_id: h.patient_id, patient_name: h.patient_name || h.patient_id, room_number: h.room_number || '', readable_id: h.readable_patient_id || '', handoffs: [], nurses: [], last_handoff: null };
                            map[key].handoffs.push(h);
                            if (h.nurse_name && !map[key].nurses.includes(h.nurse_name)) map[key].nurses.push(h.nurse_name);
                            if (!map[key].last_handoff || new Date(h.timestamp) > new Date(map[key].last_handoff.timestamp)) map[key].last_handoff = h;
                        });
                        let groups = Object.values(map);
                        const allNurseNames = [...new Set(handoffs.map(h => h.nurse_name).filter(Boolean))].sort();
                        if (handoffSearch.trim()) {
                            const q = handoffSearch.toLowerCase();
                            groups = groups.filter(g => g.patient_name.toLowerCase().includes(q) || g.patient_id.toLowerCase().includes(q) || g.readable_id.toLowerCase().includes(q) || g.nurses.some(n => n.toLowerCase().includes(q)));
                        }
                        if (handoffNurseFilter) groups = groups.filter(g => g.nurses.includes(handoffNurseFilter));
                        groups.sort((a, b) => new Date(b.last_handoff?.timestamp || 0) - new Date(a.last_handoff?.timestamp || 0));

                        return (
                            <>
                                <PageHeader title="Shift Handoffs" subtitle={`${groups.length} patients · ${handoffs.length} total records`} actionLabel="Record Handoff" onAction={() => { loadPatients(); setShowCreateHandoff(true); }} actionIcon={<AssignmentOutlinedIcon />} />

                                {/* Search + Filter */}
                                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                                    <TextField
                                        placeholder="Search by patient name, ID, or nurse..." value={handoffSearch}
                                        onChange={e => setHandoffSearch(e.target.value)} size="small" sx={{ flex: 1, minWidth: 260 }}
                                        InputProps={{
                                            startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                                            endAdornment: handoffSearch ? <InputAdornment position="end"><IconButton size="small" onClick={() => setHandoffSearch('')}><CloseIcon fontSize="small" /></IconButton></InputAdornment> : null
                                        }}
                                    />
                                    <FormControl size="small" sx={{ minWidth: 200 }}>
                                        <Select value={handoffNurseFilter} onChange={e => setHandoffNurseFilter(e.target.value)} displayEmpty>
                                            <MenuItem value=""><em>All Nurses</em></MenuItem>
                                            {allNurseNames.map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
                                        </Select>
                                    </FormControl>
                                    {(handoffSearch || handoffNurseFilter) && (
                                        <Button size="small" variant="outlined" onClick={() => { setHandoffSearch(''); setHandoffNurseFilter(''); }}>Clear Filters</Button>
                                    )}
                                </Stack>

                                {groups.length === 0 ? (
                                    <Box sx={{ textAlign: 'center', py: 10, border: '2px dashed', borderColor: 'divider', borderRadius: 3 }}>
                                        <InboxOutlinedIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} />
                                        <Typography color="text.secondary">{handoffs.length === 0 ? 'No handoff records found.' : 'No matches for your search.'}</Typography>
                                    </Box>
                                ) : (
                                    <Grid container spacing={2.5}>
                                        {groups.map(g => {
                                            const lastSbar = g.last_handoff?.structured_report?.sbar;
                                            const preview = lastSbar?.S || g.last_handoff?.transcript || '';
                                            return (
                                                <Grid key={g.patient_id} item xs={12} sm={6} md={4}>
                                                    <Card sx={{ cursor: 'pointer', '&:hover': { boxShadow: 8, transform: 'translateY(-3px)' }, transition: 'all 0.2s', position: 'relative', overflow: 'visible' }}
                                                        onClick={() => { setHandoffPatient({ ...g, handoffs: [...g.handoffs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)) }); setHandoffView('timeline'); }}>
                                                        <Box sx={{ position: 'absolute', top: -10, right: -10, bgcolor: 'primary.main', color: '#fff', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800, boxShadow: 3, zIndex: 1 }}>
                                                            {g.handoffs.length}
                                                        </Box>
                                                        <CardContent>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                                    <Typography variant="subtitle1" fontWeight={700} noWrap color="primary.main">{g.patient_name}</Typography>
                                                                    <Stack direction="row" spacing={0.75} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                                                                        {g.readable_id && <Chip label={g.readable_id} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.62rem' }} />}
                                                                        {g.room_number && <Chip label={`Rm ${g.room_number}`} size="small" color="primary" variant="outlined" />}
                                                                    </Stack>
                                                                </Box>
                                                                {g.last_handoff && <Chip label={g.last_handoff.shift || 'Day'} size="small" variant="outlined" sx={{ ml: 1, fontWeight: 700, textTransform: 'uppercase', flexShrink: 0 }} />}
                                                            </Box>
                                                            {preview && (
                                                                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.8rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontStyle: 'italic' }}>
                                                                    "{preview.slice(0, 130)}{preview.length > 130 ? '…' : ''}"
                                                                </Typography>
                                                            )}
                                                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                                                                {g.nurses.filter(Boolean).slice(0, 3).map(n => (
                                                                    <Chip key={n} label={n} size="small" icon={<PersonOutlineOutlinedIcon />} variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />
                                                                ))}
                                                                {g.nurses.length > 3 && <Chip label={`+${g.nurses.length - 3} more`} size="small" variant="outlined" sx={{ fontSize: '0.65rem', height: 22 }} />}
                                                            </Stack>
                                                            <Typography variant="caption" color="text.secondary">Last: {formatDate(g.last_handoff?.timestamp)}</Typography>
                                                        </CardContent>
                                                        <CardActions sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 1 }}>
                                                            <Button size="small" fullWidth variant="outlined">View {g.handoffs.length} Handoff{g.handoffs.length !== 1 ? 's' : ''} →</Button>
                                                        </CardActions>
                                                    </Card>
                                                </Grid>
                                            );
                                        })}
                                    </Grid>
                                )}
                            </>
                        );
                    })() : handoffView === 'timeline' && handoffPatient ? (
                        <>
                            {/* Patient Timeline Header */}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                                <Button startIcon={<ArrowBackIcon />} onClick={() => { setHandoffView('grouped'); setHandoffPatient(null); }} sx={{ color: 'text.secondary' }}>Back to All Patients</Button>
                                <Typography variant="h5" fontWeight={700}>{handoffPatient.patient_name}</Typography>
                                {handoffPatient.readable_id && <Chip label={handoffPatient.readable_id} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />}
                                {handoffPatient.room_number && <Chip label={`Rm ${handoffPatient.room_number}`} size="small" color="primary" variant="outlined" />}
                                <Chip label={`${handoffPatient.handoffs.length} handoffs`} size="small" color="primary" />
                            </Box>

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                <Typography variant="body2" color="text.secondary">
                                    Nurses involved: {handoffPatient.nurses.filter(Boolean).join(' · ') || '—'}
                                </Typography>
                                <Button variant="contained" color="success" startIcon={<AssignmentOutlinedIcon />}
                                    onClick={() => { const p = patients.find(pt => pt.patient_id === handoffPatient.patient_id) || { patient_id: handoffPatient.patient_id, patient_name: handoffPatient.patient_name, room_number: handoffPatient.room_number }; setHandoffFormPatient(p); setShowPatientHandoff(true); }}>
                                    Record New Handoff
                                </Button>
                            </Box>

                            {/* Timeline */}
                            <Stack spacing={0}>
                                {handoffPatient.handoffs.map((h, idx) => {
                                    const sbar = h.structured_report?.sbar || {};
                                    const vSnap = h.structured_report?.vitals || {};
                                    const hasSBAR = sbar.S || sbar.B || sbar.A || sbar.R;
                                    const isLatest = idx === 0;
                                    return (
                                        <Box key={h.handoff_id} sx={{ display: 'flex', gap: 2, pb: 3, position: 'relative',
                                            '&:not(:last-child)::before': { content: '""', position: 'absolute', left: 11, top: 28, bottom: 0, width: 2, bgcolor: 'divider', zIndex: 0 } }}>
                                            {/* Timeline node */}
                                            <Box sx={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, mt: 1.5, zIndex: 1,
                                                bgcolor: isLatest ? 'primary.main' : 'background.paper',
                                                border: '2px solid', borderColor: isLatest ? 'primary.main' : 'divider',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                {isLatest && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#fff' }} />}
                                            </Box>
                                            {/* Card */}
                                            <Box sx={{ flex: 1, border: '1px solid', borderColor: isLatest ? 'primary.main' : 'divider', borderRadius: 2, overflow: 'hidden' }}>
                                                <Box sx={{ px: 2, py: 1.5, bgcolor: isLatest ? 'rgba(24,144,255,0.06)' : 'action.hover', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                                        {isLatest && <Chip label="LATEST" size="small" color="primary" sx={{ fontSize: '0.6rem', height: 18 }} />}
                                                        <Chip label={h.shift || 'Day'} size="small" variant="outlined" sx={{ textTransform: 'uppercase', fontWeight: 700 }} />
                                                        <Typography variant="caption" color="text.secondary">by <strong>{h.nurse_name || 'Nurse'}</strong></Typography>
                                                        <Chip
                                                            label={h.status === 'completed' ? `✓ Received by ${h.acknowledged_by || 'Nurse'}` : 'Pending Acknowledgement'}
                                                            size="small"
                                                            color={h.status === 'completed' ? 'success' : 'warning'}
                                                            variant={h.status === 'completed' ? 'filled' : 'outlined'}
                                                            sx={{ height: 20, fontSize: '0.62rem' }}
                                                        />
                                                    </Stack>
                                                    <Stack direction="row" spacing={1} alignItems="center">
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{formatDate(h.timestamp)}</Typography>
                                                        {h.status === 'pending' && (
                                                            <Button size="small" variant="contained" color="success" sx={{ fontSize: '0.7rem', py: 0.3, px: 1.5 }}
                                                                onClick={e => { e.stopPropagation(); acknowledgeHandoff(h.handoff_id, (updated) => { setHandoffPatient(prev => prev ? ({ ...prev, handoffs: prev.handoffs.map(x => x.handoff_id === h.handoff_id ? { ...x, ...updated } : x) }) : prev); }); }}>
                                                                Acknowledge
                                                            </Button>
                                                        )}
                                                        <Button size="small" variant="text" onClick={e => { e.stopPropagation(); viewHandoff(h.handoff_id); }}>Full Report</Button>
                                                    </Stack>
                                                </Box>
                                                <Box sx={{ p: 2 }}>
                                                    {Object.values(vSnap).some(Boolean) && (
                                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                                                            {vSnap.heart_rate && <Chip size="small" icon={<FavoriteBorderOutlinedIcon />} label={`HR: ${vSnap.heart_rate}`} variant="outlined" color="error" />}
                                                            {vSnap.blood_pressure && <Chip size="small" icon={<WaterDropOutlinedIcon />} label={`BP: ${vSnap.blood_pressure}`} variant="outlined" color="secondary" />}
                                                            {vSnap.temperature && <Chip size="small" icon={<DeviceThermostatOutlinedIcon />} label={`T: ${vSnap.temperature}°C`} variant="outlined" color="warning" />}
                                                            {vSnap.oxygen_saturation && <Chip size="small" icon={<AirOutlinedIcon />} label={`SpO2: ${vSnap.oxygen_saturation}%`} variant="outlined" color="info" />}
                                                            {vSnap.respiratory_rate && <Chip size="small" icon={<AutoFixHighOutlinedIcon />} label={`RR: ${vSnap.respiratory_rate}`} variant="outlined" color="primary" />}
                                                        </Stack>
                                                    )}
                                                    {hasSBAR ? (
                                                        <Stack spacing={1}>
                                                            {[['S','Situation','#f5222d'],['B','Background','#1890ff'],['A','Assessment','#fa8c16'],['R','Recommendation','#52c41a']].map(([key, label, color]) => sbar[key] ? (
                                                                <Box key={key} sx={{ p: 1.5, border: `1px solid ${color}30`, borderRadius: 1.5, bgcolor: `${color}06` }}>
                                                                    <Typography variant="caption" fontWeight={800} sx={{ color, display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                                                                        <Box component="span" sx={{ bgcolor: color, color: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800 }}>{key}</Box>
                                                                        {label}
                                                                    </Typography>
                                                                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{sbar[key]}</Typography>
                                                                </Box>
                                                            ) : null)}
                                                        </Stack>
                                                    ) : (
                                                        <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1.5 }}>
                                                            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{h.transcript || h.summary || 'No handoff notes recorded.'}</Typography>
                                                        </Box>
                                                    )}
                                                </Box>
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        </>
                    ) : null}
                </Stack>
            )}

            {/* ─── Patient Details View ─── */}
            {view === 'details' && selectedPatient && (
                <Stack spacing={3}>
                    {/* Back + Header */}
                    <Button startIcon={<ArrowBackIcon />} onClick={() => setView('patients')} sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}>Back to Patients</Button>

                    {/* ── 1. Patient Header ── */}
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
                                <Box>
                                    <Typography variant="h4" fontWeight={700} sx={{ mb: 1 }}>{selectedPatient.patient_name}</Typography>
                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                                        <Chip label={`ID: ${selectedPatient.patient_id}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                                        <Chip label={`Room: ${selectedPatient.room_number || 'N/A'}`} size="small" variant="outlined" />
                                        <Chip label={`${selectedPatient.gender || '--'}`} size="small" variant="outlined" />
                                        <Chip label={`Adm: ${selectedPatient.admission_date || '--'}`} size="small" variant="outlined" />
                                    </Stack>
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                        <Chip icon={<MedicationOutlinedIcon />} label={selectedPatient.diagnosis || 'No diagnosis recorded'} color="error" variant="outlined" />
                                        {selectedPatient.assigned_doctor ? (
                                            <Chip icon={<PersonOutlineOutlinedIcon />}
                                                label={`Dr. ${selectedPatient.assigned_doctor.name}${selectedPatient.assigned_doctor.specialization ? ` · ${selectedPatient.assigned_doctor.specialization}` : ''}`}
                                                color="primary" variant="outlined" />
                                        ) : (
                                            <Chip icon={<PersonOutlineOutlinedIcon />} label="No doctor assigned" variant="outlined" />
                                        )}
                                    </Stack>
                                </Box>
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    <StatusChip status={selectedPatient.room_number ? 'active' : 'discharged'} />
                                    <Button variant="outlined" size="small" startIcon={<EditOutlinedIcon />} onClick={() => setShowEditPatient(true)}>Edit Patient</Button>
                                    <Button variant="contained" size="small" color="success" startIcon={<AssignmentOutlinedIcon />} onClick={() => { setHandoffFormPatient(selectedPatient); setShowPatientHandoff(true); }}>Record Handoff</Button>
                                </Stack>
                            </Box>
                        </CardContent>
                    </Card>

                    <PatientEditModal isOpen={showEditPatient} onClose={() => setShowEditPatient(false)} patient={selectedPatient} onUpdate={() => viewPatientDetails(selectedPatient.patient_id)} />

                    {/* ── 1b. Clinical Assessment (NEWS + Flags) ── */}
                    {(() => {
                        const newsScore = computeNEWS(selectedPatient.latest_vitals);
                        const acuity = selectedPatient.acuity_level || getAcuityFromNEWS(newsScore) || 'low';
                        const acuityCfg = ACUITY_CONFIG[acuity] || ACUITY_CONFIG.low;
                        const activeFlags = FLAG_DEFS.filter(f => clinicalFlags[f.key]);
                        return (
                            <Card sx={{ border: '1.5px solid', borderColor: acuity === 'critical' ? 'error.main' : acuity === 'high' ? 'warning.main' : 'divider' }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Typography variant="h6" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <WarningAmberOutlinedIcon color={acuity === 'critical' ? 'error' : acuity === 'high' ? 'warning' : 'action'} />
                                            Clinical Assessment
                                        </Typography>
                                        <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => { setEditFlags({ ...clinicalFlags }); setEditAcuity(selectedPatient.acuity_level || 'low'); setShowFlagsEditor(true); }}>
                                            Edit Flags
                                        </Button>
                                    </Box>
                                    <Stack direction="row" spacing={3} flexWrap="wrap" useFlexGap alignItems="center">
                                        {/* NEWS Score */}
                                        <Box sx={{ textAlign: 'center', p: 1.5, bgcolor: acuityCfg.bg, borderRadius: 2, minWidth: 90 }}>
                                            <Typography variant="h4" fontWeight={800} color={`${acuityCfg.color}.main`}>{newsScore ?? '—'}</Typography>
                                            <Typography variant="caption" fontWeight={700} color="text.secondary">NEWS-2 Score</Typography>
                                        </Box>
                                        <Box sx={{ textAlign: 'center', p: 1.5, bgcolor: acuityCfg.bg, borderRadius: 2, minWidth: 90 }}>
                                            <Typography variant="h6" fontWeight={800} color={`${acuityCfg.color}.main`}>{acuityCfg.label}</Typography>
                                            <Typography variant="caption" fontWeight={700} color="text.secondary">Acuity Level</Typography>
                                        </Box>
                                        {/* Active flags */}
                                        {activeFlags.length > 0 ? (
                                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                {activeFlags.map(f => (
                                                    <Chip key={f.key} label={`${f.icon} ${f.label}`} color="warning" variant="filled" size="small" />
                                                ))}
                                                {clinicalFlags.allergy_alert && <Chip label={`⚕ Allergy: ${clinicalFlags.allergy_alert}`} color="error" variant="filled" size="small" />}
                                                {clinicalFlags.nil_by_mouth && <Chip label="🚫 NBM" color="error" variant="filled" size="small" />}
                                            </Stack>
                                        ) : (
                                            <Typography variant="body2" color="text.secondary" fontStyle="italic">No clinical flags set. Click "Edit Flags" to assess.</Typography>
                                        )}
                                        {clinicalFlags.life_intel && (
                                            <Box sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1.5, flex: 1 }}>
                                                <Typography variant="caption" fontWeight={700} color="primary.main">LIFE INTEL: </Typography>
                                                <Typography variant="caption" color="text.secondary">{clinicalFlags.life_intel}</Typography>
                                            </Box>
                                        )}
                                    </Stack>

                                    {/* NEWS interpretation */}
                                    {newsScore !== null && (
                                        <Alert severity={newsScore >= 7 ? 'error' : newsScore >= 5 ? 'warning' : newsScore >= 1 ? 'info' : 'success'} variant="outlined" sx={{ mt: 2, py: 0.5 }}>
                                            <Typography variant="caption">
                                                {newsScore >= 7 && <strong>NEWS ≥7: URGENT — Continuous monitoring. Notify senior clinician immediately.</strong>}
                                                {newsScore >= 5 && newsScore < 7 && <strong>NEWS 5–6: ESCALATE — Increase monitoring frequency. Consider medical review.</strong>}
                                                {newsScore >= 1 && newsScore < 5 && <>NEWS {newsScore}: Routine monitoring. Reassess as per ward protocol.</>}
                                                {newsScore === 0 && <>NEWS 0: All parameters within normal range. Continue scheduled observations.</>}
                                            </Typography>
                                        </Alert>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })()}

                    {/* Clinical Flags Editor Dialog */}
                    {showFlagsEditor && (
                            <Dialog open onClose={() => setShowFlagsEditor(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
                                    <Typography variant="h6" fontWeight={700}>Clinical Flags — {selectedPatient.patient_name}</Typography>
                                    <IconButton onClick={() => setShowFlagsEditor(false)} size="small"><CloseIcon /></IconButton>
                                </DialogTitle>
                                <DialogContent sx={{ p: 3 }}>
                                    <Stack spacing={2.5}>
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} gutterBottom>Acuity Classification</Typography>
                                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                {['low','medium','high','critical'].map(lvl => (
                                                    <Chip key={lvl} label={lvl.toUpperCase()} clickable
                                                        color={ACUITY_CONFIG[lvl].color} variant={editAcuity === lvl ? 'filled' : 'outlined'}
                                                        onClick={() => setEditAcuity(lvl)} />
                                                ))}
                                            </Stack>
                                        </Box>
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700} gutterBottom>Safety Flags</Typography>
                                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                                {FLAG_DEFS.map(f => (
                                                    <Chip key={f.key} label={`${f.icon} ${f.label}`} clickable
                                                        color="warning" variant={editFlags[f.key] ? 'filled' : 'outlined'}
                                                        onClick={() => setEditFlags(p => ({ ...p, [f.key]: !p[f.key] }))} />
                                                ))}
                                            </Stack>
                                        </Box>
                                        <TextField size="small" label="Allergy Alert" fullWidth value={editFlags.allergy_alert || ''}
                                            onChange={e => setEditFlags(p => ({ ...p, allergy_alert: e.target.value }))}
                                            placeholder="e.g. Penicillin, Latex, Contrast dye" />
                                        <TextField size="small" label="Dietary Notes" fullWidth value={editFlags.dietary_notes || ''}
                                            onChange={e => setEditFlags(p => ({ ...p, dietary_notes: e.target.value }))}
                                            placeholder="e.g. Low sodium, Pureed, Halal" />
                                        <TextField size="small" label="Life Intel" fullWidth multiline rows={2} value={editFlags.life_intel || ''}
                                            onChange={e => setEditFlags(p => ({ ...p, life_intel: e.target.value }))}
                                            placeholder="Hobbies, triggers, dietary comforts, family preferences…" helperText="Holistic care context — what matters to this patient" />
                                    </Stack>
                                </DialogContent>
                                <DialogActions sx={{ p: 2, borderTop: 1, borderColor: 'divider', gap: 1 }}>
                                    <Button onClick={() => setShowFlagsEditor(false)} variant="text" color="inherit">Cancel</Button>
                                    <Button variant="contained" color="primary" disabled={clinicalFlagsSubmitting}
                                        onClick={() => saveClinicalFlags(selectedPatient.patient_id, editFlags, editAcuity)}>
                                        {clinicalFlagsSubmitting ? 'Saving…' : 'Save Flags'}
                                    </Button>
                                </DialogActions>
                            </Dialog>
                    )}

                    {/* ── 2. Vitals ── */}
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6" fontWeight={700} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <MonitorHeartOutlinedIcon color="error" /> Current Vitals
                                </Typography>
                                <Button variant="contained" size="small" startIcon={<EditOutlinedIcon />} onClick={() => setShowVitalsEdit(true)}>
                                    Update Vitals
                                </Button>
                            </Box>

                            {(() => {
                                const vitals = selectedPatient.latest_vitals || (patientHistory.length > 0 ? patientHistory[patientHistory.length - 1]?.structured_report?.vitals : null);
                                if (!vitals || !Object.values(vitals).some(Boolean)) {
                                    return <Alert severity="info" variant="outlined">No vitals recorded yet. Use "Update Vitals" to record the first reading.</Alert>;
                                }
                                const prevVitals = (selectedPatient.vitals_trend || [])[1] || null;
                                return (
                                    <Grid container spacing={2}>
                                        {Object.entries(vitals).filter(([k, v]) => v && !['id','patient_id','recorded_by','notes','created_at'].includes(k)).map(([key, value]) => {
                                            const style = getVitalStyle(key);
                                            const abnormal = isVitalAbnormal(key, typeof value === 'object' ? value?.value : value);
                                            const trend = prevVitals ? getTrend(value, prevVitals[key]) : null;
                                            const trendColor = trend === '↑' ? '#f5222d' : trend === '↓' ? '#1890ff' : 'text.secondary';
                                            return (
                                                <Grid key={key} size={{ xs: 6, sm: 4, md: 2.4 }}>
                                                    <Card variant="outlined" sx={{ bgcolor: style.bg, textAlign: 'center', border: abnormal ? '2px solid' : '1px solid', borderColor: abnormal ? 'error.main' : 'divider', transition: 'transform 0.2s', '&:hover': { transform: 'scale(1.03)' } }}>
                                                        <CardContent sx={{ py: 2 }}>
                                                            <Box sx={{ color: style.color, mb: 0.5 }}>{style.icon}</Box>
                                                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                                                                <Typography variant="h5" fontWeight={700} sx={{ color: abnormal ? 'error.main' : style.color }}>{renderVitalValue(value)}</Typography>
                                                                {trend && <Typography variant="h6" sx={{ color: trendColor, fontWeight: 800 }}>{trend}</Typography>}
                                                            </Box>
                                                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, display: 'block' }}>{key.replace(/_/g, ' ')}</Typography>
                                                            {abnormal && <Chip label="⚠ Abnormal" color="error" size="small" sx={{ mt: 0.5, height: 18, fontSize: '0.6rem' }} />}
                                                        </CardContent>
                                                    </Card>
                                                </Grid>
                                            );
                                        })}
                                    </Grid>
                                );
                            })()}
                        </CardContent>
                    </Card>

                    {/* ── 2b. Vitals History ── */}
                    {vitalsHistory.length > 0 && (
                        <Card>
                            <CardContent>
                                <Typography variant="h6" fontWeight={700} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <HistoryOutlinedIcon color="primary" /> Vitals History
                                </Typography>
                                <Stack spacing={1.5}>
                                    {vitalsHistory.map((rec, i) => (
                                        <Box key={i} sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Chip label={rec.recorded_by_role || 'nurse'} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.62rem', textTransform: 'uppercase' }} />
                                                    <Typography variant="body2" fontWeight={600}>{rec.recorded_by_name}</Typography>
                                                </Stack>
                                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{formatDate(rec.recorded_at)}</Typography>
                                            </Box>
                                            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                                {rec.vitals?.heart_rate && <Chip size="small" icon={<FavoriteBorderOutlinedIcon />} label={`HR: ${renderVitalValue(rec.vitals.heart_rate)}`} color="error" variant="outlined" sx={{ fontSize: '0.7rem' }} />}
                                                {rec.vitals?.blood_pressure && <Chip size="small" icon={<WaterDropOutlinedIcon />} label={`BP: ${renderVitalValue(rec.vitals.blood_pressure)}`} color="secondary" variant="outlined" sx={{ fontSize: '0.7rem' }} />}
                                                {rec.vitals?.temperature && <Chip size="small" icon={<DeviceThermostatOutlinedIcon />} label={`Temp: ${renderVitalValue(rec.vitals.temperature)}`} color="warning" variant="outlined" sx={{ fontSize: '0.7rem' }} />}
                                                {rec.vitals?.oxygen_saturation && <Chip size="small" icon={<AirOutlinedIcon />} label={`SpO2: ${renderVitalValue(rec.vitals.oxygen_saturation)}`} color="info" variant="outlined" sx={{ fontSize: '0.7rem' }} />}
                                                {rec.vitals?.respiratory_rate && <Chip size="small" icon={<AutoFixHighOutlinedIcon />} label={`RR: ${renderVitalValue(rec.vitals.respiratory_rate)}`} color="primary" variant="outlined" sx={{ fontSize: '0.7rem' }} />}
                                            </Stack>
                                            {rec.note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, fontStyle: 'italic' }}>"{rec.note}"</Typography>}
                                        </Box>
                                    ))}
                                </Stack>
                            </CardContent>
                        </Card>
                    )}

                    {/* ── 3. Active Prescriptions (medications to administer) ── */}
                    <Card>
                        <CardContent>
                            <Typography variant="h6" fontWeight={700} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                <MedicationOutlinedIcon color="primary" /> Active Prescriptions
                            </Typography>
                            {(!selectedPatient.active_prescriptions || selectedPatient.active_prescriptions.length === 0) ? (
                                <Alert severity="info" variant="outlined">No active prescriptions.</Alert>
                            ) : (
                                <Stack spacing={1.5}>
                                    {selectedPatient.active_prescriptions.map(rx => (
                                        <Box key={rx.id} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight={700}>{rx.medication}</Typography>
                                                <Typography variant="body2" color="text.secondary">{rx.dosage} · {rx.frequency} · {rx.duration}</Typography>
                                                {rx.notes && <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>{rx.notes}</Typography>}
                                            </Box>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Chip label={`Dr. ${rx.prescribed_by}`} size="small" variant="outlined" icon={<PersonOutlineOutlinedIcon />} />
                                                <Chip label={rx.status} size="small" color="success" variant="outlined" />
                                            </Stack>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 4. Pending Lab Orders (nurse escort tasks) ── */}
                    <Card>
                        <CardContent>
                            <Typography variant="h6" fontWeight={700} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                <ScienceOutlinedIcon color="secondary" /> Pending Lab Orders
                            </Typography>
                            {(!selectedPatient.pending_lab_orders || selectedPatient.pending_lab_orders.length === 0) ? (
                                <Alert severity="info" variant="outlined">No pending lab orders.</Alert>
                            ) : (
                                <Stack spacing={1.5}>
                                    {selectedPatient.pending_lab_orders.map(lr => (
                                        <Box key={lr.id} sx={{ p: 2, border: '1px solid', borderColor: lr.urgency === 'stat' ? 'error.main' : lr.urgency === 'urgent' ? 'warning.main' : 'divider', borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight={700}>{lr.test_name}</Typography>
                                                <Typography variant="body2" color="text.secondary">{lr.test_category || 'Laboratory'} · Ordered by Dr. {lr.ordered_by}</Typography>
                                                {lr.notes && <Typography variant="caption" color="text.secondary">{lr.notes}</Typography>}
                                            </Box>
                                            <Stack direction="row" spacing={1} alignItems="center">
                                                <Chip label={lr.urgency?.toUpperCase()} size="small"
                                                    color={lr.urgency === 'stat' ? 'error' : lr.urgency === 'urgent' ? 'warning' : 'default'}
                                                    variant={lr.urgency === 'normal' ? 'outlined' : 'filled'} />
                                                <Tooltip title="Create escort task for this lab visit">
                                                    <Button size="small" variant="outlined" startIcon={<ScheduleIcon />}
                                                        onClick={() => { setHandoffForm(f => ({ ...f, patient_id: selectedPatient.patient_id })); showNotify(`Schedule lab visit for ${lr.test_name}`, 'info'); }}>
                                                        Schedule
                                                    </Button>
                                                </Tooltip>
                                            </Stack>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 5. Activity / Audit Log ── */}
                    <Card>
                        <CardContent>
                            <Typography variant="h6" fontWeight={700} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                <HistoryOutlinedIcon /> Activity Log
                            </Typography>
                            {activityLog.length === 0 ? (
                                <Alert severity="info" variant="outlined">No activity recorded yet.</Alert>
                            ) : (
                                <Stack spacing={0}>
                                    {activityLog.map((log, i) => (
                                        <Box key={i} sx={{ display: 'flex', gap: 2, pb: 2, position: 'relative',
                                            '&:not(:last-child)::before': { content: '""', position: 'absolute', left: 11, top: 24, bottom: 0, width: 2, bgcolor: 'divider' }
                                        }}>
                                            <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, mt: 0.5 }}>
                                                {log.activity_type === 'vitals_recorded' ? <MonitorHeartOutlinedIcon sx={{ fontSize: 12, color: '#fff' }} /> :
                                                 log.activity_type === 'medication_given' ? <MedicationOutlinedIcon sx={{ fontSize: 12, color: '#fff' }} /> :
                                                 <PersonOutlineOutlinedIcon sx={{ fontSize: 12, color: '#fff' }} />}
                                            </Box>
                                            <Box sx={{ flex: 1 }}>
                                                <Typography variant="body2" fontWeight={600}>{log.description}</Typography>
                                                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.25 }}>
                                                    <Chip label={log.performed_by_role} size="small" variant="outlined" sx={{ height: 18, fontSize: '0.6rem', textTransform: 'uppercase' }} />
                                                    <Typography variant="caption" color="text.secondary">{formatDate(log.timestamp)}</Typography>
                                                </Stack>
                                                {log.note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, fontStyle: 'italic' }}>{log.note}</Typography>}
                                            </Box>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 6. Handoff History ── */}
                    <Card>
                        <CardContent>
                            <Typography variant="h6" fontWeight={700} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                <AssignmentOutlinedIcon /> Handoff History
                            </Typography>
                            {patientHistory.length === 0 ? (
                                <Alert severity="info" variant="outlined">No handoff history available.</Alert>
                            ) : (
                                <Stack spacing={2}>
                                    {patientHistory.map(h => {
                                        const sbar = h.structured_report?.sbar || {};
                                        const vSnap = h.structured_report?.vitals || {};
                                        const hasSBAR = sbar.S || sbar.B || sbar.A || sbar.R;
                                        return (
                                        <Box key={h.handoff_id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                                            <Box sx={{ px: 2, py: 1.5, bgcolor: 'action.hover', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                                    <Chip label={h.shift || 'Day'} size="small" variant="outlined" sx={{ textTransform: 'uppercase', fontWeight: 700 }} />
                                                    <Typography variant="caption" color="text.secondary">by <strong>{h.nurse_name || 'Nurse'}</strong></Typography>
                                                    <Chip
                                                        label={h.status === 'completed' ? `✓ Received by ${h.acknowledged_by || 'Nurse'}` : 'Pending Acknowledgement'}
                                                        size="small"
                                                        color={h.status === 'completed' ? 'success' : 'warning'}
                                                        variant={h.status === 'completed' ? 'filled' : 'outlined'}
                                                        sx={{ height: 20, fontSize: '0.62rem' }}
                                                    />
                                                </Stack>
                                                <Stack direction="row" spacing={1} alignItems="center">
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{formatDate(h.timestamp)}</Typography>
                                                    {h.status === 'pending' && (
                                                        <Button size="small" variant="contained" color="success" sx={{ fontSize: '0.7rem', py: 0.3, px: 1.5 }}
                                                            onClick={() => acknowledgeHandoff(h.handoff_id, (updated) => { setPatientHistory(prev => prev.map(x => x.handoff_id === h.handoff_id ? { ...x, ...updated } : x)); })}>
                                                            Acknowledge
                                                        </Button>
                                                    )}
                                                </Stack>
                                            </Box>
                                            <Box sx={{ p: 2 }}>
                                                {/* Vitals snapshot */}
                                                {Object.values(vSnap).some(Boolean) && (
                                                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                                                        {vSnap.heart_rate && <Chip size="small" icon={<FavoriteBorderOutlinedIcon />} label={`HR: ${vSnap.heart_rate}`} variant="outlined" color="error" />}
                                                        {vSnap.blood_pressure && <Chip size="small" icon={<WaterDropOutlinedIcon />} label={`BP: ${vSnap.blood_pressure}`} variant="outlined" color="secondary" />}
                                                        {vSnap.temperature && <Chip size="small" icon={<DeviceThermostatOutlinedIcon />} label={`T: ${vSnap.temperature}°C`} variant="outlined" color="warning" />}
                                                        {vSnap.oxygen_saturation && <Chip size="small" icon={<AirOutlinedIcon />} label={`SpO2: ${vSnap.oxygen_saturation}%`} variant="outlined" color="info" />}
                                                    </Stack>
                                                )}
                                                {/* SBAR sections */}
                                                {hasSBAR ? (
                                                    <Stack spacing={1}>
                                                        {[['S','Situation','#f5222d'],['B','Background','#1890ff'],['A','Assessment','#fa8c16'],['R','Recommendation','#52c41a']].map(([key, label, color]) => sbar[key] ? (
                                                            <Box key={key} sx={{ p: 1.5, border: `1px solid ${color}30`, borderRadius: 1.5, bgcolor: `${color}06` }}>
                                                                <Typography variant="caption" fontWeight={800} sx={{ color, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                                                                    <Box component="span" sx={{ bgcolor: color, color: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 800 }}>{key}</Box>
                                                                    {label}
                                                                </Typography>
                                                                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{sbar[key]}</Typography>
                                                            </Box>
                                                        ) : null)}
                                                    </Stack>
                                                ) : (
                                                    <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1.5 }}>
                                                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{h.transcript || h.summary || 'No handoff notes recorded.'}</Typography>
                                                    </Box>
                                                )}
                                            </Box>
                                        </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>
                </Stack>
            )}





            {/* ═══ Modals ═══ */}

            {/* Handoff Form — from handoffs page */}
            {showCreateHandoff && <HandoffFormModal isOpen={showCreateHandoff} onClose={() => setShowCreateHandoff(false)} onSubmit={handleCreateHandoff} patients={patients} user={user} />}

            {/* Handoff Form — pre-locked to a specific patient (from details view or handoff timeline) */}
            {showPatientHandoff && handoffFormPatient && (
                <HandoffFormModal
                    isOpen={showPatientHandoff}
                    onClose={() => { setShowPatientHandoff(false); setHandoffFormPatient(null); }}
                    onSubmit={async (startData) => {
                        showNotify('Creating handoff...', 'info');
                        try {
                            const res = await fetch(`${API_BASE}/nurse/handoffs`, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(startData) });
                            const result = await res.json();
                            if (result.success) {
                                showNotify('Handoff saved!', 'success');
                                setShowPatientHandoff(false);
                                setHandoffFormPatient(null);
                                // Refresh wherever we came from
                                if (view === 'details' && selectedPatient) viewPatientDetails(selectedPatient.patient_id);
                                else if (view === 'handoffs') {
                                    loadHandoffs().then(() => {
                                        if (handoffPatient) setHandoffPatient(prev => prev ? ({ ...prev, handoffs: [result.handoff, ...prev.handoffs] }) : prev);
                                    });
                                }
                            } else showNotify(result.error, 'error');
                        } catch { showNotify('Failed to save handoff', 'error'); }
                    }}
                    patients={[handoffFormPatient]}
                    defaultPatientId={handoffFormPatient.patient_id}
                    user={user}
                />
            )}

            {/* Vitals Modal — wrapped in Error Boundary so a crash here never blanks the dashboard */}
            {showPatientsVitals && (
                <VitalsErrorBoundary>
                    <PatientsVitalsModal isOpen={showPatientsVitals} onClose={() => setShowPatientsVitals(false)} patients={patientsWithVitals} />
                </VitalsErrorBoundary>
            )}

            {/* View Handoff */}
            {showViewHandoff && selectedHandoff && <ViewHandoffModal handoff={selectedHandoff} onClose={() => setShowViewHandoff(false)} />}

            {/* Task Rejection Modal */}
            <Dialog open={showRejectModal} onClose={() => setShowRejectModal(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}><WarningAmberOutlinedIcon color="warning" /> Reject Task</DialogTitle>
                <DialogContent>
                    {rejectingTask && (
                        <Box sx={{ mb: 2, p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
                            <Typography variant="body2" color="text.secondary">Task:</Typography>
                            <Typography fontWeight={500}>{rejectingTask.description || rejectingTask.title}</Typography>
                            <Typography variant="caption" color="text.secondary">Patient: {rejectingTask.patient_name || rejectingTask.patient_id}</Typography>
                        </Box>
                    )}
                    <TextField fullWidth label="Reason for rejection" required multiline rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g., Patient not available, Equipment needed..." />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowRejectModal(false)}>Cancel</Button>
                    <Button variant="contained" color="error" onClick={handleRejectTask}>Reject Task</Button>
                </DialogActions>
            </Dialog>

            {/* Notification */}
            <AppNotification open={!!notification} message={notification?.message || ''} type={notification?.type} onClose={() => setNotification(null)} />

            {/* Profile */}
            <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} user={{...user, role: user?.role || 'nurse'}} onUpdate={(u) => setUser(u)} />

            {/* Update Vitals Dialog */}
            <Dialog open={showVitalsEdit} onClose={() => setShowVitalsEdit(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MonitorHeartOutlinedIcon color="error" /> Update Vitals
                    {selectedPatient && <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>— {selectedPatient.patient_name}</Typography>}
                </DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ pt: 1 }}>
                        <Grid size={6}><TextField label="Heart Rate" placeholder="e.g. 72 bpm" fullWidth size="small" value={vitalsForm.heart_rate} onChange={e => setVitalsForm(f => ({ ...f, heart_rate: e.target.value }))} InputProps={{ startAdornment: <InputAdornment position="start"><FavoriteBorderOutlinedIcon color="error" fontSize="small" /></InputAdornment> }} /></Grid>
                        <Grid size={6}><TextField label="Blood Pressure" placeholder="e.g. 120/80 mmHg" fullWidth size="small" value={vitalsForm.blood_pressure} onChange={e => setVitalsForm(f => ({ ...f, blood_pressure: e.target.value }))} InputProps={{ startAdornment: <InputAdornment position="start"><WaterDropOutlinedIcon color="secondary" fontSize="small" /></InputAdornment> }} /></Grid>
                        <Grid size={6}><TextField label="Temperature" placeholder="e.g. 98.6 °F" fullWidth size="small" value={vitalsForm.temperature} onChange={e => setVitalsForm(f => ({ ...f, temperature: e.target.value }))} InputProps={{ startAdornment: <InputAdornment position="start"><DeviceThermostatOutlinedIcon color="warning" fontSize="small" /></InputAdornment> }} /></Grid>
                        <Grid size={6}><TextField label="Oxygen Saturation" placeholder="e.g. 98%" fullWidth size="small" value={vitalsForm.oxygen_saturation} onChange={e => setVitalsForm(f => ({ ...f, oxygen_saturation: e.target.value }))} InputProps={{ startAdornment: <InputAdornment position="start"><AirOutlinedIcon color="info" fontSize="small" /></InputAdornment> }} /></Grid>
                        <Grid size={6}><TextField label="Respiratory Rate" placeholder="e.g. 16 /min" fullWidth size="small" value={vitalsForm.respiratory_rate} onChange={e => setVitalsForm(f => ({ ...f, respiratory_rate: e.target.value }))} InputProps={{ startAdornment: <InputAdornment position="start"><AutoFixHighOutlinedIcon color="primary" fontSize="small" /></InputAdornment> }} /></Grid>
                        <Grid size={12}><TextField label="Note (optional)" placeholder="e.g. Patient resting, post-medication check" fullWidth size="small" multiline rows={2} value={vitalsForm.note} onChange={e => setVitalsForm(f => ({ ...f, note: e.target.value }))} /></Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowVitalsEdit(false)}>Cancel</Button>
                    <Button variant="contained" startIcon={vitalsSubmitting ? <CircularProgress size={16} color="inherit" /> : <SaveOutlinedIcon />} onClick={handleUpdateVitals} disabled={vitalsSubmitting}>
                        {vitalsSubmitting ? 'Saving...' : 'Save Vitals'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Assign / Reassign Patient Modal */}
            <Dialog open={showAssignModal} onClose={() => setShowAssignModal(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <SwapHorizOutlinedIcon color="primary" />
                    {assigningPatient ? (assignments.find(a => a.patient_id === assigningPatient.patient_id) ? 'Reassign Patient' : 'Assign Patient') : 'Assign Patient to Nurse'}
                    {assigningPatient && <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>— {assigningPatient.patient_name}</Typography>}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ pt: 1 }}>
                        {!assigningPatient && (
                            <TextField
                                select fullWidth label="Select Patient *" value={assignForm.patient_id || ''}
                                onChange={e => setAssignForm(f => ({ ...f, patient_id: e.target.value }))}>
                                <MenuItem value=""><em>Choose a patient...</em></MenuItem>
                                {allPatientsFlat.map(p => (
                                    <MenuItem key={p.patient_id} value={p.patient_id}>{p.patient_name || p.name}</MenuItem>
                                ))}
                            </TextField>
                        )}
                        {assignments.find(a => a.patient_id === assigningPatient?.patient_id) && (
                            <Alert severity="info" variant="outlined">
                                Currently assigned to <strong>{assignments.find(a => a.patient_id === assigningPatient?.patient_id)?.nurse_name}</strong>
                            </Alert>
                        )}
                        <TextField
                            select fullWidth label="Assign to Nurse *" value={assignForm.nurse_id}
                            onChange={e => setAssignForm(f => ({ ...f, nurse_id: e.target.value }))}>
                            {allNurses.map(n => (
                                <MenuItem key={n.user_id} value={n.user_id}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                        <Box>
                                            <Typography variant="body2" fontWeight={600}>{n.full_name}</Typography>
                                            <Typography variant="caption" color="text.secondary">{n.shift || 'Day'} · {n.assigned_count} assigned</Typography>
                                        </Box>
                                        <Chip label={n.on_duty ? 'On Duty' : 'Off'} size="small" color={n.on_duty ? 'success' : 'default'} variant="outlined" sx={{ ml: 1 }} />
                                    </Box>
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select fullWidth label="Ward" value={assignForm.ward_id}
                            onChange={e => setAssignForm(f => ({ ...f, ward_id: e.target.value }))}>
                            {wards.map(w => <MenuItem key={w.ward_id} value={w.ward_id}>{w.name} (Floor {w.floor})</MenuItem>)}
                        </TextField>
                        <TextField
                            fullWidth multiline rows={2} label="Handoff note (optional)"
                            placeholder="Brief handoff notes for the receiving nurse…"
                            value={assignForm.note} onChange={e => setAssignForm(f => ({ ...f, note: e.target.value }))} />
                        {assignForm.note.trim() && (
                            <FormControlLabel
                                control={<Switch checked={assignForm.create_handoff} onChange={e => setAssignForm(f => ({ ...f, create_handoff: e.target.checked }))} color="primary" />}
                                label={<Typography variant="body2">Create formal handoff record</Typography>} />
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowAssignModal(false)}>Cancel</Button>
                    <Button variant="contained" startIcon={assignSubmitting ? <CircularProgress size={16} color="inherit" /> : <SwapHorizOutlinedIcon />}
                        onClick={handleAssignSubmit} disabled={assignSubmitting}>
                        {assignSubmitting ? 'Saving…' : 'Confirm Assignment'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Request Item */}
            {showRequestItemModal && <RequestItemModal onClose={() => setShowRequestItemModal(false)} onSuccess={() => { setShowRequestItemModal(false); showNotify('Item requested!', 'success'); }} />}

            {/* ─── Create / Assign Task (Head Nurse) ─── */}
            <Dialog open={showCreateTask} onClose={() => setShowCreateTask(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Assign Task to Nurse
                    <IconButton size="small" onClick={() => setShowCreateTask(false)}><CloseIcon /></IconButton>
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ pt: 1 }}>
                        <TextField
                            select fullWidth label="Assign to Nurse *" value={taskForm.assigned_to}
                            onChange={e => setTaskForm(f => ({ ...f, assigned_to: e.target.value }))}>
                            {allNurses.map(n => (
                                <MenuItem key={n.user_id} value={n.user_id}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                        <Typography variant="body2" fontWeight={600}>{n.full_name}</Typography>
                                        <Chip label={`${n.assigned_count} patients`} size="small" variant="outlined" sx={{ ml: 1 }} />
                                    </Box>
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select fullWidth label="Related Patient (optional)" value={taskForm.patient_id}
                            onChange={e => setTaskForm(f => ({ ...f, patient_id: e.target.value }))}>
                            <MenuItem value=""><em>No specific patient</em></MenuItem>
                            {allPatientsFlat.map(p => (
                                <MenuItem key={p.patient_id} value={p.patient_id}>{p.patient_name || p.name}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            select fullWidth label="Priority" value={taskForm.priority}
                            onChange={e => setTaskForm(f => ({ ...f, priority: e.target.value }))}>
                            <MenuItem value="normal">Normal</MenuItem>
                            <MenuItem value="urgent">Urgent</MenuItem>
                            <MenuItem value="low">Low</MenuItem>
                        </TextField>
                        <TextField
                            fullWidth multiline rows={3} label="Task Description *"
                            placeholder="Describe the task clearly..."
                            value={taskForm.description}
                            onChange={e => setTaskForm(f => ({ ...f, description: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowCreateTask(false)}>Cancel</Button>
                    <Button variant="contained" onClick={handleCreateTask} disabled={taskFormSubmitting}
                        startIcon={taskFormSubmitting ? <CircularProgress size={16} color="inherit" /> : <AssignmentOutlinedIcon />}>
                        {taskFormSubmitting ? 'Saving...' : 'Assign Task'}
                    </Button>
                </DialogActions>
            </Dialog>

        </DashboardLayout>
    );
};

export default NurseDashboard;