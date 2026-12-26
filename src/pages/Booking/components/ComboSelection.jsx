import { useState, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useBookingStore } from '../../../store/bookingStore';
import { COMBOS } from '../bookingConstants';
import { fmtVND } from '../bookingUtils';

export default function ComboSelection({ booking, setBooking }) {
  const products = useBookingStore((s) => s.products);
  const fetchProducts = useBookingStore((s) => s.fetchProducts);
  const [loading, setLoading] = useState(true);
  const [imgErrors, setImgErrors] = useState({});

  useEffect(() => {
    setLoading(true);
    fetchProducts().finally(() => setLoading(false));
  }, [fetchProducts]);

  const displayList = products.length > 0
    ? products
        .filter((p) => !p.status || p.status === 'ON')
        .map((p) => ({
          id: String(p.id),
          name: p.name,
          desc: p.description,
          price: Number(p.price),
          image: p.image,
        }))
    : COMBOS;

  const hasSelectedCombos = Object.values(booking.combos || {}).some((q) => q > 0);

  const change = (id, delta) => {
    setBooking((b) => {
      const currentQty = b.combos[id] || 0;
      const nextQty = Math.max(0, currentQty + delta);
      return {
        ...b,
        combos: { ...b.combos, [id]: nextQty },
      };
    });
  };

  const clearCombos = () => {
    setBooking((b) => ({ ...b, combos: {} }));
  };

  return (
    <div className="rounded-2xl border border-white/8 overflow-hidden" style={{ background: '#1A1A1A' }}>
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/6 flex items-center justify-between gap-3">
        <div className="text-left">
          <h2 className="text-white font-bold text-sm">Combo (tuỳ chọn)</h2>
          <p className="text-zinc-400 text-xs mt-0.5">Thêm bắp nước hoặc bỏ qua để đến bước thanh toán.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {hasSelectedCombos && (
            <button
              type="button"
              onClick={clearCombos}
              className="text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              Bỏ chọn
            </button>
          )}
          {loading && (
            <div className="w-4 h-4 rounded-full border-2 border-zinc-700 border-t-[#CF0F47] animate-spin shrink-0" />
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex flex-col gap-3">
        {loading && products.length === 0 ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3.5 p-3.5 rounded-xl border border-white/6 bg-zinc-950/40 animate-pulse">
              <div className="w-24 h-16 sm:w-28 sm:h-[74px] rounded-xl shrink-0 bg-white/5" />
              <div className="flex-1 space-y-2">
                <div className="h-3 rounded w-1/2 bg-white/5" />
                <div className="h-2.5 rounded w-3/4 bg-white/5" />
                <div className="flex items-center justify-between pt-1">
                  <div className="h-3 rounded w-16 bg-white/5" />
                  <div className="flex items-center gap-1.5">
                    <div className="w-7 h-7 rounded-lg bg-white/5" />
                    <div className="w-4 h-3 rounded bg-white/5" />
                    <div className="w-7 h-7 rounded-lg bg-white/5" />
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : displayList.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-3 px-6">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-white/5">🍿</div>
            <p className="text-zinc-300 text-sm font-semibold">Chưa có combo nào</p>
            <p className="text-zinc-650 text-xs leading-relaxed">Hệ thống chưa cập nhật dữ liệu combo. Bạn có thể bỏ qua bước này.</p>
          </div>
        ) : (
          displayList.map((combo, idx) => {
            const qty = booking.combos[combo.id] || 0;
            const hasImage = combo.image && !imgErrors[combo.id];
            const isFeatured = Boolean(combo.badge) || (displayList.length % 2 === 1 && idx === 0);
            const isMultiIcon = typeof combo.icon === 'string' && Array.from(combo.icon).length > 1;
            const cardTone = qty > 0
              ? 'border-[#0EA1CF]/55 bg-sky-950/25'
              : isFeatured
                ? 'border-[#CF0F47]/45 bg-gradient-to-r from-[#CF0F47]/15 via-[#1f161b] to-zinc-900/90 shadow-lg shadow-[#CF0F47]/10 hover:border-[#CF0F47]/70'
                : 'border-white/8 bg-zinc-950/40 hover:border-white/15';

            return (
              <div
                key={combo.id}
                className={`relative overflow-hidden flex items-center gap-3.5 p-3.5 rounded-xl border transition-colors ${cardTone}`}
              >
                {isFeatured && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-[#CF0F47]/15 blur-2xl"
                  />
                )}

                <div
                  className={`relative z-10 w-24 h-16 sm:w-28 sm:h-[74px] rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                    isFeatured ? 'bg-[#CF0F47]/15 border border-[#CF0F47]/30' : 'bg-white/5'
                  }`}
                >
                  {hasImage ? (
                    <img
                      src={combo.image}
                      alt={combo.name}
                      className="w-full h-full object-cover"
                      onError={() => setImgErrors((e) => ({ ...e, [combo.id]: true }))}
                    />
                  ) : (
                    <span className={`${isMultiIcon ? 'text-xl tracking-tight' : 'text-3xl'} leading-none select-none`}>
                      {combo.icon || '🍿'}
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex-1 min-w-0 flex flex-col gap-1.5 text-left">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-white text-xs sm:text-sm font-semibold leading-snug">{combo.name}</p>
                      {combo.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#CF0F47] text-white shadow-sm shadow-[#CF0F47]/30 whitespace-nowrap">
                          {combo.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-400 text-[11px] sm:text-xs mt-0.5 leading-snug line-clamp-2">{combo.desc}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5 leading-tight">
                      <span className={`text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap ${isFeatured ? 'text-amber-400' : 'text-white'}`}>
                        {fmtVND(combo.price)}
                      </span>
                      {qty >= 2 ? (
                        <span className="text-[#CF0F47] text-[10px] sm:text-xs font-bold tabular-nums whitespace-nowrap">
                          = {fmtVND(combo.price * qty)}
                        </span>
                      ) : (
                        combo.originalPrice > combo.price && (
                          <span className="text-zinc-500 text-[10px] sm:text-xs font-medium line-through tabular-nums whitespace-nowrap">
                            {fmtVND(combo.originalPrice)}
                          </span>
                        )
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Giảm ${combo.name}`}
                        onClick={() => change(combo.id, -1)}
                        disabled={qty === 0}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-white/10 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900"
                        style={{ touchAction: 'manipulation' }}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className={`w-5 sm:w-6 text-center text-xs sm:text-sm font-bold tabular-nums select-none ${qty > 0 ? 'text-white' : 'text-zinc-500'}`}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tăng ${combo.name}`}
                        onClick={() => change(combo.id, 1)}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                          isFeatured
                            ? 'border-[#CF0F47]/45 bg-[#CF0F47]/20 text-white hover:bg-[#CF0F47] hover:border-[#CF0F47]'
                            : 'border-white/10 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white'
                        }`}
                        style={{ touchAction: 'manipulation' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
