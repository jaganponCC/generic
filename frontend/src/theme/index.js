import { createTheme } from '@mui/material/styles';
import Palette from './palette';
import Typography from './typography';
import { FONT_SANS_STACK, FONT_MONO_STACK } from './fonts';

const componentOverrides = (palette) => ({
    MuiCssBaseline: {
        styleOverrides: {
            body: {
                scrollbarWidth: 'thin',
                scrollbarColor:
                    palette.mode === 'dark'
                        ? `${palette.grey[600]} ${palette.grey[900]}`
                        : `${palette.grey[300]} transparent`,
            },
            '*::-webkit-scrollbar': { width: 6, height: 6 },
            '*::-webkit-scrollbar-thumb': {
                borderRadius: 8,
                backgroundColor: palette.mode === 'dark' ? palette.grey[600] : palette.grey[300],
            },
            '*::-webkit-scrollbar-track':
                palette.mode === 'dark' ? { background: palette.grey[900] } : {},
        },
    },
    MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
            root: {
                borderRadius: 8,
                fontFamily: FONT_MONO_STACK,
                fontWeight: 600,
                textTransform: 'none',
                padding: '8px 16px',
            },
            containedPrimary: {
                boxShadow: 'none',
                '&:hover': { boxShadow: '0 4px 12px rgba(79, 0, 156, 0.25)' },
            },
        },
    },
    MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
            root: {
                borderRadius: 12,
                border: `1px solid ${palette.divider}`,
                boxShadow: palette.mode === 'light'
                    ? '0 1px 2px rgba(28, 37, 46, 0.04)'
                    : 'none',
            },
        },
    },
    MuiCardContent: {
        styleOverrides: {
            root: { padding: 20, '&:last-child': { paddingBottom: 20 } },
        },
    },
    MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiTableCell: {
        styleOverrides: {
            root: { borderColor: palette.divider, fontSize: '0.875rem', padding: '12px 16px', fontFamily: FONT_SANS_STACK },
            head: {
                fontFamily: FONT_MONO_STACK,
                fontWeight: 600,
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: palette.text.secondary,
                backgroundColor: palette.mode === 'light' ? palette.grey[50] : palette.grey[900],
            },
        },
    },
    MuiChip: {
        styleOverrides: {
            root: { borderRadius: 8, fontFamily: FONT_SANS_STACK, fontWeight: 500, fontSize: '0.75rem' },
        },
    },
    MuiListItemButton: {
        styleOverrides: {
            root: {
                borderRadius: 8,
                marginBottom: 2,
                paddingTop: 8,
                paddingBottom: 8,
                '&.Mui-selected': {
                    backgroundColor: palette.primary.lighter,
                    color: palette.primary.main,
                    '& .MuiListItemIcon-root': { color: palette.primary.main },
                    '&:hover': { backgroundColor: palette.primary.lighter },
                },
            },
        },
    },
    MuiDrawer: {
        styleOverrides: {
            paper: {
                borderRight: `1px solid ${palette.divider}`,
                boxShadow: 'none',
                '& .MuiListItemText-primary': { fontFamily: FONT_MONO_STACK },
                '& .MuiListSubheader-root': { fontFamily: FONT_MONO_STACK },
                '& .MuiListItemText-secondary': { fontFamily: FONT_SANS_STACK },
            },
        },
    },
    MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
        styleOverrides: {
            root: {
                fontFamily: FONT_MONO_STACK,
                backgroundColor: palette.background.paper,
                color: palette.text.primary,
                borderBottom: `1px solid ${palette.divider}`,
            },
        },
    },
    MuiToolbar: {
        styleOverrides: {
            root: { fontFamily: FONT_MONO_STACK },
        },
    },
    MuiOutlinedInput: {
        styleOverrides: {
            root: {
                borderRadius: 8,
                fontFamily: FONT_SANS_STACK,
                backgroundColor: palette.mode === 'light' ? palette.background.paper : 'transparent',
            },
            notchedOutline: { borderColor: palette.divider },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.grey[400] },
        },
    },
    MuiDialog: {
        styleOverrides: {
            paper: { borderRadius: 12, border: `1px solid ${palette.divider}` },
        },
    },
    MuiDialogTitle: {
        styleOverrides: {
            root: { fontFamily: FONT_MONO_STACK },
        },
    },
    MuiTab: {
        styleOverrides: {
            root: {
                textTransform: 'none',
                fontWeight: 500,
                minHeight: 44,
                fontFamily: FONT_MONO_STACK,
            },
        },
    },
    MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 8, fontFamily: FONT_SANS_STACK } } },
    MuiToggleButton: {
        styleOverrides: {
            root: { fontFamily: FONT_MONO_STACK, textTransform: 'none', fontWeight: 600 },
        },
    },
    MuiMenuItem: {
        styleOverrides: {
            root: { fontFamily: FONT_SANS_STACK },
        },
    },
    MuiAvatar: { styleOverrides: { root: { fontSize: '0.875rem', fontWeight: 600 } } },
});

export default function ThemeCustom(mode) {
    const palette = Palette(mode);
    return createTheme({
        palette,
        typography: Typography(FONT_SANS_STACK, FONT_MONO_STACK),
        shape: { borderRadius: 8 },
        spacing: 8,
        shadows: [
            'none',
            '0 1px 2px rgba(28, 37, 46, 0.04)',
            '0 2px 8px rgba(28, 37, 46, 0.06)',
            '0 4px 12px rgba(28, 37, 46, 0.08)',
            '0 6px 16px rgba(28, 37, 46, 0.08)',
            '0 8px 24px rgba(28, 37, 46, 0.08)',
            ...Array(19).fill('0 8px 24px rgba(28, 37, 46, 0.08)'),
        ],
        components: componentOverrides(palette),
    });
}
