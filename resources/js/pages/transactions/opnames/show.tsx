import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Plus,
    Printer,
    Save,
    Trash2,
    XCircle,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import {
    ConfirmDialog,
    FormField,
    PageContainer,
    PageHeader,
    SectionCard,
    StatusBadge,
} from '@/components/common';
import type { StatusBadgeVariant } from '@/components/common';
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
import { usePermission } from '@/hooks/use-permission';
import {
    formatCurrency,
    formatDate,
    formatDateTime,
    formatQty,
} from '@/lib/format';
import {
    cancel,
    destroy,
    finalize,
    index,
    update,
} from '@/routes/transactions/opnames';
import type {
    StockOpnameRecord,
    StockOpnameStatusValue,
    TransactionItemOption,
} from '@/types';

type OpnameLineForm = {
    item_id: string;
    counted_qty: string;
};

type Props = {
    opname: StockOpnameRecord;
    availableItems: TransactionItemOption[];
};

const STATUS_META: Record<
    StockOpnameStatusValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    draft: { label: 'Draf', variant: 'warning' },
    completed: { label: 'Selesai', variant: 'success' },
    cancelled: { label: 'Dibatalkan', variant: 'neutral' },
};

export default function StockOpnameShow({ opname, availableItems }: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');
    const isDraft = opname.status === 'draft';
    const canEditDraft = isDraft && canManage;

    const [finalizeOpen, setFinalizeOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [actionProcessing, setActionProcessing] = useState(false);

    const lines = opname.items ?? [];

    const form = useForm<{
        opname_date: string;
        items: OpnameLineForm[];
    }>({
        opname_date: opname.opname_date.slice(0, 10),
        items: lines.map((line) => ({
            item_id: String(line.item_id),
            counted_qty: String(Number(line.counted_qty)),
        })),
    });

    const formErrors = form.errors as Record<string, string | undefined>;

    const availableById = useMemo(
        () => new Map(availableItems.map((item) => [String(item.id), item])),
        [availableItems],
    );

    const statusMeta = STATUS_META[opname.status] ?? {
        label: opname.status,
        variant: 'neutral' as const,
    };

    const addLine = () => {
        form.setData('items', [
            ...form.data.items,
            { item_id: '', counted_qty: '0' },
        ]);
    };

    const removeLine = (lineIndex: number) => {
        if (form.data.items.length <= 1) {
            return;
        }

        form.setData(
            'items',
            form.data.items.filter((_, idx) => idx !== lineIndex),
        );
    };

    const handleSelectItem = (lineIndex: number, itemId: string) => {
        const matched = availableById.get(itemId);
        form.setData(
            'items',
            form.data.items.map((line, idx) =>
                idx === lineIndex
                    ? {
                          item_id: itemId,
                          counted_qty: matched
                              ? String(Number(matched.stock_qty))
                              : '0',
                      }
                    : line,
            ),
        );
    };

    const updateCounted = (lineIndex: number, value: string) => {
        form.setData(
            'items',
            form.data.items.map((line, idx) =>
                idx === lineIndex ? { ...line, counted_qty: value } : line,
            ),
        );
    };

    const handleSaveDraft = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.put(update.url(opname.id), {
            preserveScroll: true,
        });
    };

    const handleFinalize = () => {
        setActionProcessing(true);
        router.post(
            finalize.url(opname.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setActionProcessing(false);
                    setFinalizeOpen(false);
                },
            },
        );
    };

    const handleCancel = () => {
        setActionProcessing(true);
        router.post(
            cancel.url(opname.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setActionProcessing(false);
                    setCancelOpen(false);
                },
            },
        );
    };

    const handleDelete = () => {
        setActionProcessing(true);
        router.delete(destroy.url(opname.id), {
            onFinish: () => {
                setActionProcessing(false);
                setDeleteOpen(false);
            },
        });
    };

    const discrepancySummary = useMemo(() => {
        let count = 0;
        let netValue = 0;

        for (const line of lines) {
            const diff = Number(line.diff_qty);
            if (diff !== 0) {
                count += 1;
                netValue += diff * Number(line.item?.avg_cost ?? 0);
            }
        }

        return { count, netValue };
    }, [lines]);

    return (
        <>
            <Head title={`Stock Opname ${opname.number}`} />

            <PageContainer>
                <TransactionTabs active="opnames" />

                <PageHeader
                    title={`Stock Opname ${opname.number}`}
                    description={`Dibuat pada ${formatDateTime(opname.created_at)} oleh ${opname.user?.name ?? 'Sistem'}.`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2 print:hidden">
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

                            {canEditDraft && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setCancelOpen(true)}
                                        className="h-9 cursor-pointer"
                                    >
                                        <XCircle className="size-4" />
                                        Batalkan
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setFinalizeOpen(true)}
                                        disabled={form.isDirty}
                                        title={
                                            form.isDirty
                                                ? 'Simpan perubahan draf terlebih dahulu sebelum finalisasi'
                                                : undefined
                                        }
                                        className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                                    >
                                        <CheckCircle2 className="size-4" />
                                        Finalisasi Opname
                                    </Button>
                                </>
                            )}

                            {!isDraft && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => window.print()}
                                    className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                                >
                                    <Printer className="size-4" />
                                    Cetak Berita Acara
                                </Button>
                            )}

                            {canManage && opname.status !== 'completed' && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => setDeleteOpen(true)}
                                    className="h-9 cursor-pointer"
                                >
                                    <Trash2 className="size-4" />
                                    Hapus
                                </Button>
                            )}
                        </div>
                    }
                />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <SectionCard title="Informasi Opname">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    No. Dokumen
                                </dt>
                                <dd className="font-mono font-semibold text-foreground">
                                    {opname.number}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Tanggal Opname
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {formatDate(opname.opname_date)}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Status
                                </dt>
                                <dd>
                                    <StatusBadge variant={statusMeta.variant}>
                                        {statusMeta.label}
                                    </StatusBadge>
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>

                    <SectionCard title="Ringkasan Pemeriksaan">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Jumlah Barang
                                </dt>
                                <dd className="font-medium text-foreground tabular-nums">
                                    {lines.length} barang
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Item Berselisih
                                </dt>
                                <dd className="font-semibold text-foreground tabular-nums">
                                    {discrepancySummary.count} item
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Petugas
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {opname.user?.name ?? '—'}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>

                    <SectionCard title="Dampak Nilai Selisih">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Estimasi Selisih Nilai
                                </dt>
                                <dd
                                    className={`font-bold tabular-nums ${
                                        discrepancySummary.netValue > 0
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : discrepancySummary.netValue < 0
                                              ? 'text-destructive'
                                              : 'text-foreground'
                                    }`}
                                >
                                    {discrepancySummary.netValue > 0 ? '+' : ''}
                                    {formatCurrency(
                                        discrepancySummary.netValue,
                                    )}
                                </dd>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {isDraft
                                    ? 'Stok sistem akan disinkronkan saat Anda menekan Finalisasi Opname.'
                                    : opname.status === 'completed'
                                      ? 'Stok gudang telah diperbarui dan mutasi penyesuaian tercatat di Kartu Stok.'
                                      : 'Dokumen dibatalkan tanpa mengubah stok.'}
                            </p>
                        </dl>
                    </SectionCard>
                </div>

                {canEditDraft ? (
                    <form onSubmit={handleSaveDraft}>
                        <SectionCard
                            title="Edit Draf Hasil Hitung Fisik"
                            description="Perbarui hasil hitung fisik sebelum melakukan finalisasi opname."
                            actions={
                                <div className="flex items-center gap-2">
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
                                    <Button
                                        type="submit"
                                        size="sm"
                                        disabled={form.processing}
                                        className="h-8 cursor-pointer bg-brand text-xs text-white hover:bg-[#e0651f]"
                                    >
                                        {form.processing ? (
                                            <Spinner />
                                        ) : (
                                            <Save className="size-3.5" />
                                        )}
                                        Simpan Draf
                                    </Button>
                                </div>
                            }
                        >
                            <div className="mb-4 max-w-xs">
                                <FormField
                                    label="Tanggal Opname"
                                    htmlFor="edit-opname-date"
                                    required
                                    error={formErrors.opname_date}
                                >
                                    <Input
                                        id="edit-opname-date"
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

                            <InputError
                                message={formErrors.items}
                                className="mb-3"
                            />

                            <div className="space-y-2.5">
                                {form.data.items.map((line, lineIndex) => {
                                    const matched = availableById.get(
                                        line.item_id,
                                    );
                                    const systemQty = Number(
                                        matched?.stock_qty ?? 0,
                                    );
                                    const countedQty =
                                        Number(line.counted_qty) || 0;
                                    const diffQty = countedQty - systemQty;

                                    return (
                                        <div
                                            key={lineIndex}
                                            className="grid grid-cols-1 items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-[2fr_120px_140px_110px_auto]"
                                        >
                                            <div>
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
                                                    <SelectTrigger className="h-9 w-full bg-background text-xs">
                                                        <SelectValue placeholder="Pilih barang" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {availableItems.map(
                                                            (item) => (
                                                                <SelectItem
                                                                    key={
                                                                        item.id
                                                                    }
                                                                    value={String(
                                                                        item.id,
                                                                    )}
                                                                >
                                                                    {item.sku} —{' '}
                                                                    {item.name}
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

                                            <div className="flex h-9 items-center justify-end rounded-md border border-border bg-muted/60 px-2.5 text-xs font-medium text-foreground tabular-nums">
                                                {matched
                                                    ? `${formatQty(systemQty)} ${matched.unit?.code ?? ''}`
                                                    : '—'}
                                            </div>

                                            <div>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    aria-label="Stok fisik"
                                                    value={line.counted_qty}
                                                    onChange={(event) =>
                                                        updateCounted(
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

                                            <div
                                                className={`flex h-9 items-center justify-end rounded-md border border-border bg-background px-2.5 text-xs font-semibold tabular-nums ${
                                                    !matched || diffQty === 0
                                                        ? 'text-muted-foreground'
                                                        : diffQty > 0
                                                          ? 'text-emerald-600 dark:text-emerald-400'
                                                          : 'text-destructive'
                                                }`}
                                            >
                                                {matched
                                                    ? `${diffQty > 0 ? '+' : ''}${formatQty(diffQty)}`
                                                    : '—'}
                                            </div>

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    removeLine(lineIndex)
                                                }
                                                disabled={
                                                    form.data.items.length <= 1
                                                }
                                                aria-label="Hapus baris opname"
                                                className="size-9 cursor-pointer text-muted-foreground hover:text-destructive"
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        </SectionCard>
                    </form>
                ) : (
                    <SectionCard
                        title="Rincian Hasil Stock Opname"
                        contentClassName="p-0"
                    >
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-12">#</TableHead>
                                    <TableHead>SKU</TableHead>
                                    <TableHead>Nama Barang</TableHead>
                                    <TableHead className="text-right">
                                        Stok Sistem
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Stok Fisik
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Selisih
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {lines.map((line, lineIndex) => {
                                    const diff = Number(line.diff_qty);
                                    const unitCode =
                                        line.item?.unit?.code ?? '';

                                    return (
                                        <TableRow key={line.id}>
                                            <TableCell className="text-xs text-muted-foreground tabular-nums">
                                                {lineIndex + 1}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs font-medium">
                                                {line.item?.sku ?? '—'}
                                            </TableCell>
                                            <TableCell className="font-medium text-foreground">
                                                {line.item?.name ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums">
                                                {formatQty(line.system_qty)}{' '}
                                                <span className="text-xs text-muted-foreground">
                                                    {unitCode}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right font-semibold tabular-nums">
                                                {formatQty(line.counted_qty)}{' '}
                                                <span className="text-xs font-normal text-muted-foreground">
                                                    {unitCode}
                                                </span>
                                            </TableCell>
                                            <TableCell
                                                className={`text-right font-semibold tabular-nums ${
                                                    diff > 0
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : diff < 0
                                                          ? 'text-destructive'
                                                          : 'text-muted-foreground'
                                                }`}
                                            >
                                                {diff > 0 ? '+' : ''}
                                                {formatQty(diff)} {unitCode}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </SectionCard>
                )}
            </PageContainer>

            <ConfirmDialog
                open={finalizeOpen}
                onOpenChange={setFinalizeOpen}
                title="Finalisasi stock opname ini?"
                description={`Stok sistem pada ${lines.length} barang akan disinkronkan dengan hasil hitung fisik, dan selisih akan dicatat otomatis ke Kartu Stok. Tindakan ini tidak dapat dibatalkan.`}
                confirmLabel="Ya, Finalisasi"
                processing={actionProcessing}
                onConfirm={handleFinalize}
            />

            <ConfirmDialog
                open={cancelOpen}
                onOpenChange={setCancelOpen}
                title="Batalkan draf stock opname?"
                description={`Dokumen ${opname.number} akan ditandai dibatalkan dan tidak akan memengaruhi stok gudang.`}
                confirmLabel="Ya, Batalkan"
                variant="destructive"
                processing={actionProcessing}
                onConfirm={handleCancel}
            />

            <ConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="Hapus dokumen stock opname?"
                description={`Dokumen ${opname.number} akan dihapus permanen.`}
                confirmLabel="Ya, Hapus"
                variant="destructive"
                processing={actionProcessing}
                onConfirm={handleDelete}
            />
        </>
    );
}

StockOpnameShow.layout = {
    breadcrumbs: [
        { title: 'Stock Opname', href: index() },
        { title: 'Detail Opname', href: '#' },
    ],
};
