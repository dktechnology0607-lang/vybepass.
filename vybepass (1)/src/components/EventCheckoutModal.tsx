import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import type { EventView, OrderView, PaymentMethod, TicketPassView } from '../types';
import { GlassRadioCard } from './GlassControls';
import { ThemedEventImage } from './ThemedMedia';

interface EventCheckoutModalProps {
  event: EventView | null;
  onClose: () => void;
  onBookingSuccess: (passes: TicketPassView[]) => void;
  onNavigateProfile: () => void;
  onViewReceipt: (orderId: string) => void;
}

interface PaymentConfigResponse {
  gatewayMode: 'RAZORPAY_CHECKOUT' | 'VYBEPAY_SIGNED_GATEWAY';
  razorpayKeyId: string | null;
  currency: string;
  supportedMethods: PaymentMethod[];
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const PAYMENT_OPTIONS: ReadonlyArray<{ id: PaymentMethod; label: string; sub: string }> = [
  { id: 'UPI', label: 'UPI Instant', sub: 'GPay · PhonePe · Paytm · BHIM' },
  { id: 'CREDIT_CARD', label: 'Credit Card', sub: 'Visa · Mastercard · Amex' },
  { id: 'DEBIT_CARD', label: 'Debit Card', sub: 'RuPay · Visa · Maestro' },
  { id: 'NETBANKING', label: 'Net Banking', sub: 'SBI · HDFC · ICICI · Axis' },
  { id: 'WALLET', label: 'Wallet', sub: 'Amazon Pay · Mobikwik · Freecharge' },
];

export function EventCheckoutModal({
  event,
  onClose,
  onBookingSuccess,
  onNavigateProfile,
  onViewReceipt,
}: EventCheckoutModalProps) {
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeOrder, setActiveOrder] = useState<OrderView | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentConfigResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderView | null>(null);
  const [confirmedPasses, setConfirmedPasses] = useState<TicketPassView[] | null>(null);

  useEffect(() => {
    if (event && event.ticketTypes.length > 0) {
      setSelectedTicketId(event.ticketTypes[0].id);
      setQuantity(event.ticketTypes[0].minPerOrder);
      apiRequest<PaymentConfigResponse>('/api/v1/payments/config')
        .then(setGatewayConfig)
        .catch(() => setGatewayConfig(null));
    }
    setActiveOrder(null);
    setConfirmedOrder(null);
    setConfirmedPasses(null);
    setErrorMsg(null);
    setPendingNotice(null);
  }, [event]);

