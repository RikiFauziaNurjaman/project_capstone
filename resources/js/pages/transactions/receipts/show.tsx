import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import { PageContainer, PageHeader, SectionCard } from '@/components/common';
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
import {
    formatCurrency,
    formatDate,
    formatDateTime,
    formatQty,
} from '@/lib/format';
import { index } from '@/routes/transactions/receipts';
import type { GoodsReceiptRecord } from '@/types';

type Props = {
    receipt: GoodsReceiptRecord;
    totalValue: number;
};

export default function GoodsReceiptShow({ receipt, totalValue }: Props) {
    const lines = receipt.items ?? [];

    return (
        <>
            <Head title={`Penerimaan ${receipt.number}`} />

            <PageContainer>
                <TransactionTabs active="receipts" />

                <PageHeader
                    title={`Penerimaan ${receipt.number}`}
                    description={`Dicatat pada ${formatDateTime(receipt.created_at)} oleh ${receipt.user?.name ?? 'Sistem'}.`}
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

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <SectionCard title="Informasi Dokumen">
                        <dl className="space-y-2 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    No. Dokumen
                                </dt>
                                <dd className="font-mono font-semibold text-foreground">
                                    {receipt.number}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    Tanggal Terima
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {formatDate(receipt.received_date)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">
                                    No. Surat Jalan
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {receipt.supplier_doc_no ?? '—'}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>

                    <SectionCard title="Informasi Supplier">
                        <dl className="space-y-2 text-sm">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Nama Supplier
                                </dt>
                                <dd className="font-semibold text-foreground">
                                    {receipt.supplier?.name ?? '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Telepon
                                </dt>
                                <dd className="text-foreground">
                                    {receipt.supplier?.phone ?? '—'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Alamat
                                </dt>
                                <dd className="text-xs text-muted-foreground">
                                    {receipt.supplier?.address ?? '—'}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>

                    <SectionCard title="Ringkasan Nilai">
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
                                    {receipt.user?.name ?? '—'}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-2 border-t border-border pt-2">
                                <dt className="font-medium text-foreground">
                                    Total Nilai
                                </dt>
                                <dd className="text-base font-bold text-foreground tabular-nums">
                                    {formatCurrency(totalValue)}
                                </dd>
                            </div>
                        </dl>
                    </SectionCard>
                </div>

                <SectionCard
                    title="Rincian Barang Diterima"
                    description="Seluruh kuantitas dan harga satuan tersimpan dalam satuan dasar barang."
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
                                    Harga Satuan
                                </TableHead>
                                <TableHead className="text-right">
                                    Subtotal
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {lines.map((line, lineIndex) => {
                                const subtotal =
                                    Number(line.qty) * Number(line.unit_cost);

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
                                            {formatCurrency(line.unit_cost)}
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
            </PageContainer>
        </>
    );
}

GoodsReceiptShow.layout = {
    breadcrumbs: [
        { title: 'Barang Masuk', href: index() },
        { title: 'Detail Penerimaan', href: '#' },
    ],
};
