<?php

namespace App\Models;

use App\Enums\GoodsReturnStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $number
 * @property int $goods_issue_id
 * @property CarbonInterface $return_date
 * @property string $returned_by
 * @property GoodsReturnStatus $status
 * @property string|null $notes
 * @property int $created_by
 * @property int|null $approved_by
 * @property CarbonInterface|null $approved_at
 * @property string|null $rejection_reason
 */
class GoodsReturn extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'number',
        'goods_issue_id',
        'return_date',
        'returned_by',
        'status',
        'notes',
        'created_by',
        'approved_by',
        'approved_at',
        'rejection_reason',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'return_date' => 'date',
            'approved_at' => 'datetime',
            'status' => GoodsReturnStatus::class,
        ];
    }

    /**
     * @return BelongsTo<GoodsIssue, $this>
     */
    public function goodsIssue(): BelongsTo
    {
        return $this->belongsTo(GoodsIssue::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    /**
     * @return HasMany<GoodsReturnItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(GoodsReturnItem::class);
    }

    /**
     * @param  Builder<GoodsReturn>  $query
     * @return Builder<GoodsReturn>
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
                ->orWhere('returned_by', 'like', "%{$keyword}%")
                ->orWhereHas('goodsIssue', function (Builder $issueQuery) use ($keyword): void {
                    $issueQuery
                        ->where('number', 'like', "%{$keyword}%")
                        ->orWhere('job_reference', 'like', "%{$keyword}%");
                });
        });
    }
}
