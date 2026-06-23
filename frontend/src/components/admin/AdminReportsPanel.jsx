import React, { useCallback, useEffect, useState } from 'react';
import {
    API_BASE, ADMIN_AUTH_ROLE, authFetch,
} from '../../utils/api';
import PageHeader from '../ui/PageHeader';
import StatCard from '../ui/StatCard';
import ProcedureMixDonut from './ProcedureMixDonut';
import RefreshIcon from '@mui/icons-material/Refresh';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import { formatDate } from '../../utils/api';

const PERIODS = [
    { id: 'daily', label: 'Today' },
    { id: 'weekly', label: '7 days' },
    { id: 'monthly', label: 'Month' },
];

const fmtInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const statusColor = (s) => {
    const k = (s || '').toLowerCase();
    if (k === 'paid') return 'success';
    if (k === 'unpaid') return 'warning';
    if (k === 'cancelled') return 'error';
    return 'default';
};

export default function AdminReportsPanel({ onBack }) {
    const [period, setPeriod] = useState('monthly');
    const [reports, setReports] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadReports = useCallback(async (p = period) => {
        setLoading(true);
        setError('');
        try {
            const res = await authFetch(`${API_BASE}/admin/reports?period=${p}`, {}, ADMIN_AUTH_ROLE);
            const data = await res.json();
            if (data.success) {
                setReports(data.reports);
            } else {
                setError(data.error || 'Could not load reports');
            }
        } catch (e) {
            setError(e.message || 'Could not load reports');
        }
        setLoading(false);
    }, [period]);

    useEffect(() => {
        loadReports(period);
    }, [period, loadReports]);

    const handlePeriod = (_, val) => {
        if (val) setPeriod(val);
    };

    const s = reports?.summary || {};
    const mix = reports?.procedure_mix || [];
    const mixTotal = mix.reduce((n, p) => n + (p.count || 0), 0);

    return (
        <Stack spacing={3}>
            <PageHeader
                onBack={onBack}
                title="Clinic Reports"
                subtitle={reports?.period_label ? `Analytics for ${reports.period_label}` : 'Revenue, visits, and procedure analytics'}
                actionLabel="Refresh"
                actionIcon={<RefreshIcon fontSize="small" />}
                onAction={() => loadReports(period)}
                actionDisabled={loading}
            >
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={period}
                    onChange={handlePeriod}
                    sx={{ flexWrap: 'wrap' }}
                >
                    {PERIODS.map((p) => (
                        <ToggleButton key={p.id} value={p.id} sx={{ textTransform: 'none', px: 2 }}>
                            {p.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </PageHeader>

            {error && (
                <Alert severity="error" action={
                    <Button color="inherit" size="small" onClick={() => loadReports(period)}>Retry</Button>
                }>
                    {error}
                </Alert>
            )}

            {loading && !reports ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                    <CircularProgress />
                </Box>
            ) : reports && (
                <>
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard
                                title="Revenue collected"
                                value={fmtInr(s.revenue_collected)}
                                icon={<TrendingUpIcon />}
                                color="primary"
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: -1, ml: 1 }}>
                                Month to date: {fmtInr(s.revenue_mtd)}
                            </Typography>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard
                                title="Outstanding bills"
                                value={fmtInr(s.outstanding)}
                                icon={<ReceiptLongIcon />}
                                color="warning"
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: -1, ml: 1 }}>
                                Billed this period: {fmtInr(s.billed_total)}
                            </Typography>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard
                                title="Visits completed"
                                value={s.appointments_completed ?? 0}
                                icon={<EventAvailableIcon />}
                                color="success"
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: -1, ml: 1 }}>
                                {s.appointments_scheduled ?? 0} scheduled in period
                            </Typography>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <StatCard
                                title="Patients seen"
                                value={s.patients_seen ?? 0}
                                icon={<PeopleOutlineIcon />}
                                color="secondary"
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: -1, ml: 1 }}>
                                {s.total_patients ?? 0} total registered
                            </Typography>
                        </Grid>
                    </Grid>

                    {s.inventory_low_stock > 0 && (
                        <Alert severity="warning" icon={<WarningAmberOutlinedIcon />}>
                            {s.inventory_low_stock} inventory item(s) at or below reorder level.
                        </Alert>
                    )}

                    <Grid container spacing={3}>
                        <Grid size={{ xs: 12, md: 5 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                                        Procedure mix
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                                        Source: {reports.procedure_mix_source === 'billed_procedures' ? 'Billed treatments' : 'Appointments booked'}
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
                                        <ProcedureMixDonut mix={mix} total={mixTotal} size={160} inner={56} />
                                        <Stack spacing={1} sx={{ flex: 1, minWidth: 160 }}>
                                            {mix.map((p, i) => (
                                                <Box key={p.name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: ['#1d4ed8', '#f59e0b', '#0f172a', '#10b981', '#8b5cf6'][i % 5] }} />
                                                    <Typography variant="body2" sx={{ flex: 1 }} noWrap>{p.name}</Typography>
                                                    <Typography variant="body2" fontWeight={700}>{p.count}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{p.pct}%</Typography>
                                                </Box>
                                            ))}
                                            {mix.length === 0 && (
                                                <Typography variant="body2" color="text.secondary">No procedure data in this period.</Typography>
                                            )}
                                        </Stack>
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 7 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                                        Revenue by procedure
                                    </Typography>
                                    <TableContainer>
                                        <Table size="small">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell>Procedure</TableCell>
                                                    <TableCell align="right">Qty</TableCell>
                                                    <TableCell align="right">Amount</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {(reports.procedure_revenue || []).map((row) => (
                                                    <TableRow key={row.name}>
                                                        <TableCell>{row.name}</TableCell>
                                                        <TableCell align="right">{row.count}</TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                                                            {row.amount > 0 ? fmtInr(row.amount) : '—'}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                                {(reports.procedure_revenue || []).length === 0 && (
                                                    <TableRow>
                                                        <TableCell colSpan={3} align="center" sx={{ py: 3 }}>
                                                            <Typography color="text.secondary">No billed procedures in this period.</Typography>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                                        Dentist productivity
                                    </Typography>
                                    <Stack spacing={2}>
                                        {(reports.doctor_performance || []).map((doc) => (
                                            <Box key={doc.id || doc.full_name}>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                                    <Typography variant="body2" fontWeight={600}>{doc.full_name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {doc.completed} done · {doc.scheduled} scheduled · {fmtInr(doc.revenue)} collected
                                                    </Typography>
                                                </Box>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={doc.pct_completed || 0}
                                                    sx={{ height: 8, borderRadius: 1, bgcolor: '#e2e8f0' }}
                                                />
                                            </Box>
                                        ))}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>Billing summary</Typography>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>Status</TableCell>
                                                <TableCell align="right">Count</TableCell>
                                                <TableCell align="right">Total</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {(reports.billing_by_status || []).map((row) => (
                                                <TableRow key={row.status}>
                                                    <TableCell>
                                                        <Chip label={row.status} size="small" color={statusColor(row.status)} variant="outlined" />
                                                    </TableCell>
                                                    <TableCell align="right">{row.count}</TableCell>
                                                    <TableCell align="right">{fmtInr(row.total)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>Appointments</Typography>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>Status</TableCell>
                                                <TableCell align="right">Count</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {(reports.appointment_by_status || []).map((row) => (
                                                <TableRow key={row.status}>
                                                    <TableCell sx={{ textTransform: 'capitalize' }}>{row.status.replace(/_/g, ' ')}</TableCell>
                                                    <TableCell align="right">{row.count}</TableCell>
                                                </TableRow>
                                            ))}
                                            {s.appointments_cancelled > 0 && (
                                                <TableRow>
                                                    <TableCell sx={{ color: 'error.main' }}>Cancelled / no-show</TableCell>
                                                    <TableCell align="right">{s.appointments_cancelled}</TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>Recent payments</Typography>
                                    <TableContainer sx={{ maxHeight: 320 }}>
                                        <Table size="small" stickyHeader>
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell>Date</TableCell>
                                                    <TableCell>Patient</TableCell>
                                                    <TableCell>Method</TableCell>
                                                    <TableCell align="right">Amount</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {(reports.recent_payments || []).map((row, i) => (
                                                    <TableRow key={i}>
                                                        <TableCell sx={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                                                            {row.date ? formatDate(row.date) : '—'}
                                                        </TableCell>
                                                        <TableCell>{row.patient_name}</TableCell>
                                                        <TableCell sx={{ textTransform: 'uppercase', fontSize: 11 }}>{row.method}</TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 600 }}>{fmtInr(row.amount)}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>Recent bills</Typography>
                                    <TableContainer sx={{ maxHeight: 320 }}>
                                        <Table size="small" stickyHeader>
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell>Date</TableCell>
                                                    <TableCell>Patient</TableCell>
                                                    <TableCell>Doctor</TableCell>
                                                    <TableCell>Status</TableCell>
                                                    <TableCell align="right">Total</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {(reports.recent_bills || []).map((row, i) => (
                                                    <TableRow key={i}>
                                                        <TableCell sx={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                                                            {row.date ? formatDate(row.date) : '—'}
                                                        </TableCell>
                                                        <TableCell>{row.patient_name}</TableCell>
                                                        <TableCell>{row.doctor_name}</TableCell>
                                                        <TableCell>
                                                            <Chip label={row.status} size="small" color={statusColor(row.status)} variant="outlined" />
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 600 }}>{fmtInr(row.total)}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </>
            )}
        </Stack>
    );
}
