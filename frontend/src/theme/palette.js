import { BRAND_COLORS } from '../config/branding';

/** SaasAble-inspired palette with hospital brand primary */
const Palette = (mode) => {
    const isLight = mode === 'light';

    return {
        mode,
        primary: {
            lighter: isLight ? '#e8f1fc' : '#0d2137',
            light: '#3d8fd9',
            main: BRAND_COLORS.primary.main,
            dark: BRAND_COLORS.primary.dark,
            darker: '#053060',
            contrastText: BRAND_COLORS.primary.contrastText,
        },
        secondary: {
            lighter: isLight ? '#eff6ff' : '#172554',
            light: '#60a5fa',
            main: '#3b82f6',
            dark: '#2563eb',
            contrastText: '#ffffff',
        },
        error: {
            lighter: '#fff1f0',
            light: '#ff7875',
            main: '#ff4d4f',
            dark: '#cf1322',
            contrastText: '#ffffff',
        },
        warning: {
            lighter: '#fffbe6',
            light: '#ffd666',
            main: '#faad14',
            dark: '#d48806',
            contrastText: '#ffffff',
        },
        success: {
            lighter: '#f6ffed',
            light: '#95de64',
            main: '#52c41a',
            dark: '#389e0d',
            contrastText: '#ffffff',
        },
        info: {
            lighter: '#e6f7ff',
            light: '#69c0ff',
            main: '#1890ff',
            dark: '#096dd9',
            contrastText: '#ffffff',
        },
        grey: {
            0: '#ffffff',
            50: '#fafafa',
            100: '#f5f5f5',
            200: '#f0f0f0',
            300: '#d9d9d9',
            400: '#bfbfbf',
            500: '#8c8c8c',
            600: '#595959',
            700: '#434343',
            800: '#262626',
            900: '#141414',
        },
        text: {
            primary: isLight ? '#1c252e' : '#e6e8f0',
            secondary: isLight ? '#637381' : '#9aa4b2',
            disabled: isLight ? '#c4cdd5' : '#5a6578',
        },
        divider: isLight ? '#eceef1' : '#2d3548',
        background: {
            paper: isLight ? '#ffffff' : '#1a223f',
            default: isLight ? '#f4f6f8' : '#0f1423',
        },
        action: {
            hover: isLight ? 'rgba(28, 37, 46, 0.04)' : 'rgba(255, 255, 255, 0.06)',
            selected: isLight ? 'rgba(12, 97, 182, 0.08)' : 'rgba(61, 143, 217, 0.16)',
            disabled: isLight ? 'rgba(28, 37, 46, 0.26)' : 'rgba(255, 255, 255, 0.3)',
        },
    };
};

export default Palette;
