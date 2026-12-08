<?php

namespace App\Http\Requests\Transactions;

use App\Enums\GoodsReturnCondition;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGoodsReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if ($user === null) {
            return false;
        }

        return $user->hasAnyRole(['developer', 'admin']) || $user->can('transactions.manage');
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'goods_issue_id' => ['required', 'integer', 'exists:goods_issues,id'],
            'return_date' => ['required', 'date'],
            'returned_by' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_id' => ['required', 'integer', 'exists:items,id'],
            'items.*.unit_id' => ['nullable', 'integer', 'exists:units,id'],
            'items.*.qty' => ['required', 'numeric', 'gt:0'],
            'items.*.condition' => ['required', 'string', Rule::enum(GoodsReturnCondition::class)],
            'items.*.notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'goods_issue_id.required' => 'Dokumen barang keluar wajib dipilih.',
            'goods_issue_id.exists' => 'Dokumen barang keluar tidak ditemukan.',
            'return_date.required' => 'Tanggal pengembalian wajib diisi.',
            'return_date.date' => 'Format tanggal pengembalian tidak valid.',
            'returned_by.required' => 'Nama tukang atau staff yang mengembalikan wajib diisi.',
            'returned_by.max' => 'Nama pengembali maksimal 100 karakter.',
            'notes.max' => 'Catatan pengembalian maksimal 1000 karakter.',
            'items.required' => 'Minimal harus ada satu barang yang dikembalikan.',
            'items.min' => 'Minimal harus ada satu barang yang dikembalikan.',
            'items.*.item_id.required' => 'Barang wajib dipilih.',
            'items.*.item_id.exists' => 'Barang tidak ditemukan.',
            'items.*.unit_id.exists' => 'Satuan tidak ditemukan.',
            'items.*.qty.required' => 'Jumlah barang kembali wajib diisi.',
            'items.*.qty.numeric' => 'Jumlah barang kembali harus berupa angka.',
            'items.*.qty.gt' => 'Jumlah barang kembali harus lebih dari 0.',
            'items.*.condition.required' => 'Kondisi barang wajib dipilih.',
            'items.*.condition.enum' => 'Kondisi barang tidak valid.',
            'items.*.notes.max' => 'Catatan kondisi barang maksimal 255 karakter.',
        ];
    }
}
