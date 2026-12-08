import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Printer, Undo2 } from 'lucide-react';
import {
    PageContainer,
    PageHeader,
    SectionCard,
    StatusBadge,
} from '@/components/common';
import type { StatusBadgeVariant } from '@/components/common';
import { TransactionTabs } from '@/components/transactions/transaction-tabs';
import { Button } from '@/components/ui/button';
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
import { index } from '@/routes/transactions/issues';
import {
    create as createReturn,
    show as showReturn,
} from '@/routes/transactions/returns';
import type {
    GoodsIssuePurposeValue,
    GoodsIssueRecord,
    GoodsReturnStatusValue,
} from '@/types';

type Props = {
    issue: GoodsIssueRecord;
    movementCosts: Record<string, number>;
    totalValue: number;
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

const RETURN_STATUS_META: Record<
    GoodsReturnStatusValue,
    { label: string; variant: StatusBadgeVariant }
> = {
    pending: { label: 'Menunggu Persetujuan', variant: 'warning' },
    approved: { label: 'Disetujui', variant: 'success' },
    rejected: { label: 'Ditolak', variant: 'danger' },
};

export default function GoodsIssueShow({
    issue,
    movementCosts,
    totalValue,
}: Props) {
    const { can } = usePermission();
    const canManage = can('transactions.manage');
    const lines = issue.items ?? [];
    const linkedReturns = issue.returns ?? [];
    const purposeMeta = PURPOSE_META[issue.purpose] ?? {
        label: issue.purpose,
        variant: 'neutral' as const,
    };

    return (
        <>
            <Head title={`Pengeluaran ${issue.number}`} />

            <PageContainer>
                <TransactionTabs active="issues" />

                <PageHeader
                    title={`Pengeluaran ${issue.number}`}
                    description={`Dicatat pada ${formatDateTime(issue.created_at)} oleh ${issue.user?.name ?? 'Sistem'}.`}
                    actions={
                        <div className="flex items-center gap-2 print:hidden">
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
                            {canManage && (
                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="h-9"
                                >
                                    <Link
                                        href={createReturn({
                                            query: { issue_id: issue.id },
                                        })}
                                    >
                                        <Undo2 className="size-4" />
                                        Ajukan Barang Kembali
                                    </Link>
                                </Button>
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

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <SectionCard title="Informasi Dokumen">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    No. Dokumen
                                </dt>
                                <dd className="font-mono font-semibold text-foreground">
                                    {issue.number}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Tanggal Keluar
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {formatDate(issue.issued_date)}
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Tujuan
                                </dt>
                                <dd>
                                    <StatusBadge
                                        variant={purposeMeta.variant}
                                        dot={false}
                                    >
                                        {purposeMeta.label}
                                    </StatusBadge>
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Referensi Proyek / SPK
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {issue.job_reference ?? '—'}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>

                    <SectionCard title="Ringkasan Nilai HPP">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Jumlah Item
                                </dt>
                                <dd className="font-medium text-foreground tabular-nums">
                                    {lines.length} barang
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Petugas
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {issue.user?.name ?? '—'}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2 border-t border-border pt-2">
                                <dt className="font-medium text-foreground">
                                    Estimasi Nilai HPP Keluar
                                </dt>
                                <dd className="text-base font-bold text-foreground tabular-nums">
                                    {formatCurrency(totalValue)}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>
                </div>

                <SectionCard
                    title="Rincian Barang Dikeluarkan"
                    description="Nilai HPP dihitung berdasarkan harga pokok rata-rata saat transaksi dicatat."
                    contentClassName="p-0"
                >
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-12">#</TableHead>
                                <TableHead>SKU</TableHead>
                                <TableHead>Nama Barang</TableHead>
                                <TableHead className="text-right">
                                    Jumlah
                                </TableHead>
                                <TableHead className="text-right">
                                    HPP Satuan
                                </TableHead>
                                <TableHead className="text-right">
                                    Subtotal HPP
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {lines.map((line, lineIndex) => {
                                const unitCost =
                                    movementCosts[String(line.item_id)] ?? 0;
                                const subtotal = Number(line.qty) * unitCost;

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
                                            <span className="font-semibold">
                                                {formatQty(line.qty)}
                                            </span>{' '}
                                            <span className="text-xs text-muted-foreground">
                                                {line.item?.unit?.code ?? ''}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {formatCurrency(unitCost)}
                                        </TableCell>
                                        <TableCell className="text-right font-semibold tabular-nums">
                                            {formatCurrency(subtotal)}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </SectionCard>

                {linkedReturns.length > 0 && (
                    <SectionCard
                        compact
                        title={`Riwayat Barang Kembali (${linkedReturns.length})`}
                        description="Pengajuan pengembalian sisa material yang terkait dengan dokumen keluar ini."
                        contentClassName="p-0"
                    >
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>No. Retur</TableHead>
                                    <TableHead>Tgl Kembali</TableHead>
                                    <TableHead>Dikembalikan Oleh</TableHead>
                                    <TableHead className="text-right">
                                        Total Qty
                                    </TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {linkedReturns.map((ret) => {
                                    const meta = RETURN_STATUS_META[
                                        ret.status
                                    ] ?? {
                                        label: ret.status,
                                        variant: 'neutral' as const,
                                    };

                                    return (
                                        <TableRow key={ret.id}>
                                            <TableCell>
                                                <Link
                                                    href={showReturn(ret.id)}
                                                    className="font-mono text-xs font-semibold text-brand underline-offset-4 hover:underline"
                                                >
                                                    {ret.number}
                                                </Link>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {formatDate(ret.return_date)}
                                            </TableCell>
                                            <TableCell className="text-sm font-medium text-foreground">
                                                {ret.returned_by}
                                            </TableCell>
                                            <TableCell className="text-right text-sm font-semibold tabular-nums">
                                                {formatQty(ret.total_qty)}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    variant={meta.variant}
                                                >
                                                    {meta.label}
                                                </StatusBadge>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </SectionCard>
                )}
            </PageContainer>
        </>
    );
}

GoodsIssueShow.layout = {
    breadcrumbs: [
        { title: 'Barang Keluar', href: index() },
        { title: 'Detail Pengeluaran', href: '#' },
    ],
};
