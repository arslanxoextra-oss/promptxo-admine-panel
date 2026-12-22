import { Loader2, RefreshCw, Save } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractReadableError } from '../../lib/firebase';
import { fetchPaginationSettings, savePaginationSettings } from '../../lib/firestoreService';
import { isValidPaginationCount } from '../../lib/validation';
import { DEFAULT_PAGINATION_SETTINGS, type PaginationSettings } from '../../types/promptxo';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';
import { ToggleSwitch } from '../ui/ToggleSwitch';

export function PaginationView() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<PaginationSettings>({ ...DEFAULT_PAGINATION_SETTINGS });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPaginationSettings();
      setSettings(data);
    } catch (error) {
      showToast('error', 'Failed to load pagination settings', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const values = [
      settings.videoInitialCount,
      settings.videoLoadMoreCount,
      settings.imageInitialCount,
      settings.imageLoadMoreCount,
    ];
    if (values.some((val) => !isValidPaginationCount(val))) {
      showToast('warning', 'Invalid counts', 'All 4 counts must be whole numbers of 1 or higher.');
      return;
    }

    setSaving(true);
    try {
      await savePaginationSettings(settings);
      showToast('success', 'Pagination saved', 'Synced to Settings/pagination with merge update.');
    } catch (error) {
      showToast('error', 'Failed to save pagination', extractReadableError(error));
    } finally {
      setSaving(false);
    }
  };

  const setNum = (
    key:
      | 'videoInitialCount'
      | 'videoLoadMoreCount'
      | 'imageInitialCount'
      | 'imageLoadMoreCount',
    raw: string
  ) => {
    const parsed = Number.parseInt(raw, 10);
    setSettings((prev) => ({
      ...prev,
      [key]: Number.isNaN(parsed) ? 0 : parsed,
    }));
  };

  const inputClass =
    'w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:border-[#7C3AED] focus:outline-none disabled:opacity-45 disabled:text-slate-400';

  return (
    <form onSubmit={handleSave} className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Feed Pagination &amp; Load More</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Control Load More button visibility and batch sizes in{' '}
            <span className="font-mono text-slate-200">Settings/pagination</span> (saved with merge
            write; no upper limit on counts).
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141728] hover:bg-white/[0.06] px-3 py-2 text-sm font-medium text-slate-200 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Reload
          </button>
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Pagination
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
          <div className="h-64 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Video / Home Section */}
            <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-white">Video / Home Section</h3>
                <StatusBadge
                  variant={settings.videoLoadMoreEnabled ? 'active' : 'disabled'}
                  label={settings.videoLoadMoreEnabled ? 'Load More ON' : 'All Posts'}
                />
              </div>

              <div className="border-t border-white/[0.06] pt-4">
                <ToggleSwitch
                  id="video-load-more-enabled"
                  checked={settings.videoLoadMoreEnabled}
                  onChange={(next) =>
                    setSettings((prev) => ({ ...prev, videoLoadMoreEnabled: next }))
                  }
                  label="Show Load More Button (Video / Home Section)"
                  description="When OFF, the Load More button is hidden and ALL video posts load automatically."
                />
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06] transition-opacity ${
                  settings.videoLoadMoreEnabled ? 'opacity-100' : 'opacity-60'
                }`}
              >
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Initial Video Posts Shown
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    disabled={!settings.videoLoadMoreEnabled}
                    value={settings.videoInitialCount || ''}
                    onChange={(e) => setNum('videoInitialCount', e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-500 font-mono">videoInitialCount</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Video Posts Added Per Load More Click
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    disabled={!settings.videoLoadMoreEnabled}
                    value={settings.videoLoadMoreCount || ''}
                    onChange={(e) => setNum('videoLoadMoreCount', e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-500 font-mono">videoLoadMoreCount</p>
                </div>
              </div>

              {!settings.videoLoadMoreEnabled && (
                <p className="text-xs text-slate-400">
                  Saved count values ({settings.videoInitialCount} initial, +
                  {settings.videoLoadMoreCount} per click) are preserved and will apply when Load
                  More is turned back ON.
                </p>
              )}
            </section>

            {/* Image Section */}
            <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-white">Image Section</h3>
                <StatusBadge
                  variant={settings.imageLoadMoreEnabled ? 'active' : 'disabled'}
                  label={settings.imageLoadMoreEnabled ? 'Load More ON' : 'All Posts'}
                />
              </div>

              <div className="border-t border-white/[0.06] pt-4">
                <ToggleSwitch
                  id="image-load-more-enabled"
                  checked={settings.imageLoadMoreEnabled}
                  onChange={(next) =>
                    setSettings((prev) => ({ ...prev, imageLoadMoreEnabled: next }))
                  }
                  label="Show Load More Button (Image Section)"
                  description="When OFF, the Load More button is hidden and ALL image posts load automatically."
                />
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06] transition-opacity ${
                  settings.imageLoadMoreEnabled ? 'opacity-100' : 'opacity-60'
                }`}
              >
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Initial Image Posts Shown
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    disabled={!settings.imageLoadMoreEnabled}
                    value={settings.imageInitialCount || ''}
                    onChange={(e) => setNum('imageInitialCount', e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-500 font-mono">imageInitialCount</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Image Posts Added Per Load More Click
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    disabled={!settings.imageLoadMoreEnabled}
                    value={settings.imageLoadMoreCount || ''}
                    onChange={(e) => setNum('imageLoadMoreCount', e.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-500 font-mono">imageLoadMoreCount</p>
                </div>
              </div>

              {!settings.imageLoadMoreEnabled && (
                <p className="text-xs text-slate-400">
                  Saved count values ({settings.imageInitialCount} initial, +
                  {settings.imageLoadMoreCount} per click) are preserved and will apply when Load
                  More is turned back ON.
                </p>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Live Preview Summary</h3>
            <p className="text-sm text-slate-200 tabular-nums">
              {settings.videoLoadMoreEnabled ? (
                <>
                  &quot;Video feed shows{' '}
                  <span className="font-semibold text-violet-300">
                    {settings.videoInitialCount}
                  </span>{' '}
                  posts initially, then +
                  <span className="font-semibold text-violet-300">
                    {settings.videoLoadMoreCount}
                  </span>{' '}
                  on each Load More tap.&quot;
                </>
              ) : (
                <>
                  &quot;Video Load More is{' '}
                  <span className="font-semibold text-amber-300">OFF</span> — ALL video posts load
                  automatically.&quot;
                </>
              )}
            </p>
            <p className="text-sm text-slate-200 tabular-nums">
              {settings.imageLoadMoreEnabled ? (
                <>
                  &quot;Image feed shows{' '}
                  <span className="font-semibold text-indigo-300">
                    {settings.imageInitialCount}
                  </span>{' '}
                  images initially, then +
                  <span className="font-semibold text-indigo-300">
                    {settings.imageLoadMoreCount}
                  </span>{' '}
                  on each Load More tap.&quot;
                </>
              ) : (
                <>
                  &quot;Image Load More is{' '}
                  <span className="font-semibold text-amber-300">OFF</span> — ALL image posts load
                  automatically.&quot;
                </>
              )}
            </p>
          </section>
        </>
      )}
    </form>
  );
}
