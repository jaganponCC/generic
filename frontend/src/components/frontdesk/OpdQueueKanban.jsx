import { useState } from 'react';
import { formatDoctorName } from '../../config/dentalDomain';
import { formatHmString12h } from '../../utils/dateFormat';
import { useNow } from '../../hooks/useNow';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import EventIcon from '@mui/icons-material/Event';
import OpdQueueSwitchDialog from './OpdQueueSwitchDialog';

/** Glow / pulses use classes in index.css (@keyframes inside MUI sx are unreliable). */

/** OPD flow left → right: Appointment (booked today) → Waiting → Call Now → Consultation → Done (+ Cancelled) */
const COLUMNS = [
    { id: 'appointment', label: 'Appointments', color: 'info.main', bg: 'info.lighter', blink: false },
    { id: 'waiting', label: 'Waiting', color: 'warning.main', bg: 'warning.lighter', blink: false },
    { id: 'calling', label: 'Call Now', color: 'error.main', bg: 'error.lighter', blink: true },
    { id: 'in-consultation', label: 'Consultation', color: 'primary.main', bg: 'primary.lighter', blink: false },
    { id: 'done', label: 'Done', color: 'success.main', bg: 'success.lighter', blink: false },
    { id: 'cancelled', label: 'Cancelled', color: 'text.disabled', bg: 'action.hover', blink: false },
];

const ALLOWED_TRANSITIONS = {
    appointment: ['waiting'],
    waiting: ['cancelled'],
    calling: ['in-consultation', 'waiting', 'cancelled'],
    'in-consultation': ['done', 'cancelled'],
    done: [],
    cancelled: [],
};

