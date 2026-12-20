import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Copy, Check, CreditCard, Download } from 'lucide-react';
import { getNowShowing } from '../../services/movieService';
import { useBookingStore } from '../../store/bookingStore';
import { useAuthStore } from '../../store/authStore';
import { ALL_DATES, SHOWTIMES, COMBOS, PAYMENT_LOGOS } from './bookingConstants';
import { formatTimer, generateVnPayUrl, fmtVND, groupSeatsByDisplay } from './bookingUtils';
import { findOrphanSeats } from './seatLayout';
import { PORTFOLIO_DEMO, USE_MOCK } from '../../services/apiConfig';
import apiClient from '../../services/apiClient';

// Sub-components
import StepIndicator from './components/StepIndicator';
import ShowtimeSelection from './components/ShowtimeSelection';
import SeatSelection from './components/SeatSelection';
import ComboSelection from './components/ComboSelection';
import PaymentSelection from './components/PaymentSelection';
import BookingSummary from './components/BookingSummary';
import SuccessScreen from './components/SuccessScreen';
import FailureScreen from './components/FailureScreen';
import AgeRatingTag from '../../components/AgeRatingTag';
import MoviePoster from '../../components/MoviePoster';
import { preventOrphan } from '../../utils/textUtils';
import FilmReelLoader from '../../components/FilmReelLoader';

const QR_PAYMENT_CONFIGS = {
  MOMO_QR: {
    name: 'Ví MoMo',
    appName: 'MoMo',
    letter: 'M',
    logo: PAYMENT_LOGOS.MOMO,
    accent: '#a50e5f',
    gradient: 'linear-gradient(135deg, #a50e5f 0%, #760741 100%)',
  },
  ZALOPAY_QR: {
    name: 'Ví ZaloPay',
    appName: 'ZaloPay',
    letter: 'Z',
    logo: PAYMENT_LOGOS.ZALOPAY,
    accent: '#0468e6',
    gradient: 'linear-gradient(135deg, #0468e6 0%, #0248a3 100%)',
  },
  VNPAY_QR: {
    name: 'Cổng VNPAY',
    appName: 'VNPAY / Ngân hàng',
    letter: 'V',
    logo: PAYMENT_LOGOS.VNPAY,
    accent: '#005bab',
    gradient: 'linear-gradient(135deg, #005bab 0%, #003e78 100%)',
  },
  ONEPAY_QR: {
    name: 'OnePay',
    appName: 'OnePay / Ngân hàng',
    letter: 'O',
    logo: PAYMENT_LOGOS.ONEPAY,
    accent: '#155b9a',
    gradient: 'linear-gradient(135deg, #155b9a 0%, #0d3c68 100%)',
  },
};

function getSeatSelectionHint(ticketCount, selectedCount) {
  if (ticketCount === 0) return 'Chọn số vé để bắt đầu chọn ghế.';

  const remaining = ticketCount - selectedCount;
  if (remaining > 0) return `Chọn thêm ${remaining} ghế.`;
  if (remaining < 0) return `Bỏ chọn ${-remaining} ghế.`;
  return '';
}

export default function BookingRoute() {
  const location = useLocation();
  return <Booking key={location.state?.paymentReturnKey ?? location.key} />;
}

