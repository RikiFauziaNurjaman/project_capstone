import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    ClipboardCheck,
    History,
} from 'lucide-react';
import { useCallback, useMemo } from 'react';
import {
    DataTable,
    FilterBar,
    FilterSelect,
    PageContainer,
    PageHeader,
    Pagination,
    SearchInput,
    StatCard,
    StatCardGrid,
    StatusBadge,
} from '@/components/common';
import type {
    ActiveFilterChip,
    DataTableColumn,
    LaravelPaginator,
    StatusBadgeVariant,
} from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    formatCurrency,
    formatDate,
    formatDateTime,
    formatQty,
} from '@/lib/format';
import { show as showIssue } from '@/routes/transactions/issues';
import { index } from '@/routes/transactions/movements';
import { show as showOpname } from '@/routes/transactions/opnames';
import { show as showReceipt } from '@/routes/transactions/receipts';
import { show as showReturn } from '@/routes/transactions/returns';
import type {
    EnumOption,
    StockMovementRecord,
    StockMovementStats,
    StockMovementTypeValue,
} from '@/types';

type ItemFilterOption = {
    id: number;
    sku: string;
    name: string;
};

type Props = {
    movements: LaravelPaginator<StockMovementRecord>;
    stats: StockMovementStats;
    items: ItemFilterOption[];
    types: EnumOption[];
    filters: {
        search: string;
        item_id: string;
        type: string;
        date_from: string;
        date_to: string;
        per_page: number;
    };
};

const TYPE_VARIANT: Record<StockMovementTypeValue, StatusBadgeVariant> = {
    initial: 'neutral',
    in: 'success',
    out: 'danger',
    return: 'info',
    adjustment: 'warning',
};

