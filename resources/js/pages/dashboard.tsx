import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownToLine,
    ArrowLeftRight,
    ArrowRight,
    ArrowUpFromLine,
    Box,
    Clock,
    History,
    MoreHorizontal,
    Pencil,
    Plus,
    Wallet,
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
    SectionCard,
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
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { usePermission } from '@/hooks/use-permission';
import {
    formatCurrency,
    formatDate,
    formatDateTime,
    formatQty,
} from '@/lib/format';
import { dashboard } from '@/routes';
import { create as createItem, edit as editItem } from '@/routes/master/items';
import {
    create as createIssue,
    show as showIssue,
} from '@/routes/transactions/issues';
import { index as movementsIndex } from '@/routes/transactions/movements';
import { show as showOpname } from '@/routes/transactions/opnames';
import {
    create as createReceipt,
    show as showReceipt,
} from '@/routes/transactions/receipts';
import {
    index as returnsIndex,
    show as showReturn,
} from '@/routes/transactions/returns';
import type {
    CategoryOption,
    GoodsReturnRecord,
    StockMovementRecord,
    StockMovementTypeValue,
    UnitOption,
} from '@/types';

type DashboardItemRow = {
    id: number;
    sku: string;
    name: string;
    stock_qty: string;
    min_stock: string;
    avg_cost: string;
    stock_value: string | number;
    updated_at: string;
    category?: CategoryOption | null;
    unit?: UnitOption | null;
};

type DashboardStats = {
    active_items_count: number;
    total_inventory_value: number;
    out_of_stock_count: number;
    low_stock_count: number;
    critical_stock_count: number;
    normal_stock_count: number;
    month_receipts_count: number;
    month_issues_count: number;
    pending_returns_count: number;
};

