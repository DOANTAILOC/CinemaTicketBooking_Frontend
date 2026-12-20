import { useNavigate } from 'react-router-dom';
import { useTrailerStore } from '../store/trailerStore';
import AgeRatingTag from './AgeRatingTag';
import MoviePoster from './MoviePoster';
import { preventOrphan } from '../utils/textUtils';

const formatReleaseDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return '';
  const d = String(parsed.getDate()).padStart(2, '0');
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${parsed.getFullYear()}`;
};

export default function MovieCard({ movie }) {
  const navigate = useNavigate();
  const { openTrailer } = useTrailerStore();
  const isComingSoon = movie.status === 'coming-soon';
  const hasTrailer = Boolean(movie.trailerUrl);
  const releaseDateLabel = isComingSoon ? formatReleaseDate(movie.releaseDate) : '';

  const handleCardClick = () => {
    navigate(`/movies/${movie.id}`);
  };

  const handleButtonClick = (e, action) => {
    e.stopPropagation(); // Ngăn chuyển trang chi tiết khi click vào nút
    if (action === 'booking') {
      navigate('/booking', { state: { movieId: movie.id } });
    } else if (action === 'detail') {
      navigate(`/movies/${movie.id}`);
    } else if (action === 'trailer') {
      openTrailer(movie.trailerUrl);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="group cursor-pointer flex flex-col bg-transparent overflow-hidden transition-transform duration-300 hover:-translate-y-1"
    >
      {/* Poster Image Container */}
      <div className="relative aspect-[2/3] w-full rounded-lg bg-zinc-800 overflow-hidden">
        <MoviePoster
          src={movie.posterUrl}
          alt={movie.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />

        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {movie.ageRating && (
            <AgeRatingTag rating={movie.ageRating} />
          )}
        </div>

        {/* Hover Action Overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-3 transition-opacity duration-300 z-20">
          {isComingSoon ? (
            <button
              onClick={(e) => handleButtonClick(e, 'detail')}
              className="w-36 bg-zinc-800/90 border border-zinc-500 text-text-main text-body3 py-2 rounded font-bold hover:bg-zinc-700 transition-colors uppercase cursor-pointer"
            >
              Xem chi tiết
            </button>
          ) : (
            <button
              onClick={(e) => handleButtonClick(e, 'booking')}
              className="w-36 bg-cta text-text-main text-body3 py-2 rounded font-bold hover:bg-opacity-90 transition-colors uppercase cursor-pointer"
            >
              Mua vé
            </button>
          )}
          {hasTrailer && (
            <button
              onClick={(e) => handleButtonClick(e, 'trailer')}
              className="w-36 border border-text-main text-text-main text-body3 py-2 rounded font-bold hover:bg-white hover:text-bg-dark transition-all uppercase cursor-pointer"
            >
              Xem trailer
            </button>
          )}
        </div>
      </div>

      {/* Info Block */}
      <div className="mt-3 text-left">
        <h3 className="text-label-custom font-bold text-text-main line-clamp-2 h-[44px] overflow-hidden">
          {preventOrphan(movie.title)}
        </h3>
        {isComingSoon && releaseDateLabel ? (
          <p className="text-body3 text-text-sub3 mt-1 flex items-center gap-1.5 overflow-hidden">
            <span className="truncate">{movie.genre?.join(', ')}</span>
            <span className="flex-shrink-0">•</span>
            <span className="flex-shrink-0 text-zinc-300 font-medium">
              Khởi chiếu {releaseDateLabel}
            </span>
          </p>
        ) : (
          <p className="text-body3 text-text-sub3 mt-1 flex items-center gap-1.5 overflow-hidden">
            <span className="truncate">{movie.genre?.join(', ')}</span>
            <span className="flex-shrink-0">•</span>
            <span className="flex-shrink-0">{movie.duration} phút</span>
            {!isComingSoon && Number(movie.rating) > 0 && (
              <>
                <span className="flex-shrink-0">•</span>
                <span className="text-gold font-bold flex-shrink-0 flex items-center gap-0.5">
                  ★ {movie.rating}
                </span>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
