<?php

namespace App\Enums;

enum GoodsReturnCondition: string
{
    case Good = 'good';
    case Damaged = 'damaged';

    public function label(): string
    {
        return match ($this) {
            self::Good => 'Baik / Layak Pakai',
            self::Damaged => 'Rusak / Tidak Layak',
        };
    }
}
