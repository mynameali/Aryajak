import type { SiteData } from '../types/site';

export interface GeoMeta {
  region: string;
  placename: string;
  position: string | null;
  icbm: string | null;
}

export interface SeoPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'product' | 'article';
  ogImage: string;
  ogImageAlt: string;
  geo: GeoMeta;
  jsonLd: Record<string, unknown>;
}

const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export function safeJsonLdStringify(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function toAbsoluteUrl(origin: string, rawPath: string): string {
  const value = (rawPath || '').trim();
  if (!value) return origin;
  if (/^https?:\/\//i.test(value)) return value;
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${value.startsWith('/') ? value : `/${value}`}`;
}

function parseGeo(coordinates: string): { latitude: string; longitude: string } | null {
  const parts = (coordinates || '').split(',').map((s) => s.trim());
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { latitude: String(lat), longitude: String(lng) };
}

function extractCityName(address: string): string {
  const firstPart = (address || '').split(/[،,]/)[0]?.trim();
  return firstPart && firstPart.length <= 24 ? firstPart : 'اصفهان';
}

function buildGeoMeta(siteData: SiteData): GeoMeta {
  const addr = siteData.companyIntro.location.address || siteData.brand.address || '';
  const placename = extractCityName(addr);
  const parsed = parseGeo(siteData.companyIntro.location.coordinates);
  const region =
    addr.includes('اصفهان') || addr.includes('خمینی‌شهر') || addr.includes('خمینی شهر')
      ? 'IR-10'
      : placename.includes('تهران')
        ? 'IR-23'
        : 'IR';
  return {
    region,
    placename,
    position: parsed ? `${parsed.latitude};${parsed.longitude}` : null,
    icbm: parsed ? `${parsed.latitude}, ${parsed.longitude}` : null,
  };
}

function persianToLatinDigits(input: string): string {
  const map: Record<string, string> = {
    '۰': '0',
    '۱': '1',
    '۲': '2',
    '۳': '3',
    '۴': '4',
    '۵': '5',
    '۶': '6',
    '۷': '7',
    '۸': '8',
    '۹': '9',
  };
  return (input || '').replace(/[۰-۹]/g, (d) => map[d] || d);
}

function parseReadTimeIso(readTime: string): string | undefined {
  const match = persianToLatinDigits(readTime).match(/(\d+)/);
  if (!match) return undefined;
  const mins = Number(match[1]);
  return Number.isFinite(mins) && mins > 0 && mins <= 180 ? `PT${mins}M` : undefined;
}

function countWords(text: string): number {
  return (text || '').trim().split(/\s+/).filter(Boolean).length;
}

function buildOrgNode(origin: string, siteData: SiteData) {
  const sameAs = siteData.companyIntro.socialLinks
    .map((s) => s.url)
    .filter((u) => /^https?:\/\//i.test(u));
  const geo = parseGeo(siteData.companyIntro.location.coordinates);
  const city = extractCityName(siteData.companyIntro.location.address || siteData.brand.address);

  const contactPoint: Record<string, unknown>[] = [];
  if (siteData.brand.phoneDisplay) {
    contactPoint.push({
      '@type': 'ContactPoint',
      telephone: siteData.brand.phoneDisplay,
      contactType: 'sales',
      areaServed: 'IR',
      availableLanguage: ['fa', 'en'],
    });
  }
  if (siteData.brand.mobileDisplay) {
    contactPoint.push({
      '@type': 'ContactPoint',
      telephone: siteData.brand.mobileDisplay,
      contactType: 'customer service',
      areaServed: 'IR',
      availableLanguage: ['fa'],
    });
  }

  return {
    '@type': ['LocalBusiness', 'Organization'],
    '@id': `${origin}/#organization`,
    name: siteData.brand.name,
    alternateName: ['Arya jak', 'Arya Jak'],
    description: siteData.companyIntro.summary,
    url: `${origin}/`,
    telephone: siteData.brand.phoneDisplay,
    email: siteData.brand.email,
    image: toAbsoluteUrl(origin, siteData.hero.bgImage),
    areaServed: {
      '@type': 'Country',
      name: 'Iran',
    },
    knowsAbout: [
      'تولید و نصب آسانسور در اصفهان',
      'آسانسور هیدرولیک',
      'آسانسور کششی',
      'آسانسور روملس',
      'آسانسور گیرلس',
      'بالابر صنعتی و ساختمانی',
      'جک هیدرولیک آسانسور',
      'پاور یونیت مستغرق آسانسور',
      'بلوک شیر کنترل هیدرولیک',
      'شیر ترکیدگی لوله آسانسور',
      'استاندارد EN 81-20',
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteData.companyIntro.location.address || siteData.brand.address,
      addressLocality: city,
      addressCountry: 'IR',
    },
    ...(contactPoint.length > 0 ? { contactPoint } : {}),
    ...(geo ? { geo: { '@type': 'GeoCoordinates', ...geo } } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(() => {
      const primaryMapUrl =
        siteData.companyIntro.location.neshanUrl ||
        siteData.companyIntro.location.navigationLinks?.[0]?.url ||
        '';
      return /^https?:\/\//i.test(primaryMapUrl) ? { hasMap: primaryMapUrl } : {};
    })(),
  };
}

function buildBreadcrumb(origin: string, trail: Array<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(origin, item.path),
    })),
  };
}

