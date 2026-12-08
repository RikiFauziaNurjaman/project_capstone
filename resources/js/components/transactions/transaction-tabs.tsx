import { Link } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, Undo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { index as issuesIndex } from '@/routes/transactions/issues';
import { index as receiptsIndex } from '@/routes/transactions/receipts';
import { index as returnsIndex } from '@/routes/transactions/returns';

export type TransactionTabKey = 'receipts' | 'issues' | 'returns';

const TABS: Array<{
    key: TransactionTabKey;
    label: string;
    href: ReturnType<typeof receiptsIndex>;
    icon: typeof ArrowDownToLine;
}> = [
    {
        key: 'receipts',
        label: 'Barang Masuk',
        href: receiptsIndex(),
        icon: ArrowDownToLine,
    },
    {
        key: 'issues',
        label: 'Barang Keluar',
        href: issuesIndex(),
        icon: ArrowUpFromLine,
    },
    {
        key: 'returns',
        label: 'Barang Kembali',
        href: returnsIndex(),
        icon: Undo2,
    },
];

export function TransactionTabs({ active }: { active: TransactionTabKey }) {
    return (
        <nav
            aria-label="Navigasi barang masuk dan keluar"
            className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3 print:hidden"
        >
            {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.key === active;

                return (
                    <Link
                        key={tab.key}
                        href={tab.href}
                        prefetch
                        className={cn(
                            'inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-[13px] font-medium transition-colors',
                            isActive
                                ? 'bg-brand text-white shadow-xs'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                    >
                        <Icon className="size-4 shrink-0" />
                        <span>{tab.label}</span>
                    </Link>
                );
            })}
        </nav>
    );
}
