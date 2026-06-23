import React, { useState, useEffect } from 'react';
import { API_BASE, getAuthHeaders, formatDate, connectSocket, getRoleAuth, logout as authLogout } from '../utils/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import ProfileModal from '../components/ProfileModal';
import ChatInterface from '../components/ChatInterface';
import AppNotification from '../components/ui/AppNotification';
import StatusChip from '../components/ui/StatusChip';
import RoleChatPanel from '../components/RoleChatPanel';
import DashboardLayout from '../layout/DashboardLayout';
import { jsPDF } from 'jspdf';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import SearchIcon from '@mui/icons-material/Search';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import ScaleOutlinedIcon from '@mui/icons-material/ScaleOutlined';
import StarIcon from '@mui/icons-material/Star';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import InventoryOutlinedIcon from '@mui/icons-material/InventoryOutlined';
import ArticleIcon from '@mui/icons-material/Article';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import TextSnippetOutlinedIcon from '@mui/icons-material/TextSnippetOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import ArrowDownwardOutlinedIcon from '@mui/icons-material/ArrowDownwardOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Grid from '@mui/material/Grid';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';
import Avatar from '@mui/material/Avatar';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputAdornment from '@mui/material/InputAdornment';

import logoImage from '../assets/logo.png';
import procurementImg from '../assets/Img.svg';

// ─── SVG Line Chart ───────────────────────────────────────────────────────────
const LineChart = ({ data = [60000, 58000, 72000, 68000] }) => {
  const W = 600, H = 260, PL = 50, PR = 20, PT = 20, PB = 30;
  const iW = W - PL - PR, iH = H - PT - PB;
  const rawMax = Math.max(...data);
  const rawMin = Math.min(...data);
  const pad = (rawMax - rawMin) * 0.25 || 5000;
  const yMax = rawMax + pad, yMin = rawMin - pad;
  const yRange = yMax - yMin || 1;
  const toX = (i) => PL + (i / (data.length - 1)) * iW;
  const toY = (v) => PT + iH - ((v - yMin) / yRange) * iH;
  const pts = data.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');
  const gridVals = [yMin, yMin + yRange * 0.33, yMin + yRange * 0.66, yMax];
  const fmt = (v) => v >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v);
  const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', minHeight: 250 }}>
      {/* grid lines */}
      {gridVals.map((v, i) => (
        <g key={i}>
          <line x1={PL} y1={toY(v)} x2={W - PR} y2={toY(v)} stroke="#f3f4f6" strokeWidth="1" />
          <text x={PL - 10} y={toY(v) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">{fmt(v)}</text>
        </g>
      ))}
      {/* x-axis labels */}
      {weeks.map((w, i) => (
        <text key={i} x={toX(i)} y={H - 5} textAnchor="middle" fontSize="11" fill="#9ca3af">{w}</text>
      ))}
      {/* line */}
      <polyline points={pts} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {/* dots */}
      {data.map((v, i) => (
        <circle key={i} cx={toX(i)} cy={toY(v)} r="5" fill="#2563eb" stroke="#fff" strokeWidth="2" />
      ))}
    </svg>
  );
};

// ─── Pie Chart ────────────────────────────────────────────────────────
const PieChart = ({ slices, size = 220 }) => {
  const r = size / 2, cx = size / 2, cy = size / 2;
  let cum = -90;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {slices.map((s, idx) => {
        const angle = (s.pct / 100) * 360;
        const s1 = (cum * Math.PI) / 180;
        cum += angle;
        const e1 = (cum * Math.PI) / 180;
        const x1 = cx + r * Math.cos(s1), y1 = cy + r * Math.sin(s1);
        const x2 = cx + r * Math.cos(e1), y2 = cy + r * Math.sin(e1);
        const large = angle > 180 ? 1 : 0;
        return (
          <path key={idx}
            d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
            fill={s.color} />
        );
      })}
    </svg>
  );
};

// ─── Stock Movement Chart ───────────────────────────────────────────────────
const StockMovementChart = () => {
  const W = 600, H = 250, PL = 40, PR = 10, PT = 20, PB = 25;
  const iW = W - PL - PR, iH = H - PT - PB;
  
  const inData = [240, 235, 245, 230, 245, 250, 240];
  const outData = [185, 190, 180, 195, 185, 195, 185];
  const xLabels = ['Oct 17', 'Oct 18', 'Oct 19', 'Oct 20', 'Oct 21', 'Oct 22', 'Oct 23'];
  
  const yMax = 250, yMin = 0;
  const yRange = yMax - yMin;
  
  const toX = (i) => PL + (i / (inData.length - 1)) * iW;
  const toY = (v) => PT + iH - ((v - yMin) / yRange) * iH;
  
  const inPts = inData.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');
  const outPts = outData.map((v, i) => `${toX(i)},${toY(v)}`).join(' ');
  
  const inFill = `${toX(0)},${toY(yMin)} ${inPts} ${toX(inData.length - 1)},${toY(yMin)}`;
  const outFill = `${toX(0)},${toY(yMin)} ${outPts} ${toX(outData.length - 1)},${toY(yMin)}`;

  const gridVals = [0, 50, 100, 150, 200, 250];

  return (
    <Box sx={{ position: 'relative', width: '100%', height: 260 }}>
      {/* Legend */}
      <Box sx={{ position: 'absolute', top: -5, left: 40, display: 'flex', gap: 3, zIndex: 10 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 24, height: 2, bgcolor: '#10b981' }} />
          <Typography sx={{ fontSize: '0.7rem', color: '#4b5563', fontWeight: 600 }}>Stock In</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 24, height: 2, bgcolor: '#ef4444' }} />
          <Typography sx={{ fontSize: '0.7rem', color: '#4b5563', fontWeight: 600 }}>Stock Out</Typography>
        </Box>
      </Box>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', display: 'block' }}>
        {gridVals.map((v, i) => (
          <g key={i}>
            <line x1={PL} y1={toY(v)} x2={W - PR} y2={toY(v)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 10} y={toY(v) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">{v}</text>
          </g>
        ))}
        {/* vertical grid lines & x-axis labels */}
        {xLabels.map((lbl, i) => (
          <g key={`x${i}`}>
            <line x1={toX(i)} y1={PT} x2={toX(i)} y2={PT + iH} stroke="#f3f4f6" strokeWidth="1" />
            <text x={toX(i)} y={H - 5} textAnchor="middle" fontSize="11" fill="#9ca3af">{lbl}</text>
          </g>
        ))}

        <polygon points={inFill} fill="#dcfce7" opacity="0.4" />
        <polyline points={inPts} fill="none" stroke="#10b981" strokeWidth="2" strokeLinejoin="round" />

        <polygon points={outFill} fill="#fee2e2" opacity="0.4" />
        <polyline points={outPts} fill="none" stroke="#ef4444" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </Box>
  );
};

