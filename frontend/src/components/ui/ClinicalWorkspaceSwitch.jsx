import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import Divider from '@mui/material/Divider';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import {
    ADMIN_AUTH_ROLE,
    getRoleAuth,
    setClinicalWorkspace,
    getClinicalWorkspace,
    canActAsClinicalDoctor,
    isAdminRole,
} from '../../utils/api';

/** Chief clinic admin only (system/super admin who also practices OPD) — not regular dentists. */
export function isChiefClinicalAdmin(user) {
    if (!user) return false;
    const role = (user.role || '').toLowerCase();
    return canActAsClinicalDoctor(user) && isAdminRole(role);
}

/** Resolve chief-dentist admin from role-specific or generic session (stays visible on OPD). */
export function useClinicalAdminUser() {
    const [user, setUser] = useState(null);

    useEffect(() => {
        const resolve = () => {
            const { user: adminU } = getRoleAuth(ADMIN_AUTH_ROLE);
            if (isChiefClinicalAdmin(adminU)) {
                setUser(adminU);
                return;
            }
            try {
                for (const key of ['user', `${ADMIN_AUTH_ROLE}_user`, 'super_admin_user']) {
                    const raw = sessionStorage.getItem(key);
                    if (!raw) continue;
                    const u = JSON.parse(raw);
                    if (isChiefClinicalAdmin(u)) {
                        setUser(u);
                        return;
                    }
                }
            } catch { /* ignore */ }
            setUser(null);
        };
        resolve();
        window.addEventListener('storage', resolve);
        window.addEventListener('clinical-auth-updated', resolve);
        return () => {
            window.removeEventListener('storage', resolve);
            window.removeEventListener('clinical-auth-updated', resolve);
        };
    }, []);

    return user;
}

/**
 * Sidebar workspace switch — Clinic Admin ↔ My OPD (replaces "Clinic Administration" title).
 */
export default function ClinicalWorkspaceSwitch({ collapsed = false }) {
    const navigate = useNavigate();
    const location = useLocation();
    const clinicalUser = useClinicalAdminUser();

    if (!clinicalUser) return null;

    const onAdmin = location.pathname.includes('admin-dashboard');
    const onDoctor = location.pathname.includes('doctor-dashboard');

    const goAdmin = () => {
        setClinicalWorkspace('admin');
        navigate('/admin-dashboard', { replace: true });
    };

    const goDoctor = () => {
        setClinicalWorkspace('doctor');
        navigate('/doctor-dashboard', { replace: true });
    };

    const items = [
        {
            id: 'admin',
            label: 'Clinic Admin',
            hint: 'Billing, staff, reports',
            icon: <AdminPanelSettingsOutlinedIcon fontSize="small" />,
            active: onAdmin,
            onClick: goAdmin,
        },
        {
            id: 'opd',
            label: 'My OPD',
            hint: 'Patients, consultations, bills',
            icon: <MedicalServicesOutlinedIcon fontSize="small" />,
            active: onDoctor,
            onClick: goDoctor,
        },
    ];

    return (
        <Box sx={{ px: collapsed ? 0.5 : 1, py: 1.5 }}>
            {!collapsed && (
                <Box sx={{ px: 1, pb: 1 }}>
                    <Box
                        component="span"
                        sx={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            color: 'text.secondary',
                        }}
                    >
                        Workspace
                    </Box>
                </Box>
            )}
            <List disablePadding dense>
                {items.map((item) => (
                    <Tooltip key={item.id} title={collapsed ? item.label : item.hint} placement="right">
                        <ListItemButton
                            selected={item.active}
                            onClick={item.onClick}
                            sx={{
                                borderRadius: 1.5,
                                mb: 0.5,
                                minHeight: 44,
                                justifyContent: collapsed ? 'center' : 'flex-start',
                                px: collapsed ? 1 : 1.5,
                                '&.Mui-selected': {
                                    bgcolor: 'primary.main',
                                    color: 'primary.contrastText',
                                    '& .MuiListItemIcon-root': { color: 'primary.contrastText' },
                                    '&:hover': { bgcolor: 'primary.dark' },
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    minWidth: collapsed ? 0 : 36,
                                    justifyContent: 'center',
                                    color: item.active ? 'inherit' : 'text.secondary',
                                }}
                            >
                                {item.icon}
                            </ListItemIcon>
                            {!collapsed && (
                                <ListItemText
                                    primary={item.label}
                                    primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: 700 }}
                                />
                            )}
                        </ListItemButton>
                    </Tooltip>
                ))}
            </List>
            <Divider sx={{ mt: 1 }} />
        </Box>
    );
}
