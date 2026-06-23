import React, { useCallback, useEffect, useState } from 'react';
import {
    API_BASE, ADMIN_AUTH_ROLE, getAuthHeaders, authFetch,
} from '../../utils/api';
import PageHeader from '../ui/PageHeader';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';

export default function AdminPatientsPanel({ onBack, showNotify, onDeactivate }) {
    const [patients, setPatients] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadPatients = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await authFetch(`${API_BASE}/admin/patients`, {}, ADMIN_AUTH_ROLE);
            const data = await res.json();
            if (data.success) {
                setPatients(Array.isArray(data.patients) ? data.patients : []);
            } else {
                setError(data.error || 'Could not load patients');
                setPatients([]);
            }
        } catch (e) {
            setError(e.message || 'Could not load patients');
            setPatients([]);
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        loadPatients();
    }, [loadPatients]);

    const q = search.trim().toLowerCase();
    const filtered = patients.filter((p) => {
        if (!q) return true;
        return [p.full_name, p.email, p.phone, p.patient_id].some(
            (v) => String(v || '').toLowerCase().includes(q),
        );
    });

    return (
        <Stack spacing={3}>
            <PageHeader
                onBack={onBack}
                title="Patients"
                actionLabel="Refresh"
                actionIcon={<RefreshIcon fontSize="small" />}
                onAction={loadPatients}
                actionDisabled={loading}
            />
            {error && (
                <Alert severity="error" action={
                    <Button color="inherit" size="small" onClick={loadPatients}>Retry</Button>
                }>
                    {error}
                </Alert>
            )}
            <TextField
                size="small"
                placeholder="Search by name, email, phone, patient ID…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                    startAdornment: (
                        <InputAdornment position="start">
                            <SearchIcon fontSize="small" />
                        </InputAdornment>
                    ),
                }}
                sx={{ maxWidth: 420 }}
            />
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                    <CircularProgress />
                </Box>
            ) : (
                <TableContainer component={Paper} variant="outlined">
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Patient ID</TableCell>
                                <TableCell>Name</TableCell>
                                <TableCell>Contact</TableCell>
                                <TableCell>Gender</TableCell>
                                <TableCell>Blood</TableCell>
                                <TableCell align="right">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered.map((p) => (
                                <TableRow key={p.user_id || p.patient_id} hover>
                                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '12px' }}>
                                        {p.patient_id || '—'}
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 600 }}>{p.full_name || '—'}</TableCell>
                                    <TableCell>
                                        {p.email || '—'}
                                        <br />
                                        <Typography variant="caption" color="text.secondary">
                                            {p.phone || '—'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell sx={{ textTransform: 'capitalize' }}>{p.gender || '—'}</TableCell>
                                    <TableCell>{p.blood_group || '—'}</TableCell>
                                    <TableCell align="right">
                                        <Button
                                            size="small"
                                            color="error"
                                            variant="outlined"
                                            startIcon={<BlockOutlinedIcon fontSize="small" />}
                                            onClick={async () => {
                                                await onDeactivate?.('patient', p.user_id);
                                                loadPatients();
                                            }}
                                        >
                                            Deactivate
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                                        <Typography color="text.secondary">
                                            {error ? 'Fix the error above and refresh.' : 'No patients found.'}
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            <Chip label={`${filtered.length} patient(s)`} size="small" />
        </Stack>
    );
}
