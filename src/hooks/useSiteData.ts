import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SITE_DATA } from '../data/defaultSiteData';
import type { SiteData } from '../types/site';

function mergeSiteData(parsed: Partial<SiteData> | null | undefined): SiteData {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SITE_DATA;
  return {
    brand: { ...DEFAULT_SITE_DATA.brand, ...(parsed.brand || {}) },
    hero: { ...DEFAULT_SITE_DATA.hero, ...(parsed.hero || {}) },
    companyIntro: {
      ...DEFAULT_SITE_DATA.companyIntro,
      ...(parsed.companyIntro || {}),
      metrics:
        parsed.companyIntro?.metrics?.length === 3
          ? parsed.companyIntro.metrics
          : DEFAULT_SITE_DATA.companyIntro.metrics,
      highlights: Array.isArray(parsed.companyIntro?.highlights)
        ? parsed.companyIntro.highlights
        : DEFAULT_SITE_DATA.companyIntro.highlights,
      socialLinks: Array.isArray(parsed.companyIntro?.socialLinks)
        ? parsed.companyIntro.socialLinks
        : DEFAULT_SITE_DATA.companyIntro.socialLinks,
      location: {
        ...DEFAULT_SITE_DATA.companyIntro.location,
        ...(parsed.companyIntro?.location || {}),
        navigationLinks: Array.isArray(parsed.companyIntro?.location?.navigationLinks)
          ? parsed.companyIntro.location.navigationLinks
          : DEFAULT_SITE_DATA.companyIntro.location.navigationLinks,
      },
    },
    slideshow: {
      ...DEFAULT_SITE_DATA.slideshow,
      ...(parsed.slideshow || {}),
      items: Array.isArray(parsed.slideshow?.items)
        ? parsed.slideshow.items
        : DEFAULT_SITE_DATA.slideshow.items,
    },
    products: Array.isArray(parsed.products)
      ? parsed.products
      : DEFAULT_SITE_DATA.products,
    faqs: Array.isArray(parsed.faqs) ? parsed.faqs : DEFAULT_SITE_DATA.faqs,
    blogPosts: Array.isArray(parsed.blogPosts)
      ? parsed.blogPosts
      : DEFAULT_SITE_DATA.blogPosts,
  };
}

export function useSiteData() {
  const [siteData, setSiteData] = useState<SiteData>(DEFAULT_SITE_DATA);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load persisted site data from server on boot
  useEffect(() => {
    let active = true;
    fetch('/api/site-data')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.data) return;
        setSiteData(mergeSiteData(payload.data as Partial<SiteData>));
      })
      .catch(() => {
        // Keep defaults if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSiteData = useCallback((updater: (prev: SiteData) => SiteData) => {
    setSiteData((prev) => updater(prev));
  }, []);

  const saveToServer = useCallback(
    async (dataToSave: SiteData, authToken: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/site-data', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ data: dataToSave }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = payload?.error || 'خطا در ذخیره‌سازی تغییرات روی سرور.';
          setSaveError(msg);
          return { ok: false, error: msg };
        }
        setSaveError(null);
        return { ok: true };
      } catch {
        const msg = 'ارتباط با سرور برقرار نشد.';
        setSaveError(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const resetSiteData = useCallback(() => {
    setSiteData(DEFAULT_SITE_DATA);
    setSaveError(null);
  }, []);

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(siteData, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arya-jak-site-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [siteData]);

  const importJson = useCallback((rawText: string): { ok: boolean; data?: SiteData; error?: string } => {
    try {
      const parsed = JSON.parse(rawText) as Partial<SiteData>;
      if (!parsed || typeof parsed !== 'object' || !parsed.brand || !Array.isArray(parsed.products)) {
        return { ok: false, error: 'فرمت فایل پشتیبان معتبر نیست.' };
      }
      const merged = mergeSiteData(parsed);
      setSiteData(merged);
      return { ok: true, data: merged };
    } catch {
      return { ok: false, error: 'خطا در خواندن فایل JSON.' };
    }
  }, []);

  return {
    siteData,
    updateSiteData,
    saveToServer,
    resetSiteData,
    exportJson,
    importJson,
    saveError,
  };
}
