import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, CreditCard, ShieldAlert, Smartphone, X } from 'lucide-react';
import { formatKes } from '../lib/validation';
import { validatePaymentInput, type PaymentMethod } from '../lib/workflow';

export interface PaymentRequest {
  title: string;
  subtitle: string;
  amount: number;
  currency?: string;
  onConfirm: (paymentRef: string) => Promise<void>;
}

interface PaymentModalProps {
  request: PaymentRequest | null;
  defaultPhone?: string;
  onClose: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  request,
  defaultPhone = '',
  onClose,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('mpesa_stk');
  const [phone, setPhone] = useState(defaultPhone || '+254 7');
  const [mpesaCode, setMpesaCode] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (request) {
      setMethod('mpesa_stk');
      setPhone(defaultPhone || '+254 712 345 678');
      setMpesaCode('');
      setCardLast4('');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [request, defaultPhone]);

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, submitting, onClose]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    setErrorMsg(null);
    const check = validatePaymentInput({
      method,
      phone,
      mpesaCode,
      cardLast4,
    });
    if (check.valid === false) {
      setErrorMsg(check.error);
      return;
    }

    setSubmitting(true);
    try {
      await request.onConfirm(check.reference);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to confirm payment. Check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          key="payment-modal-backdrop"
          initial={{ opacity: 0.65 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-[#1F130D]/60 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <motion.div
            key="payment-modal-sheet"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="glass-panel rounded-2xl max-w-md w-full overflow-hidden"
          >
            {/* Deep Espresso Frosted Header */}
            <div className="glass-espresso text-white px-6 py-4.5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold text-[#FACC15] tracking-wide">
                  Kenyan Shilling Milestone Checkout
                </p>
                <h3
                  id="payment-modal-title"
                  className="font-display text-lg font-bold text-white mt-0.5"
                >
                  {request.title}
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                aria-label="Close payment modal"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#E6D7C3] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirm} className="p-6 space-y-5">
              {/* Warm Amber Amount Summary */}
              <div className="glass-amber rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1F130D] truncate">
                    {request.subtitle}
                  </p>
                  <p className="text-[11px] text-[#574134] mt-0.5">
                    Instant receipt · Paybill 522533 · Account: DIASPORAPATH
                  </p>
                </div>
                <p className="font-mono text-lg font-bold text-[#1F130D] tabular-nums whitespace-nowrap shrink-0">
                  {formatKes(request.amount, request.currency || 'KES')}
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 bg-[#B91C1C]/10 rounded-xl text-xs text-[#991B1B] font-medium flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Borderless Method Tabs */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#1F130D]">
                  Select Payment Method
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 glass-subsurface rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('mpesa_stk');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[38px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      method === 'mpesa_stk'
                        ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                        : 'text-[#574134] hover:text-[#1F130D] hover:bg-white/60'
                    }`}
                  >
                    M-Pesa STK
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('mpesa_code');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[38px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      method === 'mpesa_code'
                        ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                        : 'text-[#574134] hover:text-[#1F130D] hover:bg-white/60'
                    }`}
                  >
                    M-Pesa Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('card');
                      setErrorMsg(null);
                    }}
                    className={`min-h-[38px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      method === 'card'
                        ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                        : 'text-[#574134] hover:text-[#1F130D] hover:bg-white/60'
                    }`}
                  >
                    Visa / Card
                  </button>
                </div>
              </div>

              {method === 'mpesa_stk' && (
                <div>
                  <label
                    htmlFor="mpesa-phone-input"
                    className="block text-xs font-semibold text-[#574134] mb-1.5"
                  >
                    M-Pesa Phone Number (for STK Prompt)
                  </label>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-[#785E4F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="mpesa-phone-input"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+254 712 345 678"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <p className="text-[11px] text-[#785E4F] mt-1.5">
                    Confirm your Safaricom M-Pesa number to log the STK push and unlock the milestone immediately.
                  </p>
                </div>
              )}

              {method === 'mpesa_code' && (
                <div>
                  <label
                    htmlFor="mpesa-code-input"
                    className="block text-xs font-semibold text-[#574134] mb-1.5"
                  >
                    M-Pesa SMS Transaction Reference
                  </label>
                  <input
                    id="mpesa-code-input"
                    type="text"
                    required
                    value={mpesaCode}
                    onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                    placeholder="e.g., SH84K92MPX"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono uppercase glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                  <p className="text-[11px] text-[#785E4F] mt-1.5">
                    Enter the confirmation code from your M-Pesa Paybill 522533 SMS receipt.
                  </p>
                </div>
              )}

              {method === 'card' && (
                <div>
                  <label
                    htmlFor="card-last4-input"
                    className="block text-xs font-semibold text-[#574134] mb-1.5"
                  >
                    Card Last 4 Digits (Visa / Mastercard)
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-[#785E4F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="card-last4-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={cardLast4}
                      onChange={(e) =>
                        setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="4242"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <p className="text-[11px] text-[#785E4F] mt-1.5">
                    Card charges settle in KSh and generate an instant milestone receipt.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[42px] px-4 py-2 text-xs font-semibold text-[#574134] glass-subsurface hover:bg-white rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_8px_22px_-6px_rgba(234,179,8,0.45)] transition-all cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Confirming...'
                      : `Confirm ${formatKes(request.amount, request.currency || 'KES')}`}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
