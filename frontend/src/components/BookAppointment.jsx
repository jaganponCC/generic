import React, { useState, useMemo, useEffect } from 'react';
import { API_BASE, getAuthHeaders, formatTimeAmPm } from '../utils/api';
import VoiceBooking from './VoiceBooking';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Stepper from '@mui/material/Stepper';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Divider from '@mui/material/Divider';
import InputAdornment from '@mui/material/InputAdornment';
import DentalDateField from './ui/DentalDateField';

import CloseIcon from '@mui/icons-material/Close';
import MicIcon from '@mui/icons-material/Mic';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EventIcon from '@mui/icons-material/Event';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import WbSunnyIcon from '@mui/icons-material/WbSunny';
import WbTwilightIcon from '@mui/icons-material/WbTwilight';
import NightlightIcon from '@mui/icons-material/Nightlight';
import Brightness5Icon from '@mui/icons-material/Brightness5';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import SearchIcon from '@mui/icons-material/Search';
import PersonIcon from '@mui/icons-material/Person';

const STEPS = ['Choose Doctor', 'Date & Time', 'Confirm'];

const SERVICE_OPTIONS = [
    { value: 'Consultation',    label: 'Consultation',    desc: 'General medical consultation' },
    { value: 'Follow-up',       label: 'Follow-up Visit', desc: 'Follow-up for ongoing treatment' },
    { value: 'Procedure',       label: 'Procedure',       desc: 'Minor medical procedure' },
    { value: 'Vaccination',     label: 'Vaccination',     desc: 'Immunisation / vaccination' },
    { value: 'Lab Review',      label: 'Lab Review',      desc: 'Review of lab / imaging results' },
    { value: 'General Check-up',label: 'General Check-up',desc: 'Routine health screening' },
    { value: 'Emergency',       label: 'Emergency Visit', desc: 'Urgent medical concern' },
    { value: 'Other',           label: 'Other',           desc: 'Any other reason' },
];

const SHIFT_ICONS = {
    Morning:   <WbSunnyIcon   sx={{ fontSize: 15 }} />,
    Afternoon: <Brightness5Icon sx={{ fontSize: 15 }} />,
    Evening:   <WbTwilightIcon sx={{ fontSize: 15 }} />,
    Night:     <NightlightIcon sx={{ fontSize: 15 }} />,
};

const SHIFT_COLORS = {
    Morning:   '#fff8e1',
    Afternoon: '#fff3e0',
    Evening:   '#f3e5f5',
    Night:     '#e8eaf6',
};

