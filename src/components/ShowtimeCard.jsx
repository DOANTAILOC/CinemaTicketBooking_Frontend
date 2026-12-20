export default function ShowtimeCard({ id, showtime, selected, onSelect }) {
  const { start, available } = showtime;
  const soldOut = available === 0;
  const lowAvailability = Number.isInteger(available) && available > 0 && available <= 20;

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <button
        id={id}
        type="button"
        aria-pressed={selected}
        disabled={soldOut}
        onClick={onSelect}
        className={`inline-flex min-w-[76px] items-center justify-center rounded-xl border px-3.5 py-2 text-sm tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0EA1CF] disabled:cursor-not-allowed disabled:opacity-60 ${
          selected ? 'border-[#0EA1CF] bg-sky-950/50' : 'border-white/10 bg-zinc-900/60 enabled:hover:border-[#0EA1CF] enabled:hover:bg-zinc-800'
        }`}
      >
        <span className={soldOut ? 'font-semibold text-zinc-400' : 'font-bold text-white'}>
          {start}
        </span>
      </button>
      {lowAvailability && (
        <span className="text-[11px] leading-none font-medium text-amber-300 tabular-nums">
          Còn {available} ghế
        </span>
      )}
      {soldOut && (
        <span className="text-[11px] leading-none font-medium text-zinc-500">
          Hết ghế
        </span>
      )}
    </div>
  );
}
