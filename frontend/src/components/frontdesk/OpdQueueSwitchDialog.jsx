import { useState, useEffect } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Typography from '@mui/material/Typography';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { formatDoctorName } from '../../config/dentalDomain';

/** Reassign waiting OPD patient to another dentist (optional emergency bump). */
export default function OpdQueueSwitchDialog({
    open,
    onClose,
    entry,
    doctors = [],
    onConfirm,
    saving = false,
}) {
    const [doctorId, setDoctorId] = useState('');
    const [emergency, setEmergency] = useState(false);

    useEffect(() => {
        if (open && entry) {
            setDoctorId(entry.doctor_id || '');
            setEmergency(entry.priority === 'emergency');
        }
    }, [open, entry]);

    const handleSubmit = () => {
        if (!doctorId) return;
        onConfirm?.({
            doctor_id: doctorId,
            emergency,
        });
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                <SwapHorizIcon color="primary" />
                Switch dentist
            </DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {entry?.patient_name ? (
                        <>Reassign <strong>{entry.patient_name}</strong> (Token #{entry.token ?? entry.token_number})</>
                    ) : (
                        'Reassign patient to another chair'
                    )}
                </Typography>
                <TextField
                    select
                    fullWidth
                    size="small"
                    label="Dentist"
                    value={doctorId}
                    onChange={(e) => setDoctorId(e.target.value)}
                    sx={{ mb: 2 }}
                >
                    {doctors.map((d) => (
                        <MenuItem key={d.id} value={d.id}>
                            {formatDoctorName(d.name || d.full_name, { short: false })}
                        </MenuItem>
                    ))}
                </TextField>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                    Call Now is promoted by the dentist from their dashboard; reception still moves Call Now → Consultation when the patient arrives.
                </Typography>
                <FormControlLabel
                    control={<Checkbox checked={emergency} onChange={(e) => setEmergency(e.target.checked)} color="error" />}
                    label="Emergency — bump to front of queue"
                />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose}>Cancel</Button>
                <Button variant="contained" onClick={handleSubmit} disabled={!doctorId || saving}>
                    {saving ? 'Switching…' : 'Switch & save'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