function Booking() {
  const {
    step,
    setStep,
    movie,
    setMovie,
    date,
    setDate,
    showtime,
    setShowtime,
    selectedSeats,
    ticketCount,
    combos,
    setCombos,
    payment,
    setPayment,
    holdTimer,
    startHoldTimer,
    clearHoldTimer,
    getAssignedSeats,
    resetStore,
    products: storeProducts = [],
  } = useBookingStore();

  const location = useLocation();
  const navigate = useNavigate();
  const preMovieId = location.state?.movieId;

  const [movies, setMovies] = useState([]);
  const [dateWindowStart, setDateWindowStart] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [stepLoading, setStepLoading] = useState(false);
  const [validationModal, setValidationModal] = useState(null);

  // Transition loader between steps to hide progressive loading / fetching states
  const prevStepRef = useRef(step);
  useEffect(() => {
    if (prevStepRef.current !== step) {
      setStepLoading(true);
      prevStepRef.current = step;
      let raf1 = null;
      let raf2 = null;

      // Đợi giao diện bước mới mount, render và hoàn tất vẽ ít nhất 1 frame ảnh (double rAF) rồi mới tắt loader
      const timer = setTimeout(() => {
        raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            setStepLoading(false);
          });
        });
      }, 600);

      return () => {
        clearTimeout(timer);
        if (raf1) cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }
  }, [step]);

  const fetchPaymentMethods = useBookingStore((s) => s.fetchPaymentMethods);
  useEffect(() => {
    fetchPaymentMethods();
  }, [fetchPaymentMethods]);

  const pushToast = useCallback((message, type = 'error') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  const isMountedRef = useRef(false);
  // Track whether the hold-timer session is already active (prevents reset on step 3→4 transition)
  const holdTimerStartedRef = useRef(false);
  // Flag set during VNPay failure restoration to prevent currentInvoice cascade-reset
  const isRestoringVnpayRef = useRef(false);
  // Always-current ref of currentInvoice for use inside cleanup callbacks
  const currentInvoiceRef = useRef(null);
  // Track whether user is currently navigating to payment gateway (e.g. VNPay)
  const isNavigatingToPayment = useRef(false);

  const [completedBooking, setCompletedBooking] = useState(null);

  const [showTicketConfirmModal, setShowTicketConfirmModal] = useState(false);
  const [isConfirmTicketAgreed, setIsConfirmTicketAgreed] = useState(false);

  useEffect(() => {
    if (location.state?.paymentReturnKey && isRestoringVnpayRef.current) return;

    let cancelled = false;
    let loginTimer;

    getNowShowing().then((data) => {
      if (cancelled) return;
      setMovies(data);
      if (preMovieId) {
        const found = data.find((m) => m.id === Number(preMovieId));
        if (found) {
          let selectedDate = null;
          if (location.state?.dateKey) {
            const parts = location.state.dateKey.split('-');
            const yr = parseInt(parts[0], 10);
            const mo = parseInt(parts[1], 10) - 1;
            const dy = parseInt(parts[2], 10);
            selectedDate = {
              key: location.state.dateKey,
              dayLabel: location.state.dayLabel === 'Hôm nay' ? 'Hôm nay' : location.state.dayLabel,
              dateLabel: location.state.date,
              dateObj: new Date(yr, mo, dy)
            };
          } else if (location.state?.date) {
            const matchedDate = ALL_DATES.find((d) => d.dateLabel === location.state.date);
            if (matchedDate) selectedDate = matchedDate;
          }

          if (!selectedDate) {
            selectedDate = ALL_DATES[0];
          }

          let selectedShowtime = location.state?.selectedShowtime ?? null;
          if (!selectedShowtime && location.state?.showtime) {
            if (USE_MOCK) {
              const matchedShowtime = SHOWTIMES.find((st) => st.id === location.state.showtimeId) ??
                SHOWTIMES.find((st) => st.start === location.state.showtime);
              if (matchedShowtime) {
                selectedShowtime = matchedShowtime;
              }
            }

            if (!selectedShowtime) {
              const formatStr = location.state.format || '2D';
              const formatLower = formatStr.toLowerCase();
              let lang = 'Phụ Đề';
              if (formatLower.includes('lồng tiếng') || formatLower.includes('lòng tiếng')) {
                lang = 'Lồng Tiếng';
              } else if (formatLower.includes('thuyết minh')) {
                lang = 'Thuyết Minh';
              }

              const isImax = formatStr.includes('IMAX');
              const is3D = formatStr.includes('3D');
              const format = isImax ? 'IMAX' : (is3D ? '3D' : '2D');

              const timeParts = location.state.showtime.split(':');
              const startHour = parseInt(timeParts[0], 10);
              const startMin = timeParts[1] || '00';
              const endHour = String((startHour + 2) % 24).padStart(2, '0');
              selectedShowtime = {
                id: location.state.showtimeId || `st-dynamic-${Date.now()}`,
                format: format,
                lang: lang,
                start: location.state.showtime,
                end: `${endHour}:${startMin}`,
                available: 78,
                room: location.state.roomName || (format === 'IMAX' ? 'Phòng IMAX' : 'Phòng 1'),
                hallId: location.state.hallId || 1,
              };
            }
          }

          setMovie(found);
          setDate(selectedDate);
          if (selectedShowtime) {
            setShowtime(selectedShowtime).then(() => {
              if (cancelled || !isMountedRef.current) return;
              // Check auth only after layout has fully loaded
              const user = useAuthStore.getState().user;
              if (!user && !PORTFOLIO_DEMO) {
                pushToast('Vui lòng đăng nhập để tiếp tục đặt vé', 'error');
                loginTimer = setTimeout(() => navigate('/login', { state: { from: '/booking', bookingState: location.state } }), 1200);
              } else {
                setStep(2);
              }
            }).catch(err => {
              console.error("Failed to load showtime layout:", err);
            });
          }
        }
      }
    });
    return () => {
      cancelled = true;
      clearTimeout(loginTimer);
    };
  }, [preMovieId, location.state, setMovie, setDate, setShowtime, setStep, navigate, pushToast]);

  const [showTimeoutModal, setShowTimeoutModal] = useState(false);

  // Seat hold timer — start once when entering step 3/4, stop when leaving, never reset on 3→4
  useEffect(() => {
    if (step === 3 || step === 4) {
      if (!holdTimerStartedRef.current) {
        holdTimerStartedRef.current = true;
        startHoldTimer(() => {
          holdTimerStartedRef.current = false;
          setActivePaymentModal(null);
          setShowTimeoutModal(true);
        }, false);
      }
    } else {
      if (holdTimerStartedRef.current) {
        holdTimerStartedRef.current = false;
        clearHoldTimer();
      }
    }
  }, [step, startHoldTimer, clearHoldTimer]);

  // Scroll to top on step change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  // Khởi động WebSocket realtime sync ở tầng Booking (tồn tại xuyên suốt mọi bước, không bị ngắt khi chuyển step)
  const simulateRealtimeSync = useBookingStore(s => s.simulateRealtimeSync);
  useEffect(() => {
    if (!showtime?.id) return;
    const cleanup = simulateRealtimeSync();
    return () => { if (cleanup) cleanup(); };
  }, [showtime?.id, simulateRealtimeSync]);

  // Handle VNPAY payment callback
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const vnpStatus = params.get('vnp_status');
    const invoiceIdParam = params.get('invoiceId');
    const responseCode = params.get('vnp_ResponseCode');
    const txnRef = params.get('vnp_TxnRef');

    const isSuccess = vnpStatus === 'success' || responseCode === '00';
    const isFailure = vnpStatus === 'failure' || (responseCode && responseCode !== '00');
    const rawInvoiceId = invoiceIdParam || txnRef;
    
    if (rawInvoiceId && (isSuccess || isFailure) && !isRestoringVnpayRef.current) {
      isRestoringVnpayRef.current = true;
      const finishReturn = () => navigate('/booking', { replace: true, state: { paymentReturnKey: location.key } });
      if (isSuccess) {
        const savedBookingStr = localStorage.getItem('pending_vnpay_booking');
        if (savedBookingStr) {
          try {
            const savedBooking = JSON.parse(savedBookingStr);
            const invoiceId = parseInt(rawInvoiceId, 10);
            
            const finalize = async () => {
              setStepLoading(true);
              if (!USE_MOCK && invoiceId) {
                try {
                  await apiClient.post(`/invoices/change-status/${invoiceId}?status=PAID`);
                } catch (error) {
                  console.error("Failed to update invoice status:", error);
                }
              }
              if (!isMountedRef.current) return;
              
              // Restore state to store with Date object parsing
              const restoredDate = savedBooking.date ? {
                ...savedBooking.date,
                dateObj: savedBooking.date.dateObj ? new Date(savedBooking.date.dateObj) : null
              } : null;

              const invId = savedBooking.invoiceId || `INV${invoiceId}`;
              const invAmount = savedBooking.amount;
              if (invId) {
                setCurrentInvoice({ id: invId, amount: invAmount });
                sessionStorage.setItem('current_booking_invoice', JSON.stringify({ id: invId, amount: invAmount }));
              }

              const restoredBooking = {
                movie: savedBooking.movie,
                date: restoredDate,
                showtime: savedBooking.showtime,
                seats: savedBooking.selectedSeats || [],
                combos: savedBooking.combos,
                payment: 'VNPAY',
                invoiceId: invId,
                total: invAmount,
              };
              setCompletedBooking(restoredBooking);

              useBookingStore.setState({
                movie: savedBooking.movie,
                date: restoredDate,
                showtime: savedBooking.showtime,
                selectedSeats: savedBooking.selectedSeats,
                combos: savedBooking.combos,
                payment: 'VNPAY',
                step: 'success'
              });
              
              localStorage.removeItem('pending_vnpay_booking');
              setStepLoading(false);
              finishReturn();
            };
            finalize();
          } catch (e) {
            console.error("Error parsing saved booking state", e);
            pushToast("Lỗi đồng bộ dữ liệu thanh toán!", "error");
            finishReturn();
          }
        }
      } else {
        pushToast("Thanh toán VNPay thất bại! Vui lòng chọn phương thức khác hoặc thử lại.", "error");

        // Đọc thông tin đặt vé từ localStorage để giải phóng ghế trên Backend ngay lập tức
        const savedBookingStr = localStorage.getItem('pending_vnpay_booking');
        if (savedBookingStr) {
          try {
            const savedBooking = JSON.parse(savedBookingStr);
            const user = useAuthStore.getState().user;
            if (!USE_MOCK && savedBooking.showtime && savedBooking.selectedSeats?.length > 0 && user) {
              apiClient.post(`/showtime-seats/showtimes/${savedBooking.showtime.id}/release`, {
                seatIds: savedBooking.selectedSeats.map(s => s.dbId),
                userId: user.id
              }).catch(err => console.error('[Failure Release] Failed to release seats:', err));
            }
          } catch (e) {
            console.error("Error parsing saved booking state on failure", e);
          }
        }

        // Set step to failure screen directly without needing to restore state
        useBookingStore.setState({
          step: 'failure'
        });

        localStorage.removeItem('pending_vnpay_booking');
        finishReturn();
      }
    }
  }, [location.key, location.search, navigate, pushToast]);

  // Each booking route entry owns its own draft and checkout result.
  useLayoutEffect(() => {
    isMountedRef.current = true;
    resetStore();
    sessionStorage.removeItem('current_booking_invoice');
    sessionStorage.removeItem('completed_booking');

    return () => {
      isMountedRef.current = false;
      if (!currentInvoiceRef.current?.id && !isNavigatingToPayment.current && !USE_MOCK) {
        const state = useBookingStore.getState();
        const user = useAuthStore.getState().user;
        if (state.selectedSeats.length > 0 && state.showtime && user) {
          apiClient.post(`/showtime-seats/showtimes/${state.showtime.id}/release`, {
            seatIds: state.selectedSeats.map(s => s.dbId).filter(Boolean),
            userId: user.id
          }).catch(err => console.error('[Unmount] Failed to release seats:', err));
        }
      }
      sessionStorage.removeItem('current_booking_invoice');
      resetStore();
    };
  }, [resetStore]);

  // Mobile pagehide & beforeunload handler to guarantee seat release on mobile swipe back or tab close
  useEffect(() => {
    const handlePageHide = () => {
      if (!isNavigatingToPayment.current && !currentInvoiceRef.current?.id && !USE_MOCK) {
        const state = useBookingStore.getState();
        const user = useAuthStore.getState().user;
        if (state.selectedSeats.length > 0 && state.showtime && user) {
          const dbIds = state.selectedSeats.map(s => s.dbId).filter(Boolean);
          const baseUrl = API_URL && API_URL.startsWith('http') ? API_URL : window.location.origin;
          const url = `${baseUrl.replace(/\/api\/?$/, '')}/api/showtime-seats/showtimes/${state.showtime.id}/release`;
          const blob = new Blob([JSON.stringify({ seatIds: dbIds, userId: user.id })], { type: 'application/json' });
          navigator.sendBeacon(url, blob);
        }
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, []);

  const seatSelectionHint = step === 2 ? getSeatSelectionHint(ticketCount, selectedSeats.length) : '';
  const canNext = useMemo(() => {
    if (step === 1) return !!movie && !!showtime;
    if (step === 2) return !seatSelectionHint;
    if (step === 3) return true;
    if (step === 4) return !!payment;
    return false;
  }, [step, movie, showtime, seatSelectionHint, payment]);

  const [activePaymentModal, setActivePaymentModal] = useState(null);
  const [currentInvoice, setCurrentInvoice] = useState(null);
  const [copiedField, setCopiedField] = useState(null);
  const [cardInfo, setCardInfo] = useState({ number: '', name: '', date: '', cvv: '' });
  const [otpInput, setOtpInput] = useState('');
  const [cardErrors, setCardErrors] = useState({});

  const handleCopyText = (key, text) => {
    navigator.clipboard?.writeText(String(text));
    setCopiedField(key);
    setTimeout(() => {
      setCopiedField((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  // Keep currentInvoiceRef in sync so cleanup callbacks always see the latest value
  useEffect(() => {
    currentInvoiceRef.current = currentInvoice;
  }, [currentInvoice]);

  // Reset currentInvoice when seats/combos/showtime change — but NOT during VNPay restoration
  useEffect(() => {
    if (isRestoringVnpayRef.current) return;
    setCurrentInvoice(null);
    sessionStorage.removeItem('current_booking_invoice');
  }, [selectedSeats, combos, showtime]);

  const processCheckout = async () => {
    const user = useAuthStore.getState().user;
    if (!user && !PORTFOLIO_DEMO) {
      pushToast("Vui lòng đăng nhập lại để thực hiện thanh toán!", "error");
      return;
    }
    
    setStepLoading(true);
    
    let invoiceId = currentInvoice?.id;
    let finalAmount = currentInvoice?.amount;
    
    if (!invoiceId) {
      if (!USE_MOCK) {
        try {
          // Group seat checkouts by audience type
          const audienceTypeMap = {
            'Người lớn': 1,
            'U22': 2,
            'Trẻ nhỏ': 3,
            'Sinh viên': 4,
            'Người cao tuổi': 5,
            'Người khuyết tật': 6
          };
          
          const groupedCheckoutsMap = {};
          getAssignedSeats().forEach(seat => {
            const typeStr = seat.audienceType || 'Người lớn';
            const typeId = audienceTypeMap[typeStr] || 1;
            if (!groupedCheckoutsMap[typeId]) {
              groupedCheckoutsMap[typeId] = [];
            }
            groupedCheckoutsMap[typeId].push(seat.dbId);
          });
          
          const seatCheckouts = Object.entries(groupedCheckoutsMap).map(([typeId, seatIds]) => ({
            audienceTypeId: parseInt(typeId, 10),
            seatIds
          }));
          
          // Invoice details (combos)
          const invoiceDetails = Object.entries(combos)
            .filter(([, qty]) => qty > 0)
            .map(([id, qty]) => ({
              productId: parseInt(id, 10),
              quantity: qty
            }));
            
          const checkoutPayload = {
            userId: user.id,
            showtimeId: showtime.id,
            seatCheckouts,
            invoiceDetails,
            paymentMethod: payment
          };
          
          console.log(">>> [processCheckout] Calling checkout API with:", checkoutPayload);
          const invoiceRes = await apiClient.post('/invoices/checkout', checkoutPayload);
          if (!isMountedRef.current) return;
          const invoiceData = invoiceRes?.data || invoiceRes;
          
          invoiceId = invoiceData.invoiceId ?? invoiceData.id; // BE trả về invoiceId (InvoiceResponseDto)
          finalAmount = Number(invoiceData.totalAmount);
          if (!invoiceId) throw new Error('BE không trả về invoiceId hợp lệ: ' + JSON.stringify(invoiceData));
        } catch (err) {
          if (!isMountedRef.current) return;
          console.error("Checkout failed:", err);
          let errMsg = "Đặt vé thất bại! Vui lòng kiểm tra lại.";
          if (err.response?.data) {
            if (typeof err.response.data === 'string') {
              errMsg = err.response.data;
            } else if (err.response.data.errorMessage) {
              errMsg = err.response.data.errorMessage;
            } else if (err.response.data.message) {
              errMsg = err.response.data.message;
            }
          } else if (err.message) {
            errMsg = err.message;
          }
          pushToast(errMsg, "error");
          setStepLoading(false);
          return;
        }
      } else {
        // Mock checkouts
        invoiceId = `MOCK-INV-${Date.now().toString().slice(-6)}`;
        finalAmount = selectedSeats.reduce((s, seat) => s + seat.price, 0) + 
          Object.entries(combos).reduce((s, [id, qty]) => {
            const p = useBookingStore.getState().products.find(x => String(x.id) === id);
            const price = p ? Number(p.price) : (COMBOS.find(x => x.id === id)?.price || 0);
            return s + price * qty;
          }, 0);
        finalAmount = finalAmount * 1.08;
      }
      
      setCurrentInvoice({ id: invoiceId, amount: finalAmount });
      sessionStorage.setItem('current_booking_invoice', JSON.stringify({ id: invoiceId, amount: finalAmount }));

      const invFormattedId = String(invoiceId).startsWith('INV') || String(invoiceId).startsWith('MOCK')
        ? String(invoiceId)
        : `INV${invoiceId}`;

      const snapshotBooking = {
        movie,
        date,
        showtime,
        seats: getAssignedSeats(),
        combos,
        payment,
        invoiceId: invFormattedId,
        total: finalAmount,
      };

      setCompletedBooking(snapshotBooking);
    } else {
      console.log(">>> [processCheckout] Invoice already exists, reusing: ", invoiceId);
    }
    
    setStepLoading(false);
    
    if (PORTFOLIO_DEMO) {
      setStep('success');
      return;
    }

    // Now route depending on payment method
    if (payment === 'VNPAY') {
      if (USE_MOCK) {
        setActivePaymentModal('VNPAY_QR');
        return;
      }
      isNavigatingToPayment.current = true;
      const returnUrl = `${window.location.origin}/booking`;
      const bookingState = {
        invoiceId: `INV${invoiceId}`,
        amount: finalAmount,
        movie,
        date,
        showtime,
        selectedSeats: getAssignedSeats(),
        combos,
        payment
      };
      localStorage.setItem('pending_vnpay_booking', JSON.stringify(bookingState));
      
      const vnpayUrl = await generateVnPayUrl({
        invoiceId,
        amount: finalAmount,
        returnUrl
      });
      if (!isMountedRef.current) return;
      window.location.href = vnpayUrl;
    } else if (payment === 'MOMO') {
      setActivePaymentModal('MOMO_QR');
    } else if (payment === 'ZALOPAY') {
      setActivePaymentModal('ZALOPAY_QR');
    } else if (payment === 'ONEPAY') {
      setActivePaymentModal('ONEPAY_QR');
    } else if (payment === 'BANK_CARD') {
      setActivePaymentModal('BANK_FORM');
    } else if (payment === 'CASH') {
      setStep('success');
    }
  };

  const handleNext = async () => {
    // Require login before entering seat selection (step 1 → 2)
    if (step === 1) {
      const user = useAuthStore.getState().user;
      if (!user && !PORTFOLIO_DEMO) {
        pushToast('Vui lòng đăng nhập để tiếp tục đặt vé', 'error');
        navigate('/login', { state: {
          from: '/booking',
          bookingState: { movieId: movie?.id, dateKey: date?.key, date: date?.dateLabel, dayLabel: date?.dayLabel, selectedShowtime: showtime },
        } });
        return;
      }
    }

    if (step === 2) {
      const { selectedSeats, ticketCount, layout, roomConfig, showtime, setOrphanSeatIds, startHoldTimer, initLayout } = useBookingStore.getState();

      if (getSeatSelectionHint(ticketCount, selectedSeats.length)) return;

      const orphans = findOrphanSeats(selectedSeats, layout, roomConfig);
      if (orphans.length > 0) {
        setOrphanSeatIds(orphans);
        setValidationModal({
          message: 'Vị trí bạn chọn để lại một ghế trống trong cùng cụm. Hãy xem ghế được đánh dấu và chọn lại.'
        });
        return;
      }

      setOrphanSeatIds([]);

      const currentUser = useAuthStore.getState().user;
      const currentUserId = currentUser?.id ? String(currentUser.id) : null;

      // 1. Kiểm tra trên layout sơ đồ hiện tại xem có ghế nào vừa bị người khác giữ không
      const conflictSeats = selectedSeats.filter(s => {
        const currentSeatInLayout = layout[s.id];
        return currentSeatInLayout && (currentSeatInLayout.status === 'held' || currentSeatInLayout.status === 'booked') && String(currentSeatInLayout.holdBy) !== String(currentUserId);
      });

      if (conflictSeats.length > 0) {
        const conflictNames = conflictSeats.map(s => s.id).join(', ');
        
        // Tự động bỏ chọn các ghế bị xung đột khỏi selectedSeats
        const conflictSet = new Set(conflictSeats.map(s => s.id));
        const newSelected = selectedSeats.filter(s => !conflictSet.has(s.id));
        useBookingStore.setState({ selectedSeats: newSelected });

        setValidationModal({
          message: `Ghế (${conflictNames}) vừa được người khác giữ trước. Hệ thống đã tự động bỏ chọn ghế này!`
        });
        await initLayout();
        return;
      }

      // 2. Chờ kết quả từ Backend Hold API để xác nhận giữ ghế thành công
      if (!USE_MOCK && showtime && selectedSeats.length > 0) {
        const dbIds = selectedSeats.map(s => s.dbId).filter(Boolean);
        try {
          await apiClient.post(`/showtime-seats/showtimes/${showtime.id}/hold`, {
            seatIds: dbIds,
            userId: currentUserId
          });
          if (!isMountedRef.current) return;
        } catch (error) {
          if (!isMountedRef.current) return;
          console.error('[HoldStep2] Failed to hold seats on BE:', error);
          const rawMsg = error.response?.data || error.message || '';

          // Cập nhật lại sơ đồ ghế mới nhất từ Backend
          await initLayout();
          if (!isMountedRef.current) return;

          // Lấy layout mới vừa cập nhật từ DB store
          const latestLayout = useBookingStore.getState().layout;
          const currentSelectedSeats = useBookingStore.getState().selectedSeats;

          // Loại bỏ các ghế đã bị HELD (bởi người khác) hoặc BOOKED
          const validSelectedSeats = currentSelectedSeats.filter(s => {
            const seatInLayout = latestLayout[s.id];
            if (!seatInLayout) return false;
            if (seatInLayout.status === 'held' && String(seatInLayout.holdBy) !== String(currentUserId)) {
              return false;
            }
            if (seatInLayout.status === 'booked') {
              return false;
            }
            return true;
          });

          // Cập nhật lại selectedSeats trong store (đã tự động bỏ chọn ghế bị giữ)
          useBookingStore.setState({ selectedSeats: validSelectedSeats });

          const displayMsg = typeof rawMsg === 'string' && rawMsg.trim().length > 0
            ? rawMsg
            : 'Một số ghế bạn chọn vừa được người khác giữ trước. Hệ thống đã tự động bỏ chọn các ghế bị giữ!';

          setValidationModal({
            message: typeof displayMsg === 'string' ? displayMsg : 'Một số ghế bạn chọn vừa được người khác giữ trước. Hệ thống đã tự động bỏ chọn các ghế bị giữ!'
          });

          return; // CHẶN KHÔNG CHO SANG BƯỚC 3
        }
      }

      // Chỉ bắt đầu đếm ngược 5 phút giữ ghế sau khi Backend đã giữ thành công (forceReset = true)
      startHoldTimer(null, true);
    }

    if (step < 4) setStep(step + 1);
    else {
      setIsConfirmTicketAgreed(false);
      setShowTicketConfirmModal(true);
    }
  };

  const handleBack = async () => {
    if (typeof step === 'number' && step > 1) {
      if (step === 3) {
        setStepLoading(true);
        const { selectedSeats, showtime, clearHoldTimer, initLayout } = useBookingStore.getState();
        if (!USE_MOCK && showtime && selectedSeats.length > 0) {
          const user = useAuthStore.getState().user;
          const userId = user?.id ? String(user.id) : null;
          const dbIds = selectedSeats.map(s => s.dbId).filter(Boolean);
          try {
            await apiClient.post(`/showtime-seats/showtimes/${showtime.id}/release`, {
              seatIds: dbIds,
              userId: userId
            });
          } catch (err) {
            console.warn('[ReleaseStep3] Seat release response handled:', err?.response?.data || err.message);
          }
        }
        if (!isMountedRef.current) return;
        clearHoldTimer();
        setCombos({});
        useBookingStore.setState({ selectedSeats: [] });
        await initLayout();
        if (!isMountedRef.current) return;
        setStepLoading(false);
      }
      setStep(step - 1);
    }
  };

  const bookingCompat = {
    movie,
    date,
    showtime,
    seats: getAssignedSeats(),
    combos,
    payment,
    invoiceId: currentInvoice?.id,
    total: currentInvoice?.amount,
  };

  const handleRestart = useCallback(() => {
    const user = useAuthStore.getState().user;
    if (!USE_MOCK && showtime && selectedSeats.length > 0 && user) {
      apiClient.post(`/showtime-seats/showtimes/${showtime.id}/release`, {
        seatIds: selectedSeats.map(s => s.dbId),
        userId: user.id
      }).catch(err => console.error('[Restart] Failed to release seats:', err));
    }
    resetStore();
    navigate('/booking');
  }, [showtime, selectedSeats, resetStore, navigate]);

  const setBookingCompat = useCallback((fn) => {
    const { movie, date, showtime, combos, payment } = useBookingStore.getState();
    const next = fn({ movie, date, showtime, combos, payment });
    if (next.movie !== movie) setMovie(next.movie);
    if (next.date !== date) setDate(next.date);
    if (next.showtime !== showtime) setShowtime(next.showtime);
    if (next.combos !== combos) setCombos(next.combos);
    if (next.payment !== payment) setPayment(next.payment);
  }, [setMovie, setDate, setShowtime, setCombos, setPayment]);

  if (step === 'success') {
    const bookingToRender = completedBooking || {
      ...bookingCompat,
      invoiceId: currentInvoice?.id,
      total: currentInvoice?.amount,
    };
    return (
      <div className="min-h-screen" style={{ background: '#121212' }}>
        <div className="max-w-3xl mx-auto px-4">
          <StepIndicator step="success" />
          <SuccessScreen booking={bookingToRender} />
        </div>
      </div>
    );
  }

  if (step === 'failure') {
    return (
      <div className="min-h-screen" style={{ background: '#121212' }}>
        <div className="max-w-3xl mx-auto px-4">
          <StepIndicator step="failure" />
          <FailureScreen onRestart={handleRestart} />
        </div>
      </div>
    );
  }

  const getFullDayLabel = (dateObj) => {
    if (!dateObj) return '';
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return days[dateObj.getDay()];
  };

  return (
    <div className="min-h-screen" style={{ background: '#121212' }}>
      <div className={`max-w-7xl mx-auto px-4 lg:pb-12 ${step === 2 ? 'pb-44' : 'pb-36'}`}>
        <StepIndicator step={step} />

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_288px] gap-5 mt-2">
          {/* Main content */}
          <div>
            {/* Mobile-only Ticket Summary Card (visible on mobile during steps 1, 2, 3, 4) */}
            {typeof step === 'number' && (
              movie ? (
                <div className="lg:hidden mb-4 rounded-2xl overflow-hidden border border-white/8 bg-[#1A1A1A] p-4 text-left shadow-lg">
                  {/* Orange top accent line */}
                  <div className="h-[4px] bg-gold -mx-4 -mt-4 mb-4" />
                  <div className="flex gap-4 items-start">
                    {/* Movie Poster */}
                    <div className="w-[64px] h-[92px] rounded-lg overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                      {movie.posterUrl ? (
                        <MoviePoster
                          src={movie.posterUrl}
                          alt={movie.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-650 text-[10px]">N/A</div>
                      )}
                    </div>
                    {/* Movie and Showtime Details */}
                    <div className="flex-grow min-w-0 flex flex-col gap-1 text-left">
                      <div className="flex items-start gap-2 justify-between">
                        <h3 className="text-white font-extrabold text-sm leading-snug line-clamp-2 flex-grow">{preventOrphan(movie.title)}</h3>
                        {movie.ageRating && (
                          <AgeRatingTag rating={movie.ageRating} className="w-8 h-5 text-[10px]" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-zinc-400 text-[11px] font-medium leading-none mt-1">
                        {showtime ? (
                          <span>{showtime.format} {showtime.lang}</span>
                        ) : (
                          <span className="text-zinc-550 italic">Chưa chọn định dạng</span>
                        )}
                      </div>
                      {showtime ? (
                        <p className="text-zinc-300 text-[11px] font-semibold">
                          SO MOVING Cinema - <span className="uppercase text-white">{showtime.room || 'RAP 3'}</span>
                        </p>
                      ) : (
                        <p className="text-zinc-550 text-[11px] italic">Chưa chọn phòng chiếu</p>
                      )}
                      {date && showtime ? (
                        <p className="text-zinc-450 text-[11px] mt-0.5">
                          Suất: <span className="font-extrabold text-white text-xs">{showtime.start}</span> - {getFullDayLabel(date.dateObj)}, {date.dateLabel}/{date.dateObj.getFullYear()}
                        </p>
                      ) : (
                        <p className="text-zinc-550 text-[11px] italic mt-0.5">Chưa chọn suất chiếu</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* Placeholder card on mobile when no movie is selected at Step 1 */
                <div className="lg:hidden mb-4 rounded-2xl overflow-hidden border border-white/8 bg-[#1A1A1A] p-4 text-left shadow-lg">
                  <div className="h-[4px] bg-zinc-700 -mx-4 -mt-4 mb-4" />
                  <div className="py-6 flex flex-col items-center justify-center text-center">
                    <div className="w-10 h-10 rounded-full bg-white/4 flex items-center justify-center text-zinc-500 mb-2">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-5 h-5">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                      </svg>
                    </div>
                    <p className="text-zinc-550 text-xs">Vui lòng chọn phim để bắt đầu đặt vé</p>
                  </div>
                </div>
              )
            )}

            <div className={`transition-all duration-300 ${stepLoading ? 'opacity-0 scale-[0.99] translate-y-1 pointer-events-none' : 'opacity-100 scale-100 translate-y-0'}`}>
              {step === 1 && (
                <ShowtimeSelection
                  booking={bookingCompat}
                  setBooking={setBookingCompat}
                  movies={movies}
                  dateWindowStart={dateWindowStart}
                  setDateWindowStart={setDateWindowStart}
                />
              )}
              {step === 2 && (
                <SeatSelection
                  booking={bookingCompat}
                  setBooking={setBookingCompat}
                  pushToast={pushToast}
                  toasts={toasts}
                />
              )}
              {step === 3 && <ComboSelection booking={bookingCompat} setBooking={setBookingCompat} />}
              {step === 4 && <PaymentSelection booking={bookingCompat} setBooking={setBookingCompat} />}
            </div>
          </div>

          {/* Sidebar */}
          <div>
            <BookingSummary
              booking={bookingCompat}
              step={step}
              onBack={handleBack}
              onNext={handleNext}
              canNext={canNext}
              seatSelectionHint={seatSelectionHint}
            />
          </div>
        </div>
      </div>

      {/* UNIFIED QR PAYMENT MODAL (MoMo / ZaloPay / VNPay / OnePay) */}
      {(() => {
        const qrConfig = QR_PAYMENT_CONFIGS[activePaymentModal];
        if (!qrConfig) return null;
        const transferNote = `Booking_${currentInvoice?.id}`;
        const numericAmount = Math.round(Number(currentInvoice?.amount) || 0);
        const qrImageUrl = `https://img.vietqr.io/image/970403-11336688-compact2.jpg?amount=${numericAmount}&addInfo=${transferNote}&accountName=Cinema_Ticket`;

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
            <div className="w-full max-w-md bg-[#1c1c1e] rounded-3xl border border-white/10 overflow-hidden shadow-2xl">
              {/* Header branding */}
              <div
                className="p-4 sm:p-5 flex items-center justify-between gap-3 text-white border-b border-white/5"
                style={{ background: qrConfig.gradient }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                    {qrConfig.logo ? (
                      <img src={qrConfig.logo} alt={qrConfig.name} className="w-full h-full object-contain" />
                    ) : (
                      <span className="font-black text-lg text-zinc-900">{qrConfig.letter}</span>
                    )}
                  </div>
                  <div className="text-left min-w-0">
                    <h3 className="font-extrabold text-sm leading-tight truncate">Thanh toán {qrConfig.name}</h3>
                    <span className="text-[11px] text-white/80 font-mono">#{currentInvoice?.id}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {holdTimer > 0 && (
                    <span
                      className="bg-black/25 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums text-amber-300"
                      title="Thời gian giữ ghế còn lại"
                    >
                      {formatTimer(holdTimer)}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="Đóng"
                    onClick={() => setActivePaymentModal(null)}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-5 sm:p-6 flex flex-col items-center text-center">
                {/* QR Code Container */}
                <div className="bg-white p-3.5 rounded-2xl shadow-lg mb-2.5 relative">
                  <img
                    src={qrImageUrl}
                    alt={`Mã QR ${qrConfig.name}`}
                    className="w-44 h-44 sm:w-48 sm:h-48 object-contain"
                  />
                </div>

                <a
                  href={qrImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={`QR_${currentInvoice?.id}.jpg`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300 hover:text-white transition-colors mb-3.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Lưu mã QR</span>
                </a>

                <div className="text-zinc-400 text-xs px-3 mb-4 leading-relaxed">
                  Quét mã QR bằng ứng dụng <span className="text-white font-semibold">{qrConfig.appName}</span> hoặc ứng dụng ngân hàng để hoàn thành giao dịch.
                </div>

                {/* Details rows (borderless) */}
                <div className="w-full divide-y divide-white/6 border-t border-white/6 text-xs text-left mb-5">
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <span className="text-zinc-400">Số tiền</span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-extrabold text-sm tabular-nums">{fmtVND(currentInvoice?.amount)}</span>
                      <button
                        type="button"
                        aria-label="Sao chép số tiền"
                        onClick={() => handleCopyText('amount', numericAmount)}
                        className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
                        title={copiedField === 'amount' ? 'Đã chép' : 'Sao chép số tiền'}
                      >
                        {copiedField === 'amount' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-300" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <span className="text-zinc-400 shrink-0">Nội dung CK</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-white font-semibold font-mono truncate">{transferNote}</span>
                      <button
                        type="button"
                        aria-label="Sao chép nội dung chuyển khoản"
                        onClick={() => handleCopyText('note', transferNote)}
                        className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        title={copiedField === 'note' ? 'Đã chép' : 'Sao chép nội dung chuyển khoản'}
                      >
                        {copiedField === 'note' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-300" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={async () => {
                      setStepLoading(true);
                      if (!USE_MOCK && currentInvoice?.id) {
                        try {
                          await apiClient.post(`/invoices/change-status/${currentInvoice.id}?status=PAID`);
                        } catch (err) {
                          console.error("Failed to update status:", err);
                        }
                      }
                      setStepLoading(false);
                      setActivePaymentModal(null);
                      setStep('success');
                    }}
                    className="flex-grow py-3 rounded-xl text-white text-xs font-bold transition-opacity shadow-md cursor-pointer hover:opacity-90 text-center"
                    style={{ backgroundColor: qrConfig.accent }}
                  >
                    Xác nhận đã thanh toán
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePaymentModal(null)}
                    className="px-5 py-3 rounded-xl border border-zinc-700 text-zinc-300 hover:text-white hover:border-zinc-500 hover:bg-white/5 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* BANK_CARD FORM MODAL */}
      {activePaymentModal === 'BANK_FORM' && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto animate-fade-in">
          <div className="w-full max-w-lg bg-[#1c1c1e] rounded-3xl border border-white/10 overflow-hidden shadow-2xl my-8">
            <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-white/5 bg-[#171719]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="text-left min-w-0">
                  <h3 className="font-bold text-sm text-white leading-tight truncate">Thanh toán bằng Thẻ ngân hàng</h3>
                  <span className="text-[11px] text-zinc-400 font-mono">#{currentInvoice?.id}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {holdTimer > 0 && (
                  <span
                    className="bg-black/35 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums text-amber-300"
                    title="Thời gian giữ ghế còn lại"
                  >
                    {formatTimer(holdTimer)}
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Đóng"
                  onClick={() => setActivePaymentModal(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-zinc-200 hover:text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
            
            <div className="p-5 sm:p-6">
              {/* Card visual mockup */}
              <div className="w-full h-44 rounded-2xl bg-gradient-to-br from-blue-700 via-blue-900 to-indigo-950 p-6 flex flex-col justify-between shadow-xl relative overflow-hidden mb-5 text-left">
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl" />
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-blue-200 uppercase tracking-widest font-black leading-none">Thẻ thanh toán</span>
                    <span className="text-[10px] text-white/50 font-bold font-mono mt-1 block">NCB - VNPAY TEST BANK</span>
                  </div>
                  <div className="h-6 w-10 bg-white/10 rounded flex items-center justify-center text-white/50 text-[10px] font-black italic">ATM</div>
                </div>
                
                {/* Chip and Card number */}
                <div className="flex flex-col gap-1.5">
                  <div className="w-8 h-6 bg-amber-400/80 rounded-md relative overflow-hidden flex items-center justify-center">
                    <div className="w-4 h-4 border border-zinc-900/20" />
                  </div>
                  <span className="text-base font-bold font-mono text-white tracking-widest leading-none mt-1">
                    {cardInfo.number || '•••• •••• •••• •••• •••'}
                  </span>
                </div>
                
                {/* Card holder & Issue date */}
                <div className="flex justify-between items-end">
                  <div className="flex flex-col">
                    <span className="text-[8px] text-blue-300 uppercase tracking-wider">Chủ thẻ</span>
                    <span className="text-xs font-bold text-white truncate max-w-[180px] uppercase leading-none">{cardInfo.name || 'NGUYEN VAN A'}</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="text-[8px] text-blue-300 uppercase tracking-wider">Ngày phát hành</span>
                    <span className="text-xs font-bold text-white font-mono leading-none">{cardInfo.date || 'MM/YY'}</span>
                  </div>
                </div>
              </div>
              
              {/* Form Input fields */}
              <div className="grid grid-cols-2 gap-4 text-left">
                <div className="col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold">Số thẻ ngân hàng</label>
                    <button
                      type="button"
                      onClick={() => {
                        setCardInfo({
                          number: '9704 1985 2619 1432 198',
                          name: 'NGUYEN VAN A',
                          date: '07/15',
                          cvv: '123'
                        });
                        setCardErrors({});
                      }}
                      className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
                    >
                      Điền thẻ test
                    </button>
                  </div>
                  <input 
                    type="text" 
                    placeholder="9704 1985 2619 1432 198"
                    value={cardInfo.number}
                    onChange={(e) => setCardInfo({...cardInfo, number: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-zinc-600 text-xs font-mono tracking-wider focus:outline-none focus:border-blue-500 transition-all"
                  />
                  {cardErrors.number && <span className="text-red-500 text-[10px] mt-1 block">{cardErrors.number}</span>}
                </div>
                
                <div>
                  <label className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold mb-1.5 block">Tên chủ thẻ (Không dấu)</label>
                  <input 
                    type="text" 
                    placeholder="NGUYEN VAN A"
                    value={cardInfo.name}
                    onChange={(e) => setCardInfo({...cardInfo, name: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-zinc-600 text-xs uppercase focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
                
                <div>
                  <label className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold mb-1.5 block">Ngày phát hành</label>
                  <input 
                    type="text" 
                    placeholder="07/15"
                    value={cardInfo.date}
                    onChange={(e) => setCardInfo({...cardInfo, date: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-zinc-600 text-xs font-mono focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
              
              <div className="border-t border-white/6 my-5 pt-4 flex justify-between items-center text-xs">
                <div>
                  <span className="text-zinc-400 block">Tổng thanh toán</span>
                  <span className="text-amber-400 font-extrabold text-sm tabular-nums block mt-0.5">{fmtVND(currentInvoice?.amount)}</span>
                </div>
                
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!cardInfo.number) {
                        setCardErrors({ number: 'Vui lòng nhập số thẻ thanh toán!' });
                        return;
                      }
                      setActivePaymentModal('OTP_MODAL');
                    }}
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-md cursor-pointer"
                  >
                    Tiếp tục
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePaymentModal(null)}
                    className="px-4 py-3 rounded-xl border border-zinc-700 text-zinc-300 hover:text-white hover:border-zinc-500 font-semibold text-xs hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OTP VERIFICATION MODAL */}
      {activePaymentModal === 'OTP_MODAL' && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-[#1c1c1e] rounded-3xl border border-white/10 overflow-hidden shadow-2xl">
            <div className="p-5 flex items-center justify-between border-b border-white/5 bg-[#171719]">
              <h3 className="font-bold text-sm text-white text-left">Xác thực OTP</h3>
              <span className="text-zinc-500 text-xs">NCB BANK</span>
            </div>
            
            <div className="p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto mb-4">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              
              <p className="text-zinc-300 text-xs font-semibold mb-2 leading-relaxed text-center">
                Mã OTP giao dịch đã được gửi tới SĐT của bạn.
              </p>
              <p className="text-blue-400 text-[11px] bg-blue-500/10 border border-blue-500/20 py-1.5 px-3 rounded-lg inline-block mb-5 font-bold">
                🔑 Mã OTP mẫu để TEST: 123456
              </p>
              
              <input 
                type="text" 
                maxLength="6"
                placeholder="Nhập 6 số OTP"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-center text-white text-base font-bold tracking-[0.4em] focus:outline-none focus:border-blue-500 transition-all mb-6 focus:placeholder-transparent"
              />
              
              <div className="flex gap-3">
                <button
                  onClick={async () => {
                    if (otpInput !== '123456') {
                      pushToast("Mã OTP không đúng! Vui lòng nhập 123456 để test.", "error");
                      return;
                    }
                    
                    setStepLoading(true);
                    if (!USE_MOCK && currentInvoice?.id) {
                      try {
                        await apiClient.post(`/invoices/change-status/${currentInvoice.id}?status=PAID`);
                      } catch (err) {
                        console.error("Failed to update status:", err);
                      }
                    }
                    setStepLoading(false);
                    setActivePaymentModal(null);
                    setOtpInput('');
                    setCardInfo({ number: '', name: '', date: '', cvv: '' });
                    setStep('success');
                  }}
                  className="flex-grow py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
                >
                  Xác nhận
                </button>
                <button
                  onClick={() => {
                    setActivePaymentModal('BANK_FORM');
                    setOtpInput('');
                  }}
                  className="px-5 py-3 rounded-xl border border-zinc-700 text-zinc-400 text-xs font-semibold hover:bg-white/5 transition-all cursor-pointer"
                >
                  Quay lại
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {stepLoading && (
        <FilmReelLoader
          fullScreen
          size="lg"
          text={
            step === 2 ? "Đang tải sơ đồ ghế..." :
            step === 3 ? "Đang tải dịch vụ Combo..." :
            step === 4 ? "Đang chuẩn bị thanh toán..." :
            step === 1 ? "Đang chuẩn bị suất chiếu..." :
            "Đang xử lý..."
          }
        />
      )}

      {/* Toast Notification Container */}
      <div className="fixed bottom-5 right-5 z-[99999] flex flex-col gap-3 max-w-sm w-full">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border text-xs shadow-lg animate-fade-in text-white"
            style={{
              background: '#1c1c1e',
              borderColor: t.type === 'error' ? 'rgba(239, 68, 68, 0.2)' : t.type === 'warning' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div className="shrink-0">
              {t.type === 'error' ? (
                <span className="text-red-500 font-bold text-sm">✖</span>
              ) : t.type === 'warning' ? (
                <span className="text-amber-500 font-bold text-sm">⚠</span>
              ) : (
                <span className="text-emerald-500 font-bold text-sm">✔</span>
              )}
            </div>
            <div className="flex-grow font-medium leading-normal">{t.message}</div>
          </div>
        ))}
      </div>

      {/* VALIDATION MODAL (Matching Lotte Cinema / Screenshot design) */}
      {validationModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in select-none">
          <div className="w-full max-w-[420px] bg-white rounded-3xl p-7 text-center shadow-2xl flex flex-col items-center border border-white/20">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-[#ff7a00] mb-4">
              <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>

            <h3 className="text-zinc-900 font-extrabold text-xl mb-3">
              Thông báo
            </h3>

            <p className="text-zinc-600 text-sm leading-relaxed mb-6 font-medium px-2">
              {validationModal.message}
            </p>

            <button
              onClick={() => setValidationModal(null)}
              className="w-full bg-[#ff7a00] hover:bg-[#e06c00] active:scale-[0.98] text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg transition-all text-sm cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* SEAT HOLD TIMEOUT MODAL */}
      {showTimeoutModal && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in select-none">
          <div className="w-full max-w-[420px] bg-zinc-900 rounded-3xl p-7 text-center shadow-2xl flex flex-col items-center border border-white/10">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-4 animate-pulse">
              <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>

            <h3 className="text-white font-extrabold text-xl mb-3">
              Hết thời gian giữ ghế!
            </h3>

            <p className="text-zinc-400 text-sm leading-relaxed mb-6 font-medium px-2">
              Thời gian giữ ghế tạm thời (5 phút) của bạn đã hết. Ghế đã tự động giải phóng. Vui lòng quay lại chọn ghế để thực hiện lại từ đầu.
            </p>

            <button
              onClick={() => {
                setShowTimeoutModal(false);
                handleRestart();
              }}
              className="w-full bg-[#CF0F47] hover:bg-[#b00c3b] active:scale-[0.98] text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg text-sm cursor-pointer"
            >
              Quay lại chọn ghế
            </button>
          </div>
        </div>
      )}

      {/* ── THÔNG TIN ĐẶT VÉ CONFIRMATION MODAL ───────────────────────── */}
      {showTicketConfirmModal && (() => {
        const assignedSeats = getAssignedSeats();
        const displayGroups = groupSeatsByDisplay(assignedSeats);
        const seatTotal = displayGroups.reduce((s, g) => s + (g.totalPrice || 0), 0);
        const comboTotal = Object.entries(combos).reduce((s, [id, qty]) => {
          const c = storeProducts.find((x) => String(x.id) === String(id)) || COMBOS.find((x) => String(x.id) === String(id));
          return s + (c ? Number(c.price) * qty : 0);
        }, 0);
        const subtotal = seatTotal + comboTotal;
        const totalAmount = currentInvoice?.amount || (subtotal * 1.08);

        return (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in select-none">
            <div className="w-full max-w-[420px] bg-[#18181b] text-text-main rounded-3xl overflow-hidden shadow-2xl border border-white/10 relative animate-scale-up">
              {/* Modal Header */}
              <div className="p-4 border-b border-white/8 flex items-center justify-center bg-[#18181b] relative">
                <h3 className="font-bold text-sm uppercase tracking-wider text-text-main text-center">
                  Thông Tin Đặt Vé
                </h3>
                <button
                  onClick={() => setShowTicketConfirmModal(false)}
                  className="absolute right-4 text-text-sub3 hover:text-text-main w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer text-base font-bold bg-white/5 hover:bg-white/10"
                  aria-label="Đóng"
                >
                  ✕
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-5 flex flex-col gap-3.5 text-left">
                {/* Unified Summary (borderless rows) */}
                <div className="divide-y divide-white/6">
                  {/* Phim */}
                  <div className="grid grid-cols-[64px_1fr] items-start gap-3 py-3 first:pt-1">
                    <span className="text-[11px] text-text-sub3 font-bold uppercase tracking-wider pt-0.5">Phim</span>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-text-main leading-tight">
                        {preventOrphan(movie?.title)}
                      </h4>
                      <div className="flex items-center gap-2 text-xs text-text-sub2 mt-1">
                        <span>{showtime?.format || '2D'} {showtime?.lang || 'Phụ Đề'}</span>
                        {movie?.ageRating && (
                          <AgeRatingTag rating={movie.ageRating} className="w-7 h-4.5 text-[9px]" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rạp */}
                  <div className="grid grid-cols-[64px_1fr] items-start gap-3 py-3">
                    <span className="text-[11px] text-text-sub3 font-bold uppercase tracking-wider pt-0.5">Rạp</span>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-text-main leading-tight">
                        SO MOVING Cinema - {showtime?.room || 'Phòng 1'}
                      </h4>
                      <p className="text-xs text-text-sub2 font-medium mt-1 tabular-nums">
                        {showtime?.start || '10:30'}{showtime?.end ? ` – ${showtime.end}` : ''} | {getFullDayLabel(date?.dateObj)}, {date?.dateLabel}/{date?.dateObj?.getFullYear()}
                      </p>
                    </div>
                  </div>

                  {/* Ghế */}
                  <div className="grid grid-cols-[64px_1fr] items-start gap-3 py-3 last:pb-1">
                    <span className="text-[11px] text-text-sub3 font-bold uppercase tracking-wider pt-0.5">Ghế</span>
                    <div className="flex flex-col gap-1">
                      {displayGroups.map((g) => (
                        <div key={g.id} className="text-xs flex items-center justify-start gap-1.5 flex-wrap">
                          <span className="font-medium text-text-sub3">{g.count}x {g.typeLabel}:</span>
                          <span className="font-bold text-text-main">{g.seatCodes}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Combo (Nếu có chọn combo) */}
                  {Object.entries(combos).some(([, qty]) => qty > 0) && (
                    <div className="grid grid-cols-[64px_1fr] items-start gap-3 py-3 last:pb-1">
                      <span className="text-[11px] text-text-sub3 font-bold uppercase tracking-wider pt-0.5">Combo</span>
                      <div className="flex flex-col gap-1">
                        {Object.entries(combos).filter(([, qty]) => qty > 0).map(([id, qty]) => {
                          const c = storeProducts.find((x) => String(x.id) === String(id)) || COMBOS.find((x) => String(x.id) === String(id));
                          if (!c) return null;
                          return (
                            <span key={id} className="text-xs font-bold text-text-main">
                              {qty}x {c.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Total Row */}
                <div className="border-t border-white/10 pt-3.5 pb-1 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 block">Tổng cộng</span>
                    <span className="text-[10px] text-zinc-500 block mt-0.5">(Đã gồm 8% VAT)</span>
                  </div>
                  <span className="text-lg font-extrabold text-amber-400 tabular-nums">{fmtVND(totalAmount)}</span>
                </div>

                {/* Agreement Checkbox */}
                <label htmlFor="confirm-ticket-agree" className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    id="confirm-ticket-agree"
                    checked={isConfirmTicketAgreed}
                    onChange={(e) => setIsConfirmTicketAgreed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-white/20 bg-zinc-800 accent-[#CF0F47] text-cta focus:ring-cta cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] text-text-sub3 leading-snug">
                    Tôi xác nhận các thông tin đặt vé đã chính xác.<br />
                    {PORTFOLIO_DEMO ? 'Đây là lượt đặt vé mô phỏng.' : <>Tôi đồng ý với các <span className="text-cta font-bold hover:underline">Điều khoản dịch vụ</span> và <span className="text-cta font-bold hover:underline">Chính sách bảo mật</span>.</>}
                  </span>
                </label>

                {/* Action Submit Button */}
                <button
                  type="button"
                  onClick={() => {
                    setShowTicketConfirmModal(false);
                    processCheckout();
                  }}
                  disabled={!isConfirmTicketAgreed}
                  className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all ${
                    isConfirmTicketAgreed
                      ? 'bg-cta hover:bg-cta-light text-white shadow-md active:scale-[0.98] cursor-pointer'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {PORTFOLIO_DEMO ? 'Xác nhận vé mẫu' : 'Thanh Toán'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <style>{`
        .animate-fade-in {
          animation: fadeIn 0.3s ease-out forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes fadeInLoader {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        .animate-spin-reverse {
          animation: spin-reverse 1.2s linear infinite;
        }
        @keyframes spin-reverse {
          from { transform: rotate(360deg); }
          to   { transform: rotate(0deg); }
        }
      `}</style>
    </div>
  );
}
