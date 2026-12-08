import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo } from 'react';
import {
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
import { formatQty, getItemUnitChoices, getTodayIsoDate } from '@/lib/format';
import { index, store } from '@/routes/transactions/issues';
import type { EnumOption, TransactionItemOption } from '@/types';

type IssueCartItem = {
    item_id: string;
    unit_id: string;
    qty: string;
};

type IssueFormData = {
    issued_date: string;
    purpose: string;
    job_reference: string;
    items: IssueCartItem[];
};

type Props = {
    purposes: EnumOption[];
    items: TransactionItemOption[];
};

export default function GoodsIssuesCreate({ purposes, items }: Props) {
    const form = useForm<IssueFormData>({
        issued_date: getTodayIsoDate(),
        purpose: 'production',
        job_reference: '',
        items: [],
    });

    const formErrors = form.errors as Record<string, string | undefined>;

    const itemsById = useMemo(
        () => new Map(items.map((item) => [String(item.id), item])),
        [items],
    );

    const itemSearchOptions = useMemo(
        () =>
            items.map((item) => ({
                value: String(item.id),
                label: `${item.sku} — ${item.name}`,
                description: `Stok tersedia: ${formatQty(item.stock_qty)} ${item.unit?.code ?? ''}`,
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
            },
        ]);
    };

    const removeLine = (lineIndex: number) => {
        form.setData(
            'items',
            form.data.items.filter((_, indexItem) => indexItem !== lineIndex),
        );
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

    const stepQty = (lineIndex: number, delta: number) => {
        const current = Number(form.data.items[lineIndex]?.qty ?? 0);
        const next = Math.max(1, current + delta);
        updateLineField(lineIndex, 'qty', String(next));
    };

    const cartSummary = useMemo(() => {
        let totalBaseQty = 0;
        let hasShortage = false;

        for (const line of form.data.items) {
            const selectedItem = itemsById.get(line.item_id);
            const unitChoices = getItemUnitChoices(selectedItem);
            const selectedUnit = unitChoices.find(
                (choice) => String(choice.unit_id) === line.unit_id,
            );
            const factor = selectedUnit?.factor ?? 1;
            const baseQty = (Number(line.qty) || 0) * factor;
            const availableQty = Number(selectedItem?.stock_qty ?? 0);

            totalBaseQty += baseQty;
            if (selectedItem && baseQty > availableQty) {
                hasShortage = true;
            }
        }

        return { totalBaseQty, hasShortage };
    }, [form.data.items, itemsById]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.post(store.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Catat Barang Keluar" />

            <PageContainer>
                <TransactionTabs active="issues" />

                <PageHeader
                    title="Catat Barang Keluar"
                    description="Cari barang untuk dimasukkan ke keranjang pengeluaran. Transaksi ditolak otomatis jika stok tidak mencukupi."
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
                                id="issue-item-search"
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
                            title={`Keranjang Pengeluaran (${form.data.items.length} barang)`}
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
                                        barang keluar.
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Barang</TableHead>
                                                <TableHead className="w-[130px]">
                                                    Satuan
                                                </TableHead>
                                                <TableHead className="w-[150px]">
                                                    Jumlah Keluar
                                                </TableHead>
                                                <TableHead className="text-right">
                                                    Stok Tersedia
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
                                                    const baseQty =
                                                        (Number(line.qty) ||
                                                            0) * factor;
                                                    const availableQty = Number(
                                                        selectedItem?.stock_qty ??
                                                            0,
                                                    );
                                                    const exceedsStock =
                                                        Boolean(selectedItem) &&
                                                        baseQty > availableQty;

                                                    return (
                                                        <TableRow
                                                            key={line.item_id}
                                                        >
                                                            <TableCell className="align-top">
                                                                <div className="min-w-[180px]">
                                                                    <p className="text-xs font-semibold text-foreground">
                                                                        {selectedItem?.name ??
                                                                            '—'}
                                                                    </p>
                                                                    <p className="font-mono text-[11px] text-muted-foreground">
                                                                        {
                                                                            selectedItem?.sku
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
                                                                            updateLineField(
                                                                                lineIndex,
                                                                                'unit_id',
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
                                                                        aria-label="Jumlah keluar"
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

                                                            <TableCell className="text-right align-top">
                                                                <span
                                                                    className={`text-xs font-semibold tabular-nums ${
                                                                        exceedsStock
                                                                            ? 'text-destructive'
                                                                            : 'text-foreground'
                                                                    }`}
                                                                >
                                                                    {formatQty(
                                                                        availableQty,
                                                                    )}{' '}
                                                                    <span className="font-normal text-muted-foreground">
                                                                        {selectedItem
                                                                            ?.unit
                                                                            ?.code ??
                                                                            ''}
                                                                    </span>
                                                                </span>
                                                                {exceedsStock && (
                                                                    <p className="text-[11px] font-medium text-destructive">
                                                                        Stok
                                                                        kurang
                                                                    </p>
                                                                )}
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
                                        className="h-9"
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
                                            className="h-9 w-full"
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
                                        <span>
                                            Total Qty Keluar (satuan dasar)
                                        </span>
                                        <span className="font-semibold text-foreground tabular-nums">
                                            {formatQty(
                                                cartSummary.totalBaseQty,
                                            )}
                                        </span>
                                    </div>
                                </div>

                                {cartSummary.hasShortage && (
                                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                        Ada barang di keranjang yang jumlahnya
                                        melebihi stok tersedia.
                                    </div>
                                )}

                                <div className="flex flex-col gap-2 pt-1">
                                    <Button
                                        type="submit"
                                        disabled={
                                            form.processing ||
                                            form.data.items.length === 0 ||
                                            cartSummary.hasShortage
                                        }
                                        className="h-9 w-full cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                                    >
                                        {form.processing && <Spinner />}
                                        Simpan Pengeluaran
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

GoodsIssuesCreate.layout = {
    breadcrumbs: [
        { title: 'Barang Keluar', href: index() },
        { title: 'Catat Barang Keluar', href: '#' },
    ],
};