function canTransition(fromStatus, toStatus) {
    return (ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

/** Highlight from 10 minutes before scheduled slot (local calendar date + HH:mm). */
export function appointmentWithinSoonWindow(queueDateIso, startHm, nowMs = Date.now()) {
    if (!queueDateIso || !startHm) return false;
    const datePart = String(queueDateIso).trim().slice(0, 10);
    const dm = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!dm) return false;
    const y = Number(dm[1]);
    const mo = Number(dm[2]);
    const da = Number(dm[3]);
    const hm = String(startHm).trim().slice(0, 8);
    const parts = hm.split(':');
    const h = Number.parseInt(parts[0], 10);
    const mi = Number.parseInt(parts[1] ?? '0', 10);
    if (Number.isNaN(y) || Number.isNaN(mo) || Number.isNaN(da) || Number.isNaN(h) || Number.isNaN(mi)) return false;
    const start = new Date(y, mo - 1, da, h, mi, 0, 0);
    if (Number.isNaN(start.getTime())) return false;
    return nowMs >= start.getTime() - 10 * 60 * 1000;
}

const PRIORITY_COLOR = {
    emergency: 'error',
    urgent: 'warning',
    normal: 'success',
};

function QueueCard({
    item,
    columnId,
    onStatusChange,
    onSwitchClick,
    dragging,
    hasCallingAlert,
    onBlocked,
    queueDateIso,
    nowMs,
}) {
    const tryChange = (toStatus) => {
        if (!canTransition(columnId, toStatus)) {
            onBlocked?.(`Use flow: Appointment → Waiting → Call Now → Consultation → Done.`);
            return;
        }
        if (toStatus === 'done' && columnId === 'in-consultation' && !item.bill_submitted) {
            onBlocked?.('Doctor must submit the bill before marking Done.');
            return;
        }
        onStatusChange(item.queue_id, toStatus);
    };
    const pri = item.priority || 'normal';
    const isCalling = columnId === 'calling';
    const isWaiting = columnId === 'waiting';
    const isAppointmentLane = columnId === 'appointment';
    const slotSoon =
        isAppointmentLane && appointmentWithinSoonWindow(queueDateIso, item.start_time, nowMs);

    const cardGlowClass =
        `${isCalling ? 'opd-queue-calling-card' : ''} ${isWaiting && hasCallingAlert ? 'opd-queue-waiting-urgency' : ''} ${slotSoon ? 'opd-queue-appt-soon-card' : ''}`.trim();

    return (
        <Card
            draggable
            className={cardGlowClass || undefined}
            onDragStart={(e) => {
                e.dataTransfer.setData('text/queue-id', item.queue_id);
                e.dataTransfer.setData('text/from-status', columnId);
                e.dataTransfer.effectAllowed = 'move';
            }}
            sx={{
                cursor: 'grab',
                opacity: dragging ? 0.45 : 1,
                border: 2,
                borderColor: pri === 'emergency' ? 'error.light' : pri === 'urgent' ? 'warning.light' : 'divider',
                '&:active': { cursor: 'grabbing' },
                ...(!isCalling && !slotSoon && !(isWaiting && hasCallingAlert)
                    ? { transition: 'box-shadow 0.15s, transform 0.15s', '&:hover': { boxShadow: 2 } }
                    : { transition: 'transform 0.15s, border-color 0.15s, background-color 0.2s' }),
            }}
        >
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
                            {isAppointmentLane ? (
                                <Chip
                                    icon={<EventIcon sx={{ fontSize: '16px !important' }} />}
                                    label={formatHmString12h(item.start_time) || '—'}
                                    size="small"
                                    color={slotSoon ? 'warning' : 'info'}
                                    sx={{ fontWeight: 700, height: 22 }}
                                />
                            ) : (
                                <Chip
                                    label={`#${item.token ?? item.token_number ?? '—'}`}
                                    size="small"
                                    color="primary"
                                    sx={{ fontWeight: 700, height: 22 }}
                                />
                            )}
                            <Typography variant="body2" fontWeight={700} noWrap>
                                {item.patient_name}
                            </Typography>
                        </Stack>
                        {item.doctor_name && (
                            <Stack direction="row" alignItems="center" spacing={0.25}>
                                <Typography variant="caption" color="primary.main" fontWeight={600} sx={{ flex: 1 }} noWrap>
                                    {formatDoctorName(item.doctor_name, { short: true })}
                                </Typography>
                                {isWaiting && onSwitchClick && (
                                    <Tooltip title="Switch dentist / emergency call-in">
                                        <IconButton
                                            size="small"
                                            color="warning"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSwitchClick(item);
                                            }}
                                            sx={{ p: 0.25 }}
                                        >
                                            <SwapHorizIcon sx={{ fontSize: 18 }} />
                                        </IconButton>
                                    </Tooltip>
                                )}
                            </Stack>
                        )}
                        {item.service_name && isAppointmentLane && (
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }} noWrap>
                                {item.service_name}
                            </Typography>
                        )}
                        {item.reason && !isAppointmentLane && (
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                                {item.reason}
                            </Typography>
                        )}
                        {slotSoon && (
                            <Typography variant="caption" color="warning.dark" fontWeight={700} display="block" sx={{ mt: 0.35 }}>
                                Arriving soon — check in when ready
                            </Typography>
                        )}
                    </Box>
                    {!isAppointmentLane && (
                        <Chip
                            label={pri === 'emergency' ? 'ER' : pri === 'urgent' ? 'Urgent' : 'Normal'}
                            size="small"
                            color={PRIORITY_COLOR[pri] || 'default'}
                            variant="outlined"
                            sx={{ fontSize: '0.65rem', height: 20, flexShrink: 0 }}
                        />
                    )}
                </Stack>
                <Stack direction="row" spacing={0.5} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                    {isAppointmentLane && (
                        <Button
                            size="small"
                            variant="contained"
                            color="info"
                            fullWidth
                            onClick={() => onStatusChange(item.queue_id, 'waiting')}
                        >
                            Check in — To Waiting
                        </Button>
                    )}
                    {columnId === 'calling' && (
                        <Button size="small" variant="contained" color="error" fullWidth onClick={() => tryChange('in-consultation')}>
                            Patient Arrived — Call In
                        </Button>
                    )}
                    {columnId === 'in-consultation' && (
                        <Tooltip title={item.bill_submitted ? 'Visit complete' : 'Waiting for doctor to submit bill'}>
                            <span style={{ width: '100%' }}>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    color="success"
                                    fullWidth
                                    disabled={!item.bill_submitted}
                                    onClick={() => tryChange('done')}
                                >
                                    {item.bill_submitted ? 'Complete' : 'Awaiting bill'}
                                </Button>
                            </span>
                        </Tooltip>
                    )}
                    {columnId !== 'done' && columnId !== 'cancelled' && columnId !== 'appointment' && (
                        <Button size="small" color="error" onClick={() => tryChange('cancelled')}>
                            Cancel
                        </Button>
                    )}
                </Stack>
            </CardContent>
        </Card>
    );
}

