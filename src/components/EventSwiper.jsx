import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { preventOrphan } from '../utils/textUtils';

import 'swiper/css';
import 'swiper/css/pagination';

export default function EventSwiper({ events = [] }) {
  const navigate = useNavigate();
  const swiperRef = useRef(null);

  if (!events || events.length === 0) {
    return (
      <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/40">
        Đang cập nhật các chương trình sự kiện mới nhất...
      </div>
    );
  }

  return (
    <div className="relative group/swiper event-swiper">
      {/* Custom Navigation Arrows */}
      {events.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => swiperRef.current?.slidePrev()}
            className="absolute left-2 top-[38%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-zinc-950/85 border border-zinc-700 text-white flex items-center justify-center shadow-2xl opacity-90 md:opacity-0 md:group-hover/swiper:opacity-100 transition-all duration-300 hover:bg-cta hover:border-cta cursor-pointer"
            aria-label="Sự kiện trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => swiperRef.current?.slideNext()}
            className="absolute right-2 top-[38%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-zinc-950/85 border border-zinc-700 text-white flex items-center justify-center shadow-2xl opacity-90 md:opacity-0 md:group-hover/swiper:opacity-100 transition-all duration-300 hover:bg-cta hover:border-cta cursor-pointer"
            aria-label="Sự kiện kế tiếp"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Swiper Container */}
      <Swiper
        modules={[Autoplay, Pagination]}
        autoplay={events.length > 1 ? {
          delay: 3500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        } : false}
        pagination={events.length > 1 ? { clickable: true } : false}
        loop={events.length > 3}
        spaceBetween={20}
        slidesPerView={1}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        breakpoints={{
          640: {
            slidesPerView: 2,
            spaceBetween: 20,
          },
          1024: {
            slidesPerView: 3,
            spaceBetween: 24,
          },
        }}
        className="w-full !pb-9"
      >
        {events.map((item) => (
          <SwiperSlide key={item.id}>
            <div
              onClick={() => navigate(`/events/${item.id}`)}
              className="group flex flex-col cursor-pointer text-left space-y-3"
            >
              {/* Event Banner Container */}
              <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800/80 relative shadow-md group-hover:border-cta/50 transition-colors">
                {item.banner || item.poster ? (
                  <img
                    src={item.banner || item.poster}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-900 text-zinc-600 font-bold text-xs">
                    No Image
                  </div>
                )}
              </div>

              {/* Event Name Title Below Card */}
              <div className="pt-1">
                <h3 className="text-sm sm:text-base font-bold text-white line-clamp-2 leading-snug">
                  {preventOrphan(item.title)}
                </h3>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      <style>{`
        .event-swiper .swiper-pagination-bullet {
          background: #52525b;
          opacity: 1;
          transition: width 0.2s, background-color 0.2s;
        }
        .event-swiper .swiper-pagination-bullet-active {
          background: #CF0F47;
          width: 18px;
          border-radius: 9999px;
        }
      `}</style>
    </div>
  );
}
