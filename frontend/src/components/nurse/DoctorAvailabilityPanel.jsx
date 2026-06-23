import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import Avatar from '@mui/material/Avatar';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import RefreshIcon from '@mui/icons-material/Refresh';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import ViewModeToggle from '../ui/ViewModeToggle';
import PageHeader from '../ui/PageHeader';
import DentalDateField from '../ui/DentalDateField';
import { API_BASE, getAuthHeaders } from '../../utils/api';

function todayISO() {
    return new Date().toISOString().slice(0, 10);
}

function DoctorAvatar({ name }) {
    const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    return (
        <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40, fontSize: '0.875rem', fontWeight: 700 }}>
            {initials}
        </Avatar>
    );
}

function availabilityChip(d) {
    const avail = d.available_on_date !== false && (d.slots_available > 0 || d.is_available);
    if (d.slots_available > 0) {
        return <Chip label={`${d.slots_available} slots`} size="small" color="success" variant="outlined" />;
    }
    if (avail || d.is_available) {
        return <Chip label="Available" size="small" color="success" />;
    }
    return <Chip label="Full / Off" size="small" color="default" variant="outlined" />;
}

export default function DoctorAvailabilityPanel({ showNotify }) {
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [viewMode, setViewMode] = useState('table');
    const [filterDate, setFilterDate] = useState(todayISO());
    const [department, setDepartment] = useState('');

    const loadDoctors = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ date: filterDate });
            if (department) params.set('department', department);
            const res = await fetch(`${API_BASE}/nurse/doctors?${params}`, { headers: getAuthHeaders() });
            const data = await res.json();
            if (data.success) setDoctors(data.doctors || []);
            else showNotify?.(data.error || 'Failed to load doctors', 'error');
        } catch {
            showNotify?.('Could not load doctor availability', 'error');
        } finally {
            setLoading(false);
        }
    }, [filterDate, department, showNotify]);

    useEffect(() => {
        loadDoctors();
    }, [loadDoctors]);

    const departments = [...new Set(doctors.map((d) => d.department).filter(Boolean))].sort();

    const filtered = department
        ? doctors.filter((d) => d.department === department)
        : doctors;

    const name = (d) => d.full_name || d.name || 'Doctor';
    const spec = (d) => d.specialization || 'General';

    return (
        <Stack spacing={3}>
            <PageHeader
                title="Doctor Availability"
                subtitle="See who is on duty and how many OPD slots remain"
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} flexWrap="wrap">
                <DentalDateField
                    label="Date"
                    value={filterDate}
                    onChange={(iso) => setFilterDate(iso)}
                    sx={{ minWidth: 160 }}
                />
                <TextField
                    select
                    size="small"
                    label="Department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    sx={{ minWidth: 180 }}
                >
                    <MenuItem value="">All departments</MenuItem>
                    {departments.map((dep) => (
                        <MenuItem key={dep} value={dep}>{dep}</MenuItem>
                    ))}
                </TextField>
                <Box sx={{ flex: 1 }} />
                <ViewModeToggle value={viewMode} onChange={setViewMode} modes={['table', 'grid', 'list']} />
                <Button size="small" startIcon={<RefreshIcon />} onClick={loadDoctors} disabled={loading}>
                    Refresh
                </Button>
            </Stack>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                    <CircularProgress />
                </Box>
            ) : filtered.length === 0 ? (
                <Typography color="text.secondary" align="center" sx={{ py: 6 }}>
                    No doctors found for this date.
                </Typography>
            ) : viewMode === 'table' ? (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                {['Doctor', 'Specialization', 'Department', 'Schedule', 'Slots today', 'Status'].map((h) => (
                                    <TableCell key={h}>{h}</TableCell>
                                ))}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered.map((d) => (
                                <TableRow key={d.user_id || d.id} hover>
                                    <TableCell>
                                        <Stack direction="row" spacing={1.5} alignItems="center">
                                            <DoctorAvatar name={name(d)} />
                                            <Typography variant="body2" fontWeight={600}>{name(d)}</Typography>
                                        </Stack>
                                    </TableCell>
                                    <TableCell>{spec(d)}</TableCell>
                                    <TableCell>{d.department || '—'}</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={d.has_schedule ? 'Configured' : 'No schedule'}
                                            size="small"
                                            variant="outlined"
                                            color={d.has_schedule ? 'primary' : 'default'}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>{d.slots_available ?? '—'}</TableCell>
                                    <TableCell>{availabilityChip(d)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            ) : viewMode === 'grid' ? (
                <Grid container spacing={2.5}>
                    {filtered.map((d) => (
                        <Grid key={d.user_id || d.id} size={{ xs: 12, sm: 6, md: 4 }}>
                            <Card
                                sx={{
                                    height: '100%',
                                    borderColor: (d.slots_available > 0 || d.is_available) ? 'success.light' : 'divider',
                                }}
                            >
                                <CardContent>
                                    <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ mb: 2 }}>
                                        <DoctorAvatar name={name(d)} />
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography variant="subtitle1" fontWeight={700} noWrap>
                                                {name(d)}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                {spec(d)}
                                            </Typography>
                                        </Box>
                                        {availabilityChip(d)}
                                    </Stack>
                                    <Stack spacing={0.75}>
                                        <Typography variant="caption" color="text.secondary">
                                            Department: <strong>{d.department || 'General'}</strong>
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            Slots on {filterDate}: <strong>{d.slots_available ?? 0}</strong>
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            License: {d.license_number || '—'}
                                        </Typography>
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            ) : (
                <Paper variant="outlined">
                    <List disablePadding>
                        {filtered.map((d, i) => (
                            <Box key={d.user_id || d.id}>
                                {i > 0 && <Divider />}
                                <ListItem sx={{ py: 2, px: 2.5 }}>
                                    <ListItemAvatar>
                                        <DoctorAvatar name={name(d)} />
                                    </ListItemAvatar>
                                    <ListItemText
                                        primary={
                                            <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
                                                <Typography fontWeight={700}>{name(d)}</Typography>
                                                {availabilityChip(d)}
                                            </Stack>
                                        }
                                        secondary={
                                            <Stack component="span" spacing={0.25} sx={{ mt: 0.5 }}>
                                                <Typography component="span" variant="body2" color="text.secondary">
                                                    {spec(d)} · {d.department || 'General'}
                                                </Typography>
                                                <Typography component="span" variant="caption" color="text.secondary">
                                                    {d.slots_available ?? 0} slots · {d.has_schedule ? 'Schedule on file' : 'No schedule'}
                                                </Typography>
                                            </Stack>
                                        }
                                    />
                                    <MedicalServicesOutlinedIcon color="action" sx={{ ml: 1, opacity: 0.4 }} />
                                </ListItem>
                            </Box>
                        ))}
                    </List>
                </Paper>
            )}
        </Stack>
    );
}
