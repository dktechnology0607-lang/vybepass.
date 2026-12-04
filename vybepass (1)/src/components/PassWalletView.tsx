import { CheckCircle2, Copy, MapPin, Receipt, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../api/client';
import type { OrderView, TicketPassView } from '../types';
import { GlassSegmentedTabs } from './GlassControls';
import { QrCodeGraphic } from './QrCodeGraphic';
import { ThemedIllustration } from './ThemedMedia';

interface PassWalletViewProps {
  passes: TicketPassView[];
  orders: OrderView[];
  onRefresh: () => void;
  onViewReceipt: (orderId: string) => void;
}

export function PassWalletView({ passes, orders, onRefresh, onViewReceipt }: PassWalletViewProps) {
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'CHECKED_IN'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const visiblePasses = passes.filter((p) => {
    if (filter === 'ACTIVE') return p.status === 'ACTIVE';
    if (filter === 'CHECKED_IN') return p.status === 'CHECKED_IN';
    return true;
  });

  const handleCopyToken = (pass: TicketPassView) => {
    navigator.clipboard?.writeText(pass.qrPayload).catch(() => undefined);
    setCopiedId(pass.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleRefund = async (orderId: string) => {
    setBusyOrderId(orderId);
    setStatusNotice(null);
    try {
      await apiRequest(`/api/v1/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Attendee self-service cancellation' }),
      });
      setStatusNotice('Refund processed and associated digital passes cancelled.');
      onRefresh();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Refund unavailable.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCompletePending = async (ord: OrderView) => {
    setBusyOrderId(ord.id);
    setStatusNotice(null);
    try {
      await apiRequest('/api/v1/payments/checkout/confirm', {
        method: 'POST',
        body: JSON.stringify({
          orderId: ord.id,
          paymentMethod: ord.paymentMethod || 'UPI',
          outcome: 'SUCCESS',
        }),
      });
      setStatusNotice(`Payment confirmed for ${ord.orderNumber} and passes minted.`);
      onRefresh();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Unable to complete pending payment.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancelPending = async (orderId: string) => {
    setBusyOrderId(orderId);
    setStatusNotice(null);
    try {
      await apiRequest(`/api/v1/orders/${orderId}/cancel`, { method: 'POST' });
      setStatusNotice('Pending order cancelled and reserved seats released.');
      onRefresh();
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-10">
      {/* Digital Passes Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#292323]">
              Digital VYBEPASS Wallet
            </h1>
            <p className="text-sm text-[#5E5252] mt-0.5">
              Cryptographically signed single-entry passes with zero personal data embedded in QR payloads.
            </p>
          </div>

          <GlassSegmentedTabs
            layoutId="walletFilterActive"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'ALL', label: 'All Passes' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'CHECKED_IN', label: 'Checked In' },
            ]}
          />
        </div>

        {visiblePasses.length === 0 ? (
          <div className="rounded-3xl glass-surface p-8 sm:p-10 text-center space-y-3">
            <ThemedIllustration variant="wallet" />
            <p className="text-sm font-semibold text-[#292323]">No passes found in this view.</p>
            <p className="text-xs text-[#5E5252]">
              Book an event from Discover to mint your cryptographic digital VYBEPASS.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visiblePasses.map((pass) => (
              <article
                key={pass.id}
                className="rounded-3xl overflow-hidden glass-surface glass-card-interactive flex flex-col sm:flex-row"
              >
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4 min-w-0">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#780D24] truncate">
                        {pass.passCode}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          pass.status === 'ACTIVE'
                            ? 'text-[#166534]'
                            : pass.status === 'CHECKED_IN'
                              ? 'text-[#B5122A]'
                              : 'text-[#780D24]'
                        }`}
                      >
                        {pass.status === 'ACTIVE'
                          ? 'Active Entry'
                          : pass.status === 'CHECKED_IN'
                            ? 'Checked In'
                            : 'Cancelled'}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-[#292323] leading-snug">
                      {pass.eventTitle}
                    </h2>
                    <p className="text-xs text-[#B5122A] font-semibold">
                      {pass.ticketTypeName} · {pass.ownerName}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-[#5E5252] pt-2 border-t border-[#B5122A]/12">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#B5122A] shrink-0" />
                      <span className="truncate">
                        {pass.venueName}, {pass.city}
                      </span>
                    </div>
                    <p>
                      Booking Ref: <span className="font-mono text-[#292323] font-medium">{pass.orderNumber}</span>
                    </p>
                    {pass.checkedInAt && (
                      <p className="text-[#780D24] font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Scanned at {new Date(pass.checkedInAt).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyToken(pass)}
                    className="glass-control inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-[#5E5252] hover:text-[#780D24] cursor-pointer w-fit"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#B5122A]" />
                    {copiedId === pass.id ? 'Signed QR Token Copied' : 'Copy Signed QR Token'}
                  </button>
                </div>

                <div className="bg-[#FFF3E0]/75 p-5 sm:p-6 flex flex-col items-center justify-center border-t sm:border-t-0 sm:border-l border-dashed border-[#B5122A]/25 shrink-0">
                  <QrCodeGraphic value={pass.qrPayload} size={148} />
                  <p className="text-[11px] font-mono text-[#5E5252] mt-2.5">
                    HMAC-SHA256 Verified
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Order & Payment Transaction History */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[#292323]">
            Order & Transaction History
          </h2>
          <button
            type="button"
            onClick={onRefresh}
            className="glass-control inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-2xl text-xs font-semibold text-[#780D24] hover:text-[#B5122A] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#B5122A]" />
            Refresh
          </button>
        </div>

        {statusNotice && (
          <p className="text-xs font-medium text-[#292323] glass-control-selected rounded-2xl p-3.5">
            {statusNotice}
          </p>
        )}

        <div className="rounded-3xl glass-surface overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead>
              <tr className="border-b border-[#B5122A]/15 text-[#5E5252]">
                <th className="py-3.5 px-4 font-semibold">Order / Receipt</th>
                <th className="py-3.5 px-4 font-semibold">Event</th>
                <th className="py-3.5 px-4 font-semibold">Method</th>
                <th className="py-3.5 px-4 font-semibold text-right">Qty</th>
                <th className="py-3.5 px-4 font-semibold text-right">Total</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B5122A]/10">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#5E5252]">
                    No orders placed yet.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FFF3E0]/55 transition-colors">
                    <td className="py-3 px-4 font-mono">
                      <p className="text-[#292323] font-semibold">{ord.orderNumber}</p>
                      {ord.receiptNumber && (
                        <p className="text-[11px] text-[#780D24]">{ord.receiptNumber}</p>
                      )}
                      {ord.transactionId && (
                        <p className="text-[10px] text-[#5E5252]">{ord.transactionId}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#292323] font-semibold">{ord.eventTitle}</p>
                      <p className="text-[11px] text-[#5E5252]">{ord.ticketTypeName}</p>
                      {ord.failureReason && (
                        <p className="text-[11px] text-[#780D24] mt-0.5">{ord.failureReason}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#5E5252] font-medium whitespace-nowrap">
                      {ord.paymentMethod ? ord.paymentMethod.replace(/_/g, ' ') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#292323]">
                      {ord.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#292323] font-semibold">
                      {ord.totalAmount === 0 ? 'Free' : `₹${ord.totalAmount}`}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ord.status === 'PAID'
                            ? 'text-[#166534]'
                            : ord.status === 'AWAITING_PAYMENT'
                              ? 'text-[#92400E]'
                              : 'text-[#780D24]'
                        }`}
                      >
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {(ord.status === 'PAID' || ord.status === 'REFUNDED') && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(ord.id)}
                          className="glass-control inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#780D24] hover:text-[#B5122A] cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" />
                          Receipt
                        </button>
                      )}
                      {ord.status === 'PAID' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => handleRefund(ord.id)}
                          className="text-xs font-semibold text-[#B5122A] hover:text-[#780D24] hover:underline cursor-pointer"
                        >
                          {busyOrderId === ord.id ? 'Processing...' : 'Refund'}
                        </button>
                      )}
                      {ord.status === 'AWAITING_PAYMENT' && (
                        <>
                          <button
                            type="button"
                            disabled={busyOrderId === ord.id}
                            onClick={() => handleCompletePending(ord)}
                            className="glass-cta px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Complete Pay
                          </button>
                          <button
                            type="button"
                            disabled={busyOrderId === ord.id}
                            onClick={() => handleCancelPending(ord.id)}
                            className="text-xs font-semibold text-[#5E5252] hover:text-[#780D24] hover:underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
