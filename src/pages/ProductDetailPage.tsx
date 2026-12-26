import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Maximize2, Phone, Video, X } from 'lucide-react';
import type { ProductItem } from '../types/site';
import { IndustrialImage } from '../components/IndustrialImage';
import { Breadcrumbs, onSpaLinkClick } from '../components/Breadcrumbs';

interface ProductDetailPageProps {
  product: ProductItem | undefined;
  relatedProducts: ProductItem[];
  phoneHref: string;
  phoneDisplay: string;
  onNavigate: (path: string) => void;
}

export default function ProductDetailPage({
  product,
  relatedProducts,
  phoneHref,
  phoneDisplay,
  onNavigate,
}: ProductDetailPageProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const gallery = product ? product.images.filter(Boolean) : [];
  const safeIdx = gallery.length > 0 ? activeImageIdx % gallery.length : 0;

  useEffect(() => {
    setActiveImageIdx(0);
    setLightboxOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [product?.id]);

  useEffect(() => {
    if (!lightboxOpen || gallery.length === 0) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') setActiveImageIdx((p) => (p + 1) % gallery.length);
      if (e.key === 'ArrowRight') setActiveImageIdx((p) => (p - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, gallery.length]);

  if (!product) {
    return (
      <section className="pt-32 pb-24 bg-[#0B0E11] text-center px-4">
        <h1 className="text-2xl font-bold text-[#F1F5F9]">محصول مورد نظر پیدا نشد</h1>
        <a
          href="/products"
          onClick={(e) => onSpaLinkClick(e, '/products', onNavigate)}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] rounded-md"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به لیست محصولات</span>
        </a>
      </section>
    );
  }

  const activeImage = gallery[safeIdx] || '';

  return (
    <section className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div>
          <Breadcrumbs
            items={[
              { label: 'خانه', href: '/' },
              { label: 'محصولات', href: '/products' },
              { label: product.name },
            ]}
            onNavigate={onNavigate}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Multi-photo Gallery */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative rounded-lg overflow-hidden border border-white/10 bg-[#12171D] aspect-[4/3]">
                <button
                  type="button"
                  onClick={() => activeImage && setLightboxOpen(true)}
                  aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
                  className="group block w-full h-full cursor-zoom-in"
                >
                  <IndustrialImage
                    key={activeImage}
                    src={activeImage}
                    alt={`${product.name} - تصویر ${safeIdx + 1}`}
                    fallbackLabel={product.name}
                    loading="eager"
                    className="w-full h-full object-cover animate-slide-fade transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  {activeImage && (
                    <span className="absolute top-3 left-3 w-9 h-9 rounded-full bg-[#0B0E11]/80 border border-white/15 text-slate-100 group-hover:bg-[#F59E0B] group-hover:text-[#0B0E11] flex items-center justify-center transition-colors">
                      <Maximize2 className="w-4 h-4" />
                    </span>
                  )}
                </button>
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((p) => (p - 1 + gallery.length) % gallery.length)}
                      aria-label="عکس قبلی"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0B0E11]/80 border border-white/15 text-slate-100 hover:bg-[#F59E0B] hover:text-[#0B0E11] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx((p) => (p + 1) % gallery.length)}
                      aria-label="عکس بعدی"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0B0E11]/80 border border-white/15 text-slate-100 hover:bg-[#F59E0B] hover:text-[#0B0E11] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={`${product.id}-img-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={`نمایش عکس ${idx + 1}`}
                      className={`rounded-md overflow-hidden border aspect-[4/3] bg-[#12171D] transition-colors cursor-pointer ${
                        idx === safeIdx ? 'border-[#F59E0B]' : 'border-white/10 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <IndustrialImage
                        src={imgUrl}
                        alt={`${product.name} بندانگشتی ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Info & Specs */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="text-xs text-slate-400 mb-2">
                  <span className="text-[#F59E0B] tabular-nums">{product.sku}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{product.standard}</span>
                </div>
                <h1 data-speakable="true" className="text-2xl sm:text-3xl font-bold text-[#F1F5F9] leading-snug">
                  {product.name}
                </h1>
                <p data-speakable="true" className="mt-4 text-sm sm:text-base text-slate-300 leading-8">
                  {product.shortDesc}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={phoneHref}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  <span>درخواست مشاوره</span>
                  <span dir="ltr" className="tabular-nums text-xs opacity-80">
                    ({phoneDisplay})
                  </span>
                </a>
              </div>

              <div className="pt-4">
                <h2 className="text-sm font-bold text-[#F1F5F9] pb-3 border-b border-white/10">
                  مشخصات فنی
                </h2>
                <dl className="divide-y divide-white/5">
                  {product.specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                    >
                      <dt className="text-slate-400">{spec.label}</dt>
                      <dd className="text-[#F1F5F9] font-medium tabular-nums text-left" dir="auto">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 pt-12 max-w-3xl">
          <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9] mb-4">توضیحات تکمیلی</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-9 whitespace-pre-line">
            {product.fullDesc}
          </p>
        </div>

        {/* Product Video Section Below */}
        {product.videoUrl ? (
          <div className="border-t border-white/10 pt-12 space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">
              {product.videoTitle || `ویدیوی معرفی ${product.name}`}
            </h2>
            <div className="rounded-lg overflow-hidden border border-white/10 bg-black aspect-[16/9] max-w-4xl">
              <video
                src={product.videoUrl}
                poster={gallery[0]}
                controls
                playsInline
                preload="metadata"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        ) : (
          <div className="border-t border-white/10 pt-12 space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">
              {product.videoTitle || `ویدیوی معرفی ${product.name}`}
            </h2>
            <div className="rounded-lg border border-dashed border-white/15 bg-[#12171D] p-10 max-w-4xl flex flex-col items-center text-center gap-2">
              <Video className="w-8 h-8 text-slate-500" strokeWidth={1.5} />
              <p className="text-sm text-slate-400">
                ویدیوی این محصول به‌زودی قرار می‌گیرد.
              </p>
            </div>
          </div>
        )}

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-white/10 pt-12">
            <h2 className="text-xl font-bold text-[#F1F5F9] mb-6">سایر محصولات</h2>
            <div className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory">
              {relatedProducts.map((item) => {
                const href = `/products/${encodeURIComponent(item.id)}`;
                return (
                  <article
                    key={item.id}
                    className="group w-[260px] shrink-0 snap-start rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/50 overflow-hidden transition-colors"
                  >
                    <a
                      href={href}
                      onClick={(e) => onSpaLinkClick(e, href, onNavigate)}
                      className="block h-full"
                    >
                      <div className="h-40 bg-[#0B0E11] overflow-hidden">
                        <IndustrialImage
                          src={item.images[0] || ''}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] truncate">
                          {item.name}
                        </h3>
                      </div>
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Product Image Lightbox (portaled to body so it always centers in viewport) */}
      {lightboxOpen &&
        activeImage &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`بزرگ‌نمایی تصاویر ${product.name}`}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[100] bg-black/92 flex items-center justify-center p-4 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="بستن بزرگ‌نمایی"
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
                    setActiveImageIdx((p) => (p - 1 + gallery.length) % gallery.length);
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
                    setActiveImageIdx((p) => (p + 1) % gallery.length);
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
                key={`lb-${activeImage}`}
                src={activeImage}
                alt={`${product.name} - تصویر ${safeIdx + 1}`}
                loading="eager"
                className="max-w-full max-h-[88vh] object-contain rounded-lg border border-white/10 animate-lightbox-in"
              />
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
