import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { SlideshowItem } from '../types/site';
import { IndustrialImage } from './IndustrialImage';

interface MediaSlideshowProps {
  items: SlideshowItem[];
}

export function MediaSlideshow({ items }: MediaSlideshowProps) {
  const [index, setIndex] = useState(0);

  const safeIndex = items.length > 0 ? index % items.length : 0;
  const active = items[safeIndex];

  // Quiet auto-advance on image slides only; pauses automatically on video slides
  useEffect(() => {
    if (items.length <= 1 || !active || active.type === 'video') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [items.length, active]);

  if (!active) {
    return (
      <div className="rounded-lg border border-white/10 bg-[#12171D] p-10 text-center text-sm text-slate-400">
        هنوز تصویر یا ویدیویی برای این بخش ثبت نشده است.
      </div>
    );
  }

  const goPrev = () => setIndex((prev) => (prev - 1 + items.length) % items.length);
  const goNext = () => setIndex((prev) => (prev + 1) % items.length);

  return (
    <div className="space-y-4">
      <div className="relative rounded-lg overflow-hidden border border-white/10 bg-black aspect-[16/9]">
        {active.type === 'video' ? (
          <video
            key={active.id}
            src={active.mediaUrl}
            poster={active.posterUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black animate-slide-fade"
          />
        ) : (
          <IndustrialImage
            key={active.id}
            src={active.mediaUrl}
            alt={active.title}
            fallbackLabel={active.title}
            className="w-full h-full object-cover animate-slide-fade"
          />
        )}

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="اسلاید قبلی"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0B0E11]/80 border border-white/15 text-slate-100 hover:bg-[#F59E0B] hover:text-[#0B0E11] hover:border-[#F59E0B] flex items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="اسلاید بعدی"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0B0E11]/80 border border-white/15 text-slate-100 hover:bg-[#F59E0B] hover:text-[#0B0E11] hover:border-[#F59E0B] flex items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {active.type === 'image' && (
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10 pointer-events-none"
              >
                <div
                  key={`prog-${active.id}`}
                  className="h-full w-full bg-[#F59E0B]/80 animate-slide-progress"
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Text ALWAYS placed cleanly BELOW the photo or video frame */}
      <div key={`txt-${active.id}`} className="px-1 space-y-1 animate-fade-in">
        <h3 className="text-lg sm:text-xl font-bold text-[#F1F5F9]">{active.title}</h3>
        {active.caption && (
          <p className="text-sm text-slate-400 leading-7">{active.caption}</p>
        )}
      </div>
    </div>
  );
}
