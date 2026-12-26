import type { MouseEvent } from 'react';
import { ChevronLeft } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  onNavigate: (path: string) => void;
}

/**
 * Intercepts normal left-clicks so SPA navigation stays instant while
 * preserving real crawlable hrefs and middle-click / Ctrl+click behavior.
 */
export function onSpaLinkClick(
  e: MouseEvent<HTMLAnchorElement>,
  targetPath: string,
  onNavigate: (path: string) => void
) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
    return;
  }
  e.preventDefault();
  onNavigate(targetPath);
}

export function Breadcrumbs({ items, onNavigate }: BreadcrumbsProps) {
  return (
    <nav aria-label="مسیر صفحه" className="mb-8">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-400">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronLeft className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />}
              {item.href && !isLast ? (
                <a
                  href={item.href}
                  onClick={(e) => onSpaLinkClick(e, item.href!, onNavigate)}
                  className="hover:text-[#F59E0B] transition-colors"
                >
                  {item.label}
                </a>
              ) : (
                <span className={isLast ? 'text-slate-200 font-medium' : ''} aria-current={isLast ? 'page' : undefined}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
