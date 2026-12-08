import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common';
import { ItemForm } from '@/components/master/item-form';
import { Button } from '@/components/ui/button';
import { index } from '@/routes/master/items';
import type { CategoryOption, ItemRecord, UnitOption } from '@/types';

type Props = {
    item: ItemRecord;
    hasTransactions: boolean;
    categories: CategoryOption[];
    units: UnitOption[];
};

export default function ItemsEdit({
    item,
    hasTransactions,
    categories,
    units,
}: Props) {
    return (
        <>
            <Head title={`Ubah Barang — ${item.sku}`} />

            <PageContainer>
                <PageHeader
                    title={`Ubah Barang (${item.sku})`}
                    description={`Perbarui informasi utama, HPP, dan spesifikasi teknis untuk ${item.name}.`}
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

                <ItemForm
                    item={item}
                    hasTransactions={hasTransactions}
                    categories={categories}
                    units={units}
                />
            </PageContainer>
        </>
    );
}

ItemsEdit.layout = {
    breadcrumbs: [
        { title: 'Barang', href: index() },
        { title: 'Ubah Barang', href: '#' },
    ],
};
