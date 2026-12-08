import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeftRight,
    Box,
    History,
    MoreHorizontal,
    PackageCheck,
    PackageX,
    Pencil,
    Plus,
    Trash2,
    X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
    ConfirmDialog,
    DataTable,
    FilterBar,
    FilterSelect,
    PageContainer,
    PageHeader,
    Pagination,
    SearchableSelect,
    SearchInput,
    StatCard,
    StatCardGrid,
    StatusBadge,
} from '@/components/common';
import type {
    ActiveFilterChip,
    DataTableColumn,
    LaravelPaginator,
    SortDirection,
} from '@/components/common';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { usePermission } from '@/hooks/use-permission';
import { formatCurrency, formatQty } from '@/lib/format';
import { index as categoriesIndex } from '@/routes/master/categories';
import { create, destroy, edit, index } from '@/routes/master/items';
import { update as updateConversions } from '@/routes/master/items/conversions';
import { index as unitsIndex } from '@/routes/master/units';
import { index as movementsIndex } from '@/routes/transactions/movements';
import type {
    CategoryOption,
    ItemRecord,
    ItemStats,
    UnitOption,
} from '@/types';

type ConversionEntry = {
    unit_id: string;
    factor: string;
};

type Props = {
    items: LaravelPaginator<ItemRecord>;
    stats: ItemStats;
    categories: CategoryOption[];
    units: UnitOption[];
    filters: {
        search: string;
        category_id: string;
        status: string;
        stock_status: string;
        sort_by: string;
        sort_direction: SortDirection;
        per_page: number;
    };
};

const ACTIVE_STATUS_OPTIONS = [
    { value: 'active', label: 'Aktif' },
    { value: 'inactive', label: 'Nonaktif' },
];

