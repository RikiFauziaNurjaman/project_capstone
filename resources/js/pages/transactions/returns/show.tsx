import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    Printer,
    Trash2,
    XCircle,
} from 'lucide-react';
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
import { formatDate, formatDateTime, formatQty } from '@/lib/format';
import { show as showIssue } from '@/routes/transactions/issues';
import { approve, destroy, index, reject } from '@/routes/transactions/returns';
import type { GoodsReturnRecord, GoodsReturnStatusValue } from '@/types';

type Props = {
    goodsReturn: GoodsReturnRecord;
};

const STATUS_META: Record<
    GoodsReturnStatusValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    pending: { label: 'Menunggu Persetujuan', variant: 'warning' },
    approved: { label: 'Disetujui', variant: 'success' },
    rejected: { label: 'Ditolak', variant: 'danger' },
};

export default function GoodsReturnShow({ goodsReturn }: Props) {
    const { auth } = usePage().props;
    const { can } = usePermission();
    const user = auth.user;
    const canManage = can('transactions.manage');
    const canApprove = can('transactions.approve');

    const [approveOpen, setApproveOpen] = useState(false);
    const [approving, setApproving] = useState(false);
    const [rejectOpen, setRejectOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const rejectForm = useForm({
        rejection_reason: '',
    });

    const lines = goodsReturn.items ?? [];
    const statusMeta = STATUS_META[goodsReturn.status] ?? {
        label: goodsReturn.status,
        variant: 'neutral' as const,
    };

    const summary = useMemo(() => {
        let goodLines = 0;
        let damagedLines = 0;
        let goodQty = 0;
        let damagedQty = 0;

        lines.forEach((line) => {
            const qty = Number(line.qty) || 0;
            if (line.condition === 'good') {
                goodLines++;
                goodQty += qty;
            } else {
                damagedLines++;
                damagedQty += qty;
            }
        });

        return {
            goodLines,
            damagedLines,
            goodQty: Math.round(goodQty * 1000) / 1000,
            damagedQty: Math.round(damagedQty * 1000) / 1000,
        };
    }, [lines]);

    const isPending = goodsReturn.status === 'pending';
    const canDelete =
        canManage &&
        isPending &&
        (canApprove || user?.id === goodsReturn.created_by);

    const handleApprove = () => {
        setApproving(true);
        router.post(
            approve.url(goodsReturn.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setApproving(false);
                    setApproveOpen(false);
                },
            },
        );
    };

    const handleReject = (event: React.FormEvent) => {
        event.preventDefault();
        rejectForm.post(reject.url(goodsReturn.id), {
            preserveScroll: true,
            onSuccess: () => {
                setRejectOpen(false);
                rejectForm.reset();
            },
        });
    };

    const handleDelete = () => {
        setDeleting(true);
        router.delete(destroy.url(goodsReturn.id), {
            onFinish: () => {
                setDeleting(false);
                setDeleteOpen(false);
            },
        });
    };

    return (
        <>
            <Head title={`Barang Kembali ${goodsReturn.number}`} />

            <PageContainer>
                <TransactionTabs active="returns" />

                <PageHeader
                    title={`Barang Kembali ${goodsReturn.number}`}
                    description={`Diajukan pada ${formatDateTime(goodsReturn.created_at)} oleh ${goodsReturn.user?.name ?? 'Sistem'}.`}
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

                            {canDelete && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setDeleteOpen(true)}
                                    className="h-9 cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
                                >
                                    <Trash2 className="size-4" />
                                    Hapus
                                </Button>
                            )}

                            {isPending && canApprove && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setRejectOpen(true)}
                                        className="h-9 cursor-pointer border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    >
                                        <XCircle className="size-4" />
                                        Tolak
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => setApproveOpen(true)}
                                        className="h-9 cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700"
                                    >
                                        <CheckCircle2 className="size-4" />
                                        Setujui Pengembalian
                                    </Button>
                                </>
                            )}

                            <Button
                                type="button"
                                size="sm"
                                onClick={() => window.print()}
                                className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Printer className="size-4" />
                                Cetak Bukti
                            </Button>
                        </div>
                    }
                />

                {/* Status Banner */}
                {isPending && (
                    <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200">
                        <Clock className="mt-0.5 size-4 shrink-0" />
                        <div>
                            <p className="font-semibold">
                                Menunggu Persetujuan Admin
                            </p>
                            <p className="mt-0.5 text-xs opacity-90">
                                Stok gudang belum berubah. Setelah Admin
                                menyetujui, item berkondisi{' '}
                                <strong>Baik / Layak Pakai</strong> akan
                                otomatis ditambahkan ke stok dan tercatat di
                                Kartu Stok.
                            </p>
                        </div>
                    </div>
                )}

                {goodsReturn.status === 'approved' && (
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-900 dark:text-emerald-200">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                        <div>
                            <p className="font-semibold">
                                Pengembalian Disetujui
                            </p>
                            <p className="mt-0.5 text-xs opacity-90">
                                Disetujui oleh{' '}
                                <strong>
                                    {goodsReturn.approver?.name ?? 'Admin'}
                                </strong>
                                {goodsReturn.approved_at
                                    ? ` pada ${formatDateTime(goodsReturn.approved_at)}`
                                    : ''}
                                . Item berkondisi baik sudah masuk ke stok
                                gudang.
                            </p>
                        </div>
                    </div>
                )}

                {goodsReturn.status === 'rejected' && (
                    <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
                        <XCircle className="mt-0.5 size-4 shrink-0" />
                        <div>
                            <p className="font-semibold">
                                Pengembalian Ditolak
                            </p>
                            <p className="mt-0.5 text-xs">
                                Ditolak oleh{' '}
                                <strong>
                                    {goodsReturn.approver?.name ?? 'Admin'}
                                </strong>
                                {goodsReturn.approved_at
                                    ? ` pada ${formatDateTime(goodsReturn.approved_at)}`
                                    : ''}
                                . Alasan:{' '}
                                <strong>
                                    {goodsReturn.rejection_reason ?? '—'}
                                </strong>
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SectionCard compact title="Informasi Dokumen">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    No. Dokumen
                                </dt>
                                <dd className="font-mono font-semibold text-foreground">
                                    {goodsReturn.number}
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
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Tanggal Kembali
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {formatDate(goodsReturn.return_date)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Dokumen Barang Keluar
                                </dt>
                                <dd>
                                    {goodsReturn.goods_issue ? (
                                        <Link
                                            href={showIssue(
                                                goodsReturn.goods_issue.id,
                                            )}
                                            className="font-mono font-semibold text-brand underline-offset-4 hover:underline"
                                        >
                                            {goodsReturn.goods_issue.number}
                                        </Link>
                                    ) : (
                                        '—'
                                    )}
                                </dd>
                            </div>
                            {goodsReturn.goods_issue?.job_reference && (
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-foreground">
                                        Referensi Proyek / SPK
                                    </dt>
                                    <dd className="font-medium text-foreground">
                                        {goodsReturn.goods_issue.job_reference}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </SectionCard>

                    <SectionCard compact title="Ringkasan Pengembalian">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Dikembalikan Oleh
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {goodsReturn.returned_by}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Dicatat Oleh
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {goodsReturn.user?.name ?? '—'}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Kondisi Baik (Masuk Stok)
                                </dt>
                                <dd className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                    {summary.goodLines} baris (
                                    {formatQty(summary.goodQty)})
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Kondisi Rusak (Tidak Masuk Stok)
                                </dt>
                                <dd className="font-semibold text-destructive tabular-nums">
                                    {summary.damagedLines} baris (
                                    {formatQty(summary.damagedQty)})
                                </dd>
                            </div>
                            {goodsReturn.notes && (
                                <div className="border-t border-border pt-2">
                                    <dt className="text-xs text-muted-foreground">
                                        Catatan
                                    </dt>
                                    <dd className="mt-0.5 text-xs text-foreground">
                                        {goodsReturn.notes}
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </SectionCard>
                </div>

                <SectionCard
                    compact
                    title="Rincian Barang Dikembalikan"
                    description="Barang berkondisi baik akan menambah saldo stok saat disetujui; barang rusak hanya tercatat sebagai riwayat."
                    contentClassName="p-0"
                >
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-12">#</TableHead>
                                <TableHead>SKU</TableHead>
                                <TableHead>Nama Barang</TableHead>
                                <TableHead>Kondisi</TableHead>
                                <TableHead className="text-right">
                                    Jumlah
                                </TableHead>
                                <TableHead>Dampak Stok</TableHead>
                                <TableHead>Catatan</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {lines.map((line, lineIndex) => {
                                const isGood = line.condition === 'good';
                                const unitCode = line.item?.unit?.code ?? '';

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
                                        <TableCell>
                                            <StatusBadge
                                                variant={
                                                    isGood
                                                        ? 'success'
                                                        : 'danger'
                                                }
                                                dot={false}
                                            >
                                                {isGood
                                                    ? 'Baik / Layak Pakai'
                                                    : 'Rusak / Tidak Layak'}
                                            </StatusBadge>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            <span className="font-semibold">
                                                {formatQty(line.qty)}
                                            </span>{' '}
                                            <span className="text-xs text-muted-foreground">
                                                {unitCode}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            {isGood ? (
                                                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                                    {goodsReturn.status ===
                                                    'approved'
                                                        ? `+${formatQty(line.qty)} ${unitCode} masuk stok`
                                                        : goodsReturn.status ===
                                                            'pending'
                                                          ? `Akan +${formatQty(line.qty)} ${unitCode} saat disetujui`
                                                          : 'Tidak diproses (ditolak)'}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground">
                                                    Tidak menambah stok
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {line.notes ?? '—'}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </SectionCard>
            </PageContainer>

            {/* Dialog Konfirmasi Setujui */}
            <ConfirmDialog
                open={approveOpen}
                onOpenChange={setApproveOpen}
                title="Setujui Pengembalian Barang"
                description={
                    summary.goodLines > 0
                        ? `Setujui ${goodsReturn.number}? Sebanyak ${summary.goodLines} baris kondisi baik (total ${formatQty(summary.goodQty)} satuan dasar) akan ditambahkan ke stok gudang dan dicatat di Kartu Stok${summary.damagedLines > 0 ? `, sedangkan ${summary.damagedLines} baris kondisi rusak hanya dicatat tanpa menambah stok` : ''}.`
                        : `Setujui ${goodsReturn.number}? Seluruh ${summary.damagedLines} baris berstatus rusak sehingga hanya dicatat tanpa menambah stok gudang.`
                }
                confirmLabel="Ya, Setujui"
                variant="default"
                processing={approving}
                onConfirm={handleApprove}
            />

            {/* Dialog Tolak Pengembalian */}
            <Dialog
                open={rejectOpen}
                onOpenChange={(open) => {
                    setRejectOpen(open);
                    if (!open) {
                        rejectForm.clearErrors();
                    }
                }}
            >
                <DialogContent
                    className="sm:max-w-md"
                    onInteractOutside={(event) => event.preventDefault()}
                >
                    <DialogHeader>
                        <DialogTitle>
                            Tolak Pengajuan Barang Kembali
                        </DialogTitle>
                        <DialogDescription>
                            Masukkan alasan penolakan untuk {goodsReturn.number}
                            . Stok tidak akan berubah dan pengaju dapat
                            mengajukan ulang bila diperlukan.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleReject} className="space-y-4">
                        <FormField
                            label="Alasan Penolakan"
                            htmlFor="reject-reason"
                            required
                            error={rejectForm.errors.rejection_reason}
                        >
                            <textarea
                                id="reject-reason"
                                rows={3}
                                value={rejectForm.data.rejection_reason}
                                onChange={(e) =>
                                    rejectForm.setData(
                                        'rejection_reason',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Jumlah fisik barang yang diserahkan tidak sesuai dengan pengajuan..."
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            />
                        </FormField>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRejectOpen(false)}
                                disabled={rejectForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={rejectForm.processing}
                                className="cursor-pointer"
                            >
                                {rejectForm.processing && (
                                    <Spinner className="mr-1.5" />
                                )}
                                Tolak Pengajuan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Konfirmasi Hapus */}
            <ConfirmDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title="Hapus Pengajuan Barang Kembali"
                description={`Hapus pengajuan ${goodsReturn.number}? Tindakan ini tidak dapat dibatalkan.`}
                confirmLabel="Hapus Pengajuan"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

GoodsReturnShow.layout = {
    breadcrumbs: [
        { title: 'Barang Kembali', href: index() },
        { title: 'Detail Pengembalian', href: '#' },
    ],
};
