import { useState } from 'react';
import { isAdminRole } from '../utils/api';
import { roleLabel } from '../config/dentalDomain';

import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import DeviceThermostatOutlinedIcon from '@mui/icons-material/DeviceThermostatOutlined';
import AirOutlinedIcon from '@mui/icons-material/AirOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import RadioButtonUncheckedOutlinedIcon from '@mui/icons-material/RadioButtonUncheckedOutlined';
import AutorenewOutlinedIcon from '@mui/icons-material/AutorenewOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import WbTwilightOutlinedIcon from '@mui/icons-material/WbTwilightOutlined';
import NightlightOutlinedIcon from '@mui/icons-material/NightlightOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import VolumeUpOutlinedIcon from '@mui/icons-material/VolumeUpOutlined';

import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Avatar from '@mui/material/Avatar';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import Badge from '@mui/material/Badge';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputAdornment from '@mui/material/InputAdornment';
import Tooltip from '@mui/material/Tooltip';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme as useMuiTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import LogoutIcon from '@mui/icons-material/Logout';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import AlarmOnOutlinedIcon from '@mui/icons-material/AlarmOnOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import LocalPharmacyOutlinedIcon from '@mui/icons-material/LocalPharmacyOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { useTheme } from '../context/ThemeContext';
import { BRAND } from '../config/branding';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';

const DRAWER_WIDTH = 260;
const COLLAPSED_WIDTH = 0;

import logoImage from '../assets/logo.png';
import ClinicalWorkspaceSwitch, { useClinicalAdminUser } from '../components/ui/ClinicalWorkspaceSwitch';

