<?php

namespace App\Models;

use App\Enums\StockMovementType;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * @property int $id
 * @property int $item_id
 * @property StockMovementType $type
 * @property string $qty
 * @property string $qty_after
 * @property string $unit_cost
 * @property string|null $reference_type
 * @property int|null $reference_id
 * @property CarbonInterface $moved_at
 */
class StockMovement extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'item_id',
        'type',
        'qty',
        'qty_after',
        'unit_cost',
        'reference_type',
        'reference_id',
        'moved_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => StockMovementType::class,
            'qty' => 'decimal:3',
            'qty_after' => 'decimal:3',
            'unit_cost' => 'decimal:2',
            'moved_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Item, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function reference(): MorphTo
    {
        return $this->morphTo();
    }
}