const BookAppointment = ({
    patientId      = null,
    patientData    = null,
    onClose,
    onSuccess,
    isNurseBooking = false,
    userRole       = 'patient',
}) => {
    const isStaff = isNurseBooking || ['nurse', 'front_desk', 'admin'].includes(userRole);
    const apiPath = isStaff ? `${API_BASE}/nurse` : `${API_BASE}/patient`;

    // ── Wizard ───────────────────────────────────────────────────────────────
    const [activeStep, setActiveStep] = useState(0);

    // ── Patient (staff booking) ───────────────────────────────────────────────
    const [localPatient,     setLocalPatient]     = useState(patientData || null);
    const [patientQuery,     setPatientQuery]     = useState('');
    const [patientOptions,   setPatientOptions]   = useState([]);
    const [patientSearching, setPatientSearching] = useState(false);
    const [showPatientDrop,  setShowPatientDrop]  = useState(false);

    const effectivePatientId = patientId
        || localPatient?.patient_id
        || localPatient?.id
        || localPatient?.user_id;

    // ── Doctor ───────────────────────────────────────────────────────────────
    const [doctors,        setDoctors]        = useState([]);
    const [doctorsLoading, setDoctorsLoading] = useState(false);
    const [selectedDept,   setSelectedDept]   = useState('');
    const [selectedDoctor, setSelectedDoctor] = useState(null);

    // ── Date & Time ──────────────────────────────────────────────────────────
    const [selectedDate,  setSelectedDate]  = useState('');
    const [slots,         setSlots]         = useState([]);
    const [selectedSlot,  setSelectedSlot]  = useState(null);
    const [slotsLoading,  setSlotsLoading]  = useState(false);

    // ── Confirm ───────────────────────────────────────────────────────────────
    const [serviceName, setServiceName] = useState('Consultation');
    const [bookingUrgency, setBookingUrgency] = useState('casual');
    const [notes,       setNotes]       = useState('');
    const [booking,     setBooking]     = useState(false);
    const [error,       setError]       = useState('');
    const [success,     setSuccess]     = useState('');
    const [showVoice,   setShowVoice]   = useState(false);

    // ── Computed ──────────────────────────────────────────────────────────────
    const departments = useMemo(() => {
        const seen = new Set();
        return doctors
            .filter(d => { if (seen.has(d.department)) return false; seen.add(d.department); return true; })
            .map(d => d.department)
            .filter(Boolean)
            .sort();
    }, [doctors]);

    const filteredDoctors = useMemo(() =>
        selectedDept ? doctors.filter(d => d.department === selectedDept) : doctors,
    [doctors, selectedDept]);

    const slotGroups = useMemo(() => {
        const groups = {};
        const ORDER = ['Morning', 'Afternoon', 'Evening', 'Night'];
        slots.forEach(sl => { const s = sl.shift || 'Other'; if (!groups[s]) groups[s] = []; groups[s].push(sl); });
        return ORDER.filter(s => groups[s]).map(s => ({ shift: s, slots: groups[s] }));
    }, [slots]);

    // ── Effects ───────────────────────────────────────────────────────────────
    useEffect(() => { loadDoctors(); }, []);

    useEffect(() => {
        if (selectedDoctor && selectedDate) loadSlots(selectedDoctor.user_id, selectedDate);
        else { setSlots([]); setSelectedSlot(null); }
    }, [selectedDate, selectedDoctor?.user_id]);

    // ── Helpers ───────────────────────────────────────────────────────────────
    const getMinDate = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().split('T')[0]; };
    const getMaxDate = () => { const d = new Date(); d.setMonth(d.getMonth() + 12); return d.toISOString().split('T')[0]; };
    const avatarColor = name => {
        const c = ['#1976d2','#388e3c','#f57c00','#0288d1','#c62828','#00838f'];
        return c[(name?.charCodeAt(0) || 0) % c.length];
    };
    const fmtDate = iso => {
        if (!iso) return '';
        return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };
    const fmtDateFull = iso => {
        if (!iso) return '';
        return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });
    };

    // ── Loaders ───────────────────────────────────────────────────────────────
    const loadDoctors = async () => {
        setDoctorsLoading(true);
        setError('');
        try {
            const res  = await fetch(`${apiPath}/doctors`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setDoctors(data.doctors || []);
            else setError(data.error || 'Failed to load doctors');
        } catch { setError('Failed to load doctors'); }
        setDoctorsLoading(false);
    };

    const searchPatients = async query => {
        if (query.length < 2) { setPatientOptions([]); setShowPatientDrop(false); return; }
        setPatientSearching(true);
        try {
            const res  = await fetch(`${API_BASE}/nurse/patients?search=${encodeURIComponent(query)}&limit=10`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) {
                setPatientOptions(data.patients || []);
                setShowPatientDrop(true);
            }
        } catch {}
        setPatientSearching(false);
    };

    const loadSlots = async (doctorId, date) => {
        setSlotsLoading(true);
        setSlots([]); setSelectedSlot(null); setError('');
        try {
            const res  = await fetch(`${apiPath}/doctors/${doctorId}/availability?date=${date}`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) {
                setSlots(data.slots || []);
                if (!data.available) setError(data.message || 'No schedule for this date');
            } else {
                setError(data.error || 'Failed to load time slots');
            }
        } catch { setError('Failed to load time slots'); }
        setSlotsLoading(false);
    };

    // ── Navigation ────────────────────────────────────────────────────────────
    const canNext = () => {
        if (activeStep === 0) {
            const hasDoctor  = !!selectedDoctor;
            const hasPatient = !isStaff || !!effectivePatientId;
            return hasDoctor && hasPatient;
        }
        if (activeStep === 1) return !!selectedDate && !!selectedSlot;
        return false;
    };
    const goNext = () => { setError(''); setActiveStep(s => s + 1); };
    const goBack = () => { setError(''); setActiveStep(s => s - 1); };

    // ── Book ──────────────────────────────────────────────────────────────────
    const handleBook = async () => {
        setBooking(true); setError('');
        try {
            const payload = {
                doctor_id:    selectedDoctor.user_id,
                date:         selectedDate,
                start_time:   selectedSlot.start,
                end_time:     selectedSlot.end,
                service_name: serviceName,
                notes,
                booking_urgency: bookingUrgency,
            };
            if (isStaff && effectivePatientId) payload.patient_id = effectivePatientId;

            const res  = await fetch(`${apiPath}/appointments`, {
                method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(payload),
            });
            const data = await res.json();

            if (data.success) {
                setSuccess('Appointment booked successfully!');
                if (onSuccess) onSuccess(data.appointment);
                setTimeout(() => { if (onClose) onClose(); }, 1800);
            } else {
                setError(data.error || 'Failed to book appointment');
            }
        } catch { setError('Failed to book appointment'); }
        setBooking(false);
    };

    // ── Doctor card ───────────────────────────────────────────────────────────
    const DoctorCard = ({ doctor }) => {
        const isSelected = selectedDoctor?.user_id === doctor.user_id;
        return (
            <Card
                variant="outlined"
                onClick={() => { setSelectedDoctor(doctor); setSelectedDate(''); }}
                sx={{
                    cursor: 'pointer',
                    transition: 'all 0.18s',
                    borderColor: isSelected ? 'primary.main' : 'divider',
                    borderWidth: isSelected ? 2 : 1,
                    bgcolor: isSelected ? 'primary.50' : 'background.paper',
                    '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
                }}
            >
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ width: 44, height: 44, bgcolor: avatarColor(doctor.full_name), fontWeight: 800, fontSize: 17 }}>
                            {doctor.full_name?.charAt(0)}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="subtitle2" fontWeight={800} noWrap>{doctor.full_name}</Typography>
                            <Typography variant="caption" color="primary.main" fontWeight={700} sx={{ display: 'block' }} noWrap>
                                {doctor.specialization}
                            </Typography>
                            {doctor.department && (
                                <Typography variant="caption" color="text.secondary" noWrap>{doctor.department}</Typography>
                            )}
                        </Box>
                        {isSelected && <CheckCircleIcon color="primary" sx={{ flexShrink: 0 }} />}
                    </Stack>
                </CardContent>
            </Card>
        );
    };

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, overflow: 'hidden', boxShadow: 24, maxWidth: 900, width: '100%', m: 'auto' }}>
            {showVoice && (
                <VoiceBooking
                    onClose={() => setShowVoice(false)}
                    onSuccess={appt => { setShowVoice(false); if (onSuccess) onSuccess(appt); }}
                />
            )}

            {/* ── Header ── */}
            <Box sx={{ p: { xs: 2.5, sm: 4 }, bgcolor: 'primary.main', color: 'white' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
                    <Typography variant="h5" fontWeight={800}>
                        {isStaff ? 'Book Appointment for Patient' : 'Book Appointment'}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                        {!isStaff && (
                            <Button onClick={() => setShowVoice(true)} variant="contained" color="inherit"
                                startIcon={<MicIcon />}
                                sx={{ color: 'primary.main', fontWeight: 800, borderRadius: 2 }}>
                                Voice Book
                            </Button>
                        )}
                        {onClose && <IconButton onClick={onClose} sx={{ color: 'white' }}><CloseIcon /></IconButton>}
                    </Stack>
                </Stack>
                <Stepper activeStep={activeStep} sx={{
                    '& .MuiStepLabel-label':              { color: 'rgba(255,255,255,0.6)' },
                    '& .MuiStepLabel-label.Mui-active':   { color: 'white', fontWeight: 800 },
                    '& .MuiStepLabel-label.Mui-completed':{ color: 'rgba(255,255,255,0.85)' },
                    '& .MuiStepIcon-root':                { color: 'rgba(255,255,255,0.3)' },
                    '& .MuiStepIcon-root.Mui-active':     { color: 'white' },
                    '& .MuiStepIcon-root.Mui-completed':  { color: 'rgba(255,255,255,0.7)' },
                }}>
                    {STEPS.map(label => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
                </Stepper>
            </Box>

            {/* ── Body ── */}
            <Box sx={{ p: { xs: 2.5, sm: 4 } }}>
                {error   && <Alert severity="error"   sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
                {success && <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>{success}</Alert>}

                {/* ══ Step 0: Patient + Doctor ══════════════════════════════════ */}
                {activeStep === 0 && (
                    <Box>
                        {/* ── Patient section (staff only) ── */}
                        {isStaff && (
                            <Box sx={{ mb: 4 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                                    <PersonIcon fontSize="small" color="primary" />
                                    <Typography variant="subtitle1" fontWeight={800}>Patient</Typography>
                                </Stack>

                                {/* Pre-selected patient (passed as prop) */}
                                {patientData ? (
                                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: 'success.50', borderColor: 'success.main', display: 'inline-flex', alignItems: 'center', gap: 1.5, minWidth: 280 }}>
                                        <Avatar sx={{ bgcolor: 'success.main', width: 36, height: 36, fontSize: 15, fontWeight: 800 }}>
                                            {(patientData.patient_name || patientData.full_name || '?')[0].toUpperCase()}
                                        </Avatar>
                                        <Box>
                                            <Typography variant="subtitle2" fontWeight={700}>
                                                {patientData.patient_name || patientData.full_name}
                                            </Typography>
                                            {(patientId || patientData.patient_id) && (
                                                <Typography variant="caption" color="text.secondary">
                                                    ID: {patientId || patientData.patient_id}
                                                </Typography>
                                            )}
                                        </Box>
                                        <Chip label="Selected" color="success" size="small" sx={{ ml: 1, fontWeight: 700 }} />
                                    </Paper>
                                ) : (
                                    /* Patient search */
                                    <Box sx={{ position: 'relative', maxWidth: 400 }}>
                                        <TextField
                                            label="Search Patient by Name"
                                            placeholder="Type patient name…"
                                            value={patientQuery}
                                            onChange={e => { setPatientQuery(e.target.value); searchPatients(e.target.value); }}
                                            size="small"
                                            fullWidth
                                            InputProps={{
                                                startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
                                                endAdornment: patientSearching ? <InputAdornment position="end"><CircularProgress size={14} /></InputAdornment> : null,
                                            }}
                                        />
                                        {showPatientDrop && patientOptions.length > 0 && (
                                            <Paper variant="outlined" sx={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10, mt: 0.5, maxHeight: 220, overflow: 'auto', borderRadius: 2 }}>
                                                {patientOptions.map(p => (
                                                    <Box
                                                        key={p.patient_id || p.id}
                                                        onClick={() => { setLocalPatient(p); setPatientQuery(p.patient_name || p.full_name || ''); setShowPatientDrop(false); }}
                                                        sx={{ px: 2, py: 1.2, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5, '&:hover': { bgcolor: 'action.hover' } }}
                                                    >
                                                        <Avatar sx={{ width: 28, height: 28, bgcolor: avatarColor(p.patient_name || p.full_name), fontSize: 12 }}>
                                                            {(p.patient_name || p.full_name || '?')[0]}
                                                        </Avatar>
                                                        <Box>
                                                            <Typography variant="body2" fontWeight={600}>{p.patient_name || p.full_name}</Typography>
                                                            <Typography variant="caption" color="text.secondary">ID: {p.patient_id || p.id}</Typography>
                                                        </Box>
                                                    </Box>
                                                ))}
                                            </Paper>
                                        )}
                                        {localPatient && (
                                            <Chip
                                                label={`Selected: ${localPatient.patient_name || localPatient.full_name}`}
                                                color="success" size="small" onDelete={() => { setLocalPatient(null); setPatientQuery(''); }}
                                                sx={{ mt: 1, fontWeight: 600 }}
                                            />
                                        )}
                                    </Box>
                                )}
                            </Box>
                        )}

                        {/* ── Doctor section ── */}
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                            <PersonSearchIcon fontSize="small" color="primary" />
                            <Typography variant="subtitle1" fontWeight={800}>Select Doctor</Typography>
                        </Stack>

                        {doctorsLoading ? (
                            <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress /></Box>
                        ) : (
                            <>
                                {departments.length > 0 && (
                                    <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2.5, gap: 1 }}>
                                        <Chip label="All Departments" clickable
                                            color={!selectedDept ? 'primary' : 'default'}
                                            variant={!selectedDept ? 'filled' : 'outlined'}
                                            onClick={() => setSelectedDept('')}
                                            sx={{ fontWeight: 700 }} />
                                        {departments.map(dept => (
                                            <Chip key={dept} label={dept} clickable
                                                color={selectedDept === dept ? 'primary' : 'default'}
                                                variant={selectedDept === dept ? 'filled' : 'outlined'}
                                                onClick={() => setSelectedDept(dept)}
                                                sx={{ fontWeight: 700 }} />
                                        ))}
                                    </Stack>
                                )}

                                {filteredDoctors.length === 0 ? (
                                    <Box sx={{ py: 8, textAlign: 'center', opacity: 0.5 }}>
                                        <MedicalServicesIcon sx={{ fontSize: 48, mb: 1 }} />
                                        <Typography>No doctors found</Typography>
                                    </Box>
                                ) : (
                                    <Grid container spacing={2}>
                                        {filteredDoctors.map(doc => (
                                            <Grid item xs={12} sm={6} md={4} key={doc.user_id}>
                                                <DoctorCard doctor={doc} />
                                            </Grid>
                                        ))}
                                    </Grid>
                                )}
                            </>
                        )}

                        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
                            <Button variant="contained" disabled={!canNext()}
                                onClick={goNext} endIcon={<ArrowForwardIcon />}
                                sx={{ borderRadius: 2, px: 4, fontWeight: 800, boxShadow: 'none', '&:hover': { boxShadow: 'none' } }}>
                                Select Date & Time
                            </Button>
                        </Box>
                    </Box>
                )}

                {/* ══ Step 1: Date + inline Time Slots ═════════════════════════ */}
                {activeStep === 1 && (
                    <Box>
                        {/* Selected doctor summary */}
                        <Paper variant="outlined" sx={{ p: 2, mb: 4, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 2, bgcolor: 'action.hover' }}>
                            <Avatar sx={{ bgcolor: avatarColor(selectedDoctor.full_name), width: 40, height: 40, fontWeight: 800 }}>
                                {selectedDoctor.full_name?.charAt(0)}
                            </Avatar>
                            <Box>
                                <Typography variant="subtitle2" fontWeight={800}>{selectedDoctor.full_name}</Typography>
                                <Typography variant="caption" color="primary.main" fontWeight={700}>{selectedDoctor.specialization}</Typography>
                            </Box>
                        </Paper>

                        {/* Date picker */}
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                            <EventIcon fontSize="small" color="primary" />
                            <Typography variant="subtitle1" fontWeight={800}>Appointment Date</Typography>
                        </Stack>
                        <DentalDateField
                            label="Select Date"
                            value={selectedDate}
                            onChange={(iso) => { setSelectedDate(iso); setSelectedSlot(null); setError(''); }}
                            minDate={getMinDate()}
                            maxDate={getMaxDate()}
                            sx={{ maxWidth: 280 }}
                            size="medium"
                        />
                        {selectedDate && (
                            <Box sx={{ mt: 1 }}>
                                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                                    {fmtDateFull(selectedDate)}
                                </Typography>
                            </Box>
                        )}

                        {/* Time slots — shown only after a date is chosen */}
                        {selectedDate && (
                            <Box sx={{ mt: 4 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
                                    <AccessTimeIcon fontSize="small" color="primary" />
                                    <Typography variant="subtitle1" fontWeight={800}>Available Time Slots</Typography>
                                </Stack>

                                {slotsLoading ? (
                                    <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress /></Box>
                                ) : slotGroups.length === 0 ? (
                                    <Box sx={{ py: 6, textAlign: 'center', opacity: 0.5 }}>
                                        <AccessTimeIcon sx={{ fontSize: 44, mb: 1 }} />
                                        <Typography>No slots available on this date</Typography>
                                    </Box>
                                ) : (
                                    <Stack spacing={2}>
                                        {slotGroups.map(({ shift, slots: shiftSlots }) => (
                                            <Paper key={shift} variant="outlined" sx={{ overflow: 'hidden', borderRadius: 2 }}>
                                                <Box sx={{ px: 2, py: 1.5, bgcolor: SHIFT_COLORS[shift] || 'action.hover', display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    {SHIFT_ICONS[shift]}
                                                    <Typography variant="subtitle2" fontWeight={800} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                                        {shift}
                                                    </Typography>
                                                    <Box sx={{ ml: 'auto', display: 'flex', gap: 1, alignItems: 'center' }}>
                                                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
                                                        <Typography variant="caption" color="text.secondary">
                                                            {shiftSlots.filter(s => s.available).length} available
                                                        </Typography>
                                                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'error.light', ml: 1 }} />
                                                        <Typography variant="caption" color="text.secondary">
                                                            {shiftSlots.filter(s => !s.available).length} booked
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Divider />
                                                <Box sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                    {shiftSlots.map((slot, idx) => {
                                                        const isSelected = selectedSlot?.start === slot.start;
                                                        if (slot.available) {
                                                            return (
                                                                <Box key={idx} onClick={() => setSelectedSlot(slot)} sx={{
                                                                    px: 1.8, py: 0.7, borderRadius: 5, border: '2px solid',
                                                                    borderColor: isSelected ? 'primary.main' : 'success.main',
                                                                    bgcolor:     isSelected ? 'primary.main' : 'success.50',
                                                                    color:       isSelected ? 'white' : 'success.dark',
                                                                    cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem',
                                                                    display: 'flex', alignItems: 'center', gap: 0.5, userSelect: 'none',
                                                                    transition: 'all 0.15s',
                                                                    '&:hover': { bgcolor: isSelected ? 'primary.dark' : 'success.100', borderColor: isSelected ? 'primary.dark' : 'success.dark' },
                                                                }}>
                                                                    {isSelected && <CheckCircleIcon sx={{ fontSize: 13 }} />}
                                                                    {formatTimeAmPm(slot.start)}
                                                                </Box>
                                                            );
                                                        }
                                                        return (
                                                            <Box key={idx} sx={{
                                                                px: 1.8, py: 0.7, borderRadius: 5, border: '2px solid',
                                                                borderColor: 'divider', bgcolor: 'action.disabledBackground',
                                                                color: 'text.disabled', fontWeight: 700, fontSize: '0.78rem',
                                                                textDecoration: 'line-through', cursor: 'not-allowed', userSelect: 'none',
                                                            }}>
                                                                {formatTimeAmPm(slot.start)}
                                                            </Box>
                                                        );
                                                    })}
                                                </Box>
                                            </Paper>
                                        ))}
                                    </Stack>
                                )}
                            </Box>
                        )}

                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
                            <Button onClick={goBack} startIcon={<ArrowBackIcon />}>Back</Button>
                            <Button variant="contained" disabled={!canNext()}
                                onClick={goNext} endIcon={<ArrowForwardIcon />}
                                sx={{ borderRadius: 2, px: 4, fontWeight: 800, boxShadow: 'none', '&:hover': { boxShadow: 'none' } }}>
                                Continue
                            </Button>
                        </Box>
                    </Box>
                )}

                {/* ══ Step 2: Service + Notes + Confirm ════════════════════════ */}
                {activeStep === 2 && (
                    <Box>
                        {/* Booking summary */}
                        <Paper variant="outlined" sx={{ p: 2.5, mb: 4, borderRadius: 2, bgcolor: 'action.hover' }}>
                            <Grid container spacing={2}>
                                {isStaff && (localPatient || patientData) && (
                                    <Grid item xs={12} sm={3}>
                                        <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Patient</Typography>
                                        <Typography variant="subtitle2" fontWeight={800}>
                                            {(localPatient || patientData)?.patient_name || (localPatient || patientData)?.full_name}
                                        </Typography>
                                    </Grid>
                                )}
                                <Grid item xs={12} sm={isStaff ? 3 : 4}>
                                    <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Doctor</Typography>
                                    <Typography variant="subtitle2" fontWeight={800}>{selectedDoctor?.full_name}</Typography>
                                    <Typography variant="caption" color="primary.main" fontWeight={700}>{selectedDoctor?.specialization}</Typography>
                                </Grid>
                                <Grid item xs={6} sm={isStaff ? 3 : 4}>
                                    <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Date</Typography>
                                    <Typography variant="subtitle2" fontWeight={800}>{fmtDate(selectedDate)}</Typography>
                                </Grid>
                                <Grid item xs={6} sm={isStaff ? 3 : 4}>
                                    <Typography variant="caption" color="text.secondary" fontWeight={800} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Time</Typography>
                                    <Typography variant="subtitle2" fontWeight={800}>
                                        {formatTimeAmPm(selectedSlot?.start)} – {formatTimeAmPm(selectedSlot?.end)}
                                    </Typography>
                                    <Chip label={selectedSlot?.shift} size="small" variant="soft" color="info"
                                        sx={{ mt: 0.5, fontWeight: 700, height: 20, fontSize: '0.65rem' }} />
                                </Grid>
                            </Grid>
                        </Paper>

                        {/* Service type */}
                        <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 2 }}>Reason for Visit</Typography>
                        <Grid container spacing={1.5} sx={{ mb: 3 }}>
                            {SERVICE_OPTIONS.map(opt => (
                                <Grid item xs={6} sm={4} md={3} key={opt.value}>
                                    <Paper variant="outlined" onClick={() => setServiceName(opt.value)} sx={{
                                        p: 1.5, borderRadius: 2, cursor: 'pointer', textAlign: 'center',
                                        borderColor: serviceName === opt.value ? 'primary.main' : 'divider',
                                        borderWidth: serviceName === opt.value ? 2 : 1,
                                        bgcolor: serviceName === opt.value ? 'primary.50' : 'background.paper',
                                        transition: 'all 0.15s',
                                        '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                                    }}>
                                        <Typography variant="caption" fontWeight={800}
                                            color={serviceName === opt.value ? 'primary.main' : 'text.primary'}
                                            sx={{ display: 'block', lineHeight: 1.3 }}>
                                            {opt.label}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.62rem', display: 'block', mt: 0.3 }}>
                                            {opt.desc}
                                        </Typography>
                                    </Paper>
                                </Grid>
                            ))}
                        </Grid>

                        <TextField
                            select
                            fullWidth
                            label="Booking type"
                            value={bookingUrgency}
                            onChange={e => setBookingUrgency(e.target.value)}
                            helperText="Casual for routine visits; urgent signals the clinic to prioritise this booking."
                            sx={{ mb: 2 }}
                        >
                            <MenuItem value="casual">Casual (routine)</MenuItem>
                            <MenuItem value="urgent">Urgent</MenuItem>
                        </TextField>

                        {/* Notes */}
                        <TextField
                            label="Additional Notes / Symptoms (Optional)"
                            multiline rows={3} fullWidth
                            value={notes} onChange={e => setNotes(e.target.value)}
                            placeholder="Describe symptoms, concerns, or anything the doctor should know…"
                            sx={{ mb: 4 }}
                        />

                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Button onClick={goBack} startIcon={<ArrowBackIcon />}>Back</Button>
                            <Button variant="contained" color="success"
                                onClick={handleBook} disabled={booking}
                                startIcon={booking ? <CircularProgress size={18} color="inherit" /> : <CheckCircleIcon />}
                                sx={{ borderRadius: 2, px: 5, fontWeight: 800, boxShadow: 'none', '&:hover': { boxShadow: 'none' } }}>
                                {booking ? 'Booking…' : 'Confirm Appointment'}
                            </Button>
                        </Box>
                    </Box>
                )}
            </Box>
        </Box>
    );
};

export default BookAppointment;