export default function ItemsIndex({
    items,
    stats,
    categories,
    units,
    filters,
}: Props) {
    const { can, canAny } = usePermission();
    const canManage = can('master.items.manage');
    const canViewTransactions = canAny([
        'transactions.view',
        'transactions.manage',
    ]);

    const [itemToDelete, setItemToDelete] = useState<ItemRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const [conversionItem, setConversionItem] = useState<ItemRecord | null>(
        null,
    );
    const conversionForm = useForm<{ conversions: ConversionEntry[] }>({
        conversions: [],
    });
    const conversionErrors = conversionForm.errors as Record<
        string,
        string | undefined
    >;

    const unitsById = useMemo(
        () => new Map(units.map((unit) => [String(unit.id), unit])),
        [units],
    );

    const conversionUnitOptions = useMemo(() => {
        if (!conversionItem) {
            return [];
        }

        return units
            .filter((unit) => unit.id !== conversionItem.unit_id)
            .map((unit) => ({
                value: String(unit.id),
                label: `${unit.code} — ${unit.name}`,
                keywords: `${unit.code} ${unit.name}`,
            }));
    }, [units, conversionItem]);

    const openConversionDialog = (item: ItemRecord) => {
        setConversionItem(item);
        conversionForm.clearErrors();
        conversionForm.setData({
            conversions: (item.conversions ?? []).map((conversion) => ({
                unit_id: String(conversion.unit_id),
                factor: String(Number(conversion.factor)),
            })),
        });
    };

    const addConversionRow = () => {
        conversionForm.setData('conversions', [
            ...conversionForm.data.conversions,
            { unit_id: '', factor: '' },
        ]);
    };

    const updateConversionRow = (
        rowIndex: number,
        field: 'unit_id' | 'factor',
        value: string,
    ) => {
        conversionForm.setData(
            'conversions',
            conversionForm.data.conversions.map((entry, idx) =>
                idx === rowIndex ? { ...entry, [field]: value } : entry,
            ),
        );
    };

    const removeConversionRow = (rowIndex: number) => {
        conversionForm.setData(
            'conversions',
            conversionForm.data.conversions.filter(
                (_, idx) => idx !== rowIndex,
            ),
        );
    };

    const handleConversionSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!conversionItem) {
            return;
        }

        conversionForm.put(updateConversions.url(conversionItem.id), {
            preserveScroll: true,
            onSuccess: () => {
                setConversionItem(null);
            },
        });
    };

    const applyQuery = useCallback(
        (overrides: Record<string, string | number | undefined>) => {
            const params: Record<string, string | number> = {
                search: filters.search,
                category_id: filters.category_id,
                status: filters.status,
                stock_status: filters.stock_status,
                sort_by: filters.sort_by,
                sort_direction: filters.sort_direction,
                per_page: filters.per_page,
                ...overrides,
            };

            const cleaned = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) =>
                        value !== '' && value !== undefined && value !== null,
                ),
            );

            router.get(index.url(), cleaned, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        },
        [filters],
    );

    const categoryOptions = useMemo(
        () =>
            categories.map((category) => ({
                value: String(category.id),
                label: category.name,
            })),
        [categories],
    );

    const activeFilterChips: ActiveFilterChip[] = [];
    if (filters.category_id) {
        const matched = categories.find(
            (category) => String(category.id) === filters.category_id,
        );
        activeFilterChips.push({
            key: 'category_id',
            label: 'Kategori',
            valueLabel: matched?.name ?? filters.category_id,
            onRemove: () => applyQuery({ category_id: '', page: 1 }),
        });
    }
    if (filters.status) {
        const matched = ACTIVE_STATUS_OPTIONS.find(
            (option) => option.value === filters.status,
        );
        activeFilterChips.push({
            key: 'status',
            label: 'Status',
            valueLabel: matched?.label ?? filters.status,
            onRemove: () => applyQuery({ status: '', page: 1 }),
        });
    }

    const handleDeleteConfirm = () => {
        if (!itemToDelete) {
            return;
        }

        setDeleting(true);
        router.delete(destroy.url(itemToDelete.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setItemToDelete(null);
            },
        });
    };

    const columns: DataTableColumn<ItemRecord>[] = [
        {
            key: 'sku',
            header: 'Kode SKU',
            sortable: true,
            cell: (row) => (
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {row.sku}
                </span>
            ),
        },
        {
            key: 'name',
            header: 'Nama Barang',
            sortable: true,
            cell: (row) => {
                const specEntries = row.specs ? Object.entries(row.specs) : [];

                return (
                    <div className="min-w-[220px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                            {row.name}
                        </p>
                        {specEntries.length > 0 && (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {specEntries
                                    .slice(0, 3)
                                    .map(([key, value]) => `${key}: ${value}`)
                                    .join(' · ')}
                            </p>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'category',
            header: 'Kategori',
            cell: (row) => (
                <span className="text-slate-600 dark:text-slate-300">
                    {row.category?.name ?? '—'}
                </span>
            ),
        },
        {
            key: 'unit',
            header: 'Satuan & Konversi',
            cell: (row) => {
                const unitCode = row.unit?.code ?? '—';
                const conversions = row.conversions ?? [];

                return (
                    <div className="space-y-0.5">
                        <span className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                            {unitCode}
                        </span>
                        {conversions.length > 0 && (
                            <p className="text-[11px] text-muted-foreground">
                                {conversions
                                    .map(
                                        (conversion) =>
                                            `1 ${conversion.unit?.code ?? '?'} = ${formatQty(conversion.factor)} ${unitCode}`,
                                    )
                                    .join(' · ')}
                            </p>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'avg_cost',
            header: 'HPP Rata-rata',
            align: 'right',
            sortable: true,
            cell: (row) => (
                <span className="font-medium text-slate-800 tabular-nums dark:text-slate-200">
                    {formatCurrency(row.avg_cost)}
                </span>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            cell: (row) =>
                row.is_active ? (
                    <StatusBadge variant="success">Aktif</StatusBadge>
                ) : (
                    <StatusBadge variant="neutral" dot={false}>
                        Nonaktif
                    </StatusBadge>
                ),
        },
        ...(canManage || canViewTransactions
            ? [
                  {
                      key: 'actions',
                      header: 'Aksi',
                      align: 'right' as const,
                      headerClassName: 'w-20',
                      cell: (row: ItemRecord) => (
                          <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                  <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      aria-label={`Aksi untuk ${row.name}`}
                                      className="size-8 cursor-pointer text-slate-500 hover:text-slate-900"
                                  >
                                      <MoreHorizontal className="size-4" />
                                  </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                  {canManage && (
                                      <DropdownMenuItem
                                          onClick={() =>
                                              openConversionDialog(row)
                                          }
                                          className="cursor-pointer"
                                      >
                                          <ArrowLeftRight className="size-4" />
                                          Konversi unit
                                      </DropdownMenuItem>
                                  )}
                                  {canViewTransactions && (
                                      <DropdownMenuItem
                                          asChild
                                          className="cursor-pointer"
                                      >
                                          <Link
                                              href={movementsIndex.url({
                                                  query: { item_id: row.id },
                                              })}
                                          >
                                              <History className="size-4" />
                                              Riwayat mutasi stok
                                          </Link>
                                      </DropdownMenuItem>
                                  )}
                                  {canManage && (
                                      <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                              asChild
                                              className="cursor-pointer"
                                          >
                                              <Link href={edit(row.id)}>
                                                  <Pencil className="size-4" />
                                                  Ubah barang
                                              </Link>
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                              variant="destructive"
                                              onClick={() =>
                                                  setItemToDelete(row)
                                              }
                                              className="cursor-pointer"
                                          >
                                              <Trash2 className="size-4" />
                                              Hapus
                                          </DropdownMenuItem>
                                      </>
                                  )}
                              </DropdownMenuContent>
                          </DropdownMenu>
                      ),
                  },
              ]
            : []),
    ];

    const hasFilters = Boolean(
        filters.search || filters.category_id || filters.status,
    );

    const missingMasterPrerequisites =
        categories.length === 0 || units.length === 0;

    return (
        <>
            <Head title="Master Barang" />

            <PageContainer>
                <PageHeader
                    title="Master Barang"
                    description="Kelola katalog SKU, satuan dasar, konversi unit, spesifikasi teknis, dan HPP rata-rata."
                    badge={stats.total}
                    actions={
                        canManage ? (
                            <Button
                                asChild
                                size="sm"
                                className="h-9 bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Tambah Barang
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                {canManage && missingMasterPrerequisites && (
                    <div className="flex flex-col justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                        <p>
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
                        </p>
                    </div>
                )}

                <StatCardGrid columns={4}>
                    <StatCard
                        label="Total SKU Terdaftar"
                        value={stats.total}
                        icon={Box}
                        tone="brand"
                        helper="seluruh item master"
                    />
                    <StatCard
                        label="Barang Aktif"
                        value={stats.active}
                        icon={PackageCheck}
                        tone="success"
                        helper="siap digunakan transaksi"
                    />
                    <StatCard
                        label="Stok Menipis"
                        value={stats.low_stock}
                        icon={AlertTriangle}
                        tone="warning"
                        helper="stok ≤ batas minimum"
                    />
                    <StatCard
                        label="Stok Habis"
                        value={stats.out_of_stock}
                        icon={PackageX}
                        tone="danger"
                        helper="perlu pengadaan ulang"
                    />
                </StatCardGrid>

                <DataTable
                    columns={columns}
                    data={items.data}
                    rowKey={(row) => row.id}
                    sortBy={filters.sort_by}
                    sortDirection={filters.sort_direction}
                    onSort={(columnKey, direction) =>
                        applyQuery({
                            sort_by: columnKey,
                            sort_direction: direction,
                            page: 1,
                        })
                    }
                    toolbar={
                        <FilterBar
                            activeFilters={activeFilterChips}
                            hasActiveFilters={hasFilters}
                            onResetFilters={() =>
                                applyQuery({
                                    search: '',
                                    category_id: '',
                                    stock_status: '',
                                    status: '',
                                    page: 1,
                                })
                            }
                        >
                            <SearchInput
                                value={filters.search}
                                onChange={(value) =>
                                    applyQuery({ search: value, page: 1 })
                                }
                                debounceMs={300}
                                placeholder="Cari SKU, nama barang, atau kategori..."
                            />
                            <FilterSelect
                                value={filters.category_id}
                                onValueChange={(value) =>
                                    applyQuery({ category_id: value, page: 1 })
                                }
                                options={categoryOptions}
                                placeholder="Semua kategori"
                                allLabel="Semua kategori"
                            />
                            <FilterSelect
                                value={filters.status}
                                onValueChange={(value) =>
                                    applyQuery({ status: value, page: 1 })
                                }
                                options={ACTIVE_STATUS_OPTIONS}
                                placeholder="Semua status"
                                allLabel="Semua status"
                            />
                        </FilterBar>
                    }
                    footer={
                        <Pagination
                            paginator={items}
                            onPerPageChange={(perPage) =>
                                applyQuery({ per_page: perPage, page: 1 })
                            }
                            itemLabel="barang"
                        />
                    }
                    emptyState={{
                        icon: Box,
                        title: hasFilters
                            ? 'Barang tidak ditemukan'
                            : 'Belum ada data barang',
                        description: hasFilters
                            ? 'Coba ubah kata kunci pencarian atau reset filter yang aktif.'
                            : 'Tambahkan barang pertama beserta satuan dasar dan batas minimumnya.',
                        action: hasFilters ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    applyQuery({
                                        search: '',
                                        category_id: '',
                                        stock_status: '',
                                        status: '',
                                        page: 1,
                                    })
                                }
                                className="cursor-pointer"
                            >
                                Reset Filter
                            </Button>
                        ) : canManage ? (
                            <Button
                                asChild
                                size="sm"
                                className="bg-brand text-white hover:bg-[#e0651f]"
                            >
                                <Link href={create()}>
                                    <Plus className="size-4" />
                                    Tambah Barang Pertama
                                </Link>
                            </Button>
                        ) : undefined,
                    }}
                />
            </PageContainer>

            {/* Unit Conversion Modal */}
            <Dialog
                open={Boolean(conversionItem)}
                onOpenChange={(open) => {
                    if (!open) {
                        setConversionItem(null);
                    }
                }}
            >
                <DialogContent
                    onInteractOutside={(event) => event.preventDefault()}
                    className="sm:max-w-xl"
                >
                    <DialogHeader>
                        <DialogTitle>
                            Konversi Unit — {conversionItem?.sku}
                        </DialogTitle>
                        <DialogDescription>
                            Atur rasio satuan alternatif ke satuan dasar{' '}
                            <strong className="font-semibold text-foreground">
                                {conversionItem?.unit?.code} (
                                {conversionItem?.unit?.name})
                            </strong>{' '}
                            untuk {conversionItem?.name}.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleConversionSubmit}
                        className="space-y-4"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-muted-foreground">
                                Contoh: 1 BOX = 100{' '}
                                {conversionItem?.unit?.code ?? 'PCS'}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addConversionRow}
                                disabled={conversionUnitOptions.length === 0}
                                className="h-8 cursor-pointer text-xs"
                            >
                                <Plus className="size-3.5" />
                                Tambah Konversi
                            </Button>
                        </div>

                        <InputError message={conversionErrors.conversions} />

                        {conversionForm.data.conversions.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
                                Belum ada konversi unit untuk barang ini. Klik{' '}
                                <strong className="font-medium text-foreground">
                                    Tambah Konversi
                                </strong>{' '}
                                untuk menambahkan.
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {conversionForm.data.conversions.map(
                                    (conversion, rowIndex) => {
                                        const chosenUnit = unitsById.get(
                                            conversion.unit_id,
                                        );
                                        const baseCode =
                                            conversionItem?.unit?.code ?? '';

                                        return (
                                            <div
                                                key={rowIndex}
                                                className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-2.5"
                                            >
                                                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[1fr_140px_auto]">
                                                    <div>
                                                        <SearchableSelect
                                                            value={
                                                                conversion.unit_id
                                                            }
                                                            onValueChange={(
                                                                value,
                                                            ) =>
                                                                updateConversionRow(
                                                                    rowIndex,
                                                                    'unit_id',
                                                                    value,
                                                                )
                                                            }
                                                            options={
                                                                conversionUnitOptions
                                                            }
                                                            minQueryLength={0}
                                                            placeholder="Pilih satuan konversi..."
                                                            emptyText="Satuan tidak ditemukan."
                                                            inputClassName="h-9 bg-background text-xs"
                                                        />
                                                        <InputError
                                                            message={
                                                                conversionErrors[
                                                                    `conversions.${rowIndex}.unit_id`
                                                                ]
                                                            }
                                                            className="mt-1 text-xs"
                                                        />
                                                    </div>

                                                    <div>
                                                        <div className="relative">
                                                            <Input
                                                                type="number"
                                                                step="any"
                                                                min="0.0001"
                                                                value={
                                                                    conversion.factor
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) =>
                                                                    updateConversionRow(
                                                                        rowIndex,
                                                                        'factor',
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    )
                                                                }
                                                                placeholder="Faktor"
                                                                className="h-9 bg-background pr-12 text-xs tabular-nums"
                                                            />
                                                            {baseCode && (
                                                                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-[10px] font-medium text-muted-foreground">
                                                                    {baseCode}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <InputError
                                                            message={
                                                                conversionErrors[
                                                                    `conversions.${rowIndex}.factor`
                                                                ]
                                                            }
                                                            className="mt-1 text-xs"
                                                        />
                                                    </div>

                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() =>
                                                            removeConversionRow(
                                                                rowIndex,
                                                            )
                                                        }
                                                        aria-label="Hapus konversi unit"
                                                        className="size-9 cursor-pointer text-muted-foreground hover:text-destructive"
                                                    >
                                                        <X className="size-4" />
                                                    </Button>
                                                </div>

                                                {chosenUnit &&
                                                    Number(conversion.factor) >
                                                        0 && (
                                                        <p className="text-[11px] text-muted-foreground tabular-nums">
                                                            1 {chosenUnit.code}{' '}
                                                            ={' '}
                                                            {formatQty(
                                                                conversion.factor,
                                                            )}{' '}
                                                            {baseCode}
                                                        </p>
                                                    )}
                                            </div>
                                        );
                                    },
                                )}
                            </div>
                        )}

                        <DialogFooter className="gap-2 border-t border-border pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConversionItem(null)}
                                disabled={conversionForm.processing}
                                className="cursor-pointer"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={conversionForm.processing}
                                className="cursor-pointer bg-brand text-white hover:bg-[#e0651f]"
                            >
                                {conversionForm.processing && <Spinner />}
                                Simpan Konversi
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={Boolean(itemToDelete)}
                onOpenChange={(open) => {
                    if (!open) {
                        setItemToDelete(null);
                    }
                }}
                title="Hapus data barang?"
                description={
                    itemToDelete
                        ? `Barang "${itemToDelete.name}" (${itemToDelete.sku}) akan dihapus permanen. Barang yang sudah memiliki riwayat mutasi stok tidak dapat dihapus.`
                        : undefined
                }
                confirmLabel="Ya, Hapus"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDeleteConfirm}
            />
        </>
    );
}

ItemsIndex.layout = {
    breadcrumbs: [{ title: 'Barang', href: index() }],
};
