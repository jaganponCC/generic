import React, { useState, useEffect } from 'react';
import RecordingModal from './RecordingModal';

import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import InputLabel from '@mui/material/InputLabel';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';

import CloseIcon from '@mui/icons-material/Close';
import MicIcon from '@mui/icons-material/Mic';
import SaveIcon from '@mui/icons-material/Save';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import DeviceThermostatOutlinedIcon from '@mui/icons-material/DeviceThermostatOutlined';
import AirOutlinedIcon from '@mui/icons-material/AirOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';

import { FONT_SANS_STACK } from '../theme/fonts';

const SBAR_SECTIONS = [
    {
        key: 'S',
        label: 'Situation',
        color: '#f5222d',
        bg: 'rgba(245,34,45,0.06)',
        placeholder: 'State the current situation clearly.\nE.g. "Mr. Singh, 68M, post-op Day 2 after CABG. Complaining of increasing chest discomfort and dyspnoea since 14:00."',
        hint: 'What is happening RIGHT NOW that requires attention?',
    },
    {
        key: 'B',
        label: 'Background',
        color: '#1890ff',
        bg: 'rgba(24,144,255,0.06)',
        placeholder: 'Relevant medical history and context.\nE.g. "PMH: HTN, T2DM, CKD Stage 2. Admitted 26 Apr for elective CABG. On aspirin, metoprolol, insulin."',
        hint: 'What is the clinical context the incoming nurse needs?',
    },
    {
        key: 'A',
        label: 'Assessment',
        color: '#fa8c16',
        bg: 'rgba(250,140,22,0.06)',
        placeholder: 'Your clinical assessment of the situation.\nE.g. "Vitals deteriorating — HR 112, BP 88/60, SpO2 92%. Concerned re: early cardiogenic shock. NEWS score: 7."',
        hint: 'What do YOU think is going on clinically?',
    },
    {
        key: 'R',
        label: 'Recommendation',
        color: '#52c41a',
        bg: 'rgba(82,196,26,0.06)',
        placeholder: 'Specific actions the next nurse/team must take.\nE.g. "1. Notify Dr. Mehta immediately. 2. IV access — bolus NS 250ml. 3. 12-lead ECG STAT. 4. Recheck vitals q15min."',
        hint: 'What needs to happen? Be specific — no vague instructions.',
    },
];