/** Drag-and-drop OPD queue kanban board */
export default function OpdQueueKanban({
    queue = [],
    upcomingAppointments = [],
    queueDateIso = null,
    onStatusChange,
    doctors = [],
    onSwitchPatient,
    onBlocked,
}) {
    const nowMs = useNow(30000);
    const [dragOverCol, setDragOverCol] = useState(null);
    const [draggingId, setDraggingId] = useState(null);
    const [switchEntry, setSwitchEntry] = useState(null);
    const [switchSaving, setSwitchSaving] = useState(false);

    const byStatus = (status) => {
        if (status === 'appointment') return upcomingAppointments || [];
        return queue.filter((q) => q.status === status);
    };
    const hasCalling = queue.some((q) => q.status === 'calling');

    const handleDrop = (e, targetStatus) => {
        e.preventDefault();
        setDragOverCol(null);
        const id = e.dataTransfer.getData('text/queue-id');
        const from = e.dataTransfer.getData('text/from-status');
        setDraggingId(null);
        if (!id || from === targetStatus) return;

        if (targetStatus === 'appointment') {
            onBlocked?.('Only today’s booked visits appear here. Check them in from the calendar/booking screen.');
            return;
        }

        if (from === 'appointment') {
            if (targetStatus !== 'waiting') {
                onBlocked?.('Check booked patients in by moving them to Waiting only.');
                return;
            }
            onStatusChange?.(id, 'waiting');
            return;
        }

        if (!canTransition(from, targetStatus)) {
            onBlocked?.('Invalid move. Flow: Appointment → Waiting → Call Now → Consultation → Done.');
            return;
        }
        const item = queue.find((q) => q.queue_id === id);
        if (targetStatus === 'done' && item && !item.bill_submitted) {
            onBlocked?.('Doctor must submit the bill before marking Done.');
            return;
        }
        onStatusChange?.(id, targetStatus);
    };

    const handleSwitchConfirm = async (payload) => {
        if (!switchEntry || !onSwitchPatient) return;
        setSwitchSaving(true);
        try {
            await onSwitchPatient(switchEntry.queue_id, payload);
            setSwitchEntry(null);
        } finally {
            setSwitchSaving(false);
        }
    };

    return (
        <>
            <Box
                sx={{
                    display: 'flex',
                    gap: 2,
                    overflowX: 'auto',
                    pb: 1,
                    minHeight: 420,
                    alignItems: 'stretch',
                }}
            >
                {COLUMNS.map((col) => {
                    const items = byStatus(col.id);
                    const isOver = dragOverCol === col.id;
                    const columnBlink = col.blink && items.length > 0;
                    const emptyHint =
                        col.id === 'appointment'
                            ? 'Today’s bookings appear here. Highlight from 10 min before slot time.'
                            : 'Drop patients here';
                    return (
                        <Box
                            key={col.id}
                            className={columnBlink ? 'opd-queue-col-calling' : undefined}
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDragOverCol(col.id);
                            }}
                            onDragLeave={() => setDragOverCol((c) => (c === col.id ? null : c))}
                            onDrop={(e) => handleDrop(e, col.id)}
                            sx={{
                                flex: '1 1 240px',
                                minWidth: 240,
                                maxWidth: 300,
                                display: 'flex',
                                flexDirection: 'column',
                                borderRadius: 2,
                                bgcolor: isOver ? col.bg : 'background.paper',
                                border: 2,
                                borderColor: isOver ? col.color : columnBlink ? 'error.main' : 'divider',
                                transition: 'background-color 0.15s, border-color 0.15s',
                            }}
                        >
                            <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                                <Stack direction="row" alignItems="center" spacing={1}>
                                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: col.color }} />
                                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: col.color, flex: 1 }}>
                                        {col.label}
                                    </Typography>
                                    <Chip label={items.length} size="small" sx={{ fontWeight: 700, minWidth: 28 }} />
                                </Stack>
                                {col.id === 'calling' && items.length > 0 && (
                                    <Typography variant="caption" color="error.main" fontWeight={700} sx={{ mt: 0.5, display: 'block' }}>
                                        Doctor requested — call patient in
                                    </Typography>
                                )}
                                {col.id === 'waiting' && (
                                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                                        Dentist moves patients to Call Next from their dashboard — reception does not advance Waiting → Call Now.
                                    </Typography>
                                )}
                            </Box>
                            <Stack spacing={1.25} sx={{ p: 1.5, flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 280px)' }}>
                                {items.length === 0 ? (
                                    <Typography variant="body2" color="text.disabled" align="center" sx={{ py: 4, px: 0.5 }}>
                                        {emptyHint}
                                    </Typography>
                                ) : (
                                    items.map((q) => (
                                        <Box
                                            key={q.queue_id}
                                            onDragStart={() => setDraggingId(q.queue_id)}
                                            onDragEnd={() => setDraggingId(null)}
                                        >
                                            <QueueCard
                                                item={q}
                                                columnId={col.id}
                                                onStatusChange={onStatusChange}
                                                onBlocked={onBlocked}
                                                onSwitchClick={col.id === 'waiting' ? setSwitchEntry : undefined}
                                                dragging={draggingId === q.queue_id}
                                                hasCallingAlert={hasCalling}
                                                queueDateIso={queueDateIso}
                                                nowMs={nowMs}
                                            />
                                        </Box>
                                    ))
                                )}
                            </Stack>
                        </Box>
                    );
                })}
            </Box>
            <OpdQueueSwitchDialog
                open={!!switchEntry}
                onClose={() => setSwitchEntry(null)}
                entry={switchEntry}
                doctors={doctors}
                onConfirm={handleSwitchConfirm}
                saving={switchSaving}
            />
        </>
    );
}

