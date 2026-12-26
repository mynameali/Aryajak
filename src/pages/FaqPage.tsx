import { useEffect } from 'react';
import type { FaqItem } from '../types/site';
import { FaqAccordion } from '../components/FaqAccordion';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface FaqPageProps {
  faqs: FaqItem[];
  onNavigate: (path: string) => void;
}

export default function FaqPage({ faqs, onNavigate }: FaqPageProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <section className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[{ label: 'خانه', href: '/' }, { label: 'سوالات متداول' }]}
          onNavigate={onNavigate}
        />

        <div className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F1F5F9]">سوالات متداول</h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 leading-7">
            پاسخ کوتاه و روشن به پرسش‌های رایج درباره جک، پاور یونیت، شیرآلات و گارانتی محصولات.
          </p>
        </div>

        <FaqAccordion items={faqs} />
      </div>
    </section>
  );
}
