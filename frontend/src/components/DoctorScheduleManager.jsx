import React, { useState, useEffect } from 'react';
import { API_BASE, getDoctorApiHeaders } from '../utils/api';

import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import DentalTimeField from './ui/DentalTimeField';
import FormControl from '@mui/material/FormControl';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import InputLabel from '@mui/material/InputLabel';
import Divider from '@mui/material/Divider';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Tooltip from '@mui/material/Tooltip';

import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Each day has: { active: bool, slots: [{start_time, end_time}] }
const emptyDay = () => ({ active: false, slots: [{ start_time: '09:00', end_time: '17:00' }] });

const DoctorScheduleManager = ({ onClose, onSuccess }) => {
    const [schedule, setSchedule] = useState(() =>
        Object.fromEntries(DAYS_OF_WEEK.map(d => [d, emptyDay()]))
    );
    const [slotDuration, setSlotDuration] = useState(30);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => { loadSchedule(); }, []);

    const apiHeaders = () => getDoctorApiHeaders();

    const loadSchedule = async (opts = {}) => {
        const silent = !!opts.silent;
        if (!silent) setLoading(true);
        if (!silent) setError('');
        try {
            const res = await fetch(`${API_BASE}/doctor/schedule`, { headers: apiHeaders(), cache: 'no-store' });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                setError(data?.error || `Could not load schedule (${res.status})`);
                if (!silent) setLoading(false);
                return;
            }
            const rows = Array.isArray(data.schedules) ? data.schedules : [];
            if (rows.length > 0) {
                const map = Object.fromEntries(DAYS_OF_WEEK.map(d => [d, emptyDay()]));
                // Group by day
                const byDay = {};
                rows.forEach(s => {
                    if (!byDay[s.day_of_week]) byDay[s.day_of_week] = [];
                    byDay[s.day_of_week].push(s);
                });
                DAYS_OF_WEEK.forEach(day => {
                    const entries = byDay[day] || [];
                    const activeEntries = entries.filter(e => e.is_available && e.start_time !== e.end_time);
                    if (activeEntries.length > 0) {
                        map[day] = {
                            active: true,
                            slots: activeEntries.map(e => ({
                                start_time: e.start_time || '09:00',
                                end_time:   e.end_time   || '17:00',
                            })),
                        };
                    }
                });
                setSchedule(map);
                if (rows[0]?.slot_duration) setSlotDuration(rows[0].slot_duration);
            }
        } catch {
            setError('Failed to load schedule');
        }
        if (!silent) setLoading(false);
    };

    const toggleDay = (day) => {
        setSchedule(prev => ({
            ...prev,
            [day]: { ...prev[day], active: !prev[day].active }
        }));
    };

    const addSlot = (day) => {
        setSchedule(prev => ({
            ...prev,
            [day]: {
                ...prev[day],
                slots: [...prev[day].slots, { start_time: '09:00', end_time: '17:00' }]
            }
        }));
    };

    const removeSlot = (day, idx) => {
        setSchedule(prev => {
            const slots = prev[day].slots.filter((_, i) => i !== idx);
            return { ...prev, [day]: { ...prev[day], slots: slots.length ? slots : [{ start_time: '09:00', end_time: '17:00' }] } };
        });
    };

    const updateSlot = (day, idx, field, value) => {
        setSchedule(prev => {
            const slots = prev[day].slots.map((s, i) => i === idx ? { ...s, [field]: value } : s);
            return { ...prev, [day]: { ...prev[day], slots } };
        });
    };

    const applyMondayToAll = () => {
        const mondayData = schedule['Monday'];
        const updated = Object.fromEntries(
            DAYS_OF_WEEK.map(d => [d, d === 'Monday' ? mondayData : {
                active: mondayData.active,
                slots: mondayData.slots.map(s => ({ ...s })),
            }])
        );
        setSchedule(updated);
        setSuccess('Monday schedule applied to all days!');
        setTimeout(() => setSuccess(''), 2500);
    };

    const handleSave = async () => {
        setSaving(true);
        setError('');
        setSuccess('');
        try {
            const flatSchedules = [];
            DAYS_OF_WEEK.forEach(day => {
                const dayData = schedule[day];
                if (dayData.active && dayData.slots.length > 0) {
                    let pushed = false;
                    dayData.slots.forEach(slot => {
                        if (slot.start_time && slot.end_time && slot.start_time !== slot.end_time) {
                            flatSchedules.push({
                                day_of_week: day,
                                start_time:  slot.start_time,
                                end_time:    slot.end_time,
                                is_available: true,
                            });
                            pushed = true;
                        }
                    });
                    if (!pushed) {
                        flatSchedules.push({
                            day_of_week: day,
                            start_time:  '00:00',
                            end_time:    '00:00',
                            is_available: false,
                        });
                    }
                } else {
                    // Mark day as unavailable
                    flatSchedules.push({
                        day_of_week: day,
                        start_time:  '00:00',
                        end_time:    '00:00',
                        is_available: false,
                    });
                }
            });

            const res = await fetch(`${API_BASE}/doctor/schedule`, {
                method: 'POST',
                headers: apiHeaders(),
                body: JSON.stringify({ schedules: flatSchedules, slot_duration: Number(slotDuration) || 30 }),
            });
            const data = await res.json().catch(() => ({}));
            const savedOk = res.ok && data.success !== false;
            if (!savedOk) {
                setError(
                    (typeof data?.error === 'string' && data.error.trim())
                        ? data.error
                        : `Failed to save schedule (${res.status})`,
                );
            } else {
                onSuccess?.();
                onClose?.();
            }
        } catch {
            setError('Failed to save schedule');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Paper elevation={0} sx={{ maxWidth: 860, width: '100%', maxHeight: '90vh', bgcolor: 'background.paper', borderRadius: 3, overflowY: 'auto', border: 1, borderColor: 'divider' }}>
            {/* Header */}
            <Box sx={{ background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)', p: 3, color: 'white', position: 'relative' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Box>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                            <CalendarMonthIcon />
                            <Typography variant="h5" fontWeight={800}>Manage Availability</Typography>
                        </Stack>
                        <Typography variant="body2" sx={{ opacity: 0.8, mt: 0.5 }}>
                            Set exact start and end times for each working day. Supports minutes (e.g. 9:30–13:00).
                        </Typography>
                    </Box>
                    {onClose && <IconButton onClick={onClose} sx={{ color: 'white' }}><CloseIcon /></IconButton>}
                </Stack>
            </Box>

            <Box sx={{ p: { xs: 2, sm: 3 } }}>
                {error   && <Alert severity="error"   sx={{ mb: 2 }}>{error}</Alert>}
                {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

                {/* Settings row */}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                        <InputLabel>Appointment Slot Duration</InputLabel>
                        <Select value={slotDuration} label="Appointment Slot Duration"
                            onChange={e => setSlotDuration(e.target.value)}>
                            {[15, 20, 30, 45, 60].map(m => (
                                <MenuItem key={m} value={m}>{m} minutes</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <Button startIcon={<ContentPasteIcon />} onClick={applyMondayToAll} variant="outlined"
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        Apply Monday to All Days
                    </Button>
                </Stack>

                {/* Day rows */}
                <Stack spacing={2}>
                    {DAYS_OF_WEEK.map(day => {
                        const dayData = schedule[day];
                        return (
                            <Paper key={day} variant="outlined" sx={{ borderRadius: 2, borderColor: dayData.active ? 'primary.main' : 'divider', overflow: 'hidden' }}>
                                {/* Day toggle header */}
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, bgcolor: dayData.active ? 'primary.50' : 'transparent' }}>
                                    <Stack direction="row" spacing={2} alignItems="center">
                                        <Typography fontWeight={700} sx={{ width: 100, color: dayData.active ? 'primary.main' : 'text.secondary' }}>
                                            {day}
                                        </Typography>
                                        {!dayData.active && (
                                            <Typography variant="body2" color="text.disabled">Not available</Typography>
                                        )}
                                        {dayData.active && (
                                            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                                                {dayData.slots.length} slot{dayData.slots.length !== 1 ? 's' : ''}
                                            </Typography>
                                        )}
                                    </Stack>
                                    <FormControlLabel
                                        control={<Switch checked={dayData.active} onChange={() => toggleDay(day)} color="primary" size="small" />}
                                        label={dayData.active ? 'Available' : 'Off'}
                                        labelPlacement="start"
                                        sx={{ m: 0, '& .MuiTypography-root': { fontSize: '0.8rem', color: dayData.active ? 'primary.main' : 'text.disabled' } }}
                                    />
                                </Box>

                                {dayData.active && (
                                    <Box sx={{ px: 2, pb: 2 }}>
                                        <Divider sx={{ mb: 1.5 }} />
                                        <Stack spacing={1.5}>
                                            {dayData.slots.map((slot, idx) => (
                                                <Stack key={idx} direction="row" spacing={1.5} alignItems="center">
                                                    <Typography variant="caption" color="text.secondary" sx={{ width: 20, textAlign: 'right', flexShrink: 0 }}>
                                                        {idx + 1}.
                                                    </Typography>
                                                    <DentalTimeField
                                                        fullWidth={false}
                                                        size="small"
                                                        label="Start"
                                                        value={slot.start_time}
                                                        onChange={(val) => updateSlot(day, idx, 'start_time', val)}
                                                        sx={{ width: 140 }}
                                                    />
                                                    <Typography variant="body2" color="text.secondary">to</Typography>
                                                    <DentalTimeField
                                                        fullWidth={false}
                                                        size="small"
                                                        label="End"
                                                        value={slot.end_time}
                                                        onChange={(val) => updateSlot(day, idx, 'end_time', val)}
                                                        sx={{ width: 140 }}
                                                    />
                                                    {slot.start_time && slot.end_time && slot.start_time < slot.end_time && (
                                                        <Typography variant="caption" color="success.main" sx={{ flexShrink: 0 }}>
                                                            {slot.start_time} – {slot.end_time}
                                                        </Typography>
                                                    )}
                                                    {dayData.slots.length > 1 && (
                                                        <Tooltip title="Remove slot">
                                                            <IconButton size="small" color="error" onClick={() => removeSlot(day, idx)}>
                                                                <DeleteOutlineIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </Stack>
                                            ))}
                                            <Button size="small" startIcon={<AddCircleOutlineIcon />}
                                                onClick={() => addSlot(day)} variant="text"
                                                sx={{ alignSelf: 'flex-start', textTransform: 'none', fontSize: '0.8rem' }}>
                                                Add another time slot
                                            </Button>
                                        </Stack>
                                    </Box>
                                )}
                            </Paper>
                        );
                    })}
                </Stack>

                {/* Save button */}
                <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                    {onClose && (
                        <Button onClick={onClose} sx={{ textTransform: 'none' }}>Cancel</Button>
                    )}
                    <Button variant="contained" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        onClick={handleSave} disabled={saving} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px', px: 3 }}>
                        {saving ? 'Saving…' : 'Save Schedule'}
                    </Button>
                </Box>
            </Box>
        </Paper>
    );
};

export default DoctorScheduleManager;
