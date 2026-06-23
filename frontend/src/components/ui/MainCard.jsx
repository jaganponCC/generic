import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

/** SaasAble-style bordered content card */
export default function MainCard({ title, subtitle, action, children, sx = {}, contentSx = {} }) {
    return (
        <Card sx={sx}>
            {(title || action) && (
                <Box
                    sx={{
                        px: 2.5,
                        pt: 2.5,
                        pb: title ? 0 : 2.5,
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 2,
                    }}
                >
                    <Box>
                        {title && (
                            <Typography variant="subtitle1" fontWeight={600}>
                                {title}
                            </Typography>
                        )}
                        {subtitle && (
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                    {action}
                </Box>
            )}
            <CardContent sx={{ pt: title ? 2 : 2.5, ...contentSx }}>{children}</CardContent>
        </Card>
    );
}
