import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE, getAuthHeaders, getRoleAuth, connectSocket, logout as authLogout } from '../utils/api';
import DashboardLayout from '../layout/DashboardLayout';
import AppNotification from '../components/ui/AppNotification';
import StatCard from '../components/ui/StatCard';
import PageHeader from '../components/ui/PageHeader';
import DentalDateField from '../components/ui/DentalDateField';
import RoleChatPanel from '../components/RoleChatPanel';

import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TodayOutlinedIcon from '@mui/icons-material/TodayOutlined';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Divider from '@mui/material/Divider';

const STATUS_COLORS = {
    pending:          'warning',
    sample_collected: 'info',
    in_progress:      'primary',
    completed:        'success',
    cancelled:        'error',
};

const URGENCY_COLORS = { normal: 'default', urgent: 'warning', stat: 'error' };

const STATUS_OPTIONS = ['pending', 'sample_collected', 'in_progress', 'completed', 'cancelled'];

const today = () => new Date().toISOString().split('T')[0];

const LabDashboard = () => {
    const [user, setUser] = useState(null);
    const [view, setView] = useState('reports');
    const [reports, setReports] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, in_progress: 0, completed: 0, urgent: 0 });
    const [notification, setNotification] = useState(null);
    const [loading, setLoading] = useState(false);

    // Filters
    const [filterDate, setFilterDate] = useState(today());
    const [filterStatus, setFilterStatus] = useState('');
    const [filterTestName, setFilterTestName] = useState('');

    // Create report dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({ patient_id: '', test_name: '', test_category: '', urgency: 'normal', sample_type: '', notes: '', report_date: today() });
    const [patientSearch, setPatientSearch] = useState('');
    const [patientResults, setPatientResults] = useState([]);

    // Update results dialog
    const [updateOpen, setUpdateOpen] = useState(false);
    const [updateReport, setUpdateReport] = useState(null);
    const [updateForm, setUpdateForm] = useState({ status: '', result_text: '', interpretation: '', notes: '' });

    const showNotify = useCallback((msg, type = 'info') => {
        setNotification({ message: msg, type });
        setTimeout(() => setNotification(null), 4000);
    }, []);

    const labRole = () => {
        const incharge = getRoleAuth('lab_incharge');
        if (incharge.token) return 'lab_incharge';
        return 'lab_technician';
    };

    const authHeaders = () => getAuthHeaders(labRole());

    useEffect(() => {
        const { user: u } = getRoleAuth('lab_incharge') || getRoleAuth('lab_technician') || {};
        if (u) setUser(u);
        connectSocket(labRole());
        loadReports();
        loadStats();
    }, []);

    const loadReports = async (date = filterDate, status = filterStatus, testName = filterTestName) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ date });
            if (status)   params.set('status', status);
            if (testName) params.set('test_name', testName);
            const res = await fetch(`${API_BASE}/lab/reports?${params}`, { headers: authHeaders() });
            const d = await res.json();
            if (d.success) setReports(d.reports || []);
        } catch { showNotify('Failed to load lab reports', 'error'); }
        setLoading(false);
    };

    const loadStats = async () => {
        try {
            const res = await fetch(`${API_BASE}/lab/stats?date=${today()}`, { headers: authHeaders() });
            const d = await res.json();
            if (d.success) setStats(d.stats || {});
        } catch { /* silent */ }
    };

    const searchPatients = async (q) => {
        if (q.length < 2) { setPatientResults([]); return; }
        try {
            const res = await fetch(`${API_BASE}/lab/patients/search?q=${encodeURIComponent(q)}`, { headers: authHeaders() });
            const d = await res.json();
            if (d.success) setPatientResults(d.patients || []);
        } catch { /* silent */ }
    };

    const handleCreateReport = async () => {
        if (!createForm.patient_id || !createForm.test_name) {
            showNotify('Patient and test name are required', 'error');
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/lab/reports`, {
                method: 'POST',
                headers: { ...authHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify(createForm),
            });
            const d = await res.json();
            if (d.success) {
                showNotify('Lab report created');
                setCreateOpen(false);
                setCreateForm({ patient_id: '', test_name: '', test_category: '', urgency: 'normal', sample_type: '', notes: '', report_date: today() });
                setPatientSearch('');
                setPatientResults([]);
                loadReports();
                loadStats();
            } else {
                showNotify(d.error || 'Failed to create report', 'error');
            }
        } catch { showNotify('Error creating report', 'error'); }
    };

    const openUpdateDialog = (report) => {
        setUpdateReport(report);
        setUpdateForm({ status: report.status, result_text: report.result_text || '', interpretation: report.interpretation || '', notes: report.notes || '' });
        setUpdateOpen(true);
    };

    const handleUpdateReport = async () => {
        if (!updateReport) return;
        try {
            const res = await fetch(`${API_BASE}/lab/reports/${updateReport.id}`, {
                method: 'PUT',
                headers: { ...authHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify(updateForm),
            });
            const d = await res.json();
            if (d.success) {
                showNotify('Report updated');
                setUpdateOpen(false);
                loadReports();
                loadStats();
            } else {
                showNotify(d.error || 'Failed to update', 'error');
            }
        } catch { showNotify('Error', 'error'); }
    };

    const handleFilterChange = (key, val) => {
        const next = { date: filterDate, status: filterStatus, testName: filterTestName, [key]: val };
        if (key === 'date')     setFilterDate(val);
        if (key === 'status')   setFilterStatus(val);
        if (key === 'testName') setFilterTestName(val);
        loadReports(next.date, next.status, next.testName);
    };

    const handleLogout = () => { authLogout('lab_technician'); };

    const sidebarGroups = [
        {
            label: 'Lab Module',
            items: [
                { id: 'reports', icon: <ScienceOutlinedIcon fontSize="small" />,    label: 'Lab Reports' },
                { id: 'stats',   icon: <DashboardOutlinedIcon fontSize="small" />,  label: 'Statistics' },
                { id: 'ai',      icon: <SmartToyOutlinedIcon fontSize="small" />,   label: 'AI Assistant' },
            ],
        },
    ];

    return (
        <DashboardLayout
            title="Lab Dashboard"
            sidebarGroups={sidebarGroups}
            activeView={view}
            onViewChange={setView}
            user={{ ...user, role: 'lab_technician' }}
            onLogout={handleLogout}
        >
            {/* ── Stats overview ── */}
            {view === 'stats' && (
                <Stack spacing={3}>
                    <PageHeader title="Lab Statistics" subtitle={`Today — ${today()}`} />
                    <Grid container spacing={2.5}>
                        <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
                            <StatCard title="Total Today" value={stats.total || 0} icon={<AssignmentOutlinedIcon sx={{ fontSize: 32 }} />} color="#0C61B6" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
                            <StatCard title="Pending" value={stats.pending || 0} icon={<TodayOutlinedIcon sx={{ fontSize: 32 }} />} color="#f59e0b" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
                            <StatCard title="In Progress" value={stats.in_progress || 0} icon={<ScienceOutlinedIcon sx={{ fontSize: 32 }} />} color="#0ea5e9" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
                            <StatCard title="Completed" value={stats.completed || 0} icon={<AssignmentOutlinedIcon sx={{ fontSize: 32 }} />} color="#10b981" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
                            <StatCard title="Urgent / STAT" value={stats.urgent || 0} icon={<AssignmentOutlinedIcon sx={{ fontSize: 32 }} />} color="#ef4444" />
                        </Grid>
                    </Grid>
                </Stack>
            )}

            {/* ── Lab Reports (date-wise) ── */}
            {view === 'reports' && (
                <Stack spacing={3}>
                    <PageHeader
                        title="Lab Reports"
                        subtitle="Date-wise view — filter by date, status, or test name"
                        action={
                            <Button variant="contained" startIcon={<AddCircleOutlineIcon />}
                                onClick={() => setCreateOpen(true)} disableElevation
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                                New Report
                            </Button>
                        }
                    />

                    {/* Filter row */}
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                        <DentalDateField
                            size="small"
                            label="Date"
                            value={filterDate}
                            onChange={(iso) => handleFilterChange('date', iso)}
                            sx={{ minWidth: 180 }}
                        />
                        <FormControl size="small" sx={{ minWidth: 160 }}>
                            <InputLabel>Status</InputLabel>
                            <Select value={filterStatus} label="Status"
                                onChange={e => handleFilterChange('status', e.target.value)}>
                                <MenuItem value="">All</MenuItem>
                                {STATUS_OPTIONS.map(s => <MenuItem key={s} value={s}>{s.replace('_', ' ')}</MenuItem>)}
                            </Select>
                        </FormControl>
                        <TextField
                            size="small" placeholder="Search test name…" value={filterTestName}
                            onChange={e => handleFilterChange('testName', e.target.value)}
                            sx={{ minWidth: 200 }}
                        />
                        <Button variant="outlined" size="small" startIcon={<TodayOutlinedIcon />}
                            onClick={() => { setFilterDate(today()); handleFilterChange('date', today()); }}
                            sx={{ borderRadius: '8px', textTransform: 'none' }}>
                            Today
                        </Button>
                    </Box>

                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead sx={{ bgcolor: '#f8fafc' }}>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700 }}>Patient</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Test Name</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Category</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Urgency</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Ordered By</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {reports.map((r) => (
                                    <TableRow key={r.id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>{r.patient_name || r.patient_id}</TableCell>
                                        <TableCell>{r.test_name}</TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>{r.test_category || '-'}</TableCell>
                                        <TableCell>
                                            <Chip label={r.urgency} size="small"
                                                color={URGENCY_COLORS[r.urgency] || 'default'}
                                                variant={r.urgency === 'stat' ? 'filled' : 'outlined'} />
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={r.status?.replace('_', ' ')} size="small"
                                                color={STATUS_COLORS[r.status] || 'default'} />
                                        </TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem' }}>{r.doctor_name || '-'}</TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>{r.report_date}</TableCell>
                                        <TableCell>
                                            <IconButton size="small" color="primary" title="Update results"
                                                onClick={() => openUpdateDialog(r)}>
                                                <EditOutlinedIcon fontSize="small" />
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {reports.length === 0 && !loading && (
                                    <TableRow>
                                        <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                                            <Typography color="text.secondary">
                                                No lab reports for {filterDate}.
                                            </Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                                {loading && (
                                    <TableRow>
                                        <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                                            <Typography color="text.secondary">Loading…</Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            {/* ── AI Assistant ── */}
            {view === 'ai' && (
                <RoleChatPanel
                    endpoint="/lab/chatbot"
                    placeholder="Ask about test protocols, reference ranges, sample handling…"
                    greeting="Lab AI Assistant"
                    subtitle="Ask about test procedures, normal ranges, reagent requirements, or report interpretation."
                    getHeaders={() => authHeaders()}
                    user={user}
                />
            )}

            {/* ── Create Report Dialog ── */}
            <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>New Lab Report</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        {/* Patient search */}
                        <Box>
                            <TextField
                                fullWidth label="Search Patient (name or email)" value={patientSearch}
                                onChange={e => { setPatientSearch(e.target.value); searchPatients(e.target.value); }}
                            />
                            {patientResults.length > 0 && (
                                <Paper variant="outlined" sx={{ mt: 0.5, maxHeight: 180, overflow: 'auto' }}>
                                    {patientResults.map(p => (
                                        <Box key={p.user_id}
                                            sx={{ px: 2, py: 1, cursor: 'pointer', '&:hover': { bgcolor: '#f0f4ff' } }}
                                            onClick={() => {
                                                setCreateForm(f => ({ ...f, patient_id: p.user_id }));
                                                setPatientSearch(`${p.full_name} (${p.patient_id || p.email})`);
                                                setPatientResults([]);
                                            }}>
                                            <Typography fontWeight={600} fontSize="0.9rem">{p.full_name}</Typography>
                                            <Typography variant="caption" color="text.secondary">{p.patient_id} · {p.email}</Typography>
                                        </Box>
                                    ))}
                                </Paper>
                            )}
                            {createForm.patient_id && (
                                <Typography variant="caption" color="success.main" sx={{ mt: 0.5, display: 'block' }}>
                                    Patient selected ✓
                                </Typography>
                            )}
                        </Box>

                        <TextField fullWidth required label="Test Name" value={createForm.test_name}
                            onChange={e => setCreateForm(f => ({ ...f, test_name: e.target.value }))} />

                        <TextField fullWidth label="Test Category (e.g. Dental Imaging, Prosthetic Lab)" value={createForm.test_category}
                            onChange={e => setCreateForm(f => ({ ...f, test_category: e.target.value }))} />

                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <FormControl fullWidth>
                                <InputLabel>Urgency</InputLabel>
                                <Select value={createForm.urgency} label="Urgency"
                                    onChange={e => setCreateForm(f => ({ ...f, urgency: e.target.value }))}>
                                    <MenuItem value="normal">Normal</MenuItem>
                                    <MenuItem value="urgent">Urgent</MenuItem>
                                    <MenuItem value="stat">STAT</MenuItem>
                                </Select>
                            </FormControl>
                            <TextField fullWidth label="Sample Type (e.g. blood, urine)" value={createForm.sample_type}
                                onChange={e => setCreateForm(f => ({ ...f, sample_type: e.target.value }))} />
                        </Box>

                        <DentalDateField
                            fullWidth
                            label="Report Date"
                            value={createForm.report_date}
                            onChange={(iso) => setCreateForm((f) => ({ ...f, report_date: iso }))}
                        />

                        <TextField fullWidth label="Notes" multiline rows={2} value={createForm.notes}
                            onChange={e => setCreateForm(f => ({ ...f, notes: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1 }}>
                    <Button onClick={() => setCreateOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button variant="contained" onClick={handleCreateReport} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        Create Report
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Update Report Dialog ── */}
            <Dialog open={updateOpen} onClose={() => setUpdateOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Update Report — {updateReport?.test_name}
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.3 }}>
                        Patient: {updateReport?.patient_name || updateReport?.patient_id}
                    </Typography>
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <FormControl fullWidth>
                            <InputLabel>Status</InputLabel>
                            <Select value={updateForm.status} label="Status"
                                onChange={e => setUpdateForm(f => ({ ...f, status: e.target.value }))}>
                                {STATUS_OPTIONS.map(s => <MenuItem key={s} value={s}>{s.replace('_', ' ')}</MenuItem>)}
                            </Select>
                        </FormControl>

                        <TextField fullWidth label="Result / Findings" multiline rows={4}
                            placeholder="Enter test results, values, observations…"
                            value={updateForm.result_text}
                            onChange={e => setUpdateForm(f => ({ ...f, result_text: e.target.value }))} />

                        <FormControl fullWidth>
                            <InputLabel>Interpretation</InputLabel>
                            <Select value={updateForm.interpretation} label="Interpretation"
                                onChange={e => setUpdateForm(f => ({ ...f, interpretation: e.target.value }))}>
                                <MenuItem value="">— Not set —</MenuItem>
                                <MenuItem value="normal">Normal</MenuItem>
                                <MenuItem value="abnormal">Abnormal</MenuItem>
                                <MenuItem value="critical">Critical</MenuItem>
                                <MenuItem value="inconclusive">Inconclusive</MenuItem>
                            </Select>
                        </FormControl>

                        <TextField fullWidth label="Additional Notes" multiline rows={2}
                            value={updateForm.notes}
                            onChange={e => setUpdateForm(f => ({ ...f, notes: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1 }}>
                    <Button onClick={() => setUpdateOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button variant="contained" onClick={handleUpdateReport} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        Save Changes
                    </Button>
                </DialogActions>
            </Dialog>

            <AppNotification open={!!notification} message={notification?.message || ''} type={notification?.type} onClose={() => setNotification(null)} />
        </DashboardLayout>
    );
};

export default LabDashboard;
