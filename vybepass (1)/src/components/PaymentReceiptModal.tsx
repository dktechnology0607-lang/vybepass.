import {
  CheckCircle2,
  Copy,
  CreditCard,
  Printer,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import type { PaymentMethod, PaymentReceiptView } from '../types';

interface PaymentReceiptModalProps {
  orderId: string | null;
  onClose: () => void;
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  UPI: 'UPI Instant',
  CREDIT_CARD: 'Credit Card',
  DEBIT_CARD: 'Debit Card',
  NETBANKING: 'Net Banking',
  WALLET: 'Digital Wallet',
};

export function PaymentReceiptModal({ orderId, onClose }: PaymentReceiptModalProps) {
  const [receipt, setReceipt] = useState<PaymentReceiptView | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setReceipt(null);
      setErrorMsg(null);
      return;
    }
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    apiRequest<{ receipt: PaymentReceiptView }>(`/api/v1/orders/${orderId}/receipt`)
      .then((res) => {
        if (active) setReceipt(res.receipt);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Unable to load payment receipt.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  if (!orderId) return null;

  const handleCopy = () => {
    if (!receipt) return;
    const summary = `VYBEPASS Receipt ${receipt.receiptNumber} | Order ${receipt.orderNumber} | Txn ${receipt.transactionId} | INR ${receipt.totalAmount} (${receipt.status})`;
    navigator.clipboard?.writeText(summary).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292323]/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-xl rounded-3xl glass-dropdown overflow-hidden my-auto max-h-[92dvh] flex flex-col"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#B5122A]/12 flex items-center justify-between gap-3 shrink-0 bg-[#FFFDF9]/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#C91833] to-[#780D24] text-[#FFF3E0] flex items-center justify-center shrink-0 shadow-sm">
              <Receipt className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 id="receipt-modal-title" className="font-display text-base font-bold text-[#292323] truncate">
                Official Payment Receipt
              </h2>
              <p className="text-[11px] text-[#5E5252] truncate">
                VYBEPASS · Apex Technical Solutionz
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt dialog"
            className="min-w-[44px] min-h-[44px] rounded-2xl glass-control text-[#292323] hover:text-[#B5122A] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#5E5252]">Loading verified receipt...</div>
          ) : errorMsg ? (
            <p className="text-xs font-medium text-[#780D24] bg-[#B5122A]/10 border border-[#B5122A]/25 rounded-2xl p-4">
              {errorMsg}
            </p>
          ) : receipt ? (
            <>
              {/* Receipt Banner */}
              <div className="rounded-2xl glass-control-selected p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[#5E5252]">Receipt Number</p>
                  <p className="font-mono text-sm font-bold text-[#780D24]">{receipt.receiptNumber}</p>
                  <p className="text-[11px] font-mono text-[#5E5252] mt-0.5">
                    Txn ID: {receipt.transactionId}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      receipt.status === 'PAID'
                        ? 'text-[#166534]'
                        : receipt.status === 'REFUNDED'
                          ? 'text-[#92400E]'
                          : 'text-[#780D24]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {receipt.status}
                  </span>
                  <p className="text-[11px] text-[#5E5252] mt-0.5 flex items-center sm:justify-end gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B5122A]" />
                    {receipt.webhookVerified ? 'HMAC Webhook Verified' : 'Awaiting Confirmation'}
                  </p>
                </div>
              </div>

              {/* Event & Attendee Metadata */}
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl glass-inset p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold text-[#5E5252]">Event & Venue</p>
                  <p className="font-bold text-[#292323]">{receipt.eventTitle}</p>
                  <p className="text-[#5E5252]">{receipt.venueName}</p>
                  <p className="text-[11px] text-[#5E5252]">
                    {new Date(receipt.eventStartsAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-2xl glass-inset p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold text-[#5E5252]">Billed To & Gateway</p>
                  <p className="font-bold text-[#292323]">{receipt.buyerName}</p>
                  <p className="text-[#5E5252] truncate">{receipt.buyerEmail}</p>
                  <p className="text-[11px] text-[#780D24] font-semibold flex items-center gap-1 pt-0.5">
                    <CreditCard className="w-3 h-3" />
                    {METHOD_LABELS[receipt.paymentMethod] || receipt.paymentMethod} · {receipt.gatewayName}
                  </p>
                </div>
              </div>

              {/* Itemized Price Breakdown */}
              <div className="rounded-2xl glass-inset p-4 space-y-2 text-xs">
                <div className="flex justify-between text-[#5E5252]">
                  <span>
                    {receipt.ticketTypeName} × {receipt.quantity} (₹{receipt.unitPrice} each)
                  </span>
                  <span className="font-mono tabular-nums text-[#292323] font-medium">
                    ₹{receipt.subtotal}
                  </span>
                </div>
                <div className="flex justify-between text-[#5E5252]">
                  <span>Platform & Cryptographic Security Fee</span>
                  <span className="font-mono tabular-nums text-[#292323] font-medium">
                    ₹{receipt.platformFee}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#B5122A]/15 flex justify-between font-bold text-sm text-[#292323]">
                  <span>Total {receipt.status === 'REFUNDED' ? 'Refunded' : 'Paid'}</span>
                  <span className="font-mono tabular-nums text-[#780D24]">
                    {receipt.totalAmount === 0 ? 'Free' : `₹${receipt.totalAmount}`}
                  </span>
                </div>
              </div>

              {/* Technical Gateway Audit Details */}
              <div className="text-[11px] text-[#5E5252] space-y-1 px-1">
                <p>
                  Order Reference: <span className="font-mono text-[#292323]">{receipt.orderNumber}</span>
                </p>
                <p>
                  Gateway Order ID: <span className="font-mono text-[#292323]">{receipt.providerOrderId}</span>
                </p>
                <p>
                  Gateway Payment ID:{' '}
                  <span className="font-mono text-[#292323]">{receipt.providerPaymentId}</span>
                </p>
                {receipt.confirmedAt && (
                  <p>
                    Confirmed At:{' '}
                    <span className="font-mono text-[#292323]">
                      {new Date(receipt.confirmedAt).toLocaleString('en-IN')}
                    </span>
                  </p>
                )}
                {receipt.refundId && (
                  <p className="text-[#780D24] font-medium">
                    Refund Reference: <span className="font-mono">{receipt.refundId}</span> (
                    {receipt.refundedAt ? new Date(receipt.refundedAt).toLocaleString('en-IN') : ''})
                  </p>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#B5122A]/12">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="glass-control min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-[#780D24] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#B5122A]" />
                  {copied ? 'Receipt Copied' : 'Copy Details'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="glass-cta min-h-[44px] px-5 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
