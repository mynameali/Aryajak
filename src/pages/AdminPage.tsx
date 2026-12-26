import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  Download,
  Film,
  Image as ImageIcon,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BlogPost,
  FaqItem,
  MediaAsset,
  ProductItem,
  SiteData,
  SlideshowItem,
  SocialLink,
} from '../types/site';
import { IndustrialImage } from '../components/IndustrialImage';
import { MediaPickerModal } from '../components/MediaPickerModal';

export type AdminTab =
  | 'media'
  | 'hero'
  | 'products'
  | 'about'
  | 'slideshow'
  | 'faq'
  | 'blog'
  | 'backup';

interface AdminPageProps {
  siteData: SiteData;
  saveError: string | null;
  onUpdate: (updater: (prev: SiteData) => SiteData) => void;
  onSaveServer: (data: SiteData, token: string) => Promise<{ ok: boolean; error?: string }>;
  onReset: () => void;
  onExport: () => void;
  onImport: (raw: string) => { ok: boolean; data?: SiteData; error?: string };
  onBackHome: () => void;
}

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: 'media', label: 'کتابخانه رسانه' },
  { id: 'hero', label: 'برند و هیرو' },
  { id: 'products', label: 'محصولات' },
  { id: 'about', label: 'معرفی شرکت' },
  { id: 'slideshow', label: 'اسلایدشو' },
  { id: 'faq', label: 'سوالات متداول' },
  { id: 'blog', label: 'وبلاگ' },
  { id: 'backup', label: 'پشتیبان‌گیری' },
];

const inputCls =
  'w-full h-10 px-3 rounded-md bg-[#0B0E11] border border-white/10 text-sm text-[#F1F5F9] placeholder:text-slate-600 focus:border-[#F59E0B] focus:outline-none';
const areaCls =
  'w-full p-3 rounded-md bg-[#0B0E11] border border-white/10 text-sm text-[#F1F5F9] placeholder:text-slate-600 leading-6 focus:border-[#F59E0B] focus:outline-none';
