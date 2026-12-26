export const VN_DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const generateDates = (n = 10) => {
  const today = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return {
      key: d.toISOString().slice(0, 10),
      dayLabel: i === 0 ? 'Hôm nay' : VN_DAYS[d.getDay()],
      dateLabel: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      dateObj: d,
    };
  });
};

export const ALL_DATES = generateDates(10);

export const SHOWTIMES = [
  { id: 'st1', format: '2D', lang: 'Phụ đề', start: '10:00', end: '12:15', available: 85, room: 'Phòng 1' },
  { id: 'st2', format: '2D', lang: 'Phụ đề', start: '13:30', end: '15:45', available: 52, room: 'Phòng 1' },
  { id: 'st3', format: '2D', lang: 'Thuyết minh', start: '16:00', end: '18:15', available: 98, room: 'Phòng 2' },
  { id: 'st4', format: '2D', lang: 'Phụ đề', start: '18:30', end: '20:45', available: 34, room: 'Phòng 1' },
  { id: 'st5', format: '2D', lang: 'Thuyết minh', start: '20:00', end: '22:15', available: 67, room: 'Phòng 2' },
  { id: 'st6', format: '2D', lang: 'Phụ đề', start: '22:30', end: '00:45', available: 12, room: 'Phòng 1' },
];

export const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const COLS = [17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

export const getSeatType = (row) => {
  if (row === 'H') return 'couple';
  if (['D', 'E', 'F'].includes(row)) return 'vip';
  return 'normal';
};

export const SEAT_PRICE = { normal: 85_000, vip: 120_000, couple: 90_000 };

export const SOLD_SEATS = new Set([
  'C7', 'C6', 'C5',
  'D7', 'D6', 'D5',
  'B8', 'B9', 'E12', 'F9', 'G10', 'H4', 'H5'
]);

export const THEATER_LAYOUT = {
  A: { type: 'normal', cols: [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  B: { type: 'normal', cols: [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  C: { type: 'normal', cols: [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  D: { type: 'vip', cols: [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  E: { type: 'vip', cols: [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  F: { type: 'vip', cols: [17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  G: { type: 'normal', cols: [17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  H: { type: 'couple', cols: [18, 16, 14, 12, 10, 8, 6, 4, 2] }
};

export const getCouplePair = (row, col) => {
  const base = col % 2 === 0 ? col - 1 : col;
  return [`${row}${base + 1}`, `${row}${base}`];
};

export const COMBOS = [
  {
    id: 'c5',
    name: 'Combo 2 Big Extra Premium',
    desc: '1 Bắp lớn + 2 Pepsi lớn + 1 Snack rong biển Wow Mini',
    price: 149_000,
    originalPrice: 175_000,
    badge: 'Tiết kiệm 26k',
    image: '/images/Product/Combo%202%20Big%20Extra%20Premium.webp',
    icon: '🍿🥤',
  },
  {
    id: 'c1',
    name: 'Combo 2 Big Extra',
    desc: '1 Bắp lớn + 2 Pepsi lớn + 1 Snack nui giòn Rec Rec',
    price: 139_000,
    image: '/images/Product/Combo%202%20Big%20Extra.png',
    icon: '🍿🥤',
  },
  {
    id: 'c2',
    name: 'Snacking Combo 2X',
    desc: '1 Bắp lớn + 2 Pepsi lớn + 1 Gà rán giòn',
    price: 159_000,
    image: '/images/Product/Snacking%20Combo%202X.webp',
    icon: '🍿🍗',
  },
  {
    id: 'c3',
    name: 'Combo 1 Big Extra Premium',
    desc: '1 Bắp lớn + 1 Pepsi lớn + 1 Snack rong biển Wow Mini',
    price: 119_000,
    image: '/images/Product/Combo%201%20Big%20ExTra%20Premium.png',
    icon: '🍿🥤',
  },
  {
    id: 'c4',
    name: 'Combo 1 Big Extra',
    desc: '1 Bắp lớn + 1 Pepsi lớn + 1 Snack nui giòn Rec Rec',
    price: 109_000,
    image: '/images/Product/Combo%201%20Big%20Extra.webp',
    icon: '🍿🥤',
  },
];

export const PAYMENT_LOGOS = {
  VNPAY: '/images/payment/vnpay.png',
  MOMO: '/images/payment/momo.png',
  ZALOPAY: '/images/payment/zalopay.png',
  ONEPAY: '/images/payment/onepay.jpg',
};

export const PAYMENT_METHODS = [
  { id: 'VNPAY', name: 'Cổng thanh toán VNPAY', desc: 'Thanh toán quét mã QR qua ứng dụng ngân hàng hoặc thẻ ATM nội địa, thẻ quốc tế.', bg: '#005bab', letter: 'V' },
  { id: 'MOMO', name: 'Ví MoMo', desc: 'Thanh toán nhanh chóng và bảo mật qua Ví điện tử MoMo.', bg: '#a50e5f', letter: 'M' },
  { id: 'ZALOPAY', name: 'Ví ZaloPay', desc: 'Thanh toán trực tuyến dễ dàng và tiện lợi bằng ứng dụng Ví điện tử ZaloPay.', bg: '#0468e6', letter: 'Z' },
  { id: 'BANK_CARD', name: 'Thẻ ngân hàng (ATM/Visa/Mastercard)', desc: 'Thanh toán trực tiếp bằng các loại thẻ ngân hàng nội địa (ATM) hoặc quốc tế (Visa, Mastercard, JCB).', bg: '#1a56db', letter: 'C' },
];

export const PORTFOLIO_PAYMENT_METHODS = [
  ...PAYMENT_METHODS.filter(({ id }) => id !== 'BANK_CARD').map((method) => ({ ...method, desc: '' })),
  { id: 'ONEPAY', name: 'OnePay', bg: '#155b9a', letter: 'O' },
];
