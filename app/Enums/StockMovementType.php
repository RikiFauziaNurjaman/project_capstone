<?php

namespace App\Enums;

enum StockMovementType: string
{
    case Initial = 'initial';
    case In = 'in';
    case Out = 'out';
    case Return = 'return';
    case Adjustment = 'adjustment';

    public function label(): string
    {
        return match ($this) {
            self::Initial => 'Stok Awal',
            self::In => 'Barang Masuk',
            self::Out => 'Barang Keluar',
            self::Return => 'Barang Kembali',
            self::Adjustment => 'Penyesuaian / Opname',
        };
    }
}
