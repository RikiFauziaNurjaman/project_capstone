import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/common';
import { ItemForm } from '@/components/master/item-form';
import { Button } from '@/components/ui/button';
import { index as categoriesIndex } from '@/routes/master/categories';
import { index } from '@/routes/master/items';
import { index as unitsIndex } from '@/routes/master/units';
import type { CategoryOption, UnitOption } from '@/types';

type Props = {
    categories: CategoryOption[];
    units: UnitOption[];
};

export default function ItemsCreate({ categories, units }: Props) {
    const missingPrerequisites = categories.length === 0 || units.length === 0;

    return (
        <>
            <Head title="Tambah Barang Baru" />

            <PageContainer>
                <PageHeader
                    title="Tambah Barang Baru"
                    description="Tambahkan katalog barang baru beserta satuan dasar, HPP awal, dan spesifikasi teknis."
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

                {missingPrerequisites && (
                    <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                        Lengkapi{' '}
                        {categories.length === 0 && (
                            <Link
                                href={categoriesIndex()}
                                className="font-semibold underline underline-offset-2"
                            >
                                Master Kategori
                            </Link>
                        )}
                        {categories.length === 0 &&
                            units.length === 0 &&
                            ' dan '}
                        {units.length === 0 && (
                            <Link
                                href={unitsIndex()}
                                className="font-semibold underline underline-offset-2"
                            >
                                Master Satuan
                            </Link>
                        )}{' '}
                        terlebih dahulu sebelum menambahkan barang baru.
                    </div>
                )}

                <ItemForm categories={categories} units={units} />
            </PageContainer>
        </>
    );
}

ItemsCreate.layout = {
    breadcrumbs: [
        { title: 'Barang', href: index() },
        { title: 'Tambah Barang', href: '#' },
    ],
};