export default function DashboardLayout({
    children,
    sidebarItems = [],
    sidebarGroups = [],
    activeView,
    onViewChange,
    title = 'Dashboard',
    subtitle = '',
    user = {},
    onLogout,
    onProfileClick,
    notifications = [],
    onNotificationClick,
    searchValue = '',
    onSearchChange,
    searchPlaceholder = 'Search Records...',
    headerActions,
    userSection,
    logoSrc = '/logo.png',
    hideSidebar = false,
    disablePadding = false,
    customHeaderContent,
    adminTodaySummary = null,
    adminRevenueMtd = null,
    showWorkspaceSwitch = false,
}) {
    const muiTheme = useMuiTheme();
    const { theme: mode, toggleTheme } = useTheme();
    const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));
    const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [profileAnchor, setProfileAnchor] = useState(null);
    const [notifAnchor, setNotifAnchor] = useState(null);

    const handleDrawerToggle = () => {
        if (isMobile) setMobileOpen(!mobileOpen);
        else setSidebarOpen(!sidebarOpen);
    };
    const isDark = mode === 'dark';
    const drawerWidth = isMobile ? DRAWER_WIDTH : (sidebarOpen ? DRAWER_WIDTH : COLLAPSED_WIDTH);

    const userName = user?.full_name || user?.patient_name || user?.contact_person || 'User';
    const userInitial = userName[0]?.toUpperCase() || 'U';
    const clinicalAdmin = useClinicalAdminUser();
    const useSidebarWorkspace = showWorkspaceSwitch && clinicalAdmin;
    const sidebarExpanded = isMobile ? true : sidebarOpen;

    /* ─── Sidebar content ─── */
    const sidebarContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {useSidebarWorkspace ? (
                <ClinicalWorkspaceSwitch collapsed={!sidebarExpanded} />
            ) : (
                <>
                    <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box>
                            <Typography variant="subtitle1" fontWeight={700} noWrap>{title}</Typography>
                            {subtitle && <Typography variant="caption" color="text.secondary" noWrap>{subtitle}</Typography>}
                        </Box>
                    </Box>
                    <Divider />
                </>
            )}

            {/* Navigation */}
            <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 1 }}>
                {sidebarGroups.length > 0 ? (
                    sidebarGroups.map((group, gi) => (
                        <List
                            key={gi}
                            subheader={
                                group.label ? (
                                    <ListSubheader
                                        disableSticky
                                        sx={{
                                            fontSize: '0.68rem', fontWeight: 600, textTransform: 'uppercase',
                                            letterSpacing: '0.08em', color: 'text.secondary', lineHeight: 2.5,
                                            bgcolor: 'transparent', px: 1, mt: gi > 0 ? 1 : 0
                                        }}
                                    >
                                        {group.label}
                                    </ListSubheader>
                                ) : null
                            }
                            disablePadding
                        >
                            {group.items.map((item) => (
                                <ListItemButton
                                    key={item.id}
                                    selected={activeView === item.id}
                                    onClick={() => { onViewChange?.(item.id); if (isMobile) setMobileOpen(false); }}
                                    sx={{ my: 0.25, py: 1 }}
                                >
                                    <ListItemIcon sx={{ minWidth: 36, color: activeView === item.id ? 'primary.main' : 'text.secondary', fontSize: 20 }}>
                                        {item.icon}
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={item.label}
                                        primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: activeView === item.id ? 600 : 400 }}
                                    />
                                    {item.badge > 0 && (
                                        <Badge badgeContent={item.badge} color="warning" sx={{ mr: 1 }} />
                                    )}
                                </ListItemButton>
                            ))}
                        </List>
                    ))
                ) : (
                    <List disablePadding>
                        {sidebarItems.map((item) => (
                            <ListItemButton
                                key={item.id}
                                selected={activeView === item.id}
                                onClick={() => { onViewChange?.(item.id); if (isMobile) setMobileOpen(false); }}
                                sx={{ my: 0.25, py: 1 }}
                            >
                                <ListItemIcon sx={{ minWidth: 36, color: activeView === item.id ? 'primary.main' : 'text.secondary', fontSize: 20 }}>
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.label}
                                    primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: activeView === item.id ? 600 : 400 }}
                                />
                                {item.badge > 0 && (
                                    <Badge badgeContent={item.badge} color="warning" sx={{ mr: 1 }} />
                                )}
                            </ListItemButton>
                        ))}
                    </List>
                )}
            </Box>

            <Divider />

            {/* User section */}
            {userSection || (
                <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            width: 36, height: 36,
                            bgcolor: 'primary.main', color: 'primary.contrastText',
                            fontSize: '0.875rem', fontWeight: 700
                        }}
                    >
                        {userInitial}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>{userName}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                            {user?.role?.replace('_', ' ') || ''}
                        </Typography>
                    </Box>
                    <Tooltip title="Profile">
                        <IconButton size="small" onClick={onProfileClick} sx={{ color: 'text.secondary' }}>
                            <PersonOutlineIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Logout">
                        <IconButton size="small" onClick={onLogout} sx={{ color: 'error.main' }}>
                            <LogoutIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
            )}
        </Box>
    );

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', bgcolor: '#f4f5f7' }}>
            {/* Top Bar - ALWAYS FULL WIDTH */}
            <AppBar position="static" elevation={0} sx={{ zIndex: (theme) => theme.zIndex.drawer + 1, bgcolor: 'background.paper', color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}>
                    <Toolbar sx={{ gap: 1, minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 2 }, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' }, msOverflowStyle: 'none', scrollbarWidth: 'none' }}>
                        {/* Always-visible sidebar toggle */}
                        {!hideSidebar && (
                            <Tooltip title={sidebarOpen && !isMobile ? 'Collapse sidebar' : 'Expand sidebar'}>
                                <IconButton
                                    edge="start"
                                    onClick={handleDrawerToggle}
                                    sx={{ 
                                        mr: 2, 
                                        color: 'text.secondary', 
                                        flexShrink: 0,
                                        bgcolor: 'action.hover',
                                        borderRadius: 2,
                                        p: 1
                                    }}
                                >
                                    {(isMobile ? mobileOpen : sidebarOpen) ? <MenuOpenIcon /> : <MenuIcon />}
                                </IconButton>
                            </Tooltip>
                        )}
                        {customHeaderContent ? customHeaderContent : (
                            <>
                                {/* Brand: Logo + Title */}
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ flexShrink: 0 }}>
                                    <Box
                                        component="img"
                                        src={logoImage}
                                        alt="Logo"
                                        sx={{ height: 40, width: 'auto', maxWidth: 220, objectFit: 'contain' }}
                                    />
                                </Stack>

                                {/* TODAY Summary Banner */}
                                {isAdminRole(user?.role) && adminTodaySummary && (
                                    <Box sx={{ display: { xs: 'none', lg: 'flex' }, alignItems: 'center', bgcolor: '#f4f5f7', px: 2, py: 0.75, borderRadius: 5, gap: 2, flexShrink: 0, ml: 1 }}>
                                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                            <Typography variant="body2" fontWeight={700} color="#1d4ed8">{adminTodaySummary.scheduled ?? 0}</Typography>
                                            <Typography variant="caption" color="#64748b" fontWeight={600}>Scheduled</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                            <Typography variant="body2" fontWeight={700} color="#059669">{adminTodaySummary.completed ?? 0}</Typography>
                                            <Typography variant="caption" color="#64748b" fontWeight={600}>Completed</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                                            <Typography variant="body2" fontWeight={700} color="#ca8a04">{adminTodaySummary.in_progress ?? 0}</Typography>
                                            <Typography variant="caption" color="#64748b" fontWeight={600}>In Progress</Typography>
                                        </Box>
                                    </Box>
                                )}

                                <Box sx={{ flex: 1 }} />

                                {/* Search Bar */}
                                <Box sx={{ display: 'flex', alignItems: 'center', mr: { xs: 1, sm: 2 }, flexShrink: 1, flexGrow: { xs: 1, lg: 0 }, maxWidth: 260 }}>
                                    <OutlinedInput
                                        value={searchValue}
                                        onChange={(e) => onSearchChange?.(e.target.value)}
                                        placeholder={searchPlaceholder}
                                        size="small"
                                        startAdornment={
                                            <InputAdornment position="start">
                                                <SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
                                            </InputAdornment>
                                        }
                                        sx={{
                                            width: '100%',
                                            bgcolor: '#f4f5f7',
                                            borderRadius: 10,
                                            border: 'none',
                                            '& fieldset': { border: 'none' },
                                            fontSize: '14px',
                                        }}
                                    />
                                </Box>

                                {/* 4 Status Icons */}
                                {isAdminRole(user?.role) && (
                                    <Stack direction="row" spacing={1} sx={{ mr: 2, flexShrink: 0, display: { xs: 'none', lg: 'flex' } }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%', bgcolor: '#dcfce7', color: '#10b981' }}>
                                            <CheckCircleOutlinedIcon sx={{ fontSize: 16 }} />
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%', bgcolor: '#dbeafe', color: '#1d4ed8' }}>
                                            <PersonOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%', bgcolor: '#fef3c7', color: '#d97706' }}>
                                            <WaterDropOutlinedIcon sx={{ fontSize: 16 }} />
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%', bgcolor: '#fee2e2', color: '#ef4444' }}>
                                            <WarningAmberOutlinedIcon sx={{ fontSize: 16 }} />
                                        </Box>
                                    </Stack>
                                )}

                                <Box sx={{ flex: 1 }} />

                                {/* Net Revenue Box */}
                                {isAdminRole(user?.role) && adminRevenueMtd != null && (
                                    <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', p: 0.5, px: 2, gap: 1, flexShrink: 0, mr: { xs: 1, sm: 2 }, whiteSpace: 'nowrap' }}>
                                        <Box sx={{ textAlign: 'right' }}>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, mb: -0.2, fontWeight: 700 }}>Net Revenue (MTD)</Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <Typography variant="subtitle2" fontWeight={800} sx={{ color: '#1a1a2e', fontSize: '15px' }}>
                                                    ₹{Number(adminRevenueMtd).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </Typography>
                                                <TrendingUpIcon sx={{ color: '#10b981', fontSize: 16 }} />
                                            </Box>
                                        </Box>
                                    </Box>
                                )}

                                {/* Right-side actions */}
                                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexShrink: 0 }}>
                                    {headerActions}

                                    {/* Profile avatar */}
                                    {isAdminRole(user?.role) ? (
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={(e) => setProfileAnchor(e.currentTarget)}>
                                            <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
                                                <Typography variant="body2" fontWeight={700} sx={{ color: '#1a1a2e', lineHeight: 1.2 }}>{user?.full_name || 'Administrator'}</Typography>
                                                <Typography variant="caption" sx={{ color: '#9ca3af', fontWeight: 600 }}>{user?.role_display || roleLabel(user?.role)}</Typography>
                                            </Box>
                                            <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: '0.8rem', fontWeight: 700 }}>
                                                {userInitial}
                                            </Avatar>
                                        </Box>
                                    ) : (
                                        <Tooltip title={userName}>
                                            <IconButton onClick={(e) => setProfileAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.8rem', fontWeight: 700 }}>
                                                    {userInitial}
                                                </Avatar>
                                            </IconButton>
                                        </Tooltip>
                                    )}

                                    {/* Logo */}
                                    {logoSrc && (
                                        <Box
                                            component="img"
                                            src={logoSrc}
                                            alt="Logo"
                                            sx={{ height: 28, width: 'auto', objectFit: 'contain', ml: 0.5, display: { xs: 'none', sm: 'block' } }}
                                        />
                                    )}
                                </Stack>
                            </>
                        )}
                    </Toolbar>
                </AppBar>

            <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                {/* Sidebar Drawer */}
                {!hideSidebar && (
                    <Drawer
                        variant={isMobile ? 'temporary' : 'persistent'}
                        open={isMobile ? mobileOpen : sidebarOpen}
                        onClose={handleDrawerToggle}
                        ModalProps={{ keepMounted: true }}
                        sx={{
                            width: drawerWidth,
                            flexShrink: 0,
                            transition: 'width 0.2s ease',
                            '& .MuiDrawer-paper': {
                                width: DRAWER_WIDTH,
                                bgcolor: 'background.paper',
                                borderRight: 1,
                                borderColor: 'divider',
                                overflowX: 'hidden',
                                transition: 'width 0.2s ease',
                                position: isMobile ? 'fixed' : 'static',
                                height: '100%'
                            }
                        }}
                    >
                        {sidebarContent}
                    </Drawer>
                )}

                {/* Content area */}
                <Box
                    sx={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        minWidth: 0,
                        transition: muiTheme.transitions.create('width', {
                            easing: muiTheme.transitions.easing.sharp,
                            duration: muiTheme.transitions.duration.leavingScreen,
                        }),
                    }}
                >
                    <Box sx={{ flex: 1, overflow: 'auto', px: disablePadding ? 0 : { xs: 1.5, sm: 2 }, py: disablePadding ? 0 : { xs: 2, sm: 3 } }}>
                        {children}
                    </Box>
                </Box>
            </Box>

            {/* Profile dropdown */}
            <Menu
                anchorEl={profileAnchor}
                open={Boolean(profileAnchor)}
                onClose={() => setProfileAnchor(null)}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                slotProps={{ paper: { sx: { width: 200, mt: 1 } } }}
            >
                <MenuItem onClick={() => { setProfileAnchor(null); onProfileClick?.(); }}>
                    <ListItemIcon><PersonOutlineIcon fontSize="small" /></ListItemIcon>
                    Profile
                </MenuItem>
                <Divider />
                <MenuItem onClick={() => { setProfileAnchor(null); onLogout?.(); }} sx={{ color: 'error.main' }}>
                    <ListItemIcon><LogoutIcon fontSize="small" sx={{ color: 'error.main' }} /></ListItemIcon>
                    Logout
                </MenuItem>
            </Menu>

            {/* Notifications dropdown */}
            <Menu
                anchorEl={notifAnchor}
                open={Boolean(notifAnchor)}
                onClose={() => setNotifAnchor(null)}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                slotProps={{ paper: { sx: { width: 320, maxHeight: 400, mt: 1 } } }}
            >
                <Box sx={{ px: 2, py: 1.5 }}>
                    <Typography variant="subtitle1" fontWeight={600}>Notifications</Typography>
                </Box>
                <Divider />
                {notifications.length === 0 ? (
                    <MenuItem disabled>
                        <Typography variant="body2" color="text.secondary">No new notifications</Typography>
                    </MenuItem>
                ) : (
                    notifications.slice(0, 10).map((n, i) => (
                        <MenuItem key={n.id || i} onClick={() => { setNotifAnchor(null); onNotificationClick?.(n); }} sx={{ whiteSpace: 'normal', py: 1.5 }}>
                            <Box>
                                <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{n.message}</Typography>
                                {n.time && <Typography variant="caption" color="text.secondary">{n.time}</Typography>}
                            </Box>
                        </MenuItem>
                    ))
                )}
            </Menu>
        </Box>
    );
}
