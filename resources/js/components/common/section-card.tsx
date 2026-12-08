import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type SectionCardProps = {
    title?: string;
    description?: string;
    actions?: ReactNode;
    footer?: ReactNode;
    noPadding?: boolean;
    compact?: boolean;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
};

export function SectionCard({
    title,
    description,
    actions,
    footer,
    noPadding = false,
    compact = false,
    children,
    className,
    contentClassName,
}: SectionCardProps) {
    const hasHeader = Boolean(title || description || actions);

    return (
        <section
            className={cn(
                'rounded-xl border border-border bg-card text-card-foreground',
                className,
            )}
        >
            {hasHeader && (
                <div
                    className={cn(
                        'flex flex-col gap-1.5 border-b border-border sm:flex-row sm:items-center sm:justify-between',
                        compact ? 'px-4 py-2.5' : 'px-4 py-3.5 sm:px-5',
                    )}
                >
                    <div className="min-w-0">
                        {title && (
                            <h2
                                className={cn(
                                    'font-semibold tracking-tight text-slate-900 dark:text-slate-100',
                                    compact ? 'text-sm' : 'text-[15px]',
                                )}
                            >
                                {title}
                            </h2>
                        )}
                        {description && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
                    {actions && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {actions}
                        </div>
                    )}
                </div>
            )}

            <div
                className={cn(
                    !noPadding && (compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'),
                    contentClassName,
                )}
            >
                {children}
            </div>

            {footer && (
                <div
                    className={cn(
                        'rounded-b-xl border-t border-border bg-slate-50/40 dark:bg-slate-900/30',
                        compact ? 'px-4 py-2.5' : 'px-4 py-3 sm:px-5',
                    )}
                >
                    {footer}
                </div>
            )}
        </section>
    );
}
