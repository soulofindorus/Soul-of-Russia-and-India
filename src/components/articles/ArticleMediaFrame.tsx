import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, PlayCircle } from 'lucide-react';
import type { ArticleMedia, Language } from '../../types';
import { captionFor, videoSource } from '../../utils/articleContent';
import { resolveCachedMediaUrl, handleMediaImageError } from '../../utils/imageUpload';

const FALLBACK_IMAGE = '/emblem.jpg';

/** An image that uses the site's media cache and falls back gracefully if it can't load. */
export const ArticleImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}> = ({ src, alt, className, eager }) => (
  <img
    src={resolveCachedMediaUrl(src)}
    alt={alt}
    loading={eager ? 'eager' : 'lazy'}
    decoding="async"
    referrerPolicy="no-referrer"
    className={className}
    onError={(e) => {
      void handleMediaImageError(e.currentTarget, src, FALLBACK_IMAGE);
    }}
  />
);

/** A photo in a "museum mat": white inner border, gold hairline, soft shadow, caption below. */
export const ArticlePhotoFrame: React.FC<{
  media: ArticleMedia;
  lang: Language;
  onOpen?: () => void;
  compact?: boolean;
}> = ({ media, lang, onOpen, compact }) => {
  const caption = captionFor(media, lang);
  return (
    <figure className={`article-figure ${compact ? '' : 'my-10'}`}>
      <button
        type="button"
        onClick={onOpen}
        className="group block w-full cursor-zoom-in rounded-2xl bg-white p-2 sm:p-3 shadow-[0_18px_45px_-22px_rgba(15,23,42,0.45)] ring-1 ring-amber-400/50 transition-transform duration-300 hover:-translate-y-0.5"
        aria-label={caption || 'Open photo'}
      >
        <span className="block overflow-hidden rounded-xl">
          <ArticleImage
            src={media.url}
            alt={caption}
            className={`w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] ${compact ? 'aspect-[4/3]' : 'max-h-[560px]'}`}
          />
        </span>
      </button>
      {(caption || media.credit) && (
        <figcaption className="mt-3 px-2 text-center text-sm leading-relaxed text-slate-600">
          {caption && <span className="italic">{caption}</span>}
          {media.credit && <span className="block text-xs text-slate-400 mt-0.5">{media.credit}</span>}
        </figcaption>
      )}
    </figure>
  );
};

/** A video in a 16:9 frame with a gold gradient border. */
export const ArticleVideoFrame: React.FC<{
  media: ArticleMedia;
  lang: Language;
  compact?: boolean;
}> = ({ media, lang, compact }) => {
  const caption = captionFor(media, lang);
  const source = videoSource(media.url);
  return (
    <figure className={`article-figure ${compact ? '' : 'my-10'}`}>
      <div className="rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 p-[3px] shadow-[0_22px_50px_-24px_rgba(146,64,14,0.6)]">
        <div className="relative aspect-video w-full overflow-hidden rounded-[13px] bg-slate-950">
          {source?.kind === 'iframe' && (
            <iframe
              src={source.src}
              title={caption || 'Video'}
              className="absolute inset-0 h-full w-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
          {source?.kind === 'file' && (
            <video src={source.src} controls preload="metadata" className="absolute inset-0 h-full w-full bg-black" />
          )}
          {!source && (
            <a
              href={media.url}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-amber-200 hover:text-amber-100"
            >
              <PlayCircle className="h-12 w-12" />
              <span className="text-sm font-semibold">Open video</span>
            </a>
          )}
        </div>
      </div>
      {(caption || media.credit) && (
        <figcaption className="mt-3 px-2 text-center text-sm leading-relaxed text-slate-600">
          {caption && <span className="italic">{caption}</span>}
          {media.credit && <span className="block text-xs text-slate-400 mt-0.5">{media.credit}</span>}
        </figcaption>
      )}
    </figure>
  );
};

/** Full-screen photo viewer with previous/next and keyboard support. */
export const ArticleLightbox: React.FC<{
  photos: ArticleMedia[];
  index: number;
  lang: Language;
  onChange: (index: number) => void;
  onClose: () => void;
}> = ({ photos, index, lang, onChange, onClose }) => {
  const photo = photos[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChange((index + 1) % photos.length);
      if (e.key === 'ArrowLeft') onChange((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [index, photos.length, onChange, onClose]);

  if (!photo) return null;
  const caption = captionFor(photo, lang);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-slate-950/95 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
        aria-label="Close"
      >
        <X className="h-6 w-6" />
      </button>
      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index - 1 + photos.length) % photos.length);
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
            aria-label="Previous photo"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange((index + 1) % photos.length);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
            aria-label="Next photo"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-full max-w-5xl flex-col items-center">
        <ArticleImage src={photo.url} alt={caption} eager className="max-h-[80vh] w-auto rounded-xl object-contain shadow-2xl ring-1 ring-amber-400/40" />
        {(caption || photo.credit) && (
          <p className="mt-4 max-w-3xl text-center text-sm text-slate-200">
            {caption}
            {photo.credit && <span className="block text-xs text-slate-400 mt-1">{photo.credit}</span>}
          </p>
        )}
        {photos.length > 1 && (
          <p className="mt-2 text-xs text-slate-400">
            {index + 1} / {photos.length}
          </p>
        )}
      </div>
    </div>
  );
};
