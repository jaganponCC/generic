import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import {
    API_BASE, ADMIN_AUTH_ROLE, getAuthHeaders, getDoctorApiHeaders, formatDate, formatTimeAmPm, connectSocket, getRoleAuth, setRoleAuth,
    canActAsClinicalDoctor, getClinicalWorkspace, getClinicalDoctorToken, logout as authLogout,
} from '../utils/api';
import ClinicalWorkspaceSwitch, { useClinicalAdminUser } from '../components/ui/ClinicalWorkspaceSwitch';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { useNow } from '../hooks/useNow';
import { useClinicalVoiceDictation } from '../hooks/useClinicalVoiceDictation';
import ViewHandoffModal from '../components/ViewHandoffModal';
import ProfileModal from '../components/ProfileModal';
import DoctorScheduleManager from '../components/DoctorScheduleManager';
import PatientEditModal from '../components/PatientEditModal';
import ChatInterface from '../components/ChatInterface';
import VendorRequests from './VendorRequests';
import InventoryPanel from '../components/procurement/InventoryPanel';
import ThemeToggle from '../components/ThemeToggle';
import DentalDateField from '../components/ui/DentalDateField';
import AppointmentCalendar from '../components/AppointmentCalendar';
import logoImage from '../assets/logo.png';
import { CLINIC_NAME, formatDoctorName, doctorInitial, DENTAL_LAB_SUGGESTIONS } from '../config/dentalDomain';
import { formatTime12h } from '../utils/dateFormat';

// MUI Components
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Snackbar from '@mui/material/Snackbar';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputAdornment from '@mui/material/InputAdornment';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Popover from '@mui/material/Popover';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PageHeader from '../components/ui/PageHeader';
import DoctorPatientChartPanel from '../components/doctor/DoctorPatientChartPanel';
import StatusChip from '../components/ui/StatusChip';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import InputLabel from '@mui/material/InputLabel';
import FormControl from '@mui/material/FormControl';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import CircularProgress from '@mui/material/CircularProgress';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Collapse from '@mui/material/Collapse';
import { SparkLineChart } from '@mui/x-charts/SparkLineChart';

// MUI Icons
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import RadioButtonUncheckedOutlinedIcon from '@mui/icons-material/RadioButtonUncheckedOutlined';
import AutorenewOutlinedIcon from '@mui/icons-material/AutorenewOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import WbTwilightOutlinedIcon from '@mui/icons-material/WbTwilightOutlined';
import NightlightOutlinedIcon from '@mui/icons-material/NightlightOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';
import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined';
import LocalPharmacyOutlinedIcon from '@mui/icons-material/LocalPharmacyOutlined';
import MessageOutlinedIcon from '@mui/icons-material/MessageOutlined';
import NoteAltOutlinedIcon from '@mui/icons-material/NoteAltOutlined';
import SummarizeOutlinedIcon from '@mui/icons-material/SummarizeOutlined';
import TodayOutlinedIcon from '@mui/icons-material/TodayOutlined';
import SkipNextOutlinedIcon from '@mui/icons-material/SkipNextOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';

import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import RefreshIcon from '@mui/icons-material/Refresh';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import InventoryOutlinedIcon from '@mui/icons-material/InventoryOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import LocalCafeIcon from '@mui/icons-material/LocalCafe';
import ViewInArOutlinedIcon from '@mui/icons-material/ViewInArOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import UndoOutlinedIcon from '@mui/icons-material/UndoOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import ColorizeOutlinedIcon from '@mui/icons-material/ColorizeOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined';
import LockIcon from '@mui/icons-material/Lock';

const DRAWER_WIDTH = 260;
const DRAWER_WIDTH_COLLAPSED = 0;

const mkEmptyClinicalVisitBill = () => ({
    state: 'none',
    locked: false,
    can_recall: false,
    invoice_number: '',
    total: 0,
    procedure_ids: [],
    visit_type: 'regular',
    is_follow_up: false,
});

const mkNonClinicalVisitBill = () => ({
    ...mkEmptyClinicalVisitBill(),
    state: 'non_clinical',
    locked: false,
    can_recall: false,
    non_clinical: true,
});

