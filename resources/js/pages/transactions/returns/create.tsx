import { Head, Link, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Minus,
    Plus,
    ShoppingCart,
    Trash2,
    XCircle,
} from 'lucide-react';
import { useMemo } from 'react';
import {
    FormField,
    PageContainer,
    PageHeader,
    SearchableSelect,
    SectionCard,
    StatusBadge,
} from '@/components/common';
import type { SearchableSelectOption } from '@/components/common';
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
import { formatDate, formatQty } from '@/lib/format';
import { index, store } from '@/routes/transactions/returns';
import type {
    EnumOption,
    GoodsReturnConditionValue,
    ReturnableIssueLine,
    ReturnableIssueOption,
} from '@/types';

type Props = {
    issues: ReturnableIssueOption[];
    selectedIssueId: number | null;
    conditions: EnumOption[];
};

type ReturnCartLine = {
    key: string;
    item_id: string;
    unit_id: string;
    qty: string;
    condition: GoodsReturnConditionValue;
    notes: string;
};

type ReturnFormState = {
    goods_issue_id: string;
    return_date: string;
    returned_by: string;
    notes: string;
    items: ReturnCartLine[];
};

function todayIso(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export default function GoodsReturnCreate({
    issues,
    selectedIssueId,
    conditions,
}: Props) {
    const initialIssueId = useMemo(() => {
        if (
            selectedIssueId &&
            issues.some((issue) => issue.id === selectedIssueId)
        ) {
            return String(selectedIssueId);
        }

        return '';
    }, [issues, selectedIssueId]);

    const form = useForm<ReturnFormState>({
        goods_issue_id: initialIssueId,
        return_date: todayIso(),
        returned_by: '',
        notes: '',
        items: [],
    });

    const issueMap = useMemo(() => {
        const map = new Map<string, ReturnableIssueOption>();
        issues.forEach((issue) => map.set(String(issue.id), issue));

        return map;
    }, [issues]);

    const selectedIssue = form.data.goods_issue_id
        ? (issueMap.get(form.data.goods_issue_id) ?? null)
        : null;

    const issueLineMap = useMemo(() => {
        const map = new Map<string, ReturnableIssueLine>();
        selectedIssue?.lines.forEach((line) =>
            map.set(String(line.item_id), line),
        );

        return map;
    }, [selectedIssue]);

    const issueOptions: SearchableSelectOption[] = useMemo(
        () =>
            issues.map((issue) => ({
                value: String(issue.id),
                label: issue.job_reference
                    ? `${issue.number} — ${issue.job_reference}`
                    : `${issue.number} — ${issue.purpose_label}`,
                description: `${formatDate(issue.issued_date)} • ${issue.lines.length} item masih dapat dikembalikan`,
                keywords: `${issue.number} ${issue.job_reference ?? ''} ${issue.purpose_label} ${issue.created_by_name ?? ''}`,
            })),
        [issues],
    );

    const resolveFactor = (
        lineMeta: ReturnableIssueLine | undefined,
        unitId: string,
    ): number => {
        if (!lineMeta || !unitId || Number(unitId) === lineMeta.unit_id) {
            return 1;
        }

        const matched = lineMeta.conversions.find(
            (conv) => String(conv.unit_id) === unitId,
        );

        return matched ? Number(matched.factor) : 1;
    };

    const usedBaseQtyByItem = useMemo(() => {
        const totals = new Map<string, number>();

        form.data.items.forEach((cartLine) => {
            const meta = issueLineMap.get(cartLine.item_id);
            const factor = resolveFactor(meta, cartLine.unit_id);
            const baseQty = (Number(cartLine.qty) || 0) * factor;
            totals.set(
                cartLine.item_id,
                Math.round(
                    ((totals.get(cartLine.item_id) ?? 0) + baseQty) * 1000,
                ) / 1000,
            );
        });

        return totals;
    }, [form.data.items, issueLineMap]);

    const handleSelectIssue = (issueId: string) => {
        form.setData((prev) => ({
            ...prev,
            goods_issue_id: issueId,
            items: prev.goods_issue_id === issueId ? prev.items : [],
        }));
    };

    const addItemToCart = (
        issueLine: ReturnableIssueLine,
        condition: GoodsReturnConditionValue,
    ) => {
        const itemId = String(issueLine.item_id);
        const alreadyUsed = usedBaseQtyByItem.get(itemId) ?? 0;
        const availableToAdd = Math.max(
            0,
            Math.round((issueLine.remaining_qty - alreadyUsed) * 1000) / 1000,
        );

        if (availableToAdd <= 0) {
            return;
        }

        const existingIndex = form.data.items.findIndex(
            (line) => line.item_id === itemId && line.condition === condition,
        );

        if (existingIndex >= 0) {
            const existing = form.data.items[existingIndex];
            const factor = resolveFactor(issueLine, existing.unit_id);
            const step = Math.min(
                1,
                Math.floor((availableToAdd / factor) * 1000) / 1000,
            );
            if (step <= 0) {
                return;
            }
            const nextQty =
                Math.round(((Number(existing.qty) || 0) + step) * 1000) / 1000;
            const next = form.data.items.map((line, idx) =>
                idx === existingIndex
                    ? { ...line, qty: String(nextQty) }
                    : line,
            );
            form.setData('items', next);

            return;
        }

        const initialQty = Math.min(1, availableToAdd);
        form.setData('items', [
            ...form.data.items,
            {
                key: `${itemId}-${condition}`,
                item_id: itemId,
                unit_id: String(issueLine.unit_id),
                qty: String(initialQty),
                condition,
                notes: '',
            },
        ]);
    };

    const updateLine = (indexLine: number, patch: Partial<ReturnCartLine>) => {
        const next = form.data.items.map((line, idx) =>
            idx === indexLine ? { ...line, ...patch } : line,
        );
        form.setData('items', next);
    };

    const stepQty = (indexLine: number, delta: number) => {
        const current = form.data.items[indexLine];
        if (!current) {
            return;
        }

        const nextVal = Math.max(
            0.001,
            Math.round(((Number(current.qty) || 0) + delta) * 1000) / 1000,
        );
        updateLine(indexLine, { qty: String(nextVal) });
    };

    const removeLine = (indexLine: number) => {
        form.setData(
            'items',
            form.data.items.filter((_, idx) => idx !== indexLine),
        );
    };

    const hasOverLimit = useMemo(() => {
        for (const [itemId, used] of usedBaseQtyByItem.entries()) {
            const meta = issueLineMap.get(itemId);
            if (meta && used > meta.remaining_qty + 0.0005) {
                return true;
            }
        }

        return false;
    }, [usedBaseQtyByItem, issueLineMap]);

    const summary = useMemo(() => {
        let goodLines = 0;
        let damagedLines = 0;
        let goodBaseQty = 0;
        let damagedBaseQty = 0;

        form.data.items.forEach((line) => {
            const meta = issueLineMap.get(line.item_id);
            const factor = resolveFactor(meta, line.unit_id);
            const baseQty = (Number(line.qty) || 0) * factor;

            if (line.condition === 'good') {
                goodLines++;
                goodBaseQty += baseQty;
            } else {
                damagedLines++;
                damagedBaseQty += baseQty;
            }
        });

        return {
            goodLines,
            damagedLines,
            goodBaseQty: Math.round(goodBaseQty * 1000) / 1000,
            damagedBaseQty: Math.round(damagedBaseQty * 1000) / 1000,
        };
    }, [form.data.items, issueLineMap]);

    const formErrors = form.errors as Record<string, string | undefined>;

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        form.post(store.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Ajukan Barang Kembali" />

            <PageContainer>
                <TransactionTabs active="returns" />

                <PageHeader
                    title="Ajukan Barang Kembali"
                    description="Pilih dokumen barang keluar, masukkan barang sisa beserta kondisinya ke keranjang, lalu ajukan untuk disetujui admin."
                    actions={
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-9"
                        >
                            <Link href={index()}>
                                <ArrowLeft className="size-4" />
                                Kembali ke Daftar
                            </Link>
                        </Button>
                    }
                />

                <form
                    onSubmit={handleSubmit}
                    className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_340px]"
                >
                    {/* Kolom Kiri: Pilih Dokumen Keluar + Item Tersedia + Keranjang */}
                    <div className="space-y-3.5">
                        <SectionCard
                            compact
                            title="1. Dokumen Barang Keluar Asal"
                            description="Wajib dipilih. Hanya barang dari dokumen keluar terpilih yang dapat dikembalikan."
                        >
                            <FormField
                                label="Dokumen Barang Keluar"
                                htmlFor="ret-issue"
                                required
                                error={form.errors.goods_issue_id}
                            >
                                <SearchableSelect
                                    id="ret-issue"
                                    value={form.data.goods_issue_id}
                                    onValueChange={handleSelectIssue}
                                    options={issueOptions}
                                    minQueryLength={0}
                                    placeholder={
                                        issues.length > 0
                                            ? 'Pilih atau cari no. barang keluar / proyek...'
                                            : 'Tidak ada dokumen barang keluar yang tersisa'
                                    }
                                    emptyText="Dokumen barang keluar tidak ditemukan."
                                    disabled={issues.length === 0}
                                />
                            </FormField>

                            {selectedIssue && (
                                <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
                                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-semibold text-foreground">
                                                Barang yang Masih Bisa
                                                Dikembalikan
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                                {selectedIssue.number}
                                                {selectedIssue.job_reference
                                                    ? ` • ${selectedIssue.job_reference}`
                                                    : ''}
                                                {' • '}
                                                Keluar{' '}
                                                {formatDate(
                                                    selectedIssue.issued_date,
                                                )}
                                            </p>
                                        </div>
                                        <span className="text-[11px] text-muted-foreground">
                                            Klik <strong>+ Baik</strong> atau{' '}
                                            <strong>+ Rusak</strong> untuk
                                            memasukkan ke keranjang
                                        </span>
                                    </div>

                                    <div className="divide-y divide-border rounded-md border border-border bg-card">
                                        {selectedIssue.lines.map((line) => {
                                            const used =
                                                usedBaseQtyByItem.get(
                                                    String(line.item_id),
                                                ) ?? 0;
                                            const leftInSession = Math.max(
                                                0,
                                                Math.round(
                                                    (line.remaining_qty -
                                                        used) *
                                                        1000,
                                                ) / 1000,
                                            );
                                            const unitCode =
                                                line.unit?.code ?? '';

                                            return (
                                                <div
                                                    key={line.item_id}
                                                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs font-medium text-foreground">
                                                            {line.name}
                                                        </p>
                                                        <p className="text-[11px] text-muted-foreground tabular-nums">
                                                            <span className="font-mono">
                                                                {line.sku}
                                                            </span>
                                                            {' • '}Keluar:{' '}
                                                            {formatQty(
                                                                line.issued_qty,
                                                            )}{' '}
                                                            {unitCode}
                                                            {line.returned_qty >
                                                                0 &&
                                                                ` • Pernah kembali: ${formatQty(line.returned_qty)} ${unitCode}`}
                                                            {' • '}
                                                            <span className="font-semibold text-foreground">
                                                                Sisa:{' '}
                                                                {formatQty(
                                                                    leftInSession,
                                                                )}{' '}
                                                                {unitCode}
                                                            </span>
                                                        </p>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                leftInSession <=
                                                                0
                                                            }
                                                            onClick={() =>
                                                                addItemToCart(
                                                                    line,
                                                                    'good',
                                                                )
                                                            }
                                                            className="h-7 cursor-pointer gap-1 border-emerald-500/40 px-2 text-xs text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                                                        >
                                                            <Plus className="size-3" />
                                                            Baik
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                leftInSession <=
                                                                0
                                                            }
                                                            onClick={() =>
                                                                addItemToCart(
                                                                    line,
                                                                    'damaged',
                                                                )
                                                            }
                                                            className="h-7 cursor-pointer gap-1 border-destructive/40 px-2 text-xs text-destructive hover:bg-destructive/10"
                                                        >
                                                            <Plus className="size-3" />
                                                            Rusak
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </SectionCard>

                        <SectionCard
                            compact
                            title={`2. Keranjang Barang Kembali (${form.data.items.length})`}
                            description="Item kondisi Baik akan menambah stok setelah disetujui admin. Item kondisi Rusak tercatat sebagai laporan tanpa menambah stok."
                            actions={
                                form.data.items.length > 0 ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                            form.setData('items', [])
                                        }
                                        className="h-7 cursor-pointer text-xs text-muted-foreground hover:text-destructive"
                                    >
                                        <Trash2 className="size-3.5" />
                                        Kosongkan
                                    </Button>
                                ) : undefined
                            }
                            contentClassName="p-0"
                        >
                            {formErrors.items && (
                                <p className="border-b border-border bg-destructive/5 px-4 py-2 text-xs text-destructive">
                                    {formErrors.items}
                                </p>
                            )}

                            {form.data.items.length === 0 ? (
                                <div className="flex flex-col items-center justify-center px-4 py-9 text-center">
                                    <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                        <ShoppingCart className="size-5" />
                                    </div>
                                    <p className="text-sm font-medium text-foreground">
                                        Keranjang barang kembali masih kosong
                                    </p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {selectedIssue
                                            ? 'Klik tombol + Baik atau + Rusak pada daftar barang di atas.'
                                            : 'Pilih dokumen barang keluar terlebih dahulu di atas.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Barang</TableHead>
                                                <TableHead className="w-[155px]">
                                                    Kondisi
                                                </TableHead>
                                                <TableHead className="w-[140px]">
                                                    Jumlah
                                                </TableHead>
                                                <TableHead className="w-[110px]">
                                                    Satuan
                                                </TableHead>
                                                <TableHead className="w-[180px]">
                                                    Catatan Kondisi
                                                </TableHead>
                                                <TableHead className="w-10 text-right">
                                                    Aksi
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {form.data.items.map(
                                                (line, lineIndex) => {
                                                    const meta =
                                                        issueLineMap.get(
                                                            line.item_id,
                                                        );
                                                    const totalUsedForItem =
                                                        usedBaseQtyByItem.get(
                                                            line.item_id,
                                                        ) ?? 0;
                                                    const isOver =
                                                        meta !== undefined &&
                                                        totalUsedForItem >
                                                            meta.remaining_qty +
                                                                0.0005;

                                                    const unitOptions = meta
                                                        ? [
                                                              ...(meta.unit
                                                                  ? [
                                                                        {
                                                                            id: meta
                                                                                .unit
                                                                                .id,
                                                                            label: meta
                                                                                .unit
                                                                                .code,
                                                                        },
                                                                    ]
                                                                  : []),
                                                              ...meta.conversions.map(
                                                                  (conv) => ({
                                                                      id: conv.unit_id,
                                                                      label: conv.unit
                                                                          ? `${conv.unit.code} (×${formatQty(conv.factor)})`
                                                                          : `×${formatQty(conv.factor)}`,
                                                                  }),
                                                              ),
                                                          ]
                                                        : [];

                                                    const lineError =
                                                        formErrors[
                                                            `items.${lineIndex}.qty`
                                                        ] ||
                                                        formErrors[
                                                            `items.${lineIndex}.item_id`
                                                        ] ||
                                                        formErrors[
                                                            `items.${lineIndex}.condition`
                                                        ];

                                                    return (
                                                        <TableRow
                                                            key={line.key}
                                                            className={
                                                                isOver
                                                                    ? 'bg-destructive/5'
                                                                    : undefined
                                                            }
                                                        >
                                                            <TableCell className="py-2.5 align-top">
                                                                <p className="text-xs font-medium text-foreground">
                                                                    {meta?.name ??
                                                                        '—'}
                                                                </p>
                                                                <p className="font-mono text-[11px] text-muted-foreground">
                                                                    {meta?.sku}
                                                                    {meta && (
                                                                        <>
                                                                            {
                                                                                ' • '
                                                                            }
                                                                            Maks:{' '}
                                                                            {formatQty(
                                                                                meta.remaining_qty,
                                                                            )}{' '}
                                                                            {meta
                                                                                .unit
                                                                                ?.code ??
                                                                                ''}
                                                                        </>
                                                                    )}
                                                                </p>
                                                                {isOver && (
                                                                    <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-destructive">
                                                                        <AlertTriangle className="size-3 shrink-0" />
                                                                        Total
                                                                        melebihi
                                                                        sisa
                                                                        keluar!
                                                                    </p>
                                                                )}
                                                                {lineError && (
                                                                    <p className="mt-0.5 text-[11px] text-destructive">
                                                                        {
                                                                            lineError
                                                                        }
                                                                    </p>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="py-2.5 align-top">
                                                                <Select
                                                                    value={
                                                                        line.condition
                                                                    }
                                                                    onValueChange={(
                                                                        val,
                                                                    ) =>
                                                                        updateLine(
                                                                            lineIndex,
                                                                            {
                                                                                condition:
                                                                                    val as GoodsReturnConditionValue,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <SelectTrigger className="h-8 text-xs">
                                                                        <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        {conditions.map(
                                                                            (
                                                                                cond,
                                                                            ) => (
                                                                                <SelectItem
                                                                                    key={
                                                                                        cond.value
                                                                                    }
                                                                                    value={
                                                                                        cond.value
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        cond.label
                                                                                    }
                                                                                </SelectItem>
                                                                            ),
                                                                        )}
                                                                    </SelectContent>
                                                                </Select>
                                                                <div className="mt-1">
                                                                    <StatusBadge
                                                                        variant={
                                                                            line.condition ===
                                                                            'good'
                                                                                ? 'success'
                                                                                : 'danger'
                                                                        }
                                                                        dot={
                                                                            false
                                                                        }
                                                                        className="text-[10px]"
                                                                    >
                                                                        {line.condition ===
                                                                        'good'
                                                                            ? 'Masuk stok'
                                                                            : 'Tidak masuk stok'}
                                                                    </StatusBadge>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="py-2.5 align-top">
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
                                                                        value={
                                                                            line.qty
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            updateLine(
                                                                                lineIndex,
                                                                                {
                                                                                    qty: e
                                                                                        .target
                                                                                        .value,
                                                                                },
                                                                            )
                                                                        }
                                                                        className="h-8 text-center text-xs tabular-nums"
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
                                                            </TableCell>
                                                            <TableCell className="py-2.5 align-top">
                                                                {unitOptions.length >
                                                                1 ? (
                                                                    <Select
                                                                        value={
                                                                            line.unit_id
                                                                        }
                                                                        onValueChange={(
                                                                            val,
                                                                        ) =>
                                                                            updateLine(
                                                                                lineIndex,
                                                                                {
                                                                                    unit_id:
                                                                                        val,
                                                                                },
                                                                            )
                                                                        }
                                                                    >
                                                                        <SelectTrigger className="h-8 text-xs">
                                                                            <SelectValue />
                                                                        </SelectTrigger>
                                                                        <SelectContent>
                                                                            {unitOptions.map(
                                                                                (
                                                                                    opt,
                                                                                ) => (
                                                                                    <SelectItem
                                                                                        key={
                                                                                            opt.id
                                                                                        }
                                                                                        value={String(
                                                                                            opt.id,
                                                                                        )}
                                                                                    >
                                                                                        {
                                                                                            opt.label
                                                                                        }
                                                                                    </SelectItem>
                                                                                ),
                                                                            )}
                                                                        </SelectContent>
                                                                    </Select>
                                                                ) : (
                                                                    <span className="inline-flex h-8 items-center text-xs text-muted-foreground">
                                                                        {meta
                                                                            ?.unit
                                                                            ?.code ??
                                                                            '—'}
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="py-2.5 align-top">
                                                                <Input
                                                                    value={
                                                                        line.notes
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        updateLine(
                                                                            lineIndex,
                                                                            {
                                                                                notes: e
                                                                                    .target
                                                                                    .value,
                                                                            },
                                                                        )
                                                                    }
                                                                    placeholder="Opsional..."
                                                                    className="h-8 text-xs"
                                                                />
                                                            </TableCell>
                                                            <TableCell className="py-2.5 text-right align-top">
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    onClick={() =>
                                                                        removeLine(
                                                                            lineIndex,
                                                                        )
                                                                    }
                                                                    aria-label="Hapus baris"
                                                                    className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                                                >
                                                                    <Trash2 className="size-3.5" />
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

                    {/* Kolom Kanan (Sticky): Info Pengembalian & Ringkasan */}
                    <div className="lg:sticky lg:top-20">
                        <SectionCard
                            compact
                            title="Info Pengembalian & Ringkasan"
                        >
                            <div className="space-y-3">
                                <FormField
                                    label="Tanggal Kembali"
                                    htmlFor="ret-date"
                                    required
                                    error={form.errors.return_date}
                                >
                                    <Input
                                        id="ret-date"
                                        type="date"
                                        value={form.data.return_date}
                                        onChange={(e) =>
                                            form.setData(
                                                'return_date',
                                                e.target.value,
                                            )
                                        }
                                        className="h-9"
                                    />
                                </FormField>

                                <FormField
                                    label="Dikembalikan Oleh (Tukang / Staff)"
                                    htmlFor="ret-by"
                                    required
                                    error={form.errors.returned_by}
                                >
                                    <Input
                                        id="ret-by"
                                        value={form.data.returned_by}
                                        onChange={(e) =>
                                            form.setData(
                                                'returned_by',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Budi Santoso (Tim Lapangan)"
                                        className="h-9"
                                    />
                                </FormField>

                                <FormField
                                    label="Catatan Umum"
                                    htmlFor="ret-notes"
                                    error={form.errors.notes}
                                >
                                    <textarea
                                        id="ret-notes"
                                        rows={2}
                                        value={form.data.notes}
                                        onChange={(e) =>
                                            form.setData(
                                                'notes',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Keterangan singkat pengembalian (opsional)..."
                                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                    />
                                </FormField>

                                <div className="space-y-1.5 border-t border-border pt-3 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-muted-foreground">
                                            <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                            Baik (masuk stok)
                                        </span>
                                        <span className="font-semibold text-foreground tabular-nums">
                                            {summary.goodLines} baris (
                                            {formatQty(summary.goodBaseQty)})
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-muted-foreground">
                                            <XCircle className="size-3.5 text-destructive" />
                                            Rusak (tidak masuk stok)
                                        </span>
                                        <span className="font-semibold text-foreground tabular-nums">
                                            {summary.damagedLines} baris (
                                            {formatQty(summary.damagedBaseQty)})
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
                                    <Clock className="mt-0.5 size-3.5 shrink-0" />
                                    <span>
                                        Pengajuan berstatus{' '}
                                        <strong>Menunggu Persetujuan</strong>.
                                        Stok gudang baru bertambah setelah
                                        disetujui Admin.
                                    </span>
                                </div>

                                {hasOverLimit && (
                                    <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-[11px] text-destructive">
                                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                        <span>
                                            Ada jumlah pengembalian yang
                                            melebihi sisa barang keluar.
                                            Perbaiki sebelum mengajukan.
                                        </span>
                                    </div>
                                )}

                                <div className="flex flex-col gap-2 pt-1">
                                    <Button
                                        type="submit"
                                        disabled={
                                            form.processing ||
                                            !form.data.goods_issue_id ||
                                            form.data.items.length === 0 ||
                                            hasOverLimit
                                        }
                                        className="h-9 w-full cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                                    >
                                        {form.processing && (
                                            <Spinner className="mr-1.5" />
                                        )}
                                        Ajukan Barang Kembali
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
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

GoodsReturnCreate.layout = {
    breadcrumbs: [
        { title: 'Barang Kembali', href: index() },
        { title: 'Ajukan Barang Kembali', href: '#' },
    ],
};
