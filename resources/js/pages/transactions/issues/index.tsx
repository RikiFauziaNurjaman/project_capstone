import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowUpFromLine,
    Calendar,
    Eye,
    Factory,
    PackageMinus,
    Plus,
} from 'lucide-react';
import { useCallback } from 'react';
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
    SortDirection,
    StatusBadgeVariant,
} from '@/components/common';
import { TransactionTabs } from '@/components/transactions/transaction-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePermission } from '@/hooks/use-permission';
import { formatDate, formatQty } from '@/lib/format';
import { create, index, show } from '@/routes/transactions/issues';
import type {
    EnumOption,
    GoodsIssuePurposeValue,
    GoodsIssueRecord,
    GoodsIssueStats,
} from '@/types';

type Props = {
    issues: LaravelPaginator<GoodsIssueRecord>;
    stats: GoodsIssueStats;
    purposes: EnumOption[];
    filters: {
        search: string;
        purpose: string;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

const PURPOSE_META: Record<
    GoodsIssuePurposeValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    production: { label: 'Produksi', variant: 'brand' },
    installation: { label: 'Instalasi Lapangan', variant: 'info' },
    operational: { label: 'Operasional', variant: 'neutral' },
    damaged: { label: 'Rusak / Hilang', variant: 'danger' },
    other: { label: 'Lainnya', variant: 'neutral' },
};

export default function GoodsIssuesIndex({
    issues,
    stats,
    purposes,
    filters,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                purpose: filters.purpose,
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
    if (filters.purpose) {
        const matched = purposes.find(
            (purpose) => purpose.value === filters.purpose,
        );
        activeFilterChips.push({
            key: 'purpose',
            label: 'Tujuan',
            valueLabel: matched?.label ?? filters.purpose,
            onRemove: () => applyQuery({ purpose: '', page: 1 }),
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
        filters.purpose ||
        filters.date_from ||
        filters.date_to,
    );

    const columns: DataTableColumn<GoodsIssueRecord>[] = [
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
            key: 'issued_date',
            header: 'Tanggal Keluar',
            sortable: true,
            className: 'whitespace-nowrap text-xs text-muted-foreground',
            cell: (row) => formatDate(row.issued_date),
        },
        {
            key: 'purpose',
            header: 'Tujuan',
            cell: (row) => {
                const meta = PURPOSE_META[row.purpose] ?? {
                    label: row.purpose,
                    variant: 'neutral' as const,
                };

                return (
                    <StatusBadge variant={meta.variant} dot={false}>
                        {meta.label}
                    </StatusBadge>
                );
            },
        },
        {
            key: 'job_reference',
            header: 'Referensi Proyek / Kerja',
            cell: (row) =>
                row.job_reference ? (
                    <span className="font-medium text-foreground">
                        {row.job_reference}
                    </span>
                ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                ),
        },
        {
            key: 'items_count',
            header: 'Item / Qty',
            align: 'right',
            cell: (row) => (
                <div className="text-right tabular-nums">
                    <span className="font-semibold text-foreground">
                        {formatQty(row.total_qty)}
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                        {row.items_count ?? 0} baris
                    </p>
                </div>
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
            <Head title="Barang Keluar" />

            <PageContainer>
                <TransactionTabs active="issues" />

                <PageHeader
                    title="Barang Keluar (Pengeluaran)"
                    description="Catat pengeluaran material untuk produksi, instalasi, atau operasional dengan validasi stok otomatis."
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
                                    Catat Barang Keluar
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total Dokumen"
                        value={stats.total_count}
                        icon={ArrowUpFromLine}
                        tone="brand"
                        helper="seluruh pengeluaran tercatat"
                    />
                    <StatCard
                        label="Pengeluaran Bulan Ini"
                        value={stats.month_count}
                        icon={Calendar}
                        tone="default"
                        helper="dokumen bulan berjalan"
                    />
                    <StatCard
                        label="Untuk Produksi"
                        value={stats.production_count}
                        icon={Factory}
                        tone="warning"
                        helper="total dokumen produksi"
                    />
                    <StatCard
                        label="Total Qty Keluar"
                        value={formatQty(stats.month_qty)}
                        icon={PackageMinus}
                        tone="danger"
                        helper="satuan dasar bulan ini"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={issues.data}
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
                                    purpose: '',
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
                                placeholder="Cari no. dokumen atau referensi proyek..."
                            />
                            <FilterSelect
                                value={filters.purpose}
                                onValueChange={(value) =>
                                    applyQuery({ purpose: value, page: 1 })
                                }
                                options={purposes}
                                placeholder="Semua tujuan"
                                allLabel="Semua tujuan"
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
                            paginator={issues}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="pengeluaran"
                        />
                    }
                    emptyState={{
                        icon: ArrowUpFromLine,
                        title: hasFilters
                            ? 'Pengeluaran tidak ditemukan'
                            : 'Belum ada transaksi barang keluar',
                        description: hasFilters
                            ? 'Ubah kata kunci pencarian atau filter tujuan/tanggal.'
                            : 'Catat pengeluaran material saat barang diambil untuk produksi, instalasi, atau operasional.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        purpose: '',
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
                                    Catat Barang Keluar Pertama
                                </Link>
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>
        </>
    );
}

GoodsIssuesIndex.layout = {
    breadcrumbs: [{ title: 'Barang Keluar', href: index() }],
};
