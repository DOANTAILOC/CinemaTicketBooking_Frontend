import React, { useEffect, useMemo, useState, useRef, useCallback, memo } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useBookingStore } from '../../../store/bookingStore';
import { isSeatDisabledForCount, getBlockModesForTicketCount, findBestValidCandidateBlock, getActiveBlockSize } from '../bookingUtils';
import { getSeatRow, hasAisleBeforeSeat } from '../seatLayout';
import Toast from '../../../components/Toast';

const SeatCell = memo(function SeatCell({ seat, selected, previewSelected, isOrphan, disabled, onToggle, onMouseEnter, onMouseLeave, displayNumber, zoom = 1.0 }) {
  if (!seat) return null;
  const { id, row, col, type, status, price, displayName } = seat;

  const sizePx = Math.round(28 * zoom);
  const fontSizePx = Math.round(10 * zoom);
  const iconSizePx = Math.round(13 * zoom);

  const baseStyle = {
    width: `${sizePx}px`,
    height: `${sizePx}px`,
    fontSize: `${fontSizePx}px`,
    touchAction: 'manipulation',
  };

  if (status === 'booked') {
    return (
      <div className="relative group">
        <button
          disabled
          title={`Ghế ${id} đã được bán`}
          className="rounded-lg flex items-center justify-center bg-[#1E1E24] border border-[#26262B] text-zinc-600 cursor-not-allowed select-none"
          style={baseStyle}
        >
          <svg style={{ width: `${iconSizePx}px`, height: `${iconSizePx}px` }} fill="currentColor" viewBox="0 0 24 24">
            <path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" />
          </svg>
        </button>
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden md:group-hover:block bg-zinc-950/95 text-[10px] text-white px-2.5 py-1 rounded-md shadow-xl whitespace-nowrap border border-white/10 pointer-events-none z-50">
          Ghế {id} - Đã bán
        </div>
      </div>
    );
  }

  if (status === 'held') {
    return (
      <div className="relative group">
        <button
          disabled
          title={`Ghế ${id} đang được người khác giữ tạm`}
          className="rounded-lg flex items-center justify-center bg-purple-950/60 border border-purple-500/45 text-purple-300/70 font-semibold cursor-not-allowed select-none"
          style={baseStyle}
        >
          <span>{displayNumber}</span>
        </button>
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden md:group-hover:block bg-purple-950 text-[10px] text-purple-200 px-2.5 py-1 rounded-md shadow-xl whitespace-nowrap border border-purple-500/50 pointer-events-none z-50">
          Ghế {displayName || id} - Đang giữ tạm
        </div>
      </div>
    );
  }

  if (disabled) {
    return (
      <div className="relative group">
        <button
          disabled
          className="rounded-lg flex items-center justify-center bg-transparent border border-dashed border-zinc-600/60 cursor-not-allowed select-none opacity-40"
          style={baseStyle}
        />
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden md:group-hover:block bg-zinc-950/95 text-[10px] text-white px-2.5 py-1 rounded-md shadow-xl whitespace-nowrap border border-white/10 pointer-events-none z-50">
          Ghế {id} - Không thể chọn
        </div>
      </div>
    );
  }

  let btnClasses = "seat-avail rounded-lg flex items-center justify-center transition-all duration-100 select-none ";
  let textStyle = {};

  if (selected) {
    btnClasses += "seat-sel bg-[#0EA1CF] border-2 border-[#0EA1CF] text-zinc-950 font-black shadow-[0_0_12px_rgba(14,161,207,0.5)] active:opacity-80 cursor-pointer";
    textStyle = { color: '#09090b', fontWeight: 900, opacity: 1 };
  } else if (previewSelected) {
    btnClasses += "bg-[#0EA1CF]/30 border-2 border-[#0EA1CF] text-white font-extrabold ring-2 ring-[#0EA1CF]/60 shadow-[0_0_12px_rgba(14,161,207,0.4)] cursor-pointer";
    textStyle = { color: '#ffffff', fontWeight: 800, opacity: 1 };
  } else if (isOrphan) {
    btnClasses += "bg-amber-500/20 border-2 border-amber-500 text-amber-300 ring-2 ring-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.8)] animate-pulse cursor-pointer";
    textStyle = { color: '#fcd34d', fontWeight: 800, opacity: 1 };
  } else {
    if (type === 'vip') {
      btnClasses += "bg-[#241A12] border-2 border-[#F59E0B]/70 text-[#F59E0B]/70 hover:border-[#F59E0B] hover:text-[#F59E0B] active:bg-[#F59E0B]/20 cursor-pointer font-semibold";
      textStyle = { color: 'rgba(245, 158, 11, 0.75)', opacity: 0.75 };
    } else {
      btnClasses += "bg-[#1C1926] border-2 border-zinc-600/80 text-zinc-300 hover:border-zinc-400 hover:text-white active:bg-zinc-800/60 cursor-pointer font-medium";
      textStyle = { color: '#d4d4d8', opacity: 0.9 };
    }
  }

  return (
    <div className="relative group">
      <button
        disabled={disabled}
        onClick={() => onToggle(row, col)}
        onMouseEnter={() => onMouseEnter && onMouseEnter(row, col)}
        onMouseLeave={() => onMouseLeave && onMouseLeave()}
        className={btnClasses}
        style={baseStyle}
      >
        <span style={textStyle}>{displayNumber}</span>
      </button>
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden md:group-hover:block bg-zinc-950/95 text-[10px] text-white px-2.5 py-1 rounded-md shadow-xl whitespace-nowrap border border-white/10 pointer-events-none z-50">
        {`Ghế ${id} - ${type === 'vip' ? 'VIP' : 'Thường'}`}
      </div>
    </div>
  );
});

