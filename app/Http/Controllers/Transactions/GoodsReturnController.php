<?php

namespace App\Http\Controllers\Transactions;

use App\Enums\GoodsReturnCondition;
use App\Enums\GoodsReturnStatus;
use App\Enums\StockMovementType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Transactions\RejectGoodsReturnRequest;
use App\Http\Requests\Transactions\StoreGoodsReturnRequest;
use App\Models\GoodsIssue;
use App\Models\GoodsReturn;
use App\Models\Item;
use App\Models\StockMovement;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GoodsReturnController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $status = trim((string) $request->string('status'));
        $dateFrom = trim((string) $request->string('date_from'));
        $dateTo = trim((string) $request->string('date_to'));
        $sortBy = in_array($request->string('sort_by')->toString(), ['number', 'return_date', 'created_at'], true)
            ? $request->string('sort_by')->toString()
            : 'return_date';
        $sortDirection = $request->string('sort_direction')->toString() === 'asc' ? 'asc' : 'desc';
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $validStatuses = array_map(
            static fn (GoodsReturnStatus $case): string => $case->value,
            GoodsReturnStatus::cases(),
        );

        $returns = GoodsReturn::query()
            ->with([
                'goodsIssue:id,number,job_reference',
                'user:id,name',
                'approver:id,name',
            ])
            ->withCount('items')
            ->withSum('items as total_qty', 'qty')
            ->search($search)
            ->when(
                in_array($status, $validStatuses, true),
                fn ($query) => $query->where('status', $status),
            )
            ->when($dateFrom !== '', fn ($query) => $query->whereDate('return_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($query) => $query->whereDate('return_date', '<=', $dateTo))
            ->orderBy($sortBy, $sortDirection)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $statsRow = DB::table('goods_returns')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as pending_count', [GoodsReturnStatus::Pending->value])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as approved_count', [GoodsReturnStatus::Approved->value])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as rejected_count', [GoodsReturnStatus::Rejected->value])
            ->first();

        return Inertia::render('transactions/returns/index', [
            'returns' => $returns,
            'stats' => [
                'total_count' => $statsRow !== null ? (int) $statsRow->total_count : 0,
                'pending_count' => $statsRow !== null ? (int) $statsRow->pending_count : 0,
                'approved_count' => $statsRow !== null ? (int) $statsRow->approved_count : 0,
                'rejected_count' => $statsRow !== null ? (int) $statsRow->rejected_count : 0,
            ],
            'statuses' => array_map(
                static fn (GoodsReturnStatus $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                GoodsReturnStatus::cases(),
            ),
            'filters' => [
                'search' => $search,
                'status' => $status,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $selectedIssueId = $request->integer('issue_id') > 0
            ? $request->integer('issue_id')
            : null;

        $issues = GoodsIssue::query()
            ->with([
                'user:id,name',
                'items' => fn ($query) => $query
                    ->with([
                        'item:id,sku,name,unit_id',
                        'item.unit:id,code,name',
                        'item.conversions' => fn ($convQuery) => $convQuery->with('unit:id,code,name')->orderBy('id'),
                    ])
                    ->orderBy('id'),
            ])
            ->orderByDesc('issued_date')
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        $issueIds = $issues->pluck('id')->all();

        $returnedMap = [];
        if ($issueIds !== []) {
            $returnedRows = DB::table('goods_return_items')
                ->join('goods_returns', 'goods_returns.id', '=', 'goods_return_items.goods_return_id')
                ->whereIn('goods_returns.goods_issue_id', $issueIds)
                ->whereIn('goods_returns.status', [
                    GoodsReturnStatus::Pending->value,
                    GoodsReturnStatus::Approved->value,
                ])
                ->groupBy('goods_returns.goods_issue_id', 'goods_return_items.item_id')
                ->selectRaw('goods_returns.goods_issue_id, goods_return_items.item_id, SUM(goods_return_items.qty) as returned_qty')
                ->get();

            foreach ($returnedRows as $row) {
                $returnedMap["{$row->goods_issue_id}:{$row->item_id}"] = (float) $row->returned_qty;
            }
        }

        $returnableIssues = [];
        foreach ($issues as $issue) {
            $lines = [];

            foreach ($issue->items as $issueItem) {
                $item = $issueItem->item;
                if ($item === null) {
                    continue;
                }

                $issuedQty = round((float) $issueItem->qty, 3);
                $returnedQty = round($returnedMap["{$issue->id}:{$item->id}"] ?? 0.0, 3);
                $remainingQty = round(max(0.0, $issuedQty - $returnedQty), 3);

                if ($remainingQty <= 0.0) {
                    continue;
                }

                $conversions = [];
                foreach ($item->conversions as $conv) {
                    $conversions[] = [
                        'id' => $conv->id,
                        'item_id' => $conv->item_id,
                        'unit_id' => $conv->unit_id,
                        'factor' => (string) $conv->factor,
                        'unit' => $conv->unit !== null ? [
                            'id' => $conv->unit->id,
                            'code' => $conv->unit->code,
                            'name' => $conv->unit->name,
                        ] : null,
                    ];
                }

                $lines[] = [
                    'item_id' => $item->id,
                    'sku' => $item->sku,
                    'name' => $item->name,
                    'unit_id' => $item->unit_id,
                    'unit' => $item->unit !== null ? [
                        'id' => $item->unit->id,
                        'code' => $item->unit->code,
                        'name' => $item->unit->name,
                    ] : null,
                    'conversions' => $conversions,
                    'issued_qty' => $issuedQty,
                    'returned_qty' => $returnedQty,
                    'remaining_qty' => $remainingQty,
                ];
            }

            if ($lines === []) {
                continue;
            }

            $returnableIssues[] = [
                'id' => $issue->id,
                'number' => $issue->number,
                'issued_date' => $issue->issued_date->toDateString(),
                'purpose_label' => $issue->purpose->label(),
                'job_reference' => $issue->job_reference,
                'created_by_name' => $issue->user?->name,
                'lines' => $lines,
            ];
        }

        return Inertia::render('transactions/returns/create', [
            'issues' => $returnableIssues,
            'selectedIssueId' => $selectedIssueId,
            'conditions' => array_map(
                static fn (GoodsReturnCondition $case): array => [
                    'value' => $case->value,
                    'label' => $case->label(),
                ],
                GoodsReturnCondition::cases(),
            ),
        ]);
    }

    public function show(GoodsReturn $goodsReturn): Response
    {
        $goodsReturn->load([
            'goodsIssue:id,number,issued_date,purpose,job_reference',
            'user:id,name',
            'approver:id,name',
            'items' => fn ($query) => $query
                ->with(['item:id,sku,name,unit_id', 'item.unit:id,code,name'])
                ->orderBy('id'),
        ]);

        return Inertia::render('transactions/returns/show', [
            'goodsReturn' => $goodsReturn,
        ]);
    }

    public function store(StoreGoodsReturnRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $userId = $request->user()?->id;

        /** @var GoodsReturn $goodsReturn */
        $goodsReturn = DB::transaction(function () use ($validated, $userId): GoodsReturn {
            $returnDate = Carbon::parse((string) $validated['return_date']);

            /** @var GoodsIssue $issue */
            $issue = GoodsIssue::query()
                ->with([
                    'items' => fn ($query) => $query->with(['item.unit:id,code', 'item.conversions']),
                ])
                ->whereKey((int) $validated['goods_issue_id'])
                ->lockForUpdate()
                ->firstOrFail();

            $issuedByItem = [];
            $itemsMap = [];
            foreach ($issue->items as $issueItem) {
                $issuedByItem[(int) $issueItem->item_id] = round(
                    ($issuedByItem[(int) $issueItem->item_id] ?? 0.0) + (float) $issueItem->qty,
                    3,
                );
                if ($issueItem->item !== null) {
                    $itemsMap[(int) $issueItem->item_id] = $issueItem->item;
                }
            }

            // Lock existing non-rejected returns for this issue to prevent concurrent over-returns.
            $existingReturnIds = GoodsReturn::query()
                ->where('goods_issue_id', $issue->id)
                ->whereIn('status', [
                    GoodsReturnStatus::Pending->value,
                    GoodsReturnStatus::Approved->value,
                ])
                ->lockForUpdate()
                ->pluck('id')
                ->all();

            $alreadyReturnedByItem = [];
            if ($existingReturnIds !== []) {
                $returnedRows = DB::table('goods_return_items')
                    ->whereIn('goods_return_id', $existingReturnIds)
                    ->groupBy('item_id')
                    ->selectRaw('item_id, SUM(qty) as returned_qty')
                    ->get();

                foreach ($returnedRows as $row) {
                    $alreadyReturnedByItem[(int) $row->item_id] = round((float) $row->returned_qty, 3);
                }
            }

            /** @var list<array{item_id: int|string, unit_id?: int|string|null, qty: float|int|string, condition: string, notes?: string|null}> $lines */
            $lines = $validated['items'];

            /** @var list<array{item_id: int, qty: float, condition: string, notes: string|null}> $preparedLines */
            $preparedLines = [];
            $seenPairs = [];
            $submittedPerItem = [];
            $lastIndexPerItem = [];
            $errors = [];

            foreach ($lines as $index => $line) {
                $itemId = (int) $line['item_id'];
                $condition = (string) $line['condition'];
                $pairKey = "{$itemId}:{$condition}";

                if (isset($seenPairs[$pairKey])) {
                    $errors["items.{$index}.item_id"] = 'Barang dengan kondisi yang sama tidak boleh duplikat.';

                    continue;
                }
                $seenPairs[$pairKey] = true;

                if (! isset($issuedByItem[$itemId]) || ! isset($itemsMap[$itemId])) {
                    $errors["items.{$index}.item_id"] = 'Barang ini tidak terdapat pada dokumen barang keluar yang dipilih.';

                    continue;
                }

                $item = $itemsMap[$itemId];
                $factor = $this->resolveConversionFactor(
                    $item,
                    isset($line['unit_id']) ? (int) $line['unit_id'] : null,
                    $index,
                );

                $baseQty = round(((float) $line['qty']) * $factor, 3);
                $submittedPerItem[$itemId] = round(($submittedPerItem[$itemId] ?? 0.0) + $baseQty, 3);
                $lastIndexPerItem[$itemId] = $index;

                $preparedLines[] = [
                    'item_id' => $itemId,
                    'qty' => $baseQty,
                    'condition' => $condition,
                    'notes' => isset($line['notes']) && trim((string) $line['notes']) !== ''
                        ? trim((string) $line['notes'])
                        : null,
                ];
            }

            foreach ($submittedPerItem as $itemId => $totalSubmitted) {
                $issuedQty = $issuedByItem[$itemId] ?? 0.0;
                $alreadyReturned = $alreadyReturnedByItem[$itemId] ?? 0.0;
                $remainingQty = round(max(0.0, $issuedQty - $alreadyReturned), 3);

                if ($totalSubmitted > $remainingQty) {
                    $item = $itemsMap[$itemId];
                    $unitCode = $item->unit !== null ? $item->unit->code : '';
                    $formattedRemaining = rtrim(rtrim(number_format($remainingQty, 3, ',', '.'), '0'), ',');
                    $lineIndex = $lastIndexPerItem[$itemId];

                    $errors["items.{$lineIndex}.qty"] = "Total pengembalian {$item->name} melebihi sisa yang dapat dikembalikan ({$formattedRemaining} {$unitCode}).";
                }
            }

            if ($errors !== []) {
                throw ValidationException::withMessages($errors);
            }

            $number = $this->generateDocumentNumber($returnDate);

            $goodsReturn = GoodsReturn::query()->create([
                'number' => $number,
                'goods_issue_id' => $issue->id,
                'return_date' => $returnDate->toDateString(),
                'returned_by' => trim((string) $validated['returned_by']),
                'status' => GoodsReturnStatus::Pending,
                'notes' => isset($validated['notes']) && trim((string) $validated['notes']) !== ''
                    ? trim((string) $validated['notes'])
                    : null,
                'created_by' => $userId,
            ]);

            $goodsReturn->items()->createMany($preparedLines);

            return $goodsReturn;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengajuan barang kembali {$goodsReturn->number} berhasil dibuat dan menunggu persetujuan admin.",
        ]);

        return to_route('transactions.returns.show', $goodsReturn);
    }

    public function approve(Request $request, GoodsReturn $goodsReturn): RedirectResponse
    {
        if ($goodsReturn->status !== GoodsReturnStatus::Pending) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Pengajuan barang kembali ini sudah diproses sebelumnya.',
            ]);

            return back();
        }

        $approverId = $request->user()?->id;
        $goodLinesCount = 0;
        $damagedLinesCount = 0;

        DB::transaction(function () use ($goodsReturn, $approverId, &$goodLinesCount, &$damagedLinesCount): void {
            /** @var GoodsReturn $lockedReturn */
            $lockedReturn = GoodsReturn::query()
                ->with('items')
                ->whereKey($goodsReturn->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReturn->status !== GoodsReturnStatus::Pending) {
                return;
            }

            $goodItemIds = $lockedReturn->items
                ->filter(static fn ($line): bool => $line->condition === GoodsReturnCondition::Good)
                ->pluck('item_id')
                ->map(static fn ($id): int => (int) $id)
                ->unique()
                ->sort()
                ->values()
                ->all();

            $lockedItems = $goodItemIds !== []
                ? Item::query()
                    ->whereIn('id', $goodItemIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id')
                : collect();

            $movedAt = now();

            foreach ($lockedReturn->items as $line) {
                if ($line->condition !== GoodsReturnCondition::Good) {
                    $damagedLinesCount++;

                    continue;
                }

                $item = $lockedItems->get((int) $line->item_id);
                if ($item === null) {
                    continue;
                }

                $returnQty = round((float) $line->qty, 3);
                $newQty = round(((float) $item->stock_qty) + $returnQty, 3);

                $item->update([
                    'stock_qty' => $newQty,
                ]);

                StockMovement::query()->create([
                    'item_id' => $item->id,
                    'type' => StockMovementType::Return,
                    'qty' => $returnQty,
                    'qty_after' => $newQty,
                    'unit_cost' => (float) $item->avg_cost,
                    'reference_type' => GoodsReturn::class,
                    'reference_id' => $lockedReturn->id,
                    'moved_at' => $movedAt,
                ]);

                $goodLinesCount++;
            }

            $lockedReturn->update([
                'status' => GoodsReturnStatus::Approved,
                'approved_by' => $approverId,
                'approved_at' => $movedAt,
                'rejection_reason' => null,
            ]);
        });

        $message = $goodLinesCount > 0 && $damagedLinesCount > 0
            ? "Pengembalian {$goodsReturn->number} disetujui. {$goodLinesCount} item kondisi baik ditambahkan ke stok, {$damagedLinesCount} item rusak tercatat tanpa menambah stok."
            : ($goodLinesCount > 0
                ? "Pengembalian {$goodsReturn->number} disetujui dan stok gudang telah ditambahkan."
                : "Pengembalian {$goodsReturn->number} disetujui. Seluruh item berstatus rusak sehingga stok gudang tidak bertambah.");

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $message,
        ]);

        return back();
    }

    public function reject(RejectGoodsReturnRequest $request, GoodsReturn $goodsReturn): RedirectResponse
    {
        if ($goodsReturn->status !== GoodsReturnStatus::Pending) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Pengajuan barang kembali ini sudah diproses sebelumnya.',
            ]);

            return back();
        }

        $validated = $request->validated();
        $approverId = $request->user()?->id;

        DB::transaction(function () use ($goodsReturn, $validated, $approverId): void {
            /** @var GoodsReturn $lockedReturn */
            $lockedReturn = GoodsReturn::query()
                ->whereKey($goodsReturn->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedReturn->status !== GoodsReturnStatus::Pending) {
                return;
            }

            $lockedReturn->update([
                'status' => GoodsReturnStatus::Rejected,
                'approved_by' => $approverId,
                'approved_at' => now(),
                'rejection_reason' => trim((string) $validated['rejection_reason']),
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengajuan barang kembali {$goodsReturn->number} ditolak.",
        ]);

        return back();
    }

    public function destroy(Request $request, GoodsReturn $goodsReturn): RedirectResponse
    {
        if ($goodsReturn->status !== GoodsReturnStatus::Pending) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Hanya pengajuan berstatus menunggu persetujuan yang dapat dihapus.',
            ]);

            return back();
        }

        $user = $request->user();
        $canManageAll = $user !== null && ($user->hasAnyRole(['developer', 'admin']) || $user->can('transactions.approve'));

        if (! $canManageAll && $user?->id !== $goodsReturn->created_by) {
            abort(403, 'Anda hanya dapat menghapus pengajuan yang Anda buat sendiri.');
        }

        DB::transaction(function () use ($goodsReturn): void {
            $goodsReturn->items()->delete();
            $goodsReturn->delete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengajuan barang kembali {$goodsReturn->number} berhasil dihapus.",
        ]);

        return to_route('transactions.returns.index');
    }

    private function generateDocumentNumber(Carbon $date): string
    {
        $prefix = 'RTN-'.$date->format('Ym').'-';

        $latestNumber = GoodsReturn::query()
            ->where('number', 'like', "{$prefix}%")
            ->orderByDesc('number')
            ->lockForUpdate()
            ->value('number');

        $nextSequence = 1;
        if (is_string($latestNumber)) {
            $suffix = substr($latestNumber, strlen($prefix));
            if (ctype_digit($suffix)) {
                $nextSequence = (int) $suffix + 1;
            }
        }

        return $prefix.str_pad((string) $nextSequence, 4, '0', STR_PAD_LEFT);
    }

    private function resolveConversionFactor(Item $item, ?int $unitId, int $index): float
    {
        if ($unitId === null || $unitId === (int) $item->unit_id) {
            return 1.0;
        }

        $conversion = $item->conversions->firstWhere('unit_id', $unitId);
        if ($conversion === null) {
            throw ValidationException::withMessages([
                "items.{$index}.unit_id" => 'Satuan tidak terdaftar pada barang ini.',
            ]);
        }

        return (float) $conversion->factor;
    }
}
