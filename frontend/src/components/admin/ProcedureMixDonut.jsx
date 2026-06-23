import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tooltip from '@mui/material/Tooltip';

const COLORS = ['#1d4ed8', '#f59e0b', '#0f172a', '#10b981', '#8b5cf6', '#ec4899'];

/** SVG donut — slice size from visit counts (reliable vs CSS conic-gradient). */
export default function ProcedureMixDonut({ mix = [], total = 0, size = 140, inner = 52 }) {
    const items = (mix || []).filter((p) => (p.count || 0) > 0);
    const sum = items.reduce((s, p) => s + (p.count || 0), 0) || total || 0;
    const cx = size / 2;
    const cy = size / 2;
    const outer = size / 2 - 4;
    const innerR = inner / 2;

    if (!items.length || sum <= 0) {
        return (
            <Box sx={{ width: size, height: size, position: 'relative', flexShrink: 0 }}>
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                    <circle cx={cx} cy={cy} r={outer} fill="#e2e8f0" />
                    <circle cx={cx} cy={cy} r={innerR} fill="#fff" />
                </svg>
                <Box sx={{
                    position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
                }}>
                    <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1, color: '#94a3b8' }}>0</Typography>
                    <Typography variant="caption" fontWeight={600} color="#94a3b8" sx={{ fontSize: '11px' }}>No data</Typography>
                </Box>
            </Box>
        );
    }

    let angle = -90;
    const slices = items.map((p, i) => {
        const sweep = (p.count / sum) * 360;
        const start = angle;
        const end = angle + sweep;
        angle = end;
        const startRad = (start * Math.PI) / 180;
        const endRad = (end * Math.PI) / 180;
        const x1o = cx + outer * Math.cos(startRad);
        const y1o = cy + outer * Math.sin(startRad);
        const x2o = cx + outer * Math.cos(endRad);
        const y2o = cy + outer * Math.sin(endRad);
        const x1i = cx + innerR * Math.cos(endRad);
        const y1i = cy + innerR * Math.sin(endRad);
        const x2i = cx + innerR * Math.cos(startRad);
        const y2i = cy + innerR * Math.sin(startRad);
        const large = sweep > 180 ? 1 : 0;
        const d = [
            `M ${x1o} ${y1o}`,
            `A ${outer} ${outer} 0 ${large} 1 ${x2o} ${y2o}`,
            `L ${x1i} ${y1i}`,
            `A ${innerR} ${innerR} 0 ${large} 0 ${x2i} ${y2i}`,
            'Z',
        ].join(' ');
        const pct = Math.round((100 * p.count) / sum);
        return { d, color: COLORS[i % COLORS.length], name: p.name, count: p.count, pct };
    });

    return (
        <Box sx={{ width: size, height: size, position: 'relative', flexShrink: 0 }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Procedure mix chart">
                {slices.map((s, i) => (
                    <Tooltip key={`${s.name}-${i}`} title={`${s.name}: ${s.count} (${s.pct}%)`} arrow>
                        <path d={s.d} fill={s.color} stroke="#fff" strokeWidth={1.5} style={{ cursor: 'default' }} />
                    </Tooltip>
                ))}
                <circle cx={cx} cy={cy} r={innerR} fill="#fff" />
            </svg>
            <Box sx={{
                position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
            }}>
                <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1, color: '#1a1a2e' }}>{sum}</Typography>
                <Typography variant="caption" fontWeight={600} color="#94a3b8" sx={{ fontSize: '11px', mt: 0.5 }}>Total</Typography>
            </Box>
        </Box>
    );
}
