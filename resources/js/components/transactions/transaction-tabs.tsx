import { Link } from '@inertiajs/react';
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    ClipboardCheck,
    History,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { index as issuesIndex } from '@/routes/transactions/issues';
import { index as movementsIndex } from '@/routes/transactions/movements';
import { index as opnamesIndex } from '@/routes/transactions/opnames';
import { index as receiptsIndex } from '@/routes/transactions/receipts';

export type TransactionTabKey = 'receipts' | 'issues' | 'movements' | 'opnames';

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
        key: 'movements',
        label: 'Kartu Stok',
        href: movementsIndex(),
        icon: History,
    },
    {
        key: 'opnames',
        label: 'Stock Opname',
        href: opnamesIndex(),
        icon: ClipboardCheck,
    },
];

export function TransactionTabs({ active }: { active: TransactionTabKey }) {
    return (
        <nav
            aria-label="Navigasi modul transaksi"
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
