import { useMemo } from 'react';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

dayjs.extend(customParseFormat);

/**
 * Opens a calendar pop-up for choosing a date. value / onChange use ISO yyyy-mm-dd strings.
 */
export default function DentalDateField({
    label,
    value = '',
    onChange,
    required = false,
    size = 'small',
    fullWidth = true,
    disabled = false,
    helperText,
    minDate: minIso,
    maxDate: maxIso,
    disableFuture = false,
    disablePast = false,
    sx,
    name,
    error,
    inputRef,
    /** (dayjs) => boolean — when true, the day is greyed out / not selectable */
    shouldDisableDate,
    ...rest
}) {
    const pickerValue = useMemo(() => {
        const s = value == null ? '' : String(value).trim();
        if (!s) return null;
        const parsed = dayjs(s, 'YYYY-MM-DD', true);
        return parsed.isValid() ? parsed : (dayjs(s).isValid() ? dayjs(s) : null);
    }, [value]);

    const minDate = useMemo(() => {
        if (!minIso || !String(minIso).trim()) return undefined;
        const d = dayjs(String(minIso), 'YYYY-MM-DD', true);
        return d.isValid() ? d.startOf('day') : undefined;
    }, [minIso]);

    const maxDate = useMemo(() => {
        if (!maxIso || !String(maxIso).trim()) return undefined;
        const d = dayjs(String(maxIso), 'YYYY-MM-DD', true);
        return d.isValid() ? d.startOf('day') : undefined;
    }, [maxIso]);

    return (
        <DatePicker
            label={label}
            value={pickerValue}
            disabled={disabled}
            disableFuture={disableFuture}
            disablePast={disablePast}
            minDate={minDate}
            maxDate={maxDate}
            shouldDisableDate={shouldDisableDate}
            format="DD/MM/YYYY"
            onChange={(d) => {
                if (!d || !d.isValid()) {
                    onChange?.('');
                    return;
                }
                onChange?.(d.format('YYYY-MM-DD'));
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
