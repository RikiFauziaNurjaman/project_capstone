<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $number
 * @property int $supplier_id
 * @property CarbonInterface $received_date
 * @property string|null $supplier_doc_no
 * @property int $created_by
 */
class GoodsReceipt extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'number',
        'supplier_id',
        'received_date',
        'supplier_doc_no',
        'created_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'received_date' => 'date',
        ];
    }

    /**
     * @return BelongsTo<Supplier, $this>
     */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<GoodsReceiptItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(GoodsReceiptItem::class);
    }

    /**
     * @param  Builder<GoodsReceipt>  $query
     * @return Builder<GoodsReceipt>
     */
    #[Scope]
    protected function search(Builder $query, ?string $term): Builder
    {
        $keyword = trim((string) $term);

        if ($keyword === '') {
            return $query;
        }

        return $query->where(function (Builder $builder) use ($keyword): void {
            $builder
                ->where('number', 'like', "%{$keyword}%")
                ->orWhere('supplier_doc_no', 'like', "%{$keyword}%")
                ->orWhereHas('supplier', function (Builder $supplierQuery) use ($keyword): void {
                    $supplierQuery->where('name', 'like', "%{$keyword}%");
                });
        });
    }
}
