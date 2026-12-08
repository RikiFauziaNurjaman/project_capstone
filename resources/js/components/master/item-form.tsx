import { Link, useForm } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo } from 'react';
import {
    CurrencyInput,
    FormField,
    SearchableSelect,
    SectionCard,
} from '@/components/common';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { index, store, update } from '@/routes/master/items';
import type { CategoryOption, ItemRecord, UnitOption } from '@/types';

type SpecEntry = {
    key: string;
    value: string;
};

type ItemFormData = {
    sku: string;
    name: string;
    category_id: string;
    unit_id: string;
    stock_qty: string;
    min_stock: string;
    avg_cost: string;
    is_active: boolean;
    specs: SpecEntry[];
};

type ItemFormProps = {
    item?: ItemRecord | null;
    hasTransactions?: boolean;
    categories: CategoryOption[];
    units: UnitOption[];
};

function buildInitialData(item?: ItemRecord | null): ItemFormData {
    if (!item) {
        return {
            sku: '',
            name: '',
            category_id: '',
            unit_id: '',
            stock_qty: '0',
            min_stock: '0',
            avg_cost: '0',
            is_active: true,
            specs: [],
        };
    }

    const specs: SpecEntry[] = item.specs
        ? Object.entries(item.specs).map(([key, value]) => ({
              key,
              value: String(value),
          }))
        : [];

    return {
        sku: item.sku,
        name: item.name,
        category_id: String(item.category_id),
        unit_id: String(item.unit_id),
        stock_qty: String(Number(item.stock_qty)),
        min_stock: String(Number(item.min_stock)),
        avg_cost: String(Number(item.avg_cost)),
        is_active: item.is_active,
        specs,
    };
}

