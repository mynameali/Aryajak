export interface TechnicalSpec {
  label: string;
  value: string;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  standard: string;
  pressureRange: string;
  shortDesc: string;
  fullDesc: string;
  images: string[];
  videoUrl: string;
  videoTitle: string;
  specs: TechnicalSpec[];
}

export interface CompanyMetric {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export interface SlideshowItem {
  id: string;
  type: 'image' | 'video';
  title: string;
  caption: string;
  mediaUrl: string;
  posterUrl?: string;
  productId?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface BlogPost {
  id: string;
  title: string;
  summary: string;
  content: string;
  date: string;
  readTime: string;
  coverImage: string;
  galleryImages?: string[];
  videoUrl?: string;
  videoTitle?: string;
}

export interface SocialLink {
  id: string;
  name: string;
  handle: string;
  url: string;
  iconKey: 'instagram' | 'telegram' | 'whatsapp' | 'linkedin' | 'aparat' | 'website';
  logoUrl: string;
}

export interface NavigationLink {
  id: string;
  name: string;
  url: string;
  logoUrl?: string;
}

export interface LocationInfo {
  title: string;
  address: string;
  neshanUrl: string;
  neshanEmbedUrl: string;
  coordinates: string;
  navigationLinks?: NavigationLink[];
}

export interface SiteData {
  brand: {
    name: string;
    phoneDisplay: string;
    phoneHref: string;
    mobileDisplay: string;
    mobileHref: string;
    email: string;
    address: string;
    copyright: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    bgImage: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
  };
  companyIntro: {
    title: string;
    summary: string;
    fullStory: string;
    metrics: [CompanyMetric, CompanyMetric, CompanyMetric];
    highlights: string[];
    socialLinks: SocialLink[];
    location: LocationInfo;
  };
  slideshow: {
    title: string;
    subtitle: string;
    items: SlideshowItem[];
  };
  products: ProductItem[];
  faqs: FaqItem[];
  blogPosts: BlogPost[];
}

export interface MediaAsset {
  id: string;
  originalName: string;
  filename: string;
  url: string;
  type: 'image' | 'video';
  mimeType: string;
  size: number;
  createdAt: string;
}