const VendorDashboard = () => {
  const [user, setUser]               = useState(null);
  const [activeTab, setActiveTab]     = useState('dashboard');
  const [orders, setOrders]           = useState([]);
  const [quotations, setQuotations]   = useState([]);
  const [loading, setLoading]         = useState(false);
  const [notification, setNotification] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteForm, setQuoteForm]     = useState({ request_id:'', unit_price:'', total_price:'', delivery_days:7, validity_days:30, notes:'' });
  const [quoteQuantity, setQuoteQuantity] = useState(0);
  const [openRequests, setOpenRequests]   = useState([]);

  useEffect(() => {
    const { user: u } = getRoleAuth('vendor');
    if (u) setUser(u);
    connectSocket('vendor');
    loadData();
    fetchVendorProfile();
  }, []);

  const fetchVendorProfile = async () => {
    try {
      const res  = await fetch(`${API_BASE}/vendor/profile`, { headers: getAuthHeaders('vendor') });
      const data = await res.json();
      if (data.success && data.vendor) setUser(prev => ({ ...prev, ...data.vendor }));
    } catch {}
  };

  const showNotify = (msg, type = 'info') => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  useRealtimeEvents({
    'new_rfq'           : (d) => { showNotify(`New RFQ: ${d.item_name}`, 'info');    loadData(); },
    'new_rfq_broadcast' : ()  => { showNotify('New purchase request posted', 'info'); loadData(); },
    'new_purchase_order': (d) => { showNotify(`New PO: ${d.po_number}`, 'success');  loadData(); },
    'vendor_approved'   : ()  => { showNotify('Your vendor account has been approved!', 'success'); },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const h = getAuthHeaders('vendor');
      const [oRes, qRes, dRes] = await Promise.all([
        fetch(`${API_BASE}/vendor/orders`,     { headers: h }),
        fetch(`${API_BASE}/vendor/quotations`, { headers: h }),
        fetch(`${API_BASE}/vendor/dashboard`,  { headers: h }),
      ]);
      const [oD, qD, dD] = await Promise.all([oRes.json(), qRes.json(), dRes.json()]);
      if (oD.success) setOrders(oD.orders || []);
      if (qD.success) setQuotations(qD.quotations || []);
      if (dD.success) setOpenRequests(dD.open_requests || []);
    } catch {}
    setLoading(false);
  };

  const handleStatusUpdate = async (poId, status) => {
    try {
      const res  = await fetch(`${API_BASE}/vendor/orders/${poId}/status`, { method:'PUT', headers:getAuthHeaders('vendor'), body:JSON.stringify({ status }) });
      const data = await res.json();
      if (data.success) { showNotify(`Order updated to ${status}`, 'success'); loadData(); }
      else showNotify(data.error || 'Update failed', 'error');
    } catch { showNotify('Error updating status', 'error'); }
  };

  const handleSubmitQuotation = async (e) => {
    e.preventDefault();
    try {
      const payload = { request_id:quoteForm.request_id, unit_price:parseFloat(quoteForm.unit_price), total_price:parseFloat(quoteForm.total_price), delivery_days:parseInt(quoteForm.delivery_days)||7, validity_days:parseInt(quoteForm.validity_days)||30, notes:quoteForm.notes||'' };
      const res  = await fetch(`${API_BASE}/vendor/quotations`, { method:'POST', headers:getAuthHeaders('vendor'), body:JSON.stringify(payload) });
      const data = await res.json();
      if (data.success) { showNotify('Quotation submitted!','success'); setShowQuoteModal(false); setQuoteForm({ request_id:'',unit_price:'',total_price:'',delivery_days:7,validity_days:30,notes:'' }); setQuoteQuantity(0); loadData(); }
      else showNotify(data.error || 'Submission failed', 'error');
    } catch { showNotify('Error submitting quotation', 'error'); }
  };

  const handleLogout = () => { authLogout('vendor'); };

  const generateVendorPO = async (poId) => {
    try {
      const res  = await fetch(`${API_BASE}/vendor/orders/${poId}/pdf-data`, { headers: getAuthHeaders('vendor') });
      const data = await res.json();
      if (!data.success) { showNotify(data.error || 'Failed to load PO data', 'error'); return; }
      const { order, vendor } = data;
      const doc = new jsPDF(), pW = doc.internal.pageSize.getWidth(); let y = 20;
      doc.setFontSize(18); doc.setFont('helvetica','bold'); doc.text('PURCHASE ORDER', pW/2, y, { align:'center' }); y+=10;
      doc.setFontSize(10); doc.setFont('helvetica','normal');
      doc.text(`PO Number: ${order.po_id}`, pW/2, y, { align:'center' }); y+=6;
      doc.text(`Date: ${formatDate(order.created_at)}`, pW/2, y, { align:'center' }); y+=12;
      doc.line(14,y,pW-14,y); y+=8;
      doc.setFontSize(13); doc.setFont('helvetica','bold'); doc.text('Vendor Details',14,y); y+=8;
      doc.setFontSize(10); doc.setFont('helvetica','normal');
      doc.text(`Company: ${vendor.company_name}`,14,y); y+=6;
      doc.text(`Contact: ${vendor.contact_person}`,14,y); y+=6;
      doc.text(`Phone: ${vendor.phone}`,14,y); y+=6;
      doc.text(`Email: ${vendor.email}`,14,y); y+=10;
      doc.line(14,y,pW-14,y); y+=8;
      doc.setFontSize(13); doc.setFont('helvetica','bold'); doc.text('Order Items',14,y); y+=8;
      doc.setFontSize(10); doc.setFont('helvetica','bold');
      doc.text('Item',14,y); doc.text('Qty',90,y); doc.text('Unit Price',115,y); doc.text('Total',155,y);
      y+=2; doc.line(14,y,pW-14,y); y+=6; doc.setFont('helvetica','normal');
      (order.items||[]).forEach(item => { doc.text(item.item_name||'',14,y); doc.text(String(item.quantity||''),90,y); doc.text(`Rs.${(item.unit_price||0).toLocaleString()}`,115,y); doc.text(`Rs.${(item.total||0).toLocaleString()}`,155,y); y+=7; });
      y+=2; doc.line(14,y,pW-14,y); y+=6;
      doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.text(`Total: Rs.${(order.total_amount||0).toLocaleString()}`,14,y);
      doc.save(`PO_${order.po_id}.pdf`); showNotify('PO PDF downloaded','success');
    } catch { showNotify('Error generating PDF','error'); }
  };

  const PIE_SLICES = [
    { label:'Consumables', color:'#2563eb', pct:37.1 },
    { label:'Materials',   color:'#06b6d4', pct:23.3 },
    { label:'Equipment',   color:'#10b981', pct:17.5 },
    { label:'Medications', color:'#f59e0b', pct:14.6 },
    { label:'Others',      color:'#64748b', pct:7.5  },
  ];

  const VendorHeader = () => {
    const alertCount = 3;
    const pCount = orders.filter(o => ['created','sent'].includes(o.status)).length || 5;

    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 0, flex: 1 }}>
        {/* Left Section */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <img src={logoImage} alt="Logo" style={{ height: 32 }} />
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontFamily: 'monospace', fontWeight: 600, letterSpacing: '0.05em', lineHeight: 1.2 }}>
              May 20 - 2026,
            </Typography>
            <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontFamily: 'monospace', fontWeight: 600, letterSpacing: '0.05em', lineHeight: 1.2 }}>
              03:08 AM
            </Typography>
          </Box>
          <Box sx={{ height: 24, width: '1px', bgcolor: '#e5e7eb' }} />
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            <Typography sx={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 600, lineHeight: 1.2 }}>Department</Typography>
            <Typography sx={{ fontSize: '0.9rem', color: '#111827', fontWeight: 800, lineHeight: 1.2 }}>Operations & Finance</Typography>
          </Box>
        </Box>

        {/* Right Section */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          {/* Alerts Pill */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: '#f9fafb', px: 2, py: 0.75, borderRadius: 8, border: '1px solid #e5e7eb' }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#ef4444' }}>{alertCount} <span style={{ color: '#4b5563', fontWeight: 600 }}>Low Stock Alerts</span></Typography>
            <Box sx={{ width: '1px', height: 14, bgcolor: '#d1d5db' }} />
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#f59e0b' }}>{pCount} <span style={{ color: '#4b5563', fontWeight: 600 }}>Pending POs</span></Typography>
          </Box>

          {/* Search */}
          <OutlinedInput
            placeholder="Search Records..."
            size="small"
            startAdornment={<InputAdornment position="start"><SearchIcon sx={{ color: '#9ca3af', fontSize: 18 }} /></InputAdornment>}
            sx={{ width: 220, borderRadius: 8, bgcolor: '#f9fafb', '& fieldset': { border: '1px solid #e5e7eb' }, fontSize: '0.8rem', height: 36 }}
          />

          {/* Export Button */}
          <Button variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', textTransform: 'none', borderRadius: 2, px: 2, py: 0.75, fontWeight: 700, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' }, height: 36 }}>
            <ExitToAppIcon sx={{ fontSize: 18, mr: 0.75, transform: 'rotate(180deg)' }} /> Export to Tally
          </Button>

          <Box sx={{ height: 24, width: '1px', bgcolor: '#e5e7eb' }} />

          {/* Profile */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }} onClick={() => setShowProfile(true)}>
            <Box sx={{ textAlign: 'right' }}>
              <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', lineHeight: 1.2 }}>{user?.full_name || 'Priya Sharma'}</Typography>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, lineHeight: 1.2 }}>{user?.role_title || 'Finance Manager'}</Typography>
            </Box>
            <Avatar src="https://i.pravatar.cc/150?img=5" sx={{ width: 40, height: 40 }} />
          </Box>
        </Box>
      </Box>
    );
  };

  const Overview = () => (
    <Box sx={{ display: 'grid', gridTemplateColumns: '320px 1fr 340px', alignItems: 'stretch', minHeight: '100%' }}>
      
      {/* COL 1: INVENTORY & ALERTS */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, bgcolor: '#fff', p: 3, borderRight: '1px solid #e5e7eb' }}>
        {/* Inventory Status Section */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Inventory2OutlinedIcon sx={{ fontSize: 18, color: '#1d4ed8' }} />
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b' }}>
                Inventory Status
              </Typography>
            </Box>
            <Button size="small" onClick={() => setActiveTab('orders')} sx={{ fontSize: '0.75rem', textTransform: 'none', color: '#1d4ed8', p: 0, minWidth: 0, fontWeight: 700 }}>
              View All
            </Button>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
            <Box sx={{ p: 2, borderRadius: 3, border: '1px solid #e5e7eb', bgcolor: '#fff', textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 0.5 }}>Total Items</Typography>
              <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: '#111827' }}>342</Typography>
            </Box>
            <Box sx={{ p: 2, borderRadius: 3, border: '1.5px solid #fca5a5', bgcolor: '#fff1f2', textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#9f1239', fontWeight: 600, mb: 0.5 }}>Low Stock</Typography>
              <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: '#ef4444' }}>18</Typography>
            </Box>
            <Box sx={{ p: 2, borderRadius: 3, border: '1.5px solid #fde68a', bgcolor: '#fffbeb', textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#92400e', fontWeight: 600, mb: 0.5 }}>Reorder Soon</Typography>
              <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: '#f59e0b' }}>24</Typography>
            </Box>
            <Box sx={{ p: 2, borderRadius: 3, border: '1.5px solid #86efac', bgcolor: '#f0fdf4', textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#14532d', fontWeight: 600, mb: 0.5 }}>Well Stocked</Typography>
              <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981' }}>300</Typography>
            </Box>
          </Box>
        </Box>

        {/* Critical Alerts Section */}
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b' }}>
              Critical Alerts
            </Typography>
            <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 800 }}>
              3
            </Box>
          </Box>
          
          <Stack spacing={2}>
            {/* Out of Stock Card */}
            <Box sx={{ bgcolor: '#fff1f2', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
              <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#ef4444' }} />
              <Box sx={{ p: 2, pl: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <WarningAmberIcon sx={{ fontSize: 16, color: '#ef4444' }} />
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: '#b91c1c' }}>Out of Stock</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 600 }}>2h ago</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', mb: 0.5 }}>Composite Resin A2</Typography>
                <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', mb: 2, fontWeight: 500 }}>Last ordered: Sep 28, 2024</Typography>
                <Button fullWidth variant="contained" sx={{ bgcolor: '#ef4444', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, boxShadow: 'none', '&:hover': { bgcolor: '#dc2626', boxShadow: 'none' } }}>
                  Order Now
                </Button>
              </Box>
            </Box>

            {/* Low Stock Card */}
            <Box sx={{ bgcolor: '#fffbeb', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
              <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#f59e0b' }} />
              <Box sx={{ p: 2, pl: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <ErrorOutlineIcon sx={{ fontSize: 16, color: '#f59e0b' }} />
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: '#d97706' }}>Low Stock</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 600 }}>5h ago</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', mb: 0.5 }}>Latex Gloves (Medium)</Typography>
                <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', mb: 0.25, fontWeight: 500 }}>Current: 45 units</Typography>
                <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', mb: 2, fontWeight: 500 }}>Reorder at: 50 units</Typography>
                <Button fullWidth variant="contained" sx={{ bgcolor: '#f59e0b', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, boxShadow: 'none', '&:hover': { bgcolor: '#d97706', boxShadow: 'none' } }}>
                  Reorder
                </Button>
              </Box>
            </Box>

            {/* Expiring Soon Card */}
            <Box sx={{ bgcolor: '#fffbeb', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
              <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#f59e0b' }} />
              <Box sx={{ p: 2, pl: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <AccessTimeIcon sx={{ fontSize: 16, color: '#f59e0b' }} />
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, color: '#111827' }}>Expiring Soon</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 600 }}>1d ago</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', mb: 0.5 }}>Local Anesthetic</Typography>
                <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', mb: 2, fontWeight: 500 }}>Expires: Nov 15, 2024</Typography>
                <Button fullWidth variant="outlined" sx={{ color: '#111827', borderColor: '#e5e7eb', bgcolor: '#f9fafb', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, '&:hover': { bgcolor: '#f3f4f6', borderColor: '#d1d5db' } }}>
                  Mark for Disposal
                </Button>
              </Box>
            </Box>
          </Stack>
        </Box>

        {/* Filter By Category Section */}
        <Box>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b', mb: 2 }}>
            Filter by Category
          </Typography>
          <Stack spacing={1.5}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: '#1d4ed8', borderRadius: 3, p: 1.5, px: 2, cursor: 'pointer' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <MedicalServicesOutlinedIcon sx={{ color: '#fff', fontSize: 18 }} />
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>All Items</Typography>
              </Box>
              <Box sx={{ bgcolor: '#3b82f6', color: '#fff', fontSize: '0.7rem', fontWeight: 700, px: 1.5, py: 0.4, borderRadius: 3 }}>
                342
              </Box>
            </Box>

            {[
              { label: 'Consumables', icon: <AutoFixHighOutlinedIcon sx={{ fontSize: 18, color: '#374151' }} />, count: 156 },
              { label: 'Materials', icon: <WaterDropOutlinedIcon sx={{ fontSize: 18, color: '#374151' }} />, count: 89 },
              { label: 'Equipment', icon: <Inventory2OutlinedIcon sx={{ fontSize: 18, color: '#374151' }} />, count: 42 },
              { label: 'Medications', icon: <MedicationOutlinedIcon sx={{ fontSize: 18, color: '#374151' }} />, count: 55 },
            ].map((f, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: '#fff', border: '1px solid #e5e7eb', borderRadius: 3, p: 1.5, px: 2, cursor: 'pointer', '&:hover': { bgcolor: '#f9fafb' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {f.icon}
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: '#111827' }}>{f.label}</Typography>
                </Box>
                <Box sx={{ bgcolor: '#f3f4f6', color: '#374151', fontSize: '0.7rem', fontWeight: 700, px: 1.5, py: 0.4, borderRadius: 3 }}>
                  {f.count}
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>

        {/* Quick Stock Check Section */}
        <Box>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b', mb: 2 }}>
            Quick Stock Check
          </Typography>
          <Box sx={{ bgcolor: '#e0f2fe', borderRadius: 3, p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, border: '1px solid #bae6fd' }}>
            <Box sx={{ width: 48, height: 48, borderRadius: '50%', bgcolor: '#bae6fd', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <QrCodeScannerOutlinedIcon sx={{ color: '#0284c7', fontSize: 24 }} />
            </Box>
            <OutlinedInput 
              placeholder="Scan or enter barcode..." 
              size="small"
              fullWidth
              sx={{ borderRadius: 2, bgcolor: '#fff', '& fieldset': { border: 'none' }, fontSize: '0.8rem', textAlign: 'center' }} 
              inputProps={{ style: { textAlign: 'center' } }}
            />
            <Button fullWidth variant="contained" startIcon={<SearchIcon />} sx={{ bgcolor: '#0ea5e9', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, boxShadow: 'none', '&:hover': { bgcolor: '#0284c7', boxShadow: 'none' } }}>
              Validate Stock
            </Button>
          </Box>
        </Box>
      </Box>

      {/* COL 2: MIDDLE COLUMN */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3, bgcolor: '#f4f5f7' }}>
        {/* Procurement Analytics */}
        <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <img src={procurementImg} alt="Procurement Analytics" style={{ height: 28, width: 'auto' }} />
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>Procurement Analytics</Typography>
          </Box>
          <Button variant="outlined" size="small" sx={{ color: '#111827', borderColor: '#e5e7eb', bgcolor: '#f9fafb', textTransform: 'none', fontWeight: 700, fontSize: '0.8rem', borderRadius: 2, px: 2, py: 0.5 }}>
            Last 30 Days
          </Button>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 5 }}>
          {/* Total Spend */}
          <Box sx={{ bgcolor: '#fafafa', p: 2, borderRadius: 3, border: '1px solid #f3f4f6' }}>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 500, mb: 1 }}>Total Spend</Typography>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', mb: 0.5, lineHeight: 1.1 }}>₹2.4L</Typography>
            <Typography sx={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>↓ 8% vs last month</Typography>
          </Box>
          {/* Orders Placed */}
          <Box sx={{ bgcolor: '#fafafa', p: 2, borderRadius: 3, border: '1px solid #f3f4f6' }}>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 500, mb: 1 }}>Orders Placed</Typography>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', mb: 0.5, lineHeight: 1.1 }}>47</Typography>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 600 }}>— Same as last month</Typography>
          </Box>
          {/* Avg Delivery */}
          <Box sx={{ bgcolor: '#fafafa', p: 2, borderRadius: 3, border: '1px solid #f3f4f6' }}>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 500, mb: 1 }}>Avg Delivery</Typography>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', mb: 0.5, lineHeight: 1.1 }}>4.2d</Typography>
            <Typography sx={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>↓ 0.3d faster</Typography>
          </Box>
          {/* Cost Savings */}
          <Box sx={{ bgcolor: '#fafafa', p: 2, borderRadius: 3, border: '1px solid #f3f4f6' }}>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 500, mb: 1 }}>Cost Savings</Typography>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', mb: 0.5, lineHeight: 1.1 }}>₹18K</Typography>
            <Typography sx={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>↑ 12% increase</Typography>
          </Box>
        </Box>

        <Box sx={{ flex: 1, minHeight: 280 }}>
          <LineChart data={[65000, 58000, 72000, 68000]} />
        </Box>
      </Box>

      {/* Price Comparison Tool Section */}
      <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <ScaleOutlinedIcon sx={{ color: '#0ea5e9', fontSize: 22 }} />
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>Price Comparison Tool</Typography>
          </Box>
          <Button size="small" startIcon={<SmartToyOutlinedIcon sx={{ fontSize: 16 }} />} sx={{ bgcolor: '#e0f2fe', color: '#0284c7', textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 2, px: 2, py: 0.6, '&:hover': { bgcolor: '#bae6fd' } }}>
            Run Price Bot
          </Button>
        </Box>

        <Box sx={{ display: 'flex', gap: 2, mb: 4 }}>
          <OutlinedInput 
            placeholder="Search item name or SKU..." 
            size="small"
            fullWidth
            sx={{ borderRadius: 2, bgcolor: '#fff', '& fieldset': { borderColor: '#e5e7eb' }, fontSize: '0.85rem' }} 
          />
          <Button variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', borderRadius: 2, fontWeight: 700, textTransform: 'none', px: 4, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' } }}>
            Search
          </Button>
        </Box>

        <Box sx={{ bgcolor: '#fafafa', borderRadius: 3, border: '1px solid #f3f4f6', p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
            <Box>
              <Typography sx={{ fontSize: '0.95rem', fontWeight: 800, color: '#111827', mb: 0.25 }}>Composite Resin A2 - 4g Syringe</Typography>
              <Typography sx={{ fontSize: '0.75rem', color: '#6b7280' }}>SKU: CR-A2-4G</Typography>
            </Box>
            <Box sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontSize: '0.7rem', fontWeight: 700, px: 1.5, py: 0.5, borderRadius: 4 }}>
              Best Price
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, mb: 3 }}>
            {/* MedSupply India */}
            <Box sx={{ bgcolor: '#f0fdf4', p: 2, borderRadius: 2, border: '1.5px solid #bbf7d0' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 1 }}>MedSupply India</Typography>
              <Typography sx={{ fontSize: '1.3rem', fontWeight: 800, color: '#16a34a', mb: 1 }}>₹485</Typography>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 500 }}>Delivery: 2 days</Typography>
            </Box>
            {/* DentalPro */}
            <Box sx={{ bgcolor: '#fff', p: 2, borderRadius: 2, border: '1px solid #e5e7eb' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 1 }}>DentalPro</Typography>
              <Typography sx={{ fontSize: '1.3rem', fontWeight: 800, color: '#111827', mb: 1 }}>₹520</Typography>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 500 }}>Delivery: 3 days</Typography>
            </Box>
            {/* QuickMed */}
            <Box sx={{ bgcolor: '#fff', p: 2, borderRadius: 2, border: '1px solid #e5e7eb' }}>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 1 }}>QuickMed</Typography>
              <Typography sx={{ fontSize: '1.3rem', fontWeight: 800, color: '#111827', mb: 1 }}>₹545</Typography>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 500 }}>Delivery: 5 days</Typography>
            </Box>
          </Box>

          <Button fullWidth variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 1, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' } }}>
            Bulk Order (10+ units)
          </Button>
        </Box>
      </Box>

      {/* Supplier Scorecard Section */}
      <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <StarIcon sx={{ color: '#f59e0b', fontSize: 24 }} />
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>Supplier Scorecard</Typography>
          </Box>
          <Button size="small" sx={{ color: '#1d4ed8', textTransform: 'none', fontWeight: 700, fontSize: '0.8rem', p: 0, minWidth: 0 }}>
            View Full Report
          </Button>
        </Box>

        <TableContainer sx={{ '& th': { borderBottom: '1px solid #f3f4f6', py: 1.5, px: 1 }, '& td': { borderBottom: '1px solid #f3f4f6', py: 1.5, px: 1 } }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Supplier</TableCell>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Rating</TableCell>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>On-Time %</TableCell>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Quality</TableCell>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Total Orders</TableCell>
                <TableCell sx={{ fontSize: '0.65rem', fontWeight: 800, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {/* Row 1 */}
              <TableRow sx={{ '&:last-child td': { border: 0 } }}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <BusinessOutlinedIcon sx={{ color: '#4f46e5', fontSize: 20 }} />
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>MedSupply India</Typography>
                      <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Premium Tier</Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                    <StarIcon sx={{ color: '#f59e0b', fontSize: 14 }} />
                    <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>4.8</Typography>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>96%</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>A+</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>142</Typography>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Button size="small" sx={{ color: '#1d4ed8', textTransform: 'none', fontWeight: 800, fontSize: '0.75rem', minWidth: 0 }}>Order</Button>
                </TableCell>
              </TableRow>
              {/* Row 2 */}
              <TableRow sx={{ '&:last-child td': { border: 0 } }}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <LocalShippingOutlinedIcon sx={{ color: '#0ea5e9', fontSize: 20 }} />
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>DentalPro Distributors</Typography>
                      <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Standard</Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                    <StarIcon sx={{ color: '#f59e0b', fontSize: 14 }} />
                    <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>4.5</Typography>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#fef3c7', color: '#d97706', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>89%</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>A</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>87</Typography>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Button size="small" sx={{ color: '#1d4ed8', textTransform: 'none', fontWeight: 800, fontSize: '0.75rem', minWidth: 0 }}>Order</Button>
                </TableCell>
              </TableRow>
              {/* Row 3 */}
              <TableRow sx={{ '&:last-child td': { border: 0 } }}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <InventoryOutlinedIcon sx={{ color: '#6b7280', fontSize: 20 }} />
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>QuickMed Solutions</Typography>
                      <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Budget</Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                    <StarIcon sx={{ color: '#f59e0b', fontSize: 14 }} />
                    <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>4.1</Typography>
                  </Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#fee2e2', color: '#ef4444', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>78%</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Box sx={{ bgcolor: '#fef3c7', color: '#d97706', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4, display: 'inline-block' }}>B+</Box>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Typography sx={{ fontWeight: 800, color: '#111827', fontSize: '0.8rem' }}>53</Typography>
                </TableCell>
                <TableCell sx={{ textAlign: 'center' }}>
                  <Button size="small" sx={{ color: '#1d4ed8', textTransform: 'none', fontWeight: 800, fontSize: '0.75rem', minWidth: 0 }}>Order</Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Pending Purchase Orders Section */}
      <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <ArticleIcon sx={{ color: '#f59e0b', fontSize: 24 }} />
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>Pending Purchase Orders</Typography>
          </Box>
          <Button size="small" variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 2, px: 2, py: 0.6, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' } }}>
            + Create New PO
          </Button>
        </Box>

        <Stack spacing={2}>
          {/* PO Card 1 */}
          <Box sx={{ bgcolor: '#fffbeb', borderRadius: 3, overflow: 'hidden', position: 'relative', border: '1px solid #fef3c7' }}>
            <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#f59e0b' }} />
            <Box sx={{ p: 2.5, pl: 3.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
                    <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>PO-2024-0847</Typography>
                    <Box sx={{ bgcolor: '#fef3c7', color: '#d97706', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4 }}>Pending Approval</Box>
                  </Box>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>MedSupply India</Typography>
                </Box>
                <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>₹24,500</Typography>
              </Box>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 2 }}>
                12 items • Created: Oct 22, 2024
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button fullWidth variant="contained" sx={{ bgcolor: '#10b981', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, boxShadow: 'none', '&:hover': { bgcolor: '#059669', boxShadow: 'none' } }}>
                  Approve
                </Button>
                <Button fullWidth variant="outlined" sx={{ bgcolor: '#fff', color: '#111827', borderColor: '#e5e7eb', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, '&:hover': { bgcolor: '#f9fafb', borderColor: '#d1d5db' } }}>
                  Review
                </Button>
              </Box>
            </Box>
          </Box>
          
          {/* PO Card 2 */}
          <Box sx={{ bgcolor: '#f0f9ff', borderRadius: 3, overflow: 'hidden', position: 'relative', border: '1px solid #e0f2fe' }}>
            <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#0ea5e9' }} />
            <Box sx={{ p: 2.5, pl: 3.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
                    <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>PO-2024-0846</Typography>
                    <Box sx={{ bgcolor: '#e0f2fe', color: '#0284c7', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4 }}>In Transit</Box>
                  </Box>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>DentalPro Distributors</Typography>
                </Box>
                <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>₹18,200</Typography>
              </Box>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 2 }}>
                8 items • ETA: Oct 26, 2024
              </Typography>
              <Box sx={{ bgcolor: '#e0f2fe', borderRadius: 2, p: 1.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Delivery Progress</Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: '#0284c7', fontWeight: 800 }}>Day 3/5</Typography>
                </Box>
                <Box sx={{ width: '100%', height: 6, bgcolor: '#bae6fd', borderRadius: 3, overflow: 'hidden' }}>
                  <Box sx={{ width: '60%', height: '100%', bgcolor: '#0ea5e9' }} />
                </Box>
              </Box>
            </Box>
          </Box>

          {/* PO Card 3 */}
          <Box sx={{ bgcolor: '#fff', borderRadius: 3, overflow: 'hidden', position: 'relative', border: '1px solid #e5e7eb' }}>
            <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: '#9ca3af' }} />
            <Box sx={{ p: 2.5, pl: 3.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
                    <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>PO-2024-0845</Typography>
                    <Box sx={{ bgcolor: '#f3f4f6', color: '#4b5563', fontSize: '0.65rem', fontWeight: 700, px: 1, py: 0.3, borderRadius: 4 }}>Draft</Box>
                  </Box>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>QuickMed Solutions</Typography>
                </Box>
                <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>₹9,850</Typography>
              </Box>
              <Typography sx={{ fontSize: '0.7rem', color: '#6b7280', fontWeight: 600, mb: 2 }}>
                5 items • Last edited: Oct 23, 2024
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button fullWidth variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' } }}>
                  Complete & Submit
                </Button>
                <Button fullWidth variant="outlined" sx={{ bgcolor: '#fff', color: '#111827', borderColor: '#e5e7eb', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, '&:hover': { bgcolor: '#f9fafb', borderColor: '#d1d5db' } }}>
                  Edit
                </Button>
              </Box>
            </Box>
          </Box>
        </Stack>
      </Box>

      {/* Stock Movement Trends Section */}
      <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <ShowChartIcon sx={{ color: '#1d4ed8', fontSize: 24 }} />
            <Typography sx={{ fontSize: '1.2rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>Stock Movement Trends</Typography>
          </Box>
          <Button size="small" variant="outlined" sx={{ color: '#111827', borderColor: '#e5e7eb', bgcolor: '#f9fafb', textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 2, px: 2, py: 0.5 }}>
            Last 7 Days
          </Button>
        </Box>
        <StockMovementChart />
      </Box>

      </Box>

      {/* COL 3: BUDGET OVERVIEW */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, bgcolor: '#fff', p: 2, borderLeft: '1px solid #e5e7eb', overflowY: 'auto' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b' }}>
            Budget Overview
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600 }}>May 2026</Typography>
        </Box>

        <Box sx={{ bgcolor: '#fff', borderRadius: 4, border: '1px solid #e5e7eb', p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', mb: 1.5 }}>
            <Box>
              <Typography sx={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, mb: 0.5 }}>Monthly Budget</Typography>
              <Typography sx={{ fontSize: '1.8rem', fontWeight: 800, color: '#111827', lineHeight: 1 }}>₹3.5L</Typography>
            </Box>
            <Box sx={{ textAlign: 'right' }}>
              <Typography sx={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600, mb: 0.5 }}>Spent</Typography>
              <Typography sx={{ fontSize: '1.8rem', fontWeight: 800, color: '#f59e0b', lineHeight: 1 }}>₹2.4L</Typography>
            </Box>
          </Box>

          <Box sx={{ height: 12, borderRadius: 6, bgcolor: '#e5e7eb', mb: 1.5, position: 'relative', overflow: 'hidden' }}>
            <Box sx={{ position: 'absolute', top: 0, left: 0, height: '100%', width: '68%', background: 'linear-gradient(90deg, #10b981 0%, #f59e0b 80%, #ef4444 100%)', borderRadius: 6 }} />
          </Box>
          <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', textAlign: 'center', mb: 2, fontWeight: 500 }}>
            68% utilized • ₹1.1L remaining
          </Typography>

          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <PieChart slices={PIE_SLICES} size={160} />
          </Box>

          <Stack spacing={1.5}>
            {PIE_SLICES.map((s,i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: s.color }} />
                  <Typography sx={{ fontSize: '0.85rem', color: '#374151', fontWeight: 600, fontFamily: 'monospace' }}>{s.label}</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: s.color, fontFamily: 'monospace' }}>{s.pct}%</Typography>
              </Box>
            ))}
          </Stack>
        </Box>

        <Box sx={{ borderTop: '1px solid #e5e7eb', pt: 2 }}>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b', mb: 2 }}>
            Quick Expense Log
          </Typography>
          <Stack spacing={1.5}>
            <Grid container spacing={1.5}>
              <Grid size={6}>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#6b7280', mb: 0.5 }}>Date</Typography>
                <OutlinedInput size="small" fullWidth defaultValue="10/24/2024" sx={{ borderRadius: 1.5, bgcolor: '#fff', fontSize: '0.8rem', height: 32 }} />
              </Grid>
              <Grid size={6}>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#6b7280', mb: 0.5 }}>Category</Typography>
                <OutlinedInput size="small" fullWidth placeholder="Select..." sx={{ borderRadius: 1.5, bgcolor: '#fff', fontSize: '0.8rem', height: 32 }} />
              </Grid>
              <Grid size={6}>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#6b7280', mb: 0.5 }}>Amount (₹)</Typography>
                <OutlinedInput size="small" fullWidth placeholder="0.00" sx={{ borderRadius: 1.5, bgcolor: '#fff', fontSize: '0.8rem', height: 32 }} />
              </Grid>
              <Grid size={6}>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: '#6b7280', mb: 0.5 }}>Vendor</Typography>
                <OutlinedInput size="small" fullWidth placeholder="Name" sx={{ borderRadius: 1.5, bgcolor: '#fff', fontSize: '0.8rem', height: 32 }} />
              </Grid>
            </Grid>
            <Button variant="outlined" startIcon={<CloudUploadOutlinedIcon sx={{ fontSize: 16 }} />} sx={{ textTransform: 'none', borderRadius: 1.5, fontSize: '0.75rem', py: 0.5, borderColor: '#e5e7eb', color: '#6b7280', borderStyle: 'dashed' }}>
              Upload Receipt (Optional)
            </Button>
            <Button fullWidth variant="contained" sx={{ bgcolor: '#1d4ed8', color: '#fff', textTransform: 'none', borderRadius: 1.5, fontWeight: 700, py: 0.5, boxShadow: 'none', '&:hover': { bgcolor: '#1e40af', boxShadow: 'none' }, fontSize: '0.8rem' }}>
              Log Expense
            </Button>
          </Stack>
        </Box>

        {/* Tally Export Section */}
        <Box>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b', mb: 2 }}>
            Tally Export
          </Typography>
          <Box sx={{ bgcolor: '#0528FC08', borderRadius: 3, border: '1.5px solid #0528FC40', p: 3, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box sx={{ width: 64, height: 64, borderRadius: '50%', bgcolor: '#0528FC33', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
              <ExitToAppIcon sx={{ color: '#0528FC', fontSize: 32, transform: 'rotate(180deg)' }} />
            </Box>
            <Typography sx={{ fontSize: '1rem', fontWeight: 800, color: '#111827', mb: 0.5 }}>Export Financial Data</Typography>
            <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 600, mb: 3 }}>Last export: Oct 20, 2024</Typography>

            <Stack spacing={1.5} sx={{ width: '100%' }}>
              <Button fullWidth variant="contained" startIcon={<TableChartOutlinedIcon />} sx={{ bgcolor: '#10b981', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 1, boxShadow: 'none', '&:hover': { bgcolor: '#059669', boxShadow: 'none' } }}>
                Excel Format
              </Button>
              <Button fullWidth variant="contained" startIcon={<TextSnippetOutlinedIcon />} sx={{ bgcolor: '#0528FC', color: '#fff', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 1, boxShadow: 'none', '&:hover': { bgcolor: '#041ebf', boxShadow: 'none' } }}>
                CSV Format
              </Button>
              <Button fullWidth variant="contained" startIcon={<ArticleIcon sx={{ color: '#111827' }} />} sx={{ bgcolor: '#f5a623', color: '#111827', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 1, boxShadow: 'none', '&:hover': { bgcolor: '#e59613', boxShadow: 'none' } }}>
                Tally XML
              </Button>
            </Stack>
          </Box>
        </Box>

        {/* Tax & Compliance Section */}
        <Box sx={{ mt: 3 }}>
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b', mb: 2 }}>
            Tax & Compliance
          </Typography>
          <Box sx={{ bgcolor: '#fafafa', borderRadius: 4, border: '1px solid #e5e7eb', p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
              <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ReceiptLongOutlinedIcon sx={{ color: '#16a34a', fontSize: 16 }} />
              </Box>
              <Box>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 800, color: '#111827' }}>GST Summary</Typography>
                <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Oct 2024</Typography>
              </Box>
            </Box>

            <Stack spacing={2} sx={{ mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 600 }}>Input Tax Credit</Typography>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>₹43,200</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.75rem', color: '#6b7280', fontWeight: 600 }}>Output Tax</Typography>
                <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: '#111827', fontFamily: 'monospace' }}>₹38,500</Typography>
              </Box>
            </Stack>

            <Box sx={{ borderTop: '1px dashed #d1d5db', pt: 2, pb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ fontSize: '0.8rem', color: '#111827', fontWeight: 800 }}>Net Payable</Typography>
              <Typography sx={{ fontSize: '0.9rem', fontWeight: 800, color: '#ef4444', fontFamily: 'monospace' }}>₹4,700</Typography>
            </Box>

            <Button fullWidth variant="outlined" sx={{ bgcolor: '#fff', color: '#1d4ed8', borderColor: '#e5e7eb', textTransform: 'none', borderRadius: 2, fontWeight: 700, py: 0.8, '&:hover': { bgcolor: '#f9fafb', borderColor: '#d1d5db' } }}>
              Generate Tax Report
            </Button>
          </Box>
        </Box>

        {/* Upcoming Deadline Section */}
        <Box sx={{ mt: 2, bgcolor: '#fffdf6', borderRadius: 3, border: '1px solid #fef08a', p: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
            <CalendarMonthOutlinedIcon sx={{ color: '#f59e0b', fontSize: 18 }} />
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 800, color: '#111827' }}>Upcoming Deadline</Typography>
          </Box>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 800, color: '#111827', mb: 0.25 }}>GST Filing - Oct 2024</Typography>
          <Typography sx={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 600 }}>Due: Nov 20, 2024 (27 days)</Typography>
        </Box>

        {/* Recent Transactions Section */}
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#1e293b' }}>
              Recent Transactions
            </Typography>
            <Button size="small" sx={{ color: '#1d4ed8', textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', p: 0, minWidth: 0 }}>
              View All
            </Button>
          </Box>

          <Stack spacing={1}>
            {[
              { vendor: 'MedSupply India', sub: 'PO-2024-0842 • Oct 23', amount: '-₹12,400', isPositive: false, isRefund: false },
              { vendor: 'DentalPro', sub: 'PO-2024-0841 • Oct 22', amount: '-₹8,750', isPositive: false, isRefund: false },
              { vendor: 'Refund - QuickMed', sub: 'Damaged • Oct 21', amount: '+₹2,100', isPositive: true, isRefund: true },
              { vendor: 'Utility Payment', sub: 'Electricity • Oct 20', amount: '-₹4,200', isPositive: false, isRefund: false },
            ].map((t, i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: '#fafafa', border: '1px solid #e5e7eb', borderRadius: 2, p: 1, px: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: t.isPositive ? '#dcfce7' : '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {t.isRefund ? <RefreshOutlinedIcon sx={{ color: '#16a34a', fontSize: 12 }} /> : <ArrowDownwardOutlinedIcon sx={{ color: '#ef4444', fontSize: 12 }} />}
                  </Box>
                  <Box>
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#111827' }}>{t.vendor}</Typography>
                    {t.sub && <Typography sx={{ fontSize: '0.6rem', color: '#6b7280', fontWeight: 600 }}>{t.sub}</Typography>}
                  </Box>
                </Box>
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 800, color: t.isPositive ? '#16a34a' : '#ef4444', fontFamily: 'monospace' }}>
                  {t.amount}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>

      </Box>
    </Box>
  );

  const sidebarGroups = [
    {
      label: 'Vendor Portal',
      items: [
        { id: 'dashboard', icon: <DashboardOutlinedIcon fontSize="small" />, label: 'Overview' },
        { id: 'orders', icon: <Inventory2OutlinedIcon fontSize="small" />, label: 'Purchase Orders' },
      ]
    }
  ];

  return (
    <DashboardLayout
      title="Vendor Portal"
      sidebarGroups={sidebarGroups}
      activeView={activeTab}
      onViewChange={setActiveTab}
      user={{ ...user, role: 'vendor' }}
      onLogout={handleLogout}
      onProfileClick={() => setShowProfile(true)}
      disablePadding={true}
      hideSidebar={false}
      customHeaderContent={<VendorHeader />}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#f4f5f7', overflow: 'hidden' }}>
        <Box sx={{ flex: 1, overflow: 'auto', p: 0 }}>
          {loading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={32} /></Box>}
          
          {activeTab === 'dashboard' && !loading && <Overview />}
          
          {activeTab === 'orders' && (
            <Stack spacing={3} sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6" fontWeight={700}>Purchase Orders</Typography>
              </Box>
              <TableContainer component={Paper} variant="outlined">
                <Table>
                  <TableHead><TableRow>
                    <TableCell>PO #</TableCell><TableCell>Item</TableCell><TableCell>Qty</TableCell><TableCell>Status</TableCell><TableCell>Actions</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {orders.map(o => (
                      <TableRow key={o.po_id} hover>
                        <TableCell sx={{ fontFamily:'monospace', fontSize:'0.8rem' }}>{o.po_id}</TableCell>
                        <TableCell>{o.items[0]?.item_name}</TableCell>
                        <TableCell>{o.items[0]?.quantity}</TableCell>
                        <TableCell><StatusChip status={o.status} /></TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1}>
                            {(o.status==='created'||o.status==='sent') && <Button size="small" variant="contained" onClick={() => handleStatusUpdate(o.po_id,'acknowledged')}>Acknowledge</Button>}
                            {o.status==='acknowledged' && <Button size="small" variant="contained" color="secondary" onClick={() => handleStatusUpdate(o.po_id,'shipped')}>Ship</Button>}
                            {o.status==='shipped' && <Button size="small" variant="contained" color="success" onClick={() => handleStatusUpdate(o.po_id,'delivered')}>Mark Delivered</Button>}
                            <Button size="small" variant="outlined" startIcon={<DownloadOutlinedIcon fontSize="small" />} onClick={() => generateVendorPO(o.po_id)}>PO</Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                    {orders.length===0 && <TableRow><TableCell colSpan={5} align="center" sx={{ py:6 }}><Typography color="text.secondary">No orders found.</Typography></TableCell></TableRow>}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          )}
        </Box>

        {/* Quote Modal */}
        <Dialog open={showQuoteModal} onClose={() => setShowQuoteModal(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight:700 }}>Submit Quotation</DialogTitle>
          <DialogContent>
            <Box component="form" id="quote-form" onSubmit={handleSubmitQuotation} sx={{ display:'flex', flexDirection:'column', gap:2, pt:1 }}>
              <TextField label="Unit Price (₹)" type="number" inputProps={{ step:'0.01' }} required value={quoteForm.unit_price}
                onChange={e => { const up=e.target.value; const tot=quoteQuantity>0?(parseFloat(up)*quoteQuantity).toFixed(2):''; setQuoteForm({ ...quoteForm, unit_price:up, total_price:tot }); }} />
              <TextField label={`Total Price (₹) — Qty: ${quoteQuantity}`} type="number" inputProps={{ step:'0.01' }} required value={quoteForm.total_price}
                onChange={e => setQuoteForm({ ...quoteForm, total_price:e.target.value })} />
              <Grid container spacing={2}>
                <Grid size={6}><TextField label="Delivery Days" type="number" required fullWidth value={quoteForm.delivery_days} onChange={e => setQuoteForm({ ...quoteForm, delivery_days:e.target.value })} /></Grid>
                <Grid size={6}><TextField label="Validity Days"  type="number" required fullWidth value={quoteForm.validity_days}  onChange={e => setQuoteForm({ ...quoteForm, validity_days:e.target.value })} /></Grid>
              </Grid>
              <TextField label="Notes (optional)" value={quoteForm.notes} onChange={e => setQuoteForm({ ...quoteForm, notes:e.target.value })} placeholder="e.g. Premium quality, bulk discount" />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px:3, pb:2 }}>
            <Button onClick={() => setShowQuoteModal(false)}>Cancel</Button>
            <Button type="submit" form="quote-form" variant="contained">Submit</Button>
          </DialogActions>
        </Dialog>

        <AppNotification open={!!notification} message={notification?.message||''} type={notification?.type} onClose={() => setNotification(null)} />
        <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} user={{ ...user, role:'vendor' }} onUpdate={u => setUser(u)} />
      </Box>
    </DashboardLayout>
  );
};

export default VendorDashboard;
