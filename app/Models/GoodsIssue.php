<?php

namespace App\Models;

use App\Enums\GoodsIssuePurpose;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $number
 * @property CarbonInterface $issued_date
 * @property GoodsIssuePurpose $purpose
 * @property string|null $job_reference
 * @property int $created_by
 */
class GoodsIssue extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'number',
        'issued_date',
        'purpose',
        'job_reference',
        'created_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'issued_date' => 'date',
            'purpose' => GoodsIssuePurpose::class,
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<GoodsIssueItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(GoodsIssueItem::class);
    }

    /**
     * @return HasMany<GoodsReturn, $this>
     */
    public function returns(): HasMany
    {
        return $this->hasMany(GoodsReturn::class);
    }

    /**
     * @param  Builder<GoodsIssue>  $query
     * @return Builder<GoodsIssue>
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
                ->orWhere('job_reference', 'like', "%{$keyword}%");
        });
    }
}
