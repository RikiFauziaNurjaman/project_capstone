import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowUpFromLine,
    Calendar,
    Eye,
    Factory,
    PackageMinus,
    Plus,
    Trash2,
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
import {
    formatDate,
    formatQty,
    getItemUnitChoices,
    getTodayIsoDate,
} from '@/lib/format';
import { index, show, store } from '@/routes/transactions/issues';
import type {
    EnumOption,
    GoodsIssuePurposeValue,
    GoodsIssueRecord,
    GoodsIssueStats,
    TransactionItemOption,
} from '@/types';

type IssueLineForm = {
    item_id: string;
    unit_id: string;
    qty: string;
};

type IssueFormData = {
    issued_date: string;
    purpose: string;
    job_reference: string;
    items: IssueLineForm[];
};

type Props = {
    issues: LaravelPaginator<GoodsIssueRecord>;
    stats: GoodsIssueStats;
    purposes: EnumOption[];
    items: TransactionItemOption[];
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

function createEmptyLine(): IssueLineForm {
    return {
        item_id: '',
        unit_id: '',
        qty: '1',
    };
}

export default function GoodsIssuesIndex({
    issues,
    stats,
    purposes,
    items,
    filters,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');

    const [dialogOpen, setDialogOpen] = useState(false);

    const form = useForm<IssueFormData>({
        issued_date: getTodayIsoDate(),
        purpose: 'production',
        job_reference: '',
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

    const openCreateDialog = () => {
        form.clearErrors();
        form.setData({
            issued_date: getTodayIsoDate(),
            purpose: 'production',
            job_reference: '',
            items: [createEmptyLine()],
        });
        setDialogOpen(true);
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
                      ...line,
                      item_id: itemId,
                      unit_id: selected ? String(selected.unit_id) : '',
                  }
                : line,
        );

        form.setData('items', nextLines);
    };

    const updateLineField = (
        lineIndex: number,
        field: 'unit_id' | 'qty',
        value: string,
    ) => {
        const nextLines = form.data.items.map((line, indexItem) =>
            indexItem === lineIndex ? { ...line, [field]: value } : line,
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
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Catat Barang Keluar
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
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Catat Barang Keluar Pertama
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Catat Pengeluaran Barang</DialogTitle>
                        <DialogDescription>
                            Stok akan dikurangi secara otomatis dan transaksi
                            ditolak jika jumlah melebihi stok tersedia.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <FormField
                                label="Tanggal Keluar"
                                htmlFor="issue-date"
                                required
                                error={formErrors.issued_date}
                            >
                                <Input
                                    id="issue-date"
                                    type="date"
                                    value={form.data.issued_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'issued_date',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                            </FormField>

                            <FormField
                                label="Tujuan Pengeluaran"
                                htmlFor="issue-purpose"
                                required
                                error={formErrors.purpose}
                            >
                                <Select
                                    value={form.data.purpose}
                                    onValueChange={(value) =>
                                        form.setData('purpose', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="issue-purpose"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih tujuan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {purposes.map((purpose) => (
                                            <SelectItem
                                                key={purpose.value}
                                                value={purpose.value}
                                            >
                                                {purpose.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </FormField>

                            <FormField
                                label="Referensi Proyek / SPK"
                                htmlFor="issue-job-ref"
                                error={formErrors.job_reference}
                            >
                                <Input
                                    id="issue-job-ref"
                                    value={form.data.job_reference}
                                    onChange={(event) =>
                                        form.setData(
                                            'job_reference',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Opsional, mis. SPK-Neonbox-012"
                                />
                            </FormField>
                        </div>

                        <div className="space-y-3 border-t border-border pt-4">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">
                                        Daftar Barang Dikeluarkan
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Pastikan jumlah tidak melebihi stok
                                        tersedia saat ini.
                                    </p>
                                </div>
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

                            <InputError message={formErrors.items} />

                            <div className="space-y-3">
                                {form.data.items.map((line, lineIndex) => {
                                    const selectedItem = itemsById.get(
                                        line.item_id,
                                    );
                                    const unitChoices =
                                        getItemUnitChoices(selectedItem);
                                    const selectedUnit = unitChoices.find(
                                        (choice) =>
                                            String(choice.unit_id) ===
                                            line.unit_id,
                                    );
                                    const factor = selectedUnit?.factor ?? 1;
                                    const baseQty =
                                        (Number(line.qty) || 0) * factor;
                                    const availableQty = Number(
                                        selectedItem?.stock_qty ?? 0,
                                    );
                                    const exceedsStock =
                                        Boolean(selectedItem) &&
                                        baseQty > availableQty;

                                    return (
                                        <div
                                            key={lineIndex}
                                            className="space-y-2 rounded-lg border border-border bg-muted/30 p-3"
                                        >
                                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[2fr_1fr_0.9fr_auto]">
                                                <div>
                                                    <Label
                                                        htmlFor={`issue-item-${lineIndex}`}
                                                        className="mb-1 block text-xs"
                                                    >
                                                        Barang
                                                    </Label>
                                                    <Select
                                                        value={
                                                            line.item_id ||
                                                            undefined
                                                        }
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            handleSelectItem(
                                                                lineIndex,
                                                                value,
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            id={`issue-item-${lineIndex}`}
                                                            className="h-9 w-full bg-background text-xs"
                                                        >
                                                            <SelectValue placeholder="Pilih barang" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {items.map(
                                                                (item) => (
                                                                    <SelectItem
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        value={String(
                                                                            item.id,
                                                                        )}
                                                                    >
                                                                        {
                                                                            item.sku
                                                                        }{' '}
                                                                        —{' '}
                                                                        {
                                                                            item.name
                                                                        }{' '}
                                                                        (Stok:{' '}
                                                                        {formatQty(
                                                                            item.stock_qty,
                                                                        )}{' '}
                                                                        {item
                                                                            .unit
                                                                            ?.code ??
                                                                            ''}
                                                                        )
                                                                    </SelectItem>
                                                                ),
                                                            )}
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
                                                    <Label
                                                        htmlFor={`issue-unit-${lineIndex}`}
                                                        className="mb-1 block text-xs"
                                                    >
                                                        Satuan
                                                    </Label>
                                                    <Select
                                                        value={
                                                            line.unit_id ||
                                                            undefined
                                                        }
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            updateLineField(
                                                                lineIndex,
                                                                'unit_id',
                                                                value,
                                                            )
                                                        }
                                                        disabled={!selectedItem}
                                                    >
                                                        <SelectTrigger
                                                            id={`issue-unit-${lineIndex}`}
                                                            className="h-9 w-full bg-background text-xs"
                                                        >
                                                            <SelectValue placeholder="Satuan" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {unitChoices.map(
                                                                (choice) => (
                                                                    <SelectItem
                                                                        key={
                                                                            choice.unit_id
                                                                        }
                                                                        value={String(
                                                                            choice.unit_id,
                                                                        )}
                                                                    >
                                                                        {
                                                                            choice.code
                                                                        }
                                                                        {!choice.isBase &&
                                                                            ` (×${formatQty(choice.factor)})`}
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectContent>
                                                    </Select>
                                                    <InputError
                                                        message={
                                                            formErrors[
                                                                `items.${lineIndex}.unit_id`
                                                            ]
                                                        }
                                                        className="mt-1 text-xs"
                                                    />
                                                </div>

                                                <div>
                                                    <Label
                                                        htmlFor={`issue-qty-${lineIndex}`}
                                                        className="mb-1 block text-xs"
                                                    >
                                                        Jumlah
                                                    </Label>
                                                    <Input
                                                        id={`issue-qty-${lineIndex}`}
                                                        type="number"
                                                        step="any"
                                                        min="0.001"
                                                        value={line.qty}
                                                        onChange={(event) =>
                                                            updateLineField(
                                                                lineIndex,
                                                                'qty',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        required
                                                        className="h-9 bg-background text-xs tabular-nums"
                                                    />
                                                    <InputError
                                                        message={
                                                            formErrors[
                                                                `items.${lineIndex}.qty`
                                                            ]
                                                        }
                                                        className="mt-1 text-xs"
                                                    />
                                                </div>

                                                <div className="flex items-end">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() =>
                                                            removeLine(
                                                                lineIndex,
                                                            )
                                                        }
                                                        disabled={
                                                            form.data.items
                                                                .length <= 1
                                                        }
                                                        aria-label="Hapus baris barang"
                                                        className="size-9 cursor-pointer text-muted-foreground hover:text-destructive"
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            </div>

                                            {selectedItem && (
                                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span className="text-muted-foreground">
                                                        Keluar dari stok:{' '}
                                                        <strong className="font-medium text-foreground tabular-nums">
                                                            {formatQty(baseQty)}{' '}
                                                            {
                                                                selectedItem
                                                                    .unit?.code
                                                            }
                                                        </strong>
                                                    </span>
                                                    <span
                                                        className={
                                                            exceedsStock
                                                                ? 'font-semibold text-destructive tabular-nums'
                                                                : 'text-muted-foreground tabular-nums'
                                                        }
                                                    >
                                                        Stok tersedia:{' '}
                                                        {formatQty(
                                                            availableQty,
                                                        )}{' '}
                                                        {
                                                            selectedItem.unit
                                                                ?.code
                                                        }
                                                        {exceedsStock &&
                                                            ' (tidak mencukupi)'}
                                                    </span>
                                                </div>
                                            )}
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
                                Simpan Pengeluaran
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

GoodsIssuesIndex.layout = {
    breadcrumbs: [{ title: 'Barang Keluar', href: index() }],
};
