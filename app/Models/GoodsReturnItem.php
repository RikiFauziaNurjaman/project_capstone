<?php

namespace App\Models;

use App\Enums\GoodsReturnCondition;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $goods_return_id
 * @property int $item_id
 * @property string $qty
 * @property GoodsReturnCondition $condition
 * @property string|null $notes
 */
class GoodsReturnItem extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'goods_return_id',
        'item_id',
        'qty',
        'condition',
        'notes',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'qty' => 'decimal:3',
            'condition' => GoodsReturnCondition::class,
        ];
    }

    /**
     * @return BelongsTo<GoodsReturn, $this>
     */
    public function goodsReturn(): BelongsTo
    {
        return $this->belongsTo(GoodsReturn::class);
    }

    /**
     * @return BelongsTo<Item, $this>
     */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }
}