export default function StockMovementsIndex({
    movements,
    stats,
    items,
    types,
    filters,
}: Props) {
    const itemSelectOptions = useMemo(
        () =>
            items.map((item) => ({
                value: String(item.id),
                label: `${item.sku} — ${item.name}`,
            })),
        [items],
    );

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                item_id: filters.item_id,
                type: filters.type,
                date_from: filters.date_from,
                date_to: filters.date_to,
                per_page: filters.per_page,
                ...overrides,
            };

            const cleaned = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) =>
                        value !== '' && value !== undefined && value !== null,
                ),
            );

            router.get(index.url(), cleaned, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        },
        [filters],
    );

    const activeFilterChips: ActiveFilterChip[] = [];
    if (filters.item_id) {
        const matched = items.find(
            (item) => String(item.id) === filters.item_id,
        );
        activeFilterChips.push({
            key: 'item_id',
            label: 'Barang',
            valueLabel: matched
                ? `${matched.sku} — ${matched.name}`
                : filters.item_id,
            onRemove: () => applyQuery({ item_id: '', page: 1 }),
        });
    }
    if (filters.type) {
        const matched = types.find((type) => type.value === filters.type);
        activeFilterChips.push({
            key: 'type',
            label: 'Tipe',
            valueLabel: matched?.label ?? filters.type,
            onRemove: () => applyQuery({ type: '', page: 1 }),
        });
    }
    if (filters.date_from) {
        activeFilterChips.push({
            key: 'date_from',
            label: 'Dari',
            valueLabel: formatDate(filters.date_from),
            onRemove: () => applyQuery({ date_from: '', page: 1 }),
        });
    }
    if (filters.date_to) {
        activeFilterChips.push({
            key: 'date_to',
            label: 'Sampai',
            valueLabel: formatDate(filters.date_to),
            onRemove: () => applyQuery({ date_to: '', page: 1 }),
        });
    }

    const hasFilters = Boolean(
        filters.search ||
        filters.item_id ||
        filters.type ||
        filters.date_from ||
        filters.date_to,
    );

    const renderReferenceLink = (row: StockMovementRecord) => {
        if (!row.reference_id || !row.reference_number) {
            return <span className="text-xs text-muted-foreground">—</span>;
        }

        const href =
            row.reference_kind === 'receipt'
                ? showReceipt(row.reference_id)
                : row.reference_kind === 'issue'
                  ? showIssue(row.reference_id)
                  : row.reference_kind === 'return'
                    ? showReturn(row.reference_id)
                    : row.reference_kind === 'opname'
                      ? showOpname(row.reference_id)
                      : null;

        if (!href) {
            return (
                <span className="font-mono text-xs text-muted-foreground">
                    {row.reference_number}
                </span>
            );
        }

        return (
            <Link
                href={href}
                className="font-mono text-xs font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
            >
                {row.reference_number}
            </Link>
        );
    };

    const columns: DataTableColumn<StockMovementRecord>[] = [
        {
            key: 'moved_at',
            header: 'Waktu Mutasi',
            className: 'whitespace-nowrap text-xs text-muted-foreground',
            cell: (row) => formatDateTime(row.moved_at),
        },
        {
            key: 'item',
            header: 'Barang',
            cell: (row) => (
                <div className="min-w-[200px]">
                    <p className="font-medium text-foreground">
                        {row.item?.name ?? '—'}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                        {row.item?.sku ?? '—'}
                    </p>
                </div>
            ),
        },
        {
            key: 'type',
            header: 'Tipe',
            cell: (row) => (
                <StatusBadge
                    variant={TYPE_VARIANT[row.type] ?? 'neutral'}
                    dot={false}
                >
                    {row.type_label}
                </StatusBadge>
            ),
        },
        {
            key: 'reference',
            header: 'Dokumen Referensi',
            cell: renderReferenceLink,
        },
        {
            key: 'qty',
            header: 'Perubahan',
            align: 'right',
            cell: (row) => {
                const qty = Number(row.qty);
                const prefix = qty > 0 ? '+' : '';
                const unitCode = row.item?.unit?.code ?? '';

                return (
                    <span
                        className={
                            qty > 0
                                ? 'font-semibold text-emerald-600 tabular-nums dark:text-emerald-400'
                                : qty < 0
                                  ? 'font-semibold text-destructive tabular-nums'
                                  : 'font-medium text-muted-foreground tabular-nums'
                        }
                    >
                        {prefix}
                        {formatQty(qty)}{' '}
                        <span className="text-xs font-normal text-muted-foreground">
                            {unitCode}
                        </span>
                    </span>
                );
            },
        },
        {
            key: 'qty_after',
            header: 'Saldo Akhir',
            align: 'right',
            cell: (row) => (
                <span className="font-semibold text-foreground tabular-nums">
                    {formatQty(row.qty_after)}{' '}
                    <span className="text-xs font-normal text-muted-foreground">
                        {row.item?.unit?.code ?? ''}
                    </span>
                </span>
            ),
        },
        {
            key: 'unit_cost',
            header: 'Harga / HPP',
            align: 'right',
            cell: (row) => (
                <span className="text-xs text-muted-foreground tabular-nums">
                    {formatCurrency(row.unit_cost)}
                </span>
            ),
        },
    ];

    return (
        <>
            <Head title="Kartu Stok & Mutasi" />

            <PageContainer>
                <PageHeader
                    title="Stok & Kartu Mutasi"
                    description="Pantau buku besar seluruh pergerakan stok masuk, keluar, stok awal, dan penyesuaian opname."
                    badge={stats.total_count}
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total Mutasi"
                        value={stats.total_count}
                        icon={History}
                        tone="brand"
                        helper="seluruh entri kartu stok"
                    />
                    <StatCard
                        label="Mutasi Masuk"
                        value={stats.in_count}
                        icon={ArrowDownToLine}
                        tone="success"
                        helper="dari penerimaan barang"
                    />
                    <StatCard
                        label="Mutasi Keluar"
                        value={stats.out_count}
                        icon={ArrowUpFromLine}
                        tone="danger"
                        helper="dari pengeluaran barang"
                    />
                    <StatCard
                        label="Penyesuaian Opname"
                        value={stats.adjustment_count}
                        icon={ClipboardCheck}
                        tone="warning"
                        helper="dari selisih stock opname"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={movements.data}
                    rowKey={(row) => row.id}
                    toolbar={
                        <FilterBar
                            activeFilters={activeFilterChips}
                            hasActiveFilters={hasFilters}
                            onResetFilters={() =>
                                applyQuery({
                                    search: '',
                                    item_id: '',
                                    type: '',
                                    date_from: '',
                                    date_to: '',
                                    page: 1,
                                })
                            }
                        >
                            <SearchInput
                                value={filters.search}
                                onChange={(value) =>
                                    applyQuery({ search: value, page: 1 })
                                }
                                debounceMs={300}
                                placeholder="Cari SKU atau nama barang..."
                            />
                            <FilterSelect
                                value={filters.item_id}
                                onValueChange={(value) =>
                                    applyQuery({ item_id: value, page: 1 })
                                }
                                options={itemSelectOptions}
                                placeholder="Semua barang"
                                allLabel="Semua barang"
                            />
                            <FilterSelect
                                value={filters.type}
                                onValueChange={(value) =>
                                    applyQuery({ type: value, page: 1 })
                                }
                                options={types}
                                placeholder="Semua tipe"
                                allLabel="Semua tipe"
                            />
                            <Input
                                type="date"
                                aria-label="Tanggal mulai"
                                value={filters.date_from}
                                onChange={(event) =>
                                    applyQuery({
                                        date_from: event.target.value,
                                        page: 1,
                                    })
                                }
                                className="h-9 w-[150px] text-xs"
                            />
                            <Input
                                type="date"
                                aria-label="Tanggal akhir"
                                value={filters.date_to}
                                onChange={(event) =>
                                    applyQuery({
                                        date_to: event.target.value,
                                        page: 1,
                                    })
                                }
                                className="h-9 w-[150px] text-xs"
                            />
                        </FilterBar>
                    }
                    footer={
                        <Pagination
                            paginator={movements}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="mutasi"
                        />
                    }
                    emptyState={{
                        icon: History,
                        title: hasFilters
                            ? 'Riwayat mutasi tidak ditemukan'
                            : 'Belum ada riwayat mutasi stok',
                        description: hasFilters
                            ? 'Ubah filter barang, tipe mutasi, atau rentang tanggal.'
                            : 'Mutasi stok akan tercatat otomatis saat barang masuk, barang keluar, atau stock opname dilakukan.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        item_id: '',
                                        type: '',
                                        date_from: '',
                                        date_to: '',
                                        page: 1,
                                    })
                                }
                                className="cursor-pointer"
                            >
                                Reset Filter
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>
        </>
    );
}

StockMovementsIndex.layout = {
    breadcrumbs: [{ title: 'Stok', href: index() }],
};