/** Compact list view for OPD queue */
export function OpdQueueList({
    queue = [],
    upcomingAppointments = [],
    queueDateIso = null,
    onStatusChange,
    doctors = [],
    onSwitchPatient,
    onBlocked,
}) {
    const nowMs = useNow(30000);
    const [switchEntry, setSwitchEntry] = useState(null);
    const [switchSaving, setSwitchSaving] = useState(false);
    const sorted = [...queue].sort((a, b) => (a.token || 0) - (b.token || 0));
    const apptsSorted = [...(upcomingAppointments || [])].sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')));

    const handleSwitchConfirm = async (payload) => {
        if (!switchEntry || !onSwitchPatient) return;
        setSwitchSaving(true);
        try {
            await onSwitchPatient(switchEntry.queue_id, payload);
            setSwitchEntry(null);
        } finally {
            setSwitchSaving(false);
        }
    };

    const emptyOverall = sorted.length === 0 && apptsSorted.length === 0;

    return (
        <>
            <Stack spacing={1}>
                {emptyOverall ? (
                    <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
                        No appointments or queue entries for this day.
                    </Typography>
                ) : (
                    <>
                        {apptsSorted.length > 0 && (
                            <>
                                <Typography variant="subtitle2" color="info.main" fontWeight={700} sx={{ pl: 0.5 }}>
                                    Booked today (Appointment lane)
                                </Typography>
                                {apptsSorted.map((q) => {
                                    const soon = appointmentWithinSoonWindow(queueDateIso, q.start_time, nowMs);
                                    return (
                                        <Card
                                            key={q.queue_id}
                                            variant="outlined"
                                            className={soon ? 'opd-queue-appt-soon-card' : undefined}
                                            sx={{
                                                ...(soon
                                                    ? { transition: 'border-color 0.2s, box-shadow 0.2s' }
                                                    : { transition: 'box-shadow 0.15s' }),
                                            }}
                                        >
                                            <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                                <Stack direction="row" alignItems="center" spacing={2} flexWrap="wrap">
                                                    <Chip
                                                        icon={<EventIcon sx={{ fontSize: '16px !important' }} />}
                                                        label={formatHmString12h(q.start_time) || '—'}
                                                        size="small"
                                                        color={soon ? 'warning' : 'info'}
                                                        sx={{ fontWeight: 700 }}
                                                    />
                                                    <Box sx={{ flex: 1, minWidth: 120 }}>
                                                        <Typography variant="body2" fontWeight={600}>
                                                            {q.patient_name}
                                                        </Typography>
                                                        {q.doctor_name && (
                                                            <Typography variant="caption" color="text.secondary">
                                                                {formatDoctorName(q.doctor_name, { short: true })}
                                                            </Typography>
                                                        )}
                                                        {q.service_name && (
                                                            <Typography variant="caption" color="text.secondary" display="block" noWrap>
                                                                {q.service_name}
                                                            </Typography>
                                                        )}
                                                        {soon && (
                                                            <Typography variant="caption" color="warning.dark" fontWeight={700} display="block">
                                                                Soon — ready to check in
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                    <Chip label="appointment" size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
                                                    <Stack direction="row" spacing={0.5}>
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            color="info"
                                                            onClick={() => onStatusChange(q.queue_id, 'waiting')}
                                                        >
                                                            To Waiting
                                                        </Button>
                                                    </Stack>
                                                </Stack>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </>
                        )}
                        {sorted.length > 0 && (
                            <>
                                {apptsSorted.length > 0 && (
                                    <Typography variant="subtitle2" color="text.secondary" fontWeight={700} sx={{ pl: 0.5, pt: 1 }}>
                                        Queue
                                    </Typography>
                                )}
                                {sorted.map((q) => {
                                    const urgencyWait = q.status === 'waiting' && queue.some((x) => x.status === 'calling');
                                    const listClass =
                                        `${q.status === 'calling' ? 'opd-queue-list-calling' : ''} ${urgencyWait ? 'opd-queue-waiting-urgency' : ''}`.trim();
                                    return (
                                        <Card
                                            key={q.queue_id}
                                            variant="outlined"
                                            className={listClass || undefined}
                                            sx={{
                                                ...(!urgencyWait && q.status !== 'calling'
                                                    ? { transition: 'box-shadow 0.15s', '&:hover': { boxShadow: 2 } }
                                                    : { transition: 'transform 0.15s, border-color 0.15s' }),
                                            }}
                                        >
                                        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                            <Stack direction="row" alignItems="center" spacing={2} flexWrap="wrap">
                                                <Chip label={`#${q.token ?? '—'}`} size="small" color="primary" sx={{ fontWeight: 700 }} />
                                                <Box sx={{ flex: 1, minWidth: 120 }}>
                                                    <Typography variant="body2" fontWeight={600}>{q.patient_name}</Typography>
                                                    {q.doctor_name && (
                                                        <Stack direction="row" alignItems="center" spacing={0.5}>
                                                            <Typography variant="caption" color="text.secondary">
                                                                {formatDoctorName(q.doctor_name, { short: true })}
                                                            </Typography>
                                                            {q.status === 'waiting' && onSwitchPatient && (
                                                                <IconButton size="small" color="warning" onClick={() => setSwitchEntry(q)} aria-label="Switch dentist">
                                                                    <SwapHorizIcon sx={{ fontSize: 16 }} />
                                                                </IconButton>
                                                            )}
                                                        </Stack>
                                                    )}
                                                </Box>
                                                <Chip label={q.status} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
                                                <Stack direction="row" spacing={0.5}>
                                                    {q.status === 'calling' && (
                                                        <Button size="small" color="error" variant="contained" onClick={() => onStatusChange(q.queue_id, 'in-consultation')}>
                                                            Patient Arrived
                                                        </Button>
                                                    )}
                                                    {q.status === 'in-consultation' && (
                                                        <Button size="small" color="success" disabled={!q.bill_submitted} onClick={() => onStatusChange(q.queue_id, 'done')}>
                                                            {q.bill_submitted ? 'Done' : 'Awaiting bill'}
                                                        </Button>
                                                    )}
                                                    {!['done', 'cancelled'].includes(q.status) && (
                                                        <Button size="small" color="error" onClick={() => onStatusChange(q.queue_id, 'cancelled')}>
                                                            Cancel
                                                        </Button>
                                                    )}
                                                </Stack>
                                            </Stack>
                                        </CardContent>
                                    </Card>
                                    );
                                })}
                            </>
                        )}
                    </>
                )}
            </Stack>
            <OpdQueueSwitchDialog
                open={!!switchEntry}
                onClose={() => setSwitchEntry(null)}
                entry={switchEntry}
                doctors={doctors}
                onConfirm={handleSwitchConfirm}
                saving={switchSaving}
            />
        </>
    );
}
