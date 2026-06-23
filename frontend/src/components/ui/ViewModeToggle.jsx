import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import TableRowsOutlinedIcon from '@mui/icons-material/TableRowsOutlined';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';

const MODES = {
    table: { icon: <TableRowsOutlinedIcon fontSize="small" />, label: 'Table' },
    grid: { icon: <GridViewOutlinedIcon fontSize="small" />, label: 'Grid' },
    list: { icon: <ViewListOutlinedIcon fontSize="small" />, label: 'List' },
    kanban: { icon: <ViewKanbanOutlinedIcon fontSize="small" />, label: 'Kanban' },
};

/** Toggle between table / grid / list / kanban view modes */
export default function ViewModeToggle({ value, onChange, modes = ['table', 'grid', 'list'], size = 'small' }) {
    return (
        <ToggleButtonGroup
            value={value}
            exclusive
            onChange={(_, v) => v && onChange(v)}
            size={size}
            sx={{ bgcolor: 'background.paper' }}
        >
            {modes.map((m) => (
                <ToggleButton key={m} value={m} aria-label={MODES[m]?.label || m}>
                    <Tooltip title={MODES[m]?.label || m}>{MODES[m]?.icon}</Tooltip>
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
}
