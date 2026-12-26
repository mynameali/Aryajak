import { useEffect, useState } from 'react';
import { ExternalLink, Mail, MapPin, Navigation, Phone } from 'lucide-react';
import type { SiteData } from '../types/site';
import { SocialIcon } from '../components/SocialIcon';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface AboutPageProps {
  siteData: SiteData;
  onNavigate: (path: string) => void;
}

function getSafeExternalUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch {
    // ignore invalid URL
  }
  return '#';
}

function getNormalizedEmbedUrl(raw: string): string {
  const safe = getSafeExternalUrl(raw);
  if (safe === '#') return '#';
  const baladShare = safe.match(/^https?:\/\/(?:www\.)?balad\.ir\/p\/([A-Za-z0-9_-]+)/i);
  if (baladShare) {
    return `https://balad.ir/embed?p=${baladShare[1]}`;
  }
  return safe;
}

function NavAppIcon({
  logoUrl,
  name,
  isPrimary,
}: {
  logoUrl?: string;
  name: string;
  isPrimary?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const safeLogo =
    logoUrl && (logoUrl.startsWith('/') || getSafeExternalUrl(logoUrl) !== '#') ? logoUrl : '';

  if (safeLogo && !failed) {
    return (
      <img
        src={safeLogo}
        alt={name}
        className="w-4 h-4 object-contain shrink-0"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <Navigation className={isPrimary ? 'w-4 h-4 shrink-0' : 'w-4 h-4 text-[#F59E0B] shrink-0'} />
  );
}

export default function AboutPage({ siteData, onNavigate }: AboutPageProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const { companyIntro, brand } = siteData;
  const safeNeshanUrl = getSafeExternalUrl(companyIntro.location.neshanUrl);
  const safeEmbedUrl = companyIntro.location.neshanEmbedUrl
    ? getNormalizedEmbedUrl(companyIntro.location.neshanEmbedUrl)
    : '#';

  return (
    <section className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div>
          <Breadcrumbs
            items={[{ label: 'خانه', href: '/' }, { label: 'معرفی شرکت' }]}
            onNavigate={onNavigate}
          />

          <h1 data-speakable="true" className="text-3xl sm:text-4xl font-bold text-[#F1F5F9]">
            {companyIntro.title}
          </h1>
          <p data-speakable="true" className="mt-4 text-base text-slate-300 leading-8 max-w-3xl">
            {companyIntro.summary}
          </p>
        </div>

        {/* Warranty, Sold Count, After-Sales */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {companyIntro.metrics.map((metric) => (
            <div
              key={metric.id}
              className="rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-1.5"
            >
              <div className="text-xs text-slate-400">{metric.label}</div>
              <div className="text-2xl sm:text-3xl font-bold text-[#F59E0B] tabular-nums">
                {metric.value}
              </div>
              <p className="text-xs text-slate-400 leading-6 pt-1">{metric.detail}</p>
            </div>
          ))}
        </div>

        {/* Company Story */}
        <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 sm:p-8 space-y-6">
          <h2 className="text-xl font-bold text-[#F1F5F9]">درباره فرآیند تولید و تعهد ما</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-9 whitespace-pre-line">
            {companyIntro.fullStory}
          </p>
          {companyIntro.highlights.length > 0 && (
            <ul className="space-y-2.5 pt-4 border-t border-white/10 text-sm text-slate-300">
              {companyIntro.highlights.map((line, i) => (
                <li key={i} className="leading-7">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Social Networks with custom logos */}
        {companyIntro.socialLinks.length > 0 && (
          <div className="space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">
              شبکه‌های اجتماعی
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {companyIntro.socialLinks.map((social) => {
                const href = getSafeExternalUrl(social.url);
                return (
                  <a
                    key={social.id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/60 p-5 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-md bg-[#0B0E11] border border-white/10 flex items-center justify-center text-[#F59E0B] shrink-0 overflow-hidden p-2">
                        <SocialIcon social={social} className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-base font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors truncate">
                          {social.name}
                        </div>
                        {social.handle && (
                          <div className="text-xs text-slate-400 truncate mt-0.5" dir="auto">
                            {social.handle}
                          </div>
                        )}
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-[#F59E0B] shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Location & Navigation Apps (large iframe when provided, compact strip otherwise) */}
        {(() => {
          const extraNavLinks = (companyIntro.location.navigationLinks || []).filter(
            (n) => getSafeExternalUrl(n.url) !== '#'
          );
          const hasIframe = safeEmbedUrl !== '#';

          return (
            <div className="space-y-4">
              {hasIframe ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#F1F5F9]">
                        {companyIntro.location.title || 'موقعیت مکانی روی نقشه'}
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-400 flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#F59E0B] shrink-0 mt-1" />
                        <span>{companyIntro.location.address || brand.address}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {safeNeshanUrl !== '#' && (
                        <a
                          href={safeNeshanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          <Navigation className="w-4 h-4" />
                          <span>مسیریابی با نشان</span>
                        </a>
                      )}

                      {extraNavLinks.map((nav, idx) => {
                        const href = getSafeExternalUrl(nav.url);
                        const isPrimary = safeNeshanUrl === '#' && idx === 0;
                        return (
                          <a
                            key={nav.id}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={
                              isPrimary
                                ? 'inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap shrink-0'
                                : 'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-[#12171D] border border-white/15 hover:border-[#F59E0B]/60 hover:text-[#F59E0B] rounded-md transition-colors whitespace-nowrap shrink-0'
                            }
                          >
                            <NavAppIcon logoUrl={nav.logoUrl} name={nav.name} isPrimary={isPrimary} />
                            <span>{isPrimary ? `مسیریابی با ${nav.name}` : nav.name}</span>
                          </a>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg overflow-hidden border border-white/10 bg-[#12171D]">
                    <iframe
                      src={safeEmbedUrl}
                      title={companyIntro.location.title || 'نقشه موقعیت مکانی'}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="w-full h-[380px] sm:h-[460px] border-0"
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-lg bg-[#12171D] border border-white/10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-11 h-11 rounded-md bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#F59E0B] flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base sm:text-lg font-bold text-[#F1F5F9]">
                        {companyIntro.location.title || 'موقعیت مکانی'}
                      </h2>
                      <p className="text-sm text-slate-300 leading-6">
                        {companyIntro.location.address || brand.address}
                      </p>
                      {companyIntro.location.coordinates && (
                        <div className="text-xs text-slate-500 tabular-nums" dir="ltr">
                          {companyIntro.location.coordinates}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {safeNeshanUrl !== '#' && (
                      <a
                        href={safeNeshanUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>نشان</span>
                      </a>
                    )}

                    {extraNavLinks.map((nav, idx) => {
                      const href = getSafeExternalUrl(nav.url);
                      const isPrimary = safeNeshanUrl === '#' && idx === 0;
                      return (
                        <a
                          key={nav.id}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={
                            isPrimary
                              ? 'inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap'
                              : 'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-200 bg-[#0B0E11] border border-white/15 hover:border-[#F59E0B]/60 hover:text-[#F59E0B] rounded-md transition-colors whitespace-nowrap'
                          }
                        >
                          <NavAppIcon logoUrl={nav.logoUrl} name={nav.name} isPrimary={isPrimary} />
                          <span>{nav.name}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Contact Strip */}
        <div className="border-t border-white/10 pt-8 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Mail className="w-4 h-4 text-[#F59E0B]" />
            <a href={`mailto:${brand.email}`} dir="ltr" className="hover:text-[#F59E0B]">
              {brand.email}
            </a>
          </div>

          <a
            href={brand.phoneHref}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap"
          >
            <Phone className="w-4 h-4" />
            <span>درخواست مشاوره</span>
            <span dir="ltr" className="tabular-nums text-xs opacity-80">
              ({brand.phoneDisplay})
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
