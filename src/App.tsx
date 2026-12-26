import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Mail, MapPin, Phone } from 'lucide-react';
import { useSiteData } from './hooks/useSiteData';
import { Header } from './components/Header';
import { IndustrialImage } from './components/IndustrialImage';
import { MediaSlideshow } from './components/MediaSlideshow';
import { FaqAccordion } from './components/FaqAccordion';
import { SocialIcon } from './components/SocialIcon';
import { onSpaLinkClick } from './components/Breadcrumbs';
import { ScrollReveal } from './components/ScrollReveal';
import { applySeoToDocument, buildSeoPayload } from './utils/seo';

// Code-split separate routes & below-the-fold blog for fast initial page load
const HomeBlogSection = lazy(() => import('./components/HomeBlogSection'));
const ProductsListPage = lazy(() => import('./pages/ProductsListPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

function PageLoader() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-slate-400">
      در حال بارگذاری...
    </div>
  );
}

function normalizePath(raw: string): string {
  const withoutHash = raw.startsWith('#') ? raw.slice(1) : raw;
  const trimmed = (withoutHash || '/').split('?')[0].split('#')[0];
  if (!trimmed || trimmed === '/') return '/';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : '/';
}

function safeDecodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readCurrentRoute(): string {
  // Redirect legacy hash routes (#/products/...) to clean SEO-friendly URLs
  const h = window.location.hash;
  if (h && h.startsWith('#/')) {
    const cleanFromHash = normalizePath(h);
    window.history.replaceState({}, '', cleanFromHash);
    return cleanFromHash;
  }
  return normalizePath(window.location.pathname);
}

