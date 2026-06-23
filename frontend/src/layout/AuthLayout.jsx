import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import { useTheme } from '@mui/material/styles';
import { BRAND } from '../config/branding';
import { Navbar } from '../pages/LandingPage';
import { useNavigate } from 'react-router-dom';

/**
 * SaasAble-style centered auth shell (sign-in / sign-up).
 */
export default function AuthLayout({
    title = 'Sign In',
    subtitle = 'Welcome back! Enter your credentials to continue.',
    children,
    footer,
    maxWidth = 420,
}) {
    const theme = useTheme();
    const navigate = useNavigate();

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                bgcolor: '#f9fafb',
            }}
        >
            <Navbar onLoginClick={() => navigate('/login')} />
            
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', py: { xs: 4, sm: 6 } }}>
                <Container maxWidth="sm" sx={{ width: '100%' }}>
                    <Stack spacing={3} alignItems="center">
                        <Box sx={{ textAlign: 'center', maxWidth: 360 }}>
                            <Typography variant="h4" fontWeight={700} gutterBottom>
                                {title}
                            </Typography>
                            {subtitle && (
                                <Typography variant="body2" color="text.secondary">
                                    {subtitle}
                                </Typography>
                            )}
                        </Box>

                        <Paper
                            elevation={0}
                            sx={{
                                width: '100%',
                                maxWidth,
                                p: { xs: 2.5, sm: 3.5 },
                                borderRadius: 3,
                                border: 1,
                                borderColor: 'divider',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                            }}
                        >
                            {children}
                        </Paper>

                        {footer}
                    </Stack>
                </Container>
            </Box>

            <Divider />
            <Typography
                variant="caption"
                color="text.secondary"
                align="center"
                sx={{ py: 3, display: 'block', fontWeight: 500 }}
            >
                {BRAND.copyright}
            </Typography>
        </Box>
    );
}
