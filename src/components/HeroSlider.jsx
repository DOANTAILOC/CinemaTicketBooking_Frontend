import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Navigation, Pagination } from 'swiper/modules';
import { useTrailerStore } from '../store/trailerStore';
import SectionHeading from './SectionHeading';
import AgeRatingTag from './AgeRatingTag';
import MoviePoster from './MoviePoster';

import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

export default function HeroSlider({ movies }) {
  const navigate = useNavigate();
  const { openTrailer } = useTrailerStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const mainSwiperRef = useRef(null);
  const thumbsSwiperRef = useRef(null);

  useEffect(() => {
    setIsVideoReady(false);
    const timer = setTimeout(() => {
      setIsVideoReady(true);
    }, 5000);
    return () => clearTimeout(timer);
  }, [activeIndex]);

  if (!movies || movies.length === 0) return null;

  // Sắp xếp các phim theo rating giảm dần (đại diện cho top lượt xem nhiều nhất)
  const sortedFeaturedMovies = [...movies]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8);

  const handleSlideChange = (swiper) => {
    const index = swiper.realIndex;
    setActiveIndex(index);
    // Đồng bộ chuyển slide cho Swiper thumbnails ở dưới nếu có
    if (thumbsSwiperRef.current) {
      thumbsSwiperRef.current.slideTo(index);
    }
  };

  const goToSlide = (index) => {
    if (mainSwiperRef.current) {
      mainSwiperRef.current.slideTo(index);
    }
  };

  const handleBooking = (movieId) => {
    navigate('/booking', { state: { movieId } });
  };

  const getVideoId = (url) => {
    if (!url) return '';
    // Handle short url: https://youtu.be/d1ZHdosjNX8?si=...
    if (url.includes('youtu.be/')) {
      const parts = url.split('youtu.be/');
      const idAndQuery = parts[1];
      return idAndQuery.split('?')[0];
    }
    // Handle watch url: https://www.youtube.com/watch?v=d1ZHdosjNX8
    if (url.includes('v=')) {
      const searchParams = new URLSearchParams(url.split('?')[1]);
      return searchParams.get('v') || '';
    }
    // Handle embed url: https://www.youtube.com/embed/d1ZHdosjNX8
    if (url.includes('embed/')) {
      const parts = url.split('embed/');
      return parts[1].split('?')[0];
    }
    const parts = url.split('/');
    const lastPart = parts[parts.length - 1];
    return lastPart.split('?')[0];
  };

  const getEmbedUrl = (url) => {
    const videoId = getVideoId(url);
    if (!videoId) {
      return 'https://www.youtube-nocookie.com/embed/jZ1S0P9QWws';
    }
    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  };

  return (
    <div className="relative w-full bg-bg-dark">
      {/* 1. Main Slide Area: Full-width Trailer Background Banner */}
      <Swiper
        modules={[Autoplay, Navigation]}
        autoplay={{ delay: 20000, disableOnInteraction: false }}
        onSwiper={(swiper) => (mainSwiperRef.current = swiper)}
        onSlideChange={handleSlideChange}
        className="w-full h-[56.25vw] md:h-[500px] hero-swiper"
      >
        {sortedFeaturedMovies.map((movie, index) => {
          const videoId = getVideoId(movie.trailerUrl);
          const embedUrl = getEmbedUrl(movie.trailerUrl);
          // Use maxresdefault (1280×720) for crisp quality; fallback to hqdefault (480×360) on error
          const youtubeThumbnail = videoId 
            ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` 
            : movie.posterUrl;
          const youtubeThumbnailFallback = videoId
            ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
            : movie.posterUrl;

          return (
            <SwiperSlide key={movie.id} className="relative w-full h-full group">
              {/* YouTube Video Background (Desktop only) - centered 16:9 stage with feathered dark sides */}
              <div className="hidden md:flex items-center justify-center absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none bg-bg-dark">
                <div className="relative h-full aspect-[2.2/1] shrink-0 overflow-hidden bg-bg-dark">
                  {/* Backdrop poster image: covers the iframe during initial buffering so YouTube UI controls stay completely hidden */}
                  <img
                    src={youtubeThumbnail}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = youtubeThumbnailFallback;
                    }}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 z-10 ${
                      videoId && index === activeIndex && isVideoReady ? 'opacity-0' : 'opacity-90'
                    }`}
                  />

                  {index === activeIndex && videoId && (
                    <iframe
                      className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full aspect-video transition-opacity duration-1000 pointer-events-none select-none z-0 ${
                        isVideoReady ? 'opacity-90' : 'opacity-0'
                      }`}
                      src={`${embedUrl}?autoplay=1&mute=1&controls=0&loop=1&playlist=${videoId}&playsinline=1&enablejsapi=1&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&disablekb=1&fs=0&autohide=1&cc_load_policy=0`}
                      title={movie.title}
                      tabIndex={-1}
                      aria-hidden="true"
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    ></iframe>
                  )}

                  {/* Left/Right feathered edge gradients so the 16:9 video blends smoothly into dark sidebars */}
                  <div className="absolute inset-y-0 left-0 w-24 lg:w-32 bg-gradient-to-r from-bg-dark from-10% via-bg-dark/65 to-transparent z-20" />
                  <div className="absolute inset-y-0 right-0 w-24 lg:w-32 bg-gradient-to-l from-bg-dark from-10% via-bg-dark/65 to-transparent z-20" />
                </div>
              </div>

              {/* YouTube Thumbnail Background (Mobile only) */}
              <div className="md:hidden absolute inset-0 w-full h-full overflow-hidden bg-black pointer-events-none select-none">
                <img
                  src={youtubeThumbnail}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = youtubeThumbnailFallback;
                  }}
                  className="w-full h-full object-cover opacity-90"
                />
              </div>

              {/* Clickable trailer background overlay */}
              <div
                onClick={videoId ? () => openTrailer(movie.trailerUrl) : undefined}
                className={`absolute inset-0 z-10 ${videoId ? 'cursor-pointer' : ''}`}
                title={videoId ? 'Click để xem trailer' : undefined}
              >
                {/* Dark Overlays for Text Contrast */}
                <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-bg-dark/80 via-bg-dark/25 to-transparent" />
                <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-bg-dark/55 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-40 md:h-44 bg-gradient-to-t from-bg-dark via-bg-dark/55 to-transparent" />
              </div>

              {/* Content Overlay */}
              <div className="max-w-7xl mx-auto px-4 h-full flex items-end justify-center pb-4 md:pb-7 md:items-end md:justify-start relative z-20 pointer-events-none w-full">
                <div className="max-w-xl text-center md:text-left flex flex-col items-center md:items-start pointer-events-auto">
                  <div className="flex items-center justify-center md:justify-start gap-2.5 mb-2 max-w-full">
                    {index === activeIndex ? (
                      <h1 className="text-[18px] sm:text-[22px] md:text-4xl lg:text-[42px] text-text-main font-extrabold tracking-tight leading-tight line-clamp-1">
                        {movie.title}
                      </h1>
                    ) : (
                      <h2 className="text-[18px] sm:text-[22px] md:text-4xl lg:text-[42px] text-text-main font-extrabold tracking-tight leading-tight line-clamp-1">
                        {movie.title}
                      </h2>
                    )}
                    {movie.ageRating && (
                      <AgeRatingTag rating={movie.ageRating} variant="hero" className="border-zinc-700 bg-zinc-900/70 px-1.5 shrink-0" />
                    )}
                  </div>

                  {/* Single Compact Metadata Line */}
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1 mb-3.5 md:mb-4 text-[11px] md:text-xs font-medium text-zinc-300">
                    {Number(movie.rating) > 0 && (
                      <>
                        <span className="text-gold font-bold tabular-nums">★ {Number(movie.rating).toFixed(1)}</span>
                        <span className="text-zinc-500">·</span>
                      </>
                    )}
                    <span>{movie.duration} phút</span>
                    {movie.genre?.length > 0 && (
                      <>
                        <span className="text-zinc-500">·</span>
                        <span>{movie.genre.slice(0, 2).join(', ')}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center space-x-2.5 sm:space-x-3">
                    <button
                      onClick={() => handleBooking(movie.id)}
                      className="bg-cta text-text-main text-[11px] sm:text-xs md:text-sm font-bold font-google-sans px-4 h-8 md:px-6 md:h-10 flex items-center justify-center rounded hover:bg-opacity-90 transition-colors uppercase cursor-pointer"
                    >
                      Mua vé
                    </button>
                    {videoId && (
                      <button
                        type="button"
                        onClick={() => openTrailer(movie.trailerUrl)}
                        className="border border-white/20 bg-white/10 backdrop-blur-sm text-white text-[11px] sm:text-xs md:text-sm font-bold font-google-sans px-3.5 h-8 md:px-5 md:h-10 flex items-center justify-center gap-1.5 rounded hover:bg-white/20 hover:border-white/40 transition-all uppercase cursor-pointer"
                        title="Xem trailer"
                      >
                        <svg className="w-3.5 h-3.5 md:w-4 md:h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                        <span>Trailer</span>
                      </button>
                    )}
                    <button
                      onClick={() => navigate(`/movies/${movie.id}`)}
                      className="text-zinc-300 hover:text-white text-xs md:text-sm font-semibold px-2 h-8 md:h-10 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <span>Chi tiết</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          );
        })}
      </Swiper>

      {/* 2. Bottom Sliding Posters: Trending List below the Banner */}
      <div className="max-w-7xl mx-auto px-4 pt-4 md:pt-5 pb-2 md:pb-4 relative">
        <div className="flex justify-between items-center mb-4">
          <SectionHeading>Trending</SectionHeading>

          {/* Thumbnails Navigation Arrows */}
          <div className="flex space-x-2">
            <button
              type="button"
              aria-label="Phim trước"
              onClick={() => goToSlide((activeIndex - 1 + sortedFeaturedMovies.length) % sortedFeaturedMovies.length)}
              className="w-10 h-10 rounded-full border border-[#333333] hover:border-cta hover:text-cta flex items-center justify-center transition-all cursor-pointer text-text-sub1"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Phim tiếp theo"
              onClick={() => goToSlide((activeIndex + 1) % sortedFeaturedMovies.length)}
              className="w-10 h-10 rounded-full border border-[#333333] hover:border-cta hover:text-cta flex items-center justify-center transition-all cursor-pointer text-text-sub1"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Thumbs/Trending Slider */}
        <Swiper
          modules={[Navigation]}
          slidesPerView={2}
          spaceBetween={16}
          breakpoints={{
            480: { slidesPerView: 3, spaceBetween: 16 },
            768: { slidesPerView: 4, spaceBetween: 20 },
            1024: { slidesPerView: 6, spaceBetween: 20 },
          }}
          onSwiper={(swiper) => (thumbsSwiperRef.current = swiper)}
          className="w-full overflow-visible py-2 md:py-3 px-2"
        >
          {sortedFeaturedMovies.map((movie, index) => (
            <SwiperSlide key={movie.id} className="py-2">
              <div
                onClick={() => goToSlide(index)}
                className="group cursor-pointer flex flex-col"
              >
                {/* Upper Area: Outlined Number + Overlapping Poster */}
                <div className={`relative flex items-end pl-10 pt-2 pb-2 transition-all duration-300 ${activeIndex === index ? 'scale-105' : 'opacity-80 hover:opacity-100'
                  }`}>
                  {/* Giant Outlined Number on the left (behind the poster) */}
                  <span
                    className="absolute left-0 bottom-1 text-[100px] md:text-[120px] font-black italic select-none leading-none z-0 transition-all font-sans"
                    style={{
                      WebkitTextStroke: activeIndex === index ? '3px #C3C3C3' : '2px #555555',
                      color: 'transparent',
                      lineHeight: '0.8'
                    }}
                  >
                    {index + 1}
                  </span>

                  {/* Poster Image */}
                  <div className={`relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-zinc-800 transition-all duration-300 z-10 ${activeIndex === index
                    ? 'border-2 border-text-sub2 shadow-xl shadow-black/60'
                    : 'border border-zinc-800'
                    }`}>
                    <MoviePoster src={movie.posterUrl} alt={movie.title} className="w-full h-full object-cover" />
                  </div>
                </div>

                {/* Lower Area: Movie Title under poster (multi-line wrap enabled) */}
                <div className="mt-2 text-left pl-10">
                  <h4 className={`text-[12px] font-bold transition-colors break-words leading-tight ${activeIndex === index ? 'text-text-main' : 'text-text-sub2 group-hover:text-text-main'
                    }`}>
                    {movie.title}
                  </h4>
                </div>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* Thumbs/Trending Slider */}
      {/* (removed local trailer modal) */}
    </div>
  );
}
