import { useRef } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import type { BlogPost } from '../types/site';
import { IndustrialImage } from './IndustrialImage';
import { onSpaLinkClick } from './Breadcrumbs';
import { ScrollReveal } from './ScrollReveal';

interface HomeBlogSectionProps {
  posts: BlogPost[];
  onNavigate: (path: string) => void;
}

export default function HomeBlogSection({ posts, onNavigate }: HomeBlogSectionProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (direction: 'prev' | 'next') => {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = direction === 'next' ? -360 : 360;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (posts.length === 0) return null;

  return (
    <section id="blog" className="cv-auto py-20 lg:py-24 bg-[#0E1216] border-t border-white/10">
      <ScrollReveal className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F1F5F9]">وبلاگ و مقالات فنی</h2>
            <p className="mt-2 text-sm text-slate-400">
              مطالب تخصصی را به صورت افقی اسکرول کنید.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollByAmount('prev')}
                aria-label="مقالات قبلی"
                className="w-9 h-9 rounded-md border border-white/15 text-slate-300 hover:text-[#F59E0B] hover:border-[#F59E0B]/50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByAmount('next')}
                aria-label="مقالات بعدی"
                className="w-9 h-9 rounded-md border border-white/15 text-slate-300 hover:text-[#F59E0B] hover:border-[#F59E0B]/50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <a
              href="/blog"
              onClick={(e) => onSpaLinkClick(e, '/blog', onNavigate)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0"
            >
              <span>همه مقالات</span>
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div
          ref={scrollerRef}
          className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth scrollbar-thin"
        >
          {posts.map((post) => {
            const href = `/blog/${encodeURIComponent(post.id)}`;
            return (
              <article
                key={post.id}
                className="group w-[290px] sm:w-[340px] shrink-0 snap-start rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/50 transition-colors overflow-hidden"
              >
                <a
                  href={href}
                  onClick={(e) => onSpaLinkClick(e, href, onNavigate)}
                  className="block h-full"
                >
                  <div className="h-44 bg-[#0B0E11] overflow-hidden">
                    <IndustrialImage
                      src={post.coverImage}
                      alt={post.title}
                      fallbackLabel={post.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-400 tabular-nums">
                      <span>{post.date}</span>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span>{post.readTime}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-6 line-clamp-2">{post.summary}</p>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </ScrollReveal>
    </section>
  );
}