const CoupleSeatCell = memo(function CoupleSeatCell({
  row,
  leftCol,
  rightCol,
  seatL,
  seatR,
  selected,
  disabled,
  onToggle,
  displayNumberL,
  displayNumberR,
  seatSizePx,
  fontSizePx,
  iconSizePx,
  gapPx,
}) {
  if (!seatL || !seatR) return null;

  const idL = `${row}${leftCol}`;
  const idR = `${row}${rightCol}`;

  const btnWidth = 2 * seatSizePx + gapPx;
  const btnStyle = {
    width: `${btnWidth}px`,
    height: `${seatSizePx}px`,
    fontSize: `${fontSizePx}px`,
    touchAction: 'manipulation',
  };

  const eitherSold = seatL.status === 'booked' || seatR.status === 'booked';
  const eitherHeld = seatL.status === 'held' || seatR.status === 'held';

  if (eitherSold) {
    return (
      <button
        disabled
        style={btnStyle}
        title={`Ghế đôi ${idL}-${idR} - Đã bán`}
        className="rounded-lg flex items-center justify-center bg-[#1E1E24] border border-[#26262B] text-zinc-600 cursor-not-allowed select-none"
      >
        <svg style={{ width: `${iconSizePx}px`, height: `${iconSizePx}px` }} fill="currentColor" viewBox="0 0 24 24">
          <path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" />
        </svg>
      </button>
    );
  }

  if (eitherHeld) {
    return (
      <button
        disabled
        style={btnStyle}
        title={`Ghế đôi ${idL}-${idR} - Đang giữ tạm`}
        className="rounded-lg flex items-center justify-around bg-purple-950/60 border border-purple-500/45 text-purple-300/70 font-semibold cursor-not-allowed select-none"
      >
        <span>{displayNumberL}</span>
        <span>{displayNumberR}</span>
      </button>
    );
  }

  let btnClass = "rounded-lg flex items-center justify-around transition-colors duration-100 select-none ";
  let textStyle = {};

  if (selected) {
    btnClass += "bg-[#0EA1CF] border-2 border-[#0EA1CF] text-zinc-950 font-black shadow-[0_0_12px_rgba(14,161,207,0.5)] active:opacity-80 cursor-pointer";
    textStyle = { color: '#09090b', fontWeight: 900, opacity: 1 };
  } else if (disabled) {
    btnClass += "bg-transparent border border-dashed border-zinc-600/60 opacity-35 cursor-not-allowed";
    textStyle = { color: '#71717a', opacity: 0.6 };
  } else {
    btnClass += "bg-[#26121F] border-2 border-[#EC4899]/80 text-[#EC4899]/90 hover:border-[#EC4899] hover:text-[#EC4899] active:bg-[#EC4899]/20 cursor-pointer font-semibold";
    textStyle = { color: 'rgba(244, 114, 182, 0.9)', opacity: 0.9 };
  }

  return (
    <button
      disabled={disabled}
      onClick={() => onToggle(row, leftCol)}
      className={btnClass}
      style={btnStyle}
      title={`Ghế đôi ${idL}-${idR}`}
    >
      <span style={textStyle}>{displayNumberL}</span>
      <span style={textStyle}>{displayNumberR}</span>
    </button>
  );
});