export default function App() {
  const {
    siteData,
    updateSiteData,
    saveToServer,
    resetSiteData,
    exportJson,
    importJson,
    saveError,
  } = useSiteData();

  const [path, setPath] = useState<string>(() =>
    typeof window !== 'undefined' ? readCurrentRoute() : '/'
  );
  const productsScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onNav = () => setPath(readCurrentRoute());
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, []);

  // Dynamically sync title, meta description, robots, canonical, OG, Twitter & JSON-LD per route
  useEffect(() => {
    const payload = buildSeoPayload(window.location.origin, path, siteData);
    applySeoToDocument(payload);
  }, [path, siteData]);

  const navigate = (targetPath: string) => {
    const clean = normalizePath(targetPath);
    if (window.location.pathname !== clean || window.location.hash) {
      window.history.pushState({}, '', clean);
    }
    setPath(clean);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const scrollProducts = (direction: 'prev' | 'next') => {
    const el = productsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === 'next' ? -360 : 360, behavior: 'smooth' });
  };

  // Dedicated standalone Admin Panel route (/manage-panel)
  if (path === '/manage-panel') {
    return (
      <Suspense fallback={<PageLoader />}>
        <AdminPage
          siteData={siteData}
          saveError={saveError}
          onUpdate={updateSiteData}
          onSaveServer={saveToServer}
          onReset={resetSiteData}
          onExport={exportJson}
          onImport={importJson}
          onBackHome={() => navigate('/')}
        />
      </Suspense>
    );
  }

  const productDetailMatch = path.match(/^\/products\/([^/]+)$/);
  const blogDetailMatch = path.match(/^\/blog\/([^/]+)$/);

  const renderContent = () => {
    if (productDetailMatch) {
      const id = safeDecodeSegment(productDetailMatch[1]);
      const product = siteData.products.find((p) => p.id === id);
      const related = siteData.products.filter((p) => p.id !== id);
      return (
        <Suspense fallback={<PageLoader />}>
          <ProductDetailPage
            product={product}
            relatedProducts={related}
            phoneHref={siteData.brand.phoneHref}
            phoneDisplay={siteData.brand.phoneDisplay}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }

    if (path === '/products') {
      return (
        <Suspense fallback={<PageLoader />}>
          <ProductsListPage
            products={siteData.products}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }

    if (path === '/about') {
      return (
        <Suspense fallback={<PageLoader />}>
          <AboutPage siteData={siteData} onNavigate={navigate} />
        </Suspense>
      );
    }

    if (path === '/faq') {
      return (
        <Suspense fallback={<PageLoader />}>
          <FaqPage faqs={siteData.faqs} onNavigate={navigate} />
        </Suspense>
      );
    }

    if (path === '/blog' || blogDetailMatch) {
      return (
        <Suspense fallback={<PageLoader />}>
          <BlogPage
            posts={siteData.blogPosts}
            postId={blogDetailMatch ? safeDecodeSegment(blogDetailMatch[1]) : undefined}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }

    // Home Landing Page
    return (
      <>
        {/* 1. Full-Bleed Dark Industrial Hero */}
        <section className="relative min-h-[82vh] max-h-[820px] flex items-center pt-16 overflow-hidden border-b border-white/10">
          <div className="absolute inset-0" aria-hidden="true">
            <IndustrialImage
              src={siteData.hero.bgImage}
              alt={siteData.hero.title}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#0B0E11] via-[#0B0E11]/82 to-[#0B0E11]/35" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E11] via-transparent to-[#0B0E11]/45" />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20">
            <div className="max-w-xl space-y-6">
              <p className="text-xs sm:text-sm font-medium text-[#F59E0B] animate-fade-in">
                {siteData.hero.kicker}
              </p>

              <h1
                data-speakable="true"
                className="font-bold text-[#F8FAFC] leading-[1.28] animate-fade-in-d1"
                style={{ fontSize: 'clamp(2rem, 4vw, 3.35rem)' }}
              >
                {siteData.hero.title}
              </h1>

              <p data-speakable="true" className="text-base text-slate-300 leading-8 animate-fade-in-d2">
                {siteData.hero.subtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5 animate-fade-in-d3">
                <a
                  href={siteData.brand.phoneHref}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4" />
                  <span>{siteData.hero.primaryCtaLabel}</span>
                </a>

                <a
                  href="/products"
                  onClick={(e) => onSpaLinkClick(e, '/products', navigate)}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 border border-white/20 hover:border-white/40 hover:bg-white/5 rounded-md transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                >
                  <span>{siteData.hero.secondaryCtaLabel}</span>
                  <ArrowLeft className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Horizontal Scrolling Products Row (clean cards — click anywhere to open) */}
        <section id="products" className="py-20 lg:py-24 bg-[#0B0E11]">
          <ScrollReveal className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">محصولات</h2>
                <p className="mt-2 text-sm text-slate-400">
                  برای مشاهده محصولات بعدی به صورت افقی اسکرول کنید.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollProducts('prev')}
                    aria-label="محصولات قبلی"
                    className="w-9 h-9 rounded-md border border-white/15 text-slate-300 hover:text-[#F59E0B] hover:border-[#F59E0B]/50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollProducts('next')}
                    aria-label="محصولات بعدی"
                    className="w-9 h-9 rounded-md border border-white/15 text-slate-300 hover:text-[#F59E0B] hover:border-[#F59E0B]/50 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <a
                  href="/products"
                  onClick={(e) => onSpaLinkClick(e, '/products', navigate)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>همه محصولات</span>
                  <ArrowLeft className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div
              ref={productsScrollRef}
              className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth scrollbar-thin"
            >
              {siteData.products.map((product) => {
                const href = `/products/${encodeURIComponent(product.id)}`;
                return (
                  <article
                    key={product.id}
                    className="group w-[290px] sm:w-[340px] shrink-0 snap-start rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/50 transition-colors overflow-hidden"
                  >
                    <a
                      href={href}
                      onClick={(e) => onSpaLinkClick(e, href, navigate)}
                      className="block h-full"
                    >
                      <div className="h-52 bg-[#0B0E11] overflow-hidden">
                        <IndustrialImage
                          src={product.images[0] || ''}
                          alt={product.name}
                          fallbackLabel={product.name}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-5 space-y-2">
                        <div className="text-xs text-slate-400">
                          <span className="text-[#F59E0B] tabular-nums">{product.sku}</span>
                          <span aria-hidden="true" className="mx-2">·</span>
                          <span>{product.standard}</span>
                        </div>
                        <h3 className="text-lg font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors">
                          {product.name}
                        </h3>
                        <p className="text-sm text-slate-400 leading-6 line-clamp-2">
                          {product.shortDesc}
                        </p>
                      </div>
                    </a>
                  </article>
                );
              })}
            </div>
          </ScrollReveal>
        </section>

        {/* 3. Short Company Intro (Warranty, Units Sold, After-Sales) */}
        <section id="about" className="cv-auto py-16 lg:py-20 bg-[#0E1216] border-y border-white/10">
          <ScrollReveal className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
                  {siteData.companyIntro.title}
                </h2>
                <p data-speakable="true" className="mt-3 text-sm sm:text-base text-slate-400 leading-8">
                  {siteData.companyIntro.summary}
                </p>
              </div>

              <a
                href="/about"
                onClick={(e) => onSpaLinkClick(e, '/about', navigate)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0"
              >
                <span>ادامه معرفی شرکت</span>
                <ArrowLeft className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:divide-x md:divide-x-reverse md:divide-white/10 border-t border-white/10 pt-8">
              {siteData.companyIntro.metrics.map((metric, idx) => (
                <div key={metric.id} className={idx > 0 ? 'md:pr-6' : ''}>
                  <div className="text-xs text-slate-400">{metric.label}</div>
                  <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#F59E0B] tabular-nums">
                    {metric.value}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-400 leading-6">{metric.detail}</p>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </section>

        {/* 4. Product Introduction Slideshow (Inline on Home only, text below media) */}
        <section id="showcase" className="cv-auto py-20 lg:py-24 bg-[#0B0E11]">
          <ScrollReveal className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">
                {siteData.slideshow.title}
              </h2>
              <p className="mt-2 text-sm text-slate-400">{siteData.slideshow.subtitle}</p>
            </div>

            <MediaSlideshow items={siteData.slideshow.items} />
          </ScrollReveal>
        </section>

        {/* 5. FAQ Section */}
        <section id="faq" className="cv-auto py-20 lg:py-24 bg-[#0B0E11] border-t border-white/10">
          <ScrollReveal className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">سوالات متداول</h2>
                <p className="mt-2 text-sm text-slate-400">
                  پاسخ کوتاه به پرسش‌های پرتکرار خریداران و همکاران.
                </p>
              </div>
              <a
                href="/faq"
                onClick={(e) => onSpaLinkClick(e, '/faq', navigate)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0"
              >
                <span>صفحه سوالات</span>
                <ArrowLeft className="w-4 h-4" />
              </a>
            </div>

            <FaqAccordion items={siteData.faqs} />
          </ScrollReveal>
        </section>

        {/* 6. Lazy-Loaded Horizontal Scrolling Blog Section */}
        <Suspense
          fallback={
            <section className="py-16 bg-[#0E1216] border-t border-white/10 text-center text-sm text-slate-500">
              در حال بارگذاری مقالات وبلاگ...
            </section>
          }
        >
          <HomeBlogSection
            posts={siteData.blogPosts}
            onNavigate={navigate}
          />
        </Suspense>
      </>
    );
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#0B0E11] text-[#F1F5F9]">
      <Header
        brandName={siteData.brand.name}
        phoneHref={siteData.brand.phoneHref}
        currentPath={path}
        onNavigate={(p) => navigate(p)}
      />

      <main className="flex-1">{renderContent()}</main>

      <footer className="bg-[#080A0D] border-t border-white/10 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-8 border-b border-white/10">
            <div className="space-y-2 max-w-md">
              <div className="text-lg font-bold text-[#F1F5F9]">{siteData.brand.name}</div>
              <address className="not-italic text-sm text-slate-400 flex items-start gap-2 leading-6">
                <MapPin className="w-4 h-4 text-[#F59E0B] shrink-0 mt-1" aria-hidden="true" />
                <span>{siteData.brand.address}</span>
              </address>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
              <a
                href={siteData.brand.phoneHref}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-white/15 hover:border-[#F59E0B]/60 hover:text-[#F59E0B] transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-[#F59E0B]" />
                <span>درخواست مشاوره</span>
              </a>

              {siteData.brand.mobileDisplay && (
                <a
                  href={siteData.brand.mobileHref}
                  dir="ltr"
                  className="inline-flex items-center gap-2 text-slate-300 hover:text-[#F59E0B] transition-colors tabular-nums whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-[#F59E0B]" />
                  <span>{siteData.brand.mobileDisplay}</span>
                </a>
              )}

              {(() => {
                const ig = siteData.companyIntro.socialLinks.find(
                  (s) => s.iconKey === 'instagram'
                );
                if (!ig || !ig.url) return null;
                return (
                  <a
                    href={ig.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="inline-flex items-center gap-2 text-slate-300 hover:text-[#F59E0B] transition-colors whitespace-nowrap"
                  >
                    <SocialIcon social={ig} className="w-4 h-4 text-[#F59E0B]" />
                    <span>{ig.handle || ig.name}</span>
                  </a>
                );
              })()}

              <a
                href={`mailto:${siteData.brand.email}`}
                dir="ltr"
                className="inline-flex items-center gap-2 text-slate-400 hover:text-[#F59E0B] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#F59E0B]" />
                <span>{siteData.brand.email}</span>
              </a>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>{siteData.brand.copyright}</p>
            <nav aria-label="لینک‌های فوتر" className="flex flex-wrap items-center gap-5">
              <a
                href="/products"
                onClick={(e) => onSpaLinkClick(e, '/products', navigate)}
                className="hover:text-[#F59E0B] transition-colors"
              >
                محصولات
              </a>
              <a
                href="/about"
                onClick={(e) => onSpaLinkClick(e, '/about', navigate)}
                className="hover:text-[#F59E0B] transition-colors"
              >
                معرفی شرکت
              </a>
              <a
                href="/faq"
                onClick={(e) => onSpaLinkClick(e, '/faq', navigate)}
                className="hover:text-[#F59E0B] transition-colors"
              >
                سوالات متداول
              </a>
              <a
                href="/blog"
                onClick={(e) => onSpaLinkClick(e, '/blog', navigate)}
                className="hover:text-[#F59E0B] transition-colors"
              >
                وبلاگ
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
