// Refunds of paid orders (selloutPizza/specs/008-admin-refunds/contracts/refunds.md).
// Money is integer cents; timestamps are UTC ISO strings.

export type RefundKind = 'full' | 'items' | 'custom';
export type RefundRecordKind = RefundKind | 'stripe';
export type RefundStatus = 'pending' | 'succeeded' | 'failed' | 'canceled';
export type RefundState = 'partial' | 'full' | null;

export interface RefundableItem {
    cart_item_id: string;
    title: string;
    qty: number;
    refunded_qty: number;
    refundable_qty: number;
    unit_amount: number;
    is_pizza: boolean;
    restocked_qty: number;
}

export interface RefundItemLine {
    cart_item_id: string;
    title: string;
    qty: number;
    amount: number;
    tax: number;
}

export interface Refund {
    id: string;
    kind: RefundRecordKind;
    source: 'admin' | 'stripe';
    amount: number;
    tax: number;
    status: RefundStatus;
    reason: string | null;
    restocked: boolean;
    created_by_email: string | null;
    created_at: string;
    email_status: 'sent' | 'skipped' | 'failed' | null;
    stripe_refund_id: string | null;
    items: RefundItemLine[];
}

export interface OrderRefundState {
    cart_id: string;
    paid: boolean;
    paid_total: number;
    paid_subtotal: number;
    sales_tax: number;
    refunded_total: number;
    refundable: number;
    refund_state: RefundState;
    service_running: boolean;
    can_restock: boolean;
    items: RefundableItem[];
    refunds: Refund[];
}

export interface RefundRequest {
    id: string;
    kind: RefundKind;
    items?: { cart_item_id: string; qty: number }[];
    amount?: number;
}

export interface CreateRefund extends RefundRequest {
    reason?: string;
    restock?: boolean;
    request_id: string;
}

export interface RefundPreview {
    amount: number;
    tax: number;
    pre_tax: number;
    refundable_after: number;
    restockable_pizzas: number;
}

export interface CreatedRefund extends Refund {
    restock_applied: boolean;
    refundable: number;
}