export default function SeatSelection({ booking, setBooking, pushToast, toasts }) {
  const {
    layout,
    selectedSeats,
    toggleSeat,
    toggleSeatBlock,
    releaseSeatBlock,
    roomConfig,
    ticketCount,
    setTicketCount,
    audienceSelection,
    setAudienceSelection,
  } = useBookingStore();

  const [zoom, setZoom] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 0.75 : 1.0));
  const [openQtyPicker, setOpenQtyPicker] = useState(null);
  const hasAutoZoomedRef = useRef(false);

  // Lotte Cinema Block Modes
  const blockModes = useMemo(() => getBlockModesForTicketCount(ticketCount), [ticketCount]);
  const [selectedBlockSize, setSelectedBlockSize] = useState(2);
  const [hoveredBlockIds, setHoveredBlockIds] = useState(new Set());

  const targetBlockSize = useMemo(() => {
    return getActiveBlockSize(ticketCount, selectedSeats.length, selectedBlockSize);
  }, [ticketCount, selectedSeats.length, selectedBlockSize]);

  // Auto update selectedBlockSize when ticketCount or blockModes change
  useEffect(() => {
    if (blockModes.length > 0) {
      const exists = blockModes.some((m) => m.size === selectedBlockSize);
      if (!exists) {
        setSelectedBlockSize(blockModes[0].size);
      }
    }
  }, [ticketCount, blockModes, selectedBlockSize]);

  // WebSocket realtime sync được quản lý ở Booking/index.jsx (tầng cha) để tồn tại xuyên suốt mọi bước

  const selectedIds = useMemo(() => new Set(selectedSeats.map((s) => s.id)), [selectedSeats]);
  const isMaxReached = selectedSeats.length >= ticketCount;

  // Calculate max cols
  const maxColsInLayout = useMemo(() => {
    let max = 0;
    roomConfig.rows.forEach((row) => {
      const cols = roomConfig.layout[row]?.cols ?? [];
      if (cols.length > 0 && cols[0] > max) {
        max = cols[0];
      }
    });
    return max;
  }, [roomConfig]);

  // Auto-zoom on load: 1.0 (100%) for PC/Desktop (>= 768px), 0.75 (75%) for Mobile (< 768px)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 768) {
        setZoom(0.75);
      } else {
        setZoom(1.0);
      }
    }
  }, []);

  const ALL_COLS = useMemo(() => {
    return Array.from({ length: maxColsInLayout }, (_, i) => maxColsInLayout - i);
  }, [maxColsInLayout]);

  const seatDisplayNumbers = useMemo(() => {
    const mapping = {};
    roomConfig.rows.forEach((row) => {
      const rowLayout = roomConfig.layout[row];
      if (!rowLayout) return;

      const cols = rowLayout.cols;
      const sortedCols = [...cols].sort((a, b) => a - b);

      mapping[row] = {};
      let counter = 1;
      sortedCols.forEach((col) => {
        mapping[row][col] = counter++;
      });
    });
    return mapping;
  }, [roomConfig]);

  const couplePairsByRow = useMemo(() => {
    const pairs = {};
    roomConfig.rows.forEach((row) => {
      const rowLayout = roomConfig.layout[row];
      if (!rowLayout || rowLayout.type !== 'couple') return;

      const cols = rowLayout.cols;
      const sortedCols = [...cols].sort((a, b) => a - b);

      pairs[row] = [];
      for (let i = 0; i < sortedCols.length; i += 2) {
        const c1 = sortedCols[i];
        const c2 = sortedCols[i + 1];
        if (c1 !== undefined && c2 !== undefined) {
          pairs[row].push([c2, c1]);
        }
      }
    });
    return pairs;
  }, [roomConfig]);

  const rowSeatsMap = useMemo(() => {
    return Object.fromEntries(roomConfig.rows.map((row) => [row, getSeatRow(roomConfig, layout, row)]));
  }, [roomConfig, layout]);

  // Block Hover Handler (Bo pass hover calculation on mobile touch screens)
  const handleMouseEnter = useCallback((row, col) => {
    if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
    const rowSeats = rowSeatsMap[row] || [];
    const seatObj = layout[`${row}${col}`];
    if (!seatObj || seatObj.status === 'booked' || seatObj.status === 'held') {
      setHoveredBlockIds(new Set());
      return;
    }
    const colIdx = rowSeats.findIndex((s) => s.id === seatObj.id);
    if (colIdx === -1) return;

    if (selectedIds.has(seatObj.id)) {
      let startIdx = colIdx;
      while (startIdx > 0 && selectedIds.has(rowSeats[startIdx - 1]?.id)) {
        startIdx--;
      }
      let endIdx = colIdx;
      while (endIdx < rowSeats.length - 1 && selectedIds.has(rowSeats[endIdx + 1]?.id)) {
        endIdx++;
      }
      setHoveredBlockIds(new Set(rowSeats.slice(startIdx, endIdx + 1).map((s) => s.id)));
      return;
    }

    const activeSize = targetBlockSize || 1;
    if (activeSize <= 1) {
      setHoveredBlockIds(new Set());
      return;
    }

    const candidate = findBestValidCandidateBlock(colIdx, activeSize, rowSeats, selectedIds);
    if (candidate && candidate.length > 0) {
      setHoveredBlockIds(new Set(candidate.map((s) => s.id)));
      return;
    }
    setHoveredBlockIds(new Set());
  }, [layout, rowSeatsMap, selectedIds, targetBlockSize]);

  const handleMouseLeave = useCallback(() => {
    if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
    setHoveredBlockIds(new Set());
  }, []);

  const orphanSeatIds = useBookingStore((s) => s.orphanSeatIds) || [];
  const setOrphanSeatIds = useBookingStore((s) => s.setOrphanSeatIds);

  const handleToggle = useCallback((row, col) => {
    const seatObj = layout[`${row}${col}`];
    if (!seatObj || seatObj.status === 'booked' || seatObj.status === 'held') return;

    if (orphanSeatIds.length > 0) {
      setOrphanSeatIds([]);
    }

    toggleSeat(row, col, pushToast);
  }, [layout, orphanSeatIds, setOrphanSeatIds, toggleSeat, pushToast]);
  // Dynamic values based on zoom level
  const rowLabelWidthPx = Math.round(20 * zoom);
  const rowLabelFontSizePx = Math.round(11 * zoom);
  const aisleWidthPx = Math.round(16 * zoom);
  const gapPx = Math.max(2, Math.round(4 * zoom));
  const rowGapPx = Math.max(4, Math.round(8 * zoom));

  const seatSizePx = Math.round(28 * zoom);
  const fontSizePx = Math.round(10 * zoom);
  const iconSizePx = Math.round(14 * zoom);

  const seatBlockWidth = maxColsInLayout * (28 + 4) * zoom + (rowLabelWidthPx * 2) + 40;

  return (
    <>
      <div className="rounded-2xl border border-white/8 overflow-hidden flex flex-col gap-0" style={{ background: '#1A1A1A' }}>
        {/* Room Header */}
        <div className="px-5 py-3 border-b border-white/6 flex flex-wrap items-center justify-between gap-3" style={{ background: '#1A1A1A' }}>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#CF0F47]" />
            <h3 className="text-white font-bold text-sm uppercase tracking-wider">
              {roomConfig.name || 'Phòng Chiếu'}
            </h3>
          </div>

          <div className="flex items-center gap-3">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-zinc-950/60 p-0.5 rounded-lg border border-white/8">
              <button
                type="button"
                onClick={() => setZoom(z => Math.max(z - 0.1, 0.55))}
                className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer animate-none"
                title="Thu nhỏ sơ đồ ghế"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-zinc-300 font-bold px-1 min-w-[32px] text-center select-none">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom(z => Math.min(z + 0.1, 1.35))}
                className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer animate-none"
                title="Phóng to sơ đồ ghế"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-[11px] text-zinc-400 font-semibold bg-zinc-800 px-2.5 py-1 rounded-md border border-zinc-700/50">
              Đã chọn: {selectedSeats.length}/{ticketCount} ghế
            </span>
          </div>
        </div>

        {/* Seat Selection Grid */}
        <div className="w-full pt-6 pb-6 text-center flex flex-col items-center" style={{ background: '#0F0F0F' }}>
          {/* Audience selection panel */}
          <div className="mb-4 w-[calc(100%-2rem)] max-w-4xl bg-zinc-900/70 backdrop-blur-md px-4 py-3.5 md:px-5 rounded-2xl border border-zinc-800/90 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-3.5 relative z-30">
            {/* Left: Summary label */}
            <div className="flex items-center justify-between pb-2.5 border-b border-white/6 md:block md:pb-0 md:border-b-0 text-left">
              <span className="text-white text-sm font-bold block">Chọn loại vé &amp; Số lượng</span>
              <span className="text-zinc-400 text-xs md:hidden tabular-nums">
                <span className={ticketCount > 0 ? 'text-white font-semibold' : ''}>
                  {ticketCount}/8
                </span>{' '}
                vé
              </span>
              <span className="hidden md:block text-zinc-400 text-xs mt-0.5 tabular-nums">
                Tối đa 8 vé · Đã chọn{' '}
                <span className={ticketCount > 0 ? 'text-white font-semibold' : ''}>
                  {ticketCount}/8
                </span>
              </span>
            </div>

            {/* Right: Stacked borderless rows on mobile, inline pills on desktop */}
            <div className="flex flex-col divide-y divide-white/6 md:flex-row md:flex-wrap md:items-center md:justify-end md:gap-2.5 md:divide-y-0">
              {['Người lớn', 'U22', 'Trẻ nhỏ'].map((audType, idx) => {
                const audCount = audienceSelection[audType] || 0;
                const maxForThisType = 8 - (ticketCount - audCount);
                const isActive = audCount > 0;
                const desktopAlignClass =
                  idx === 0
                    ? 'md:inset-x-auto md:left-0'
                    : idx === 1
                      ? 'md:inset-x-auto md:left-1/2 md:-translate-x-1/2'
                      : 'md:inset-x-auto md:right-0';

                return (
                  <div
                    key={audType}
                    className={`static md:relative flex items-center justify-between gap-3 py-2.5 first:pt-0.5 last:pb-0.5 md:px-3 md:py-2 md:first:pt-2 md:last:pb-2 md:rounded-xl md:border transition-colors ${
                      isActive
                        ? 'md:border-[#0EA1CF]/50 md:bg-sky-950/25'
                        : 'md:border-white/8 md:bg-zinc-950/60'
                    }`}
                  >
                    <span className="text-xs font-semibold text-zinc-100 select-none">{audType}</span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Giảm vé ${audType}`}
                        disabled={audCount <= 0}
                        onClick={() => {
                          setOpenQtyPicker(null);
                          setAudienceSelection({ ...audienceSelection, [audType]: Math.max(0, audCount - 1) });
                        }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/10 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900"
                        style={{ touchAction: 'manipulation' }}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Chọn nhanh số lượng vé ${audType}`}
                        aria-expanded={openQtyPicker === audType}
                        onClick={() => setOpenQtyPicker((prev) => (prev === audType ? null : audType))}
                        className={`w-7 h-7 rounded-lg text-center text-sm font-bold tabular-nums hover:bg-white/10 hover:text-white transition-colors cursor-pointer select-none ${
                          isActive ? 'text-white' : 'text-zinc-500'
                        }`}
                        style={{ touchAction: 'manipulation' }}
                        title="Bấm để chọn nhanh số lượng"
                      >
                        {audCount}
                      </button>

                      <button
                        type="button"
                        aria-label={`Tăng vé ${audType}`}
                        disabled={audCount >= maxForThisType}
                        onClick={() => {
                          setOpenQtyPicker(null);
                          setAudienceSelection({ ...audienceSelection, [audType]: Math.min(maxForThisType, audCount + 1) });
                        }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/10 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900"
                        style={{ touchAction: 'manipulation' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {openQtyPicker === audType && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setOpenQtyPicker(null)} />
                        <div className={`absolute inset-x-0 top-full mt-2 z-50 md:w-max ${desktopAlignClass} bg-zinc-900 border border-zinc-700/80 rounded-xl shadow-2xl p-3`}>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-semibold text-zinc-400">
                              Chọn nhanh · <span className="text-white">{audType}</span>
                            </span>
                            <button
                              type="button"
                              aria-label="Đóng"
                              onClick={() => setOpenQtyPicker(null)}
                              className="text-xs leading-none text-zinc-400 hover:text-white px-1 py-0.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: maxForThisType + 1 }, (_, v) => {
                              const isSelected = audCount === v;
                              return (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => {
                                    setAudienceSelection({ ...audienceSelection, [audType]: v });
                                    setOpenQtyPicker(null);
                                  }}
                                  className={`flex-1 md:flex-none md:w-8 h-8 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer flex items-center justify-center ${
                                    isSelected
                                      ? 'bg-[#CF0F47] text-white'
                                      : 'bg-zinc-950/80 text-zinc-300 border border-white/8 hover:bg-zinc-800 hover:text-white'
                                  }`}
                                  style={{ touchAction: 'manipulation' }}
                                >
                                  {v}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Seat legend stays visible above the horizontally scrolling map */}
          <div role="group" aria-label="Chú giải sơ đồ ghế" className="mb-4 w-[calc(100%-2rem)] max-w-4xl px-2 py-1.5">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 select-none">
              {/* Group 1: Seat types */}
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#1C1926] border border-zinc-500/80 shrink-0" />
                  <span className="text-zinc-300 font-medium text-[11px] sm:text-xs">Thường</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#241A12] border border-[#F59E0B] shrink-0" />
                  <span className="text-zinc-300 font-medium text-[11px] sm:text-xs">VIP</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#26121F] border border-[#EC4899] shrink-0" />
                  <span className="text-zinc-300 font-medium text-[11px] sm:text-xs">Ghế đôi</span>
                </div>
              </div>

              <span aria-hidden="true" className="hidden lg:block w-px h-3.5 bg-white/12" />

              {/* Group 2: Seat statuses */}
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#0EA1CF] border border-[#0EA1CF] shadow-[0_0_8px_rgba(14,161,207,0.45)] shrink-0" />
                  <span className="text-zinc-400 font-medium text-[11px] sm:text-xs">Đang chọn</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-purple-950/60 border border-purple-500/45 shrink-0" />
                  <span className="text-zinc-400 font-medium text-[11px] sm:text-xs">Đang giữ</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-[#1E1E24] border border-zinc-700 flex items-center justify-center text-zinc-500 shrink-0">
                    <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24">
                      <path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="text-zinc-400 font-medium text-[11px] sm:text-xs">Đã bán</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-transparent border border-dashed border-zinc-500/70 shrink-0" />
                  <span className="text-zinc-400 font-medium text-[11px] sm:text-xs">Không thể chọn</span>
                </div>
              </div>
            </div>
          </div>

          {/* Swipe gesture tip for mobile */}
          <div className="md:hidden flex items-center justify-center gap-1.5 text-zinc-500 text-[10px] font-bold mb-4 animate-pulse select-none">
            <span>↔ Vuốt ngang để xem thêm / Nhấp +/- để thu phóng</span>
          </div>

          {/* Seat Map Horizontal Scroll Container */}
          <div className="w-full overflow-x-auto pb-6 px-5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent select-none">
            <div className="mx-auto w-fit min-w-max flex flex-col items-center py-2">

              {/* Screen curve */}
              <div className="relative w-full mb-10 mt-2 text-center" style={{ width: '100%', maxWidth: `${seatBlockWidth}px`, minWidth: '280px' }}>
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4/5 h-8 bg-sky-500/10 blur-xl rounded-full" />
                <div className="w-full h-2 border-t-[3px] border-sky-400/30 rounded-[100%] shadow-[0_-3px_10px_rgba(14,161,207,0.15)]" />
                <p className="text-zinc-500 text-[10px] uppercase font-bold tracking-[0.2em] mt-2">Màn hình</p>
              </div>

              {/* Rows */}
              <div className="flex flex-col w-full animate-fadeIn" style={{ gap: `${rowGapPx}px` }}>
                {roomConfig.rows.map((row) => {
                  const type = roomConfig.layout[row]?.type || 'normal';
                  const rowLayout = roomConfig.layout[row];
                  if (!rowLayout) return null;

                  const isCouple = type === 'couple';
                  const isVIPRow = type === 'vip';
                  const rowPairs = couplePairsByRow[row] || [];

                  return (
                    <div key={row} className="flex flex-col w-full" style={{ gap: `${rowGapPx}px` }}>
                      {row === 'F' && roomConfig.rows.includes('F') && roomConfig.rows.includes('E') && roomConfig.name === 'Phòng Chiếu 1' && (
                        <div style={{ height: `${24 * zoom}px` }} />
                      )}
                      <div className="flex items-center justify-between w-full" style={{ gap: `${gapPx}px` }}>
                        <span className="text-center font-bold" style={{ width: `${rowLabelWidthPx}px`, fontSize: `${rowLabelFontSizePx}px`, color: isCouple ? '#CF0F47' : isVIPRow ? '#fbbf24' : '#555' }}>
                          {row}
                        </span>

                        <div className={`flex items-center${isMaxReached ? ' seats-maxed' : ''}`} style={{ gap: `${gapPx}px` }}>
                          {ALL_COLS.map((col) => {
                            const activePair = rowPairs.find((p) => p[0] === col);
                            const isRightOfPair = rowPairs.some((p) => p[1] === col);

                            if (isCouple) {
                              if (isRightOfPair) return null;
                              if (!activePair) {
                                return <div key={col} style={{ width: `${seatSizePx}px`, height: `${seatSizePx}px` }} />;
                              }
                            } else {
                              if (!rowLayout.cols.includes(col)) return <div key={col} style={{ width: `${28 * zoom}px`, height: `${28 * zoom}px` }} />;
                            }

                            const showAisleBefore = hasAisleBeforeSeat(roomConfig, row, col);

                            return (
                              <div key={col} className="flex items-center">
                                {showAisleBefore && <div className="shrink-0" style={{ width: `${aisleWidthPx}px` }} />}
                                {isCouple ? (
                                  <CoupleSeatCell
                                    row={row}
                                    leftCol={activePair[0]}
                                    rightCol={activePair[1]}
                                    seatL={layout[`${row}${activePair[0]}`]}
                                    seatR={layout[`${row}${activePair[1]}`]}
                                    selected={selectedIds.has(`${row}${activePair[0]}`) && selectedIds.has(`${row}${activePair[1]}`)}
                                    disabled={!selectedIds.has(`${row}${activePair[0]}`) && (selectedSeats.length + 2 > ticketCount)}
                                    onToggle={handleToggle}
                                    displayNumberL={seatDisplayNumbers[row]?.[activePair[0]] || activePair[0]}
                                    displayNumberR={seatDisplayNumbers[row]?.[activePair[1]] || activePair[1]}
                                    seatSizePx={seatSizePx}
                                    fontSizePx={fontSizePx}
                                    iconSizePx={iconSizePx}
                                    gapPx={gapPx}
                                  />
                                ) : (
                                  <SeatCell
                                    seat={layout[`${row}${col}`]}
                                    selected={selectedIds.has(`${row}${col}`)}
                                    isOrphan={orphanSeatIds.includes(`${row}${col}`)}
                                    disabled={false}
                                    onToggle={handleToggle}
                                    displayNumber={seatDisplayNumbers[row]?.[col] || col}
                                    zoom={zoom}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <span className="text-center font-bold" style={{ width: `${rowLabelWidthPx}px`, fontSize: `${rowLabelFontSizePx}px`, color: isCouple ? '#CF0F47' : isVIPRow ? '#fbbf24' : '#555' }}>
                          {row}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

        </div>
      </div>
      <Toast toasts={toasts} position="bottom-center" />

      {/* Custom Styles for Scrollbars */}
      <style>{`
        .scrollbar-thin::-webkit-scrollbar {
          height: 6px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.02);
          border-radius: 9999px;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.15);
          border-radius: 9999px;
          border: 1px solid rgba(0, 0, 0, 0.2);
        }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.3);
        }

        /* When max seats reached: disable all available-unselected seats via CSS.
           This is a single DOM class change, NOT a React re-render of each cell. */
        .seats-maxed .seat-avail:not(.seat-sel) {
          opacity: 0.28;
          cursor: not-allowed;
          pointer-events: none;
        }
        /* Keep couple-avail cells disabled too when maxed */
        .seats-maxed .couple-avail:not(.couple-sel) {
          opacity: 0.28;
          cursor: not-allowed;
          pointer-events: none;
        }
      `}</style>
    </>
  );
}