type Props = {
    stats: DashboardStats;
    items: LaravelPaginator<DashboardItemRow>;
    categories: CategoryOption[];
    recentMovements: StockMovementRecord[];
    pendingReturns: GoodsReturnRecord[];
    filters: {
        search: string;
        category_id: string;
        stock_status: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

const STOCK_STATUS_OPTIONS = [
    { value: 'critical', label: 'Perlu Restok (Habis & Menipis)' },
    { value: 'out', label: 'Stok Habis' },
    { value: 'low', label: 'Stok Menipis' },
    { value: 'normal', label: 'Stok Normal' },
];

const MOVEMENT_TYPE_VARIANT: Record<
    StockMovementTypeValue,
    StatusBadgeVariant
> = {
    initial: 'neutral',
    in: 'success',
    out: 'danger',
    return: 'info',
    adjustment: 'warning',
};

function resolveStockStatus(row: DashboardItemRow): {
    label: string;
    variant: StatusBadgeVariant;
} {
    const qty = Number(row.stock_qty);
    const min = Number(row.min_stock);

    if (qty <= 0) {
        return { label: 'Stok Habis', variant: 'danger' };
    }

    if (qty <= min) {
        return { label: 'Stok Menipis', variant: 'warning' };
    }

    return { label: 'Normal', variant: 'success' };
}

export default function Dashboard({
    stats,
    items,
    categories,
    recentMovements,
    pendingReturns,
    filters,
}: Props) {
    const { can, canAny } = usePermission();
    const canManageItems = can('master.items.manage');
    const canManageTransactions = can('transactions.manage');
    const canViewTransactions = canAny([
        'transactions.view',
        'transactions.manage',
        'transactions.approve',
    ]);
    const canApproveReturns = can('transactions.approve');

    const categoryOptions = useMemo(
        () =>
            categories.map((category) => ({
                value: String(category.id),
                label: category.name,
            })),
        [categories],
    );

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                category_id: filters.category_id,
                stock_status: filters.stock_status,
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

            router.get(dashboard.url(), cleaned, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        },
        [filters],
    );

    const activeFilterChips: ActiveFilterChip[] = [];
    if (filters.category_id) {
        const matched = categories.find(
            (cat) => String(cat.id) === filters.category_id,
        );
        activeFilterChips.push({
            key: 'category_id',
            label: 'Kategori',
            valueLabel: matched?.name ?? filters.category_id,
            onRemove: () => applyQuery({ category_id: '', page: 1 }),
        });
    }
    if (filters.stock_status) {
        const matched = STOCK_STATUS_OPTIONS.find(
            (opt) => opt.value === filters.stock_status,
        );
        activeFilterChips.push({
            key: 'stock_status',
            label: 'Status Stok',
            valueLabel: matched?.label ?? filters.stock_status,
            onRemove: () => applyQuery({ stock_status: '', page: 1 }),
        });
    }

    const hasFilters = Boolean(
        filters.search || filters.category_id || filters.stock_status,
    );

    const columns: DataTableColumn<DashboardItemRow>[] = [
        {
            key: 'sku',
            header: 'Kode SKU',
            sortable: true,
            cell: (row) => (
                <span className="font-mono text-xs font-semibold text-foreground">
                    {row.sku}
                </span>
            ),
        },
        {
            key: 'name',
            header: 'Nama Barang',
            sortable: true,
            cell: (row) => (
                <div className="min-w-[200px]">
                    <p className="font-medium text-foreground">{row.name}</p>
                    <p className="text-xs text-muted-foreground">
                        {row.category?.name ?? 'Tanpa kategori'}
                    </p>
                </div>
            ),
        },
        {
            key: 'stock_qty',
            header: 'Stok / Min.',
            align: 'right',
            sortable: true,
            cell: (row) => {
                const unitCode = row.unit?.code ?? '';

                return (
                    <div className="text-right tabular-nums">
                        <span className="font-semibold text-foreground">
                            {formatQty(row.stock_qty)}
                        </span>{' '}
                        <span className="text-xs text-muted-foreground">
                            {unitCode}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                            Min. {formatQty(row.min_stock)} {unitCode}
                        </p>
                    </div>
                );
            },
        },
        {
            key: 'stock_value',
            header: 'Nilai Persediaan',
            align: 'right',
            sortable: true,
            cell: (row) => (
                <div className="text-right tabular-nums">
                    <span className="font-medium text-foreground">
                        {formatCurrency(row.stock_value)}
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                        HPP {formatCurrency(row.avg_cost)}
                    </p>
                </div>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            cell: (row) => {
                const statusMeta = resolveStockStatus(row);

                return (
                    <StatusBadge variant={statusMeta.variant}>
                        {statusMeta.label}
                    </StatusBadge>
                );
            },
        },
        {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            headerClassName: 'w-16',
            cell: (row) => (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Aksi untuk ${row.name}`}
                            className="size-8 cursor-pointer text-muted-foreground hover:text-foreground"
                        >
                            <MoreHorizontal className="size-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        {canViewTransactions && (
                            <DropdownMenuItem
                                asChild
                                className="cursor-pointer"
                            >
                                <Link
                                    href={movementsIndex({
                                        query: { item_id: row.id },
                                    })}
                                >
                                    <History className="size-4" />
                                    Lihat Kartu Stok
                                </Link>
                            </DropdownMenuItem>
                        )}
                        {canManageTransactions && (
                            <DropdownMenuItem
                                asChild
                                className="cursor-pointer"
                            >
                                <Link href={createReceipt()}>
                                    <ArrowDownToLine className="size-4" />
                                    Catat Barang Masuk
                                </Link>
                            </DropdownMenuItem>
                        )}
                        {canManageItems && (
                            <DropdownMenuItem
                                asChild
                                className="cursor-pointer"
                            >
                                <Link href={editItem(row.id)}>
                                    <Pencil className="size-4" />
                                    Ubah Data Barang
                                </Link>
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            ),
        },
    ];

    const renderMovementReference = (row: StockMovementRecord) => {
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

    const totalMonthTransactions =
        stats.month_receipts_count + stats.month_issues_count;

    return (
        <>
            <Head title="Ringkasan" />

            <PageContainer>
                <PageHeader
                    title="Ringkasan Inventaris"
                    description="Pantau ketersediaan stok, valuasi persediaan, antrean persetujuan barang kembali, dan mutasi terbaru secara real-time."
                    badge={stats.active_items_count}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            {canManageTransactions && (
                                <>
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="h-9"
                                    >
                                        <Link href={createReceipt()}>
                                            <ArrowDownToLine className="size-4" />
                                            Barang Masuk
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="h-9"
                                    >
                                        <Link href={createIssue()}>
                                            <ArrowUpFromLine className="size-4" />
                                            Barang Keluar
                                        </Link>
                                    </Button>
                                </>
                            )}
                            {canManageItems && (
                                <Button
                                    asChild
                                    size="sm"
                                    className="h-9 bg-brand text-white hover:bg-[#e0651f]"
                                >
                                    <Link href={createItem()}>
                                        <Plus className="size-4" />
                                        Tambah Barang
                                    </Link>
                                </Button>
                            )}
                        </div>
                    }
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="SKU Aktif"
                        value={stats.active_items_count}
                        icon={Box}
                        tone="brand"
                        helper={`${stats.normal_stock_count} stok dalam kondisi normal`}
                    />
                    <StatCard
                        label="Total Nilai Persediaan"
                        value={formatCurrency(stats.total_inventory_value)}
                        icon={Wallet}
                        tone="success"
                        helper="berdasarkan HPP rata-rata aktif"
                    />
                    <StatCard
                        label="Stok Perlu Restok"
                        value={stats.critical_stock_count}
                        icon={AlertTriangle}
                        tone={
                            stats.out_of_stock_count > 0
                                ? 'danger'
                                : stats.low_stock_count > 0
                                  ? 'warning'
                                  : 'default'
                        }
                        delta={
                            stats.critical_stock_count > 0
                                ? {
                                      label: `${stats.out_of_stock_count} habis • ${stats.low_stock_count} menipis`,
                                      trend: 'down',
                                  }
                                : undefined
                        }
                        helper={
                            stats.critical_stock_count > 0
                                ? 'prioritas pengadaan'
                                : 'semua stok di atas batas minimum'
                        }
                    />
                    <StatCard
                        label="Transaksi Bulan Ini"
                        value={totalMonthTransactions}
                        icon={ArrowLeftRight}
                        tone="default"
                        delta={
                            stats.pending_returns_count > 0
                                ? {
                                      label: `${stats.pending_returns_count} retur pending`,
                                      trend: 'neutral',
                                  }
                                : undefined
                        }
                        helper={`${stats.month_receipts_count} masuk • ${stats.month_issues_count} keluar`}
                    />
                </StatCardGrid>

                {canViewTransactions && pendingReturns.length > 0 && (
                    <SectionCard
                        compact
                        title={`Menunggu Persetujuan Barang Kembali (${stats.pending_returns_count})`}
                        description={
                            canApproveReturns
                                ? 'Tinjau pengajuan barang sisa dari tukang/staff agar item kondisi baik segera masuk kembali ke stok.'
                                : 'Daftar pengajuan barang kembali yang sedang menunggu verifikasi admin.'
                        }
                        actions={
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                            >
                                <Link
                                    href={returnsIndex({
                                        query: { status: 'pending' },
                                    })}
                                >
                                    Lihat Semua
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                        contentClassName="p-0"
                    >
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>No. Retur</TableHead>
                                        <TableHead>Tgl Kembali</TableHead>
                                        <TableHead>
                                            Ref. Barang Keluar
                                        </TableHead>
                                        <TableHead>Dikembalikan Oleh</TableHead>
                                        <TableHead className="text-right">
                                            Item / Qty
                                        </TableHead>
                                        <TableHead className="w-36 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {pendingReturns.map((ret) => (
                                        <TableRow key={ret.id}>
                                            <TableCell>
                                                <Link
                                                    href={showReturn(ret.id)}
                                                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
                                                >
                                                    <Clock className="size-3.5 text-amber-500" />
                                                    {ret.number}
                                                </Link>
                                            </TableCell>
                                            <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                                                {formatDate(ret.return_date)}
                                            </TableCell>
                                            <TableCell>
                                                {ret.goods_issue ? (
                                                    <div>
                                                        <span className="font-mono text-xs font-medium text-foreground">
                                                            {
                                                                ret.goods_issue
                                                                    .number
                                                            }
                                                        </span>
                                                        {ret.goods_issue
                                                            .job_reference && (
                                                            <p className="text-[11px] text-muted-foreground">
                                                                {
                                                                    ret
                                                                        .goods_issue
                                                                        .job_reference
                                                                }
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        —
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-sm font-medium text-foreground">
                                                {ret.returned_by}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums">
                                                <span className="font-semibold text-foreground">
                                                    {formatQty(ret.total_qty)}
                                                </span>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {ret.items_count ?? 0} baris
                                                </p>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant={
                                                        canApproveReturns
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    className={
                                                        canApproveReturns
                                                            ? 'h-8 bg-brand text-xs text-white hover:bg-[#e0651f]'
                                                            : 'h-8 text-xs'
                                                    }
                                                >
                                                    <Link
                                                        href={showReturn(
                                                            ret.id,
                                                        )}
                                                    >
                                                        {canApproveReturns
                                                            ? 'Tinjau & Setujui'
                                                            : 'Lihat Detail'}
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </SectionCard>
                )}

                <DataTable
                    columns={columns}
                    data={items.data}
                    rowKey={(row) => row.id}
                    sortBy={
                        filters.sort_by === 'priority'
                            ? undefined
                            : filters.sort_by
                    }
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
                                    category_id: '',
                                    stock_status: '',
                                    sort_by: 'priority',
                                    sort_direction: 'asc',
                                    page: 1,
                                })
                            }
                            actions={
                                stats.critical_stock_count > 0 &&
                                filters.stock_status !== 'critical' ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            applyQuery({
                                                stock_status: 'critical',
                                                page: 1,
                                            })
                                        }
                                        className="h-9 cursor-pointer border-amber-500/40 text-xs text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                                    >
                                        <AlertTriangle className="size-3.5" />
                                        Perlu Restok (
                                        {stats.critical_stock_count})
                                    </Button>
                                ) : undefined
                            }
                        >
                            <SearchInput
                                value={filters.search}
                                onChange={(value) =>
                                    applyQuery({ search: value, page: 1 })
                                }
                                debounceMs={300}
                                placeholder="Cari SKU, nama barang, atau kategori..."
                            />
                            <FilterSelect
                                value={filters.category_id}
                                onValueChange={(value) =>
                                    applyQuery({ category_id: value, page: 1 })
                                }
                                options={categoryOptions}
                                placeholder="Semua kategori"
                                allLabel="Semua kategori"
                            />
                            <FilterSelect
                                value={filters.stock_status}
                                onValueChange={(value) =>
                                    applyQuery({ stock_status: value, page: 1 })
                                }
                                options={STOCK_STATUS_OPTIONS}
                                placeholder="Semua status stok"
                                allLabel="Semua status stok"
                            />
                        </FilterBar>
                    }
                    footer={
                        <Pagination
                            paginator={items}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            perPageOptions={[10, 25, 50]}
                            itemLabel="barang"
                        />
                    }
                    emptyState={{
                        icon: Box,
                        title: hasFilters
                            ? 'Barang tidak ditemukan'
                            : 'Belum ada barang aktif terdaftar',
                        description: hasFilters
                            ? 'Coba ubah kata kunci pencarian atau reset filter kategori dan status stok.'
                            : 'Tambahkan master barang terlebih dahulu untuk mulai memantau stok persediaan.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        category_id: '',
                                        stock_status: '',
                                        page: 1,
                                    })
                                }
                                className="cursor-pointer"
                            >
                                Reset Filter
                            </Button>
                        ) : canManageItems ? (
                            <Button
                                asChild
                                size="sm"
                                className="bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Link href={createItem()}>
                                    <Plus className="size-4" />
                                    Tambah Barang Pertama
                                </Link>
                            </Button>
                        ) : undefined,
                    }}
                />

                {canViewTransactions && (
                    <SectionCard
                        compact
                        title="Mutasi Stok Terbaru"
                        description="8 pergerakan stok terakhir dari penerimaan, pengeluaran, barang kembali, dan stock opname."
                        actions={
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                            >
                                <Link href={movementsIndex()}>
                                    Lihat Kartu Stok
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        }
                        contentClassName="p-0"
                    >
                        {recentMovements.length === 0 ? (
                            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                                Belum ada mutasi stok tercatat.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Waktu</TableHead>
                                            <TableHead>Barang</TableHead>
                                            <TableHead>Tipe</TableHead>
                                            <TableHead>Referensi</TableHead>
                                            <TableHead className="text-right">
                                                Perubahan
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Saldo Akhir
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {recentMovements.map((movement) => {
                                            const qty = Number(movement.qty);
                                            const prefix = qty > 0 ? '+' : '';
                                            const unitCode =
                                                movement.item?.unit?.code ?? '';

                                            return (
                                                <TableRow key={movement.id}>
                                                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                                                        {formatDateTime(
                                                            movement.moved_at,
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="text-sm font-medium text-foreground">
                                                            {movement.item
                                                                ?.name ?? '—'}
                                                        </p>
                                                        <p className="font-mono text-[11px] text-muted-foreground">
                                                            {movement.item
                                                                ?.sku ?? '—'}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <StatusBadge
                                                            variant={
                                                                MOVEMENT_TYPE_VARIANT[
                                                                    movement
                                                                        .type
                                                                ] ?? 'neutral'
                                                            }
                                                            dot={false}
                                                        >
                                                            {
                                                                movement.type_label
                                                            }
                                                        </StatusBadge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {renderMovementReference(
                                                            movement,
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right tabular-nums">
                                                        <span
                                                            className={
                                                                qty > 0
                                                                    ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                                                    : qty < 0
                                                                      ? 'font-semibold text-destructive'
                                                                      : 'text-muted-foreground'
                                                            }
                                                        >
                                                            {prefix}
                                                            {formatQty(
                                                                qty,
                                                            )}{' '}
                                                            <span className="text-xs font-normal text-muted-foreground">
                                                                {unitCode}
                                                            </span>
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold tabular-nums">
                                                        {formatQty(
                                                            movement.qty_after,
                                                        )}{' '}
                                                        <span className="text-xs font-normal text-muted-foreground">
                                                            {unitCode}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </SectionCard>
                )}
            </PageContainer>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Ringkasan',
            href: dashboard(),
        },
    ],
};
