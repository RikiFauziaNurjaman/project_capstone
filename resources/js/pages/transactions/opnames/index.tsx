import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    ClipboardCheck,
    Eye,
    FileClock,
    ListPlus,
    Plus,
    Trash2,
    XCircle,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
    DataTable,
    FilterBar,
    FilterSelect,
    FormField,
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
import InputError from '@/components/input-error';
import { TransactionTabs } from '@/components/transactions/transaction-tabs';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { usePermission } from '@/hooks/use-permission';
import { formatDate, formatQty, getTodayIsoDate } from '@/lib/format';
import { index, show, store } from '@/routes/transactions/opnames';
import type {
    EnumOption,
    StockOpnameRecord,
    StockOpnameStats,
    StockOpnameStatusValue,
    TransactionItemOption,
} from '@/types';

type OpnameLineForm = {
    item_id: string;
    counted_qty: string;
};

type OpnameFormData = {
    opname_date: string;
    items: OpnameLineForm[];
};

type Props = {
    opnames: LaravelPaginator<StockOpnameRecord>;
    stats: StockOpnameStats;
    statuses: EnumOption[];
    items: TransactionItemOption[];
    filters: {
        search: string;
        status: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

const STATUS_META: Record<
    StockOpnameStatusValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    draft: { label: 'Draf', variant: 'warning' },
    completed: { label: 'Selesai', variant: 'success' },
    cancelled: { label: 'Dibatalkan', variant: 'neutral' },
};

function createEmptyLine(): OpnameLineForm {
    return {
        item_id: '',
        counted_qty: '0',
    };
}

export default function StockOpnamesIndex({
    opnames,
    stats,
    statuses,
    items,
    filters,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');

    const [dialogOpen, setDialogOpen] = useState(false);

    const form = useForm<OpnameFormData>({
        opname_date: getTodayIsoDate(),
        items: [createEmptyLine()],
    });

    const formErrors = form.errors as Record<string, string | undefined>;

    const itemsById = useMemo(
        () => new Map(items.map((item) => [String(item.id), item])),
        [items],
    );

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                status: filters.status,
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

    const openCreateDialog = () => {
        form.clearErrors();
        form.setData({
            opname_date: getTodayIsoDate(),
            items: [createEmptyLine()],
        });
        setDialogOpen(true);
    };

    const loadAllActiveItems = () => {
        if (items.length === 0) {
            return;
        }

        form.setData(
            'items',
            items.map((item) => ({
                item_id: String(item.id),
                counted_qty: String(Number(item.stock_qty)),
            })),
        );
    };

    const addLine = () => {
        form.setData('items', [...form.data.items, createEmptyLine()]);
    };

    const removeLine = (lineIndex: number) => {
        if (form.data.items.length <= 1) {
            return;
        }

        form.setData(
            'items',
            form.data.items.filter((_, indexItem) => indexItem !== lineIndex),
        );
    };

    const handleSelectItem = (lineIndex: number, itemId: string) => {
        const selected = itemsById.get(itemId);
        const nextLines = form.data.items.map((line, indexItem) =>
            indexItem === lineIndex
                ? {
                      item_id: itemId,
                      counted_qty: selected
                          ? String(Number(selected.stock_qty))
                          : '0',
                  }
                : line,
        );

        form.setData('items', nextLines);
    };

    const updateCountedQty = (lineIndex: number, value: string) => {
        const nextLines = form.data.items.map((line, indexItem) =>
            indexItem === lineIndex ? { ...line, counted_qty: value } : line,
        );

        form.setData('items', nextLines);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                form.reset();
            },
        });
    };

    const activeFilterChips: ActiveFilterChip[] = [];
    if (filters.status) {
        const matched = statuses.find(
            (statusOption) => statusOption.value === filters.status,
        );
        activeFilterChips.push({
            key: 'status',
            label: 'Status',
            valueLabel: matched?.label ?? filters.status,
            onRemove: () => applyQuery({ status: '', page: 1 }),
        });
    }

    const hasFilters = Boolean(filters.search || filters.status);

    const columns: DataTableColumn<StockOpnameRecord>[] = [
        {
            key: 'number',
            header: 'No. Opname',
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
            key: 'opname_date',
            header: 'Tanggal Opname',
            sortable: true,
            className: 'whitespace-nowrap text-xs text-muted-foreground',
            cell: (row) => formatDate(row.opname_date),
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
                    <StatusBadge variant={meta.variant}>
                        {meta.label}
                    </StatusBadge>
                );
            },
        },
        {
            key: 'items_count',
            header: 'Barang Diperiksa',
            align: 'right',
            cell: (row) => (
                <span className="text-xs text-muted-foreground tabular-nums">
                    {row.items_count ?? 0} barang
                </span>
            ),
        },
        {
            key: 'discrepancy_count',
            header: 'Selisih',
            align: 'right',
            cell: (row) => {
                const count = Number(row.discrepancy_count ?? 0);

                return count > 0 ? (
                    <StatusBadge variant="warning" dot={false}>
                        {count} selisih
                    </StatusBadge>
                ) : (
                    <span className="text-xs text-muted-foreground">
                        Sesuai
                    </span>
                );
            },
        },
        {
            key: 'user',
            header: 'Petugas',
            cell: (row) => (
                <span className="text-xs text-muted-foreground">
                    {row.user?.name ?? '—'}
                </span>
            ),
        },
        {
            key: 'actions',
            header: '',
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
            <Head title="Stock Opname" />

            <PageContainer>
                <TransactionTabs active="opnames" />

                <PageHeader
                    title="Stock Opname"
                    description="Bandingkan stok fisik gudang dengan stok sistem, lalu finalisasi untuk menyesuaikan saldo secara tercatat."
                    badge={stats.total_count}
                    actions={
                        canManage ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Buat Stock Opname
                            </Button>
                        ) : undefined
                    }
                />

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total Sesi Opname"
                        value={stats.total_count}
                        icon={ClipboardCheck}
                        tone="brand"
                        helper="seluruh dokumen opname"
                    />
                    <StatCard
                        label="Masih Draf"
                        value={stats.draft_count}
                        icon={FileClock}
                        tone="warning"
                        helper="menunggu finalisasi"
                    />
                    <StatCard
                        label="Selesai Diposting"
                        value={stats.completed_count}
                        icon={CheckCircle2}
                        tone="success"
                        helper="stok telah disesuaikan"
                    />
                    <StatCard
                        label="Dibatalkan"
                        value={stats.cancelled_count}
                        icon={XCircle}
                        tone="default"
                        helper="tidak memengaruhi stok"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={opnames.data}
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
                                applyQuery({ search: '', status: '', page: 1 })
                            }
                        >
                            <SearchInput
                                value={filters.search}
                                onChange={(value) =>
                                    applyQuery({ search: value, page: 1 })
                                }
                                debounceMs={300}
                                placeholder="Cari nomor stock opname..."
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
                        </FilterBar>
                    }
                    footer={
                        <Pagination
                            paginator={opnames}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="stock opname"
                        />
                    }
                    emptyState={{
                        icon: ClipboardCheck,
                        title: hasFilters
                            ? 'Stock opname tidak ditemukan'
                            : 'Belum ada dokumen stock opname',
                        description: hasFilters
                            ? 'Ubah kata kunci pencarian atau reset filter status.'
                            : 'Buat sesi stock opname untuk mencocokkan stok fisik gudang dengan data sistem.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        status: '',
                                        page: 1,
                                    })
                                }
                                className="cursor-pointer"
                            >
                                Reset Filter
                            </Button>
                        ) : canManage ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Buat Stock Opname Pertama
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Buat Draf Stock Opname</DialogTitle>
                        <DialogDescription>
                            Dokumen akan disimpan sebagai draf terlebih dahulu.
                            Stok gudang baru berubah setelah Anda melakukan
                            finalisasi di halaman detail.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="max-w-xs">
                            <FormField
                                label="Tanggal Stock Opname"
                                htmlFor="opname-date"
                                required
                                error={formErrors.opname_date}
                            >
                                <Input
                                    id="opname-date"
                                    type="date"
                                    value={form.data.opname_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'opname_date',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                            </FormField>
                        </div>

                        <div className="space-y-3 border-t border-border pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">
                                        Daftar Barang &amp; Hasil Hitung Fisik
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Masukkan jumlah fisik dalam satuan dasar
                                        masing-masing barang.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={loadAllActiveItems}
                                        disabled={items.length === 0}
                                        className="h-8 cursor-pointer text-xs"
                                    >
                                        <ListPlus className="size-3.5" />
                                        Muat Semua Barang Aktif
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={addLine}
                                        className="h-8 cursor-pointer text-xs"
                                    >
                                        <Plus className="size-3.5" />
                                        Tambah Baris
                                    </Button>
                                </div>
                            </div>

                            <InputError message={formErrors.items} />

                            <div className="space-y-2.5">
                                {form.data.items.map((line, lineIndex) => {
                                    const selectedItem = itemsById.get(
                                        line.item_id,
                                    );
                                    const systemQty = Number(
                                        selectedItem?.stock_qty ?? 0,
                                    );
                                    const countedQty =
                                        Number(line.counted_qty) || 0;
                                    const diffQty = countedQty - systemQty;

                                    return (
                                        <div
                                            key={lineIndex}
                                            className="grid grid-cols-1 items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-[2fr_110px_130px_110px_auto]"
                                        >
                                            <div>
                                                <Label
                                                    htmlFor={`opname-item-${lineIndex}`}
                                                    className="mb-1 block text-xs"
                                                >
                                                    Barang
                                                </Label>
                                                <Select
                                                    value={
                                                        line.item_id ||
                                                        undefined
                                                    }
                                                    onValueChange={(value) =>
                                                        handleSelectItem(
                                                            lineIndex,
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id={`opname-item-${lineIndex}`}
                                                        className="h-9 w-full bg-background text-xs"
                                                    >
                                                        <SelectValue placeholder="Pilih barang" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {items.map((item) => (
                                                            <SelectItem
                                                                key={item.id}
                                                                value={String(
                                                                    item.id,
                                                                )}
                                                            >
                                                                {item.sku} —{' '}
                                                                {item.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        formErrors[
                                                            `items.${lineIndex}.item_id`
                                                        ]
                                                    }
                                                    className="mt-1 text-xs"
                                                />
                                            </div>

                                            <div>
                                                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                                                    Stok Sistem
                                                </span>
                                                <div className="flex h-9 items-center justify-end rounded-md border border-border bg-muted/60 px-2.5 text-xs font-medium text-foreground tabular-nums">
                                                    {selectedItem
                                                        ? `${formatQty(systemQty)} ${selectedItem.unit?.code ?? ''}`
                                                        : '—'}
                                                </div>
                                            </div>

                                            <div>
                                                <Label
                                                    htmlFor={`opname-counted-${lineIndex}`}
                                                    className="mb-1 block text-xs"
                                                >
                                                    Stok Fisik
                                                </Label>
                                                <Input
                                                    id={`opname-counted-${lineIndex}`}
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    value={line.counted_qty}
                                                    onChange={(event) =>
                                                        updateCountedQty(
                                                            lineIndex,
                                                            event.target.value,
                                                        )
                                                    }
                                                    required
                                                    className="h-9 bg-background text-right text-xs tabular-nums"
                                                />
                                                <InputError
                                                    message={
                                                        formErrors[
                                                            `items.${lineIndex}.counted_qty`
                                                        ]
                                                    }
                                                    className="mt-1 text-xs"
                                                />
                                            </div>

                                            <div>
                                                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                                                    Selisih
                                                </span>
                                                <div
                                                    className={`flex h-9 items-center justify-end rounded-md border border-border bg-background px-2.5 text-xs font-semibold tabular-nums ${
                                                        !selectedItem ||
                                                        diffQty === 0
                                                            ? 'text-muted-foreground'
                                                            : diffQty > 0
                                                              ? 'text-emerald-600 dark:text-emerald-400'
                                                              : 'text-destructive'
                                                    }`}
                                                >
                                                    {selectedItem
                                                        ? `${diffQty > 0 ? '+' : ''}${formatQty(diffQty)}`
                                                        : '—'}
                                                </div>
                                            </div>

                                            <div className="flex items-end pt-5">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                        removeLine(lineIndex)
                                                    }
                                                    disabled={
                                                        form.data.items
                                                            .length <= 1
                                                    }
                                                    aria-label="Hapus baris opname"
                                                    className="size-9 cursor-pointer text-muted-foreground hover:text-destructive"
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <DialogFooter className="gap-2 border-t border-border pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={form.processing}
                                className="cursor-pointer"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                {form.processing && <Spinner />}
                                Simpan Draf Opname
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

StockOpnamesIndex.layout = {
    breadcrumbs: [{ title: 'Stock Opname', href: index() }],
};
