import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FaqItem } from '../types/site';

interface FaqAccordionProps {
  items: FaqItem[];
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string>(items[0]?.id ?? '');

  if (items.length === 0) {
    return (
      <p className="text-sm text-slate-400">هنوز سوال متداولی ثبت نشده است.</p>
    );
  }

  return (
    <div className="divide-y divide-white/10 border-y border-white/10">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="py-5">
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? '' : item.id)}
              aria-expanded={isOpen}
              aria-controls={`${item.id}-answer`}
              className="w-full flex items-center justify-between gap-4 text-right cursor-pointer group"
            >
              <h3 className="text-base font-semibold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors leading-snug">
                {item.question}
              </h3>
              <ChevronDown
                className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-[#F59E0B]' : ''
                }`}
              />
            </button>
            <div
              id={`${item.id}-answer`}
              className={`faq-grid ${isOpen ? 'faq-grid-open' : ''}`}
              aria-hidden={!isOpen}
            >
              <div>
                <p data-speakable="true" className="pt-3 text-sm text-slate-400 leading-8">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