const DoctorDashboard = () => {
    const navbarClockMs = useNow(1000);
    const [user, setUser] = useState(null);
    const [view, setView] = useState('dashboard');
    const [stats, setStats] = useState({ patients: 0, plans: 0, tasks: 0, handoffs: 0 });

    // Data States
    const [patients, setPatients] = useState([]);
    const [nurses, setNurses] = useState([]);
    const [handoffs, setHandoffs] = useState([]);
    const [tasks, setTasks] = useState([]);

    // Selection
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [selectedHandoff, setSelectedHandoff] = useState(null);

    // New States for Enhanced Views
    const [nurseAssignments, setNurseAssignments] = useState([]);
    const [selectedNurseDetails, setSelectedNurseDetails] = useState(null);
    const [nurseTaskTab, setNurseTaskTab] = useState('completed');
    const [medicationHistory, setMedicationHistory] = useState([]);
    const [selectedMedicationPatient, setSelectedMedicationPatient] = useState(null);
    const [showEditPatient, setShowEditPatient] = useState(false);
    const [editingPatient, setEditingPatient] = useState(null);


    const [loading, setLoading] = useState(false);
    const [notification, setNotification] = useState(null);

    // Scheduled Medication State
    const [showScheduledMed, setShowScheduledMed] = useState(false);
    const [scheduledMedForm, setScheduledMedForm] = useState({
        patient_id: '',
        medication_name: '',
        shifts: [],
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: ''
    });
    const [unassignedTasks, setUnassignedTasks] = useState([]);

    // Dashboard KPI Stats
    const [dashboardStats, setDashboardStats] = useState(null);
    const [dashboardOverview, setDashboardOverview] = useState(null);

    // Global Search
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState({ patients: [], tasks: [] });
    const [showSearchResults, setShowSearchResults] = useState(false);
    const searchTimeout = useRef(null);

    // Notification System
    const [notifications, setNotifications] = useState([]);
    const [showNotifDropdown, setShowNotifDropdown] = useState(false);
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const clinicalChief = useClinicalAdminUser();

    // Modals
    const [showAddNurse, setShowAddNurse] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [showScheduleManager, setShowScheduleManager] = useState(false);
    const [doctorWeeklySchedule, setDoctorWeeklySchedule] = useState([]);

    // Appointment States
    const [appointments, setAppointments] = useState([]);
    const [pendingAppointments, setPendingAppointments] = useState(0);
    // Appointment filter tab: 'pending' | 'confirmed' | 'history'
    const [apptTab, setApptTab] = useState('pending');
    // Vendor request badge count
    const [vendorPendingCount, setVendorPendingCount] = useState(0);

    const [nurseForm, setNurseForm] = useState({
        full_name: '', employee_id: '', email: '', password: '', confirm_password: '', department: '', phone: ''
    });

    // Chatbot State
    const [chatQuestion, setChatQuestion] = useState('');
    const [chatMessages, setChatMessages] = useState([]);
    const [chatLoading, setChatLoading] = useState(false);
    const chatEndRef = useRef(null);

    // Inventory real-time refresh key
    const [inventoryRefreshKey, setInventoryRefreshKey] = useState(0);

    // Prescriptions
    const [prescriptions, setPrescriptions] = useState([]);
    const [showCreatePrescription, setShowCreatePrescription] = useState(false);
    const [expandedRx, setExpandedRx] = useState({});
    const emptyItem = () => ({ medication: '', dosage: '', frequency: '', duration: '', quantity: '', instructions: '' });
    const [prescriptionForm, setPrescriptionForm] = useState({ patient_id: '', patient_email: '', patient_name: '', diagnosis: '', notes: '', items: [emptyItem()] });

    // Lab Orders
    const [labOrders, setLabOrders] = useState([]);
    const [showCreateLabOrder, setShowCreateLabOrder] = useState(false);
    const [labOrderForm, setLabOrderForm] = useState({ patient_id: '', patient_email: '', patient_name: '', test_name: '', test_category: '', urgency: 'normal', notes: '' });

    // Patient-centric 7-tab view state
    const [patientTab, setPatientTab] = useState(0);
    const [patientChartBundle, setPatientChartBundle] = useState(null);
    const [patientChartLoading, setPatientChartLoading] = useState(false);
    const [patientConsultations, setPatientConsultations] = useState([]);
    const [patientPrescriptions, setPatientPrescriptions] = useState([]);
    const [patientLabOrders, setPatientLabOrders] = useState([]);
    const [patientExpandedRx, setPatientExpandedRx] = useState({});
    const [showCreateConsultation, setShowCreateConsultation] = useState(false);
    const [consultationForm, setConsultationForm] = useState({
        diagnosis: '', treatment: '', teeth_affected: '', next_steps: '', additional_notes: '',
    });
    const [patientLabOrderForm, setPatientLabOrderForm] = useState({ test_name: '', test_category: '', urgency: 'normal', notes: '' });
    const [showPatientLabOrder, setShowPatientLabOrder] = useState(false);
    const [patientRxForm, setPatientRxForm] = useState({ diagnosis: '', notes: '', items: [emptyItem()] });
    const [showPatientRx, setShowPatientRx] = useState(false);

    // Active patient clinical workspace (dashboard)
    const [activeClinical, setActiveClinical] = useState({ imaging: [], clinical_notes: [], timeline: [], active_appointment_id: null });
    const [nextApptNeeded, setNextApptNeeded] = useState(null);
    const [nextVisitPlanned, setNextVisitPlanned] = useState({});
    const [treatmentCatalog, setTreatmentCatalog] = useState([]);
    const [selectedTreatments, setSelectedTreatments] = useState({});
    const [billDiscount, setBillDiscount] = useState({ scope: 'doctor_fee', type: 'amount', value: 0 });
    const [visitType, setVisitType] = useState('regular');
    const [scanCompareIdx, setScanCompareIdx] = useState(0);
    const [showXrayDialog, setShowXrayDialog] = useState(false);
    const [showClinicalNotesDialog, setShowClinicalNotesDialog] = useState(false);
    const [noteDraft, setNoteDraft] = useState('');
    const [noteTtsLoading, setNoteTtsLoading] = useState(false);
    const [xrayUploading, setXrayUploading] = useState(false);
    const [lockBillLoading, setLockBillLoading] = useState(false);
    const [recallBillLoading, setRecallBillLoading] = useState(false);
    const [visitBillStatus, setVisitBillStatus] = useState(mkEmptyClinicalVisitBill);
    const [showClinicalTimeline, setShowClinicalTimeline] = useState(false);
    const [discussionNotes, setDiscussionNotes] = useState('');
    const [discussionSaveLoading, setDiscussionSaveLoading] = useState(false);
    const xrayFileRef = useRef(null);
    const lastNoteWasVoiceRef = useRef(false);
    const clinicalVoice = useClinicalVoiceDictation({ authRole: 'doctor', languageCode: 'en' });
    const activePatientIdRef = useRef(null);
    const visitBillProceduresApplied = useRef(false);
    const visitBillFetchGenRef = useRef(0);
    const billingChairContextKeyRef = useRef('');
    const dashboardOverviewRef = useRef(null);
    const doctorUserRef = useRef(null);

    const loadActiveClinical = async (patientUserId) => {
        if (!patientUserId) return;
        try {
            const res = await fetch(`${API_BASE}/doctor/patients/${patientUserId}/clinical-bundle`, {
                headers: getAuthHeaders('doctor'), cache: 'no-store',
            });
            const data = await res.json();
            if (data.success) {
                setActiveClinical({
                    imaging: data.imaging || [],
                    clinical_notes: data.clinical_notes || [],
                    timeline: data.timeline || [],
                    active_appointment_id: data.active_appointment_id,
                });
            }
        } catch { /* silent */ }
    };

    const uploadXrayForActive = async (file, label = 'X-ray') => {
        const pid = activePatientIdRef.current;
        if (!pid || !file) return;
        setXrayUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('label', label);
            fd.append('image_type', 'xray');
            if (activeClinical.active_appointment_id) fd.append('appointment_id', activeClinical.active_appointment_id);
            const res = await fetch(`${API_BASE}/doctor/patients/${pid}/imaging`, {
                method: 'POST', headers: { Authorization: getAuthHeaders('doctor').Authorization }, body: fd,
            });
            const data = await res.json();
            if (data.success) {
                showNotify('X-ray uploaded', 'success');
                await loadActiveClinical(pid);
                if (selectedPatient?.patient_id && String(selectedPatient.patient_id) === String(pid)) {
                    loadPatientClinicalData(selectedPatient);
                }
                setShowXrayDialog(false);
            } else showNotify(data.error || 'Upload failed', 'error');
        } catch { showNotify('Upload failed', 'error'); }
        setXrayUploading(false);
    };

    const saveClinicalNoteDraft = async () => {
        const pid = activePatientIdRef.current;
        if (!pid || !noteDraft.trim()) { showNotify('Enter a note first', 'warning'); return; }
        try {
            const res = await fetch(`${API_BASE}/doctor/patients/${pid}/clinical-notes`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({
                    content: noteDraft.trim(),
                    source: lastNoteWasVoiceRef.current ? 'voice' : 'typed',
                    appointment_id: activeClinical.active_appointment_id,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Clinical note saved', 'success');
                setNoteDraft('');
                lastNoteWasVoiceRef.current = false;
                await loadActiveClinical(pid);
                if (selectedPatient?.patient_id && String(selectedPatient.patient_id) === String(pid)) {
                    loadPatientClinicalData(selectedPatient);
                }
            } else showNotify(data.error || 'Save failed', 'error');
        } catch { showNotify('Save failed', 'error'); }
    };

    const toggleVoiceNote = async () => {
        if (clinicalVoice.isProcessing) return;
        if (clinicalVoice.isRecording) {
            const result = await clinicalVoice.stopRecording();
            if (result?.mergedDraft != null) {
                setNoteDraft(result.mergedDraft);
                if (result.transcript) {
                    lastNoteWasVoiceRef.current = true;
                    showNotify('Voice note transcribed', 'success');
                }
            } else if (clinicalVoice.error) {
                showNotify(clinicalVoice.error, 'error');
            }
            return;
        }
        const started = await clinicalVoice.startRecording(noteDraft);
        if (started) showNotify('Recording… click Stop when finished', 'info');
        else if (clinicalVoice.error) showNotify(clinicalVoice.error, 'warning');
    };

    const readClinicalNoteAloud = async () => {
        if (!noteDraft.trim()) {
            showNotify('Enter text to read aloud', 'warning');
            return;
        }
        setNoteTtsLoading(true);
        try {
            await clinicalVoice.speakText(noteDraft);
        } catch (err) {
            showNotify(err.message || 'Read aloud failed', 'error');
        }
        setNoteTtsLoading(false);
    };

    const closeClinicalNotesDialog = () => {
        clinicalVoice.cancelRecording();
        setShowClinicalNotesDialog(false);
    };

    const [callNextLoading, setCallNextLoading] = useState(false);

    const callNextOpdPatient = async () => {
        setCallNextLoading(true);
        try {
            const res = await fetch(`${API_BASE}/doctor/queue/call-next`, {
                method: 'POST',
                headers: getAuthHeaders('doctor'),
            });
            const data = await res.json();
            if (data.success) {
                showNotify(data.message || 'Moved to Call Now — reception will call patient into the chair', 'success');
                loadDashboardOverview();
                loadAppointments();
            } else {
                showNotify(data.error || 'Could not call next patient', 'error');
            }
        } catch {
            showNotify('Could not call next patient', 'error');
        }
        setCallNextLoading(false);
    };

    const requestCallActivePatient = async () => {
        const pid = activePatientIdRef.current;
        if (!pid) { showNotify('No active patient', 'warning'); return; }
        try {
            const res = await fetch(`${API_BASE}/doctor/queue/request-call`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ patient_id: pid }),
            });
            const data = await res.json();
            if (data.success) {
                const st = (data.status || '').toLowerCase();
                if (st === 'in-consultation') {
                    showNotify('Patient already in consultation — reception does not need a Call Now ping.', 'info');
                } else {
                    showNotify(`Front desk notified — Token #${data.token}`, 'success');
                }
            }
            else showNotify(data.error || 'Call request failed', 'error');
        } catch { showNotify('Call request failed', 'error'); }
    };

    const billableTreatments = treatmentCatalog.filter(t => (t.category || 'general') !== 'consultation');
    const billLocked = visitBillStatus.locked;
    const selectedProcedureLines = billableTreatments.filter(t => selectedTreatments[t.id || t.name]);
    const consultCatalog = treatmentCatalog.find(t => (t.category || '') === 'consultation' || /consultation/i.test(t.name || ''));
    const consultFee = visitType === 'follow_up' ? 0 : (Number(consultCatalog?.cost) || 500);
    const procedureTotal = selectedProcedureLines.reduce((s, t) => s + (Number(t.cost) || 0), 0);
    const grossBeforeDiscount = consultFee + procedureTotal;
    const discountPreview = (() => {
        if (visitType === 'follow_up' && billDiscount.scope === 'doctor_fee') return 0;
        const v = Number(billDiscount.value) || 0;
        if (v <= 0) return 0;
        const base = billDiscount.scope === 'doctor_fee' ? consultFee : grossBeforeDiscount;
        if (billDiscount.type === 'percent') return Math.round(base * Math.min(v, 100) / 100);
        return Math.min(v, base);
    })();
    const estimatedBillTotal = Math.max(0, grossBeforeDiscount - discountPreview);

    const loadTreatmentCatalog = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/treatment-catalog`, {
                headers: getAuthHeaders('doctor'), cache: 'no-store',
            });
            const data = await res.json();
            if (data.success) setTreatmentCatalog(data.treatments || []);
        } catch { /* silent */ }
    };

    const openLabOrderForActivePatient = () => {
        const ap = dashboardOverview?.active_patient;
        if (!ap?.user_id) { showNotify('No active patient', 'warning'); return; }
        setLabOrderForm(f => ({
            ...f,
            patient_id: ap.user_id,
            patient_email: ap.email || '',
            patient_name: ap.name || '',
        }));
        setShowCreateLabOrder(true);
    };

    const loadVisitBillStatus = async (patientUserId) => {
        if (!patientUserId) {
            visitBillFetchGenRef.current += 1;
            visitBillProceduresApplied.current = false;
            setVisitBillStatus(mkEmptyClinicalVisitBill());
            return;
        }
        visitBillFetchGenRef.current += 1;
        const fetchGen = visitBillFetchGenRef.current;
        const pidTarget = String(patientUserId);
        try {
            const res = await fetch(
                `${API_BASE}/doctor/visit/bill-status?patient_id=${encodeURIComponent(patientUserId)}`,
                { headers: getAuthHeaders('doctor'), cache: 'no-store' },
            );
            const data = await res.json();
            if (
                fetchGen !== visitBillFetchGenRef.current
                || String(activePatientIdRef.current || '') !== pidTarget
            ) {
                return;
            }
            if (data.success) {
                const vt = data.visit_type || (data.is_follow_up ? 'follow_up' : 'regular');
                visitBillProceduresApplied.current = false;
                setVisitBillStatus({
                    state: data.state || 'none',
                    locked: !!data.locked,
                    can_recall: !!data.can_recall,
                    invoice_number: data.invoice_number || '',
                    total: data.total ?? 0,
                    procedure_ids: data.procedure_ids || [],
                    visit_type: vt,
                    is_follow_up: !!data.is_follow_up,
                });
                if (!data.locked) setVisitType(vt);
                return;
            }
            visitBillProceduresApplied.current = false;
            setVisitBillStatus(mkEmptyClinicalVisitBill());
        } catch {
            if (
                fetchGen !== visitBillFetchGenRef.current
                || String(activePatientIdRef.current || '') !== pidTarget
            ) {
                return;
            }
            visitBillProceduresApplied.current = false;
            setVisitBillStatus(mkEmptyClinicalVisitBill());
        }
    };

    const recallVisitBill = async () => {
        const pid = activePatientIdRef.current;
        if (!pid) { showNotify('No active patient', 'warning'); return; }
        setRecallBillLoading(true);
        try {
            const res = await fetch(`${API_BASE}/doctor/visit/recall-bill`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ patient_id: pid }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify(`Bill recalled — ${data.invoice_number}. You can edit and resubmit.`, 'info');
                visitBillProceduresApplied.current = false;
                await loadVisitBillStatus(pid);
                loadDashboardOverview();
            } else showNotify(data.error || 'Could not recall bill', 'error');
        } catch { showNotify('Could not recall bill', 'error'); }
        setRecallBillLoading(false);
    };

    const saveDiscussionNotes = async () => {
        const ap = dashboardOverview?.active_patient;
        const apptId = ap?.appointment_id || activeClinical.active_appointment_id;
        if (!apptId) { showNotify('No active appointment', 'warning'); return; }
        setDiscussionSaveLoading(true);
        try {
            const res = await fetch(`${API_BASE}/doctor/appointments/${apptId}`, {
                method: 'PATCH',
                headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ notes: discussionNotes.trim() }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Discussion notes saved', 'success');
                loadDashboardOverview();
            } else showNotify(data.error || 'Could not save notes', 'error');
        } catch { showNotify('Could not save notes', 'error'); }
        setDiscussionSaveLoading(false);
    };

    const lockVisitBill = async () => {
        const pid = activePatientIdRef.current;
        if (!pid) { showNotify('No active patient', 'warning'); return; }
        if (dashboardOverview?.active_patient?.is_non_clinical_visit) {
            showNotify('This is a visitor meeting — save notes and use Call Next Patient', 'info');
            return;
        }
        if (visitBillStatus.locked) {
            showNotify('Bill already submitted. Use Recall & Edit to change it.', 'warning');
            return;
        }
        if (nextApptNeeded === null) { showNotify('Select Yes or No for next appointment', 'warning'); return; }
        const nextVisitLines = billableTreatments.filter(t => nextVisitPlanned[t.id || t.name]);
        if (nextApptNeeded === true && nextVisitLines.length === 0) {
            showNotify('Select treatments planned for the next visit', 'warning');
            return;
        }
        setLockBillLoading(true);
        try {
            const res = await fetch(`${API_BASE}/doctor/visit/lock-bill`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({
                    patient_id: pid,
                    procedures: selectedProcedureLines.map(t => ({
                        id: t.id,
                        description: t.name,
                        unit_price: t.cost,
                        quantity: 1,
                    })),
                    next_visit_treatments: nextVisitLines.map(t => ({
                        id: t.id,
                        name: t.name,
                        unit_price: t.cost,
                    })),
                    discount: discountPreview > 0 ? {
                        scope: billDiscount.scope,
                        type: billDiscount.type,
                        value: Number(billDiscount.value) || 0,
                    } : null,
                    consultation: consultationForm,
                    next_appointment: nextApptNeeded === true,
                    visit_type: visitType,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showNotify(`Bill submitted — ${data.invoice_number} (₹${(data.total || 0).toLocaleString('en-IN')})`, 'success');
                setVisitBillStatus(s => ({
                    ...s,
                    state: 'submitted',
                    locked: true,
                    can_recall: true,
                    invoice_number: data.invoice_number || s.invoice_number,
                    total: data.total ?? s.total,
                    visit_type: data.visit_type || visitType,
                    is_follow_up: !!data.is_follow_up,
                }));
                loadDashboardOverview();
                loadVisitBillStatus(pid);
                loadAppointments();
            } else showNotify(data.error || 'Could not lock bill', 'error');
        } catch { showNotify('Could not lock bill', 'error'); }
        setLockBillLoading(false);
    };

    useEffect(() => {
        const ap = dashboardOverview?.active_patient;
        const pid = ap?.user_id;
        activePatientIdRef.current = pid || null;

        const nonClinicalAp = !!ap?.is_non_clinical_visit;

        const contextKey = (() => {
            if (nonClinicalAp && pid) return `nc:${String(pid)}`;
            if (pid) return String(pid);
            return '';
        })();

        if (nonClinicalAp && pid) {
            billingChairContextKeyRef.current = contextKey;
            visitBillFetchGenRef.current += 1;
            setDiscussionNotes(ap.discussion_notes || '');
            setVisitType('regular');
            visitBillProceduresApplied.current = false;
            setVisitBillStatus(mkNonClinicalVisitBill());
            return;
        }

        if (contextKey !== billingChairContextKeyRef.current) {
            billingChairContextKeyRef.current = contextKey;
            visitBillProceduresApplied.current = false;
            if (!pid) {
                visitBillFetchGenRef.current += 1;
                setVisitBillStatus(mkEmptyClinicalVisitBill());
                return;
            }
            /* Clear prior patient's bill snapshot before the authoritative bill-status response lands. */
            setVisitBillStatus(mkEmptyClinicalVisitBill());
        }

        if (!pid || view !== 'dashboard') {
            return;
        }

        loadActiveClinical(pid);
        loadVisitBillStatus(pid);
    }, [dashboardOverview, view]);

    useEffect(() => {
        if (view === 'today-summary') loadDashboardOverview();
    }, [view]);

    useEffect(() => {
        const billableNonConsult = treatmentCatalog.filter((t) => (t.category || 'general') !== 'consultation');
        if (billLocked || !billableNonConsult.length || visitBillProceduresApplied.current) return;
        const raw = visitBillStatus.procedure_ids;
        const normIds = (raw || []).map((x) => String(x ?? '').trim()).filter(Boolean);
        visitBillProceduresApplied.current = true;
        if (normIds.length === 0) {
            setSelectedTreatments({});
            return;
        }
        const lowered = normIds.map((x) => x.toLowerCase());
        const simpleSlug = (s) =>
            String(s || '')
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '');
        const sel = {};
        billableNonConsult.forEach((t) => {
            const key = t.id || t.name;
            const tid = String(t.id ?? '').trim();
            const tnameSlug = simpleSlug(t.name);
            const matches = lowered.some((rid) => (
                (tid && rid === tid.toLowerCase())
                || rid === String(key).toLowerCase()
                || (tnameSlug && rid === tnameSlug)
            ));
            if (matches) sel[key] = true;
        });
        setSelectedTreatments(sel);
    }, [billLocked, visitBillStatus.procedure_ids, treatmentCatalog.length]);

    // Initial Load — runs once on mount, no interval
    useEffect(() => {
        const { user: adminU } = getRoleAuth(ADMIN_AUTH_ROLE);
        const { user: docU } = getRoleAuth('doctor');
        const clinicalAdmin = canActAsClinicalDoctor(adminU) && getClinicalWorkspace() === 'doctor';
        const u = clinicalAdmin ? adminU : docU;
        if (u) setUser(u);

        const profileHeaders = clinicalAdmin
            ? { Authorization: `Bearer ${getClinicalDoctorToken()}`, 'Content-Type': 'application/json' }
            : getAuthHeaders('doctor');

        fetch(`${API_BASE}/user/profile`, { headers: profileHeaders })
            .then(res => res.json())
            .then(data => {
                if (data.success && data.user) {
                    setUser(data.user);
                    if (clinicalAdmin) {
                        setRoleAuth(ADMIN_AUTH_ROLE, getClinicalDoctorToken(), data.user, { preserveWorkspace: true });
                    } else {
                        sessionStorage.setItem('doctor_user', JSON.stringify(data.user));
                    }
                }
            })
            .catch(console.error);

        connectSocket(clinicalAdmin ? ADMIN_AUTH_ROLE : 'doctor');
        loadData();
        loadDashboardStats();
        loadDashboardOverview();
        loadTreatmentCatalog();
    }, []);

    // Push a notification into the bell
    const pushNotification = useCallback((msg, type = 'info') => {
        setNotifications(prev => [{ id: Date.now(), message: msg, type, time: formatTime12h(new Date()) }, ...prev].slice(0, 30));
    }, []);

    // Real-time socket events — mutate state directly, no re-fetching
    useRealtimeEvents({
        // Task events: re-fetch tasks/general area AND nurse assignments
        'task_completed': (data) => { const msg = `Task completed: ${data.description || 'A task'}`; showNotify(msg, 'success'); pushNotification(msg, 'success'); loadGeneralData(); loadNurseAssignments(); loadDashboardStats(); loadDashboardOverview(); },
        'task_rejected': (data) => { const msg = `Task rejected by ${data.nurse_name}: ${data.reason}`; showNotify(msg, 'error'); pushNotification(msg, 'error'); loadGeneralData(); loadNurseAssignments(); loadDashboardStats(); },
        // Nurse status changed (online/offline/emergency)
        'nurse_status_changed': (data) => {
            const msg = `Nurse ${data.nurse_name || ''} is now ${data.status}${data.reassigned_tasks ? ` (${data.reassigned_tasks} tasks reassigned)` : ''}`;
            showNotify(msg, data.status === 'emergency' ? 'error' : 'info');
            pushNotification(msg, data.status === 'emergency' ? 'error' : 'info');
            loadNurseAssignments();
            loadGeneralData();
        },
        // New appointment booked (WhatsApp / patient portal / nurse)
        'new_appointment': (data) => {
            const msg = `New appointment: ${data.patient_name || 'Patient'}${data.date ? ' on ' + data.date : ''}`;
            showNotify(msg, 'info');
            pushNotification(msg, 'info');
            loadAppointments();
            loadDashboardStats();
            loadDashboardOverview();
        },
        // Status changed externally (e.g. patient cancels via WhatsApp)
        'appointment_status': (data) => {
            if (data.appointment_id && data.status) {
                setAppointments(prev => {
                    const updated = prev.map(a =>
                        a.appointment_id === data.appointment_id ? { ...a, status: data.status } : a
                    );
                    const pending = updated.filter(a =>
                        a.status === 'pending' || a.status === 'pending_doctor_approval'
                    ).length;
                    setPendingAppointments(pending);
                    return updated;
                });
                loadDashboardOverview();
            }
        },
        'opd_call_next': (data) => {
            const myId = doctorUserRef.current?.user_id || doctorUserRef.current?.id;
            if (data.doctor_id && myId && String(data.doctor_id) !== String(myId)) return;
            showNotify(data.message || 'Patient moved to Call Now — awaiting reception before Consultation.', 'info');
            loadDashboardOverview();
            loadAppointments();
        },
        'payment_recorded': (data) => {
            const pid = data?.patient_id;
            const ov = dashboardOverviewRef.current?.active_patient;
            const chairId = ov?.user_id ? String(ov.user_id) : '';
            if (pid && chairId && String(pid) === chairId) {
                loadVisitBillStatus(pid);
            }
            loadDashboardOverview();
            loadDashboardStats();
        },
        'schedule_updated': () => {
            loadAppointments();
            loadGeneralData();
            loadDashboardOverview();
        },
        // Inventory updated (consume / add / restock)
        'inventory_updated': (data) => {
            showNotify(`Inventory ${data.action || 'updated'}: ${data.name || 'item'}`, 'info');
            setInventoryRefreshKey(k => k + 1);
        }
    }, null, null, 'doctor');

    const showNotify = useCallback((msg, type = 'info') => {
        setNotification({ message: msg, type });
        setTimeout(() => setNotification(null), 3000);
    }, []);

    // Load appointments from API — called only on initial mount and manual Refresh.
    // On any error the existing list stays visible.
    const loadAppointments = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/appointments`, {
                headers: getDoctorApiHeaders(),
                cache: 'no-store'
            });
            if (!res.ok) return;
            const data = await res.json();
            if (data.success) {
                const apts = data.appointments || [];
                setAppointments(apts);
                setPendingAppointments(
                    typeof data.pending_count === 'number'
                        ? data.pending_count
                        : apts.filter(a => a.status === 'pending' || a.status === 'pending_doctor_approval').length
                );
            }
        } catch {
            // Keep whatever is currently shown — do not clear on network error
        }
    };

    // Load general data (patients / handoffs / nurses / tasks) — used by auto-refresh.
    // Does NOT touch appointments so the appointments list stays stable.
    const loadGeneralData = async () => {
        try {
            const headers = getAuthHeaders('doctor');
            const options = { headers, cache: 'no-store' };
            const [pRes, hRes, nRes, tRes, scRes] = await Promise.all([
                fetch(`${API_BASE}/doctor/patients`, options),
                fetch(`${API_BASE}/doctor/handoffs`, options),
                fetch(`${API_BASE}/doctor/nurses`, options),
                fetch(`${API_BASE}/doctor/tasks`, options),
                fetch(`${API_BASE}/doctor/schedule`, options),
            ]);
            const pData  = await pRes.json();
            const hData  = await hRes.json();
            const nData  = await nRes.json();
            const tData  = await tRes.json();
            const scData = await scRes.json();
            setPatients(pData.patients || []);
            setHandoffs(hData.handoffs || []);
            setNurses(nData.nurses || []);
            setTasks(tData.tasks || []);
            if (scData.success) setDoctorWeeklySchedule(scData.schedules || []);
            setStats({
                patients: pData.patients?.length || 0,
                plans: 0,
                tasks: (tData.tasks || []).filter(t => t.status === 'pending').length,
                handoffs: hData.handoffs?.length || 0
            });
        } catch (error) {
        }
    };

    // Full initial load: general data + appointments together
    const loadData = async (showLoading = true) => {
        if (showLoading) setLoading(true);
        await Promise.all([loadGeneralData(), loadAppointments()]);
        if (showLoading) setLoading(false);
    };

    // Load dashboard KPI stats
    const loadDashboardStats = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/dashboard-stats`, {
                headers: getDoctorApiHeaders(), cache: 'no-store'
            });
            const data = await res.json();
            if (data.success) setDashboardStats(data.stats);
        } catch { /* silent */ }
    };

    const loadDashboardOverview = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/dashboard-overview`, {
                headers: getDoctorApiHeaders(), cache: 'no-store'
            });
            const data = await res.json();
            if (data.success) {
                setDashboardOverview(data.overview);
                dashboardOverviewRef.current = data.overview;
                return data.overview;
            }
        } catch { /* silent */ }
        return null;
    };

    const isOpdChairEmpty = (ov) => {
        const o = ov || dashboardOverviewRef.current;
        return !o?.active_patient && !o?.opd_queue_state?.has_active_patient;
    };

    const handleOpdQueueRealtime = useCallback(async (data) => {
        const myId = doctorUserRef.current?.user_id || doctorUserRef.current?.id;
        if (data?.doctor_id && myId && String(data.doctor_id) !== String(myId)) return;

        const status = (data?.status || '').toLowerCase();
        const chairEmpty = isOpdChairEmpty();

        if (status === 'in-consultation') {
            if (!chairEmpty) {
                loadDashboardOverview();
                return;
            }
            const overview = await loadDashboardOverview();
            const ap = overview?.active_patient;
            if (ap?.user_id) {
                showNotify(
                    data.patient_name
                        ? `${data.patient_name} is in your chair — loaded from front desk`
                        : 'Patient moved to consultation',
                    'success',
                );
                await loadActiveClinical(ap.user_id);
                await loadVisitBillStatus(ap.user_id);
            } else {
                showNotify('Patient sent to consultation — refreshing…', 'info');
            }
            loadAppointments();
            return;
        }

        if (data?.patient_name) {
            showNotify(`OPD: ${data.patient_name} — ${status.replace(/-/g, ' ')}`, 'info');
        }
        loadDashboardOverview();
        loadAppointments();
    }, []);

    useEffect(() => {
        doctorUserRef.current = user;
    }, [user]);

    useEffect(() => {
        dashboardOverviewRef.current = dashboardOverview;
    }, [dashboardOverview]);

    useEffect(() => {
        const socket = connectSocket('doctor');
        if (!socket) return;

        const onOpdUpdate = (data) => { handleOpdQueueRealtime(data); };
        const onOpdChair = (data) => { handleOpdQueueRealtime({ ...data, status: 'in-consultation' }); };

        socket.on('opd_queue_updated', onOpdUpdate);
        socket.on('opd_patient_in_chair', onOpdChair);

        return () => {
            socket.off('opd_queue_updated', onOpdUpdate);
            socket.off('opd_patient_in_chair', onOpdChair);
        };
    }, [handleOpdQueueRealtime]);

    /** Only when dashboard + chair empty: slow catch-up refreshes without hammering API.
     *  OPD mutations use socket handlers; this backs missed events / offline gaps. */
    useEffect(() => {
        if (view !== 'dashboard') return undefined;
        if (!isOpdChairEmpty()) return undefined;

        const tick = () => {
            if (document.visibilityState !== 'visible') return;
            if (isOpdChairEmpty()) loadDashboardOverview();
        };

        const poll = setInterval(tick, 45000);

        const onVisibility = () => {
            if (document.visibilityState === 'visible') tick();
        };
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            clearInterval(poll);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [view, dashboardOverview?.active_patient?.user_id, dashboardOverview?.opd_queue_state?.has_active_patient]);

    // Debounced global search
    const handleSearch = (query) => {
        setSearchQuery(query);
        if (searchTimeout.current) clearTimeout(searchTimeout.current);
        if (!query || query.length < 2) {
            setSearchResults({ patients: [], tasks: [] });
            setShowSearchResults(false);
            return;
        }
        searchTimeout.current = setTimeout(async () => {
            try {
                const res = await fetch(`${API_BASE}/doctor/search?q=${encodeURIComponent(query)}`, {
                    headers: getAuthHeaders('doctor')
                });
                const data = await res.json();
                if (data.success) {
                    setSearchResults({ patients: data.patients || [], tasks: data.tasks || [] });
                    setShowSearchResults(true);
                }
            } catch { /* silent */ }
        }, 300);
    };

    // Load unassigned tasks (for warning panel)
    const loadUnassignedTasks = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/unassigned-tasks`, {
                headers: getAuthHeaders('doctor')
            });
            const data = await res.json();
            if (data.success) {
                setUnassignedTasks(data.tasks || []);
            }
        } catch (e) {
        }
    };

    const loadVendorRequestCount = async () => {
        try {
            const res = await fetch(`${API_BASE}/chat/requests?direction=received&status=pending`, {
                headers: getAuthHeaders('doctor')
            });
            const data = await res.json();
            if (data.success) setVendorPendingCount(data.count || 0);
        } catch (e) { /* silent */ }
    };

    // Submit scheduled medication
    const submitScheduledMedication = async (e) => {
        e.preventDefault();
        if (!scheduledMedForm.patient_id || !scheduledMedForm.medication_name || scheduledMedForm.shifts.length === 0) {
            showNotify('Please fill all required fields', 'error');
            return;
        }
        try {
            setLoading(true);
            const res = await fetch(`${API_BASE}/doctor/scheduled-medication`, {
                method: 'POST',
                headers: getAuthHeaders('doctor'),
                body: JSON.stringify(scheduledMedForm)
            });
            const data = await res.json();
            if (data.success) {
                showNotify(`${data.tasks_generated} medication tasks created!`, 'success');
                setShowScheduledMed(false);
                setScheduledMedForm({
                    patient_id: '',
                    medication_name: '',
                    shifts: [],
                    start_date: new Date().toISOString().split('T')[0],
                    end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    notes: ''
                });
                loadGeneralData();
                loadUnassignedTasks();
                if (data.tasks_unassigned > 0) {
                    showNotify(`Warning: ${data.tasks_unassigned} tasks could not be assigned.`, 'warning');
                }
            } else {
                showNotify(data.error || 'Failed to create medication tasks', 'error');
            }
        } catch (e) {
            showNotify('Error creating medication tasks', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleAddNurse = async (e) => {
        e.preventDefault();
        if (nurseForm.password !== nurseForm.confirm_password) {
            return showNotify("Passwords don't match", 'error');
        }
        try {
            const res = await fetch(`${API_BASE}/doctor/nurses`, {
                method: 'POST',
                headers: getAuthHeaders('doctor'),
                body: JSON.stringify(nurseForm)
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Nurse Added', 'success');
                setShowAddNurse(false);
                setNurseForm({ full_name: '', employee_id: '', email: '', password: '', confirm_password: '', department: '', phone: '' });
                loadGeneralData();
            } else showNotify(data.error || 'Failed to add nurse', 'error');
        } catch (e) { showNotify('Network Error', 'error'); }
    };

    const handleDeleteNurse = async (id) => {
        if (!window.confirm('Remove this nurse?')) return;
        try {
            const res = await fetch(`${API_BASE}/doctor/nurses/${id}`, {
                method: 'DELETE', headers: getAuthHeaders('doctor')
            });
            if (res.ok) {
                showNotify('Nurse Removed', 'success');
                setNurses(prev => prev.filter(n => n.user_id !== id));
            } else showNotify('Failed', 'error');
        } catch (e) { showNotify('Network Error', 'error'); }
    };

    // === NEW API FUNCTIONS FOR ENHANCED VIEWS ===
    
    const loadNurseAssignments = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/nurse-assignments`, {
                headers: getAuthHeaders('doctor'),
                cache: 'no-store'
            });
            const data = await res.json();
            if (data.success) {
                setNurseAssignments(data.assignments || []);
            } else {
                showNotify(data.error || 'Failed to load nurse assignments', 'error');
            }
        } catch (e) {
            showNotify('Failed to load nurse assignments', 'error');
        }
    };

    const loadMedicationHistory = async (patientId) => {
        try {
            const res = await fetch(`${API_BASE}/doctor/patients/${patientId}/medication-history`, {
                headers: getAuthHeaders('doctor'),
                cache: 'no-store'
            });
            const data = await res.json();
            if (data.success) {
                setMedicationHistory(data.medications || []);
                setSelectedMedicationPatient(patientId);
            } else {
                showNotify(data.error || 'Failed to load medication history', 'error');
            }
        } catch (e) {
            showNotify('Failed to load medication history', 'error');
        }
    };

    const loadNurseDetails = async (nurseId) => {
        try {
            const res = await fetch(`${API_BASE}/doctor/nurse-details/${nurseId}`, {
                headers: getAuthHeaders('doctor'),
                cache: 'no-store'
            });
            const data = await res.json();
            if (data.success) {
                setSelectedNurseDetails(data.nurse);
                setView('nurse-details');
            } else {
                showNotify(data.error || 'Failed to load nurse details', 'error');
            }
        } catch (e) {
            showNotify('Failed to load nurse details', 'error');
        }
    };

    const loadPrescriptions = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/prescriptions`, { headers: getAuthHeaders('doctor') });
            const data = await res.json();
            if (data.success) setPrescriptions(data.prescriptions || []);
            else showNotify(data.error || 'Failed to load prescriptions', 'error');
        } catch { showNotify('Failed to load prescriptions', 'error'); }
    };

    const createPrescription = async () => {
        const pid = (prescriptionForm.patient_id || '').trim();
        const email = (prescriptionForm.patient_email || '').trim();
        if (!pid && !email) return showNotify('No active patient — seat a patient in consultation first, then reopen this form.', 'error');
        const validItems = prescriptionForm.items.filter(i => i.medication.trim());
        if (!validItems.length) return showNotify('Add at least one medicine', 'error');
        try {
            const res = await fetch(`${API_BASE}/doctor/prescriptions`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ ...prescriptionForm, items: validItems })
            });
            const data = await res.json();
            if (data.success) {
                const msg = data.billed
                    ? 'Prescription created — medicines added to patient\'s IPD bill'
                    : 'Prescription created';
                showNotify(msg, 'success');
                setShowCreatePrescription(false);
                setPrescriptionForm({ patient_id: '', patient_email: '', patient_name: '', diagnosis: '', notes: '', items: [emptyItem()] });
                loadPrescriptions();
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error creating prescription', 'error'); }
    };

    /** New Prescription modal always targets whoever is seated in consultation (doctor overview). */
    useEffect(() => {
        if (!showCreatePrescription) return;
        const ap = dashboardOverview?.active_patient;
        if (ap?.user_id) {
            setPrescriptionForm((f) => ({
                ...f,
                patient_id: String(ap.user_id),
                patient_email: ap.email || '',
                patient_name: ap.name || '',
            }));
        } else {
            setPrescriptionForm((f) => ({ ...f, patient_id: '', patient_email: '', patient_name: '' }));
        }
    }, [showCreatePrescription, dashboardOverview?.active_patient?.user_id]);

    const cancelPrescription = async (id) => {
        if (!window.confirm('Cancel this prescription order?')) return;
        try {
            const res = await fetch(`${API_BASE}/doctor/prescriptions/${id}`, {
                method: 'PATCH', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ status: 'cancelled' })
            });
            const data = await res.json();
            if (data.success) { showNotify('Prescription cancelled', 'success'); loadPrescriptions(); }
            else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error cancelling prescription', 'error'); }
    };

    const updateRxItem = (idx, field, value) =>
        setPrescriptionForm(f => ({ ...f, items: f.items.map((it, i) => i === idx ? { ...it, [field]: value } : it) }));
    const addRxItem = () =>
        setPrescriptionForm(f => ({ ...f, items: [...f.items, emptyItem()] }));
    const removeRxItem = (idx) =>
        setPrescriptionForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

    const loadLabOrders = async () => {
        try {
            const res = await fetch(`${API_BASE}/doctor/lab-orders`, { headers: getAuthHeaders('doctor') });
            const data = await res.json();
            if (data.success) setLabOrders(data.orders || []);
            else showNotify(data.error || 'Failed to load lab orders', 'error');
        } catch { showNotify('Failed to load lab orders', 'error'); }
    };

    const loadPatientClinicalData = async (patient) => {
        const pid = patient?.patient_id || patient?.id;
        if (!pid) return;
        setPatientChartLoading(true);
        const headers = getAuthHeaders('doctor');
        const emailQ = patient?.email ? encodeURIComponent(patient.email) : null;
        try {
            const fetches = [
                fetch(`${API_BASE}/doctor/patients/${pid}/clinical-bundle`, { headers, cache: 'no-store' }),
            ];
            if (emailQ) {
                fetches.push(
                    fetch(`${API_BASE}/doctor/prescriptions?patient_email=${emailQ}`, { headers, cache: 'no-store' }),
                    fetch(`${API_BASE}/doctor/lab-orders?patient_email=${emailQ}`, { headers, cache: 'no-store' }),
                    fetch(`${API_BASE}/doctor/consultations?patient_email=${emailQ}`, { headers, cache: 'no-store' }),
                );
            }
            const results = await Promise.all(fetches);
            const bundleData = await results[0].json();
            if (bundleData.success) {
                setPatientChartBundle({
                    imaging: bundleData.imaging || [],
                    clinical_notes: bundleData.clinical_notes || [],
                    timeline: bundleData.timeline || [],
                    latest_consultation: bundleData.latest_consultation,
                    next_visit_plan: bundleData.next_visit_plan,
                    visit_bill: bundleData.visit_bill,
                    bill_summary: bundleData.bill_summary,
                    bill_line_items: bundleData.bill_line_items || [],
                    upcoming_appointments: bundleData.upcoming_appointments || [],
                });
                const latest = bundleData.latest_consultation;
                if (latest) {
                    setConsultationForm({
                        diagnosis: latest.diagnosis || latest.assessment || '',
                        treatment: latest.treatment || latest.plan || '',
                        teeth_affected: latest.teeth_affected || latest.chief_complaint || '',
                        next_steps: latest.next_steps || latest.subjective || '',
                        additional_notes: latest.additional_notes || latest.objective || '',
                    });
                }
            } else {
                setPatientChartBundle(null);
            }
            if (emailQ && results.length > 1) {
                const [rxData, labData, consultData] = await Promise.all([
                    results[1].json(), results[2].json(), results[3].json(),
                ]);
                if (rxData.success) setPatientPrescriptions(rxData.prescriptions || []);
                if (labData.success) setPatientLabOrders(labData.orders || []);
                if (consultData.success) setPatientConsultations(consultData.consultations || []);
            }
        } catch {
            setPatientChartBundle(null);
        }
        setPatientChartLoading(false);
    };

    const selectPatientForChart = (p) => {
        setSelectedPatient(p);
        setPatientTab(0);
        loadPatientClinicalData(p);
        setView('patient-details');
    };

    const openChartPatientXray = () => {
        const pid = selectedPatient?.patient_id;
        if (!pid) return;
        activePatientIdRef.current = pid;
        setShowXrayDialog(true);
    };

    const openChartPatientNotes = async () => {
        const pid = selectedPatient?.patient_id;
        if (!pid) return;
        activePatientIdRef.current = pid;
        await loadActiveClinical(pid);
        setShowClinicalNotesDialog(true);
    };

    const openChartPatientTimeline = () => {
        setActiveClinical({
            imaging: patientChartBundle?.imaging || [],
            clinical_notes: patientChartBundle?.clinical_notes || [],
            timeline: patientChartBundle?.timeline || [],
            active_appointment_id: null,
        });
        setShowClinicalTimeline(true);
    };

    const isSelectedPatientInChair = () => {
        const ap = dashboardOverview?.active_patient;
        const pid = selectedPatient?.patient_id;
        return ap?.user_id && pid && String(ap.user_id) === String(pid);
    };

    const createPatientConsultation = async () => {
        if (!selectedPatient?.email) return showNotify('No patient selected', 'error');
        try {
            const res = await fetch(`${API_BASE}/doctor/consultations`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ ...consultationForm, patient_email: selectedPatient.email, patient_name: selectedPatient.patient_name })
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Consultation note saved', 'success');
                setShowCreateConsultation(false);
                setConsultationForm({ diagnosis: '', treatment: '', teeth_affected: '', next_steps: '', additional_notes: '' });
                loadPatientClinicalData(selectedPatient);
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error saving note', 'error'); }
    };

    const createPatientRx = async () => {
        const validItems = patientRxForm.items.filter(i => i.medication.trim());
        if (!validItems.length) return showNotify('Add at least one medicine', 'error');
        if (!selectedPatient?.email) return showNotify('No patient selected', 'error');
        try {
            const res = await fetch(`${API_BASE}/doctor/prescriptions`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ ...patientRxForm, items: validItems, patient_email: selectedPatient.email, patient_name: selectedPatient.patient_name })
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Prescription created', 'success');
                setShowPatientRx(false);
                setPatientRxForm({ diagnosis: '', notes: '', items: [emptyItem()] });
                loadPatientClinicalData(selectedPatient);
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const createPatientLabOrder = async () => {
        if (!patientLabOrderForm.test_name) return showNotify('Test name is required', 'error');
        if (!selectedPatient?.email) return showNotify('No patient selected', 'error');
        try {
            const res = await fetch(`${API_BASE}/doctor/lab-orders`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ ...patientLabOrderForm, patient_email: selectedPatient.email, patient_name: selectedPatient.patient_name })
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Lab order created', 'success');
                setShowPatientLabOrder(false);
                setPatientLabOrderForm({ test_name: '', test_category: '', urgency: 'normal', notes: '' });
                loadPatientClinicalData(selectedPatient);
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const createLabOrder = async () => {
        if (!labOrderForm.patient_email || !labOrderForm.test_name) {
            return showNotify('Patient and test name are required', 'error');
        }
        try {
            const res = await fetch(`${API_BASE}/doctor/lab-orders`, {
                method: 'POST', headers: getAuthHeaders('doctor'),
                body: JSON.stringify(labOrderForm)
            });
            const data = await res.json();
            if (data.success) {
                showNotify('Lab order created', 'success');
                setShowCreateLabOrder(false);
                setLabOrderForm({ patient_id: '', patient_email: '', patient_name: '', test_name: '', test_category: '', urgency: 'normal', notes: '' });
                loadLabOrders();
            } else showNotify(data.error || 'Failed', 'error');
        } catch { showNotify('Error creating lab order', 'error'); }
    };

    const handleChatSubmit = async (e) => {
        e.preventDefault();
        if (!chatQuestion.trim()) return;
        const q = chatQuestion;
        setChatMessages(p => [...p, { type: 'user', text: q }]);
        setChatQuestion('');
        setChatLoading(true);
        try {
            const res = await fetch(`${API_BASE}/nurse/chatbot/all-patients`, {
                method: 'POST',
                headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ question: q })
            });
            const data = await res.json();
            setChatMessages(p => [...p, { type: 'bot', text: data.success ? data.answer : 'Error' }]);
            setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        } catch (e) {
            setChatMessages(p => [...p, { type: 'bot', text: 'Error' }]);
        }
        setChatLoading(false);
    };

    const handleAppointmentAction = async (appointmentId, action, rejectionReason = '') => {
        const statusMap = { approve: 'approved', reject: 'rejected', complete: 'completed' };
        const newStatus = statusMap[action] || action;

        // --- Optimistic update: change status in local state immediately ---
        // This means the UI never blanks — the card just moves tabs instantly.
        const prevAppointments = appointments;
        const prevPending = pendingAppointments;

        setAppointments(prev =>
            prev.map(a => a.appointment_id === appointmentId ? { ...a, status: newStatus } : a)
        );
        // Recalculate pending badge count straight away
        setAppointments(prev => {
            const pending = prev.filter(a =>
                a.status === 'pending' || a.status === 'pending_doctor_approval'
            ).length;
            setPendingAppointments(pending);
            return prev;
        });

        // --- API call in background ---
        try {
            const res = await fetch(`${API_BASE}/doctor/appointments/${appointmentId}`, {
                method: 'PATCH',
                headers: getAuthHeaders('doctor'),
                body: JSON.stringify({ status: newStatus, rejection_reason: rejectionReason })
            });
            const data = await res.json();
            if (data.success) {
                showNotify(
                    newStatus === 'approved' ? 'Appointment approved'
                    : newStatus === 'rejected' ? 'Appointment rejected'
                    : 'Appointment marked complete',
                    'success'
                );
                loadDashboardOverview();
                loadAppointments();
            } else {
                // Revert optimistic change if API failed
                setAppointments(prevAppointments);
                setPendingAppointments(prevPending);
                showNotify(data.error || 'Failed to update appointment', 'error');
            }
        } catch {
            // Revert on network error
            setAppointments(prevAppointments);
            setPendingAppointments(prevPending);
            showNotify('Network error — please try again', 'error');
        }
    };



    const handleLogout = () => {
        authLogout('doctor');
    };

    // Helper for Timeline
    const renderTimeline = (handoffList) => (
        <Stack spacing={4} sx={{ position: 'relative', py: 4 }}>
            {/* Vertical Line */}
            <Box sx={{ position: 'absolute', left: { xs: 24, md: '50%' }, top: 0, bottom: 0, width: 2, bgcolor: 'divider', transform: 'translateX(-50%)' }} />
            
            {handoffList.length === 0 ? (
                <Paper sx={{ p: 6, textAlign: 'center', bgcolor: 'action.hover', borderRadius: 4 }}>
                    <AssignmentOutlinedIcon sx={{ fontSize: 48, mb: 2, color: "text.secondary" }} />
                    <Typography color="text.secondary">No observations recorded for this patient.</Typography>
                </Paper>
            ) : (
                handoffList.map((h, idx) => {
                    const matchedPatient = patients.find(p => p.patient_id === h.patient_id);
                    const getValidName = (...candidates) => {
                         return candidates.find(c => c && c !== 'Not mentioned' && c !== 'Unknown' && c.trim() !== '') || h.patient_id;
                    };
                    const patientName = getValidName(h.patient_name, matchedPatient?.patient_name, h.structured_report?.patient_name);
                    const isLeft = idx % 2 === 0;

                    return (
                        <Box key={h.handoff_id || idx} sx={{ display: 'flex', justifyContent: { xs: 'flex-start', md: isLeft ? 'flex-start' : 'flex-end' }, position: 'relative', width: '100%' }}>
                            {/* Dot */}
                            <Box 
                                sx={{ 
                                    position: 'absolute', 
                                    left: { xs: 24, md: '50%' }, 
                                    top: 24, 
                                    width: 12, 
                                    height: 12, 
                                    borderRadius: '50%', 
                                    bgcolor: 'primary.main', 
                                    border: 4, 
                                    borderColor: 'background.default',
                                    transform: 'translateX(-50%)',
                                    zIndex: 2
                                }} 
                            />
                            
                            <Card 
                                variant="outlined" 
                                onClick={() => setSelectedHandoff(h)}
                                sx={{ 
                                    width: { xs: 'calc(100% - 56px)', md: '45%' }, 
                                    ml: { xs: '56px', md: 0 },
                                    cursor: 'pointer',
                                    transition: '0.2s',
                                    borderRadius: 3,
                                    '&:hover': { boxShadow: 4, transform: 'translateY(-2px)', borderColor: 'primary.main' }
                                }}
                            >
                                <CardContent sx={{ p: 2.5 }}>
                                    <Stack spacing={2}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <Box>
                                                <Typography variant="h6" sx={{ fontWeight: 800, color: 'primary.main', lineHeight: 1.2 }}>{patientName}</Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>Nurse: {h.nurse_name} • {h.shift || 'Shift'}</Typography>
                                            </Box>
                                            <Chip label={formatDate(h.timestamp)} size="small" variant="soft" />
                                        </Box>

                                        <Box sx={{ bgcolor: 'background.default', p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
                                            <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
                                                {h.structured_report?.observation || h.structured_report?.Observation || h.transcript || "No notes."}
                                            </Typography>
                                            {(h.structured_report?.recommendation || h.structured_report?.Recommendation) && (
                                                <Typography variant="caption" sx={{ mt: 1, display: 'block', fontWeight: 600, color: 'warning.main' }}>
                                                    Rec: {h.structured_report?.recommendation || h.structured_report?.Recommendation}
                                                </Typography>
                                            )}
                                        </Box>

                                        <Typography variant="caption" sx={{ textAlign: 'right', fontWeight: 700, color: 'primary.main', display: 'block' }}>
                                            View Full Report 
                                        </Typography>
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Box>
                    );
                })
            )}
        </Stack>
    );


    // Notification popover anchor
    const [notifAnchor, setNotifAnchor] = useState(null);
    const [profileAnchor, setProfileAnchor] = useState(null);
    const [searchAnchor, setSearchAnchor] = useState(null);

    const drawerWidth = sidebarCollapsed ? DRAWER_WIDTH_COLLAPSED : DRAWER_WIDTH;

    // Sidebar nav sections
    const navSections = [
        {
            title: 'Overview',
            items: [
                { key: 'dashboard', icon: <DashboardOutlinedIcon />, label: 'Dashboard' },
                { key: 'patients', icon: <PeopleOutlineIcon />, label: 'My Patients' },
            ]
        },
        {
            title: 'Schedule',
            items: [
                { key: 'appointments', icon: <CalendarTodayOutlinedIcon />, label: 'My Calendar' },
                { key: 'today-summary', icon: <SummarizeOutlinedIcon />, label: "Today's Summary" },
                { key: '_schedule_mgr', icon: <SettingsOutlinedIcon />, label: 'Manage Slots', onClick: () => setShowScheduleManager(true) },
            ]
        },
        {
            title: 'Communications',
            items: [
                { key: 'messages', icon: <MessageOutlinedIcon />, label: 'Messages' },
            ]
        },
    ];

    // KPI card config
    const kpiCards = [
        { key: 'patients', label: 'Active Patients', color: '#1890ff', icon: <PeopleOutlineIcon />, nav: 'patients' },
        { key: 'pending_tasks', label: 'Pending Tasks', color: '#faad14', icon: <AssignmentOutlinedIcon />, nav: 'tasks' },
        { key: 'handoffs_today', label: 'Handoffs Today', color: '#2563eb', icon: <SwapHorizIcon />, nav: 'handoffs' },
        { key: 'appointments', label: 'Appointments', color: '#13c2c2', icon: <CalendarTodayOutlinedIcon />, nav: 'appointments' },
    ];

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 18) return "Good afternoon";
        return "Good evening";
    };

    if (clinicalChief && getClinicalWorkspace() !== 'doctor') {
        return <Navigate to="/admin-dashboard" replace />;
    }

    return (
        <Box sx={{ display: 'flex', height: '100vh', bgcolor: 'background.default' }}>
            {/* ======================== SIDEBAR ======================== */}
            <Drawer
                variant="permanent"
                sx={{
                    width: drawerWidth,
                    flexShrink: 0,
                    transition: 'width 0.3s',
                    '& .MuiDrawer-paper': {
                        width: drawerWidth,
                        boxSizing: 'border-box',
                        transition: 'width 0.3s',
                        overflowX: 'hidden',
                        bgcolor:'background.paper'
                    }
                }}
            >
                {/* Logo / Brand */}
                <Box sx={{ 
                    px: sidebarCollapsed ? 1 : 2, 
                    display: 'flex', 
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1.5, 
                    borderBottom: 1, 
                    borderColor: 'divider',
                    height: 64,
                    minHeight: 64,
                    boxSizing: 'border-box'
                }}>
                    <Box component="img" src={logoImage} alt={CLINIC_NAME} sx={{ height: 32, width: 'auto', objectFit: 'contain', flexShrink: 0 }} />
                    {!sidebarCollapsed && (
                        <Typography variant="subtitle2" noWrap sx={{ fontWeight: 800, color: 'primary.main', lineHeight: 1.2 }}>
                            {CLINIC_NAME}
                        </Typography>
                    )}
                </Box>

                {clinicalChief && <ClinicalWorkspaceSwitch collapsed={sidebarCollapsed} />}

                {/* Nav Sections */}
                <Box sx={{ flex: 1, overflowY: 'auto', py: 1, px: 1 }}>
                    {navSections.map((section) => (
                        <Box key={section.title} sx={{ mb: 1 }}>
                            {!sidebarCollapsed && (
                                <Typography variant="caption" sx={{ px: 1.5, pt: 2, pb: 0.5, display: 'block', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600, fontSize: '0.65rem' }}>
                                    {section.title}
                                </Typography>
                            )}
                            <List disablePadding>
                                {section.items.map((item) => (
                                    <Tooltip key={item.key} title={sidebarCollapsed ? item.label : ''} placement="right">
                                        <ListItemButton
                                            selected={view === item.key}
                                            onClick={() => { item.onClick ? item.onClick() : setView(item.key); if (item.action) item.action(); }}
                                            sx={{
                                                borderRadius: 1.5,
                                                mb: 0.3,
                                                minHeight: 40,
                                                px: sidebarCollapsed ? 1.5 : 1.5,
                                                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                                            }}
                                        >
                                            <ListItemIcon sx={{ minWidth: sidebarCollapsed ? 0 : 36, justifyContent: 'center', color: view === item.key ? 'primary.main' : 'text.secondary' }}>
                                                {item.icon}
                                            </ListItemIcon>
                                            {!sidebarCollapsed && (
                                                <ListItemText primary={item.label} primaryTypographyProps={{ variant: 'body2', fontWeight: view === item.key ? 600 : 400 }} />
                                            )}
                                            {!sidebarCollapsed && item.badge > 0 && (
                                                <Chip label={item.badge} size="small" color="error" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }} />
                                            )}
                                        </ListItemButton>
                                    </Tooltip>
                                ))}
                            </List>
                        </Box>
                    ))}
                </Box>

                {/* Logout */}
                <Box sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>
                    <ListItemButton onClick={handleLogout} sx={{ borderRadius: 1.5, color: 'error.main' }}>
                        <ListItemIcon sx={{ minWidth: sidebarCollapsed ? 0 : 36, justifyContent: 'center', color: 'error.main' }}>
                            <LogoutIcon fontSize="small" />
                        </ListItemIcon>
                        {!sidebarCollapsed && <ListItemText primary="Logout" primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }} />}
                    </ListItemButton>
                </Box>
            </Drawer>

            {/* ======================== MAIN AREA ======================== */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {/* ── TOP BAR ── */}
                <AppBar position="sticky" color="inherit" sx={{ top: 0, zIndex: 40, boxShadow: 'none', borderBottom: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
                    <Toolbar sx={{ minHeight: 64, height: 64, px: { xs: 1, sm: 2, md: 3 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2, lg: 3 }, flexShrink: 0 }}>
                                <Tooltip title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                                    <IconButton
                                        edge="start"
                                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                                        sx={{ 
                                            mr: 1, 
                                            color: 'text.secondary', 
                                            flexShrink: 0,
                                            bgcolor: 'action.hover',
                                            borderRadius: 2,
                                            p: 1
                                        }}
                                    >
                                        {sidebarCollapsed ? <MenuIcon /> : <MenuOpenIcon />}
                                    </IconButton>
                                </Tooltip>
                                
                                {/* Logo */}
                                <Box component="img" src={logoImage} alt={CLINIC_NAME} sx={{ height: 32, width: 'auto', objectFit: 'contain' }} />

                                <Divider orientation="vertical" flexItem sx={{ height: 32, alignSelf: 'center', my: 'auto' }} />

                                {/* Date Time */}
                                <Box sx={{ minWidth: 140, display: { xs: 'none', md: 'block' } }}>
                                    <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600, fontFamily: 'monospace', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>{formatDate(new Date())}</Typography>
                                    <Typography variant="body2" sx={{ color: '#94a3b8', fontWeight: 600, fontFamily: 'monospace', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>{formatTime12h(new Date(navbarClockMs))}</Typography>
                                </Box>

                                <Divider orientation="vertical" flexItem sx={{ height: 40, alignSelf: 'center', my: 'auto', display: { xs: 'none', md: 'block' } }} />

                                {/* Welcome */}
                                <Box sx={{ display: { xs: 'none', sm: 'block' }, whiteSpace: 'nowrap' }}>
                                    <Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 600 }}>Welcome,</Typography>
                                    <Typography variant="subtitle1" sx={{ color: '#0f172a', fontWeight: 800, lineHeight: 1 }}>{formatDoctorName(user?.full_name, { short: true })}</Typography>
                                </Box>

                                {/* Pill */}
                                <Box sx={{ display: { xs: 'none', xl: 'flex' }, alignItems: 'center', bgcolor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, px: 2, py: 0.75, ml: 1, whiteSpace: 'nowrap' }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Box component="span" sx={{ color: '#2563eb', fontWeight: 900, fontSize: '0.85rem' }}>{patients.length}</Box> Patients
                                    </Typography>
                                    <Divider orientation="vertical" flexItem sx={{ mx: 1.5, height: 16, alignSelf: 'center' }} />
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <Box component="span" sx={{ color: '#16a34a', fontWeight: 900, fontSize: '0.85rem' }}>{dashboardStats?.completed_tasks_today || 0}</Box> Tasks Done
                                    </Typography>
                                </Box>
                            </Box>

                            {/* Search */}
                            <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', px: 3, position: 'relative' }}>
                                <OutlinedInput
                                    size="small"
                                    placeholder="Search Records..."
                                    value={searchQuery}
                                    onChange={e => handleSearch(e.target.value)}
                                    onFocus={() => searchResults.patients.length + searchResults.tasks.length > 0 && setSearchAnchor(document.activeElement)}
                                    onBlur={() => setTimeout(() => setSearchAnchor(null), 200)}
                                    startAdornment={<InputAdornment position="start"><SearchIcon fontSize="small" sx={{ color: '#94a3b8' }} /></InputAdornment>}
                                    sx={{ 
                                        width: '100%', 
                                        maxWidth: 360, 
                                        bgcolor: '#f8fafc', 
                                        borderRadius: 10,
                                        '& fieldset': { borderColor: '#e2e8f0' },
                                        '&:hover fieldset': { borderColor: '#cbd5e1' },
                                        '&.Mui-focused fieldset': { borderColor: '#94a3b8' },
                                        input: { py: 1.2, fontSize: '0.875rem', fontWeight: 500, color: '#334155' }
                                    }}
                                />
                                {/* Search Results Dropdown */}
                                {showSearchResults && (searchResults.patients.length > 0 || searchResults.tasks.length > 0) && (
                                    <Paper sx={{ position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 360, mt: 0.5, zIndex: 50, maxHeight: 320, overflow: 'auto', border: 1, borderColor: 'divider' }}>
                                        {searchResults.patients.length > 0 && (
                                            <>
                                                <Typography variant="caption" sx={{ px: 2, py: 1, display: 'block', bgcolor: 'action.hover', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.disabled', fontWeight: 600 }}>Patients</Typography>
                                                {searchResults.patients.map(p => (
                                                    <MenuItem key={p.patient_id} onClick={() => { const pt = patients.find(pat => pat.patient_id === p.patient_id) || p; setSearchQuery(''); setShowSearchResults(false); selectPatientForChart(pt); }}>
                                                        <Avatar sx={{ width: 28, height: 28, bgcolor: 'primary.lighter', color: 'primary.main', fontSize: '0.75rem', fontWeight: 700, mr: 1.5 }}>{(p.patient_name || '?')[0]}</Avatar>
                                                        <Typography variant="body2" fontWeight={500}>{p.patient_name}</Typography>
                                                    </MenuItem>
                                                ))}
                                            </>
                                        )}
                                        {searchResults.tasks.length > 0 && (
                                            <>
                                                <Typography variant="caption" sx={{ px: 2, py: 1, display: 'block', bgcolor: 'action.hover', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'text.disabled', fontWeight: 600, borderTop: 1, borderColor: 'divider' }}>Tasks</Typography>
                                                {searchResults.tasks.map((t, i) => (
                                                    <MenuItem key={t.task_id || i} onClick={() => { setSearchQuery(''); setShowSearchResults(false); setView('tasks'); }}>
                                                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', mr: 1.5, flexShrink: 0, bgcolor: t.status === 'completed' ? 'success.main' : t.status === 'pending' ? 'warning.main' : 'text.disabled' }} />
                                                        <Box>
                                                            <Typography variant="body2">{t.description || t.task_type || 'Task'}</Typography>
                                                            <Typography variant="caption" color="text.secondary">{t.patient_name || ''} • {t.status}</Typography>
                                                        </Box>
                                                    </MenuItem>
                                                ))}
                                            </>
                                        )}
                                    </Paper>
                                )}
                            </Box>

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2, lg: 3 }, flexShrink: 0 }}>
                                {/* Notifications */}
                                <Tooltip title="Notifications">
                                    <IconButton onClick={(e) => { setNotifAnchor(notifAnchor ? null : e.currentTarget); setProfileAnchor(null); }} size="small" sx={{ color: 'text.secondary' }}>
                                        <Badge variant="dot" invisible={notifications.length === 0} color="error">
                                            <NotificationsNoneIcon fontSize="small" />
                                        </Badge>
                                    </IconButton>
                                </Tooltip>
                                <Popover
                                    open={Boolean(notifAnchor)}
                                    anchorEl={notifAnchor}
                                    onClose={() => setNotifAnchor(null)}
                                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                                    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                                    slotProps={{ paper: { sx: { width: 320, maxHeight: 400, mt: 1 } } }}
                                >
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                                        <Typography variant="subtitle1">Notifications</Typography>
                                        {notifications.length > 0 && <Button size="small" color="error" onClick={() => setNotifications([])}>Clear</Button>}
                                    </Box>
                                    {notifications.length === 0 ? (
                                        <Typography variant="body2" sx={{ py: 6, textAlign: 'center', color: 'text.disabled' }}>No notifications</Typography>
                                    ) : (
                                        notifications.map(n => (
                                            <Box key={n.id} sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                                                <Typography variant="body2">{n.message}</Typography>
                                                <Typography variant="caption" color="text.disabled">{n.time}</Typography>
                                            </Box>
                                        ))
                                    )}
                                </Popover>

                                <ThemeToggle />

                                <Divider orientation="vertical" flexItem sx={{ height: 40, alignSelf: 'center', my: 'auto', display: { xs: 'none', sm: 'block' } }} />

                                {/* Profile */}
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }} onClick={(e) => { setProfileAnchor(profileAnchor ? null : e.currentTarget); setNotifAnchor(null); }}>
                                    <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' }, whiteSpace: 'nowrap' }}>
                                        <Typography variant="subtitle2" sx={{ color: '#0f172a', fontWeight: 800 }}>{formatDoctorName(user?.full_name, { short: true })}</Typography>
                                        <Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 600 }}>Specialist</Typography>
                                    </Box>
                                    <Avatar sx={{ width: 40, height: 40, border: '2px solid #e2e8f0', bgcolor: 'primary.main', fontWeight: 700, flexShrink: 0 }}>
                                        {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'S'}
                                    </Avatar>
                                </Box>
                            </Box>
                        </Toolbar>
                        <Menu
                            anchorEl={profileAnchor}
                            open={Boolean(profileAnchor)}
                            onClose={() => setProfileAnchor(null)}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                            slotProps={{ paper: { sx: { width: 200, mt: 1 } } }}
                        >
                            <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                                <Typography variant="subtitle2" fontWeight={700}>{formatDoctorName(user?.full_name)}</Typography>
                                <Typography variant="caption" color="text.secondary">{user?.email || ''}</Typography>
                            </Box>
                            <MenuItem onClick={() => { setView('patients'); setProfileAnchor(null); }}>
                                <ListItemIcon><PeopleOutlineIcon fontSize="small" /></ListItemIcon>
                                <ListItemText>Patients</ListItemText>
                            </MenuItem>
                            <MenuItem onClick={() => { setShowProfile(true); setProfileAnchor(null); }}>
                                <ListItemIcon><PersonOutlineIcon fontSize="small" /></ListItemIcon>
                                <ListItemText>Profile</ListItemText>
                            </MenuItem>
                            <MenuItem onClick={() => { setShowScheduleManager(true); setProfileAnchor(null); }}>
                                <ListItemIcon><CalendarTodayOutlinedIcon fontSize="small" /></ListItemIcon>
                                <ListItemText>My Schedule</ListItemText>
                            </MenuItem>
                            <Divider />
                            <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
                                <ListItemIcon><LogoutIcon fontSize="small" sx={{ color: 'error.main' }} /></ListItemIcon>
                                <ListItemText>Logout</ListItemText>
                            </MenuItem>
                        </Menu>
                    </AppBar>

                {/* ── CONTENT ── */}
                <Box sx={{ flex: 1, overflow: 'auto', px: view === 'dashboard' ? 0 : { xs: 1.5, sm: 2 }, py: view === 'dashboard' ? 0 : { xs: 2, sm: 3 }, pb: view === 'dashboard' ? 0 : 10 }}>

                    {view === 'dashboard' && (() => {
                        const todayStr = new Date().toISOString().split('T')[0];
                        const myDoctorId = String(user?.user_id || user?.id || '');
                        const isMine = (a) => !myDoctorId || String(a.doctor_id) === myDoctorId;
                        const todayAppts = appointments
                            .filter(a => a.date === todayStr && a.status !== 'cancelled' && a.status !== 'rejected' && isMine(a))
                            .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
                        const ov = dashboardOverview;
                        const isDoneStatus = (s) => ['completed', 'done'].includes((s || '').toLowerCase());
                        const isExcluded = (s) => ['cancelled', 'rejected', 'no_show'].includes((s || '').toLowerCase());
                        const briefFromAppts = (list) => {
                            const remaining = list.filter(a => !isDoneStatus(a.status) && !isExcluded(a.status));
                            const completed = list.filter(a => isDoneStatus(a.status));
                            const countBy = (arr) => {
                                const counts = {};
                                arr.forEach((a) => {
                                    const name = a.service_name || a.service || 'Consultation';
                                    counts[name] = (counts[name] || 0) + 1;
                                });
                                return Object.entries(counts)
                                    .map(([name, count]) => ({ name, count }))
                                    .sort((a, b) => b.count - a.count)
                                    .slice(0, 8);
                            };
                            return {
                                total: remaining.length,
                                total_all: list.length,
                                total_completed: completed.length,
                                by_service: countBy(remaining),
                                completed_by_service: countBy(completed),
                            };
                        };
                        const brief = ov?.morning_brief ?? briefFromAppts(todayAppts);
                        const todayPatients = (ov?.today_patients?.length ? ov.today_patients : todayAppts.map(a => ({
                            time: a.start_time,
                            name: a.patient_name,
                            patient_id: a.patient_display_id || a.patient_id,
                            service: a.service_name,
                            status: a.status,
                            status_label: a.status,
                            recap: '',
                        })));
                        const sidebarPatients = todayPatients.slice(0, 8);
                        const pendingTasks = ov?.pending_tasks || [];
                        const activePatient = ov?.active_patient;
                        const isNonClinical = !!activePatient?.is_non_clinical_visit;
                        const opdQueue = ov?.opd_queue_state || {};
                        const callingPatient = opdQueue.calling_patient;
                        const perf = ov?.performance || {};
                        const imgs = activeClinical.imaging || [];
                        const currentImg = imgs[scanCompareIdx] || imgs[0] || null;
                        const priorImg = imgs[scanCompareIdx + 1] || (imgs.length > 1 ? imgs[1] : null);
                        const imgUrl = (url) => {
                            if (!url) return null;
                            if (url.startsWith('http')) return url;
                            const base = typeof window !== 'undefined' ? window.location.origin : '';
                            return `${base}${url.startsWith('/') ? url : `/${url}`}`;
                        };

                        return (
                            <Box sx={{ flexGrow: 1, bgcolor: '#f4f5f7' }}>
                                <Grid container spacing={0}>
                                    {/* Left Column (Morning Brief & Today's Patients) */}
                                    <Grid size={{ xs: 12, md: 3 }}>
                                        <Box sx={{ bgcolor: '#ffffff', p: 4, borderRight: '1px solid #e2e8f0', minHeight: 'calc(100vh - 80px)' }}>
                                            {/* Morning Brief Section */}
                                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <LocalCafeIcon sx={{ fontSize: 20, color: '#1d4ed8' }} /> Morning Brief
                                                </Typography>
                                                <Box sx={{ border: 'solid #94a3b8', borderWidth: '0 2px 2px 0', display: 'inline-block', p: 0.5, transform: 'rotate(45deg)', mb: 0.5 }} />
                                            </Box>
                                            
                                            <Paper variant="outlined" sx={{ p: 3, borderRadius: 4, mb: 5, borderColor: '#e2e8f0', bgcolor: '#f8fafc' }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                                                    <Box sx={{ width: 44, height: 44, borderRadius: 2.5, bgcolor: '#ffffff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                                                        <CalendarTodayOutlinedIcon fontSize="small" />
                                                    </Box>
                                                    <Box>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>Scheduled today</Typography>
                                                        <Typography variant="h5" sx={{ fontWeight: 800, color: '#0f172a', mt: -0.5 }}>
                                                            {brief.total ?? 0} visits remaining
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mt: 0.25 }}>
                                                            {brief.total_all ?? todayAppts.length} booked · {brief.total_completed ?? 0} completed — matches calendar
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Stack spacing={2}>
                                                    {(brief.by_service || []).length === 0 ? (
                                                        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>No remaining visits — great progress today.</Typography>
                                                    ) : (brief.by_service || []).map((s, idx) => (
                                                    <Box key={s.name} sx={{ display: 'flex', justifyContent: 'space-between', pb: 1.5, borderBottom: idx < (brief.by_service?.length || 0) - 1 ? '1px solid #e2e8f0' : 'none' }}>
                                                        <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600 }}>{s.name}</Typography>
                                                        <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>{s.count}</Typography>
                                                    </Box>
                                                    ))}
                                                    {(brief.completed_by_service || []).length > 0 && (
                                                        <>
                                                            <Divider sx={{ my: 0.5 }} />
                                                            <Typography variant="caption" sx={{ color: '#16a34a', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5 }}>Completed today</Typography>
                                                            {(brief.completed_by_service || []).map((s) => (
                                                                <Box key={`done-${s.name}`} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                    <Typography variant="body2" sx={{ color: '#64748b' }}>{s.name}</Typography>
                                                                    <Typography variant="body2" fontWeight={700} sx={{ color: '#16a34a' }}>{s.count}</Typography>
                                                                </Box>
                                                            ))}
                                                        </>
                                                    )}
                                                </Stack>
                                                <Button size="small" fullWidth sx={{ mt: 2, textTransform: 'none', fontWeight: 700 }} startIcon={<SummarizeOutlinedIcon />} onClick={() => setView('today-summary')}>
                                                    Full day recap
                                                </Button>
                                            </Paper>

                                            {/* Today's Patients Section */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: '#0f172a' }}>Today's Patients</Typography>
                                                <Chip label={`${brief.total_all ?? todayPatients.length} booked`} size="small" sx={{ bgcolor: '#eff6ff', color: '#1d4ed8', fontWeight: 700, borderRadius: 2 }} />
                                            </Box>
                                            
                                            <Stack spacing={2}>
                                                {sidebarPatients.map((p, i) => (
                                                <Paper key={i} variant="outlined" sx={{ p: 2.5, borderRadius: 4, position: 'relative', borderColor: p.status === 'completed' ? '#bbf7d0' : '#e2e8f0', bgcolor: p.status === 'completed' ? '#f0fdf4' : '#ffffff' }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                                                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#64748b' }}>{p.time}</Typography>
                                                        <Chip label={p.status_label || p.status} size="small" sx={{ fontWeight: 700, fontSize: '0.65rem', height: 22, px: 0.5, borderRadius: 1.5 }} />
                                                    </Box>
                                                    <Typography variant="h6" fontWeight={800} sx={{ color: '#0f172a', mb: 0.5, lineHeight: 1.2 }}>{p.name}</Typography>
                                                    <Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 600, mb: 2, display: 'block' }}>ID: {p.patient_id}</Typography>
                                                    <Chip label={p.service} size="small" sx={{ fontWeight: 700, fontSize: '0.7rem', borderRadius: 2 }} />
                                                </Paper>
                                                ))}
                                            </Stack>
                                            
                                            {/* Pending Tasks Section */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 5, mb: 3 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: '#0f172a', fontFamily: 'monospace' }}>PENDING TASKS</Typography>
                                                <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>{ov?.pending_tasks_total ?? pendingTasks.reduce((s, t) => s + t.count, 0)}</Box>
                                            </Box>
                                            <Stack spacing={2}>
                                                {pendingTasks.map((t, i) => (
                                                <Paper key={i} variant="outlined" sx={{ p: 2, borderRadius: 4, display: 'flex', alignItems: 'center', gap: 2, borderColor: '#e2e8f0', bgcolor: '#ffffff' }}>
                                                    <Box sx={{ width: 40, height: 40, borderRadius: 3, bgcolor: '#eff6ff', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <AssignmentOutlinedIcon fontSize="small" />
                                                    </Box>
                                                    <Box sx={{ flex: 1 }}>
                                                        <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>{t.label}</Typography>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600 }}>{t.subtitle}</Typography>
                                                    </Box>
                                                    <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: '#3b82f6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>{t.count}</Box>
                                                </Paper>
                                                ))}
                                            </Stack>
                                        </Box>
                                    </Grid>

                                    {/* Middle Column */}
                                    <Grid size={{ xs: 12, md: 6 }}>
                                        <Box sx={{ p: { xs: 2, md: 4 } }}>
                                            <Stack spacing={4}>
                                                {/* OPD chair — empty until front desk calls patient in */}
                                                <Paper variant="outlined" sx={{ p: 3, borderRadius: 4, bgcolor: '#ffffff', borderColor: '#e2e8f0' }}>
                                                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: activePatient ? 2 : 0 }}>
                                                        <Box>
                                                            <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#0f172a', textTransform: 'uppercase', letterSpacing: 1 }}>
                                                                OPD Chair
                                                            </Typography>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {activePatient
                                                                    ? 'Patient called in — consultation active'
                                                                    : callingPatient
                                                                        ? `Call Now — awaiting reception Token #${callingPatient.token} ${callingPatient.patient_name}`
                                                                        : 'No patient in chair — pull next waiter when exam room is ready'}
                                                            </Typography>
                                                        </Box>
                                                        <Button
                                                            variant="contained"
                                                            color="primary"
                                                            startIcon={<SkipNextOutlinedIcon />}
                                                            onClick={callNextOpdPatient}
                                                            disabled={
                                                                callNextLoading
                                                                || (!!callingPatient && !activePatient)}
                                                            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2, whiteSpace: 'nowrap' }}
                                                        >
                                                            {callNextLoading ? 'Calling…' : 'Call Next Patient'}
                                                        </Button>
                                                    </Stack>
                                                    {!activePatient && (
                                                        <Alert
                                                            severity={callingPatient ? 'warning' : 'info'}
                                                            icon={<MeetingRoomOutlinedIcon />}
                                                            sx={{ borderRadius: 2 }}
                                                        >
                                                            {callingPatient ? (
                                                                <>
                                                                    <AlertTitle sx={{ fontWeight: 700 }}>Front desk — call patient in</AlertTitle>
                                                                    Ask reception to move <strong>{callingPatient.patient_name}</strong> (Token #{callingPatient.token}) to the chair.
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <AlertTitle sx={{ fontWeight: 700 }}>Chair empty</AlertTitle>
                                                                    After you discharge the chair, use <strong>Call Next Patient</strong> — the longest-waiting person moves from <strong>Waiting</strong> to <strong>Call Now</strong>. Reception moves them into <strong>Consultation</strong> when they reach the dental chair.
                                                                </>
                                                            )}
                                                        </Alert>
                                                    )}
                                                </Paper>

                                                {!activePatient && (
                                                    <Alert severity="info" icon={<MeetingRoomOutlinedIcon />} sx={{ borderRadius: 3 }}>
                                                        <AlertTitle sx={{ fontWeight: 700 }}>Billing locks until a patient is in the chair</AlertTitle>
                                                        When the chair is clear, tap <strong>Call Next Patient</strong> so someone appears in <strong>Call Now</strong>. Reception calls them physically into Consultation — then billing and notes unlock for that seated patient until you submit the bill.
                                                    </Alert>
                                                )}

                                                {activePatient && (
                                                <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, bgcolor: '#ffffff', borderColor: '#e2e8f0' }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
                                                        <Box sx={{ display: 'flex', gap: 3 }}>
                                                            <Avatar src="/src/assets/testimonal.jpg" sx={{ width: 100, height: 100, borderRadius: 4 }} />
                                                            <Box sx={{ py: 1 }}>
                                                                <Typography variant="h4" fontWeight={800} sx={{ color: '#0f172a', mb: 0.5 }}>{activePatient.name}</Typography>
                                                                <Typography variant="body1" sx={{ color: '#64748b', fontWeight: 500 }}>
                                                                    {[
                                                                        activePatient.gender,
                                                                        activePatient.age != null ? `${activePatient.age} years` : null,
                                                                        activePatient.blood_group ? `Blood: ${activePatient.blood_group}` : null,
                                                                    ].filter(Boolean).join(', ')}
                                                                    {activePatient.patient_id ? ` • ID: ${activePatient.patient_id}` : ''}
                                                                </Typography>
                                                                {isNonClinical ? (
                                                                    <Typography variant="body2" sx={{ color: '#64748b', mt: 0.5 }}>
                                                                        {activePatient.service || 'Meeting'} • {activePatient.visit_category === 'sales_rep' ? 'Sales representative' : 'General visitor'}
                                                                    </Typography>
                                                                ) : activePatient.primary_diagnosis ? (
                                                                    <Typography variant="body2" sx={{ color: '#64748b', mt: 0.5 }}>{activePatient.primary_diagnosis}</Typography>
                                                                ) : null}
                                                            </Box>
                                                        </Box>
                                                        <Chip label={activePatient.status?.replace(/_/g, ' ') || 'Active'} size="small" sx={{ bgcolor: isNonClinical ? '#fef3c7' : '#eff6ff', color: isNonClinical ? '#b45309' : '#1d4ed8', fontWeight: 800, px: 1, py: 1.5, borderRadius: 2, textTransform: 'capitalize' }} />
                                                    </Box>
                                                    
                                                    {activePatient.allergy_alert && !isNonClinical ? (
                                                    <Alert severity="error" icon={<WarningAmberOutlinedIcon sx={{ color: '#ef4444 !important' }} />} sx={{ mb: activePatient.dietary_notes ? 2 : 4, bgcolor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 3, '& .MuiAlert-icon': { alignSelf: 'center', fontSize: 28 } }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: '#ef4444', display: 'block', mb: 0.5 }}>Allergy Alert</Typography>
                                                        <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#0f172a' }}>{activePatient.allergy_alert}</Typography>
                                                    </Alert>
                                                    ) : null}
                                                    {activePatient.dietary_notes && !isNonClinical ? (
                                                    <Alert severity="warning" sx={{ mb: 4, borderRadius: 3 }}>
                                                        <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Dietary Notes</Typography>
                                                        <Typography variant="body2" fontWeight={600}>{activePatient.dietary_notes}</Typography>
                                                    </Alert>
                                                    ) : null}
                                                    
                                                    {!isNonClinical && (
                                                    <>
                                                    <Divider sx={{ mb: 3 }} />
                                                    <Grid container spacing={2} textAlign="center">
                                                        <Grid item xs={4}>
                                                            <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mb: 0.5, fontWeight: 600 }}>Last Visit</Typography>
                                                            <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0f172a' }}>{activePatient.last_visit || '—'}</Typography>
                                                        </Grid>
                                                        <Grid item xs={4} sx={{ borderLeft: '1px solid #e2e8f0', borderRight: '1px solid #e2e8f0' }}>
                                                            <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mb: 0.5, fontWeight: 600 }}>Outstanding</Typography>
                                                            <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#f59e0b' }}>₹{(activePatient.outstanding ?? 0).toLocaleString('en-IN')}</Typography>
                                                        </Grid>
                                                        <Grid item xs={4}>
                                                            <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mb: 0.5, fontWeight: 600 }}>Total Visits</Typography>
                                                            <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0f172a' }}>{activePatient.visit_count ?? 0}</Typography>
                                                        </Grid>
                                                    </Grid>
                                                    </>
                                                    )}
                                                </Paper>
                                                )}

                                                {isNonClinical && activePatient && (
                                                <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, bgcolor: '#fffbeb', borderColor: '#fde68a' }}>
                                                    <Alert severity="info" sx={{ mb: 2 }}>
                                                        <AlertTitle>Non-clinical meeting</AlertTitle>
                                                        No treatments or billing for this visit. Save discussion notes, then use <strong>Call Next Patient</strong> when finished so the dental queue advances (Waiting → Call Now). Clinical patients resume the normal flow where reception seats them before Consultation.
                                                    </Alert>
                                                    <Typography variant="h6" fontWeight={800} sx={{ mb: 2, color: '#0f172a' }}>Discussion notes &amp; reminders</Typography>
                                                    <TextField
                                                        fullWidth multiline rows={6} label="Notes"
                                                        value={discussionNotes}
                                                        onChange={e => setDiscussionNotes(e.target.value)}
                                                        placeholder="Meeting points, follow-ups, samples discussed…"
                                                    />
                                                    <Button
                                                        variant="contained" fullWidth
                                                        disabled={discussionSaveLoading || !discussionNotes.trim()}
                                                        onClick={saveDiscussionNotes}
                                                        sx={{ mt: 2, bgcolor: '#b45309', fontWeight: 800, py: 1.5, borderRadius: 2, textTransform: 'none' }}
                                                    >
                                                        {discussionSaveLoading ? 'Saving…' : 'Save discussion notes'}
                                                    </Button>
                                                </Paper>
                                                )}

                                                {activePatient && !isNonClinical && (
                                                <>
                                                {/* Patient consultation — first after active patient card */}
                                                <Box sx={{ p: 4, borderRadius: 4, bgcolor: '#eff6ff', border: '1px solid #bfdbfe' }}>
                                                    <Typography variant="h6" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1.5, color: '#0f172a', mb: 3 }}>
                                                        <AssignmentOutlinedIcon sx={{ color: '#1d4ed8' }} /> Patient&apos;s consultation
                                                    </Typography>
                                                    <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: '#ffffff' }}>
                                                        <Stack spacing={2}>
                                                            <TextField fullWidth label="Diagnosis" value={consultationForm.diagnosis} onChange={e => setConsultationForm(f => ({ ...f, diagnosis: e.target.value }))} />
                                                            <TextField fullWidth label="Treatment" multiline rows={2} value={consultationForm.treatment} onChange={e => setConsultationForm(f => ({ ...f, treatment: e.target.value }))} />
                                                            <TextField fullWidth label="Teeth affected" value={consultationForm.teeth_affected} onChange={e => setConsultationForm(f => ({ ...f, teeth_affected: e.target.value }))} placeholder="e.g. #14, #15" />
                                                            <TextField fullWidth label="Next steps" multiline rows={2} value={consultationForm.next_steps} onChange={e => setConsultationForm(f => ({ ...f, next_steps: e.target.value }))} />
                                                            <TextField fullWidth label="Additional notes" multiline rows={2} value={consultationForm.additional_notes} onChange={e => setConsultationForm(f => ({ ...f, additional_notes: e.target.value }))} />
                                                            <Box>
                                                                <Typography variant="body2" fontWeight={800} sx={{ mb: 1 }}>Next appointment needed?</Typography>
                                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                                    <Button variant={nextApptNeeded === true ? 'contained' : 'outlined'} onClick={() => {
                                                                        setNextApptNeeded(true);
                                                                        if (Object.keys(nextVisitPlanned).length === 0) {
                                                                            const hint = {};
                                                                            selectedProcedureLines.forEach(t => { hint[t.id || t.name] = true; });
                                                                            if (Object.keys(hint).length) setNextVisitPlanned(hint);
                                                                        }
                                                                    }} sx={{ flex: 1, fontWeight: 700, textTransform: 'none' }}>Yes</Button>
                                                                    <Button variant={nextApptNeeded === false ? 'contained' : 'outlined'} onClick={() => { setNextApptNeeded(false); setNextVisitPlanned({}); }} sx={{ flex: 1, fontWeight: 700, textTransform: 'none' }}>No</Button>
                                                                </Box>
                                                            </Box>
                                                            {nextApptNeeded === true && (
                                                                <Box sx={{ mt: 2, p: 2, borderRadius: 2, bgcolor: '#fffbeb', border: '1px solid #fde68a' }}>
                                                                    <Typography variant="body2" fontWeight={800} sx={{ mb: 1 }}>Planned for next visit (front desk will see this when booking)</Typography>
                                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                                                                        Chair time uses consultation + treatment durations from Treatment Plans &amp; Costs.
                                                                    </Typography>
                                                                    {billableTreatments.length === 0 ? (
                                                                        <Alert severity="warning" sx={{ py: 0.5 }}>No treatments in catalog.</Alert>
                                                                    ) : (
                                                                        <Stack spacing={0.5}>
                                                                            {billableTreatments.map(t => {
                                                                                const key = t.id || t.name;
                                                                                const mins = t.duration_minutes ?? 30;
                                                                                return (
                                                                                    <FormControlLabel
                                                                                        key={`next-${key}`}
                                                                                        control={
                                                                                            <Checkbox
                                                                                                checked={!!nextVisitPlanned[key]}
                                                                                                disabled={billLocked}
                                                                                                onChange={e => setNextVisitPlanned(prev => ({ ...prev, [key]: e.target.checked }))}
                                                                                            />
                                                                                        }
                                                                                        label={
                                                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', pr: 1 }}>
                                                                                                <Typography variant="body2" fontWeight={600}>{t.name}</Typography>
                                                                                                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700 }}>~{mins} min</Typography>
                                                                                            </Box>
                                                                                        }
                                                                                        sx={{ m: 0, width: '100%' }}
                                                                                    />
                                                                                );
                                                                            })}
                                                                        </Stack>
                                                                    )}
                                                                </Box>
                                                            )}
                                                        </Stack>
                                                    </Paper>
                                                </Box>

                                                {/* Treatment Planning — prices from admin Treatment Plans & Costs */}
                                                <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, bgcolor: '#ffffff', borderColor: '#e2e8f0' }}>
                                                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 1, display: 'flex', alignItems: 'center', gap: 1.5, color: '#0f172a' }}>
                                                        <AssignmentOutlinedIcon sx={{ color: '#1d4ed8' }} /> Treatments performed today
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                                                        Select procedures — synced from Clinic Admin → Treatment Plans &amp; Costs.
                                                    </Typography>
                                                    <Box sx={{ mb: 2 }}>
                                                        <Typography variant="body2" fontWeight={800} sx={{ mb: 1 }}>Visit type</Typography>
                                                        <Stack direction="row" spacing={1}>
                                                            <Button
                                                                variant={visitType === 'regular' ? 'contained' : 'outlined'}
                                                                disabled={billLocked}
                                                                onClick={() => setVisitType('regular')}
                                                                sx={{ flex: 1, textTransform: 'none', fontWeight: 700 }}
                                                            >
                                                                Regular visit
                                                            </Button>
                                                            <Button
                                                                variant={visitType === 'follow_up' ? 'contained' : 'outlined'}
                                                                color="secondary"
                                                                disabled={billLocked}
                                                                onClick={() => {
                                                                    setVisitType('follow_up');
                                                                    if (billDiscount.scope === 'doctor_fee') {
                                                                        setBillDiscount(d => ({ ...d, scope: 'total' }));
                                                                    }
                                                                }}
                                                                sx={{ flex: 1, textTransform: 'none', fontWeight: 700 }}
                                                            >
                                                                Follow-up (₹0 consult)
                                                            </Button>
                                                        </Stack>
                                                        {visitType === 'follow_up' && (
                                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                                                                No consultation fee — only treatment charges apply. Concession applies to treatments only.
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                    {billLocked && (
                                                        <Alert severity="success" sx={{ mb: 2 }}>
                                                            <AlertTitle>Bill submitted to front desk</AlertTitle>
                                                            Invoice <strong>{visitBillStatus.invoice_number}</strong> — ₹{Number(visitBillStatus.total || 0).toLocaleString('en-IN')}.
                                                            {' '}Use <strong>Recall &amp; edit</strong> below if treatments or discount need correction.
                                                        </Alert>
                                                    )}
                                                    {visitBillStatus.state === 'recalled' && !billLocked && (
                                                        <Alert severity="info" sx={{ mb: 2 }}>
                                                            Bill recalled — edit treatments or discount, then resubmit to front desk.
                                                        </Alert>
                                                    )}
                                                    {billableTreatments.length === 0 ? (
                                                        <Alert severity="warning" sx={{ mb: 2 }}>No treatments in catalog. Ask admin to save Treatment Plans &amp; Costs, then refresh.</Alert>
                                                    ) : (
                                                        <Stack spacing={1} sx={{ mb: 2 }}>
                                                            {billableTreatments.map(t => {
                                                                const key = t.id || t.name;
                                                                return (
                                                                <FormControlLabel
                                                                    key={key}
                                                                    control={
                                                                        <Checkbox
                                                                            checked={!!selectedTreatments[key]}
                                                                            disabled={billLocked}
                                                                            onChange={e => setSelectedTreatments(prev => ({ ...prev, [key]: e.target.checked }))}
                                                                        />
                                                                    }
                                                                    label={
                                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', pr: 1 }}>
                                                                            <Typography variant="body2" fontWeight={600}>{t.name}</Typography>
                                                                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700, color: '#1d4ed8' }}>₹{Number(t.cost || 0).toLocaleString('en-IN')}</Typography>
                                                                        </Box>
                                                                    }
                                                                    sx={{ m: 0, width: '100%', alignItems: 'flex-start' }}
                                                                />
                                                            );})}
                                                        </Stack>
                                                    )}
                                                    <Divider sx={{ my: 2 }} />
                                                    <Typography variant="body2" fontWeight={800} sx={{ mb: 1 }}>Doctor concession (optional)</Typography>
                                                    <Stack spacing={1.5} sx={{ mb: 2 }}>
                                                        <TextField select fullWidth size="small" label="Apply discount to" value={billDiscount.scope} disabled={billLocked || visitType === 'follow_up'} onChange={e => setBillDiscount(d => ({ ...d, scope: e.target.value }))}>
                                                            <MenuItem value="doctor_fee" disabled={visitType === 'follow_up'}>Consultation fee only</MenuItem>
                                                            <MenuItem value="total">{visitType === 'follow_up' ? 'Treatments only' : 'Entire bill (consultation + treatments)'}</MenuItem>
                                                        </TextField>
                                                        <Stack direction="row" spacing={1}>
                                                            <TextField select size="small" label="Type" value={billDiscount.type} disabled={billLocked} onChange={e => setBillDiscount(d => ({ ...d, type: e.target.value }))} sx={{ minWidth: 120 }}>
                                                                <MenuItem value="amount">₹ Amount</MenuItem>
                                                                <MenuItem value="percent">% Percent</MenuItem>
                                                            </TextField>
                                                            <TextField size="small" type="number" label="Value" fullWidth value={billDiscount.value} disabled={billLocked} onChange={e => setBillDiscount(d => ({ ...d, value: e.target.value }))} inputProps={{ min: 0 }} />
                                                        </Stack>
                                                    </Stack>
                                                    <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2 }}>
                                                        <Stack spacing={0.75}>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                                <Typography variant="body2">Consultation fee{visitType === 'follow_up' ? ' (follow-up)' : ''}</Typography>
                                                                <Typography variant="body2" fontWeight={700} sx={visitType === 'follow_up' ? { color: 'success.main' } : {}}>
                                                                    {visitType === 'follow_up' ? '₹0' : `₹${consultFee.toLocaleString('en-IN')}`}
                                                                </Typography>
                                                            </Box>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2">Treatments</Typography><Typography variant="body2" fontWeight={700}>₹{procedureTotal.toLocaleString('en-IN')}</Typography></Box>
                                                            {discountPreview > 0 && (
                                                                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" color="success.main">Concession</Typography><Typography variant="body2" fontWeight={700} color="success.main">− ₹{discountPreview.toLocaleString('en-IN')}</Typography></Box>
                                                            )}
                                                            <Divider />
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2" fontWeight={800}>Invoice total</Typography><Typography variant="body1" fontWeight={800} sx={{ color: '#1d4ed8' }}>₹{estimatedBillTotal.toLocaleString('en-IN')}</Typography></Box>
                                                        </Stack>
                                                    </Paper>
                                                    {billLocked ? (
                                                        <Button
                                                            variant="outlined"
                                                            fullWidth
                                                            startIcon={<UndoOutlinedIcon />}
                                                            disabled={recallBillLoading || !visitBillStatus.can_recall}
                                                            onClick={recallVisitBill}
                                                            sx={{ mt: 2, fontWeight: 800, py: 1.5, borderRadius: 2, textTransform: 'none', borderColor: '#1d4ed8', color: '#1d4ed8' }}
                                                        >
                                                            {recallBillLoading ? 'Recalling…' : 'Recall & edit bill'}
                                                        </Button>
                                                    ) : (
                                                        <Button variant="contained" fullWidth startIcon={<LockOutlinedIcon />} disabled={lockBillLoading || !activePatient || visitBillStatus.state === 'paid'} onClick={lockVisitBill} sx={{ mt: 2, bgcolor: '#1d4ed8', color: '#fff', fontWeight: 800, py: 1.5, borderRadius: 2, textTransform: 'none', boxShadow: 'none' }}>
                                                            {lockBillLoading ? 'Submitting…' : 'Submit bill to front desk'}
                                                        </Button>
                                                    )}
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, textAlign: 'center' }}>
                                                        {billLocked
                                                            ? (visitBillStatus.can_recall
                                                                ? 'Bill is locked until you recall it. Front desk cannot collect while recalled.'
                                                                : 'Payment already recorded — contact front desk to adjust this invoice.')
                                                            : visitBillStatus.state === 'paid'
                                                                ? 'This visit invoice is already paid — you do not need to submit again.'
                                                                : 'Creates OPD invoice for front desk collection. Cannot resubmit until recalled.'}
                                                    </Typography>
                                                </Paper>

                                                {/* 3D Scan Comparison */}
                                                <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, bgcolor: '#ffffff', borderColor: '#e2e8f0' }}>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 3, display: 'flex', alignItems: 'center', gap: 1.5, color: '#0f172a' }}>
                                                        <ViewInArOutlinedIcon sx={{ color: '#1d4ed8' }} /> 3D Scan Comparison
                                                        {imgs.length > 0 && <Chip label={`${imgs.length} on file`} size="small" sx={{ ml: 1 }} />}
                                                    </Typography>
                                                    {imgs.length === 0 ? (
                                                        <Box sx={{ height: 220, borderRadius: 4, bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 1 }}>
                                                            <UploadFileIcon sx={{ fontSize: 48, color: '#94a3b8' }} />
                                                            <Typography color="text.secondary" fontWeight={600}>No scans uploaded — use Upload X-rays</Typography>
                                                        </Box>
                                                    ) : (
                                                        <Box sx={{ height: 280, borderRadius: 4, display: 'flex', position: 'relative', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                                                            <Box sx={{ flex: 1, bgcolor: '#f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 1, minWidth: 0 }}>
                                                                {priorImg && imgUrl(priorImg.file_url) ? (
                                                                    <Box component="img" src={imgUrl(priorImg.file_url)} alt="Prior" sx={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain' }} />
                                                                ) : (
                                                                    <Typography variant="caption" color="text.secondary">No prior scan</Typography>
                                                                )}
                                                                <Typography variant="caption" fontWeight={700} sx={{ mt: 1 }}>{priorImg ? (priorImg.scan_date || 'Prior') : '—'}</Typography>
                                                            </Box>
                                                            <Box sx={{ width: 4, bgcolor: '#1d4ed8' }} />
                                                            <Box sx={{ flex: 1, bgcolor: '#eff6ff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 1, minWidth: 0 }}>
                                                                {currentImg && imgUrl(currentImg.file_url) ? (
                                                                    <Box component="img" src={imgUrl(currentImg.file_url)} alt="Current" sx={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain' }} />
                                                                ) : null}
                                                                <Typography variant="caption" fontWeight={700} sx={{ mt: 1, color: '#1d4ed8' }}>{currentImg?.label || 'Latest'}</Typography>
                                                            </Box>
                                                        </Box>
                                                    )}
                                                    {imgs.length > 2 && (
                                                        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }} useFlexGap>
                                                            {imgs.map((im, idx) => (
                                                                <Chip key={im.id} label={im.label || `Scan ${idx + 1}`} size="small" clickable variant={scanCompareIdx === idx ? 'filled' : 'outlined'} onClick={() => setScanCompareIdx(idx)} />
                                                            ))}
                                                        </Stack>
                                                    )}
                                                </Paper>
                                                </>
                                                )}
                                            </Stack>
                                        </Box>
                                    </Grid>

                                    {/* Right Column */}
                                    <Grid size={{ xs: 12, md: 3 }}>
                                        <Box sx={{ bgcolor: '#ffffff', p: 4, borderLeft: '1px solid #e2e8f0', minHeight: 'calc(100vh - 80px)' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: '#0f172a' }}>My Performance</Typography>
                                                <Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 600 }}>This Week</Typography>
                                            </Box>
                                            
                                            <Paper variant="outlined" sx={{ p: 4, borderRadius: 4, borderColor: '#e2e8f0', mb: 5, bgcolor: '#ffffff' }}>
                                                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 4, mt: 1, position: 'relative' }}>
                                                    <CircularProgress variant="determinate" value={100} size={180} thickness={5} sx={{ color: '#f1f5f9', position: 'absolute' }} />
                                                    <CircularProgress variant="determinate" value={perf.utilization_pct ?? 0} size={180} thickness={5} sx={{ color: '#1d4ed8', strokeLinecap: 'round' }} />
                                                    <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                                                        <Typography variant="h3" fontWeight={900} sx={{ color: '#0f172a' }}>{perf.utilization_pct ?? 0}%</Typography>
                                                        <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700, letterSpacing: 1, display: 'block', mt: 0.5, textTransform: 'uppercase' }}>Utilization</Typography>
                                                    </Box>
                                                </Box>

                                                <Divider sx={{ mb: 3, borderColor: '#f1f5f9' }} />

                                                <Stack spacing={2.5} sx={{ mb: 4 }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', pb: 1.5, borderBottom: '1px solid #f1f5f9' }}>
                                                        <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600 }}>Procedures Completed</Typography>
                                                        <Typography variant="body1" fontWeight={800} sx={{ color: '#0f172a' }}>{perf.procedures_today ?? 0}</Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', pb: 1.5, borderBottom: '1px solid #f1f5f9' }}>
                                                        <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600 }}>Avg. Procedure Time</Typography>
                                                        <Typography variant="body1" fontWeight={800} sx={{ color: '#0f172a', fontFamily: 'monospace' }}>{perf.avg_minutes ?? 0} min</Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                        <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 600 }}>Patient Satisfaction</Typography>
                                                        <Typography variant="body1" fontWeight={800} sx={{ color: '#16a34a', fontFamily: 'monospace' }}>{perf.satisfaction ?? '—'}/5.0</Typography>
                                                    </Box>
                                                </Stack>
                                                
                                                <Button variant="outlined" fullWidth sx={{ borderRadius: 3, py: 1.5, textTransform: 'none', fontWeight: 700, color: '#1d4ed8', borderColor: '#e2e8f0', '&:hover': { bgcolor: '#f8fafc' } }}>
                                                    View Incentive Dashboard →
                                                </Button>
                                            </Paper>

                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, mb: 3, color: '#0f172a' }}>Quick Access Tools</Typography>
                                            {isNonClinical ? (
                                                <Alert severity="info" sx={{ borderRadius: 3 }}>
                                                    Clinical tools (X-rays, prescriptions, lab) are hidden for visitor and sales-rep meetings.
                                                </Alert>
                                            ) : (
                                            <Grid container spacing={2}>
                                                <Grid item xs={6}>
                                                    <Paper variant="outlined" onClick={() => activePatient && setShowXrayDialog(true)} sx={{ p: 2.5, borderRadius: 4, textAlign: 'center', cursor: activePatient ? 'pointer' : 'not-allowed', opacity: activePatient ? 1 : 0.5, borderColor: '#e2e8f0', '&:hover': { bgcolor: '#eff6ff', borderColor: '#bfdbfe' } }}>
                                                        <Box sx={{ width: 48, height: 48, borderRadius: 3, bgcolor: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                                                            <UploadFileIcon />
                                                        </Box>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#334155' }}>Upload X-rays</Typography>
                                                    </Paper>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Paper variant="outlined" onClick={() => activePatient && setShowClinicalNotesDialog(true)} sx={{ p: 2.5, borderRadius: 4, textAlign: 'center', cursor: activePatient ? 'pointer' : 'not-allowed', opacity: activePatient ? 1 : 0.5, borderColor: '#e2e8f0', '&:hover': { bgcolor: '#f0fdf4', borderColor: '#bbf7d0' } }}>
                                                        <Box sx={{ width: 48, height: 48, borderRadius: 3, bgcolor: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                                                            <NoteAddIcon />
                                                        </Box>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#334155' }}>Clinical Notes</Typography>
                                                    </Paper>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Paper variant="outlined" onClick={() => activePatient && setShowClinicalTimeline(true)} sx={{ p: 2.5, borderRadius: 4, textAlign: 'center', cursor: activePatient ? 'pointer' : 'not-allowed', opacity: activePatient ? 1 : 0.5, borderColor: '#e2e8f0', '&:hover': { bgcolor: '#eff6ff', borderColor: '#bfdbfe' } }}>
                                                        <Box sx={{ width: 48, height: 48, borderRadius: 3, bgcolor: '#eff6ff', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                                                            <HistoryOutlinedIcon />
                                                        </Box>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#334155' }}>Clinical History</Typography>
                                                    </Paper>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Paper variant="outlined" onClick={openLabOrderForActivePatient} sx={{ p: 2.5, borderRadius: 4, textAlign: 'center', cursor: activePatient ? 'pointer' : 'not-allowed', opacity: activePatient ? 1 : 0.5, borderColor: '#e2e8f0', '&:hover': { bgcolor: '#fffbeb', borderColor: '#fde68a' } }}>
                                                        <Box sx={{ width: 48, height: 48, borderRadius: 3, bgcolor: '#fffbeb', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                                                            <ScienceOutlinedIcon />
                                                        </Box>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#334155' }}>Request Lab</Typography>
                                                    </Paper>
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <Paper variant="outlined" onClick={() => { if (activePatient) setShowCreatePrescription(true); }} sx={{ p: 2.5, borderRadius: 4, textAlign: 'center', cursor: activePatient ? 'pointer' : 'not-allowed', opacity: activePatient ? 1 : 0.5, borderColor: '#e2e8f0', '&:hover': { bgcolor: '#ecfeff', borderColor: '#a5f3fc' } }}>
                                                        <Box sx={{ width: 48, height: 48, borderRadius: 3, bgcolor: '#ecfeff', color: '#06b6d4', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                                                            <ReceiptLongOutlinedIcon />
                                                        </Box>
                                                        <Typography variant="caption" fontWeight={700} sx={{ color: '#334155' }}>Print Rx</Typography>
                                                    </Paper>
                                                </Grid>
                                            </Grid>
                                            )}

                                            {/* Lab Status Monitor */}
                                            <Box sx={{ mt: 5 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, mb: 3, color: '#0f172a', fontFamily: 'monospace' }}>LAB STATUS MONITOR</Typography>
                                                <Stack spacing={2}>
                                                    {(dashboardOverview?.lab_status || []).length === 0 ? (
                                                        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>No active lab orders.</Typography>
                                                    ) : (dashboardOverview?.lab_status || []).map((lab, idx) => {
                                                        const done = lab.status === 'completed';
                                                        const inProg = lab.status === 'in_progress';
                                                        return (
                                                            <Paper
                                                                key={`${lab.test_name}-${lab.patient_name}-${idx}`}
                                                                variant="outlined"
                                                                sx={{
                                                                    p: 2.5,
                                                                    borderRadius: 4,
                                                                    borderColor: done ? '#bbf7d0' : '#e2e8f0',
                                                                    bgcolor: done ? '#f0fdf4' : '#f8fafc',
                                                                }}
                                                            >
                                                                <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                                                                    <Box sx={{
                                                                        width: 40, height: 40, borderRadius: 2,
                                                                        bgcolor: done ? '#dcfce7' : '#e0f2fe',
                                                                        color: done ? '#16a34a' : '#0284c7',
                                                                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                                                    }}>
                                                                        {done ? <CheckCircleOutlinedIcon fontSize="small" /> : <ScienceOutlinedIcon fontSize="small" />}
                                                                    </Box>
                                                                    <Box sx={{ flex: 1 }}>
                                                                        <Typography variant="body1" fontWeight={800} sx={{ color: '#0f172a' }}>{lab.test_name}</Typography>
                                                                        <Typography variant="caption" sx={{ color: done ? '#16a34a' : '#64748b', fontWeight: 700, textTransform: 'capitalize' }}>
                                                                            {String(lab.status || 'pending').replace(/_/g, ' ')}
                                                                        </Typography>
                                                                    </Box>
                                                                </Box>
                                                                <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a', mb: inProg ? 2 : 0 }}>
                                                                    Patient: {lab.patient_name || '—'}
                                                                </Typography>
                                                                {inProg && (
                                                                    <Button variant="outlined" fullWidth startIcon={<VolumeUpOutlinedIcon />} onClick={requestCallActivePatient} disabled={!activePatient} sx={{ bgcolor: '#dcfce7', color: '#16a34a', borderColor: '#bbf7d0', textTransform: 'none', fontWeight: 700, borderRadius: 2, '&:hover': { bgcolor: '#bbf7d0' } }}>
                                                                        Call Patient — Notify Front Desk
                                                                    </Button>
                                                                )}
                                                            </Paper>
                                                        );
                                                    })}
                                                </Stack>
                                            </Box>
                                            
                                            {/* Resource Library */}
                                            <Box sx={{ mt: 5 }}>
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, mb: 3, color: '#0f172a', fontFamily: 'monospace' }}>RESOURCE LIBRARY</Typography>
                                                
                                                <Stack spacing={2}>
                                                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderColor: '#e2e8f0', bgcolor: '#f8fafc', cursor: 'pointer', '&:hover': { bgcolor: '#f1f5f9' } }}>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                            <ListAltOutlinedIcon sx={{ color: '#2563eb', fontSize: 20 }} />
                                                            <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>Surgical Checklists</Typography>
                                                        </Box>
                                                        <LockIcon sx={{ color: '#94a3b8', fontSize: 16 }} />
                                                    </Paper>
                                                    
                                                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderColor: '#e2e8f0', bgcolor: '#ffffff', cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                            <MenuBookOutlinedIcon sx={{ color: '#06b6d4', fontSize: 20 }} />
                                                            <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>Protocol Guides</Typography>
                                                        </Box>
                                                        <ChevronRightOutlinedIcon sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </Paper>
                                                    
                                                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderColor: '#e2e8f0', bgcolor: '#ffffff', cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                            <ColorizeOutlinedIcon sx={{ color: '#f59e0b', fontSize: 20 }} />
                                                            <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>Material Specs</Typography>
                                                        </Box>
                                                        <ChevronRightOutlinedIcon sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </Paper>
                                                    
                                                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderColor: '#e2e8f0', bgcolor: '#ffffff', cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' } }}>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                            <SchoolOutlinedIcon sx={{ color: '#10b981', fontSize: 20 }} />
                                                            <Typography variant="body2" fontWeight={800} sx={{ color: '#0f172a' }}>Educational Content</Typography>
                                                        </Box>
                                                        <ChevronRightOutlinedIcon sx={{ color: '#94a3b8', fontSize: 20 }} />
                                                    </Paper>
                                                </Stack>
                                            </Box>
                                        </Box>
                                    </Grid>
                                </Grid>
                            </Box>
                        );
                    })()}

                    {view === 'today-summary' && (() => {
                        const ds = dashboardOverview?.day_summary;
                        const visits = ds?.visits || dashboardOverview?.today_patients || [];
                        const stats = ds?.stats || {};
                        const load = ds?.load || dashboardOverview?.morning_brief || {};
                        return (
                            <Box sx={{ maxWidth: 1200, mx: 'auto', width: '100%', py: 1 }}>
                                <PageHeader
                                    title="Today's Summary"
                                    subtitle={ds?.date_label || 'Your OPD recap — matches your schedule and calendar'}
                                    actionLabel="Refresh"
                                    onAction={() => { loadDashboardOverview(); loadAppointments(); }}
                                    actionIcon={<RefreshIcon />}
                                />
                                <Grid container spacing={2} sx={{ mb: 3 }}>
                                    {[
                                        { label: 'Booked today', value: stats.total ?? visits.length, color: '#1d4ed8' },
                                        { label: 'Remaining', value: stats.remaining ?? load.total ?? 0, color: '#f59e0b' },
                                        { label: 'Completed', value: stats.completed ?? load.total_completed ?? 0, color: '#16a34a' },
                                        { label: 'Waiting in queue', value: stats.waiting ?? 0, color: '#64748b' },
                                    ].map((c) => (
                                        <Grid key={c.label} size={{ xs: 6, sm: 3 }}>
                                            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, textAlign: 'center' }}>
                                                <Typography variant="h4" fontWeight={800} sx={{ color: c.color }}>{c.value}</Typography>
                                                <Typography variant="caption" fontWeight={700} color="text.secondary">{c.label}</Typography>
                                            </Paper>
                                        </Grid>
                                    ))}
                                </Grid>
                                <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 3, bgcolor: '#f8fafc' }}>
                                    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>Remaining procedures (from bookings)</Typography>
                                    <Stack direction="row" flexWrap="wrap" gap={1}>
                                        {(load.by_service || []).length === 0 ? (
                                            <Typography variant="body2" color="text.secondary">All visits completed for today.</Typography>
                                        ) : (load.by_service || []).map(s => (
                                            <Chip key={s.name} label={`${s.name} (${s.count})`} size="small" sx={{ fontWeight: 700 }} />
                                        ))}
                                    </Stack>
                                </Paper>
                                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 2 }}>Patient list</Typography>
                                <Stack spacing={1.5}>
                                    {visits.length === 0 ? (
                                        <Alert severity="info">No appointments today for your chair.</Alert>
                                    ) : visits.map((p, i) => (
                                        <Paper
                                            key={p.appointment_id || i}
                                            variant="outlined"
                                            sx={{
                                                p: 2,
                                                borderRadius: 3,
                                                borderColor: ['completed', 'done'].includes((p.status || '').toLowerCase()) ? '#bbf7d0' : '#e2e8f0',
                                                bgcolor: ['completed', 'done'].includes((p.status || '').toLowerCase()) ? '#f0fdf4' : '#fff',
                                            }}
                                        >
                                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ sm: 'center' }}>
                                                <Box>
                                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                                        <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#64748b' }}>{p.time}</Typography>
                                                        <Chip label={p.status_label || p.status} size="small" sx={{ fontWeight: 700, height: 22 }} />
                                                        <Chip label={p.service} size="small" variant="outlined" sx={{ fontWeight: 600 }} />
                                                    </Stack>
                                                    <Typography variant="h6" fontWeight={800} sx={{ mt: 0.5 }}>{p.name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">ID: {p.patient_id}</Typography>
                                                </Box>
                                            </Stack>
                                            {p.recap ? (
                                                <Typography variant="body2" sx={{ mt: 1.5, color: '#475569', fontWeight: 500, lineHeight: 1.5 }}>
                                                    {p.recap}
                                                </Typography>
                                            ) : null}
                                        </Paper>
                                    ))}
                                </Stack>
                            </Box>
                        );
                    })()}

                    {view === 'appointments' && (
                        <Box sx={{ maxWidth: 1200, mx: 'auto', width: '100%', py: 1 }}>
                            <PageHeader
                                title="Appointment Calendar"
                                subtitle="View and manage your monthly schedule"
                            />
                            <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                                <AppointmentCalendar
                                    appointments={appointments}
                                    handleAppointmentAction={handleAppointmentAction}
                                    loadAppointments={loadAppointments}
                                    doctorSchedule={doctorWeeklySchedule}
                                    onManageSchedule={() => setShowScheduleManager(true)}
                                />
                            </Paper>
                        </Box>
                    )}

                    {view === 'appointment-requests' && (
                        <Stack spacing={3} sx={{ maxWidth: 1200, mx: 'auto' }}>
                            <PageHeader
                                title="Appointment Requests"
                                subtitle={`${appointments.length} total appointments loaded`}
                            />

                            {/* Filter Tabs */}
                            <Stack direction="row" spacing={1.5} sx={{ overflowX: 'auto', pb: 1 }}>
                                {[
                                    { key: 'pending', label: 'Pending', icon: <HourglassEmptyOutlinedIcon fontSize="small" />, statuses: ['pending', 'pending_doctor_approval'] },
                                    { key: 'confirmed', label: 'Confirmed', icon: <CheckCircleOutlinedIcon fontSize="small" />, statuses: ['approved', 'confirmed'] },
                                    { key: 'history', label: 'History', icon: <AssignmentOutlinedIcon fontSize="small" />, statuses: ['completed', 'rejected', 'cancelled'] }
                                ].map(({ key, label, icon, statuses }) => {
                                    const count = appointments.filter(a => statuses.includes(a.status)).length;
                                    return (
                                        <Button
                                            key={key}
                                            variant={apptTab === key ? 'contained' : 'outlined'}
                                            onClick={() => setApptTab(key)}
                                            startIcon={<span>{icon}</span>}
                                            sx={{ borderRadius: 2, px: 2, whiteSpace: 'nowrap' }}
                                        >
                                            {label} {count > 0 && <Chip label={count} size="small" sx={{ ml: 1, height: 20, bgcolor: apptTab === key ? 'white' : 'action.selected', color: apptTab === key ? 'primary.main' : 'text.primary', fontWeight: 700 }} />}
                                        </Button>
                                    );
                                })}
                                <IconButton onClick={() => loadAppointments()} size="small" sx={{ border: 1, borderColor: 'divider' }}>
                                    <RefreshIcon fontSize="small" />
                                </IconButton>
                            </Stack>

                            {/* Appointment Cards */}
                            {(() => {
                                const statusMap = {
                                    pending: ['pending', 'pending_doctor_approval'],
                                    confirmed: ['approved', 'confirmed'],
                                    history: ['completed', 'rejected', 'cancelled']
                                };
                                const filtered = appointments.filter(a => statusMap[apptTab]?.includes(a.status));
                                if (filtered.length === 0) {
                                    return (
                                        <Box sx={{ py: 10, textAlign: 'center', opacity: 0.5 }}>
                                            <Typography variant="h1" sx={{ mb: 2 }}>
                                                {apptTab === 'pending' ? <HourglassEmptyOutlinedIcon /> : apptTab === 'confirmed' ? <CheckCircleOutlinedIcon /> : <AssignmentOutlinedIcon />}
                                            </Typography>
                                            <Typography variant="h6">No {apptTab} requests found</Typography>
                                            <Typography variant="body2">New booking requests will appear here</Typography>
                                        </Box>
                                    );
                                }
                                return (
                                    <Stack spacing={2}>
                                        {filtered.map(apt => (
                                            <Card key={apt.appointment_id}>
                                                <CardContent>
                                                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', gap: 2 }}>
                                                        <Box sx={{ flex: 1 }}>
                                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                                                                <StatusChip status={apt.status} />
                                                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>#{apt.appointment_id}</Typography>
                                                                {apt.shift && <Chip label={apt.shift} size="small" variant="soft" color="primary" sx={{ height: 22, fontSize: '0.65rem' }} />}
                                                                {apt.whatsapp_number && <Chip label="WhatsApp" size="small" variant="soft" color="success" sx={{ height: 22, fontSize: '0.65rem' }} />}
                                                            </Stack>
                                                            
                                                            <Typography variant="h6" sx={{ fontWeight: 700 }}>{apt.patient_name || 'Patient'}</Typography>
                                                            
                                                            <Grid container spacing={2} sx={{ mt: 1 }}>
                                                                <Grid item>
                                                                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                                        <CalendarTodayOutlinedIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: "middle" }} /> {apt.date}
                                                                    </Typography>
                                                                </Grid>
                                                                <Grid item>
                                                                    <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                                         {apt.start_time} – {apt.end_time}
                                                                    </Typography>
                                                                </Grid>
                                                                {apt.service_name && (
                                                                    <Grid item><Typography variant="body2" color="text.secondary"><LocalHospitalOutlinedIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: "middle" }} /> {apt.service_name}</Typography></Grid>
                                                                )}
                                                            </Grid>

                                                            {apt.notes && (
                                                                <Box sx={{ mt: 2, p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                                                                    <Typography variant="body2" color="text.secondary"><EditNoteOutlinedIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: "middle" }} /> {apt.notes}</Typography>
                                                                </Box>
                                                            )}
                                                        </Box>

                                                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                                                            {(apt.status === 'pending' || apt.status === 'pending_doctor_approval') && (
                                                                <>
                                                                    <Button variant="contained" size="small" onClick={() => handleAppointmentAction(apt.appointment_id, 'approve')}>Approve</Button>
                                                                    <Button variant="outlined" color="error" size="small" onClick={() => {
                                                                        const reason = window.prompt('Rejection reason:');
                                                                        handleAppointmentAction(apt.appointment_id, 'reject', reason || '');
                                                                    }}>Reject</Button>
                                                                </>
                                                            )}
                                                            {(apt.status === 'approved' || apt.status === 'confirmed') && (
                                                                <Button variant="contained" color="success" size="small" onClick={() => handleAppointmentAction(apt.appointment_id, 'complete')}>Mark Complete</Button>
                                                            )}
                                                        </Box>
                                                    </Box>
                                                    {apt.rejection_reason && (
                                                        <Typography variant="caption" color="error" sx={{ mt: 2, display: 'block', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                                                            <CancelOutlinedIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: "middle", color: "error.main" }} /> Reason: {apt.rejection_reason}
                                                        </Typography>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </Stack>
                                );
                            })()}
                        </Stack>
                    )}

                    {view === 'patients' && (
                        <Stack spacing={3} sx={{ width: '100%', maxWidth: 1400, mx: 'auto', px: { xs: 0, md: 1 } }}>
                            <PageHeader
                                title="My Patients"
                                subtitle={`${patients.length} active patient${patients.length === 1 ? '' : 's'} — open a patient for clinical chart (X-rays, notes, treatments, next visit)`}
                            />
                            <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
                                {patients.length === 0 ? (
                                    <Box sx={{ py: 8, textAlign: 'center' }}>
                                        <PeopleOutlineIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                                        <Typography color="text.secondary">No patients found.</Typography>
                                    </Box>
                                ) : (
                                    <List disablePadding>
                                        {patients.map((p, idx) => (
                                            <ListItemButton
                                                key={p.patient_id}
                                                divider={idx < patients.length - 1}
                                                selected={selectedPatient?.patient_id === p.patient_id}
                                                onClick={() => selectPatientForChart(p)}
                                                sx={{ py: 1.75, px: 2 }}
                                            >
                                                <ListItemIcon sx={{ minWidth: 44 }}>
                                                    <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.lighter', color: 'primary.main', fontWeight: 700 }}>
                                                        {(p.patient_name || '?').charAt(0).toUpperCase()}
                                                    </Avatar>
                                                </ListItemIcon>
                                                <ListItemText
                                                    primary={p.patient_name}
                                                    secondary={p.diagnosis || undefined}
                                                    primaryTypographyProps={{ fontWeight: 700, fontSize: '1rem' }}
                                                />
                                                <ChevronRightOutlinedIcon sx={{ color: 'text.disabled' }} />
                                            </ListItemButton>
                                        ))}
                                    </List>
                                )}
                            </Paper>
                        </Stack>
                    )}

                    {view === 'patient-details' && selectedPatient && (() => {
                        const TAB_ICONS = [
                            <AssignmentOutlinedIcon fontSize="small" />,
                            <NoteAltOutlinedIcon fontSize="small" />,
                            <LocalPharmacyOutlinedIcon fontSize="small" />,
                            <BiotechOutlinedIcon fontSize="small" />,
                        ];
                        const TAB_LABELS = ['Clinical chart', 'Consultations', 'Prescriptions', 'Lab orders'];

                        return (
                        <Box sx={{ width: '100%', maxWidth: 1400, mx: 'auto', px: { xs: 0, md: 1 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                                <Button startIcon={<ArrowBackIcon />} onClick={() => { setSelectedPatient(null); setPatientChartBundle(null); setView('patients'); }} sx={{ color: 'text.secondary', flexShrink: 0 }}>
                                    Back to list
                                </Button>
                                <Box sx={{ flex: 1, minWidth: 200 }}>
                                    <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
                                        <Typography variant="h5" sx={{ fontWeight: 800 }}>{selectedPatient.patient_name}</Typography>
                                        {selectedPatient.diagnosis && <Chip label={selectedPatient.diagnosis} size="small" variant="outlined" />}
                                        {(selectedPatient.age || selectedPatient.gender) && (
                                            <Typography variant="caption" color="text.secondary">
                                                {[selectedPatient.age != null && `Age ${selectedPatient.age}`, selectedPatient.gender].filter(Boolean).join(' · ')}
                                            </Typography>
                                        )}
                                    </Stack>
                                </Box>
                                <Button variant="outlined" size="small" startIcon={<EditOutlinedIcon fontSize="small" />} onClick={() => setShowEditPatient(true)}>
                                    Edit
                                </Button>
                            </Box>

                            <PatientEditModal
                                isOpen={showEditPatient}
                                onClose={() => setShowEditPatient(false)}
                                patient={selectedPatient}
                                onUpdate={() => { loadGeneralData(); loadPatientClinicalData(selectedPatient); }}
                            />

                            {/* ── Tab Panel ── */}
                            <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                                <Tabs
                                    value={patientTab}
                                    onChange={(_, v) => setPatientTab(v)}
                                    variant="scrollable"
                                    scrollButtons="auto"
                                    sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'action.hover', px: 1 }}
                                >
                                    {TAB_LABELS.map((label, i) => (
                                        <Tab key={label} icon={TAB_ICONS[i]} iconPosition="start" label={label}
                                            sx={{ minHeight: 48, textTransform: 'none', fontWeight: 500, fontSize: '0.82rem', gap: 0.5 }} />
                                    ))}
                                </Tabs>

                                <Box sx={{ p: 3 }}>

                                    {patientTab === 0 && (
                                        <Stack spacing={2}>
                                            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc' }}>
                                                <Stack direction="row" flexWrap="wrap" gap={2} divider={<Divider orientation="vertical" flexItem />}>
                                                    <Typography variant="body2"><strong>ID:</strong> {selectedPatient.display_id || selectedPatient.patient_id}</Typography>
                                                    <Typography variant="body2"><strong>Phone:</strong> {selectedPatient.phone || '—'}</Typography>
                                                    <Typography variant="body2"><strong>Age / gender:</strong> {selectedPatient.age ?? '—'} / {selectedPatient.gender || '—'}</Typography>
                                                </Stack>
                                            </Paper>
                                            <DoctorPatientChartPanel
                                                loading={patientChartLoading}
                                                bundle={patientChartBundle}
                                                onUploadXray={openChartPatientXray}
                                                onClinicalNotes={openChartPatientNotes}
                                                onTimeline={openChartPatientTimeline}
                                                onGoToOpd={isSelectedPatientInChair() ? () => setView('dashboard') : undefined}
                                                isActiveInChair={isSelectedPatientInChair()}
                                            />
                                        </Stack>
                                    )}

                                    {/* ── Tab 1: Consultations & Diagnosis ── */}
                                    {patientTab === 1 && (
                                        <Stack spacing={2}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Patient&apos;s consultation</Typography>
                                                <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setShowCreateConsultation(true)}>
                                                    Add consultation
                                                </Button>
                                            </Box>
                                            {patientConsultations.length === 0 ? (
                                                <Box sx={{ py: 8, textAlign: 'center', opacity: 0.5 }}>
                                                    <NoteAltOutlinedIcon sx={{ fontSize: 40, mb: 1, color: 'text.secondary' }} />
                                                    <Typography variant="body2" color="text.secondary">No consultation notes yet</Typography>
                                                </Box>
                                            ) : patientConsultations.map(note => (
                                                <Paper key={note.id} variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                                                        <Box>
                                                            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{note.diagnosis || note.assessment || 'Consultation'}</Typography>
                                                            <Typography variant="caption" color="text.secondary">{formatDate(note.consultation_date)}</Typography>
                                                        </Box>
                                                        <Chip label={note.status} size="small" color={note.status === 'active' ? 'success' : 'default'} variant="outlined" />
                                                    </Box>
                                                    <Grid container spacing={2}>
                                                        {[
                                                            { label: 'Diagnosis', val: note.diagnosis || note.assessment },
                                                            { label: 'Treatment', val: note.treatment || note.plan },
                                                            { label: 'Teeth affected', val: note.teeth_affected || note.chief_complaint },
                                                            { label: 'Next steps', val: note.next_steps || note.subjective },
                                                            { label: 'Additional notes', val: note.additional_notes || note.objective },
                                                        ].map(({ label, val }) => val ? (
                                                            <Grid item xs={12} sm={6} key={label}>
                                                                <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1.5, border: 1, borderColor: 'divider', height: '100%' }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', display: 'block', mb: 0.5 }}>{label}</Typography>
                                                                    <Typography variant="body2">{val}</Typography>
                                                                </Box>
                                                            </Grid>
                                                        ) : null)}
                                                    </Grid>
                                                </Paper>
                                            ))}

                                            {/* Create Consultation Dialog */}
                                            <Dialog open={showCreateConsultation} onClose={() => setShowCreateConsultation(false)} maxWidth="md" fullWidth>
                                                <DialogTitle sx={{ fontWeight: 700 }}>Patient&apos;s consultation
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 400 }}>Patient: {selectedPatient.patient_name}</Typography>
                                                </DialogTitle>
                                                <DialogContent dividers>
                                                    <Stack spacing={2}>
                                                        <TextField fullWidth label="Diagnosis" value={consultationForm.diagnosis} onChange={e => setConsultationForm(f => ({ ...f, diagnosis: e.target.value }))} />
                                                        <TextField fullWidth label="Treatment" multiline rows={2} value={consultationForm.treatment} onChange={e => setConsultationForm(f => ({ ...f, treatment: e.target.value }))} />
                                                        <TextField fullWidth label="Teeth affected" value={consultationForm.teeth_affected} onChange={e => setConsultationForm(f => ({ ...f, teeth_affected: e.target.value }))} />
                                                        <TextField fullWidth label="Next steps" multiline rows={2} value={consultationForm.next_steps} onChange={e => setConsultationForm(f => ({ ...f, next_steps: e.target.value }))} />
                                                        <TextField fullWidth label="Additional notes" multiline rows={2} value={consultationForm.additional_notes} onChange={e => setConsultationForm(f => ({ ...f, additional_notes: e.target.value }))} />
                                                    </Stack>
                                                </DialogContent>
                                                <DialogActions sx={{ px: 3, py: 2 }}>
                                                    <Button onClick={() => setShowCreateConsultation(false)}>Cancel</Button>
                                                    <Button variant="contained" onClick={createPatientConsultation}>Save Note</Button>
                                                </DialogActions>
                                            </Dialog>
                                        </Stack>
                                    )}

                                    {/* ── Tab 2: Prescriptions ── */}
                                    {patientTab === 2 && (
                                        <Stack spacing={2}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Prescriptions for {selectedPatient.patient_name}</Typography>
                                                <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setShowPatientRx(true)}>
                                                    New Prescription
                                                </Button>
                                            </Box>
                                            {patientPrescriptions.length === 0 ? (
                                                <Box sx={{ py: 8, textAlign: 'center', opacity: 0.5 }}>
                                                    <LocalPharmacyOutlinedIcon sx={{ fontSize: 40, mb: 1, color: 'text.secondary' }} />
                                                    <Typography variant="body2" color="text.secondary">No prescriptions for this patient</Typography>
                                                </Box>
                                            ) : patientPrescriptions.map(rx => (
                                                <Paper key={rx.id} variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
                                                    <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                                                        onClick={() => setPatientExpandedRx(prev => ({ ...prev, [rx.id]: !prev[rx.id] }))}>
                                                        <Box>
                                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                                                                <Chip label={rx.status} size="small" color={rx.status === 'active' ? 'success' : rx.status === 'dispensed' ? 'primary' : 'default'} variant="outlined" />
                                                                <Chip label={`${rx.items?.length || 0} med${(rx.items?.length || 0) !== 1 ? 's' : ''}`} size="small" variant="outlined" />
                                                                <Typography variant="caption" color="text.secondary">{formatDate(rx.created_at)}</Typography>
                                                            </Stack>
                                                            {rx.diagnosis && <Typography variant="body2" sx={{ fontWeight: 600 }}>{rx.diagnosis}</Typography>}
                                                        </Box>
                                                        <Typography variant="caption" color="text.secondary">{patientExpandedRx[rx.id] ? '▲' : '▼'}</Typography>
                                                    </Box>
                                                    {patientExpandedRx[rx.id] && (
                                                        <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                                                            {(rx.items || []).map((item, idx) => (
                                                                <Box key={idx} sx={{ px: 3, py: 1.5, display: 'flex', gap: 2, borderBottom: idx < rx.items.length - 1 ? 1 : 0, borderColor: 'divider', bgcolor: idx % 2 === 0 ? 'action.hover' : 'background.paper' }}>
                                                                    <Box sx={{ minWidth: 24, height: 24, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0 }}>{idx + 1}</Box>
                                                                    <Box>
                                                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.medication}</Typography>
                                                                        <Typography variant="caption" color="text.secondary">
                                                                            {[item.dosage && `Dose: ${item.dosage}`, item.frequency, item.duration && `for ${item.duration}`, item.quantity && `Qty: ${item.quantity}`].filter(Boolean).join(' · ')}
                                                                        </Typography>
                                                                        {item.instructions && <Typography variant="caption" color="text.disabled" sx={{ display: 'block' }}>{item.instructions}</Typography>}
                                                                    </Box>
                                                                </Box>
                                                            ))}
                                                        </Box>
                                                    )}
                                                </Paper>
                                            ))}

                                            {/* Patient-scoped Create Prescription Dialog */}
                                            <Dialog open={showPatientRx} onClose={() => setShowPatientRx(false)} maxWidth="md" fullWidth>
                                                <DialogTitle sx={{ fontWeight: 700 }}>New Prescription
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 400 }}>Patient: {selectedPatient.patient_name}</Typography>
                                                </DialogTitle>
                                                <DialogContent dividers>
                                                    <Stack spacing={2}>
                                                        <TextField fullWidth label="Diagnosis / Reason" value={patientRxForm.diagnosis}
                                                            onChange={e => setPatientRxForm(f => ({ ...f, diagnosis: e.target.value }))} />
                                                        <TextField fullWidth label="Notes (optional)" multiline rows={1}
                                                            value={patientRxForm.notes} onChange={e => setPatientRxForm(f => ({ ...f, notes: e.target.value }))} />
                                                        <Box>
                                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Medicines</Typography>
                                                                <Button size="small" startIcon={<AddIcon />} onClick={() => setPatientRxForm(f => ({ ...f, items: [...f.items, emptyItem()] }))}>Add</Button>
                                                            </Box>
                                                            <Stack spacing={1.5}>
                                                                {patientRxForm.items.map((item, idx) => (
                                                                    <Paper key={idx} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                                                            <Box sx={{ minWidth: 24, height: 24, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>{idx + 1}</Box>
                                                                            <TextField size="small" fullWidth label="Medicine name *" required value={item.medication}
                                                                                onChange={e => setPatientRxForm(f => ({ ...f, items: f.items.map((it, i) => i === idx ? { ...it, medication: e.target.value } : it) }))} />
                                                                            {patientRxForm.items.length > 1 && (
                                                                                <IconButton size="small" color="error" onClick={() => setPatientRxForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}><DeleteIcon fontSize="small" /></IconButton>
                                                                            )}
                                                                        </Box>
                                                                        <Grid container spacing={1}>
                                                                            {[['dosage','Dosage','500mg'],['frequency','Frequency','Twice daily'],['duration','Duration','7 days'],['quantity','Qty','14 tabs']].map(([field, label, ph]) => (
                                                                                <Grid item xs={6} sm={3} key={field}>
                                                                                    <TextField size="small" fullWidth label={label} placeholder={ph} value={item[field]}
                                                                                        onChange={e => setPatientRxForm(f => ({ ...f, items: f.items.map((it, i) => i === idx ? { ...it, [field]: e.target.value } : it) }))} />
                                                                                </Grid>
                                                                            ))}
                                                                            <Grid item xs={12}>
                                                                                <TextField size="small" fullWidth label="Instructions" value={item.instructions}
                                                                                    onChange={e => setPatientRxForm(f => ({ ...f, items: f.items.map((it, i) => i === idx ? { ...it, instructions: e.target.value } : it) }))} />
                                                                            </Grid>
                                                                        </Grid>
                                                                    </Paper>
                                                                ))}
                                                            </Stack>
                                                        </Box>
                                                    </Stack>
                                                </DialogContent>
                                                <DialogActions sx={{ px: 3, py: 2 }}>
                                                    <Button onClick={() => setShowPatientRx(false)}>Cancel</Button>
                                                    <Button variant="contained" onClick={createPatientRx}>Create Prescription</Button>
                                                </DialogActions>
                                            </Dialog>
                                        </Stack>
                                    )}

                                    {/* ── Tab 3: Lab & Imaging Orders ── */}
                                    {patientTab === 3 && (
                                        <Stack spacing={2}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Lab & Imaging Orders</Typography>
                                                <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setShowPatientLabOrder(true)}>
                                                    New Order
                                                </Button>
                                            </Box>
                                            {patientLabOrders.length === 0 ? (
                                                <Box sx={{ py: 8, textAlign: 'center', opacity: 0.5 }}>
                                                    <BiotechOutlinedIcon sx={{ fontSize: 40, mb: 1, color: 'text.secondary' }} />
                                                    <Typography variant="body2" color="text.secondary">No lab orders for this patient</Typography>
                                                </Box>
                                            ) : patientLabOrders.map(order => (
                                                <Paper key={order.id} variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                        <Box sx={{ flex: 1 }}>
                                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                                                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{order.test_name}</Typography>
                                                                {order.test_category && <Chip label={order.test_category} size="small" variant="outlined" />}
                                                                <Chip label={order.urgency} size="small" color={order.urgency === 'stat' ? 'error' : order.urgency === 'urgent' ? 'warning' : 'default'} variant={order.urgency !== 'normal' ? 'filled' : 'outlined'} />
                                                                <Chip label={order.status} size="small" color={order.status === 'completed' ? 'success' : 'default'} variant="outlined" />
                                                            </Stack>
                                                            {order.notes && <Typography variant="caption" color="text.secondary">Notes: {order.notes}</Typography>}
                                                            {order.result_text && (
                                                                <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'success.lighter', borderRadius: 1, border: 1, borderColor: 'success.light' }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.dark', display: 'block', mb: 0.5 }}>Results</Typography>
                                                                    <Typography variant="body2">{order.result_text}</Typography>
                                                                </Box>
                                                            )}
                                                            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>{formatDate(order.created_at)}</Typography>
                                                        </Box>
                                                    </Box>
                                                </Paper>
                                            ))}

                                            {/* Lab order dialog */}
                                            <Dialog open={showPatientLabOrder} onClose={() => setShowPatientLabOrder(false)} maxWidth="sm" fullWidth>
                                                <DialogTitle sx={{ fontWeight: 700 }}>New Lab / Imaging Order
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 400 }}>Patient: {selectedPatient.patient_name}</Typography>
                                                </DialogTitle>
                                                <DialogContent dividers>
                                                    <Stack spacing={2}>
                                                        <TextField required fullWidth label="Test / Procedure Name" value={patientLabOrderForm.test_name}
                                                            onChange={e => setPatientLabOrderForm(f => ({ ...f, test_name: e.target.value }))} />
                                                        <Grid container spacing={2}>
                                                            <Grid item xs={6}>
                                                                <TextField fullWidth label="Category" placeholder="Blood, Radiology, etc."
                                                                    value={patientLabOrderForm.test_category} onChange={e => setPatientLabOrderForm(f => ({ ...f, test_category: e.target.value }))} />
                                                            </Grid>
                                                            <Grid item xs={6}>
                                                                <FormControl fullWidth>
                                                                    <InputLabel>Urgency</InputLabel>
                                                                    <Select label="Urgency" value={patientLabOrderForm.urgency}
                                                                        onChange={e => setPatientLabOrderForm(f => ({ ...f, urgency: e.target.value }))}>
                                                                        <MenuItem value="normal">Normal</MenuItem>
                                                                        <MenuItem value="urgent">Urgent</MenuItem>
                                                                        <MenuItem value="stat">STAT</MenuItem>
                                                                    </Select>
                                                                </FormControl>
                                                            </Grid>
                                                        </Grid>
                                                        <TextField fullWidth label="Clinical Notes" multiline rows={2}
                                                            value={patientLabOrderForm.notes} onChange={e => setPatientLabOrderForm(f => ({ ...f, notes: e.target.value }))} />
                                                    </Stack>
                                                </DialogContent>
                                                <DialogActions sx={{ px: 3, py: 2 }}>
                                                    <Button onClick={() => setShowPatientLabOrder(false)}>Cancel</Button>
                                                    <Button variant="contained" onClick={createPatientLabOrder}>Create Order</Button>
                                                </DialogActions>
                                            </Dialog>
                                        </Stack>
                                    )}

                                </Box>
                            </Paper>
                        </Box>
                        );
                    })()}

                    {view === 'tasks' && (
                        <Stack spacing={3} sx={{ maxWidth: 1200, mx: 'auto' }}>
                            <PageHeader 
                                title="Pending Tasks & AI Assignment" 
                                actionLabel="Schedule Medication"
                                actionIcon={<MedicationOutlinedIcon fontSize="small" sx={{ mr: 1, verticalAlign: "middle" }} />}
                                onAction={() => { setShowScheduledMed(true); loadUnassignedTasks(); }}
                            />

                            {/* Unassigned Tasks Warning */}
                            {unassignedTasks.length > 0 && (
                                <Alert 
                                    severity="warning" 
                                    variant="outlined"
                                    sx={{ borderRadius: 3, bgcolor: 'warning.lighter' }}
                                >
                                    <AlertTitle sx={{ fontWeight: 700 }}>{unassignedTasks.length} Task{unassignedTasks.length > 1 ? 's' : ''} Unassigned</AlertTitle>
                                    These tasks have no nurse assigned. Consider adding more nurses for the relevant shifts.
                                    <Box sx={{ mt: 1.5, maxHeight: 150, overflowY: 'auto', p: 1, borderRadius: 1, border: 1, borderColor: 'warning.light' }}>
                                        {unassignedTasks.slice(0, 5).map((t, idx) => (
                                            <Box key={t.task_id || idx} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, px: 1 }}>
                                                <Typography variant="caption" sx={{ fontWeight: 500 }}>{t.description}</Typography>
                                                <Typography variant="caption" color="text.secondary">{t.patient_name || t.patient_id} • {t.shift || 'Any'}</Typography>
                                            </Box>
                                        ))}
                                        {unassignedTasks.length > 5 && (
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 0.5 }}>
                                                + {unassignedTasks.length - 5} more
                                            </Typography>
                                        )}
                                    </Box>
                                </Alert>
                            )}

                            <TableContainer component={Paper} variant="outlined">
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Task Description</TableCell>
                                            <TableCell>Patient</TableCell>
                                            <TableCell>Scheduled</TableCell>
                                            <TableCell>Assigned Nurse (AI)</TableCell>
                                            <TableCell>Status</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {tasks.filter(t => t.status !== 'completed').map(t => {
                                            const taskPatient = patients.find(p => p.patient_id === t.patient_id);
                                            return (
                                                <TableRow key={t.task_id || t._id || `${t.patient_id}-${t.scheduled_time}-${t.task_type}`} hover>
                                                    <TableCell sx={{ fontWeight: 500 }}>
                                                        {t.description || <Typography variant="body2" color="text.secondary" fontStyle="italic">No Description</Typography>}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2" fontWeight={600}>{taskPatient?.patient_name || t.patient_name || '—'}</Typography>
                                                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{t.patient_id}</Typography>
                                                    </TableCell>
                                                    <TableCell sx={{ color: 'text.secondary' }}>
                                                        {formatDate(t.scheduled_time)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Box>
                                                            <Typography variant="body2" color="primary" sx={{ fontWeight: 700 }}>
                                                                {t.assigned_nurse_name || 'Unassigned'}
                                                            </Typography>
                                                            {t.ai_score && (
                                                                <Tooltip title={t.assignment_reason || ''}>
                                                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '10px', display: 'block' }}>
                                                                        AI Score: {t.ai_score}
                                                                    </Typography>
                                                                </Tooltip>
                                                            )}
                                                        </Box>
                                                    </TableCell>
                                                    <TableCell>
                                                        <StatusChip status={t.status} />
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                        {tasks.length === 0 && (
                                            <TableRow>
                                                <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                                                    <Typography color="text.secondary">No pending tasks found.</Typography>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Stack>
                    )}

                    {view === 'handoffs' && (
                        <Stack spacing={4} sx={{ maxWidth: 1000, mx: 'auto' }}>
                            <PageHeader title="Nurse Observations Timeline" />
                            {renderTimeline(handoffs)}
                        </Stack>
                    )}

                    {/* Medication History View */}
                    {/* ─── Prescriptions View ─── */}
                    {view === 'prescriptions' && (
                        <Stack spacing={3} sx={{ maxWidth: 1100, mx: 'auto' }}>
                            <PageHeader
                                title="Prescriptions"
                                subtitle="Each prescription can hold multiple medicines for a patient visit"
                                actionLabel="New Prescription"
                                onAction={() => { loadDashboardOverview(); setShowCreatePrescription(true); }}
                                actionIcon={<AddIcon />}
                            />
                            {prescriptions.length === 0 ? (
                                <Box sx={{ py: 10, textAlign: 'center', opacity: 0.5 }}>
                                    <LocalPharmacyOutlinedIcon sx={{ fontSize: 48, mb: 2, color: 'text.secondary' }} />
                                    <Typography variant="h6">No prescriptions yet</Typography>
                                    <Typography variant="body2" color="text.secondary">Create a prescription for one of your patients</Typography>
                                </Box>
                            ) : (
                                <Stack spacing={2}>
                                    {prescriptions.map(rx => (
                                        <Paper key={rx.id} variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
                                            {/* Header row */}
                                            <Box
                                                sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                                                onClick={() => setExpandedRx(prev => ({ ...prev, [rx.id]: !prev[rx.id] }))}
                                            >
                                                <Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{rx.patient_name}</Typography>
                                                        <Chip label={rx.status} size="small"
                                                            color={rx.status === 'active' ? 'success' : rx.status === 'dispensed' ? 'primary' : 'default'}
                                                            variant="outlined" />
                                                        <Chip label={`${rx.items?.length || 0} medicine${(rx.items?.length || 0) !== 1 ? 's' : ''}`} size="small" variant="outlined" />
                                                    </Box>
                                                    <Typography variant="body2" color="text.secondary">
                                                        {rx.diagnosis && <><Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>{rx.diagnosis}</Box> &bull; </>}
                                                        {formatDate(rx.created_at)}
                                                    </Typography>
                                                    {rx.notes && <Typography variant="caption" color="text.disabled">{rx.notes}</Typography>}
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    {rx.status === 'active' && (
                                                        <Button size="small" color="error" variant="outlined"
                                                            onClick={e => { e.stopPropagation(); cancelPrescription(rx.id); }}>
                                                            Cancel
                                                        </Button>
                                                    )}
                                                    <Typography variant="caption" color="text.secondary">
                                                        {expandedRx[rx.id] ? '▲ Hide' : '▼ Show medicines'}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                            {/* Medicine items — expandable */}
                                            {expandedRx[rx.id] && (
                                                <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                                                    {(rx.items || []).map((item, idx) => (
                                                        <Box key={item.id || idx} sx={{ px: 3, py: 1.5, display: 'flex', alignItems: 'flex-start', gap: 2, borderBottom: idx < rx.items.length - 1 ? 1 : 0, borderColor: 'divider', bgcolor: idx % 2 === 0 ? 'action.hover' : 'background.paper' }}>
                                                            <Box sx={{ minWidth: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                                                                {idx + 1}
                                                            </Box>
                                                            <Box sx={{ flex: 1 }}>
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.medication}</Typography>
                                                                <Typography variant="caption" color="text.secondary">
                                                                    {[item.dosage && `Dose: ${item.dosage}`, item.frequency, item.duration && `for ${item.duration}`, item.quantity && `Qty: ${item.quantity}`].filter(Boolean).join(' · ')}
                                                                </Typography>
                                                                {item.instructions && <Typography variant="caption" color="text.disabled" sx={{ display: 'block' }}>{item.instructions}</Typography>}
                                                            </Box>
                                                        </Box>
                                                    ))}
                                                </Box>
                                            )}
                                        </Paper>
                                    ))}
                                </Stack>
                            )}
                        </Stack>
                    )}

                    {/* ─── Lab Orders View ─── */}
                    {view === 'lab-orders' && (
                        <Stack spacing={3} sx={{ maxWidth: 1200, mx: 'auto' }}>
                            <PageHeader
                                title="Lab & Imaging Orders"
                                subtitle="Request diagnostic tests and review results"
                                actionLabel="New Order"
                                onAction={openLabOrderForActivePatient}
                                actionIcon={<AddIcon />}
                            />
                            {labOrders.length === 0 ? (
                                <Box sx={{ py: 10, textAlign: 'center', opacity: 0.5 }}>
                                    <BiotechOutlinedIcon sx={{ fontSize: 48, mb: 2, color: 'text.secondary' }} />
                                    <Typography variant="h6">No lab orders yet</Typography>
                                    <Typography variant="body2" color="text.secondary">Create a lab or imaging order for one of your patients</Typography>
                                </Box>
                            ) : (
                                <Stack spacing={2}>
                                    {labOrders.map(order => (
                                        <Paper key={order.id} variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                <Box sx={{ flex: 1 }}>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{order.test_name}</Typography>
                                                        {order.test_category && <Chip label={order.test_category} size="small" variant="outlined" />}
                                                        <Chip label={order.urgency} size="small" color={order.urgency === 'stat' ? 'error' : order.urgency === 'urgent' ? 'warning' : 'default'} variant={order.urgency !== 'normal' ? 'filled' : 'outlined'} />
                                                        <Chip label={order.status} size="small" color={order.status === 'completed' ? 'success' : 'default'} variant="outlined" />
                                                    </Box>
                                                    <Typography variant="body2" color="text.secondary">
                                                        Patient: <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>{order.patient_name}</Box>
                                                    </Typography>
                                                    {order.notes && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>Notes: {order.notes}</Typography>}
                                                    {order.result_text && (
                                                        <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'success.lighter', borderRadius: 1, border: 1, borderColor: 'success.light' }}>
                                                            <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.dark', display: 'block', mb: 0.5 }}>Results</Typography>
                                                            <Typography variant="body2">{order.result_text}</Typography>
                                                        </Box>
                                                    )}
                                                    <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.5 }}>{formatDate(order.created_at)}</Typography>
                                                </Box>
                                            </Box>
                                        </Paper>
                                    ))}
                                </Stack>
                            )}
                        </Stack>
                    )}

                    {/* ─── Communications View ─── */}
                    {view === 'messages' && (
                        <Box sx={{ maxWidth: 1200, mx: 'auto', width: '100%', minHeight: 'calc(100vh - 160px)', py: 1 }}>
                            <ChatInterface showNotify={showNotify} userRole="doctor" chatUnderDevelopment />
                        </Box>
                    )}
                </Box>

            {/* Notification Toast */}
            <Snackbar 
                open={!!notification} 
                autoHideDuration={6000} 
                onClose={() => setNotification(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                sx={{ zIndex: 9999 }}
            >
                {notification && (
                    <Alert 
                        onClose={() => setNotification(null)} 
                        severity={notification.type === 'error' ? 'error' : 'success'} 
                        variant="filled" 
                        sx={{ width: '100%', borderRadius: 2, fontWeight: 600 }}
                    >
                        {notification.message}
                    </Alert>
                )}
            </Snackbar>

            {/* Create Prescription Dialog */}
            <Dialog open={showCreatePrescription} onClose={() => setShowCreatePrescription(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                    New Prescription
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>Add one or more medicines for this patient visit</Typography>
                </DialogTitle>
                <DialogContent dividers>
                    <Stack spacing={2.5}>
                        {/* Patient + Diagnosis */}
                        <Grid container spacing={2}>
                            <Grid item xs={12} md={6}>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>Patient *</Typography>
                                {dashboardOverview?.active_patient?.user_id && prescriptionForm.patient_name ? (
                                    <>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            label="Patient"
                                            value={prescriptionForm.patient_name}
                                            InputProps={{ readOnly: true }}
                                            sx={{ '& fieldset': { borderRadius: 1 } }}
                                            helperText={
                                                dashboardOverview.active_patient.patient_id
                                                    ? `ID: ${dashboardOverview.active_patient.patient_id}`
                                                    : undefined
                                            }
                                        />
                                    </>
                                ) : (
                                    <Alert severity="warning" variant="outlined" sx={{ py: 1 }}>
                                        No patient is active in consultation. Seat a patient from the Front Desk queue, then reopen <strong>New Prescription</strong>.
                                    </Alert>
                                )}
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <TextField fullWidth label="Diagnosis / Reason" value={prescriptionForm.diagnosis}
                                    onChange={e => setPrescriptionForm(f => ({ ...f, diagnosis: e.target.value }))}
                                    placeholder="e.g. Chronic periodontitis, reversible pulpitis" />
                            </Grid>
                        </Grid>
                        <TextField fullWidth label="General Notes (optional)" multiline rows={1}
                            value={prescriptionForm.notes}
                            onChange={e => setPrescriptionForm(f => ({ ...f, notes: e.target.value }))} />

                        {/* Admitted-patient billing notice */}
                        <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                            If this patient is currently admitted (IPD), each medicine will be automatically charged to their ward bill.
                        </Alert>

                        {/* Medicine rows */}
                        <Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Medicines</Typography>
                                <Button size="small" startIcon={<AddIcon />} onClick={addRxItem}>Add Medicine</Button>
                            </Box>
                            <Stack spacing={1.5}>
                                {prescriptionForm.items.map((item, idx) => (
                                    <Paper key={idx} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                            <Box sx={{ minWidth: 24, height: 24, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>
                                                {idx + 1}
                                            </Box>
                                            <TextField size="small" fullWidth label="Medicine name *" required value={item.medication}
                                                onChange={e => updateRxItem(idx, 'medication', e.target.value)}
                                                placeholder="e.g. Amoxicillin" />
                                            {prescriptionForm.items.length > 1 && (
                                                <IconButton size="small" color="error" onClick={() => removeRxItem(idx)}><DeleteIcon fontSize="small" /></IconButton>
                                            )}
                                        </Box>
                                        <Grid container spacing={1}>
                                            <Grid item xs={6} sm={3}><TextField size="small" fullWidth label="Dosage" value={item.dosage} onChange={e => updateRxItem(idx, 'dosage', e.target.value)} placeholder="500mg" /></Grid>
                                            <Grid item xs={6} sm={3}><TextField size="small" fullWidth label="Frequency" value={item.frequency} onChange={e => updateRxItem(idx, 'frequency', e.target.value)} placeholder="Twice daily" /></Grid>
                                            <Grid item xs={6} sm={3}><TextField size="small" fullWidth label="Duration" value={item.duration} onChange={e => updateRxItem(idx, 'duration', e.target.value)} placeholder="7 days" /></Grid>
                                            <Grid item xs={6} sm={3}><TextField size="small" fullWidth label="Qty" value={item.quantity} onChange={e => updateRxItem(idx, 'quantity', e.target.value)} placeholder="14 tabs" /></Grid>
                                            <Grid item xs={12}><TextField size="small" fullWidth label="Instructions" value={item.instructions} onChange={e => updateRxItem(idx, 'instructions', e.target.value)} placeholder="Take after food" /></Grid>
                                        </Grid>
                                    </Paper>
                                ))}
                            </Stack>
                        </Box>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowCreatePrescription(false)}>Cancel</Button>
                    <Button
                        onClick={createPrescription}
                        variant="contained"
                        disabled={!prescriptionForm.patient_id}
                    >
                        Issue Prescription
                    </Button>
                </DialogActions>
            </Dialog>

            <input ref={xrayFileRef} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) uploadXrayForActive(f); e.target.value = ''; }} />

            {/* Upload X-ray Dialog */}
            <Dialog open={showXrayDialog} onClose={() => setShowXrayDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Upload X-ray / Scan</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <Typography variant="body2" color="text.secondary">Images are stored on the patient record and appear in scan comparison.</Typography>
                        <Button variant="outlined" component="label" disabled={xrayUploading} startIcon={<UploadFileIcon />}>
                            {xrayUploading ? 'Uploading…' : 'Choose image file'}
                            <input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) uploadXrayForActive(f); }} />
                        </Button>
                        {(activeClinical.imaging || []).slice(0, 5).map(im => (
                            <Box key={im.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                <Typography variant="caption" fontWeight={700}>{im.label}</Typography>
                                <Typography variant="caption" color="text.secondary">{im.scan_date}</Typography>
                            </Box>
                        ))}
                    </Stack>
                </DialogContent>
                <DialogActions><Button onClick={() => setShowXrayDialog(false)}>Close</Button></DialogActions>
            </Dialog>

            {/* Clinical Notes Dialog */}
            <Dialog open={showClinicalNotesDialog} onClose={closeClinicalNotesDialog} maxWidth="md" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Clinical Notes</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {clinicalVoice.error && (
                            <Alert severity="error" onClose={() => clinicalVoice.setError('')}>{clinicalVoice.error}</Alert>
                        )}
                        <TextField
                            fullWidth
                            multiline
                            minRows={4}
                            label="Note"
                            placeholder="Type or record voice (local STT)…"
                            value={noteDraft}
                            onChange={(e) => {
                                setNoteDraft(e.target.value);
                                lastNoteWasVoiceRef.current = false;
                            }}
                            disabled={clinicalVoice.isRecording || clinicalVoice.isProcessing}
                        />
                        {clinicalVoice.isRecording && (
                            <Alert severity="warning" sx={{ py: 0.5 }}>
                                Recording… speak now, then click <strong>Stop & transcribe</strong>.
                            </Alert>
                        )}
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Button
                                variant={clinicalVoice.isRecording ? 'contained' : 'outlined'}
                                color={clinicalVoice.isRecording ? 'error' : 'primary'}
                                startIcon={clinicalVoice.isProcessing ? <CircularProgress size={18} color="inherit" /> : <VolumeUpOutlinedIcon />}
                                onClick={toggleVoiceNote}
                                disabled={clinicalVoice.isProcessing}
                            >
                                {clinicalVoice.isProcessing
                                    ? 'Transcribing…'
                                    : clinicalVoice.isRecording
                                        ? 'Stop & transcribe'
                                        : 'Record voice note'}
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={noteTtsLoading ? <CircularProgress size={18} /> : <VolumeUpOutlinedIcon />}
                                onClick={readClinicalNoteAloud}
                                disabled={!noteDraft.trim() || noteTtsLoading || clinicalVoice.isRecording || clinicalVoice.isProcessing}
                            >
                                {noteTtsLoading ? 'Speaking…' : 'Read aloud'}
                            </Button>
                        </Stack>
                        <Typography variant="subtitle2" fontWeight={800}>History</Typography>
                        <Box sx={{ maxHeight: 200, overflow: 'auto' }}>
                            {(activeClinical.clinical_notes || []).length === 0 ? (
                                <Typography variant="body2" color="text.secondary">No notes yet.</Typography>
                            ) : (activeClinical.clinical_notes || []).map(n => (
                                <Paper key={n.id} variant="outlined" sx={{ p: 1.5, mb: 1 }}>
                                    <Typography variant="caption" color="text.secondary">{n.visit_date} · {n.source}</Typography>
                                    <Typography variant="body2">{n.content}</Typography>
                                </Paper>
                            ))}
                        </Box>
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={closeClinicalNotesDialog}>Close</Button>
                    <Button variant="contained" onClick={saveClinicalNoteDraft} disabled={clinicalVoice.isRecording || clinicalVoice.isProcessing}>Save Note</Button>
                </DialogActions>
            </Dialog>

            {/* Create Lab Order Dialog */}
            <Dialog open={showCreateLabOrder} onClose={() => setShowCreateLabOrder(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Request Lab
                    {labOrderForm.patient_name && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 400 }}>
                            Patient: {labOrderForm.patient_name}
                        </Typography>
                    )}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {labOrderForm.patient_name ? (
                            <Alert severity="info" variant="outlined" sx={{ py: 0.5 }}>
                                Ordering for <strong>{labOrderForm.patient_name}</strong> (current active patient)
                            </Alert>
                        ) : (
                            <Typography variant="body2" color="error">No active patient — select a patient from today&apos;s queue first.</Typography>
                        )}
                        <TextField fullWidth select label="Test / Scan Name" required value={labOrderForm.test_name} onChange={e => setLabOrderForm({ ...labOrderForm, test_name: e.target.value })}>
                            {DENTAL_LAB_SUGGESTIONS.map(t => (
                                <MenuItem key={t} value={t}>{t}</MenuItem>
                            ))}
                        </TextField>
                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <TextField fullWidth select label="Category" value={labOrderForm.test_category || 'Dental Imaging'} onChange={e => setLabOrderForm({ ...labOrderForm, test_category: e.target.value })}>
                                    <MenuItem value="Dental Imaging">Dental Imaging</MenuItem>
                                    <MenuItem value="Prosthetic Lab">Prosthetic Lab</MenuItem>
                                </TextField>
                            </Grid>
                            <Grid item xs={6}>
                                <FormControl fullWidth>
                                    <InputLabel>Urgency</InputLabel>
                                    <Select value={labOrderForm.urgency} label="Urgency" onChange={e => setLabOrderForm({ ...labOrderForm, urgency: e.target.value })}>
                                        <MenuItem value="normal">Normal</MenuItem>
                                        <MenuItem value="urgent">Urgent</MenuItem>
                                        <MenuItem value="stat">STAT</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>
                        <TextField fullWidth label="Clinical Notes" multiline rows={2} value={labOrderForm.notes} onChange={e => setLabOrderForm({ ...labOrderForm, notes: e.target.value })} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setShowCreateLabOrder(false)}>Cancel</Button>
                    <Button onClick={createLabOrder} variant="contained" disabled={!labOrderForm.patient_id}>Submit Order</Button>
                </DialogActions>
            </Dialog>

            {/* View Handoff Modal */}
            {selectedHandoff && (
                <ViewHandoffModal 
                    handoff={selectedHandoff} 
                    onClose={() => setSelectedHandoff(null)} 
                />
            )}

            {/* Scheduled Medication Dialog */}
            <Dialog open={showScheduledMed} onClose={() => setShowScheduledMed(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ borderBottom: 1, borderColor: 'divider', px: 4, py: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="h5" sx={{ fontWeight: 800 }}>Schedule Medication Tasks</Typography>
                        <IconButton onClick={() => setShowScheduledMed(false)}><CloseIcon /></IconButton>
                    </Box>
                </DialogTitle>
                <DialogContent sx={{ p: 4 }}>
                    <Stack spacing={3} sx={{ mt: 1 }}>
                        <FormControl fullWidth>
                            <InputLabel>Select Patient</InputLabel>
                            <Select
                                value={scheduledMedForm.patient_id}
                                label="Select Patient"
                                onChange={e => setScheduledMedForm({ ...scheduledMedForm, patient_id: e.target.value })}
                                required
                            >
                                <MenuItem value=""><em>None</em></MenuItem>
                                {patients.map(p => (
                                    <MenuItem key={p.patient_id} value={p.patient_id}>{p.patient_name} ({p.patient_id})</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField fullWidth label="Medication Name" placeholder="e.g. Paracetamol 500mg" value={scheduledMedForm.medication_name} onChange={e => setScheduledMedForm({ ...scheduledMedForm, medication_name: e.target.value })} required />

                        <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Shifts (when to administer)</Typography>
                            <Stack direction="row" spacing={2.5}>
                                {[
                                    { key: 'day', label: 'Day', icon: <WbSunnyOutlinedIcon />, desc: '9am' },
                                    { key: 'afternoon', label: 'Afternoon', icon: <WbTwilightOutlinedIcon />, desc: '2pm' },
                                    { key: 'night', label: 'Night', icon: <NightlightOutlinedIcon />, desc: '9pm' }
                                ].map(s => (
                                    <FormControlLabel
                                        key={s.key}
                                        control={<Checkbox checked={scheduledMedForm.shifts.includes(s.key)} onChange={e => {
                                            const newShifts = e.target.checked ? [...scheduledMedForm.shifts, s.key] : scheduledMedForm.shifts.filter(sh => sh !== s.key);
                                            setScheduledMedForm({ ...scheduledMedForm, shifts: newShifts });
                                        }} />}
                                        label={
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.label}</Typography>
                                                <Typography variant="caption" color="text.secondary">{s.desc}</Typography>
                                            </Box>
                                        }
                                    />
                                ))}
                            </Stack>
                        </Box>

                        <Stack direction="row" spacing={2}>
                            <DentalDateField fullWidth label="Start Date" required value={scheduledMedForm.start_date} onChange={(iso) => setScheduledMedForm({ ...scheduledMedForm, start_date: iso })} />
                            <DentalDateField fullWidth label="End Date" required value={scheduledMedForm.end_date} onChange={(iso) => setScheduledMedForm({ ...scheduledMedForm, end_date: iso })} minDate={scheduledMedForm.start_date || undefined} />
                        </Stack>

                        {scheduledMedForm.start_date && scheduledMedForm.end_date && scheduledMedForm.shifts.length > 0 && (
                            <Alert severity="info" variant="outlined" sx={{ borderRadius: 2 }}>
                                {(() => {
                                    const days = Math.ceil((new Date(scheduledMedForm.end_date) - new Date(scheduledMedForm.start_date)) / (1000 * 60 * 60 * 24)) + 1;
                                    const totalTasks = days * scheduledMedForm.shifts.length;
                                    return `${totalTasks} tasks will be created (${days} days × ${scheduledMedForm.shifts.length} shifts)`;
                                })()}
                            </Alert>
                        )}

                        <TextField fullWidth label="Notes (optional)" multiline rows={2} value={scheduledMedForm.notes} onChange={e => setScheduledMedForm({ ...scheduledMedForm, notes: e.target.value })} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 3, borderTop: 1, borderColor: 'divider' }}>
                    <Button onClick={() => setShowScheduledMed(false)} color="inherit">Cancel</Button>
                    <Button onClick={submitScheduledMedication} variant="contained" disabled={loading} sx={{ fontWeight: 700 }}>
                        {loading ? 'Creating...' : 'Create Medication Tasks'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog open={showClinicalTimeline} onClose={() => setShowClinicalTimeline(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HistoryOutlinedIcon color="primary" /> Clinical History Timeline
                </DialogTitle>
                <DialogContent dividers sx={{ maxHeight: 420 }}>
                    {(activeClinical.timeline || []).length === 0 ? (
                        <Typography color="text.secondary">No visit history yet.</Typography>
                    ) : (
                        <Stack spacing={2}>
                            {(activeClinical.timeline || []).map((item, idx) => (
                                <Paper key={item.id || idx} variant="outlined" sx={{ p: 2, bgcolor: idx === 0 ? 'action.hover' : 'background.paper' }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                        <Typography variant="subtitle2" fontWeight={800}>{item.date}</Typography>
                                        <Chip label={item.status?.replace(/_/g, ' ') || 'record'} size="small" />
                                    </Box>
                                    <Typography variant="body2" fontWeight={700}>{item.title}</Typography>
                                    <Typography variant="caption" color="text.secondary">{item.subtitle}</Typography>
                                </Paper>
                            ))}
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setShowClinicalTimeline(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Profile Modal */}
            <ProfileModal 
                isOpen={showProfile} 
                onClose={() => setShowProfile(false)} 
                user={{...user, role: 'doctor'}} 
                onUpdate={(updatedUser) => setUser(updatedUser)}
            />

            {/* Schedule Manager Modal */}
            {showScheduleManager && (
                <Box
                    role="presentation"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowScheduleManager(false);
                    }}
                    sx={{ position: 'fixed', inset: 0, bgcolor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300, p: 2 }}
                >
                    <Box onClick={(ev) => ev.stopPropagation()}>
                        <DoctorScheduleManager
                            onClose={() => setShowScheduleManager(false)}
                            onSuccess={() => {
                                showNotify('Schedule updated successfully', 'success');
                            }}
                        />
                    </Box>
                </Box>
            )}

                </Box>
            </Box>
    );
};

export default DoctorDashboard;

