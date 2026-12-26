import { useState, type ChangeEvent } from 'react';
import { Film, Image as ImageIcon, Upload, X } from 'lucide-react';
import type { MediaAsset } from '../types/site';
import { IndustrialImage } from './IndustrialImage';

interface MediaPickerModalProps {
  open: boolean;
  filterType: 'image' | 'video' | 'all';
  assets: MediaAsset[];
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  onUploadFile: (file: File) => Promise<MediaAsset | null>;
}

export function MediaPickerModal({
  open,
  filterType,
  assets,
  onClose,
  onSelect,
  onUploadFile,
}: MediaPickerModalProps) {
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

  const filtered =
    filterType === 'all' ? assets : assets.filter((item) => item.type === filterType);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const created = await onUploadFile(file);
    setUploading(false);
    e.target.value = '';
    if (created && (filterType === 'all' || created.type === filterType)) {
      onSelect(created);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[85vh] overflow-hidden rounded-lg bg-[#12171D] border border-white/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h3 className="text-base font-bold text-[#F1F5F9]">انتخاب از کتابخانه رسانه</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {filterType === 'video'
                ? 'فقط ویدیوهای آپلودشده نمایش داده می‌شوند.'
                : filterType === 'image'
                  ? 'فقط تصاویر آپلودشده نمایش داده می‌شوند.'
                  : 'تمام عکس‌ها و ویدیوهای آپلودشده روی هاست.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0B0E11] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'در حال آپلود...' : 'آپلود جدید'}</span>
              <input
                type="file"
                accept={
                  filterType === 'video'
                    ? 'video/mp4,video/webm,video/quicktime'
                    : filterType === 'image'
                      ? 'image/jpeg,image/png,image/webp,image/gif'
                      : 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'
                }
                disabled={uploading}
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="w-9 h-9 rounded-md border border-white/10 text-slate-300 hover:bg-white/5 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-sm text-slate-400">
              <p>هیچ فایل مناسبی در کتابخانه رسانه موجود نیست.</p>
              <p className="text-xs text-slate-500">
                از دکمه «آپلود جدید» در بالا استفاده کنید تا فایل مستقیماً روی هاست ذخیره شود.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelect(asset);
                    onClose();
                  }}
                  className="group text-right rounded-md overflow-hidden bg-[#0B0E11] border border-white/10 hover:border-[#F59E0B] transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
                    {asset.type === 'video' ? (
                      <video
                        src={asset.url}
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
                  <div className="p-2.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                    {asset.type === 'video' ? (
                      <Film className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    )}
                    <span className="truncate">{asset.originalName}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
