import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowDownToLine,
    Banknote,
    Calendar,
    Eye,
    PackagePlus,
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
} from '@/components/common';
import type {
    ActiveFilterChip,
    DataTableColumn,
    LaravelPaginator,
    SortDirection,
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
    formatCurrency,
    formatDate,
    formatQty,
    getItemUnitChoices,
    getTodayIsoDate,
} from '@/lib/format';
import { index, show, store } from '@/routes/transactions/receipts';
import type {
    GoodsReceiptRecord,
    GoodsReceiptStats,
    SupplierOption,
    TransactionItemOption,
} from '@/types';

type ReceiptLineForm = {
    item_id: string;
    unit_id: string;
    qty: string;
    unit_cost: string;
};

type ReceiptFormData = {
    supplier_id: string;
    received_date: string;
    supplier_doc_no: string;
    items: ReceiptLineForm[];
};

type Props = {
    receipts: LaravelPaginator<GoodsReceiptRecord>;
    stats: GoodsReceiptStats;
    suppliers: SupplierOption[];
    items: TransactionItemOption[];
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

function createEmptyLine(): ReceiptLineForm {
    return {
        item_id: '',
        unit_id: '',
        qty: '1',
        unit_cost: '0',
    };
}

export default function GoodsReceiptsIndex({
    receipts,
    stats,
    suppliers,
    items,
    filters,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');

    const [dialogOpen, setDialogOpen] = useState(false);

    const form = useForm<ReceiptFormData>({
        supplier_id: '',
        received_date: getTodayIsoDate(),
        supplier_doc_no: '',
        items: [createEmptyLine()],
    });

    const formErrors = form.errors as Record<string, string | undefined>;

    const itemsById = useMemo(
        () => new Map(items.map((item) => [String(item.id), item])),
        [items],
    );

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

    const openCreateDialog = () => {
        form.clearErrors();
        form.setData({
            supplier_id: '',
            received_date: getTodayIsoDate(),
            supplier_doc_no: '',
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
        const nextLines = form.data.items.map((line, indexItem) => {
            if (indexItem !== lineIndex) {
                return line;
            }

            return {
                ...line,
                item_id: itemId,
                unit_id: selected ? String(selected.unit_id) : '',
                unit_cost: selected
                    ? String(Math.round(Number(selected.avg_cost)))
                    : '0',
            };
        });

        form.setData('items', nextLines);
    };

    const handleSelectUnit = (lineIndex: number, unitId: string) => {
        const line = form.data.items[lineIndex];
        const selectedItem = line ? itemsById.get(line.item_id) : undefined;
        const unitChoices = getItemUnitChoices(selectedItem);
        const chosenUnit = unitChoices.find(
            (choice) => String(choice.unit_id) === unitId,
        );

        const nextLines = form.data.items.map((entry, indexItem) => {
            if (indexItem !== lineIndex) {
                return entry;
            }

            const suggestedCost =
                selectedItem && chosenUnit
                    ? Math.round(
                          Number(selectedItem.avg_cost) * chosenUnit.factor,
                      )
                    : Number(entry.unit_cost || 0);

            return {
                ...entry,
                unit_id: unitId,
                unit_cost: String(suggestedCost),
            };
        });

        form.setData('items', nextLines);
    };

    const updateLineField = (
        lineIndex: number,
        field: 'qty' | 'unit_cost',
        value: string,
    ) => {
        const nextLines = form.data.items.map((line, indexItem) =>
            indexItem === lineIndex ? { ...line, [field]: value } : line,
        );

        form.setData('items', nextLines);
    };

    const estimatedGrandTotal = useMemo(() => {
        return form.data.items.reduce((sum, line) => {
            const qty = Number(line.qty) || 0;
            const cost = Number(line.unit_cost) || 0;

            return sum + qty * cost;
        }, 0);
    }, [form.data.items]);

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
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Catat Barang Masuk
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
                                type="button"
                                size="sm"
                                onClick={openCreateDialog}
                                className="cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Plus className="size-4" />
                                Catat Barang Masuk Pertama
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Catat Penerimaan Barang Masuk</DialogTitle>
                        <DialogDescription>
                            Stok barang dan HPP rata-rata akan diperbarui
                            otomatis saat penerimaan disimpan.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <FormField
                                label="Supplier"
                                htmlFor="receipt-supplier"
                                required
                                error={formErrors.supplier_id}
                            >
                                <Select
                                    value={form.data.supplier_id || undefined}
                                    onValueChange={(value) =>
                                        form.setData('supplier_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="receipt-supplier"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih supplier" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {suppliers.map((supplier) => (
                                            <SelectItem
                                                key={supplier.id}
                                                value={String(supplier.id)}
                                            >
                                                {supplier.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </FormField>

                            <FormField
                                label="Tanggal Terima"
                                htmlFor="receipt-date"
                                required
                                error={formErrors.received_date}
                            >
                                <Input
                                    id="receipt-date"
                                    type="date"
                                    value={form.data.received_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'received_date',
                                            event.target.value,
                                        )
                                    }
                                    required
                                />
                            </FormField>

                            <FormField
                                label="No. Surat Jalan / Faktur"
                                htmlFor="receipt-doc-no"
                                error={formErrors.supplier_doc_no}
                            >
                                <Input
                                    id="receipt-doc-no"
                                    value={form.data.supplier_doc_no}
                                    onChange={(event) =>
                                        form.setData(
                                            'supplier_doc_no',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Opsional, mis. SJ-00412"
                                />
                            </FormField>
                        </div>

                        <div className="space-y-3 border-t border-border pt-4">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-semibold text-foreground">
                                        Daftar Barang Diterima
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Pilih satuan dasar atau satuan konversi.
                                        Jumlah otomatis dikonversi ke satuan
                                        dasar.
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
                                    const qtyNum = Number(line.qty) || 0;
                                    const unitCostNum =
                                        Number(line.unit_cost) || 0;
                                    const baseQty = qtyNum * factor;
                                    const baseCost =
                                        factor > 0 ? unitCostNum / factor : 0;
                                    const lineSubtotal = qtyNum * unitCostNum;

                                    return (
                                        <div
                                            key={lineIndex}
                                            className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3"
                                        >
                                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.8fr_1fr_0.8fr_1fr_auto]">
                                                <div>
                                                    <Label
                                                        htmlFor={`receipt-item-${lineIndex}`}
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
                                                            id={`receipt-item-${lineIndex}`}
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
                                                                        }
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
                                                        htmlFor={`receipt-unit-${lineIndex}`}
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
                                                            handleSelectUnit(
                                                                lineIndex,
                                                                value,
                                                            )
                                                        }
                                                        disabled={!selectedItem}
                                                    >
                                                        <SelectTrigger
                                                            id={`receipt-unit-${lineIndex}`}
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
                                                        htmlFor={`receipt-qty-${lineIndex}`}
                                                        className="mb-1 block text-xs"
                                                    >
                                                        Jumlah
                                                    </Label>
                                                    <Input
                                                        id={`receipt-qty-${lineIndex}`}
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

                                                <div>
                                                    <Label
                                                        htmlFor={`receipt-cost-${lineIndex}`}
                                                        className="mb-1 block text-xs"
                                                    >
                                                        Harga / Satuan (Rp)
                                                    </Label>
                                                    <Input
                                                        id={`receipt-cost-${lineIndex}`}
                                                        type="number"
                                                        step="any"
                                                        min="0"
                                                        value={line.unit_cost}
                                                        onChange={(event) =>
                                                            updateLineField(
                                                                lineIndex,
                                                                'unit_cost',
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
                                                                `items.${lineIndex}.unit_cost`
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
                                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                                                    <span>
                                                        Masuk ke stok:{' '}
                                                        <strong className="font-medium text-foreground tabular-nums">
                                                            {formatQty(baseQty)}{' '}
                                                            {
                                                                selectedItem
                                                                    .unit?.code
                                                            }
                                                        </strong>{' '}
                                                        (
                                                        {formatCurrency(
                                                            baseCost,
                                                        )}{' '}
                                                        /
                                                        {
                                                            selectedItem.unit
                                                                ?.code
                                                        }
                                                        )
                                                    </span>
                                                    <span className="font-medium text-foreground tabular-nums">
                                                        Subtotal:{' '}
                                                        {formatCurrency(
                                                            lineSubtotal,
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Estimasi Total Nilai Penerimaan
                                </span>
                                <span className="text-base font-bold text-foreground tabular-nums">
                                    {formatCurrency(estimatedGrandTotal)}
                                </span>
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
                                Simpan Penerimaan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

GoodsReceiptsIndex.layout = {
    breadcrumbs: [{ title: 'Barang Masuk', href: index() }],
};
