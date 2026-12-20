import { useState } from 'react';

const FALLBACK_POSTER = '/images/film-reel-ai.png';

export default function MoviePoster({ src, alt, ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const imageSrc = !src || src === failedSrc ? FALLBACK_POSTER : src;

  return (
    <img
      {...props}
      src={imageSrc}
      alt={alt}
      onError={imageSrc === FALLBACK_POSTER ? undefined : () => setFailedSrc(src)}
    />
  );
}
