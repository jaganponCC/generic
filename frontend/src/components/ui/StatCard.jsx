import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';

/** SaasAble-style KPI stat card */
export default function StatCard({ title, value, icon, trend, trendLabel, onClick, color = 'primary' }) {
    const theme = useTheme();
    const paletteColor = theme.palette[color] || theme.palette.primary;

    return (
        <Card
            onClick={onClick}
            sx={{
                cursor: onClick ? 'pointer' : 'default',
                transition: 'box-shadow 0.2s, transform 0.2s',
                '&:hover': onClick
                    ? { transform: 'translateY(-2px)', boxShadow: theme.shadows[3] }
                    : {},
            }}
        >
            <CardContent sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                    <Typography
                        variant="overline"
                        color="text.secondary"
                        sx={{ display: 'block', mb: 0.5, lineHeight: 1.4 }}
                    >
                        {title}
                    </Typography>
                    <Typography variant="h4" fontWeight={700} lineHeight={1.2}>
                        {value}
                    </Typography>
                    {trend !== undefined && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
                            {trend >= 0 ? (
                                <TrendingUpIcon sx={{ fontSize: 16, color: 'success.main' }} />
                            ) : (
                                <TrendingDownIcon sx={{ fontSize: 16, color: 'error.main' }} />
                            )}
                            <Typography variant="caption" color={trend >= 0 ? 'success.main' : 'error.main'} fontWeight={600}>
                                {Math.abs(trend)}% {trendLabel || ''}
                            </Typography>
                        </Box>
                    )}
                </Box>
                {icon && (
                    <Box
                        sx={{
                            width: 48,
                            height: 48,
                            borderRadius: 2,
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: paletteColor.lighter || `${paletteColor.main}14`,
                            color: paletteColor.main,
                            '& .MuiSvgIcon-root': { fontSize: 26 },
                        }}
                    >
                        {icon}
                    </Box>
                )}
            </CardContent>
        </Card>
    );
}
