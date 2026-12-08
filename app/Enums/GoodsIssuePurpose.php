<?php

namespace App\Enums;

enum GoodsIssuePurpose: string
{
    case Production = 'production';
    case Installation = 'installation';
    case Operational = 'operational';
    case Damaged = 'damaged';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Production => 'Produksi',
            self::Installation => 'Instalasi Lapangan',
            self::Operational => 'Operasional',
            self::Damaged => 'Rusak / Hilang',
            self::Other => 'Lainnya',
        };
    }
}