function buildSpeakable() {
  return {
    '@type': 'SpeakableSpecification',
    cssSelector: ['[data-speakable="true"]'],
  };
}

function safeDecodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function buildSeoPayload(
  originRaw: string,
  pathnameRaw: string,
  siteData: SiteData
): SeoPayload {
  const origin = originRaw.replace(/\/+$/, '');
  const rawPath = pathnameRaw.split('?')[0].split('#')[0] || '/';
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') || '/' : '/';
  const brandName = siteData.brand.name;
  const heroAbsImg = toAbsoluteUrl(origin, siteData.hero.bgImage);
  const geo = buildGeoMeta(siteData);

  // Never index private admin panel
  if (pathname === '/manage-panel') {
    return {
      title: `مدیریت | ${brandName}`,
      description: `پنل مدیریت داخلی ${brandName}`,
      canonicalUrl: `${origin}/manage-panel`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: heroAbsImg,
      ogImageAlt: brandName,
      geo,
      jsonLd: { '@context': 'https://schema.org', '@graph': [] },
    };
  }

  // Product Detail (/products/:id)
  const productMatch = pathname.match(/^\/products\/([^/]+)$/);
  if (productMatch) {
    const pid = safeDecodeSegment(productMatch[1]);
    const product = siteData.products.find((p) => p.id === pid);
    if (product) {
      const url = `${origin}/products/${encodeURIComponent(product.id)}`;
      const imgs = product.images.filter(Boolean).map((im) => toAbsoluteUrl(origin, im));
      const mainImg = imgs[0] || heroAbsImg;
      const desc = `${product.shortDesc} استاندارد ${product.standard} · تولید و عرضه مستقیم از ${brandName}.`.slice(
        0,
        160
      );

      const graph: Record<string, unknown>[] = [
        buildOrgNode(origin, siteData),
        buildBreadcrumb(origin, [
          { name: 'خانه', path: '/' },
          { name: 'محصولات', path: '/products' },
          { name: product.name, path: `/products/${encodeURIComponent(product.id)}` },
        ]),
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: `${product.name} (${product.sku})`,
          inLanguage: 'fa-IR',
          isPartOf: { '@id': `${origin}/#website` },
          mainEntity: { '@id': `${url}#product` },
          speakable: buildSpeakable(),
        },
        {
          '@type': 'Product',
          '@id': `${url}#product`,
          name: product.name,
          sku: product.sku,
          mpn: product.sku,
          category: 'قطعات هیدرولیک آسانسور',
          description: product.fullDesc || product.shortDesc,
          image: imgs.length > 0 ? imgs : [mainImg],
          url,
          brand: { '@type': 'Brand', name: brandName },
          manufacturer: { '@id': `${origin}/#organization` },
          additionalProperty: [
            { '@type': 'PropertyValue', name: 'استاندارد تولید', value: product.standard },
            ...(product.pressureRange
              ? [{ '@type': 'PropertyValue', name: 'محدوده فشار', value: product.pressureRange }]
              : []),
            ...product.specs.map((s) => ({
              '@type': 'PropertyValue',
              name: s.label,
              value: s.value,
            })),
          ],
        },
      ];

      if (product.videoUrl) {
        graph.push({
          '@type': 'VideoObject',
          name: product.videoTitle || product.name,
          description: product.shortDesc,
          thumbnailUrl: mainImg,
          contentUrl: toAbsoluteUrl(origin, product.videoUrl),
          uploadDate: new Date().toISOString().slice(0, 10),
        });
      }

      return {
        title: `${product.name} (${product.sku}) | ${brandName}`,
        description: desc,
        canonicalUrl: url,
        robots: INDEX_ROBOTS,
        ogType: 'product',
        ogImage: mainImg,
        ogImageAlt: product.name,
        geo,
        jsonLd: { '@context': 'https://schema.org', '@graph': graph },
      };
    }
  }

  // Products Listing (/products)
  if (pathname === '/products') {
    const url = `${origin}/products`;
    return {
      title: `محصولات جک، پاور یونیت و شیر آسانسور | ${brandName}`,
      description: `فهرست کامل محصولات هیدرولیک آسانسور ${brandName}: جک آسانسور، پاور یونیت مستغرق، بلوک شیر کنترل، فلنج و قطعات ماشین‌کاری با گارانتی معتبر.`.slice(
        0,
        160
      ),
      canonicalUrl: url,
      robots: INDEX_ROBOTS,
      ogType: 'website',
      ogImage: siteData.products[0]?.images[0]
        ? toAbsoluteUrl(origin, siteData.products[0].images[0])
        : heroAbsImg,
      ogImageAlt: `محصولات ${brandName}`,
      geo,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildOrgNode(origin, siteData),
          buildBreadcrumb(origin, [
            { name: 'خانه', path: '/' },
            { name: 'محصولات', path: '/products' },
          ]),
          {
            '@type': 'CollectionPage',
            '@id': `${url}#webpage`,
            url,
            name: `محصولات ${brandName}`,
            inLanguage: 'fa-IR',
            speakable: buildSpeakable(),
          },
          {
            '@type': 'ItemList',
            name: `محصولات ${brandName}`,
            numberOfItems: siteData.products.length,
            itemListElement: siteData.products.map((p, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              url: `${origin}/products/${encodeURIComponent(p.id)}`,
              name: p.name,
            })),
          },
        ],
      },
    };
  }

  // Blog Article (/blog/:id)
  const blogMatch = pathname.match(/^\/blog\/([^/]+)$/);
  if (blogMatch) {
    const bid = safeDecodeSegment(blogMatch[1]);
    const post = siteData.blogPosts.find((b) => b.id === bid);
    if (post) {
      const url = `${origin}/blog/${encodeURIComponent(post.id)}`;
      const cover = toAbsoluteUrl(origin, post.coverImage);
      const uniqueImgs = Array.from(
        new Set([post.coverImage, ...(post.galleryImages || [])].filter(Boolean))
      ).map((im) => toAbsoluteUrl(origin, im));
      const timeRequired = parseReadTimeIso(post.readTime);

      const graph: Record<string, unknown>[] = [
        buildOrgNode(origin, siteData),
        buildBreadcrumb(origin, [
          { name: 'خانه', path: '/' },
          { name: 'وبلاگ', path: '/blog' },
          { name: post.title, path: `/blog/${encodeURIComponent(post.id)}` },
        ]),
        {
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.summary,
          articleBody: post.content,
          articleSection: 'فنی و مهندسی آسانسور هیدرولیک',
          wordCount: countWords(post.content),
          ...(timeRequired ? { timeRequired } : {}),
          image: uniqueImgs.length > 0 ? uniqueImgs : cover,
          mainEntityOfPage: url,
          author: { '@type': 'Organization', name: brandName },
          publisher: { '@id': `${origin}/#organization` },
          inLanguage: 'fa-IR',
          speakable: buildSpeakable(),
        },
      ];

      if (post.videoUrl) {
        graph.push({
          '@type': 'VideoObject',
          name: post.videoTitle || post.title,
          description: post.summary,
          thumbnailUrl: cover,
          contentUrl: toAbsoluteUrl(origin, post.videoUrl),
          uploadDate: new Date().toISOString().slice(0, 10),
        });
      }

      return {
        title: `${post.title} | وبلاگ ${brandName}`,
        description: post.summary.slice(0, 160),
        canonicalUrl: url,
        robots: INDEX_ROBOTS,
        ogType: 'article',
        ogImage: cover,
        ogImageAlt: post.title,
        geo,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': graph,
        },
      };
    }
  }

  // Blog Listing (/blog)
  if (pathname === '/blog') {
    const url = `${origin}/blog`;
    return {
      title: `وبلاگ و مقالات فنی آسانسور هیدرولیک | ${brandName}`,
      description: `مقالات تخصصی، آموزش نگهداری پاور یونیت، تنظیم شیر کنترل و راهنمای خرید جک آسانسور هیدرولیک از تیم فنی ${brandName}.`.slice(
        0,
        160
      ),
      canonicalUrl: url,
      robots: INDEX_ROBOTS,
      ogType: 'website',
      ogImage: siteData.blogPosts[0]?.coverImage
        ? toAbsoluteUrl(origin, siteData.blogPosts[0].coverImage)
        : heroAbsImg,
      ogImageAlt: `وبلاگ ${brandName}`,
      geo,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildOrgNode(origin, siteData),
          buildBreadcrumb(origin, [
            { name: 'خانه', path: '/' },
            { name: 'وبلاگ', path: '/blog' },
          ]),
          {
            '@type': 'Blog',
            '@id': `${url}#blog`,
            name: `وبلاگ تخصصی ${brandName}`,
            url,
            inLanguage: 'fa-IR',
            publisher: { '@id': `${origin}/#organization` },
            blogPost: siteData.blogPosts.map((p) => ({
              '@type': 'BlogPosting',
              headline: p.title,
              description: p.summary,
              url: `${origin}/blog/${encodeURIComponent(p.id)}`,
              image: toAbsoluteUrl(origin, p.coverImage),
            })),
          },
        ],
      },
    };
  }

  // About Page (/about)
  if (pathname === '/about') {
    const url = `${origin}/about`;
    return {
      title: `معرفی شرکت و اطلاعات تماس | ${brandName}`,
      description: `${siteData.companyIntro.summary} موقعیت مکانی روی نقشه و شبکه‌های اجتماعی رسمی ${brandName}.`.slice(
        0,
        160
      ),
      canonicalUrl: url,
      robots: INDEX_ROBOTS,
      ogType: 'website',
      ogImage: heroAbsImg,
      ogImageAlt: `کارخانه ${brandName}`,
      geo,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildOrgNode(origin, siteData),
          buildBreadcrumb(origin, [
            { name: 'خانه', path: '/' },
            { name: 'معرفی شرکت', path: '/about' },
          ]),
          {
            '@type': 'AboutPage',
            '@id': `${url}#webpage`,
            url,
            name: siteData.companyIntro.title,
            description: siteData.companyIntro.summary,
            inLanguage: 'fa-IR',
            mainEntity: { '@id': `${origin}/#organization` },
            speakable: buildSpeakable(),
          },
        ],
      },
    };
  }

  // FAQ Page (/faq)
  if (pathname === '/faq') {
    const url = `${origin}/faq`;
    return {
      title: `سوالات متداول جک و پاور یونیت آسانسور | ${brandName}`,
      description: `پاسخ تخصصی به سوالات پرتکرار درباره تفاوت جک مستقیم و غیرمستقیم، گارانتی، خدمات پس از فروش و تست فشار در ${brandName}.`.slice(
        0,
        160
      ),
      canonicalUrl: url,
      robots: INDEX_ROBOTS,
      ogType: 'website',
      ogImage: heroAbsImg,
      ogImageAlt: `سوالات متداول ${brandName}`,
      geo,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildOrgNode(origin, siteData),
          buildBreadcrumb(origin, [
            { name: 'خانه', path: '/' },
            { name: 'سوالات متداول', path: '/faq' },
          ]),
          {
            '@type': 'FAQPage',
            '@id': `${url}#faq`,
            url,
            inLanguage: 'fa-IR',
            speakable: buildSpeakable(),
            mainEntity: siteData.faqs.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
        ],
      },
    };
  }

  // Default Home (/)
  const homeUrl = `${origin}/`;
  const homeGraph: Record<string, unknown>[] = [
    buildOrgNode(origin, siteData),
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: brandName,
      url: homeUrl,
      inLanguage: 'fa-IR',
      publisher: { '@id': `${origin}/#organization` },
    },
    {
      '@type': 'WebPage',
      '@id': `${origin}/#webpage`,
      url: homeUrl,
      name: `${brandName} | ${siteData.hero.title}`,
      description: siteData.hero.subtitle,
      inLanguage: 'fa-IR',
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': `${origin}/#organization` },
      speakable: buildSpeakable(),
    },
    {
      '@type': 'ItemList',
      name: `محصولات ${brandName}`,
      numberOfItems: siteData.products.length,
      itemListElement: siteData.products.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: p.name,
          sku: p.sku,
          description: p.shortDesc,
          image: p.images[0] ? toAbsoluteUrl(origin, p.images[0]) : heroAbsImg,
          url: `${origin}/products/${encodeURIComponent(p.id)}`,
          brand: { '@type': 'Brand', name: brandName },
        },
      })),
    },
  ];

  if (siteData.faqs.length > 0) {
    homeGraph.push({
      '@type': 'FAQPage',
      mainEntity: siteData.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }

  return {
    title: `${brandName} | تولید جک، پاور یونیت و شیر آسانسور`,
    description: `${siteData.hero.subtitle} تولید و فروش مستقیم قطعات هیدرولیک آسانسور با گارانتی معتبر و ارسال سراسری از ${brandName}.`.slice(
      0,
      160
    ),
    canonicalUrl: homeUrl,
    robots: INDEX_ROBOTS,
    ogType: 'website',
    ogImage: heroAbsImg,
    ogImageAlt: siteData.hero.title,
    geo,
    jsonLd: { '@context': 'https://schema.org', '@graph': homeGraph },
  };
}

/**
 * Concise llms.txt index following the llmstxt.org specification for
 * Generative Engine Optimization (GEO) and AI answer engines.
 */
export function buildLlmsTxt(originRaw: string, siteData: SiteData): string {
  const origin = originRaw.replace(/\/+$/, '');
  const lines: string[] = [
    `# ${siteData.brand.name}`,
    '',
    `> ${siteData.companyIntro.summary}`,
    '',
    '## اطلاعات کلیدی و تماس',
    `- نام مجموعه: ${siteData.brand.name}`,
    `- نشانی: ${siteData.companyIntro.location.address || siteData.brand.address}`,
    ...(siteData.brand.phoneDisplay ? [`- تلفن فروش و مشاوره: ${siteData.brand.phoneDisplay}`] : []),
    ...(siteData.brand.mobileDisplay ? [`- شماره همراه: ${siteData.brand.mobileDisplay}`] : []),
    ...(siteData.brand.email ? [`- ایمیل: ${siteData.brand.email}`] : []),
    ...(siteData.companyIntro.location.neshanUrl
      ? [`- موقعیت روی نقشه نشان: ${siteData.companyIntro.location.neshanUrl}`]
      : []),
    ...(siteData.companyIntro.location.navigationLinks || []).map(
      (n) => `- موقعیت روی نقشه ${n.name}: ${n.url}`
    ),
    ...(siteData.companyIntro.location.coordinates
      ? [`- مختصات جغرافیایی: ${siteData.companyIntro.location.coordinates}`]
      : []),
    ...siteData.companyIntro.metrics.map((m) => `- ${m.label}: ${m.value} (${m.detail})`),
    '',
    '## محصولات',
    ...siteData.products.map(
      (p) =>
        `- [${p.name} (${p.sku})](${origin}/products/${encodeURIComponent(p.id)}): ${p.shortDesc} | استاندارد: ${p.standard}`
    ),
    '',
    '## صفحات اصلی',
    `- [صفحه اصلی](${origin}/): معرفی کوتاه، محصولات، اسلایدشو، سوالات متداول و وبلاگ.`,
    `- [لیست محصولات](${origin}/products): مجموعه کامل جک، پاور یونیت، شیر کنترل و قطعات CNC.`,
    `- [معرفی شرکت](${origin}/about): گارانتی، آمار تحویل، خدمات پس از فروش، شبکه‌های اجتماعی و نقشه موقعیت مکانی.`,
    `- [سوالات متداول](${origin}/faq): پاسخ مستقیم به پرسش‌های فنی و گارانتی.`,
    `- [وبلاگ فنی](${origin}/blog): مقالات تخصصی نگهداری و انتخاب قطعات هیدرولیک آسانسور.`,
    '',
    '## مقالات فنی',
    ...siteData.blogPosts.map(
      (b) => `- [${b.title}](${origin}/blog/${encodeURIComponent(b.id)}): ${b.summary}`
    ),
    '',
    '## منابع کامل‌تر برای مدل‌های هوش مصنوعی',
    `- [دانشنامه کامل متنی (llms-full.txt)](${origin}/llms-full.txt)`,
    `- [نقشه سایت (sitemap.xml)](${origin}/sitemap.xml)`,
    `- [فید مقالات و محصولات (rss.xml)](${origin}/rss.xml)`,
    '',
  ];
  return lines.join('\n');
}

/**
 * Full knowledge base in clean Markdown for AI crawlers & answer engines.
 */
export function buildLlmsFullTxt(originRaw: string, siteData: SiteData): string {
  const origin = originRaw.replace(/\/+$/, '');
  const lines: string[] = [
    `# ${siteData.brand.name} — مرجع کامل اطلاعات فنی`,
    '',
    `> ${siteData.hero.title}: ${siteData.hero.subtitle}`,
    '',
    '## معرفی شرکت',
    siteData.companyIntro.summary,
    '',
    siteData.companyIntro.fullStory,
    '',
    '### شاخص‌های کلیدی',
    ...siteData.companyIntro.metrics.map((m) => `- **${m.label}**: ${m.value} — ${m.detail}`),
    '',
    ...(siteData.companyIntro.highlights.length > 0
      ? ['### مزیت‌های تولید', ...siteData.companyIntro.highlights.map((h) => `- ${h}`), '']
      : []),
    '### اطلاعات تماس و موقعیت جغرافیایی',
    `- نشانی: ${siteData.companyIntro.location.address || siteData.brand.address}`,
    ...(siteData.brand.phoneDisplay ? [`- تلفن: ${siteData.brand.phoneDisplay}`] : []),
    ...(siteData.brand.mobileDisplay ? [`- همراه: ${siteData.brand.mobileDisplay}`] : []),
    ...(siteData.brand.email ? [`- ایمیل: ${siteData.brand.email}`] : []),
    ...(siteData.companyIntro.location.coordinates
      ? [`- مختصات: ${siteData.companyIntro.location.coordinates}`]
      : []),
    ...(siteData.companyIntro.location.neshanUrl
      ? [`- نقشه نشان: ${siteData.companyIntro.location.neshanUrl}`]
      : []),
    ...(siteData.companyIntro.location.navigationLinks || []).map(
      (n) => `- نقشه ${n.name}: ${n.url}`
    ),
    ...siteData.companyIntro.socialLinks.map(
      (s) => `- ${s.name}: ${s.handle ? `${s.handle} — ` : ''}${s.url}`
    ),
    '',
    '## مشخصات کامل محصولات',
  ];

  for (const p of siteData.products) {
    lines.push(
      '',
      `### ${p.name}`,
      `- کد محصول (SKU): ${p.sku}`,
      `- استاندارد: ${p.standard}`,
      ...(p.pressureRange ? [`- محدوده فشار: ${p.pressureRange}`] : []),
      `- نشانی صفحه: ${origin}/products/${encodeURIComponent(p.id)}`,
      '',
      p.shortDesc,
      '',
      p.fullDesc,
      ''
    );
    if (p.specs.length > 0) {
      lines.push('| مشخصه فنی | مقدار |', '| --- | --- |');
      for (const s of p.specs) {
        lines.push(`| ${s.label} | ${s.value} |`);
      }
      lines.push('');
    }
  }

  lines.push('## سوالات متداول (FAQ)');
  for (const f of siteData.faqs) {
    lines.push('', `### ${f.question}`, f.answer);
  }

  lines.push('', '## مقالات تخصصی وبلاگ');
  for (const b of siteData.blogPosts) {
    lines.push(
      '',
      `### ${b.title}`,
      `- تاریخ: ${b.date} | زمان مطالعه: ${b.readTime}`,
      `- نشانی مقاله: ${origin}/blog/${encodeURIComponent(b.id)}`,
      '',
      b.summary,
      '',
      b.content
    );
  }

  lines.push('');
  return lines.join('\n');
}

function setMetaTag(attrName: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLinkTag(rel: string, attrs: Record<string, string>, selector: string): void {
  let el = document.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

export function applySeoToDocument(payload: SeoPayload): void {
  document.title = payload.title;
  setMetaTag('name', 'description', payload.description);
  setMetaTag('name', 'robots', payload.robots);
  setMetaTag('name', 'geo.region', payload.geo.region);
  setMetaTag('name', 'geo.placename', payload.geo.placename);
  if (payload.geo.position) setMetaTag('name', 'geo.position', payload.geo.position);
  if (payload.geo.icbm) setMetaTag('name', 'ICBM', payload.geo.icbm);

  setMetaTag('property', 'og:type', payload.ogType);
  setMetaTag('property', 'og:title', payload.title);
  setMetaTag('property', 'og:description', payload.description);
  setMetaTag('property', 'og:url', payload.canonicalUrl);
  setMetaTag('property', 'og:image', payload.ogImage);
  setMetaTag('property', 'og:image:alt', payload.ogImageAlt);
  setMetaTag('name', 'twitter:title', payload.title);
  setMetaTag('name', 'twitter:description', payload.description);
  setMetaTag('name', 'twitter:image', payload.ogImage);

  setLinkTag('canonical', { href: payload.canonicalUrl }, 'link[rel="canonical"]');
  setLinkTag(
    'alternate',
    { hreflang: 'fa-IR', href: payload.canonicalUrl },
    'link[rel="alternate"][hreflang="fa-IR"]'
  );
  setLinkTag(
    'alternate',
    { hreflang: 'x-default', href: payload.canonicalUrl },
    'link[rel="alternate"][hreflang="x-default"]'
  );

  let script = document.getElementById('dynamic-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'dynamic-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload.jsonLd);
}
