import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE, getAuthHeaders, getRoleAuth, connectSocket, logout as authLogout } from '../utils/api';
import DashboardLayout from '../layout/DashboardLayout';
import AppNotification from '../components/ui/AppNotification';
import StatCard from '../components/ui/StatCard';
import PageHeader from '../components/ui/PageHeader';
import StatusChip from '../components/ui/StatusChip';
import RoleChatPanel from '../components/RoleChatPanel';

import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';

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
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Divider from '@mui/material/Divider';

const ROLE_OPTIONS = [
    'doctor', 'head_nurse', 'nurse', 'lab_technician', 'lab_incharge',
    'pharmacist', 'front_desk', 'hospital_manager', 'vendor'
];

const ROLE_LABELS = {
    doctor: 'Doctor', head_nurse: 'Head Nurse', nurse: 'Nurse',
    lab_technician: 'Lab Technician', lab_incharge: 'Lab Incharge',
    pharmacist: 'Pharmacist', front_desk: 'Front Desk', hospital_manager: 'Manager', vendor: 'Vendor',
};

const ROLE_COLORS = {
    doctor: 'primary', head_nurse: 'error', nurse: 'secondary', lab_technician: 'info',
    lab_incharge: 'info', pharmacist: 'success', front_desk: 'warning',
    hospital_manager: 'error', vendor: 'default',
};