const HandoffFormModal = ({ isOpen, onClose, onSubmit, patients = [], user, defaultPatientId = null }) => {
    const [formData, setFormData] = useState({
        patient_id: defaultPatientId || '',
        shift: '',
        sbar: { S: '', B: '', A: '', R: '' },
        vitals: { heart_rate: '', blood_pressure: '', temperature: '', oxygen_saturation: '', respiratory_rate: '' },
    });
    const [showRecorder, setShowRecorder] = useState(false);
    const [recordingTarget, setRecordingTarget] = useState(null); // 'S'|'B'|'A'|'R'
    const [error, setError] = useState('');
    const [step, setStep] = useState(0); // 0=patient, 1=sbar, 2=vitals

    useEffect(() => {
        if (isOpen) {
            setFormData({ patient_id: defaultPatientId || '', shift: '', sbar: { S: '', B: '', A: '', R: '' }, vitals: { heart_rate: '', blood_pressure: '', temperature: '', oxygen_saturation: '', respiratory_rate: '' } });
            setError('');
        }
    }, [isOpen, defaultPatientId]);

    const handleSBAR = (key, value) => setFormData(p => ({ ...p, sbar: { ...p.sbar, [key]: value } }));
    const handleVital = (key, value) => setFormData(p => ({ ...p, vitals: { ...p.vitals, [key]: value } }));

    const handleTranscript = (text) => {
        if (recordingTarget) {
            setFormData(p => ({ ...p, sbar: { ...p.sbar, [recordingTarget]: (p.sbar[recordingTarget] ? p.sbar[recordingTarget] + ' ' + text : text) } }));
        }
        setShowRecorder(false);
        setRecordingTarget(null);
    };

    const handleSubmit = () => {
        setError('');
        if (!formData.patient_id) { setError('Select a patient.'); return; }
        if (!formData.shift) { setError('Select the current shift.'); return; }
        if (!formData.sbar.S.trim()) { setError('Situation (S) is required — state what is happening now.'); return; }
        if (!formData.sbar.R.trim()) { setError('Recommendation (R) is required — the incoming nurse needs clear actions.'); return; }
        onSubmit({ ...formData, nurse_name: user?.full_name || '' });
    };

    const selectedPatient = patients.find(p => p.patient_id === formData.patient_id);

    return (
        <>
            <Dialog open={isOpen} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 2 }}>
                    <Box>
                        <Typography variant="h5" fontWeight={800}>SBAR Handoff Report</Typography>
                        <Typography variant="caption" color="text.secondary">Situation · Background · Assessment · Recommendation</Typography>
                    </Box>
                    <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
                </DialogTitle>

                <DialogContent sx={{ p: 3 }}>
                    <Stack spacing={3}>
                        {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}

                        {/* Patient + Shift row */}
                        <Grid container spacing={2}>
                            <Grid item xs={12} md={7}>
                                <FormControl fullWidth required>
                                    <InputLabel>Patient</InputLabel>
                                    <Select label="Patient" value={formData.patient_id}
                                        onChange={e => setFormData(p => ({ ...p, patient_id: e.target.value }))}
                                        disabled={!!defaultPatientId}>
                                        <MenuItem value=""><em>Select patient...</em></MenuItem>
                                        {patients.map(p => (
                                            <MenuItem key={p.patient_id} value={p.patient_id}>
                                                {p.patient_name || p.name} {p.room_number ? `· Rm ${p.room_number}` : ''}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} md={5}>
                                <FormControl fullWidth required>
                                    <InputLabel>Shift</InputLabel>
                                    <Select label="Shift" value={formData.shift} onChange={e => setFormData(p => ({ ...p, shift: e.target.value }))}>
                                        <MenuItem value=""><em>Select shift...</em></MenuItem>
                                        <MenuItem value="Day">☀️ Day (08:00–16:00)</MenuItem>
                                        <MenuItem value="Evening">🌆 Evening (16:00–00:00)</MenuItem>
                                        <MenuItem value="Night">🌙 Night (00:00–08:00)</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>

                        {/* SBAR Sections */}
                        {SBAR_SECTIONS.map(sec => (
                            <Box key={sec.key} sx={{ border: `1.5px solid ${sec.color}30`, borderRadius: 2, overflow: 'hidden' }}>
                                <Box sx={{ px: 2, py: 1, bgcolor: sec.bg, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Chip label={sec.key} size="small" sx={{ bgcolor: sec.color, color: '#fff', fontWeight: 800, width: 28, height: 28 }} />
                                        <Typography variant="subtitle2" fontWeight={700} sx={{ color: sec.color }}>{sec.label}</Typography>
                                        <Tooltip title={sec.hint} arrow>
                                            <InfoOutlinedIcon sx={{ fontSize: 14, color: 'text.disabled', cursor: 'help' }} />
                                        </Tooltip>
                                    </Box>
                                    <Button
                                        size="small" variant="outlined" startIcon={<MicIcon />}
                                        onClick={() => { setRecordingTarget(sec.key); setShowRecorder(true); }}
                                        sx={{ borderColor: sec.color, color: sec.color, borderRadius: 5, '&:hover': { bgcolor: sec.bg } }}
                                    >
                                        Dictate
                                    </Button>
                                </Box>
                                <TextField
                                    multiline rows={3} fullWidth
                                    placeholder={sec.placeholder}
                                    value={formData.sbar[sec.key]}
                                    onChange={e => handleSBAR(sec.key, e.target.value)}
                                    InputProps={{ sx: { fontFamily: FONT_SANS_STACK, fontSize: '0.875rem', borderRadius: 0 }, disableUnderline: true }}
                                    variant="filled"
                                    sx={{ '& .MuiFilledInput-root': { bgcolor: 'transparent', '&:before': { display: 'none' }, '&:after': { display: 'none' } } }}
                                />
                            </Box>
                        ))}

                        {/* Quick Vitals Snapshot */}
                        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
                            <Typography variant="subtitle2" fontWeight={700} gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <FavoriteBorderOutlinedIcon fontSize="small" color="error" /> Vitals Snapshot <Typography component="span" variant="caption" color="text.secondary">(optional — captured at time of handoff)</Typography>
                            </Typography>
                            <Grid container spacing={1.5}>
                                {[
                                    { key: 'heart_rate', label: 'HR (bpm)', icon: <FavoriteBorderOutlinedIcon fontSize="small" /> },
                                    { key: 'blood_pressure', label: 'BP (mmHg)', icon: <WaterDropOutlinedIcon fontSize="small" /> },
                                    { key: 'temperature', label: 'Temp (°C)', icon: <DeviceThermostatOutlinedIcon fontSize="small" /> },
                                    { key: 'oxygen_saturation', label: 'SpO2 (%)', icon: <AirOutlinedIcon fontSize="small" /> },
                                    { key: 'respiratory_rate', label: 'RR (/min)', icon: <AutoFixHighOutlinedIcon fontSize="small" /> },
                                ].map(v => (
                                    <Grid item xs={6} sm={4} md={2.4} key={v.key}>
                                        <TextField
                                            size="small" fullWidth label={v.label}
                                            value={formData.vitals[v.key]}
                                            onChange={e => handleVital(v.key, e.target.value)}
                                            InputProps={{ startAdornment: <Box sx={{ mr: 0.5, color: 'text.secondary', display: 'flex' }}>{v.icon}</Box> }}
                                        />
                                    </Grid>
                                ))}
                            </Grid>
                        </Box>

                        <Alert severity="info" variant="outlined" icon={<InfoOutlinedIcon />} sx={{ py: 0.5 }}>
                            <Typography variant="caption">
                                <strong>Evelyn's Rule:</strong> Every handoff must have a clear Situation and Recommendation. "Stable" is not an assessment. If in doubt, escalate.
                            </Typography>
                        </Alert>
                    </Stack>
                </DialogContent>

                <DialogActions sx={{ p: 2.5, borderTop: 1, borderColor: 'divider', gap: 1 }}>
                    <Button onClick={onClose} variant="text" color="inherit">Cancel</Button>
                    <Button onClick={handleSubmit} variant="contained" color="success" startIcon={<SaveIcon />} sx={{ px: 4, fontWeight: 700 }}>
                        Submit SBAR Handoff
                    </Button>
                </DialogActions>
            </Dialog>

            {showRecorder && (
                <RecordingModal onClose={() => { setShowRecorder(false); setRecordingTarget(null); }} onTranscript={handleTranscript} />
            )}
        </>
    );
};

export default HandoffFormModal;
