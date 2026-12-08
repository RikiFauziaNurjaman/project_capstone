import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Clock,
    Eye,
    Plus,
    Trash2,
    Undo2,
    XCircle,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import {
    ConfirmDialog,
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
import { show as showIssue } from '@/routes/transactions/issues';
import { create, destroy, index, show } from '@/routes/transactions/returns';
import type {
    EnumOption,
    GoodsReturnRecord,
    GoodsReturnStats,
    GoodsReturnStatusValue,
} from '@/types';

type Props = {
    returns: LaravelPaginator<GoodsReturnRecord>;
    stats: GoodsReturnStats;
    statuses: EnumOption[];
    filters: {
        search: string;
        status: string;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

const STATUS_META: Record<
    GoodsReturnStatusValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    pending: { label: 'Menunggu Persetujuan', variant: 'warning' },
    approved: { label: 'Disetujui', variant: 'success' },
    rejected: { label: 'Ditolak', variant: 'danger' },
};

export default function GoodsReturnsIndex({
    returns,
    stats,
    statuses,
    filters,
}: Props) {
    const { auth } = usePage().props;
    const { can } = usePermission();
    const user = auth.user;
    const canManage = can('transactions.manage');
    const canApprove = can('transactions.approve');

    const [deleteTarget, setDeleteTarget] = useState<GoodsReturnRecord | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                status: filters.status,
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

    const handleConfirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(destroy.url(deleteTarget.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const activeFilterChips: ActiveFilterChip[] = [];
    if (filters.status) {
        const matched = statuses.find((s) => s.value === filters.status);
        activeFilterChips.push({
            key: 'status',
            label: 'Status',
            valueLabel: matched?.label ?? filters.status,
            onRemove: () => applyQuery({ status: '', page: 1 }),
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
        filters.status ||
        filters.date_from ||
        filters.date_to,
    );

    const columns: DataTableColumn<GoodsReturnRecord>[] = [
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
            key: 'return_date',
            header: 'Tgl Kembali',
            sortable: true,
            className: 'whitespace-nowrap text-xs text-muted-foreground',
            cell: (row) => formatDate(row.return_date),
        },
        {
            key: 'goods_issue',
            header: 'Ref. Barang Keluar',
            cell: (row) =>
                row.goods_issue ? (
                    <div className="min-w-[150px]">
                        <Link
                            href={showIssue(row.goods_issue.id)}
                            className="font-mono text-xs font-semibold text-foreground underline-offset-4 hover:text-brand hover:underline"
                        >
                            {row.goods_issue.number}
                        </Link>
                        {row.goods_issue.job_reference && (
                            <p className="truncate text-[11px] text-muted-foreground">
                                {row.goods_issue.job_reference}
                            </p>
                        )}
                    </div>
                ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                ),
        },
        {
            key: 'returned_by',
            header: 'Dikembalikan Oleh',
            cell: (row) => (
                <div className="min-w-[140px]">
                    <p className="font-medium text-foreground">
                        {row.returned_by}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                        Input: {row.user?.name ?? '—'}
                    </p>
                </div>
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
            key: 'status',
            header: 'Status',
            cell: (row) => {
                const meta = STATUS_META[row.status] ?? {
                    label: row.status,
                    variant: 'neutral' as const,
                };

                return (
                    <div className="space-y-0.5">
                        <StatusBadge variant={meta.variant}>
                            {meta.label}
                        </StatusBadge>
                        {row.approver && (
                            <p className="text-[11px] text-muted-foreground">
                                oleh {row.approver.name}
                            </p>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            headerClassName: 'w-28',
            cell: (row) => {
                const canDeleteRow =
                    canManage &&
                    row.status === 'pending' &&
                    (canApprove || user?.id === row.created_by);

                return (
                    <div className="flex items-center justify-end gap-1">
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
                        {canDeleteRow && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(row)}
                                aria-label={`Hapus pengajuan ${row.number}`}
                                className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                            >
                                <Trash2 className="size-3.5" />
                            </Button>
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <>
            <Head title="Barang Kembali" />

            <PageContainer>
                <TransactionTabs active="returns" />

                <PageHeader
                    title="Barang Kembali (Sisa Pakai)"
                    description="Catat pengembalian material sisa dari tukang/staff berdasarkan dokumen barang keluar untuk diverifikasi dan disetujui admin."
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
                                    Ajukan Barang Kembali
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total Pengajuan"
                        value={stats.total_count}
                        icon={Undo2}
                        tone="brand"
                        helper="seluruh pengembalian tercatat"
                    />
                    <StatCard
                        label="Menunggu Persetujuan"
                        value={stats.pending_count}
                        icon={Clock}
                        tone="warning"
                        helper="perlu verifikasi admin"
                    />
                    <StatCard
                        label="Disetujui"
                        value={stats.approved_count}
                        icon={CheckCircle2}
                        tone="success"
                        helper="item baik telah masuk stok"
                    />
                    <StatCard
                        label="Ditolak"
                        value={stats.rejected_count}
                        icon={XCircle}
                        tone="danger"
                        helper="pengajuan tidak disetujui"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={returns.data}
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
                                    status: '',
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
                                placeholder="Cari no. retur, no. keluar, proyek, atau nama..."
                            />
                            <FilterSelect
                                value={filters.status}
                                onValueChange={(value) =>
                                    applyQuery({ status: value, page: 1 })
                                }
                                options={statuses}
                                placeholder="Semua status"
                                allLabel="Semua status"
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
                            paginator={returns}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="pengembalian"
                        />
                    }
                    emptyState={{
                        icon: Undo2,
                        title: hasFilters
                            ? 'Data barang kembali tidak ditemukan'
                            : 'Belum ada pengajuan barang kembali',
                        description: hasFilters
                            ? 'Ubah kata kunci pencarian atau filter status/tanggal.'
                            : 'Ajukan pengembalian material sisa proyek/pekerjaan agar dapat diperiksa dan disetujui admin.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        status: '',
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
                                    Ajukan Barang Kembali Pertama
                                </Link>
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Hapus Pengajuan Barang Kembali"
                description={
                    deleteTarget
                        ? `Hapus pengajuan ${deleteTarget.number}? Kuota sisa pengembalian pada dokumen barang keluar akan dikembalikan seperti semula.`
                        : ''
                }
                confirmLabel="Hapus Pengajuan"
                variant="destructive"
                processing={deleting}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}

GoodsReturnsIndex.layout = {
    breadcrumbs: [{ title: 'Barang Kembali', href: index() }],
};
