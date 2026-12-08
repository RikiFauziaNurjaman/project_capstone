<?php

namespace App\Http\Requests\Transactions;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStockOpnameRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'opname_date' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('items', 'id'),
            ],
            'items.*.counted_qty' => ['required', 'numeric', 'min:0', 'max:999999999999.999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'opname_date.required' => 'Tanggal stock opname wajib diisi.',
            'opname_date.date' => 'Format tanggal opname tidak valid.',
            'items.required' => 'Minimal satu barang harus dipilih untuk opname.',
            'items.min' => 'Minimal satu barang harus dipilih untuk opname.',
            'items.*.item_id.required' => 'Barang wajib dipilih.',
            'items.*.item_id.distinct' => 'Barang yang sama tidak boleh dimasukkan lebih dari satu baris.',
            'items.*.item_id.exists' => 'Barang tidak ditemukan.',
            'items.*.counted_qty.required' => 'Stok hasil hitung fisik wajib diisi.',
            'items.*.counted_qty.min' => 'Stok fisik tidak boleh negatif.',
        ];
    }
}
