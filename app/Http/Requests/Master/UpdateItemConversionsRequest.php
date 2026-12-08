<?php

namespace App\Http\Requests\Master;

use App\Models\Item;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateItemConversionsRequest extends FormRequest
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
            'conversions' => ['present', 'array'],
            'conversions.*.unit_id' => ['required', 'integer', 'exists:units,id', 'distinct'],
            'conversions.*.factor' => ['required', 'numeric', 'gt:0', 'max:99999999999.9999'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('conversions')) {
                    return;
                }

                $item = $this->route('item');
                if (! $item instanceof Item) {
                    return;
                }

                $baseUnitId = (int) $item->unit_id;
                $conversions = $this->input('conversions', []);

                if (! is_array($conversions)) {
                    return;
                }

                foreach ($conversions as $index => $conversion) {
                    if (isset($conversion['unit_id']) && (int) $conversion['unit_id'] === $baseUnitId) {
                        $validator->errors()->add(
                            "conversions.{$index}.unit_id",
                            'Satuan konversi tidak boleh sama dengan satuan dasar barang.',
                        );
                    }
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'conversions.present' => 'Daftar konversi satuan wajib dikirim.',
            'conversions.array' => 'Format konversi satuan tidak valid.',
            'conversions.*.unit_id.required' => 'Satuan konversi wajib dipilih.',
            'conversions.*.unit_id.exists' => 'Satuan konversi tidak valid.',
            'conversions.*.unit_id.distinct' => 'Satuan konversi tidak boleh duplikat.',
            'conversions.*.factor.required' => 'Faktor konversi wajib diisi.',
            'conversions.*.factor.numeric' => 'Faktor konversi harus berupa angka.',
            'conversions.*.factor.gt' => 'Faktor konversi harus lebih dari 0.',
        ];
    }
}
