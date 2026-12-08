<?php

namespace App\Http\Requests\Transactions;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGoodsReceiptRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $docNo = trim((string) $this->input('supplier_doc_no', ''));

        $this->merge([
            'supplier_doc_no' => $docNo !== '' ? $docNo : null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'supplier_id' => ['required', 'integer', 'exists:suppliers,id'],
            'received_date' => ['required', 'date'],
            'supplier_doc_no' => ['nullable', 'string', 'max:50'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('items', 'id')->where('is_active', true),
            ],
            'items.*.unit_id' => ['nullable', 'integer', 'exists:units,id'],
            'items.*.qty' => ['required', 'numeric', 'gt:0', 'max:999999999999.999'],
            'items.*.unit_cost' => ['required', 'numeric', 'min:0', 'max:9999999999999.99'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'supplier_id.required' => 'Supplier wajib dipilih.',
            'supplier_id.exists' => 'Supplier tidak valid.',
            'received_date.required' => 'Tanggal penerimaan wajib diisi.',
            'received_date.date' => 'Format tanggal penerimaan tidak valid.',
            'supplier_doc_no.max' => 'Nomor surat jalan/dokumen supplier maksimal 50 karakter.',
            'items.required' => 'Minimal satu barang harus ditambahkan.',
            'items.min' => 'Minimal satu barang harus ditambahkan.',
            'items.*.item_id.required' => 'Barang wajib dipilih.',
            'items.*.item_id.distinct' => 'Barang yang sama tidak boleh dimasukkan lebih dari satu baris.',
            'items.*.item_id.exists' => 'Barang tidak ditemukan atau berstatus nonaktif.',
            'items.*.unit_id.exists' => 'Satuan tidak valid.',
            'items.*.qty.required' => 'Jumlah barang wajib diisi.',
            'items.*.qty.gt' => 'Jumlah barang harus lebih dari 0.',
            'items.*.unit_cost.required' => 'Harga satuan wajib diisi.',
            'items.*.unit_cost.min' => 'Harga satuan tidak boleh negatif.',
        ];
    }
}
