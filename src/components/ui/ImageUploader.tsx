import { Image as ImageIcon, Link2, Loader2, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { uploadMediaFile } from '../../lib/firebase';
import { isSafeHttpUrl } from '../../lib/validation';
import { FIREBASE_STORAGE_BUCKET } from '../../types/promptxo';
import { useToast } from './ToastProvider';

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: 'video-thumbs' | 'image-posts' | 'notifications' | 'studio';
  aspect?: '16:9' | '4:5' | '1:1';
  required?: boolean;
  helperText?: string;
  placeholder?: string;
  fallbackPreviewUrl?: string;
  fallbackLabel?: string;
}

export function ImageUploader({
  label,
  value,
  onChange,
  folder,
  aspect = '16:9',
  required = false,
  helperText,
  placeholder = 'https://...',
  fallbackPreviewUrl,
  fallbackLabel = 'Fallback: main thumbnail',
}: ImageUploaderProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const [mode, setMode] = useState<'url' | 'upload'>('url');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [value, fallbackPreviewUrl]);

  const aspectClass =
    aspect === '4:5'
      ? 'aspect-[4/5] max-w-[200px]'
      : aspect === '1:1'
        ? 'aspect-square max-w-[140px]'
        : 'aspect-video w-full';

  const validUrl = isSafeHttpUrl(value);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setProgress(0);
    try {
      const downloadUrl = await uploadMediaFile(file, folder, setProgress);
      onChange(downloadUrl);
      setImgError(false);
      showToast('success', 'Image uploaded', `Saved to ${FIREBASE_STORAGE_BUCKET}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed.';
      showToast('error', 'Upload failed', message);
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileRef.current) {
        fileRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-slate-200">
          {label} {required && <span className="text-rose-400">*</span>}
        </label>
        <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#090A12] p-0.5">
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'url'
                ? 'bg-[#7C3AED] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="h-3 w-3" />
            Paste URL
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'upload'
                ? 'bg-[#7C3AED] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3 w-3" />
            Upload
          </button>
        </div>
      </div>

      {mode === 'url' ? (
        <div className="relative">
          <input
            id={inputId}
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none focus:ring-1 focus:ring-[#7C3AED]"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear image URL"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#090A12] px-4 py-4 text-sm text-slate-300 hover:border-[#7C3AED]/70 hover:bg-[#7C3AED]/[0.05] transition-colors disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#7C3AED]" />
                <span>Uploading to Firebase Storage... {progress}%</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 text-violet-400" />
                <span>Choose image to upload to {FIREBASE_STORAGE_BUCKET}</span>
              </>
            )}
          </button>
          {uploading && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#7C3AED] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
          {value && (
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              aria-label="Uploaded image URL"
              className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3 py-1.5 font-mono text-xs text-slate-300 focus:border-[#7C3AED] focus:outline-none"
            />
          )}
        </div>
      )}

      {helperText && <p className="text-xs text-slate-400">{helperText}</p>}

      {value.trim() && !validUrl && (
        <p className="text-xs text-rose-400">Enter a valid http:// or https:// image URL.</p>
      )}

      {(() => {
        const safeFallback =
          !value.trim() && fallbackPreviewUrl && isSafeHttpUrl(fallbackPreviewUrl)
            ? fallbackPreviewUrl.trim()
            : '';
        const previewSrc = validUrl ? value.trim() : safeFallback;
        const showingFallback = !validUrl && Boolean(safeFallback);

        return (
          <div
            className={`relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#090A12] ${aspectClass}`}
          >
            {previewSrc && !imgError ? (
              <>
                <img
                  src={previewSrc}
                  alt={`${label} preview`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
                {showingFallback && (
                  <span className="absolute bottom-2 left-2 rounded-md bg-black/75 border border-white/15 px-2 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
                    {fallbackLabel}
                  </span>
                )}
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center text-slate-500">
                <ImageIcon className="h-5 w-5" />
                <span className="text-xs">
                  {imgError ? 'Unable to load preview image' : `${aspect} preview`}
                </span>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
