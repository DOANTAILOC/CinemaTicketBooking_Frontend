export function hasAisleBeforeSeat(roomConfig, row, col) {
  return roomConfig.aisles?.includes(col) ||
    (roomConfig.centerAisle === col && roomConfig.layout[row]?.type !== 'vip');
}

export function getSeatRow(roomConfig, layout, row) {
  const cols = [...(roomConfig.layout[row]?.cols ?? [])].sort((a, b) => b - a);
  const seats = [];

  cols.forEach((col, index) => {
    const previousCol = cols[index - 1];
    if (index > 0 && (hasAisleBeforeSeat(roomConfig, row, col) || previousCol - col > 1)) {
      seats.push({ id: `walkway-${row}-${col}`, type: 'walkway' });
    }

    const id = `${row}${col}`;
    seats.push(layout[id] ?? { id, row, col, status: 'available' });
  });

  return seats;
}

export function findOrphanSeats(selectedSeats, layout, roomConfig) {
  const selectedIds = new Set(selectedSeats.map(({ id }) => id));
  const selectedRows = new Set(selectedSeats.map(({ row }) => row));
  const orphans = [];

  const isBlocked = (seat) => !seat || seat.type === 'walkway' ||
    seat.status === 'booked' || seat.status === 'held' || selectedIds.has(seat.id);

  for (const row of selectedRows) {
    if (roomConfig.layout[row]?.type === 'couple') continue;

    const seats = getSeatRow(roomConfig, layout, row);
    seats.forEach((seat, index) => {
      if (isBlocked(seat)) return;

      const left = seats[index - 1];
      const right = seats[index + 1];
      const bordersSelection = selectedIds.has(left?.id) || selectedIds.has(right?.id);

      if (bordersSelection && isBlocked(left) && isBlocked(right)) {
        orphans.push(seat.id);
      }
    });
  }

  return orphans;
}
