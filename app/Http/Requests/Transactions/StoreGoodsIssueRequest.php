<?php

namespace App\Http\Requests\Transactions;

use App\Enums\GoodsIssuePurpose;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGoodsIssueRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $jobRef = trim((string) $this->input('job_reference', ''));

        $this->merge([
            'job_reference' => $jobRef !== '' ? $jobRef : null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'issued_date' => ['required', 'date'],
            'purpose' => ['required', Rule::enum(GoodsIssuePurpose::class)],
            'job_reference' => ['nullable', 'string', 'max:100'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('items', 'id')->where('is_active', true),
            ],
            'items.*.unit_id' => ['nullable', 'integer', 'exists:units,id'],
            'items.*.qty' => ['required', 'numeric', 'gt:0', 'max:999999999999.999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'issued_date.required' => 'Tanggal pengeluaran wajib diisi.',
            'issued_date.date' => 'Format tanggal pengeluaran tidak valid.',
            'purpose.required' => 'Tujuan pengeluaran wajib dipilih.',
            'purpose.enum' => 'Tujuan pengeluaran tidak valid.',
            'job_reference.max' => 'Referensi proyek/kerja maksimal 100 karakter.',
            'items.required' => 'Minimal satu barang harus ditambahkan.',
            'items.min' => 'Minimal satu barang harus ditambahkan.',
            'items.*.item_id.required' => 'Barang wajib dipilih.',
            'items.*.item_id.distinct' => 'Barang yang sama tidak boleh dimasukkan lebih dari satu baris.',
            'items.*.item_id.exists' => 'Barang tidak ditemukan atau berstatus nonaktif.',
            'items.*.unit_id.exists' => 'Satuan tidak valid.',
            'items.*.qty.required' => 'Jumlah barang wajib diisi.',
            'items.*.qty.gt' => 'Jumlah barang harus lebih dari 0.',
        ];
    }
}
