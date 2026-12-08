import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownToLine,
    Banknote,
    Calendar,
    Eye,
    PackagePlus,
    Plus,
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
} from '@/components/common';
import type {
    ActiveFilterChip,
    DataTableColumn,
    LaravelPaginator,
    SortDirection,
} from '@/components/common';
import { TransactionTabs } from '@/components/transactions/transaction-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePermission } from '@/hooks/use-permission';
import { formatCurrency, formatDate, formatQty } from '@/lib/format';
import { create, index, show } from '@/routes/transactions/receipts';
import type {
    GoodsReceiptRecord,
    GoodsReceiptStats,
    SupplierOption,
} from '@/types';

type Props = {
    receipts: LaravelPaginator<GoodsReceiptRecord>;
    stats: GoodsReceiptStats;
    suppliers: SupplierOption[];
    filters: {
        search: string;
        supplier_id: string;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

export default function GoodsReceiptsIndex({
    receipts,
    stats,
    suppliers,
    filters,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');

    const supplierOptions = useMemo(
        () =>
            suppliers.map((supplier) => ({
                value: String(supplier.id),
                label: supplier.name,
            })),
        [suppliers],
    );

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                supplier_id: filters.supplier_id,
                date_from: filters.date_from,
                date_to: filters.date_to,
                sort_by: filters.sort_by,
                sort_direction: filters.sort_direction,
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
    if (filters.supplier_id) {
        const matched = suppliers.find(
            (supplier) => String(supplier.id) === filters.supplier_id,
        );
        activeFilterChips.push({
            key: 'supplier_id',
            label: 'Supplier',
            valueLabel: matched?.name ?? filters.supplier_id,
            onRemove: () => applyQuery({ supplier_id: '', page: 1 }),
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
        filters.supplier_id ||
        filters.date_from ||
        filters.date_to,
    );

    const columns: DataTableColumn<GoodsReceiptRecord>[] = [
        {
            key: 'number',
            header: 'No. Dokumen',
            sortable: true,
            cell: (row) => (
                <Link
                    href={show(row.id)}
                    className="font-mono text-xs font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
                >
                    {row.number}
                </Link>
            ),
        },
        {
            key: 'received_date',
            header: 'Tanggal Terima',
            sortable: true,
            className: 'whitespace-nowrap text-xs text-muted-foreground',
            cell: (row) => formatDate(row.received_date),
        },
        {
            key: 'supplier',
            header: 'Supplier',
            cell: (row) => (
                <div className="min-w-[180px]">
                    <p className="font-medium text-foreground">
                        {row.supplier?.name ?? '—'}
                    </p>
                    {row.supplier_doc_no && (
                        <p className="text-xs text-muted-foreground">
                            SJ/Ref: {row.supplier_doc_no}
                        </p>
                    )}
                </div>
            ),
        },
        {
            key: 'items_count',
            header: 'Item',
            align: 'right',
            cell: (row) => (
                <span className="text-xs text-muted-foreground tabular-nums">
                    {row.items_count ?? 0} baris
                </span>
            ),
        },
        {
            key: 'total_value',
            header: 'Total Nilai',
            align: 'right',
            cell: (row) => (
                <span className="font-semibold text-foreground tabular-nums">
                    {formatCurrency(row.total_value)}
                </span>
            ),
        },
        {
            key: 'user',
            header: 'Dicatat Oleh',
            cell: (row) => (
                <span className="text-xs text-muted-foreground">
                    {row.user?.name ?? '—'}
                </span>
            ),
        },
        {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            headerClassName: 'w-20',
            cell: (row) => (
                <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                >
                    <Link href={show(row.id)}>
                        <Eye className="size-3.5" />
                        Detail
                    </Link>
                </Button>
            ),
        },
    ];

    return (
        <>
            <Head title="Barang Masuk" />

            <PageContainer>
                <TransactionTabs active="receipts" />

                <PageHeader
                    title="Barang Masuk (Penerimaan)"
                    description="Catat penerimaan barang dari supplier untuk menambah stok dan memperbarui HPP rata-rata secara otomatis."
                    badge={stats.total_count}
                    actions={
                        canManage ? (
                            <Button
                                asChild
                                size="sm"
                                className="h-9 bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Catat Barang Masuk
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total Dokumen"
                        value={stats.total_count}
                        icon={ArrowDownToLine}
                        tone="brand"
                        helper="seluruh penerimaan tercatat"
                    />
                    <StatCard
                        label="Penerimaan Bulan Ini"
                        value={stats.month_count}
                        icon={Calendar}
                        tone="default"
                        helper="dokumen bulan berjalan"
                    />
                    <StatCard
                        label="Total Qty Masuk"
                        value={formatQty(stats.month_qty)}
                        icon={PackagePlus}
                        tone="success"
                        helper="satuan dasar bulan ini"
                    />
                    <StatCard
                        label="Nilai Pembelian Bulan Ini"
                        value={formatCurrency(stats.month_value)}
                        icon={Banknote}
                        tone="brand"
                        helper="akumulasi nilai penerimaan"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={receipts.data}
                    rowKey={(row) => row.id}
                    sortBy={filters.sort_by}
                    sortDirection={filters.sort_direction}
                    onSort={(columnKey, direction) =>
                        applyQuery({
                            sort_by: columnKey,
                            sort_direction: direction,
                            page: 1,
                        })
                    }
                    toolbar={
                        <FilterBar
                            activeFilters={activeFilterChips}
                            hasActiveFilters={hasFilters}
                            onResetFilters={() =>
                                applyQuery({
                                    search: '',
                                    supplier_id: '',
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
                                placeholder="Cari no. dokumen, surat jalan, supplier..."
                            />
                            <FilterSelect
                                value={filters.supplier_id}
                                onValueChange={(value) =>
                                    applyQuery({ supplier_id: value, page: 1 })
                                }
                                options={supplierOptions}
                                placeholder="Semua supplier"
                                allLabel="Semua supplier"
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
                            paginator={receipts}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="penerimaan"
                        />
                    }
                    emptyState={{
                        icon: ArrowDownToLine,
                        title: hasFilters
                            ? 'Penerimaan tidak ditemukan'
                            : 'Belum ada transaksi barang masuk',
                        description: hasFilters
                            ? 'Ubah kata kunci pencarian atau rentang tanggal filter.'
                            : 'Catat penerimaan barang dari supplier untuk mulai memperbarui stok gudang.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        supplier_id: '',
                                        date_from: '',
                                        date_to: '',
                                        page: 1,
                                    })
                                }
                                className="cursor-pointer"
                            >
                                Reset Filter
                            </Button>
                        ) : canManage ? (
                            <Button
                                asChild
                                size="sm"
                                className="bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Catat Barang Masuk Pertama
                                </Link>
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>
        </>
    );
}

GoodsReceiptsIndex.layout = {
    breadcrumbs: [{ title: 'Barang Masuk', href: index() }],
};
