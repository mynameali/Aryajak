import { useEffect } from 'react';
import type { ProductItem } from '../types/site';
import { IndustrialImage } from '../components/IndustrialImage';
import { Breadcrumbs, onSpaLinkClick } from '../components/Breadcrumbs';

interface ProductsListPageProps {
  products: ProductItem[];
  onNavigate: (path: string) => void;
}

export default function ProductsListPage({
  products,
  onNavigate,
}: ProductsListPageProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <section className="pt-28 pb-20 lg:pb-28 bg-[#0B0E11] animate-fade-in">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumbs
          items={[{ label: 'خانه', href: '/' }, { label: 'محصولات' }]}
          onNavigate={onNavigate}
        />

        <div className="max-w-2xl mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F1F5F9]">محصولات</h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 leading-7">
            مجموعه کامل جک‌های هیدرولیک، پاور یونیت، بلوک شیر کنترل و قطعات ماشین‌کاری آسانسور.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const href = `/products/${encodeURIComponent(product.id)}`;
            return (
              <article
                key={product.id}
                className="group rounded-lg bg-[#12171D] border border-white/10 hover:border-[#F59E0B]/50 transition-colors overflow-hidden"
              >
                <a
                  href={href}
                  onClick={(e) => onSpaLinkClick(e, href, onNavigate)}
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
                  <div className="p-5 space-y-2.5">
                    <div className="text-xs text-slate-400">
                      <span className="text-[#F59E0B] tabular-nums">{product.sku}</span>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span>{product.standard}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#F1F5F9] group-hover:text-[#F59E0B] transition-colors">
                      {product.name}
                    </h2>
                    <p className="text-sm text-slate-400 leading-7">{product.shortDesc}</p>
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
