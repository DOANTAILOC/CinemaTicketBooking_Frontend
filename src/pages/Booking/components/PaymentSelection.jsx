import { useState } from 'react';
import { PAYMENT_LOGOS, PAYMENT_METHODS, PORTFOLIO_PAYMENT_METHODS } from '../bookingConstants';
import { PORTFOLIO_DEMO, USE_MOCK } from '../../../services/apiConfig';
import { useBookingStore } from '../../../store/bookingStore';
import Toast from '../../../components/Toast';

// Map of styling configurations for database payment methods
const methodStyling = {
  'MOMO': { bg: '#a50e5f', letter: 'M' },
  'ZALOPAY': { bg: '#0468e6', letter: 'Z' },
  'VNPAY': { bg: '#005bab', letter: 'V' },
  'BANK_CARD': { bg: '#1a56db', letter: 'C' },
  'CASH': { bg: '#15803d', letter: '₫' },
};

export default function PaymentSelection({ booking, setBooking }) {
  const dbPaymentMethods = useBookingStore((state) => state.paymentMethods);
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'warning', title) => {
    const id = Date.now();
    setToasts([{ id, message, type, title }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };
  const removeToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  // If we have payment methods loaded from backend, use them. Otherwise fallback to hardcoded constants.
  const rawMethods = dbPaymentMethods.length > 0
    ? dbPaymentMethods
        .filter(pm => pm.status === 'ON')
        .map(pm => {
          const code = pm.code.toUpperCase();
          const style = methodStyling[code] || { bg: '#3f3f46', letter: 'P' };
          return {
            id: code,
            name: pm.name,
            desc: pm.description,
            bg: style.bg,
            letter: style.letter,
            logo: pm.logo,
            disabled: false,
          };
        })
    : PAYMENT_METHODS;

  const displayedMethods = PORTFOLIO_DEMO ? PORTFOLIO_PAYMENT_METHODS : rawMethods;

  const handleSelectMethod = (id, name) => {
    const target = displayedMethods.find((m) => m.id === id);
    if (target?.disabled) {
      addToast(`Cổng thanh toán ${name} đang bảo trì, vui lòng chọn VNPAY`, 'warning', 'Phương thức bảo trì');
      return;
    }
    setToasts([]);
    setBooking((p) => ({ ...p, payment: id }));
  };

  return (
    <div className="rounded-2xl border border-white/8 overflow-hidden relative" style={{ background: '#1A1A1A' }}>
      <Toast toasts={toasts} onRemove={removeToast} position="bottom-center" />

      <div className="px-5 py-4 border-b border-white/6 text-left">
        <h2 className="text-white font-bold text-sm">Phương thức thanh toán</h2>
        <p className="text-zinc-400 text-xs mt-0.5">
          {PORTFOLIO_DEMO ? 'Các phương thức dưới đây đều là mô phỏng. Không cần nhập thông tin thanh toán.' : 'Chọn phương thức thanh toán phù hợp'}
        </p>
      </div>
      <div className="p-3.5 space-y-2">
        {displayedMethods.map((pm) => {
          const sel = booking.payment === pm.id;
          const mockBankCard = USE_MOCK && pm.id === 'BANK_CARD';
          const name = mockBankCard ? 'Thẻ ngân hàng · OnePay (mô phỏng)' : pm.name;
          const logo = (mockBankCard ? PAYMENT_LOGOS.ONEPAY : PAYMENT_LOGOS[pm.id]) || pm.logo;
          return (
            <button
              type="button"
              key={pm.id}
              onClick={() => handleSelectMethod(pm.id, name)}
              aria-pressed={sel}
              className={`w-full text-left flex items-center gap-4 p-3.5 rounded-xl border cursor-pointer transition-colors group select-none ${
                sel
                  ? 'border-[#0EA1CF]/60 bg-sky-950/25'
                  : 'border-white/6 bg-transparent hover:bg-white/4 hover:border-white/15'
              }`}
            >
              <div
                className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all"
                style={{ borderColor: sel ? '#0EA1CF' : '#444' }}
              >
                {sel && <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#0EA1CF' }} />}
              </div>
              
              {logo ? (
                <div className="w-12 h-10 rounded-lg overflow-hidden bg-white flex items-center justify-center shrink-0 p-1">
                  <img src={logo} alt="" className="w-full h-full object-contain" />
                </div>
              ) : (
                <div
                  className="w-12 h-10 rounded-lg flex items-center justify-center font-bold text-white text-sm shrink-0"
                  style={{ background: pm.bg }}
                >
                  {pm.letter}
                </div>
              )}

              <div className="flex-grow text-left">
                <p className="text-white text-sm font-semibold">{name}</p>
                {pm.desc && <p className="text-zinc-500 text-xs mt-0.5">{pm.desc}</p>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
