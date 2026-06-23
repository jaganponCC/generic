import React, { useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { CLINIC_NAME } from '../../config/dentalDomain';

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const printStyles = `
@media print {
  body * { visibility: hidden; }
  #fd-invoice-print-root, #fd-invoice-print-root * { visibility: visible; }
  #fd-invoice-print-root {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    padding: 16px;
    background: #fff;
  }
  .no-print { display: none !important; }
}
`;

export default function FrontDeskInvoicePreview({ open, onClose, bill, onConfirmPrint }) {
    const printRef = useRef(null);

    if (!bill) return null;

    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const handlePrint = () => {
        onConfirmPrint?.();
        window.print();
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth className="no-print-dialog">
            <style>{printStyles}</style>
            <DialogTitle className="no-print" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                Invoice preview
                <Button size="small" onClick={onClose} startIcon={<CloseIcon />}>Close</Button>
            </DialogTitle>
            <DialogContent dividers sx={{ bgcolor: '#f8fafc' }}>
                <Box
                    id="fd-invoice-print-root"
                    ref={printRef}
                    sx={{
                        bgcolor: '#fff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 2,
                        p: { xs: 2, md: 3 },
                        maxWidth: 720,
                        mx: 'auto',
                    }}
                >
                    <Typography variant="h5" fontWeight={900} color="#0f172a" gutterBottom>
                        {CLINIC_NAME}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        OPD Tax Invoice · {today}
                    </Typography>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                        <Box>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>BILL TO</Typography>
                            <Typography variant="subtitle1" fontWeight={800}>{bill.patient_name}</Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                {bill.patient_display_id || bill.patient_id}
                            </Typography>
                        </Box>
                        <Box sx={{ textAlign: 'right' }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>INVOICE NO.</Typography>
                            <Typography variant="subtitle1" fontWeight={800} sx={{ fontFamily: 'monospace' }}>
                                {bill.invoice_number || bill.bill_id || '—'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">Status: {(bill.status || 'unpaid').toUpperCase()}</Typography>
                        </Box>
                    </Box>

                    <Divider sx={{ mb: 2 }} />

                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 800 }}>Description</TableCell>
                                <TableCell align="center" sx={{ fontWeight: 800 }}>Qty</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 800 }}>Unit</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 800 }}>Amount</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {(bill.line_items || [])
                                .filter(i => !['bed', 'nurse'].includes(i.charge_type))
                                .map((item, idx) => (
                                    <TableRow key={idx}>
                                        <TableCell>
                                            <Typography variant="body2">{item.description}</Typography>
                                            {item.charge_type && (
                                                <Typography variant="caption" color="text.secondary">{item.charge_type}</Typography>
                                            )}
                                        </TableCell>
                                        <TableCell align="center">{item.quantity ?? 1}</TableCell>
                                        <TableCell align="right">{fmt(item.unit_price)}</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 700 }}>{fmt(item.amount)}</TableCell>
                                    </TableRow>
                                ))}
                        </TableBody>
                    </Table>

                    <Box sx={{ mt: 2, pt: 2, borderTop: '2px solid #e2e8f0' }}>
                        {bill.discount > 0 && (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="body2">Discount</Typography>
                                <Typography variant="body2" color="success.main">− {fmt(bill.discount)}</Typography>
                            </Box>
                        )}
                        {bill.paid_amount > 0 && (
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="body2">Paid</Typography>
                                <Typography variant="body2" color="success.main">− {fmt(bill.paid_amount)}</Typography>
                            </Box>
                        )}
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                            <Typography variant="h6" fontWeight={800}>Balance due</Typography>
                            <Typography variant="h6" fontWeight={900} color="primary.main">{fmt(bill.balance)}</Typography>
                        </Box>
                    </Box>

                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
                        Thank you for visiting {CLINIC_NAME}. Please retain this invoice for your records.
                    </Typography>
                </Box>
            </DialogContent>
            <DialogActions className="no-print" sx={{ px: 3, pb: 2, gap: 1 }}>
                <Button onClick={onClose} variant="outlined">Cancel</Button>
                <Button variant="contained" startIcon={<PrintOutlinedIcon />} onClick={handlePrint} sx={{ bgcolor: '#002df3' }}>
                    Confirm & Print
                </Button>
            </DialogActions>
        </Dialog>
    );
}
