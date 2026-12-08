import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo } from 'react';
import {
    CurrencyInput,
    FormField,
    PageContainer,
    PageHeader,
    SearchableSelect,
    SectionCard,
} from '@/components/common';
import InputError from '@/components/input-error';
import { TransactionTabs } from '@/components/transactions/transaction-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    formatCurrency,
    formatQty,
    getItemUnitChoices,
    getTodayIsoDate,
} from '@/lib/format';
import { index, store } from '@/routes/transactions/receipts';
import type { SupplierOption, TransactionItemOption } from '@/types';

type ReceiptCartItem = {
    item_id: string;
    unit_id: string;
    qty: string;
    unit_cost: string;
};

type ReceiptFormData = {
    supplier_id: string;
    received_date: string;
    supplier_doc_no: string;
    items: ReceiptCartItem[];
};

type Props = {
    suppliers: SupplierOption[];
    items: TransactionItemOption[];
};

export default function GoodsReceiptsCreate({ suppliers, items }: Props) {
    const form = useForm<ReceiptFormData>({
        supplier_id: '',
        received_date: getTodayIsoDate(),
        supplier_doc_no: '',
        items: [],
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

    const itemSearchOptions = useMemo(
        () =>
            items.map((item) => ({
                value: String(item.id),
                label: `${item.sku} — ${item.name}`,
                description: `Stok: ${formatQty(item.stock_qty)} ${item.unit?.code ?? ''} · HPP: ${formatCurrency(item.avg_cost)}`,
                keywords: `${item.sku} ${item.name}`,
            })),
        [items],
    );

    const handleAddToCart = (itemId: string) => {
        if (!itemId) {
            return;
        }

        const selected = itemsById.get(itemId);
        if (!selected) {
            return;
        }

        const existingIndex = form.data.items.findIndex(
            (line) => line.item_id === itemId,
        );

        if (existingIndex !== -1) {
            const nextItems = form.data.items.map((line, idx) =>
                idx === existingIndex
                    ? { ...line, qty: String((Number(line.qty) || 0) + 1) }
                    : line,
            );
            form.setData('items', nextItems);

            return;
        }

        form.setData('items', [
            ...form.data.items,
            {
                item_id: itemId,
                unit_id: String(selected.unit_id),
                qty: '1',
                unit_cost: String(Math.round(Number(selected.avg_cost))),
            },
        ]);
    };

    const removeLine = (lineIndex: number) => {
        form.setData(
            'items',
            form.data.items.filter((_, indexItem) => indexItem !== lineIndex),
        );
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

    const stepQty = (lineIndex: number, delta: number) => {
        const current = Number(form.data.items[lineIndex]?.qty ?? 0);
        const next = Math.max(1, current + delta);
        updateLineField(lineIndex, 'qty', String(next));
    };

    const cartSummary = useMemo(() => {
        let totalValue = 0;
        let totalBaseQty = 0;

        for (const line of form.data.items) {
            const selectedItem = itemsById.get(line.item_id);
            const unitChoices = getItemUnitChoices(selectedItem);
            const selectedUnit = unitChoices.find(
                (choice) => String(choice.unit_id) === line.unit_id,
            );
            const factor = selectedUnit?.factor ?? 1;
            const qtyNum = Number(line.qty) || 0;
            const costNum = Number(line.unit_cost) || 0;

            totalBaseQty += qtyNum * factor;
            totalValue += qtyNum * costNum;
        }

        return { totalValue, totalBaseQty };
    }, [form.data.items, itemsById]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.post(store.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Catat Barang Masuk" />

            <PageContainer>
                <TransactionTabs active="receipts" />

                <PageHeader
                    title="Catat Barang Masuk"
                    description="Cari barang untuk dimasukkan ke keranjang penerimaan. Stok dan HPP rata-rata diperbarui otomatis saat disimpan."
                    actions={
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-9"
                        >
                            <Link href={index()}>
                                <ArrowLeft className="size-4" />
                                Kembali
                            </Link>
                        </Button>
                    }
                />

                <form
                    onSubmit={handleSubmit}
                    className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[1fr_340px]"
                >
                    {/* Left: Search & Cart */}
                    <div className="min-w-0 space-y-3.5">
                        <SectionCard
                            compact
                            title="Cari & Tambah Barang"
                            description="Ketik minimal 1 huruf SKU atau nama barang lalu pilih untuk langsung masuk ke keranjang."
                        >
                            <SearchableSelect
                                id="receipt-item-search"
                                value=""
                                onValueChange={handleAddToCart}
                                options={itemSearchOptions}
                                minQueryLength={1}
                                clearable={false}
                                placeholder="Ketik SKU atau nama barang (contoh: ACR, LED, Hollow)..."
                                emptyText="Barang tidak ditemukan."
                                inputClassName="h-9"
                            />
                            <InputError
                                message={formErrors.items}
                                className="mt-2"
                            />
                        </SectionCard>

                        <SectionCard
                            compact
                            title={`Keranjang Penerimaan (${form.data.items.length} barang)`}
                            actions={
                                form.data.items.length > 0 ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                            form.setData('items', [])
                                        }
                                        className="h-7 cursor-pointer px-2 text-xs text-destructive hover:text-destructive"
                                    >
                                        Kosongkan
                                    </Button>
                                ) : undefined
                            }
                            noPadding={form.data.items.length > 0}
                        >
                            {form.data.items.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-8 text-center">
                                    <ShoppingCart className="mb-2 size-8 text-muted-foreground/50" />
                                    <p className="text-sm font-medium text-foreground">
                                        Keranjang masih kosong
                                    </p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Cari dan pilih barang pada kolom
                                        pencarian di atas untuk mulai mencatat
                                        barang masuk.
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Barang</TableHead>
                                                <TableHead className="w-[125px]">
                                                    Satuan
                                                </TableHead>
                                                <TableHead className="w-[140px]">
                                                    Jumlah
                                                </TableHead>
                                                <TableHead className="w-[165px]">
                                                    Harga / Satuan
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Subtotal
                                                </TableHead>
                                                <TableHead className="w-12 text-right">
                                                    Aksi
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {form.data.items.map(
                                                (line, lineIndex) => {
                                                    const selectedItem =
                                                        itemsById.get(
                                                            line.item_id,
                                                        );
                                                    const unitChoices =
                                                        getItemUnitChoices(
                                                            selectedItem,
                                                        );
                                                    const selectedUnit =
                                                        unitChoices.find(
                                                            (choice) =>
                                                                String(
                                                                    choice.unit_id,
                                                                ) ===
                                                                line.unit_id,
                                                        );
                                                    const factor =
                                                        selectedUnit?.factor ??
                                                        1;
                                                    const qtyNum =
                                                        Number(line.qty) || 0;
                                                    const costNum =
                                                        Number(
                                                            line.unit_cost,
                                                        ) || 0;
                                                    const baseQty =
                                                        qtyNum * factor;
                                                    const lineSubtotal =
                                                        qtyNum * costNum;

                                                    return (
                                                        <TableRow
                                                            key={line.item_id}
                                                        >
                                                            <TableCell className="align-top">
                                                                <div className="min-w-[160px]">
                                                                    <p className="text-xs font-semibold text-foreground">
                                                                        {selectedItem?.name ??
                                                                            '—'}
                                                                    </p>
                                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                                        {
                                                                            selectedItem?.sku
                                                                        }{' '}
                                                                        · Stok:{' '}
                                                                        {formatQty(
                                                                            selectedItem?.stock_qty,
                                                                        )}{' '}
                                                                        {
                                                                            selectedItem
                                                                                ?.unit
                                                                                ?.code
                                                                        }
                                                                    </p>
                                                                    <InputError
                                                                        message={
                                                                            formErrors[
                                                                                `items.${lineIndex}.item_id`
                                                                            ]
                                                                        }
                                                                        className="mt-1 text-xs"
                                                                    />
                                                                </div>
                                                            </TableCell>

                                                            <TableCell className="align-top">
                                                                {unitChoices.length >
                                                                1 ? (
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
                                                                    >
                                                                        <SelectTrigger className="h-8 w-full text-xs">
                                                                            <SelectValue />
                                                                        </SelectTrigger>
                                                                        <SelectContent>
                                                                            {unitChoices.map(
                                                                                (
                                                                                    choice,
                                                                                ) => (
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
                                                                ) : (
                                                                    <span className="inline-flex h-8 items-center rounded-md border border-border bg-muted/50 px-2.5 font-mono text-xs font-semibold">
                                                                        {selectedItem
                                                                            ?.unit
                                                                            ?.code ??
                                                                            '—'}
                                                                    </span>
                                                                )}
                                                                <InputError
                                                                    message={
                                                                        formErrors[
                                                                            `items.${lineIndex}.unit_id`
                                                                        ]
                                                                    }
                                                                    className="mt-1 text-xs"
                                                                />
                                                            </TableCell>

                                                            <TableCell className="align-top">
                                                                <div className="flex items-center gap-1">
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="icon"
                                                                        onClick={() =>
                                                                            stepQty(
                                                                                lineIndex,
                                                                                -1,
                                                                            )
                                                                        }
                                                                        aria-label="Kurangi jumlah"
                                                                        className="size-8 shrink-0 cursor-pointer"
                                                                    >
                                                                        <Minus className="size-3" />
                                                                    </Button>
                                                                    <Input
                                                                        type="number"
                                                                        step="any"
                                                                        min="0.001"
                                                                        aria-label="Jumlah barang"
                                                                        value={
                                                                            line.qty
                                                                        }
                                                                        onChange={(
                                                                            event,
                                                                        ) =>
                                                                            updateLineField(
                                                                                lineIndex,
                                                                                'qty',
                                                                                event
                                                                                    .target
                                                                                    .value,
                                                                            )
                                                                        }
                                                                        required
                                                                        className="h-8 w-16 px-1.5 text-center text-xs tabular-nums"
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="icon"
                                                                        onClick={() =>
                                                                            stepQty(
                                                                                lineIndex,
                                                                                1,
                                                                            )
                                                                        }
                                                                        aria-label="Tambah jumlah"
                                                                        className="size-8 shrink-0 cursor-pointer"
                                                                    >
                                                                        <Plus className="size-3" />
                                                                    </Button>
                                                                </div>
                                                                {factor !== 1 &&
                                                                    selectedItem && (
                                                                        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                                                                            ={' '}
                                                                            {formatQty(
                                                                                baseQty,
                                                                            )}{' '}
                                                                            {
                                                                                selectedItem
                                                                                    .unit
                                                                                    ?.code
                                                                            }
                                                                        </p>
                                                                    )}
                                                                <InputError
                                                                    message={
                                                                        formErrors[
                                                                            `items.${lineIndex}.qty`
                                                                        ]
                                                                    }
                                                                    className="mt-1 text-xs"
                                                                />
                                                            </TableCell>

                                                            <TableCell className="align-top">
                                                                <CurrencyInput
                                                                    value={
                                                                        line.unit_cost
                                                                    }
                                                                    onValueChange={(
                                                                        value,
                                                                    ) =>
                                                                        updateLineField(
                                                                            lineIndex,
                                                                            'unit_cost',
                                                                            value,
                                                                        )
                                                                    }
                                                                    required
                                                                    inputClassName="h-8 text-xs"
                                                                />
                                                                <InputError
                                                                    message={
                                                                        formErrors[
                                                                            `items.${lineIndex}.unit_cost`
                                                                        ]
                                                                    }
                                                                    className="mt-1 text-xs"
                                                                />
                                                            </TableCell>

                                                            <TableCell className="text-right align-top">
                                                                <span className="text-xs font-semibold text-foreground tabular-nums">
                                                                    {formatCurrency(
                                                                        lineSubtotal,
                                                                    )}
                                                                </span>
                                                            </TableCell>

                                                            <TableCell className="text-right align-top">
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() =>
                                                                        removeLine(
                                                                            lineIndex,
                                                                        )
                                                                    }
                                                                    aria-label="Hapus dari keranjang"
                                                                    className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                },
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    {/* Right: Document Info & Summary */}
                    <div className="lg:sticky lg:top-20">
                        <SectionCard compact title="Info Dokumen & Ringkasan">
                            <div className="space-y-3">
                                <FormField
                                    label="Supplier"
                                    htmlFor="receipt-supplier"
                                    required
                                    error={formErrors.supplier_id}
                                >
                                    <SearchableSelect
                                        id="receipt-supplier"
                                        value={form.data.supplier_id}
                                        onValueChange={(value) =>
                                            form.setData('supplier_id', value)
                                        }
                                        options={supplierOptions}
                                        minQueryLength={1}
                                        placeholder="Ketik untuk cari supplier..."
                                        emptyText="Supplier tidak ditemukan."
                                        inputClassName="h-9"
                                    />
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
                                        className="h-9"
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
                                        className="h-9"
                                    />
                                </FormField>

                                <div className="space-y-1.5 border-t border-border pt-3 text-xs">
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Jenis Barang</span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {form.data.items.length} item
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Total Qty (satuan dasar)</span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {formatQty(
                                                cartSummary.totalBaseQty,
                                            )}
                                        </span>
                                    </div>
                                    <div className="flex items-baseline justify-between border-t border-border pt-2">
                                        <span className="text-sm font-semibold text-foreground">
                                            Total Nilai
                                        </span>
                                        <span className="text-base font-bold text-foreground tabular-nums">
                                            {formatCurrency(
                                                cartSummary.totalValue,
                                            )}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2 pt-1">
                                    <Button
                                        type="submit"
                                        disabled={
                                            form.processing ||
                                            form.data.items.length === 0
                                        }
                                        className="h-9 w-full cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                                    >
                                        {form.processing && <Spinner />}
                                        Simpan Penerimaan
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="h-9 w-full"
                                    >
                                        <Link href={index()}>Batal</Link>
                                    </Button>
                                </div>
                            </div>
                        </SectionCard>
                    </div>
                </form>
            </PageContainer>
        </>
    );
}

GoodsReceiptsCreate.layout = {
    breadcrumbs: [
        { title: 'Barang Masuk', href: index() },
        { title: 'Catat Barang Masuk', href: '#' },
    ],
};
