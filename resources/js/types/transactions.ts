import type { ItemConversionRecord, UnitOption } from './master';

export type TransactionItemOption = {
    id: number;
    sku: string;
    name: string;
    unit_id: number;
    stock_qty: string;
    avg_cost: string;
    unit?: UnitOption | null;
    conversions?: ItemConversionRecord[];
};

export type SupplierOption = {
    id: number;
    name: string;
};

export type EnumOption = {
    value: string;
    label: string;
};

export type GoodsReceiptLineRecord = {
    id: number;
    goods_receipt_id: number;
    item_id: number;
    qty: string;
    unit_cost: string;
    item?: {
        id: number;
        sku: string;
        name: string;
        unit_id: number;
        unit?: UnitOption | null;
    } | null;
};

export type GoodsReceiptRecord = {
    id: number;
    number: string;
    supplier_id: number;
    received_date: string;
    supplier_doc_no: string | null;
    created_by: number;
    supplier?: {
        id: number;
        name: string;
        phone?: string | null;
        address?: string | null;
    } | null;
    user?: {
        id: number;
        name: string;
    } | null;
    items_count?: number;
    total_value?: string | number;
    items?: GoodsReceiptLineRecord[];
    created_at: string;
    updated_at: string;
};

export type GoodsReceiptStats = {
    total_count: number;
    month_count: number;
    month_value: number;
    month_qty: number;
};

export type GoodsIssuePurposeValue =
    | 'production'
    | 'installation'
    | 'operational'
    | 'damaged'
    | 'other';

export type GoodsIssueLineRecord = {
    id: number;
    goods_issue_id: number;
    item_id: number;
    qty: string;
    item?: {
        id: number;
        sku: string;
        name: string;
        unit_id: number;
        unit?: UnitOption | null;
    } | null;
};

export type GoodsIssueRecord = {
    id: number;
    number: string;
    issued_date: string;
    purpose: GoodsIssuePurposeValue;
    job_reference: string | null;
    created_by: number;
    user?: {
        id: number;
        name: string;
    } | null;
    items_count?: number;
    total_qty?: string | number | null;
    items?: GoodsIssueLineRecord[];
    returns?: GoodsReturnRecord[];
    created_at: string;
    updated_at: string;
};

export type GoodsIssueStats = {
    total_count: number;
    month_count: number;
    production_count: number;
    month_qty: number;
};

export type StockMovementTypeValue =
    | 'initial'
    | 'in'
    | 'out'
    | 'return'
    | 'adjustment';

export type StockMovementRecord = {
    id: number;
    item_id: number;
    item?: {
        id: number;
        sku: string;
        name: string;
        unit_id: number;
        unit?: UnitOption | null;
    } | null;
    type: StockMovementTypeValue;
    type_label: string;
    qty: string;
    qty_after: string;
    unit_cost: string;
    reference_id: number | null;
    reference_number: string | null;
    reference_kind: 'receipt' | 'issue' | 'return' | 'opname' | null;
    moved_at: string;
};

export type StockMovementStats = {
    total_count: number;
    in_count: number;
    out_count: number;
    adjustment_count: number;
};

export type StockOpnameStatusValue = 'draft' | 'completed' | 'cancelled';

export type StockOpnameLineRecord = {
    id: number;
    stock_opname_id: number;
    item_id: number;
    system_qty: string;
    counted_qty: string;
    diff_qty: string;
    item?: {
        id: number;
        sku: string;
        name: string;
        unit_id: number;
        stock_qty?: string;
        avg_cost?: string;
        unit?: UnitOption | null;
    } | null;
};

export type StockOpnameRecord = {
    id: number;
    number: string;
    opname_date: string;
    status: StockOpnameStatusValue;
    created_by: number;
    user?: {
        id: number;
        name: string;
    } | null;
    items_count?: number;
    discrepancy_count?: number;
    items?: StockOpnameLineRecord[];
    created_at: string;
    updated_at: string;
};

export type StockOpnameStats = {
    total_count: number;
    draft_count: number;
    completed_count: number;
    cancelled_count: number;
};

export type GoodsReturnStatusValue = 'pending' | 'approved' | 'rejected';

export type GoodsReturnConditionValue = 'good' | 'damaged';

export type GoodsReturnLineRecord = {
    id: number;
    goods_return_id: number;
    item_id: number;
    qty: string;
    condition: GoodsReturnConditionValue;
    notes: string | null;
    item?: {
        id: number;
        sku: string;
        name: string;
        unit_id: number;
        unit?: UnitOption | null;
    } | null;
};

export type GoodsReturnRecord = {
    id: number;
    number: string;
    goods_issue_id: number;
    return_date: string;
    returned_by: string;
    status: GoodsReturnStatusValue;
    notes: string | null;
    created_by: number;
    approved_by: number | null;
    approved_at: string | null;
    rejection_reason: string | null;
    goods_issue?: {
        id: number;
        number: string;
        issued_date?: string;
        purpose?: GoodsIssuePurposeValue;
        job_reference?: string | null;
    } | null;
    user?: {
        id: number;
        name: string;
    } | null;
    approver?: {
        id: number;
        name: string;
    } | null;
    items_count?: number;
    total_qty?: string | number | null;
    items?: GoodsReturnLineRecord[];
    created_at: string;
    updated_at: string;
};

export type GoodsReturnStats = {
    total_count: number;
    pending_count: number;
    approved_count: number;
    rejected_count: number;
};

export type ReturnableIssueLine = {
    item_id: number;
    sku: string;
    name: string;
    unit_id: number;
    unit: UnitOption | null;
    conversions: ItemConversionRecord[];
    issued_qty: number;
    returned_qty: number;
    remaining_qty: number;
};

export type ReturnableIssueOption = {
    id: number;
    number: string;
    issued_date: string;
    purpose_label: string;
    job_reference: string | null;
    created_by_name: string | null;
    lines: ReturnableIssueLine[];
};
