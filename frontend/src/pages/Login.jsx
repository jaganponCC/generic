import React, { useState, useEffect } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { API_BASE, setRoleAuth, setClinicalWorkspace, isAdminRole, purgeSessionCredentials } from '../utils/api';
import AuthLayout from '../layout/AuthLayout';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import InputAdornment from '@mui/material/InputAdornment';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LoginOutlinedIcon from '@mui/icons-material/LoginOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';

const FALLBACK_DASHBOARD_MAP = {
    head_nurse: '/nurse-dashboard',
    nurse: '/nurse-dashboard',
    patient: '/patient-dashboard',
    doctor: '/doctor-dashboard',
    system_admin: '/admin-dashboard',
    super_admin: '/admin-dashboard',
    vendor: '/vendor-dashboard',
    hospital_manager: '/manager-dashboard',
    lab_technician: '/lab-dashboard',
    lab_incharge: '/lab-dashboard',
    pharmacist: '/pharmacist-dashboard',
    front_desk: '/frontdesk-dashboard',
};

const Login = () => {
    const [dashboardMap, setDashboardMap] = useState(FALLBACK_DASHBOARD_MAP);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [whatsappPhone, setWhatsappPhone] = useState('');
    const [showWhatsApp, setShowWhatsApp] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        fetch(`${API_BASE}/auth/config`)
            .then((r) => r.json())
            .then((data) => {
                if (data.success && data.dashboard_map) {
                    setDashboardMap(data.dashboard_map);
                }
            })
            .catch(() => {});
    }, []);

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            setError('Email and password are required.');
            return;
        }

        setLoading(true);
        setError('');

        const loginUrl = `${API_BASE}/auth/login`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        try {
            const res = await fetch(loginUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), password }),
                signal: controller.signal,
            });

            let data;
            try {
                data = await res.json();
            } catch {
                throw new Error(`Server returned invalid response (${res.status})`);
            }

            if (res.ok && data.success) {
                const role = data.user?.role || '';
                const token = data.token || data.access_token || '';
                if (!token) {
                    setError('Login succeeded but no token was returned. Contact support.');
                    return;
                }
                purgeSessionCredentials();
                setRoleAuth(role, token, data.user);
                if (data.user?.workspaces?.includes('doctor') && isAdminRole(role)) {
                    setClinicalWorkspace('admin');
                }
                let dest = data.dashboard || dashboardMap[role] || '/';
                if (data.user?.workspaces?.includes('doctor') && isAdminRole(role)) {
                    dest = '/admin-dashboard';
                }
                navigate(dest, { replace: true });
            } else {
                setError(data.error || 'Credentials did not match. Please try again.');
            }
        } catch (err) {
            if (err.name === 'AbortError') {
                setError('Request timed out. Start the API with: docker compose up -d backend postgres');
            } else if (err instanceof TypeError) {
                setError(`Login error: ${err.message}. Refresh the page and try again.`);
                console.error('Login handler error:', err);
            } else {
                const onViteDev = typeof window !== 'undefined' && window.location.port === '5173';
                setError(
                    `Unable to reach the server (${loginUrl}). ` +
                    (onViteDev
                        ? 'Run: docker compose up -d backend postgres — then reload this page (Vite proxies /api → port 5000).'
                        : 'Run: docker compose up -d — then open http://127.0.0.1:3001/login (not the Vite dev URL on port 5173).')
                );
            }
        } finally {
            clearTimeout(timeoutId);
            setLoading(false);
        }
    };

    const handleWhatsAppLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`${API_BASE}/auth/patient/whatsapp-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: whatsappPhone }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                purgeSessionCredentials();
                setRoleAuth(data.user.role, data.access_token || data.token, data.user);
                navigate('/patient-dashboard', { replace: true });
            } else {
                setError(data.error || 'No account found for this number.');
            }
        } catch {
            setError('Connection error. Please retry.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title={showWhatsApp ? 'WhatsApp Login' : 'Sign In'}
            subtitle={
                showWhatsApp
                    ? 'Enter your registered WhatsApp number.'
                    : 'Enter your credentials — your workspace opens automatically.'
            }
            footer={
                <Link
                    component={RouterLink}
                    to="/"
                    sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        color: 'text.secondary',
                        fontSize: '0.875rem',
                        textDecoration: 'none',
                        fontWeight: 500,
                        '&:hover': { color: 'primary.main' },
                    }}
                >

                </Link>
            }
        >
            {error && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
                    {error}
                </Alert>
            )}

            {!showWhatsApp ? (
                <>
                    <Box component="form" onSubmit={handleLogin}>
                        <Stack spacing={2}>
                            <TextField
                                fullWidth
                                required
                                label="Email Address"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <EmailOutlinedIcon fontSize="small" color="disabled" />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                            <TextField
                                fullWidth
                                required
                                label="Password"
                                type="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <LockOutlinedIcon fontSize="small" color="disabled" />
                                        </InputAdornment>
                                    ),
                                }}
                            />
                            <Button
                                fullWidth
                                type="submit"
                                variant="contained"
                                size="large"
                                disabled={loading}
                                startIcon={!loading && <LoginOutlinedIcon />}
                            >
                                {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign in'}
                            </Button>
                        </Stack>
                    </Box>

                    <Divider sx={{ my: 2.5 }}>or</Divider>

                    <Button
                        fullWidth
                        variant="outlined"
                        size="large"
                        onClick={() => {
                            setShowWhatsApp(true);
                            setError('');
                        }}
                        startIcon={<WhatsAppIcon sx={{ color: '#25D366' }} />}
                        sx={{
                            borderColor: 'divider',
                            '&:hover': { borderColor: '#25D366', bgcolor: 'success.lighter' },
                        }}
                    >
                        Patient WhatsApp Login
                    </Button>
                </>
            ) : (
                <Box component="form" onSubmit={handleWhatsAppLogin}>
                    <Stack spacing={2}>
                        <TextField
                            fullWidth
                            required
                            label="WhatsApp Phone Number"
                            placeholder="e.g. 918885851826"
                            value={whatsappPhone}
                            onChange={(e) => setWhatsappPhone(e.target.value)}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <PhoneOutlinedIcon fontSize="small" color="disabled" />
                                    </InputAdornment>
                                ),
                            }}
                        />
                        <Button
                            fullWidth
                            type="submit"
                            variant="contained"
                            size="large"
                            disabled={loading}
                            startIcon={!loading && <WhatsAppIcon />}
                            sx={{ bgcolor: '#25D366', '&:hover': { bgcolor: '#1ea852' } }}
                        >
                            {loading ? <CircularProgress size={22} color="inherit" /> : 'Verify & Continue'}
                        </Button>
                        <Button
                            fullWidth
                            variant="text"
                            onClick={() => {
                                setShowWhatsApp(false);
                                setError('');
                            }}
                        >
                            ← Back to email login
                        </Button>
                    </Stack>
                </Box>
            )}

            <Typography variant="caption" color="text.disabled" align="center" display="block" sx={{ mt: 2.5 }}>
                Demo: frontdesk@hospital.com / frontdesk123
            </Typography>
        </AuthLayout>
    );
};

export default Login;
