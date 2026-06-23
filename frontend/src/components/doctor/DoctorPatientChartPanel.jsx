import React from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import HistoryOutlinedIcon from '@mui/icons-material/History';
import EventIcon from '@mui/icons-material/Event';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import { formatDate } from '../../utils/api';

const imgUrl = (url) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}${url.startsWith('/') ? url : `/${url}`}`;
};

export default function DoctorPatientChartPanel({
    loading,
    bundle,
    onUploadXray,
    onClinicalNotes,
    onTimeline,
    onGoToOpd,
    isActiveInChair,
}) {
    if (loading) {
        return (
            <Box sx={{ py: 6, textAlign: 'center' }}>
                <CircularProgress size={32} />
            </Box>
        );
    }

    if (!bundle) {
        return (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                Select a patient to load clinical chart.
            </Typography>
        );
    }

    const imaging = bundle.imaging || [];
    const notes = bundle.clinical_notes || [];
    const procedures = (bundle.bill_line_items || []).filter(i =>
        ['procedure', 'consultation'].includes(i.charge_type),
    );
    const latest = bundle.latest_consultation;
    const nvp = bundle.next_visit_plan;
    const vb = bundle.visit_bill || {};
    const upcoming = bundle.upcoming_appointments || [];

    return (
        <Stack spacing={3}>
            {isActiveInChair && (
                <Alert severity="success" action={onGoToOpd ? <Button color="inherit" size="small" onClick={onGoToOpd}>Open OPD chair</Button> : null}>
                    <AlertTitle>In chair today</AlertTitle>
                    This patient is your active OPD visit — use the dashboard for billing and full consultation workflow.
                </Alert>
            )}

            {(nvp?.service_label || nvp?.treatments?.length > 0) && (
                <Alert severity="info" icon={<EventIcon />}>
                    <AlertTitle>Planned next visit (front desk sees this when booking)</AlertTitle>
                    <Typography variant="body2" sx={{ mb: 0.5 }}>
                        <strong>{nvp.service_label || 'Follow-up treatments'}</strong>
                        {nvp.total_minutes ? ` · ~${nvp.total_minutes} min chair time` : ''}
                    </Typography>
                    {nvp.visit_type === 'follow_up' && (
                        <Chip label="Follow-up (₹0 consult)" size="small" color="secondary" sx={{ mr: 0.5 }} />
                    )}
                    {(nvp.treatments || []).map(t => (
                        <Chip key={t.id || t.name} label={t.name} size="small" variant="outlined" sx={{ mr: 0.5, mt: 0.5 }} />
                    ))}
                </Alert>
            )}

            {upcoming.length > 0 && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <EventIcon fontSize="small" color="primary" /> Upcoming appointments
                    </Typography>
                    <Stack spacing={1}>
                        {upcoming.map(a => (
                            <Box key={a.id} sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                                <Typography variant="body2" fontWeight={600}>{a.service_name}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {formatDate(a.date)} {a.start_time} · {a.status}
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                </Paper>
            )}

            {vb.state && vb.state !== 'none' && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc' }}>
                    <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>Latest visit bill</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                        <Chip label={(vb.state || '').replace(/_/g, ' ')} size="small" color={vb.locked ? 'success' : 'warning'} />
                        {bundle.bill_summary?.invoice_number && (
                            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                {bundle.bill_summary.invoice_number}
                            </Typography>
                        )}
                        {bundle.bill_summary?.balance > 0 && (
                            <Typography variant="caption" color="warning.main" fontWeight={700}>
                                ₹{Number(bundle.bill_summary.balance).toLocaleString('en-IN')} due at desk
                            </Typography>
                        )}
                    </Stack>
                </Paper>
            )}

            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, bgcolor: '#eff6ff', borderColor: '#bfdbfe' }}>
                <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AssignmentOutlinedIcon color="primary" /> Consultation (aligned with OPD)
                </Typography>
                {latest ? (
                    <Grid container spacing={1.5}>
                        {[
                            { label: 'Diagnosis', val: latest.diagnosis || latest.assessment },
                            { label: 'Treatment', val: latest.treatment || latest.plan },
                            { label: 'Teeth affected', val: latest.teeth_affected || latest.chief_complaint },
                            { label: 'Next steps', val: latest.next_steps || latest.subjective },
                            { label: 'Additional notes', val: latest.additional_notes || latest.objective },
                        ].map(({ label, val }) => val ? (
                            <Grid size={{ xs: 12, sm: 6 }} key={label}>
                                <Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: 1.5, border: '1px solid #e2e8f0', height: '100%' }}>
                                    <Typography variant="caption" color="text.secondary" fontWeight={700}>{label}</Typography>
                                    <Typography variant="body2">{val}</Typography>
                                </Box>
                            </Grid>
                        ) : null)}
                        <Grid size={12}>
                            <Typography variant="caption" color="text.secondary">
                                Last saved {formatDate(latest.consultation_date || latest.created_at)}
                                {latest.follow_up_date ? ` · Follow-up date: ${formatDate(latest.follow_up_date)}` : ''}
                            </Typography>
                        </Grid>
                    </Grid>
                ) : (
                    <Typography variant="body2" color="text.secondary">No consultation record yet — add one under the Consultations tab or from OPD when patient is in chair.</Typography>
                )}
            </Paper>

            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>Treatments on file (from submitted bill)</Typography>
                {procedures.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No procedure lines on the latest invoice.</Typography>
                ) : (
                    <Stack spacing={0.75}>
                        {procedures.map((line, i) => (
                            <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Typography variant="body2">{line.description}</Typography>
                                <Typography variant="body2" fontWeight={700} sx={{ color: '#1d4ed8' }}>
                                    ₹{Number(line.amount || 0).toLocaleString('en-IN')}
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Paper>

            <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                            <Typography variant="subtitle2" fontWeight={800}>X-rays &amp; scans</Typography>
                            {onUploadXray && (
                                <Button size="small" startIcon={<UploadFileIcon />} onClick={onUploadXray}>Upload</Button>
                            )}
                        </Box>
                        {imaging.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">No imaging uploaded.</Typography>
                        ) : (
                            <Stack spacing={1}>
                                {imaging.slice(0, 4).map(im => (
                                    <Box key={im.id} sx={{ borderRadius: 1, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                                        {imgUrl(im.file_url) ? (
                                            <Box component="img" src={imgUrl(im.file_url)} alt={im.label} sx={{ width: '100%', maxHeight: 120, objectFit: 'contain', bgcolor: '#f1f5f9' }} />
                                        ) : null}
                                        <Typography variant="caption" sx={{ display: 'block', p: 0.75, fontWeight: 600 }}>{im.label} · {im.scan_date || ''}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Paper>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                            <Typography variant="subtitle2" fontWeight={800}>Clinical notes</Typography>
                            {onClinicalNotes && (
                                <Button size="small" startIcon={<NoteAddIcon />} onClick={onClinicalNotes}>Add note</Button>
                            )}
                        </Box>
                        {notes.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">No clinical notes.</Typography>
                        ) : (
                            <Stack spacing={1} sx={{ maxHeight: 220, overflow: 'auto' }}>
                                {notes.slice(0, 6).map(n => (
                                    <Box key={n.id} sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                                        <Typography variant="caption" color="text.secondary">{n.visit_date} · {n.source}</Typography>
                                        <Typography variant="body2">{n.content}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                        )}
                    </Paper>
                </Grid>
            </Grid>

            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="subtitle2" fontWeight={800}>Clinical timeline</Typography>
                    {onTimeline && (
                        <Button size="small" startIcon={<HistoryOutlinedIcon />} onClick={onTimeline}>Full timeline</Button>
                    )}
                </Box>
                {(bundle.timeline || []).length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No timeline entries.</Typography>
                ) : (
                    <Stack spacing={0.75}>
                        {(bundle.timeline || []).slice(0, 6).map(item => (
                            <Box key={item.id} sx={{ display: 'flex', gap: 1.5, py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 88 }}>{item.date}</Typography>
                                <Box>
                                    <Typography variant="body2" fontWeight={600}>{item.title}</Typography>
                                    <Typography variant="caption" color="text.secondary">{item.subtitle}</Typography>
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Paper>

            <Divider />
            <Typography variant="caption" color="text.secondary">
                To edit consultation, treatments, next-visit plan, and submit bill — open this patient in the OPD chair on the dashboard.
            </Typography>
        </Stack>
    );
}
