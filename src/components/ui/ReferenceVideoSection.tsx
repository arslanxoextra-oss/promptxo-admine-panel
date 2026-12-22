import {
  ExternalLink,
  Film,
  Link2,
  Loader2,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { uploadVideoFile } from '../../lib/firebase';
import { isDirectVideoUrl, isSafeHttpUrl, sanitizeHref } from '../../lib/validation';
import { FIREBASE_STORAGE_BUCKET } from '../../types/promptxo';
import { ImageUploader } from './ImageUploader';
import { useToast } from './ToastProvider';

interface ReferenceVideoSectionProps {
  videoUrl: string;
  thumbnailUrl: string;
  mainThumbUrl: string;
  onVideoUrlChange: (url: string) => void;
  onThumbnailUrlChange: (url: string) => void;
  onClearAll: () => void;
}

export function ReferenceVideoSection({
  videoUrl,
  thumbnailUrl,
  mainThumbUrl,
  onVideoUrlChange,
  onThumbnailUrlChange,
  onClearAll,
}: ReferenceVideoSectionProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  const [mode, setMode] = useState<'url' | 'upload'>('url');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const safeVideoUrl = sanitizeHref(videoUrl);
  const canTryInlineVideo = Boolean(safeVideoUrl && isDirectVideoUrl(safeVideoUrl));
  const hasAnyValue = Boolean(videoUrl.trim() || thumbnailUrl.trim());
  const previewPoster = sanitizeHref(thumbnailUrl) || sanitizeHref(mainThumbUrl);

  useEffect(() => {
    setVideoError(false);
    if (!safeVideoUrl) {
      setShowPreview(false);
    }
  }, [safeVideoUrl]);

  const handleVideoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setProgress(0);
    try {
      const downloadUrl = await uploadVideoFile(file, setProgress);
      onVideoUrlChange(downloadUrl);
      setVideoError(false);
      showToast('success', 'Reference video uploaded', `Saved to ${FIREBASE_STORAGE_BUCKET}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Video upload failed.';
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
    <div className="space-y-4 border-t border-white/[0.08] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-white">Reference Video</h3>
          <span className="text-xs text-slate-400">(Optional)</span>
        </div>

        {hasAnyValue && (
          <button
            type="button"
            onClick={() => {
              setShowPreview(false);
              setVideoError(false);
              onClearAll();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
          >
            <Trash2 className="h-3 w-3" />
            Remove Reference
          </button>
        )}
      </div>

      {/* referenceVideoUrl */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={inputId} className="text-sm font-medium text-slate-200">
            Reference Video URL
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
              Upload Video
            </button>
          </div>
        </div>

        {mode === 'url' ? (
          <div className="relative">
            <input
              id={inputId}
              type="url"
              value={videoUrl}
              onChange={(e) => onVideoUrlChange(e.target.value)}
              placeholder="Direct MP4, Firebase Storage, Google Drive, or Dropbox URL"
              className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none focus:ring-1 focus:ring-[#7C3AED]"
            />
            {videoUrl && (
              <button
                type="button"
                onClick={() => onVideoUrlChange('')}
                aria-label="Clear reference video URL"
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
              accept="video/mp4,video/webm,video/quicktime,video/*"
              onChange={handleVideoFileChange}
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
                  <span>Uploading video... {progress}%</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 text-violet-400" />
                  <span>Choose video (MP4/WebM/MOV, max 100 MB)</span>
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
            {videoUrl && (
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => onVideoUrlChange(e.target.value)}
                aria-label="Uploaded reference video URL"
                className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3 py-1.5 font-mono text-xs text-slate-300 focus:border-[#7C3AED] focus:outline-none"
              />
            )}
          </div>
        )}

        <p className="text-xs text-slate-400">Field: referenceVideoUrl</p>

        {videoUrl.trim() && !isSafeHttpUrl(videoUrl) && (
          <p className="text-xs text-rose-400">Enter a valid http:// or https:// video URL.</p>
        )}

        {safeVideoUrl && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {canTryInlineVideo && (
                <button
                  type="button"
                  onClick={() => {
                    setVideoError(false);
                    setShowPreview((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090A12] hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors"
                >
                  <Play className="h-3.5 w-3.5 text-violet-400" />
                  {showPreview ? 'Hide Preview' : 'Preview Video'}
                </button>
              )}
              <a
                href={safeVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090A12] hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-violet-300 hover:text-violet-200 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Check Video Link
              </a>
            </div>

            {showPreview && canTryInlineVideo && (
              <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#090A12]">
                {videoError ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-400">
                    Unable to play inline in browser. Use{' '}
                    <a
                      href={safeVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-violet-300 underline"
                    >
                      Check Video Link
                    </a>{' '}
                    to verify the URL.
                  </div>
                ) : (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    poster={previewPoster}
                    src={safeVideoUrl}
                    onError={() => setVideoError(true)}
                    className="aspect-video w-full bg-black object-contain"
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* referenceVideoThumbnail */}
      <div className="max-w-md">
        <ImageUploader
          label="Reference Video Thumbnail (optional)"
          value={thumbnailUrl}
          onChange={onThumbnailUrlChange}
          folder="video-thumbs"
          aspect="16:9"
          helperText="Falls back to the post's main thumbnail when empty. Field: referenceVideoThumbnail"
          fallbackPreviewUrl={mainThumbUrl}
          fallbackLabel="Using main thumbnail"
        />
      </div>
    </div>
  );
}
