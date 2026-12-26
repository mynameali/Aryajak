import { useState } from 'react';
import { Menu, Phone, X } from 'lucide-react';
import { onSpaLinkClick } from './Breadcrumbs';

interface HeaderProps {
  brandName: string;
  phoneHref: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS = [
  { path: '/products', label: 'محصولات' },
  { path: '/about', label: 'معرفی شرکت' },
  { path: '/blog', label: 'وبلاگ' },
  { path: '/manage-panel', label: 'پنل مدیریت' },
];

export function Header({ brandName, phoneHref, currentPath, onNavigate }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleGo = (path: string) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-[#0B0E11]/95 border-b border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <a
          href="/"
          onClick={(e) => onSpaLinkClick(e, '/', handleGo)}
          className="text-lg font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0 hover:text-[#F59E0B] transition-colors"
        >
          {brandName}
        </a>

        {/* Zone 2: Clean crawlable nav links (FAQ hidden from menu; Admin temporarily visible) */}
        <nav aria-label="منوی اصلی" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => onSpaLinkClick(e, item.path, handleGo)}
                aria-current={active ? 'page' : undefined}
                className={`nav-link-underline transition-colors whitespace-nowrap shrink-0 py-1 ${
                  active ? 'text-[#F59E0B]' : 'hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={phoneHref}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>درخواست مشاوره</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-white/10 text-slate-200 hover:bg-white/5 transition-colors cursor-pointer"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0B0E11] px-4 py-3 animate-menu-down">
          <nav aria-label="منوی موبایل" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => onSpaLinkClick(e, item.path, handleGo)}
                className="text-right px-3 py-2.5 text-sm font-medium text-slate-200 hover:text-[#F59E0B] hover:bg-white/5 rounded-md transition-colors"
              >
                {item.label}
              </a>
            ))}
            <a
              href={phoneHref}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>درخواست مشاوره</span>
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
