import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { BlogPost } from '../types/site';
import { IndustrialImage } from '../components/IndustrialImage';
import { Breadcrumbs, onSpaLinkClick } from '../components/Breadcrumbs';

interface BlogPageProps {
  posts: BlogPost[];
  postId?: string;
  onNavigate: (path: string) => void;
}

export default function BlogPage({ posts, postId, onNavigate }: BlogPageProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setLightboxIdx(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [postId]);

  const activePost = postId ? posts.find((p) => p.id === postId) : undefined;
  const gallery = (activePost?.galleryImages || []).filter(Boolean);

  useEffect(() => {
    if (lightboxIdx === null || gallery.length === 0) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowLeft') setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % gallery.length));
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + gallery.length) % gallery.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx, gallery.length]);

  if (postId) {
    if (!activePost) {
      return (
        <section className="pt-32 pb-24 bg-[#0B0E11] text-center px-4">
          <h1 className="text-2xl font-bold text-[#F1F5F9]">مقاله مورد نظر یافت نشد</h1>
          <a
            href="/blog"
            onClick={(e) => onSpaLinkClick(e, '/blog', onNavigate)}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] rounded-md"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به وبلاگ</span>
          </a>
        </section>
      );
    }

    return (
      <article className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Breadcrumbs
            items={[
              { label: 'خانه', href: '/' },
              { label: 'وبلاگ', href: '/blog' },
              { label: activePost.title },
            ]}
            onNavigate={onNavigate}
          />

          <header className="space-y-4">
            <div className="text-xs text-slate-400 tabular-nums">
              <time>{activePost.date}</time>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{activePost.readTime}</span>
            </div>
            <h1 data-speakable="true" className="text-2xl sm:text-4xl font-bold text-[#F1F5F9] leading-snug">
              {activePost.title}
            </h1>
            <p data-speakable="true" className="text-base text-slate-400 leading-8">
              {activePost.summary}
            </p>
          </header>

          <div className="rounded-lg overflow-hidden border border-white/10 bg-[#12171D] aspect-[16/9]">
            <IndustrialImage
              src={activePost.coverImage}
              alt={activePost.title}
              loading="eager"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="text-base text-slate-200 leading-9 whitespace-pre-line">
            {activePost.content}
          </div>

          {/* Article Video Section */}
          {activePost.videoUrl && (
            <section className="border-t border-white/10 pt-10 space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">
                {activePost.videoTitle || `ویدیوی ${activePost.title}`}
              </h2>
              <div className="rounded-lg overflow-hidden border border-white/10 bg-black aspect-[16/9]">
                <video
                  src={activePost.videoUrl}
                  poster={activePost.coverImage || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
              </div>
            </section>
          )}

          {/* Article Photo Gallery */}
          {gallery.length > 0 && (
            <section className="border-t border-white/10 pt-10 space-y-5">
              <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">گالری تصاویر</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${activePost.id}-gal-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={`بزرگ‌نمایی تصویر ${idx + 1} از ${activePost.title}`}
                    className="group rounded-lg overflow-hidden border border-white/10 hover:border-[#F59E0B]/60 bg-[#12171D] aspect-[4/3] transition-colors cursor-pointer"
                  >
                    <IndustrialImage
                      src={imgUrl}
                      alt={`${activePost.title} - تصویر ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Lightweight Gallery Lightbox (portaled to body so it always centers in viewport) */}
        {lightboxIdx !== null &&
          gallery[lightboxIdx] &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="گالری تصاویر مقاله"
              onClick={() => setLightboxIdx(null)}
              className="fixed inset-0 z-[100] bg-black/92 flex items-center justify-center p-4 sm:p-8"
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="بستن گالری"
                className="fixed top-4 left-4 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-[#F59E0B] hover:text-[#0B0E11] text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
                    }}
                    aria-label="تصویر قبلی"
                    className="fixed right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-[#F59E0B] hover:text-[#0B0E11] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIdx((lightboxIdx + 1) % gallery.length);
                    }}
                    aria-label="تصویر بعدی"
                    className="fixed left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-[#F59E0B] hover:text-[#0B0E11] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </>
              )}

              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-5xl w-full max-h-[88vh] flex items-center justify-center"
              >
                <IndustrialImage
                  key={`lb-${gallery[lightboxIdx]}`}
                  src={gallery[lightboxIdx]}
                  alt={`${activePost.title} - تصویر ${lightboxIdx + 1}`}
                  loading="eager"
                  className="max-w-full max-h-[88vh] object-contain rounded-lg border border-white/10 animate-lightbox-in"
                />
              </div>
            </div>,
            document.body
          )}
      </article>
    );
  }

  return (
    <section className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[{ label: 'خانه', href: '/' }, { label: 'وبلاگ' }]}
          onNavigate={onNavigate}
        />

        <div className="max-w-2xl mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F1F5F9]">وبلاگ تخصصی</h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 leading-7">
            مقالات فنی و راهنمای نگهداری جک، پاور یونیت و شیرهای هیدرولیک آسانسور.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => {
            const href = `/blog/${encodeURIComponent(post.id)}`;
            return (
              <article
                key={post.id}
                className="group rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/50 transition-colors overflow-hidden"
              >
                <a
                  href={href}
                  onClick={(e) => onSpaLinkClick(e, href, onNavigate)}
                  className="block h-full"
                >
                  <div className="h-48 bg-[#0B0E11] overflow-hidden">
                    <IndustrialImage
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-400 tabular-nums">
                      <time>{post.date}</time>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span>{post.readTime}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-sm text-slate-400 leading-7">{post.summary}</p>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
