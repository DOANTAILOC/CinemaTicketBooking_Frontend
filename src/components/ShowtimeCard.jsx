export default function ShowtimeCard({ id, showtime, formatLabel, selected, onSelect }) {
  const { start, end, room, available } = showtime;
  const soldOut = available === 0;
  const lowAvailability = Number.isInteger(available) && available > 0 && available <= 20;
  const availabilityLabel = soldOut ? 'Hết ghế'
    : Number.isInteger(available) && available > 0 ? `Còn ${available} ghế`
      : 'Chưa rõ số ghế';

  return (
    <button
      id={id}
      type="button"
      aria-pressed={selected}
      disabled={soldOut}
      onClick={onSelect}
      className={`flex w-34 shrink-0 flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0EA1CF] disabled:cursor-not-allowed disabled:opacity-60 ${
        selected ? 'border-[#0EA1CF] bg-sky-950/50' : 'border-white/10 bg-zinc-900/60 enabled:hover:border-[#0EA1CF] enabled:hover:bg-zinc-800'
      }`}
    >
      <span className="flex flex-wrap items-baseline gap-x-1.5 text-zinc-300 tabular-nums">
        <span className="text-base leading-tight font-bold text-white">{start}</span>
        {end && <span className="text-[11px]">– {end}</span>}
      </span>
      <span className="text-[11px] leading-snug text-zinc-300">
        {room && <span className="block font-medium">{room}</span>}
        <span className="block">{formatLabel}</span>
      </span>
      <span className={`mt-auto border-t border-white/10 pt-1.5 text-[11px] font-semibold ${lowAvailability ? 'text-amber-300' : 'text-zinc-300'}`}>
        {availabilityLabel}
      </span>
    </button>
  );
}
