import { Input } from '@/components/ui/input';
import {
    formatCurrency,
    formatRupiahInput,
    parseRupiahInput,
} from '@/lib/format';
import { cn } from '@/lib/utils';

export type CurrencyInputProps = {
    id?: string;
    value: string;
    onValueChange: (numericValue: string) => void;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
    showPreview?: boolean;
    className?: string;
    inputClassName?: string;
};

export function CurrencyInput({
    id,
    value,
    onValueChange,
    placeholder = '0',
    disabled = false,
    required = false,
    showPreview = false,
    className,
    inputClassName,
}: CurrencyInputProps) {
    const formattedValue = formatRupiahInput(value);

    return (
        <div className={cn('space-y-1', className)}>
            <div className="relative">
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground select-none"
                >
                    Rp
                </span>
                <Input
                    id={id}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={formattedValue}
                    onChange={(event) =>
                        onValueChange(parseRupiahInput(event.target.value))
                    }
                    placeholder={placeholder}
                    disabled={disabled}
                    required={required}
                    className={cn('pl-9 tabular-nums', inputClassName)}
                />
            </div>
            {showPreview && value !== '' && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                    Hasil: {formatCurrency(value)}
                </p>
            )}
        </div>
    );
}