  useEffect(() => {
    if (!activeOrder) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(activeOrder.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [activeOrder]);

  if (!event) return null;

  const selectedTicket = event.ticketTypes.find((t) => t.id === selectedTicketId) || event.ticketTypes[0];

  const handleReserve = async () => {
    if (!selectedTicket) return;
    setBusy(true);
    setErrorMsg(null);
    setPendingNotice(null);
    try {
      const res = await apiRequest<{ order: OrderView }>('/api/v1/orders/reserve', {
        method: 'POST',
        body: JSON.stringify({
          eventId: event.id,
          ticketTypeId: selectedTicket.id,
          quantity,
          idempotencyKey: `${event.id}-${selectedTicket.id}-${quantity}-${Date.now()}`,
        }),
      });
      setActiveOrder(res.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reserve tickets.');
    } finally {
      setBusy(false);
    }
  };

  const submitServerVerification = async (params: {
    outcome?: 'SUCCESS' | 'FAILED' | 'PENDING';
    failureReason?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }) => {
    if (!activeOrder) return;
    setBusy(true);
    setErrorMsg(null);
    setPendingNotice(null);
    try {
      const res = await apiRequest<{
        order: OrderView;
        passes: TicketPassView[];
        pending?: boolean;
      }>('/api/v1/payments/checkout/confirm', {
        method: 'POST',
        body: JSON.stringify({
          orderId: activeOrder.id,
          paymentMethod,
          ...params,
        }),
      });

      if (res.pending) {
        setActiveOrder(res.order);
        setPendingNotice(
          `Payment is marked PENDING with your ${paymentMethod.replace(/_/g, ' ')} provider. Your tickets stay locked while awaiting final gateway confirmation.`,
        );
        return;
      }

      if (res.order.status === 'FAILED') {
        setActiveOrder(null);
        setErrorMsg(
          res.order.failureReason ||
            'Transaction failed at payment gateway. Reserved seats were released — you may retry booking.',
        );
        return;
      }

      setConfirmedOrder(res.order);
      setConfirmedPasses(res.passes);
      onBookingSuccess(res.passes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleProceedPayment = async () => {
    if (!activeOrder) return;

    if (
      activeOrder.totalAmount > 0 &&
      gatewayConfig?.gatewayMode === 'RAZORPAY_CHECKOUT' &&
      gatewayConfig.razorpayKeyId
    ) {
      setBusy(true);
      setErrorMsg(null);
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setBusy(false);
        setErrorMsg('Unable to load Razorpay Checkout SDK. Check network connectivity or retry.');
        return;
      }
      const rzp = new window.Razorpay({
        key: gatewayConfig.razorpayKeyId,
        amount: activeOrder.totalAmount * 100,
        currency: 'INR',
        name: 'VYBEPASS',
        description: `${event.title} · ${activeOrder.ticketTypeName}`,
        order_id: activeOrder.providerOrderId,
        handler: (response: Record<string, unknown>) => {
          void submitServerVerification({
            outcome: 'SUCCESS',
            razorpayOrderId: String(response.razorpay_order_id || ''),
            razorpayPaymentId: String(response.razorpay_payment_id || ''),
            razorpaySignature: String(response.razorpay_signature || ''),
          });
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setPendingNotice('Checkout window closed before completion. Your reservation remains held until timer expiry.');
          },
        },
        theme: { color: '#B5122A' },
      });
      rzp.on('payment.failed', (resp: Record<string, unknown>) => {
        const errObj = resp.error as { description?: string } | undefined;
        void submitServerVerification({
          outcome: 'FAILED',
          failureReason: errObj?.description || 'Authorization declined by Razorpay.',
        });
      });
      rzp.open();
      return;
    }

    await submitServerVerification({ outcome: 'SUCCESS' });
  };

  const handleReleaseReservation = async () => {
    if (!activeOrder) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/orders/${activeOrder.id}/cancel`, { method: 'POST' });
      setActiveOrder(null);
      setPendingNotice(null);
    } catch {
      setActiveOrder(null);
    } finally {
      setBusy(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292323]/40 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl rounded-3xl glass-dropdown overflow-hidden my-auto max-h-[92dvh] flex flex-col"
      >
        {/* Header Image */}
        <div className="relative h-44 sm:h-52 shrink-0">
          <ThemedEventImage
            src={event.coverImageUrl}
            alt={event.title}
            priority
            overlayVariant="modal"
            className="h-full w-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="absolute top-3.5 right-3.5 z-10 min-w-[44px] min-h-[44px] rounded-2xl glass-control text-[#292323] hover:text-[#B5122A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 sm:left-6 sm:right-6 z-10">
            <p className="text-xs font-medium text-[#FFF3E0] truncate">
              {event.categoryName} · {event.organizerName}
            </p>
            <h2 id="event-modal-title" className="font-display text-lg sm:text-2xl font-bold text-white mt-0.5 line-clamp-2">
              {event.title}
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {/* Confirmed Passes & Receipt State */}
          {confirmedPasses && confirmedOrder ? (
            <div className="rounded-2xl glass-control-selected p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold text-[#292323]">
                    Payment Verified & VYBEPASS Issued
                  </h3>
                  <p className="text-xs text-[#5E5252] mt-1">
                    Server HMAC webhook verified for {confirmedPasses.length} pass(es).
                  </p>
                </div>
              </div>

              <div className="rounded-2xl glass-inset p-3.5 grid sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <p className="text-[11px] text-[#5E5252]">Receipt No.</p>
                  <p className="font-mono font-bold text-[#780D24]">{confirmedOrder.receiptNumber}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5E5252]">Transaction ID</p>
                  <p className="font-mono font-semibold text-[#292323]">{confirmedOrder.transactionId}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#5E5252]">Method</p>
                  <p className="font-semibold text-[#292323]">
                    {confirmedOrder.paymentMethod?.replace(/_/g, ' ') || 'UPI'}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#B5122A]/15 border-t border-b border-[#B5122A]/15">
                {confirmedPasses.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-mono font-semibold text-[#292323]">{p.passCode}</p>
                      <p className="text-[#5E5252]">{p.ticketTypeName}</p>
                    </div>
                    <span className="text-[#166534] font-semibold">Active Pass</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => onViewReceipt(confirmedOrder.id)}
                  className="glass-control min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-[#780D24] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-[#B5122A]" />
                  View Payment Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="glass-cta min-h-[44px] px-5 py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                >
                  Open Pass Wallet
                </button>
              </div>
            </div>
          ) : activeOrder ? (
            /* Step 2: Reserved Gateway Checkout State */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl glass-control-selected">
                <div className="flex items-center gap-3 min-w-0">
                  <Clock className="w-5 h-5 text-[#B5122A] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#292323]">
                      Inventory Locked for Checkout
                    </p>
                    <p className="text-xs text-[#5E5252] truncate">
                      Order {activeOrder.orderNumber} · {activeOrder.providerOrderId}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-[#5E5252]">Hold expires</p>
                  <p className="font-mono tabular-nums text-base font-bold text-[#B5122A]">
                    {mm}:{ss}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl glass-inset p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#5E5252]">
                  <span>
                    {activeOrder.ticketTypeName} × {activeOrder.quantity}
                  </span>
                  <span className="font-mono tabular-nums text-[#292323] font-medium">
                    ₹{activeOrder.subtotal}
                  </span>
                </div>
                <div className="flex justify-between text-[#5E5252]">
                  <span>Platform & Cryptographic Security Fee</span>
                  <span className="font-mono tabular-nums text-[#292323] font-medium">
                    ₹{activeOrder.platformFee}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#B5122A]/15 flex justify-between font-bold text-[#292323]">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums text-base text-[#780D24]">
                    {activeOrder.totalAmount === 0 ? 'Free' : `₹${activeOrder.totalAmount}`}
                  </span>
                </div>
              </div>

              {activeOrder.totalAmount > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <p className="font-semibold text-[#5E5252]">Select Payment Method</p>
                    <span className="font-mono text-[11px] text-[#780D24] font-semibold">
                      {gatewayConfig?.gatewayMode === 'RAZORPAY_CHECKOUT' ? 'Razorpay Live Checkout' : 'Signed Gateway Verification'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Payment method">
                    {PAYMENT_OPTIONS.map((m) => (
                      <GlassRadioCard
                        key={m.id}
                        selected={paymentMethod === m.id}
                        onClick={() => setPaymentMethod(m.id)}
                        title={m.label}
                        subtitle={m.sub}
                        className="!p-3"
                      />
                    ))}
                  </div>
                </div>
              )}

              {pendingNotice && (
                <div className="rounded-2xl bg-[#D97706]/10 border border-[#D97706]/25 p-3.5 text-xs text-[#78350F] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#92400E]" />
                  <span>{pendingNotice}</span>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-[#9F1239] bg-[#B5122A]/10 border border-[#B5122A]/25 rounded-2xl p-3">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleReleaseReservation}
                    className="glass-control min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold text-[#5E5252] hover:text-[#292323] cursor-pointer"
                  >
                    Cancel & Release
                  </button>
                  {activeOrder.totalAmount > 0 && gatewayConfig?.gatewayMode !== 'RAZORPAY_CHECKOUT' && (
                    <>
                      <button
                        type="button"
                        disabled={busy || secondsLeft === 0}
                        onClick={() => submitServerVerification({ outcome: 'PENDING' })}
                        className="glass-control min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#92400E] cursor-pointer"
                      >
                        Hold Pending
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          submitServerVerification({
                            outcome: 'FAILED',
                            failureReason: 'Authorization declined by issuing bank.',
                          })
                        }
                        className="glass-control min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#780D24] cursor-pointer"
                      >
                        Simulate Failure
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busy || secondsLeft === 0}
                  onClick={handleProceedPayment}
                  className="glass-cta min-h-[44px] px-6 py-2.5 rounded-2xl disabled:opacity-50 text-sm font-semibold cursor-pointer"
                >
                  {busy
                    ? 'Verifying Payment...'
                    : activeOrder.totalAmount === 0
                      ? 'Confirm Free Registration'
                      : `Pay ₹${activeOrder.totalAmount} (${paymentMethod.replace(/_/g, ' ')})`}
                </button>
              </div>
            </div>
          ) : (
            /* Step 1: Full Event Details & Ticket Selection */
            <>
              <div className="grid sm:grid-cols-2 gap-4 text-xs text-[#5E5252]">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#B5122A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[#292323] font-semibold">Schedule</p>
                    <p>{new Date(event.startsAt).toLocaleString('en-IN')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#B5122A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[#292323] font-semibold">{event.venueName}</p>
                    <p>{event.venueAddress}</p>
                  </div>
                </div>
              </div>

              <p className="text-sm text-[#4A3F3F] leading-relaxed">{event.description}</p>

              {/* Ticket Tiers with 3D Liquid-Glass Radio Cards */}
              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-[#292323]">
                  Select Ticket Category
                </h3>
                <div className="space-y-2.5" role="radiogroup" aria-label="Ticket categories">
                  {event.ticketTypes.map((tt) => (
                    <GlassRadioCard
                      key={tt.id}
                      selected={selectedTicket?.id === tt.id}
                      onClick={() => {
                        setSelectedTicketId(tt.id);
                        setQuantity(tt.minPerOrder);
                      }}
                      title={tt.name}
                      subtitle={tt.description}
                      rightTop={tt.price === 0 ? 'Free' : `₹${tt.price}`}
                      rightBottom={`${tt.availableQty} available`}
                    />
                  ))}
                </div>
              </div>

              {selectedTicket && (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#B5122A]/12">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#5E5252]">Quantity</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(selectedTicket.minPerOrder, q - 1))}
                        className="w-11 h-11 rounded-xl glass-control text-[#292323] hover:text-[#B5122A] font-mono font-semibold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-8 text-center font-mono tabular-nums text-sm font-bold text-[#292323]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) =>
                            Math.min(selectedTicket.maxPerOrder, selectedTicket.availableQty, q + 1),
                          )
                        }
                        className="w-11 h-11 rounded-xl glass-control text-[#292323] hover:text-[#B5122A] font-mono font-semibold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || selectedTicket.availableQty < 1}
                    onClick={handleReserve}
                    className="glass-cta min-h-[44px] px-6 py-2.5 rounded-2xl disabled:opacity-50 text-sm font-semibold cursor-pointer"
                  >
                    {busy ? 'Locking Inventory...' : 'Reserve & Checkout'}
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-2xl bg-[#B5122A]/10 border border-[#B5122A]/25 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#780D24] font-medium">{errorMsg}</p>
                  {(errorMsg.includes('student') ||
                    errorMsg.includes('institution') ||
                    errorMsg.includes('college') ||
                    errorMsg.includes('department')) && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateProfile();
                      }}
                      className="text-xs font-semibold text-[#B5122A] underline cursor-pointer"
                    >
                      Verify College Profile
                    </button>
                  )}
                </div>
              )}

              {/* Terms, Cancellation & Contact */}
              <div className="pt-4 border-t border-[#B5122A]/12 grid sm:grid-cols-2 gap-4 text-xs text-[#5E5252]">
                <div className="space-y-1">
                  <p className="text-[#292323] font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#B5122A]" />
                    Terms & Cancellation
                  </p>
                  <p>{event.termsAndConditions}</p>
                  <p>{event.cancellationPolicy}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[#292323] font-semibold flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#B5122A]" />
                    Organizer Contact
                  </p>
                  <p>{event.contactEmail}</p>
                  <p className="font-mono">{event.contactPhone}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