const labelCls = 'block text-xs font-medium text-slate-300 mb-1.5';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminPage({
  siteData,
  saveError,
  onUpdate,
  onSaveServer,
  onReset,
  onExport,
  onImport,
  onBackHome,
}: AdminPageProps) {
  // In-memory auth session token only (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<string>('');
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginConfirmPassword, setLoginConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [tab, setTab] = useState<AdminTab>('media');
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    siteData.products[0]?.id || ''
  );
  const [selectedBlogId, setSelectedBlogId] = useState<string>(
    siteData.blogPosts[0]?.id || ''
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reusable media picker modal state
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    filterType: 'image' | 'video' | 'all';
    onPick: ((asset: MediaAsset) => void) | null;
  }>({ open: false, filterType: 'image', onPick: null });

  const openPicker = (
    filterType: 'image' | 'video' | 'all',
    onPick: (asset: MediaAsset) => void
  ) => {
    setPickerState({ open: true, filterType, onPick });
  };

  const flash = useCallback((msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setStatusMsg(null);
    } else {
      setStatusMsg(msg);
      setErrorMsg(null);
    }
    window.setTimeout(() => {
      setStatusMsg(null);
      setErrorMsg(null);
    }, 3500);
  }, []);

  // Check if server requires first-run admin setup
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : { needsSetup: false }))
      .then((data) => setNeedsSetup(Boolean(data?.needsSetup)))
      .catch(() => setAuthError('ارتباط با سرور برقرار نشد.'))
      .finally(() => setAuthLoading(false));
  }, []);

  // Load media assets after login
  const fetchMedia = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/media', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMediaAssets(Array.isArray(data?.items) ? data.items : []);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      fetchMedia(authToken);
    }
  }, [authToken, fetchMedia]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (needsSetup && loginPassword !== loginConfirmPassword) {
      setAuthError('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    setSubmittingAuth(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(payload?.error || 'ورود ناموفق بود.');
        return;
      }
      setAuthToken(payload.token);
      setAuthUser(payload.username || loginUsername.trim());
      setNeedsSetup(false);
      setLoginPassword('');
      setLoginConfirmPassword('');
    } catch {
      setAuthError('خطا در ارتباط با سرور.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setAuthUser('');
    setMediaAssets([]);
  };

  const uploadMediaFile = async (file: File): Promise<MediaAsset | null> => {
    if (!authToken) return null;
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: fd,
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash(payload?.error || 'خطا در آپلود فایل.', true);
        return null;
      }
      const item = payload.item as MediaAsset;
      setMediaAssets((prev) => [item, ...prev]);
      flash(`فایل «${item.originalName}» روی هاست ذخیره شد.`);
      return item;
    } catch {
      flash('خطا در ارتباط هنگام آپلود فایل.', true);
      return null;
    } finally {
      setUploadingMedia(false);
    }
  };

  const deleteMediaAsset = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/media/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        flash(payload?.error || 'حذف فایل ناموفق بود.', true);
        return;
      }
      setMediaAssets((prev) => prev.filter((m) => m.id !== id));
      flash('فایل از هاست حذف شد.');
    } catch {
      flash('خطا در حذف فایل.', true);
    }
  };

  const handleSaveAll = async () => {
    if (!authToken) return;
    setSaving(true);
    const res = await onSaveServer(siteData, authToken);
    setSaving(false);
    if (res.ok) flash('تمام تغییرات با موفقیت روی سرور ذخیره شد.');
    else flash(res.error || 'خطا در ذخیره تغییرات.', true);
  };

  // Auth Gate
  if (authLoading) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-[#0B0E11] text-sm text-slate-400">
        در حال بررسی وضعیت ورود...
      </section>
    );
  }

  if (!authToken) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-[#0B0E11] px-4 py-12">
        <div className="w-full max-w-md rounded-lg bg-[#12171D] border border-white/10 p-7 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto w-11 h-11 rounded-full bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B]">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-[#F1F5F9]">
              {needsSetup ? 'راه‌اندازی اولیه حساب مدیریت' : 'ورود به پنل مدیریت'}
            </h1>
            <p className="text-xs text-slate-400 leading-6">
              {needsSetup
                ? 'برای اولین ورود، نام کاربری و رمز عبور دلخواه مدیر سایت را تعیین کنید.'
                : 'برای مدیریت محتوا، محصولات و کتابخانه رسانه وارد شوید.'}
            </p>
          </div>

          {authError && (
            <div className="rounded-md bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-user" className={labelCls}>
                نام کاربری
              </label>
              <input
                id="admin-user"
                type="text"
                dir="ltr"
                autoComplete="username"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className={inputCls}
                placeholder="admin"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className={labelCls}>
                رمز عبور
              </label>
              <input
                id="admin-pass"
                type="password"
                dir="ltr"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className={inputCls}
                placeholder="••••••••"
              />
            </div>

            {needsSetup && (
              <div>
                <label htmlFor="admin-pass-confirm" className={labelCls}>
                  تکرار رمز عبور
                </label>
                <input
                  id="admin-pass-confirm"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  required
                  value={loginConfirmPassword}
                  onChange={(e) => setLoginConfirmPassword(e.target.value)}
                  className={inputCls}
                  placeholder="••••••••"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-2.5 px-4 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {submittingAuth
                ? 'لطفاً صبر کنید...'
                : needsSetup
                  ? 'ثبت و ورود به پنل'
                  : 'ورود'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackHome}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-[#F59E0B] pt-2 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به صفحه اصلی سایت</span>
          </button>
        </div>
      </section>
    );
  }

  const activeProduct =
    siteData.products.find((p) => p.id === selectedProductId) || siteData.products[0];
  const activeBlog =
    siteData.blogPosts.find((b) => b.id === selectedBlogId) || siteData.blogPosts[0];

  const updateProduct = (id: string, fn: (p: ProductItem) => ProductItem) => {
    onUpdate((prev) => ({
      ...prev,
      products: prev.products.map((item) => (item.id === id ? fn(item) : item)),
    }));
  };

  const addProduct = () => {
    const id = `prod-${Date.now()}`;
    const newItem: ProductItem = {
      id,
      sku: `AH-NEW-${Math.floor(10 + Math.random() * 89)}`,
      name: 'محصول جدید',
      standard: 'EN 81-20',
      pressureRange: '',
      shortDesc: 'توضیح کوتاه محصول جدید.',
      fullDesc: 'توضیحات کامل و فنی محصول را در این بخش وارد کنید.',
      images: [mediaAssets.find((m) => m.type === 'image')?.url || '/src/assets/images/product_hydraulic_jack_1798145783575.jpg'],
      videoUrl: '',
      videoTitle: 'ویدیوی معرفی محصول',
      specs: [{ label: 'جنس بدنه', value: 'فولاد آلیاژی' }],
    };
    onUpdate((prev) => ({ ...prev, products: [newItem, ...prev.products] }));
    setSelectedProductId(id);
    flash('محصول جدید اضافه شد. برای ثبت نهایی، دکمه «ذخیره تغییرات» را بزنید.');
  };

  const addSlide = () => {
    const newSlide: SlideshowItem = {
      id: `slide-${Date.now()}`,
      type: 'image',
      title: 'اسلاید جدید',
      caption: 'توضیح کوتاه زیر تصویر یا ویدیو.',
      mediaUrl: mediaAssets.find((m) => m.type === 'image')?.url || '/src/assets/images/product_hydraulic_jack_1798145783575.jpg',
      productId: '',
    };
    onUpdate((prev) => ({
      ...prev,
      slideshow: { ...prev.slideshow, items: [newSlide, ...prev.slideshow.items] },
    }));
  };

  const addFaq = () => {
    const newFaq: FaqItem = {
      id: `faq-${Date.now()}`,
      question: 'سوال جدید',
      answer: 'پاسخ کامل این سوال را اینجا بنویسید.',
    };
    onUpdate((prev) => ({ ...prev, faqs: [...prev.faqs, newFaq] }));
  };

  const addBlogPost = () => {
    const id = `post-${Date.now()}`;
    const newPost: BlogPost = {
      id,
      title: 'مقاله جدید وبلاگ',
      summary: 'خلاصه کوتاه مقاله برای نمایش در نوار افقی وبلاگ.',
      content: 'متن کامل مقاله را اینجا بنویسید...',
      date: '۱۴۰۵/۱۰/۰۱',
      readTime: '۳ دقیقه مطالعه',
      coverImage: mediaAssets.find((m) => m.type === 'image')?.url || '/src/assets/images/product_power_unit_1798145785056.jpg',
      galleryImages: [],
      videoUrl: '',
      videoTitle: '',
    };
    onUpdate((prev) => ({ ...prev, blogPosts: [newPost, ...prev.blogPosts] }));
    setSelectedBlogId(id);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const res = onImport(reader.result);
        if (res.ok && res.data && authToken) {
          await onSaveServer(res.data, authToken);
          flash('پشتیبان با موفقیت بازیابی و روی سرور ذخیره شد.');
        } else {
          flash(res.error || 'خطا در بازیابی فایل.', true);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section className="min-h-screen bg-[#0B0E11] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Admin Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-3 text-xs text-slate-400 mb-1.5">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 hover:text-[#F59E0B] cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>مشاهده سایت</span>
              </button>
              <span aria-hidden="true">·</span>
              <span>کاربر فعال: {authUser}</span>
            </div>
            <h1 className="text-2xl font-bold text-[#F1F5F9]">پنل مدیریت سایت</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 border border-white/15 hover:bg-white/5 rounded-md cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        {(saveError || errorMsg) && (
          <div className="rounded-md bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
            {saveError || errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-md bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-4 py-2.5 text-xs text-[#FBBF24]">
            {statusMsg}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-white/10">
          {ADMIN_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#F59E0B] text-[#0B0E11]'
                  : 'bg-[#12171D] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab: Media Library (Host Uploads) */}
        {tab === 'media' && (
          <div className="space-y-6">
            <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#F1F5F9]">
                  آپلود عکس و ویدیو روی هاست
                </h2>
                <p className="mt-1 text-xs text-slate-400 leading-6">
                  فایل‌های آپلودشده در پوشه سرور ذخیره می‌شوند و می‌توانید در تمام بخش‌های سایت فقط با یک کلیک آن‌ها را انتخاب کنید.
                </p>
              </div>
              <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-4 h-4" />
                <span>{uploadingMedia ? 'در حال آپلود...' : 'آپلود عکس یا ویدیو'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  disabled={uploadingMedia}
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) await uploadMediaFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {mediaAssets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/15 bg-[#12171D] py-14 text-center text-sm text-slate-400">
                هنوز فایلی روی هاست آپلود نشده است.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {mediaAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="rounded-lg overflow-hidden bg-[#12171D] border border-white/10 flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-black overflow-hidden">
                      {asset.type === 'video' ? (
                        <video
                          src={asset.url}
                          controls
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <IndustrialImage
                          src={asset.url}
                          alt={asset.originalName}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs text-slate-200">
                        {asset.type === 'video' ? (
                          <Film className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                        )}
                        <span className="truncate">{asset.originalName}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span dir="ltr" className="tabular-nums">
                          {formatBytes(asset.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteMediaAsset(asset.id)}
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Brand & Hero */}
        {tab === 'hero' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-4">
              <h2 className="text-base font-bold text-[#F1F5F9] pb-2 border-b border-white/10">
                اطلاعات برند و تماس
              </h2>
              <div>
                <label className={labelCls}>نام شرکت</label>
                <input
                  className={inputCls}
                  value={siteData.brand.name}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, brand: { ...p.brand, name: e.target.value } }))
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>شماره تماس مشاوره</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    value={siteData.brand.phoneDisplay}
                    onChange={(e) => {
                      const val = e.target.value;
                      const digits = val.replace(/[^+\d]/g, '');
                      onUpdate((p) => ({
                        ...p,
                        brand: {
                          ...p.brand,
                          phoneDisplay: val,
                          phoneHref: `tel:${digits.startsWith('0') ? '+98' + digits.slice(1) : digits}`,
                        },
                      }));
                    }}
                  />
                </div>
                <div>
                  <label className={labelCls}>شماره موبایل (فوتر و تماس)</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    value={siteData.brand.mobileDisplay}
                    onChange={(e) => {
                      const val = e.target.value;
                      const digits = val.replace(/[^+\d]/g, '');
                      onUpdate((p) => ({
                        ...p,
                        brand: {
                          ...p.brand,
                          mobileDisplay: val,
                          mobileHref: `tel:${digits.startsWith('0') ? '+98' + digits.slice(1) : digits}`,
                        },
                      }));
                    }}
                  />
                </div>
                <div>
                  <label className={labelCls}>ایمیل</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    value={siteData.brand.email}
                    onChange={(e) =>
                      onUpdate((p) => ({ ...p, brand: { ...p.brand, email: e.target.value } }))
                    }
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>آدرس</label>
                <input
                  className={inputCls}
                  value={siteData.brand.address}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, brand: { ...p.brand, address: e.target.value } }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>متن کپی‌رایت فوتر</label>
                <input
                  className={inputCls}
                  value={siteData.brand.copyright}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, brand: { ...p.brand, copyright: e.target.value } }))
                  }
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-4">
              <h2 className="text-base font-bold text-[#F1F5F9] pb-2 border-b border-white/10">
                بخش اصلی (هیرو)
              </h2>
              <div>
                <label className={labelCls}>خط بالای تیتر</label>
                <input
                  className={inputCls}
                  value={siteData.hero.kicker}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, hero: { ...p.hero, kicker: e.target.value } }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>تیتر اصلی</label>
                <input
                  className={inputCls}
                  value={siteData.hero.title}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, hero: { ...p.hero, title: e.target.value } }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>زیرتیتر</label>
                <textarea
                  rows={2}
                  className={areaCls}
                  value={siteData.hero.subtitle}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, hero: { ...p.hero, subtitle: e.target.value } }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>تصویر پس‌زمینه هیرو</label>
                <div className="flex gap-2">
                  <input
                    className={inputCls}
                    dir="ltr"
                    value={siteData.hero.bgImage}
                    onChange={(e) =>
                      onUpdate((p) => ({ ...p, hero: { ...p.hero, bgImage: e.target.value } }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      openPicker('image', (asset) =>
                        onUpdate((p) => ({ ...p, hero: { ...p.hero, bgImage: asset.url } }))
                      )
                    }
                    className="px-3.5 h-10 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white whitespace-nowrap cursor-pointer"
                  >
                    انتخاب رسانه
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab: Products */}
        {tab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 rounded-lg bg-[#12171D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h2 className="text-sm font-bold text-[#F1F5F9]">محصولات</h2>
                <button
                  type="button"
                  onClick={addProduct}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>جدید</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {siteData.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={`w-full text-right px-3 py-2.5 rounded-md text-sm cursor-pointer ${
                      activeProduct?.id === p.id
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40 font-semibold'
                        : 'text-slate-300 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{p.sku}</div>
                  </button>
                ))}
              </div>
            </div>

            {activeProduct && (
              <div className="lg:col-span-8 rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <h2 className="text-base font-bold text-[#F1F5F9]">ویرایش محصول</h2>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => {
                        const rem = prev.products.filter((p) => p.id !== activeProduct.id);
                        setSelectedProductId(rem[0]?.id || '');
                        return { ...prev, products: rem };
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>نام محصول</label>
                    <input
                      className={inputCls}
                      value={activeProduct.name}
                      onChange={(e) =>
                        updateProduct(activeProduct.id, (p) => ({ ...p, name: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>کد فنی</label>
                    <input
                      className={inputCls}
                      dir="ltr"
                      value={activeProduct.sku}
                      onChange={(e) =>
                        updateProduct(activeProduct.id, (p) => ({ ...p, sku: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>استاندارد</label>
                    <input
                      className={inputCls}
                      dir="ltr"
                      value={activeProduct.standard}
                      onChange={(e) =>
                        updateProduct(activeProduct.id, (p) => ({ ...p, standard: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>توضیح کوتاه</label>
                  <textarea
                    rows={2}
                    className={areaCls}
                    value={activeProduct.shortDesc}
                    onChange={(e) =>
                      updateProduct(activeProduct.id, (p) => ({ ...p, shortDesc: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label className={labelCls}>توضیحات کامل (صفحه اختصاصی محصول)</label>
                  <textarea
                    rows={4}
                    className={areaCls}
                    value={activeProduct.fullDesc}
                    onChange={(e) =>
                      updateProduct(activeProduct.id, (p) => ({ ...p, fullDesc: e.target.value }))
                    }
                  />
                </div>

                {/* Product Video from Media Library */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">ویدیوی محصول</label>
                    <button
                      type="button"
                      onClick={() =>
                        openPicker('video', (asset) =>
                          updateProduct(activeProduct.id, (p) => ({ ...p, videoUrl: asset.url }))
                        )
                      }
                      className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                    >
                      انتخاب ویدیو از کتابخانه رسانه
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      className={inputCls}
                      dir="ltr"
                      placeholder="/uploads/video.mp4"
                      value={activeProduct.videoUrl}
                      onChange={(e) =>
                        updateProduct(activeProduct.id, (p) => ({ ...p, videoUrl: e.target.value }))
                      }
                    />
                    <input
                      className={inputCls}
                      placeholder="عنوان ویدیو"
                      value={activeProduct.videoTitle}
                      onChange={(e) =>
                        updateProduct(activeProduct.id, (p) => ({
                          ...p,
                          videoTitle: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Gallery Images Picker */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      تصاویر گالری محصول (چند عکس)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        openPicker('image', (asset) =>
                          updateProduct(activeProduct.id, (p) => ({
                            ...p,
                            images: [...p.images, asset.url],
                          }))
                        )
                      }
                      className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                    >
                      + افزودن عکس از کتابخانه رسانه
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activeProduct.images.map((url, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          className={inputCls}
                          dir="ltr"
                          value={url}
                          onChange={(e) =>
                            updateProduct(activeProduct.id, (p) => ({
                              ...p,
                              images: p.images.map((im, i) => (i === idx ? e.target.value : im)),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateProduct(activeProduct.id, (p) => ({
                              ...p,
                              images: p.images.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="حذف عکس"
                          className="w-10 h-10 shrink-0 rounded-md border border-white/10 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Specs Table Editor */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">مشخصات فنی</label>
                    <button
                      type="button"
                      onClick={() =>
                        updateProduct(activeProduct.id, (p) => ({
                          ...p,
                          specs: [...p.specs, { label: 'ویژگی', value: 'مقدار' }],
                        }))
                      }
                      className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                    >
                      + افزودن سطر
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activeProduct.specs.map((spec, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          className={`${inputCls} col-span-5`}
                          value={spec.label}
                          onChange={(e) =>
                            updateProduct(activeProduct.id, (p) => ({
                              ...p,
                              specs: p.specs.map((s, i) =>
                                i === idx ? { ...s, label: e.target.value } : s
                              ),
                            }))
                          }
                        />
                        <input
                          className={`${inputCls} col-span-6`}
                          value={spec.value}
                          onChange={(e) =>
                            updateProduct(activeProduct.id, (p) => ({
                              ...p,
                              specs: p.specs.map((s, i) =>
                                i === idx ? { ...s, value: e.target.value } : s
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateProduct(activeProduct.id, (p) => ({
                              ...p,
                              specs: p.specs.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="حذف سطر"
                          className="col-span-1 h-10 rounded-md border border-white/10 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab: Company Intro */}
        {tab === 'about' && (
          <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-6">
            <div className="space-y-4">
              <div>
                <label className={labelCls}>عنوان معرفی شرکت</label>
                <input
                  className={inputCls}
                  value={siteData.companyIntro.title}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      companyIntro: { ...p.companyIntro, title: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>متن کوتاه صفحه اصلی</label>
                <textarea
                  rows={2}
                  className={areaCls}
                  value={siteData.companyIntro.summary}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      companyIntro: { ...p.companyIntro, summary: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>توضیحات کامل صفحه معرفی شرکت</label>
                <textarea
                  rows={4}
                  className={areaCls}
                  value={siteData.companyIntro.fullStory}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      companyIntro: { ...p.companyIntro, fullStory: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/10">
              {siteData.companyIntro.metrics.map((metric, idx) => (
                <div
                  key={metric.id}
                  className="p-4 rounded-md bg-[#0B0E11] border border-white/10 space-y-3"
                >
                  <div>
                    <label className={labelCls}>عنوان شاخص {idx + 1}</label>
                    <input
                      className={inputCls}
                      value={metric.label}
                      onChange={(e) =>
                        onUpdate((p) => {
                          const next = [...p.companyIntro.metrics] as SiteData['companyIntro']['metrics'];
                          next[idx] = { ...next[idx], label: e.target.value };
                          return { ...p, companyIntro: { ...p.companyIntro, metrics: next } };
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>مقدار</label>
                    <input
                      className={inputCls}
                      value={metric.value}
                      onChange={(e) =>
                        onUpdate((p) => {
                          const next = [...p.companyIntro.metrics] as SiteData['companyIntro']['metrics'];
                          next[idx] = { ...next[idx], value: e.target.value };
                          return { ...p, companyIntro: { ...p.companyIntro, metrics: next } };
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>توضیح کوتاه</label>
                    <input
                      className={inputCls}
                      value={metric.detail}
                      onChange={(e) =>
                        onUpdate((p) => {
                          const next = [...p.companyIntro.metrics] as SiteData['companyIntro']['metrics'];
                          next[idx] = { ...next[idx], detail: e.target.value };
                          return { ...p, companyIntro: { ...p.companyIntro, metrics: next } };
                        })
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Social Links Editor */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#F1F5F9]">شبکه‌های اجتماعی</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    اینستاگرام، تلگرام، واتساپ و سایر شبکه‌ها را به همراه لوگوی اختصاصی مدیریت کنید.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((p) => ({
                      ...p,
                      companyIntro: {
                        ...p.companyIntro,
                        socialLinks: [
                          ...p.companyIntro.socialLinks,
                          {
                            id: `soc-${Date.now()}`,
                            name: 'شبکه جدید',
                            handle: '@example',
                            url: 'https://',
                            iconKey: 'instagram',
                            logoUrl: '',
                          },
                        ],
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن شبکه اجتماعی</span>
                </button>
              </div>

              <div className="space-y-3">
                {siteData.companyIntro.socialLinks.map((soc) => (
                  <div
                    key={soc.id}
                    className="p-4 rounded-md bg-[#0B0E11] border border-white/10 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <select
                        className="h-9 px-3 rounded-md bg-[#12171D] border border-white/10 text-xs text-[#F59E0B]"
                        value={soc.iconKey}
                        onChange={(e) =>
                          onUpdate((p) => ({
                            ...p,
                            companyIntro: {
                              ...p.companyIntro,
                              socialLinks: p.companyIntro.socialLinks.map((item) =>
                                item.id === soc.id
                                  ? { ...item, iconKey: e.target.value as SocialLink['iconKey'] }
                                  : item
                              ),
                            },
                          }))
                        }
                      >
                        <option value="instagram">اینستاگرام</option>
                        <option value="telegram">تلگرام</option>
                        <option value="whatsapp">واتساپ</option>
                        <option value="linkedin">لینکدین</option>
                        <option value="aparat">آپارات</option>
                        <option value="website">وب‌سایت / سایر</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((p) => ({
                            ...p,
                            companyIntro: {
                              ...p.companyIntro,
                              socialLinks: p.companyIntro.socialLinks.filter(
                                (item) => item.id !== soc.id
                              ),
                            },
                          }))
                        }
                        className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>نام نمایشی</label>
                        <input
                          className={inputCls}
                          value={soc.name}
                          onChange={(e) =>
                            onUpdate((p) => ({
                              ...p,
                              companyIntro: {
                                ...p.companyIntro,
                                socialLinks: p.companyIntro.socialLinks.map((item) =>
                                  item.id === soc.id ? { ...item, name: e.target.value } : item
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>آیدی یا توضیح کوتاه</label>
                        <input
                          className={inputCls}
                          dir="auto"
                          value={soc.handle}
                          onChange={(e) =>
                            onUpdate((p) => ({
                              ...p,
                              companyIntro: {
                                ...p.companyIntro,
                                socialLinks: p.companyIntro.socialLinks.map((item) =>
                                  item.id === soc.id ? { ...item, handle: e.target.value } : item
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>لینک صفحه</label>
                        <input
                          className={inputCls}
                          dir="ltr"
                          value={soc.url}
                          onChange={(e) =>
                            onUpdate((p) => ({
                              ...p,
                              companyIntro: {
                                ...p.companyIntro,
                                socialLinks: p.companyIntro.socialLinks.map((item) =>
                                  item.id === soc.id ? { ...item, url: e.target.value } : item
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>لوگوی اختصاصی (اختیاری)</label>
                        <div className="flex gap-2">
                          <input
                            className={inputCls}
                            dir="ltr"
                            placeholder="خالی = آیکون پیش‌فرض"
                            value={soc.logoUrl}
                            onChange={(e) =>
                              onUpdate((p) => ({
                                ...p,
                                companyIntro: {
                                  ...p.companyIntro,
                                  socialLinks: p.companyIntro.socialLinks.map((item) =>
                                    item.id === soc.id
                                      ? { ...item, logoUrl: e.target.value }
                                      : item
                                  ),
                                },
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              openPicker('image', (asset) =>
                                onUpdate((p) => ({
                                  ...p,
                                  companyIntro: {
                                    ...p.companyIntro,
                                    socialLinks: p.companyIntro.socialLinks.map((item) =>
                                      item.id === soc.id ? { ...item, logoUrl: asset.url } : item
                                    ),
                                  },
                                }))
                              )
                            }
                            className="px-3 h-10 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white whitespace-nowrap cursor-pointer"
                          >
                            انتخاب لوگو
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Neshan & Extra Navigation Apps Location Editor */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  موقعیت مکانی و نرم‌افزارهای مسیریابی
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  اگر لینک Embed نقشه وارد شود، نقشه به‌صورت بزرگ نمایش داده می‌شود؛ در غیر این صورت به‌صورت جمع‌وجور همراه با دکمه‌های مسیریابی نشان داده خواهد شد.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>عنوان بخش نقشه</label>
                  <input
                    className={inputCls}
                    value={siteData.companyIntro.location.title}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        companyIntro: {
                          ...p.companyIntro,
                          location: { ...p.companyIntro.location, title: e.target.value },
                        },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>مختصات جغرافیایی (اختیاری)</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    placeholder="35.3312, 51.2398"
                    value={siteData.companyIntro.location.coordinates}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        companyIntro: {
                          ...p.companyIntro,
                          location: { ...p.companyIntro.location, coordinates: e.target.value },
                        },
                      }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>آدرس نمایشی روی نقشه</label>
                <input
                  className={inputCls}
                  value={siteData.companyIntro.location.address}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      companyIntro: {
                        ...p.companyIntro,
                        location: { ...p.companyIntro.location, address: e.target.value },
                      },
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>لینک مستقیم مسیریابی نشان</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    placeholder="https://neshan.org/maps/..."
                    value={siteData.companyIntro.location.neshanUrl}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        companyIntro: {
                          ...p.companyIntro,
                          location: { ...p.companyIntro.location, neshanUrl: e.target.value },
                        },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>لینک Embed نقشه (بلد یا نشان - اختیاری)</label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    placeholder="https://balad.ir/embed?p=... یا https://neshan.org/maps/iframe/..."
                    value={siteData.companyIntro.location.neshanEmbedUrl}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        companyIntro: {
                          ...p.companyIntro,
                          location: {
                            ...p.companyIntro.location,
                            neshanEmbedUrl: e.target.value,
                          },
                        },
                      }))
                    }
                  />
                </div>
              </div>

              {/* Additional Navigation Apps (Balad, Google Maps, Waze, etc.) */}
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#F1F5F9]">
                      سایر نرم‌افزارهای مسیریابی
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      مانند بلد، گوگل مپ، ویز یا اپل مپ به همراه لوگوی اختیاری.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({
                        ...p,
                        companyIntro: {
                          ...p.companyIntro,
                          location: {
                            ...p.companyIntro.location,
                            navigationLinks: [
                              ...(p.companyIntro.location.navigationLinks || []),
                              {
                                id: `nav-${Date.now()}`,
                                name: 'مسیریاب جدید',
                                url: 'https://',
                                logoUrl: '',
                              },
                            ],
                          },
                        },
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن مسیریاب</span>
                  </button>
                </div>

                {(siteData.companyIntro.location.navigationLinks || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    هنوز لینک مسیریاب دیگری اضافه نشده است.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {(siteData.companyIntro.location.navigationLinks || []).map((nav) => (
                      <div
                        key={nav.id}
                        className="rounded-md bg-[#0B0E11] border border-white/10 p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                      >
                        <div className="sm:col-span-3">
                          <label className={labelCls}>نام نرم‌افزار</label>
                          <input
                            className={inputCls}
                            placeholder="مثلاً: بلد"
                            value={nav.name}
                            onChange={(e) =>
                              onUpdate((p) => ({
                                ...p,
                                companyIntro: {
                                  ...p.companyIntro,
                                  location: {
                                    ...p.companyIntro.location,
                                    navigationLinks: (
                                      p.companyIntro.location.navigationLinks || []
                                    ).map((item) =>
                                      item.id === nav.id ? { ...item, name: e.target.value } : item
                                    ),
                                  },
                                },
                              }))
                            }
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className={labelCls}>لینک مسیریابی</label>
                          <input
                            className={inputCls}
                            dir="ltr"
                            placeholder="https://balad.ir/..."
                            value={nav.url}
                            onChange={(e) =>
                              onUpdate((p) => ({
                                ...p,
                                companyIntro: {
                                  ...p.companyIntro,
                                  location: {
                                    ...p.companyIntro.location,
                                    navigationLinks: (
                                      p.companyIntro.location.navigationLinks || []
                                    ).map((item) =>
                                      item.id === nav.id ? { ...item, url: e.target.value } : item
                                    ),
                                  },
                                },
                              }))
                            }
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className={labelCls}>لوگو (اختیاری)</label>
                          <div className="flex gap-2">
                            <input
                              className={inputCls}
                              dir="ltr"
                              placeholder="/uploads/logo.png"
                              value={nav.logoUrl || ''}
                              onChange={(e) =>
                                onUpdate((p) => ({
                                  ...p,
                                  companyIntro: {
                                    ...p.companyIntro,
                                    location: {
                                      ...p.companyIntro.location,
                                      navigationLinks: (
                                        p.companyIntro.location.navigationLinks || []
                                      ).map((item) =>
                                        item.id === nav.id
                                          ? { ...item, logoUrl: e.target.value }
                                          : item
                                      ),
                                    },
                                  },
                                }))
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                openPicker('image', (asset) =>
                                  onUpdate((p) => ({
                                    ...p,
                                    companyIntro: {
                                      ...p.companyIntro,
                                      location: {
                                        ...p.companyIntro.location,
                                        navigationLinks: (
                                          p.companyIntro.location.navigationLinks || []
                                        ).map((item) =>
                                          item.id === nav.id
                                            ? { ...item, logoUrl: asset.url }
                                            : item
                                        ),
                                      },
                                    },
                                  }))
                                )
                              }
                              className="px-2.5 h-10 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white whitespace-nowrap cursor-pointer"
                            >
                              انتخاب
                            </button>
                          </div>
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((p) => ({
                                ...p,
                                companyIntro: {
                                  ...p.companyIntro,
                                  location: {
                                    ...p.companyIntro.location,
                                    navigationLinks: (
                                      p.companyIntro.location.navigationLinks || []
                                    ).filter((item) => item.id !== nav.id),
                                  },
                                },
                              }))
                            }
                            aria-label="حذف مسیریاب"
                            className="w-10 h-10 rounded-md border border-white/10 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Slideshow */}
        {tab === 'slideshow' && (
          <div className="space-y-5">
            <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>عنوان بخش</label>
                <input
                  className={inputCls}
                  value={siteData.slideshow.title}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      slideshow: { ...p.slideshow, title: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>زیرعنوان</label>
                <input
                  className={inputCls}
                  value={siteData.slideshow.subtitle}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      slideshow: { ...p.slideshow, subtitle: e.target.value },
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={addSlide}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن اسلاید</span>
              </button>
            </div>

            <div className="space-y-4">
              {siteData.slideshow.items.map((slide) => (
                <div
                  key={slide.id}
                  className="rounded-lg bg-[#12171D] border border-white/10 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <select
                      className="h-9 px-3 rounded-md bg-[#0B0E11] border border-white/10 text-xs text-[#F59E0B]"
                      value={slide.type}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          slideshow: {
                            ...p.slideshow,
                            items: p.slideshow.items.map((s) =>
                              s.id === slide.id
                                ? { ...s, type: e.target.value as 'image' | 'video' }
                                : s
                            ),
                          },
                        }))
                      }
                    >
                      <option value="image">عکس</option>
                      <option value="video">ویدیو</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((p) => ({
                          ...p,
                          slideshow: {
                            ...p.slideshow,
                            items: p.slideshow.items.filter((s) => s.id !== slide.id),
                          },
                        }))
                      }
                      className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>عنوان</label>
                      <input
                        className={inputCls}
                        value={slide.title}
                        onChange={(e) =>
                          onUpdate((p) => ({
                            ...p,
                            slideshow: {
                              ...p.slideshow,
                              items: p.slideshow.items.map((s) =>
                                s.id === slide.id ? { ...s, title: e.target.value } : s
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>فایل رسانه</label>
                      <div className="flex gap-2">
                        <input
                          className={inputCls}
                          dir="ltr"
                          value={slide.mediaUrl}
                          onChange={(e) =>
                            onUpdate((p) => ({
                              ...p,
                              slideshow: {
                                ...p.slideshow,
                                items: p.slideshow.items.map((s) =>
                                  s.id === slide.id ? { ...s, mediaUrl: e.target.value } : s
                                ),
                              },
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            openPicker(slide.type, (asset) =>
                              onUpdate((p) => ({
                                ...p,
                                slideshow: {
                                  ...p.slideshow,
                                  items: p.slideshow.items.map((s) =>
                                    s.id === slide.id
                                      ? { ...s, mediaUrl: asset.url, type: asset.type }
                                      : s
                                  ),
                                },
                              }))
                            )
                          }
                          className="px-3 h-10 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white whitespace-nowrap cursor-pointer"
                        >
                          انتخاب
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>متن زیر عکس یا ویدیو</label>
                    <input
                      className={inputCls}
                      value={slide.caption}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          slideshow: {
                            ...p.slideshow,
                            items: p.slideshow.items.map((s) =>
                              s.id === slide.id ? { ...s, caption: e.target.value } : s
                            ),
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab: FAQ */}
        {tab === 'faq' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={addFaq}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن سوال</span>
              </button>
            </div>
            {siteData.faqs.map((faq) => (
              <div
                key={faq.id}
                className="rounded-lg bg-[#12171D] border border-white/10 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">سوال متداول</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => ({ ...p, faqs: p.faqs.filter((f) => f.id !== faq.id) }))
                    }
                    className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
                <input
                  className={inputCls}
                  value={faq.question}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      faqs: p.faqs.map((f) =>
                        f.id === faq.id ? { ...f, question: e.target.value } : f
                      ),
                    }))
                  }
                />
                <textarea
                  rows={3}
                  className={areaCls}
                  value={faq.answer}
                  onChange={(e) =>
                    onUpdate((p) => ({
                      ...p,
                      faqs: p.faqs.map((f) =>
                        f.id === faq.id ? { ...f, answer: e.target.value } : f
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>
        )}

        {/* Tab: Blog */}
        {tab === 'blog' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 rounded-lg bg-[#12171D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h2 className="text-sm font-bold text-[#F1F5F9]">مقالات</h2>
                <button
                  type="button"
                  onClick={addBlogPost}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] rounded cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>جدید</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {siteData.blogPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedBlogId(post.id)}
                    className={`w-full text-right px-3 py-2.5 rounded-md text-sm cursor-pointer ${
                      activeBlog?.id === post.id
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40 font-semibold'
                        : 'text-slate-300 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="truncate">{post.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{post.date}</div>
                  </button>
                ))}
              </div>
            </div>

            {activeBlog && (
              <div className="lg:col-span-8 rounded-lg bg-[#12171D] border border-white/10 p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <h2 className="text-base font-bold text-[#F1F5F9]">ویرایش مقاله</h2>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((p) => {
                        const rem = p.blogPosts.filter((b) => b.id !== activeBlog.id);
                        setSelectedBlogId(rem[0]?.id || '');
                        return { ...p, blogPosts: rem };
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
                <div>
                  <label className={labelCls}>عنوان</label>
                  <input
                    className={inputCls}
                    value={activeBlog.title}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        blogPosts: p.blogPosts.map((b) =>
                          b.id === activeBlog.id ? { ...b, title: e.target.value } : b
                        ),
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>تاریخ</label>
                    <input
                      className={inputCls}
                      value={activeBlog.date}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          blogPosts: p.blogPosts.map((b) =>
                            b.id === activeBlog.id ? { ...b, date: e.target.value } : b
                          ),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>زمان مطالعه</label>
                    <input
                      className={inputCls}
                      value={activeBlog.readTime}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          blogPosts: p.blogPosts.map((b) =>
                            b.id === activeBlog.id ? { ...b, readTime: e.target.value } : b
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>تصویر کاور مقاله</label>
                  <div className="flex gap-2">
                    <input
                      className={inputCls}
                      dir="ltr"
                      value={activeBlog.coverImage}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          blogPosts: p.blogPosts.map((b) =>
                            b.id === activeBlog.id ? { ...b, coverImage: e.target.value } : b
                          ),
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openPicker('image', (asset) =>
                          onUpdate((p) => ({
                            ...p,
                            blogPosts: p.blogPosts.map((b) =>
                              b.id === activeBlog.id ? { ...b, coverImage: asset.url } : b
                            ),
                          }))
                        )
                      }
                      className="px-3.5 h-10 rounded-md bg-white/10 hover:bg-white/20 text-xs text-white whitespace-nowrap cursor-pointer"
                    >
                      انتخاب رسانه
                    </button>
                  </div>
                </div>

                {/* Blog Article Video */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">ویدیوی مقاله</label>
                    <button
                      type="button"
                      onClick={() =>
                        openPicker('video', (asset) =>
                          onUpdate((p) => ({
                            ...p,
                            blogPosts: p.blogPosts.map((b) =>
                              b.id === activeBlog.id ? { ...b, videoUrl: asset.url } : b
                            ),
                          }))
                        )
                      }
                      className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                    >
                      انتخاب ویدیو از کتابخانه رسانه
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      className={inputCls}
                      dir="ltr"
                      placeholder="/uploads/video.mp4"
                      value={activeBlog.videoUrl || ''}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          blogPosts: p.blogPosts.map((b) =>
                            b.id === activeBlog.id ? { ...b, videoUrl: e.target.value } : b
                          ),
                        }))
                      }
                    />
                    <input
                      className={inputCls}
                      placeholder="عنوان ویدیو"
                      value={activeBlog.videoTitle || ''}
                      onChange={(e) =>
                        onUpdate((p) => ({
                          ...p,
                          blogPosts: p.blogPosts.map((b) =>
                            b.id === activeBlog.id ? { ...b, videoTitle: e.target.value } : b
                          ),
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Blog Article Gallery Images */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      گالری تصاویر مقاله
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        openPicker('image', (asset) =>
                          onUpdate((p) => ({
                            ...p,
                            blogPosts: p.blogPosts.map((b) =>
                              b.id === activeBlog.id
                                ? { ...b, galleryImages: [...(b.galleryImages || []), asset.url] }
                                : b
                            ),
                          }))
                        )
                      }
                      className="text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                    >
                      + افزودن عکس از کتابخانه رسانه
                    </button>
                  </div>
                  {(activeBlog.galleryImages || []).length > 0 && (
                    <div className="space-y-2">
                      {(activeBlog.galleryImages || []).map((url, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <div className="w-10 h-10 shrink-0 rounded overflow-hidden border border-white/10 bg-[#0B0E11]">
                            <IndustrialImage src={url} alt="" className="w-full h-full object-cover" />
                          </div>
                          <input
                            className={inputCls}
                            dir="ltr"
                            value={url}
                            onChange={(e) =>
                              onUpdate((p) => ({
                                ...p,
                                blogPosts: p.blogPosts.map((b) =>
                                  b.id === activeBlog.id
                                    ? {
                                        ...b,
                                        galleryImages: (b.galleryImages || []).map((im, i) =>
                                          i === idx ? e.target.value : im
                                        ),
                                      }
                                    : b
                                ),
                              }))
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((p) => ({
                                ...p,
                                blogPosts: p.blogPosts.map((b) =>
                                  b.id === activeBlog.id
                                    ? {
                                        ...b,
                                        galleryImages: (b.galleryImages || []).filter(
                                          (_, i) => i !== idx
                                        ),
                                      }
                                    : b
                                ),
                              }))
                            }
                            aria-label="حذف عکس"
                            className="w-10 h-10 shrink-0 rounded-md border border-white/10 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className={labelCls}>خلاصه کوتاه</label>
                  <textarea
                    rows={2}
                    className={areaCls}
                    value={activeBlog.summary}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        blogPosts: p.blogPosts.map((b) =>
                          b.id === activeBlog.id ? { ...b, summary: e.target.value } : b
                        ),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>متن کامل مقاله</label>
                  <textarea
                    rows={6}
                    className={areaCls}
                    value={activeBlog.content}
                    onChange={(e) =>
                      onUpdate((p) => ({
                        ...p,
                        blogPosts: p.blogPosts.map((b) =>
                          b.id === activeBlog.id ? { ...b, content: e.target.value } : b
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab: Backup */}
        {tab === 'backup' && (
          <div className="rounded-lg bg-[#12171D] border border-white/10 p-6 sm:p-8 space-y-6 max-w-2xl">
            <h2 className="text-lg font-bold text-[#F1F5F9]">پشتیبان‌گیری و بازنشانی</h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onExport}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل پشتیبان</span>
              </button>
              <label className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-200 border border-white/15 hover:bg-white/5 rounded-md cursor-pointer">
                <Upload className="w-4 h-4 text-[#F59E0B]" />
                <span>بازیابی JSON</span>
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  flash('تنظیمات به حالت پیش‌فرض برگشت. برای ثبت نهایی، دکمه «ذخیره تغییرات» را بزنید.');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-rose-300 border border-rose-500/30 hover:bg-rose-500/10 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>بازنشانی پیش‌فرض</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <MediaPickerModal
        open={pickerState.open}
        filterType={pickerState.filterType}
        assets={mediaAssets}
        onClose={() => setPickerState({ open: false, filterType: 'image', onPick: null })}
        onSelect={(asset) => pickerState.onPick?.(asset)}
        onUploadFile={uploadMediaFile}
      />
    </section>
  );
}
