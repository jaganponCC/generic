import { useMemo } from 'react';
import dayjs from 'dayjs';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';

/** Normalise incoming `HH:mm` / `HH:mm:ss` to `HH:mm` for API payloads. */
function normalizeTimeHm(raw) {
    const s = raw == null ? '' : String(raw).trim();
    if (!s) return '';
    const parts = s.split(':').map((x) => Number.parseInt(x, 10));
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '';
    const h = Math.min(23, Math.max(0, parts[0]));
    const m = Math.min(59, Math.max(0, parts[1]));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function hmToDayjs(hm) {
    const norm = normalizeTimeHm(hm);
    if (!norm) return null;
    const [h, m] = norm.split(':').map((x) => Number.parseInt(x, 10));
    return dayjs('2000-01-01').hour(h).minute(m).second(0).millisecond(0);
}

/**
 * 12-hour picker (AM/PM). value / onChange use 24-hour `HH:mm` strings.
 */
export default function DentalTimeField({
    label,
    value = '',
    onChange,
    required = false,
    size = 'small',
    fullWidth = true,
    disabled = false,
    helperText,
    minTime: minHm,
    maxTime: maxHm,
    sx,
    name,
    error,
    inputRef,
    minutesStep = 1,
    ...rest
}) {
    const pickerValue = useMemo(() => hmToDayjs(value), [value]);

    const minTime = useMemo(() => {
        const d = hmToDayjs(minHm);
        return d && d.isValid() ? d : undefined;
    }, [minHm]);

    const maxTime = useMemo(() => {
        const d = hmToDayjs(maxHm);
        return d && d.isValid() ? d : undefined;
    }, [maxHm]);

    return (
        <TimePicker
            label={label}
            value={pickerValue}
            disabled={disabled}
            ampm
            format="hh:mm A"
            minTime={minTime}
            maxTime={maxTime}
            minutesStep={minutesStep}
            onChange={(d) => {
                if (!d || !d.isValid()) {
                    onChange?.('');
                    return;
                }
                onChange?.(d.format('HH:mm'));
            }}
            slotProps={{
                popper: { placement: 'bottom-start', sx: { zIndex: 1400 } },
                textField: {
                    size,
                    fullWidth,
                    required,
                    helperText,
                    error,
                    name,
                    inputRef,
                    sx,
                    ...rest,
                },
            }}
        />
    );
}
