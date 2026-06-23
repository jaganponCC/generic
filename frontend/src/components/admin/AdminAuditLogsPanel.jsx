import React, { useCallback, useEffect, useState } from 'react';
import {
    API_BASE, ADMIN_AUTH_ROLE, getAuthHeaders, authFetch, formatDate,
} from '../../utils/api';
import PageHeader from '../ui/PageHeader';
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

export default function AdminAuditLogsPanel({ onBack, showNotify }) {
    const [logs, setLogs] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [seeding, setSeeding] = useState(false);

    const loadLogs = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await authFetch(`${API_BASE}/admin/appointment-logs`, {}, ADMIN_AUTH_ROLE);
            const data = await res.json();
            if (data.success) {
                setLogs(Array.isArray(data.logs) ? data.logs : []);
            } else {
                setError(data.error || 'Could not load audit logs');
                setLogs([]);
            }
        } catch (e) {
            setError(e.message || 'Could not load audit logs');
            setLogs([]);
        }
        setLoading(false);
    }, []);

    const seedDemoLogs = async () => {
        setSeeding(true);
        try {
            const res = await fetch(`${API_BASE}/admin/audit-logs/seed`, {
                method: 'POST',
                headers: getAuthHeaders(ADMIN_AUTH_ROLE),
            });
            const data = await res.json();
            if (data.success) {
                showNotify?.(data.message || 'Sample audit logs added', 'success');
                loadLogs();
            } else {
                showNotify?.(data.error || 'Seed failed', 'error');
            }
        } catch {
            showNotify?.('Could not seed audit logs', 'error');
        }
        setSeeding(false);
    };

    useEffect(() => {
        loadLogs();
    }, [loadLogs]);

    const q = search.trim().toLowerCase();
    const filtered = logs.filter((l) => {
        if (!q) return true;
        return [l.action, l.target_type, l.performed_by_name, l.description].some(
            (v) => String(v || '').toLowerCase().includes(q),
        );
    });

    return (
        <Stack spacing={3}>
            <PageHeader
                onBack={onBack}
                title="Audit Logs"
                actionLabel="Refresh"
                actionIcon={<RefreshIcon fontSize="small" />}
                onAction={loadLogs}
                actionDisabled={loading}
            >
                <Button variant="outlined" size="small" onClick={seedDemoLogs} disabled={seeding}>
                    {seeding ? 'Seeding…' : 'Load sample logs'}
                </Button>
            </PageHeader>
            {error && (
                <Alert severity="error" action={
                    <Button color="inherit" size="small" onClick={loadLogs}>Retry</Button>
                }>
                    {error}
                </Alert>
            )}
            <TextField
                size="small"
                placeholder="Search action, user, target…"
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
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Time</TableCell>
                                <TableCell>Action</TableCell>
                                <TableCell>Target</TableCell>
                                <TableCell>By</TableCell>
                                <TableCell>Details</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered.map((l) => (
                                <TableRow key={l.log_id || `${l.timestamp}-${l.action}`} hover>
                                    <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                                        {l.timestamp ? formatDate(l.timestamp) : '—'}
                                    </TableCell>
                                    <TableCell>
                                        <Chip label={l.action} size="small" variant="outlined" />
                                    </TableCell>
                                    <TableCell>
                                        {l.target_type || '—'}
                                        {l.target_id ? ` #${String(l.target_id).slice(0, 8)}` : ''}
                                    </TableCell>
                                    <TableCell>{l.performed_by_name || l.performed_by_role || 'System'}</TableCell>
                                    <TableCell sx={{ maxWidth: 320 }}>
                                        <Typography variant="body2" noWrap title={l.description}>
                                            {l.description || '—'}
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                                        <Typography color="text.secondary" sx={{ mb: 1 }}>
                                            {error ? 'Fix the error above and refresh.' : 'No audit entries yet.'}
                                        </Typography>
                                        {!error && (
                                            <Button size="small" variant="outlined" onClick={seedDemoLogs} disabled={seeding}>
                                                Load sample logs
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            <Chip label={`${filtered.length} log(s)`} size="small" />
        </Stack>
    );
}