const ManagerDashboard = () => {
    const [user, setUser] = useState(null);
    const [view, setView] = useState('dashboard');
    const [stats, setStats] = useState({});
    const [staff, setStaff] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [specializations, setSpecializations] = useState([]);
    const [kyc, setKyc] = useState([]);
    const [notification, setNotification] = useState(null);

    // Staff filters
    const [staffRoleFilter, setStaffRoleFilter] = useState('');
    const [staffSearch, setStaffSearch] = useState('');

    // Add Staff dialog
    const [addStaffOpen, setAddStaffOpen] = useState(false);
    const [addStaffForm, setAddStaffForm] = useState({ full_name: '', email: '', password: '', role: 'doctor', department: '', specialization: '', shift: 'Day', phone: '' });
    const [addStaffLoading, setAddStaffLoading] = useState(false);

    // Add Dept dialog
    const [addDeptOpen, setAddDeptOpen] = useState(false);
    const [addDeptForm, setAddDeptForm] = useState({ name: '', code: '', description: '' });

    // Add Spec dialog
    const [addSpecOpen, setAddSpecOpen] = useState(false);
    const [addSpecForm, setAddSpecForm] = useState({ name: '', department_id: '' });

    // KYC tab: pending | verified | rejected
    const [kycTab, setKycTab] = useState('pending');

    const showNotify = useCallback((msg, type = 'info') => {
        setNotification({ message: msg, type });
        setTimeout(() => setNotification(null), 4000);
    }, []);

    const hmHeaders = () => getAuthHeaders('hospital_manager');

    useEffect(() => {
        const { user: u } = getRoleAuth('hospital_manager');
        if (u) setUser(u);
        connectSocket('hospital_manager');
        loadDashboard();
        loadStaff();
        loadDepartments();
        loadKyc();
    }, []);

    const loadDashboard = async () => {
        try {
            const res = await fetch(`${API_BASE}/hm/dashboard`, { headers: hmHeaders() });
            const d = await res.json();
            if (d.success) setStats(d.stats || {});
        } catch { /* silent */ }
    };

    const loadStaff = async (role = '', q = '') => {
        try {
            const params = new URLSearchParams();
            if (role) params.set('role', role);
            if (q)    params.set('q', q);
            const res = await fetch(`${API_BASE}/hm/staff?${params}`, { headers: hmHeaders() });
            const d = await res.json();
            if (d.success) setStaff(d.staff || []);
        } catch { /* silent */ }
    };

    const loadDepartments = async () => {
        try {
            const res = await fetch(`${API_BASE}/hm/departments`, { headers: hmHeaders() });
            const d = await res.json();
            if (d.success) setDepartments(d.departments || []);
        } catch { /* silent */ }
    };

    const loadSpecializations = async () => {
        try {
            const res = await fetch(`${API_BASE}/hm/specializations`, { headers: hmHeaders() });
            const d = await res.json();
            if (d.success) setSpecializations(d.specializations || []);
        } catch { /* silent */ }
    };

    const loadKyc = async (status = 'pending') => {
        try {
            const res = await fetch(`${API_BASE}/hm/kyc?status=${status}`, { headers: hmHeaders() });
            const d = await res.json();
            if (d.success) setKyc(d.kyc || []);
        } catch { /* silent */ }
    };

    const handleLogout = () => { authLogout('hospital_manager'); };

    const handleDeactivate = async (userId) => {
        if (!window.confirm('Deactivate this staff member?')) return;
        try {
            const res = await fetch(`${API_BASE}/hm/staff/${userId}/deactivate`, { method: 'PUT', headers: hmHeaders() });
            const d = await res.json();
            if (d.success) { showNotify('Staff deactivated'); loadStaff(staffRoleFilter, staffSearch); loadDashboard(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const handleActivate = async (userId) => {
        try {
            const res = await fetch(`${API_BASE}/hm/staff/${userId}/activate`, { method: 'PUT', headers: hmHeaders() });
            const d = await res.json();
            if (d.success) { showNotify('Staff reactivated'); loadStaff(staffRoleFilter, staffSearch); loadDashboard(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const handleAddStaff = async () => {
        setAddStaffLoading(true);
        try {
            const res = await fetch(`${API_BASE}/hm/staff`, {
                method: 'POST',
                headers: { ...hmHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify(addStaffForm),
            });
            const d = await res.json();
            if (d.success) {
                showNotify(`${addStaffForm.role} created successfully`);
                setAddStaffOpen(false);
                setAddStaffForm({ full_name: '', email: '', password: '', role: 'doctor', department: '', specialization: '', shift: 'Day', phone: '' });
                loadStaff(staffRoleFilter, staffSearch);
                loadDashboard();
            } else {
                showNotify(d.error || 'Failed to create staff', 'error');
            }
        } catch { showNotify('Error', 'error'); }
        setAddStaffLoading(false);
    };

    const handleAddDept = async () => {
        try {
            const res = await fetch(`${API_BASE}/hm/departments`, {
                method: 'POST',
                headers: { ...hmHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify(addDeptForm),
            });
            const d = await res.json();
            if (d.success) { showNotify('Department created'); setAddDeptOpen(false); setAddDeptForm({ name: '', code: '', description: '' }); loadDepartments(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const handleAddSpec = async () => {
        try {
            const res = await fetch(`${API_BASE}/hm/specializations`, {
                method: 'POST',
                headers: { ...hmHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify(addSpecForm),
            });
            const d = await res.json();
            if (d.success) { showNotify('Specialization created'); setAddSpecOpen(false); setAddSpecForm({ name: '', department_id: '' }); loadSpecializations(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const handleVerifyKyc = async (kycId) => {
        try {
            const res = await fetch(`${API_BASE}/hm/kyc/${kycId}/verify`, { method: 'PUT', headers: hmHeaders() });
            const d = await res.json();
            if (d.success) { showNotify('KYC verified'); loadKyc(kycTab); loadDashboard(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const handleRejectKyc = async (kycId) => {
        const reason = window.prompt('Rejection reason (optional):') || '';
        try {
            const res = await fetch(`${API_BASE}/hm/kyc/${kycId}/reject`, {
                method: 'PUT',
                headers: { ...hmHeaders(), 'Content-Type': 'application/json' },
                body: JSON.stringify({ reason }),
            });
            const d = await res.json();
            if (d.success) { showNotify('KYC rejected'); loadKyc(kycTab); loadDashboard(); }
            else showNotify(d.error || 'Failed', 'error');
        } catch { showNotify('Error', 'error'); }
    };

    const sidebarGroups = [
        {
            label: 'Clinic Admin',
            items: [
                { id: 'dashboard',       icon: <DashboardOutlinedIcon fontSize="small" />,     label: 'Overview' },
                { id: 'staff',           icon: <LocalHospitalOutlinedIcon fontSize="small" />,  label: 'Staff Management' },
                { id: 'departments',     icon: <ApartmentOutlinedIcon fontSize="small" />,      label: 'Departments' },
                { id: 'kyc',             icon: <VerifiedUserOutlinedIcon fontSize="small" />,   label: 'KYC Review' },
                { id: 'ai',              icon: <SmartToyOutlinedIcon fontSize="small" />,       label: 'AI Assistant' },
            ],
        },
    ];

    return (
        <DashboardLayout
            title="Clinic Manager"
            sidebarGroups={sidebarGroups}
            activeView={view}
            onViewChange={(v) => {
                setView(v);
                if (v === 'staff') loadStaff(staffRoleFilter, staffSearch);
                if (v === 'departments') { loadDepartments(); loadSpecializations(); }
                if (v === 'kyc') loadKyc(kycTab);
            }}
            user={{ ...user, role: 'hospital_manager' }}
            onLogout={handleLogout}
        >
            {/* ── Overview ── */}
            {view === 'dashboard' && (
                <Stack spacing={3}>
                    <PageHeader title="Clinic Overview" subtitle={`Operations panel — ${user?.full_name || ''}`} />
                    <Grid container spacing={2.5}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Total Staff" value={stats.total_staff || 0} icon={<PeopleOutlinedIcon sx={{ fontSize: 32 }} />} color="#0C61B6" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Doctors" value={stats.doctor_count || 0} icon={<LocalHospitalOutlinedIcon sx={{ fontSize: 32 }} />} color="#20a59a" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Patients" value={stats.total_patients || 0} icon={<PeopleOutlinedIcon sx={{ fontSize: 32 }} />} color="#7c4dff" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Pending KYC" value={stats.pending_kyc || 0} icon={<VerifiedUserOutlinedIcon sx={{ fontSize: 32 }} />} color="#f59e0b" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Departments" value={stats.departments || 0} icon={<ApartmentOutlinedIcon sx={{ fontSize: 32 }} />} color="#ef4444" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Nurses" value={stats.nurse_count || 0} icon={<LocalHospitalOutlinedIcon sx={{ fontSize: 32 }} />} color="#0ea5e9" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Lab Staff" value={(stats.lab_technician_count || 0) + (stats.lab_incharge_count || 0)} icon={<LocalHospitalOutlinedIcon sx={{ fontSize: 32 }} />} color="#84cc16" />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard title="Front Desk" value={stats.front_desk_count || 0} icon={<PeopleOutlinedIcon sx={{ fontSize: 32 }} />} color="#f97316" />
                        </Grid>
                    </Grid>
                </Stack>
            )}

            {/* ── Staff Management ── */}
            {view === 'staff' && (
                <Stack spacing={3}>
                    <PageHeader
                        title="Staff Management"
                        subtitle="Create, view, activate or deactivate staff in your dental clinic"
                        action={
                            <Button variant="contained" startIcon={<PersonAddAlt1OutlinedIcon />}
                                onClick={() => setAddStaffOpen(true)} disableElevation
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                                Add Staff
                            </Button>
                        }
                    />

                    {/* Filters */}
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                        <TextField
                            size="small" placeholder="Search name or email…" value={staffSearch}
                            onChange={e => { setStaffSearch(e.target.value); loadStaff(staffRoleFilter, e.target.value); }}
                            sx={{ minWidth: 220 }}
                        />
                        <FormControl size="small" sx={{ minWidth: 160 }}>
                            <InputLabel>Role</InputLabel>
                            <Select value={staffRoleFilter} label="Role"
                                onChange={e => { setStaffRoleFilter(e.target.value); loadStaff(e.target.value, staffSearch); }}>
                                <MenuItem value="">All Roles</MenuItem>
                                {ROLE_OPTIONS.map(r => <MenuItem key={r} value={r}>{ROLE_LABELS[r] || r.replace('_', ' ')}</MenuItem>)}
                            </Select>
                        </FormControl>
                    </Box>

                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead sx={{ bgcolor: '#f8fafc' }}>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>KYC</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {staff.map((s) => (
                                    <TableRow key={s.user_id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>{s.full_name}</TableCell>
                                        <TableCell>
                                            <Chip label={ROLE_LABELS[s.role] || s.role?.replace('_', ' ')} size="small"
                                                color={ROLE_COLORS[s.role] || 'default'}
                                                sx={{ textTransform: 'capitalize', fontWeight: 600 }} />
                                        </TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>{s.email}</TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem' }}>{s.department || '-'}</TableCell>
                                        <TableCell>
                                            <Chip label={s.kyc_status || 'none'} size="small"
                                                color={s.kyc_status === 'verified' ? 'success' : s.kyc_status === 'rejected' ? 'error' : 'warning'}
                                                variant="outlined" />
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={s.is_active ? 'Active' : 'Inactive'} size="small"
                                                color={s.is_active ? 'success' : 'default'} />
                                        </TableCell>
                                        <TableCell>
                                            {s.is_active
                                                ? <IconButton size="small" color="error" title="Deactivate" onClick={() => handleDeactivate(s.user_id)}>
                                                    <BlockOutlinedIcon fontSize="small" />
                                                  </IconButton>
                                                : <IconButton size="small" color="success" title="Reactivate" onClick={() => handleActivate(s.user_id)}>
                                                    <CheckCircleOutlineIcon fontSize="small" />
                                                  </IconButton>
                                            }
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {staff.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                                            <Typography color="text.secondary">No staff found. Add your first staff member.</Typography>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            {/* ── Departments & Specializations ── */}
            {view === 'departments' && (
                <Stack spacing={3}>
                    <PageHeader
                        title="Departments & Specializations"
                        subtitle="Manage clinic departments and dental specializations"
                        action={
                            <Box sx={{ display: 'flex', gap: 1.5 }}>
                                <Button variant="outlined" startIcon={<AddCircleOutlineIcon />}
                                    onClick={() => { setAddSpecOpen(true); loadSpecializations(); }}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}>
                                    Add Specialization
                                </Button>
                                <Button variant="contained" startIcon={<AddCircleOutlineIcon />}
                                    onClick={() => setAddDeptOpen(true)} disableElevation
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                                    Add Department
                                </Button>
                            </Box>
                        }
                    />

                    <Grid container spacing={2}>
                        {departments.map((dept) => (
                            <Grid key={dept.id} size={{ xs: 12, sm: 6, md: 4 }}>
                                <Card variant="outlined" sx={{ borderRadius: '12px' }}>
                                    <CardContent>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                            <Typography fontWeight={700} fontSize="0.95rem">{dept.name}</Typography>
                                            <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                {dept.code && <Chip label={dept.code} size="small" sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }} />}
                                                {dept.is_custom && <Chip label="Custom" size="small" color="secondary" />}
                                            </Box>
                                        </Box>
                                        {dept.description && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{dept.description}</Typography>}
                                        {dept.specializations?.length > 0 && (
                                            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                                {dept.specializations.slice(0, 4).map(s => (
                                                    <Chip key={s.id} label={s.name} size="small" variant="outlined" sx={{ fontSize: '0.72rem' }} />
                                                ))}
                                                {dept.specializations.length > 4 && (
                                                    <Chip label={`+${dept.specializations.length - 4}`} size="small" />
                                                )}
                                            </Box>
                                        )}
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                        {departments.length === 0 && (
                            <Grid size={12}>
                                <Typography color="text.secondary" align="center" sx={{ py: 6 }}>
                                    No departments found. Run the migration to seed standard departments.
                                </Typography>
                            </Grid>
                        )}
                    </Grid>
                </Stack>
            )}

            {/* ── KYC Review ── */}
            {view === 'kyc' && (
                <Stack spacing={3}>
                    <PageHeader title="KYC Review" subtitle="Review and verify staff identity documents" />

                    <Tabs value={kycTab} onChange={(_, v) => { setKycTab(v); loadKyc(v); }}
                        sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <Tab label="Pending" value="pending" />
                        <Tab label="Verified" value="verified" />
                        <Tab label="Rejected" value="rejected" />
                    </Tabs>

                    <TableContainer component={Paper} variant="outlined">
                        <Table>
                            <TableHead sx={{ bgcolor: '#f8fafc' }}>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700 }}>Staff</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>ID Type</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>ID Number</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>License</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Submitted</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                                    {kycTab === 'pending' && <TableCell sx={{ fontWeight: 700 }}>Actions</TableCell>}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {kyc.map((k) => (
                                    <TableRow key={k.id} hover>
                                        <TableCell sx={{ fontWeight: 600 }}>{k.user_id}</TableCell>
                                        <TableCell sx={{ textTransform: 'capitalize' }}>{k.id_type || '-'}</TableCell>
                                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{k.id_number || k.business_id || '-'}</TableCell>
                                        <TableCell sx={{ fontSize: '0.82rem' }}>{k.license_number || '-'}</TableCell>
                                        <TableCell sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>
                                            {k.created_at ? new Date(k.created_at).toLocaleDateString() : '-'}
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={k.status} size="small"
                                                color={k.status === 'verified' ? 'success' : k.status === 'rejected' ? 'error' : 'warning'} />
                                        </TableCell>
                                        {kycTab === 'pending' && (
                                            <TableCell>
                                                <Box sx={{ display: 'flex', gap: 0.5 }}>
                                                    <IconButton size="small" color="success" title="Verify" onClick={() => handleVerifyKyc(k.id)}>
                                                        <CheckCircleOutlineIcon fontSize="small" />
                                                    </IconButton>
                                                    <IconButton size="small" color="error" title="Reject" onClick={() => handleRejectKyc(k.id)}>
                                                        <CancelOutlinedIcon fontSize="small" />
                                                    </IconButton>
                                                </Box>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                                {kyc.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={kycTab === 'pending' ? 7 : 6} align="center" sx={{ py: 8 }}>
                                            <Typography color="text.secondary">No {kycTab} KYC records.</Typography>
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
                    endpoint="/manager/chatbot"
                    placeholder="Ask about appointments, staffing, collections, departments…"
                    greeting="Clinic Operations AI"
                    subtitle="Ask about chair utilization, staff metrics, collections, or department performance."
                    getHeaders={() => hmHeaders()}
                    user={user}
                />
            )}

            {/* ── Add Staff Dialog ── */}
            <Dialog open={addStaffOpen} onClose={() => setAddStaffOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Add New Staff Member</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField fullWidth required label="Full Name" value={addStaffForm.full_name}
                            onChange={e => setAddStaffForm(f => ({ ...f, full_name: e.target.value }))} />
                        <TextField fullWidth required label="Email" type="email" value={addStaffForm.email}
                            onChange={e => setAddStaffForm(f => ({ ...f, email: e.target.value }))} />
                        <TextField fullWidth required label="Password (min 6 chars)" type="password" value={addStaffForm.password}
                            onChange={e => setAddStaffForm(f => ({ ...f, password: e.target.value }))} />
                        <TextField fullWidth label="Phone" value={addStaffForm.phone}
                            onChange={e => setAddStaffForm(f => ({ ...f, phone: e.target.value }))} />
                        <FormControl fullWidth required>
                            <InputLabel>Role</InputLabel>
                            <Select value={addStaffForm.role} label="Role"
                                onChange={e => setAddStaffForm(f => ({ ...f, role: e.target.value }))}>
                                {ROLE_OPTIONS.map(r => <MenuItem key={r} value={r}>{ROLE_LABELS[r] || r.replace('_', ' ')}</MenuItem>)}
                            </Select>
                        </FormControl>
                        <FormControl fullWidth>
                            <InputLabel>Department</InputLabel>
                            <Select value={addStaffForm.department} label="Department"
                                onChange={e => setAddStaffForm(f => ({ ...f, department: e.target.value }))}>
                                <MenuItem value="">— None —</MenuItem>
                                {departments.map(d => <MenuItem key={d.id} value={d.name}>{d.name}</MenuItem>)}
                            </Select>
                        </FormControl>
                        {addStaffForm.role === 'doctor' && (
                            <TextField fullWidth label="Specialization" value={addStaffForm.specialization}
                                onChange={e => setAddStaffForm(f => ({ ...f, specialization: e.target.value }))} />
                        )}
                        {(addStaffForm.role === 'nurse' || addStaffForm.role === 'head_nurse') && (
                            <FormControl fullWidth>
                                <InputLabel>Shift</InputLabel>
                                <Select value={addStaffForm.shift || 'Day'} label="Shift"
                                    onChange={e => setAddStaffForm(f => ({ ...f, shift: e.target.value }))}>
                                    <MenuItem value="Day">Day (08:00–16:00)</MenuItem>
                                    <MenuItem value="Evening">Evening (16:00–00:00)</MenuItem>
                                    <MenuItem value="Night">Night (00:00–08:00)</MenuItem>
                                </Select>
                            </FormControl>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1 }}>
                    <Button onClick={() => setAddStaffOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button variant="contained" onClick={handleAddStaff} disabled={addStaffLoading} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        {addStaffLoading ? 'Creating…' : 'Create Staff'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Add Department Dialog ── */}
            <Dialog open={addDeptOpen} onClose={() => setAddDeptOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Add Custom Department</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField fullWidth required label="Department Name" value={addDeptForm.name}
                            onChange={e => setAddDeptForm(f => ({ ...f, name: e.target.value }))} />
                        <TextField fullWidth label="Code (e.g. CARD)" value={addDeptForm.code}
                            onChange={e => setAddDeptForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} />
                        <TextField fullWidth label="Description" multiline rows={2} value={addDeptForm.description}
                            onChange={e => setAddDeptForm(f => ({ ...f, description: e.target.value }))} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1 }}>
                    <Button onClick={() => setAddDeptOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button variant="contained" onClick={handleAddDept} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        Create
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ── Add Specialization Dialog ── */}
            <Dialog open={addSpecOpen} onClose={() => setAddSpecOpen(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Add Specialization</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <TextField fullWidth required label="Specialization Name" value={addSpecForm.name}
                            onChange={e => setAddSpecForm(f => ({ ...f, name: e.target.value }))} />
                        <FormControl fullWidth>
                            <InputLabel>Department (optional)</InputLabel>
                            <Select value={addSpecForm.department_id} label="Department (optional)"
                                onChange={e => setAddSpecForm(f => ({ ...f, department_id: e.target.value }))}>
                                <MenuItem value="">— None —</MenuItem>
                                {departments.map(d => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
                            </Select>
                        </FormControl>
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2.5, gap: 1 }}>
                    <Button onClick={() => setAddSpecOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
                    <Button variant="contained" onClick={handleAddSpec} disableElevation
                        sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px' }}>
                        Create
                    </Button>
                </DialogActions>
            </Dialog>

            <AppNotification open={!!notification} message={notification?.message || ''} type={notification?.type} onClose={() => setNotification(null)} />
        </DashboardLayout>
    );
};

export default ManagerDashboard;
