import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type SearchableSelectOption = {
    value: string;
    label: string;
    description?: string;
    keywords?: string;
};

export type SearchableSelectProps = {
    id?: string;
    value: string;
    onValueChange: (value: string) => void;
    options: SearchableSelectOption[];
    placeholder?: string;
    emptyText?: string;
    minQueryLength?: number;
    disabled?: boolean;
    clearable?: boolean;
    className?: string;
    inputClassName?: string;
};

export function SearchableSelect({
    id,
    value,
    onValueChange,
    options,
    placeholder = 'Ketik untuk mencari...',
    emptyText = 'Data tidak ditemukan.',
    minQueryLength = 1,
    disabled = false,
    clearable = true,
    className,
    inputClassName,
}: SearchableSelectProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const selectedOption = useMemo(
        () => options.find((option) => option.value === value) ?? null,
        [options, value],
    );

    const [isFocused, setIsFocused] = useState(false);
    const [isTyping, setIsTyping] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const trimmedQuery = query.trim();
    const open =
        !disabled &&
        isFocused &&
        (minQueryLength === 0 ||
            (isTyping && trimmedQuery.length >= minQueryLength));

    const filteredOptions = useMemo(() => {
        if (minQueryLength > 0 && trimmedQuery.length < minQueryLength) {
            return [];
        }

        const term = isTyping ? trimmedQuery.toLowerCase() : '';
        if (term === '') {
            return options;
        }

        return options.filter((option) => {
            const haystack = [
                option.label,
                option.description ?? '',
                option.keywords ?? '',
            ]
                .join(' ')
                .toLowerCase();

            return haystack.includes(term);
        });
    }, [options, isTyping, trimmedQuery, minQueryLength]);

    useEffect(() => {
        const handleOutsideMouseDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setIsFocused(false);
                setIsTyping(false);
                setQuery('');
            }
        };

        document.addEventListener('mousedown', handleOutsideMouseDown);

        return () => {
            document.removeEventListener('mousedown', handleOutsideMouseDown);
        };
    }, []);

    const safeHighlightIndex =
        filteredOptions.length === 0
            ? -1
            : Math.min(highlightedIndex, filteredOptions.length - 1);

    const selectOption = (option: SearchableSelectOption) => {
        onValueChange(option.value);
        setIsFocused(false);
        setIsTyping(false);
        setQuery('');
        setHighlightedIndex(0);
        inputRef.current?.blur();
    };

    const handleClear = () => {
        onValueChange('');
        setIsTyping(false);
        setQuery('');
        setHighlightedIndex(0);
        inputRef.current?.focus();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (disabled) {
            return;
        }

        if (event.key === 'ArrowDown' && open && filteredOptions.length > 0) {
            event.preventDefault();
            setHighlightedIndex(
                (current) => (current + 1) % filteredOptions.length,
            );

            return;
        }

        if (event.key === 'ArrowUp' && open && filteredOptions.length > 0) {
            event.preventDefault();
            setHighlightedIndex(
                (current) =>
                    (current - 1 + filteredOptions.length) %
                    filteredOptions.length,
            );

            return;
        }

        if (event.key === 'Enter' && open) {
            if (
                safeHighlightIndex >= 0 &&
                filteredOptions[safeHighlightIndex]
            ) {
                event.preventDefault();
                selectOption(filteredOptions[safeHighlightIndex]);
            }

            return;
        }

        if (event.key === 'Escape' && open) {
            event.preventDefault();
            setIsTyping(false);
            setQuery('');
        }
    };

    const displayValue = isTyping ? query : (selectedOption?.label ?? '');

    return (
        <div ref={containerRef} className={cn('relative w-full', className)}>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
                ref={inputRef}
                id={id}
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-autocomplete="list"
                autoComplete="off"
                disabled={disabled}
                value={displayValue}
                placeholder={placeholder}
                onFocus={(event) => {
                    if (!disabled) {
                        setIsFocused(true);
                        if (!isTyping && selectedOption) {
                            event.currentTarget.select();
                        }
                    }
                }}
                onChange={(event) => {
                    const nextValue = event.target.value;
                    setIsFocused(true);
                    setIsTyping(true);
                    setQuery(nextValue);
                    setHighlightedIndex(0);

                    if (nextValue === '' && value !== '') {
                        onValueChange('');
                    }
                }}
                onKeyDown={handleKeyDown}
                className={cn(
                    (!disabled && clearable && value !== '') ||
                        minQueryLength === 0
                        ? 'pr-8'
                        : 'pr-3',
                    'pl-8',
                    inputClassName,
                )}
            />

            {!disabled && clearable && value !== '' ? (
                <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(event) => {
                        event.preventDefault();
                        handleClear();
                    }}
                    aria-label="Hapus pilihan"
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                    <X className="size-3.5" />
                </button>
            ) : minQueryLength === 0 ? (
                <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
            ) : null}

            {open && (
                <div
                    role="listbox"
                    className="absolute right-0 left-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
                >
                    {filteredOptions.length === 0 ? (
                        <div className="px-3 py-2.5 text-center text-xs text-muted-foreground">
                            {emptyText}
                        </div>
                    ) : (
                        filteredOptions.map((option, optionIndex) => {
                            const isSelected = option.value === value;
                            const isHighlighted =
                                optionIndex === safeHighlightIndex;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onMouseEnter={() =>
                                        setHighlightedIndex(optionIndex)
                                    }
                                    onMouseDown={(event) => {
                                        event.preventDefault();
                                        selectOption(option);
                                    }}
                                    className={cn(
                                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors',
                                        isHighlighted
                                            ? 'bg-accent text-accent-foreground'
                                            : 'hover:bg-accent/70',
                                    )}
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium text-foreground">
                                            {option.label}
                                        </p>
                                        {option.description && (
                                            <p className="truncate text-[11px] text-muted-foreground">
                                                {option.description}
                                            </p>
                                        )}
                                    </div>
                                    {isSelected && (
                                        <Check className="size-3.5 shrink-0 text-brand" />
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}