export function ItemForm({
    item = null,
    hasTransactions = false,
    categories,
    units,
}: ItemFormProps) {
    const isEditing = Boolean(item);
    const form = useForm<ItemFormData>(buildInitialData(item));
    const formErrors = form.errors as Record<string, string | undefined>;

    const categoryOptions = useMemo(
        () =>
            categories.map((category) => ({
                value: String(category.id),
                label: category.name,
            })),
        [categories],
    );

    const unitSearchOptions = useMemo(
        () =>
            units.map((unit) => ({
                value: String(unit.id),
                label: `${unit.code} — ${unit.name}`,
                keywords: `${unit.code} ${unit.name}`,
            })),
        [units],
    );

    const addSpecRow = () => {
        form.setData('specs', [...form.data.specs, { key: '', value: '' }]);
    };

    const updateSpecRow = (
        rowIndex: number,
        field: 'key' | 'value',
        value: string,
    ) => {
        form.setData(
            'specs',
            form.data.specs.map((entry, idx) =>
                idx === rowIndex ? { ...entry, [field]: value } : entry,
            ),
        );
    };

    const removeSpecRow = (rowIndex: number) => {
        form.setData(
            'specs',
            form.data.specs.filter((_, idx) => idx !== rowIndex),
        );
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (item) {
            form.put(update.url(item.id), {
                preserveScroll: true,
            });

            return;
        }

        form.post(store.url(), {
            preserveScroll: true,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-3.5">
            <SectionCard
                compact
                title="Informasi Utama Barang"
                description="Identitas SKU, nama, kategori, dan satuan dasar."
            >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                    <FormField
                        label="Kode SKU"
                        htmlFor="item-sku"
                        required
                        error={formErrors.sku}
                    >
                        <Input
                            id="item-sku"
                            value={form.data.sku}
                            onChange={(event) =>
                                form.setData(
                                    'sku',
                                    event.target.value.toUpperCase(),
                                )
                            }
                            maxLength={50}
                            placeholder="ACR-001"
                            required
                            className="h-9 font-mono uppercase"
                        />
                    </FormField>

                    <FormField
                        label="Nama Barang"
                        htmlFor="item-name"
                        required
                        error={formErrors.name}
                    >
                        <Input
                            id="item-name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            maxLength={150}
                            placeholder="Akrilik Susu 3mm (122x244cm)"
                            required
                            className="h-9"
                        />
                    </FormField>

                    <FormField
                        label="Kategori"
                        htmlFor="item-category"
                        required
                        error={formErrors.category_id}
                    >
                        <SearchableSelect
                            id="item-category"
                            value={form.data.category_id}
                            onValueChange={(value) =>
                                form.setData('category_id', value)
                            }
                            options={categoryOptions}
                            minQueryLength={0}
                            placeholder="Pilih atau cari kategori..."
                            emptyText="Kategori tidak ditemukan."
                            inputClassName="h-9"
                        />
                    </FormField>

                    <FormField
                        label="Satuan Dasar"
                        htmlFor="item-unit"
                        required
                        error={formErrors.unit_id}
                    >
                        <SearchableSelect
                            id="item-unit"
                            value={form.data.unit_id}
                            onValueChange={(value) =>
                                form.setData('unit_id', value)
                            }
                            options={unitSearchOptions}
                            minQueryLength={0}
                            placeholder="Pilih atau cari satuan..."
                            emptyText="Satuan tidak ditemukan."
                            inputClassName="h-9"
                        />
                    </FormField>
                </div>
            </SectionCard>

            <SectionCard
                compact
                title="Stok & Harga Pokok (HPP)"
                description="Stok awal, batas minimum peringatan restok, dan HPP rata-rata dalam satuan dasar."
            >
                <div className="space-y-3">
                    {isEditing && hasTransactions && (
                        <div className="rounded-lg border border-amber-200/90 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                            Stok dan HPP rata-rata dikunci karena barang sudah
                            memiliki riwayat transaksi. Perubahan stok dilakukan
                            melalui Barang Masuk, Barang Keluar, atau Stock
                            Opname.
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <FormField
                            label={isEditing ? 'Stok Saat Ini' : 'Stok Awal'}
                            htmlFor="item-stock-qty"
                            required
                            error={formErrors.stock_qty}
                        >
                            <Input
                                id="item-stock-qty"
                                type="number"
                                step="any"
                                min="0"
                                value={form.data.stock_qty}
                                onChange={(event) =>
                                    form.setData(
                                        'stock_qty',
                                        event.target.value,
                                    )
                                }
                                disabled={isEditing && hasTransactions}
                                required
                                className="h-9 tabular-nums"
                            />
                        </FormField>

                        <FormField
                            label="Stok Minimum"
                            htmlFor="item-min-stock"
                            required
                            error={formErrors.min_stock}
                        >
                            <Input
                                id="item-min-stock"
                                type="number"
                                step="any"
                                min="0"
                                value={form.data.min_stock}
                                onChange={(event) =>
                                    form.setData(
                                        'min_stock',
                                        event.target.value,
                                    )
                                }
                                required
                                className="h-9 tabular-nums"
                            />
                        </FormField>

                        <FormField
                            label="HPP Rata-rata (Rp)"
                            htmlFor="item-avg-cost"
                            required
                            error={formErrors.avg_cost}
                        >
                            <CurrencyInput
                                id="item-avg-cost"
                                value={form.data.avg_cost}
                                onValueChange={(value) =>
                                    form.setData('avg_cost', value)
                                }
                                disabled={isEditing && hasTransactions}
                                required
                                showPreview
                                inputClassName="h-9"
                            />
                        </FormField>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                        <Checkbox
                            id="item-is-active"
                            checked={form.data.is_active}
                            onCheckedChange={(checked) =>
                                form.setData('is_active', Boolean(checked))
                            }
                        />
                        <Label
                            htmlFor="item-is-active"
                            className="cursor-pointer text-xs font-normal"
                        >
                            Barang aktif dan dapat digunakan pada transaksi
                            inventori
                        </Label>
                    </div>
                </div>
            </SectionCard>

            <SectionCard
                compact
                title="Spesifikasi Teknis (Opsional)"
                description="Detail seperti ketebalan, dimensi, tegangan, atau warna. Konversi unit diatur lewat menu Aksi pada tabel Barang."
                actions={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addSpecRow}
                        className="h-7 cursor-pointer px-2.5 text-xs"
                    >
                        <Plus className="size-3.5" />
                        Tambah Spesifikasi
                    </Button>
                }
            >
                {form.data.specs.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                        Belum ada spesifikasi ditambahkan.
                    </p>
                ) : (
                    <div className="space-y-2">
                        {form.data.specs.map((spec, rowIndex) => (
                            <div
                                key={rowIndex}
                                className="grid grid-cols-1 items-start gap-2 rounded-lg border border-border bg-muted/30 p-2 sm:grid-cols-[1fr_1fr_auto]"
                            >
                                <div>
                                    <Input
                                        value={spec.key}
                                        onChange={(event) =>
                                            updateSpecRow(
                                                rowIndex,
                                                'key',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Nama (mis. Ketebalan)"
                                        className="h-8 bg-background text-xs"
                                    />
                                    <InputError
                                        message={
                                            formErrors[`specs.${rowIndex}.key`]
                                        }
                                        className="mt-1 text-xs"
                                    />
                                </div>
                                <div>
                                    <Input
                                        value={spec.value}
                                        onChange={(event) =>
                                            updateSpecRow(
                                                rowIndex,
                                                'value',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Nilai (mis. 3 mm)"
                                        className="h-8 bg-background text-xs"
                                    />
                                    <InputError
                                        message={
                                            formErrors[
                                                `specs.${rowIndex}.value`
                                            ]
                                        }
                                        className="mt-1 text-xs"
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => removeSpecRow(rowIndex)}
                                    aria-label="Hapus spesifikasi"
                                    className="size-8 cursor-pointer text-muted-foreground hover:text-destructive"
                                >
                                    <X className="size-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                )}
            </SectionCard>

            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-3">
                <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-9"
                    disabled={form.processing}
                >
                    <Link href={index()}>Batal</Link>
                </Button>
                <Button
                    type="submit"
                    size="sm"
                    disabled={form.processing}
                    className="h-9 cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                >
                    {form.processing && <Spinner />}
                    {isEditing ? 'Simpan Perubahan' : 'Simpan Barang'}
                </Button>
            </div>
        </form>
    );
}
