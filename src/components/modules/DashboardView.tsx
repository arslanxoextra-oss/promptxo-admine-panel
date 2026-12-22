import {
  ArrowRight,
  Bell,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { extractReadableError } from '../../lib/firebase';
import {
  fetchAdMobSettings,
  fetchCollectionCount,
  fetchImagePosts,
  fetchPaginationSettings,
  fetchVideoPosts,
} from '../../lib/firestoreService';
import {
  formatTimestamp,
  getImageCategory,
  getImageThumb,
  getImageTitle,
  getVideoCategory,
  getVideoThumb,
  isOwnedByThisPanel,
} from '../../lib/validation';
import {
  DEFAULT_ADMOB_SETTINGS,
  DEFAULT_PAGINATION_SETTINGS,
  IMAGE_POSTS_COLLECTION,
  PANEL_ORIGIN_ID,
  VIDEO_POSTS_COLLECTION,
  type AdMobSettings,
  type ImagePost,
  type NavModule,
  type PaginationSettings,
  type VideoPost,
} from '../../types/promptxo';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';

interface DashboardViewProps {
  onNavigate: (module: NavModule, openCreate?: boolean) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [videoCount, setVideoCount] = useState(0);
  const [imageCount, setImageCount] = useState(0);
  const [admob, setAdmob] = useState<AdMobSettings>(DEFAULT_ADMOB_SETTINGS);
  const [pagination, setPagination] = useState<PaginationSettings>(DEFAULT_PAGINATION_SETTINGS);
  const [recentVideos, setRecentVideos] = useState<VideoPost[]>([]);
  const [recentImages, setRecentImages] = useState<ImagePost[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const errors: string[] = [];
    const safe = async <T,>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        errors.push(`${label}: ${extractReadableError(err)}`);
        return fallback;
      }
    };

    try {
      const [vList, iList, admobCfg, pagCfg] = await Promise.all([
        safe('Post', () => fetchVideoPosts(1000), [] as VideoPost[]),
        safe('imagepost', () => fetchImagePosts(1000), [] as ImagePost[]),
        safe('AdMob', () => fetchAdMobSettings(), DEFAULT_ADMOB_SETTINGS),
        safe('Pagination', () => fetchPaginationSettings(), DEFAULT_PAGINATION_SETTINGS),
      ]);
      const [vCount, iCount] = await Promise.all([
        fetchCollectionCount(VIDEO_POSTS_COLLECTION).catch(() => vList.length),
        fetchCollectionCount(IMAGE_POSTS_COLLECTION).catch(() => iList.length),
      ]);
      setVideoCount(Math.max(vCount, vList.length));
      setImageCount(Math.max(iCount, iList.length));
      setAdmob(admobCfg);
      setPagination(pagCfg);
      setRecentVideos(vList.slice(0, 6));
      setRecentImages(iList.slice(0, 6));
      if (errors.length > 0) {
        const joined = errors.join(' | ');
        setErrorMsg(joined);
        showToast('error', 'Some Firebase reads failed', joined);
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activeFormats = admob.enabled
    ? [
        admob.nativeEnabled && 'Native',
        admob.interstitialEnabled && 'Interstitial',
        admob.rewardedEnabled && 'Rewarded',
        admob.appOpenEnabled && 'App Open',
      ].filter((f): f is string => Boolean(f))
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Welcome to PromptXo Admin</h2>
          <p className="mt-1 text-sm text-slate-400">
            Live data from Firebase project <span className="font-mono text-slate-200">you-prompt-27a23</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141728] hover:bg-white/[0.06] px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('video-posts', true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Video Post
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 leading-relaxed break-words"
        >
          <strong className="font-semibold text-rose-100">Firebase read issue: </strong>
          {errorMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#141728] p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Total Video Posts</span>
            <Video className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {loading ? '—' : videoCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">Collection: {VIDEO_POSTS_COLLECTION}</p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#141728] p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Total Image Posts</span>
            <ImageIcon className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {loading ? '—' : imageCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">Collection: {IMAGE_POSTS_COLLECTION}</p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#141728] p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Active Ad Formats</span>
            <Megaphone className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white tabular-nums">
            {loading ? '—' : `${activeFormats.length} / 4`}
          </p>
          <p className="mt-1.5 text-xs text-slate-400 truncate">
            {!admob.enabled
              ? 'Master switch disabled'
              : activeFormats.length > 0
                ? activeFormats.join(' · ')
                : 'No formats enabled'}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#141728] p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Pagination Counts</span>
            <Layers className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 text-xl font-semibold text-white tabular-nums leading-9">
            {loading
              ? '—'
              : `${
                  pagination.videoLoadMoreEnabled
                    ? `${pagination.videoInitialCount}+${pagination.videoLoadMoreCount}`
                    : 'All'
                } / ${
                  pagination.imageLoadMoreEnabled
                    ? `${pagination.imageInitialCount}+${pagination.imageLoadMoreCount}`
                    : 'All'
                }`}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">Video / Image load rules</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border border-white/[0.08] bg-[#141728] p-5">
        <h3 className="text-sm font-semibold text-white">Quick Actions</h3>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('video-posts', true)}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090A12] hover:border-[#7C3AED]/60 px-4 py-3 text-left transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-white">New Video Post</p>
              <p className="text-xs text-slate-400">1-Step or 2-Step prompt</p>
            </div>
            <Plus className="h-4 w-4 text-violet-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('image-posts', true)}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090A12] hover:border-[#7C3AED]/60 px-4 py-3 text-left transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-white">New Image Post</p>
              <p className="text-xs text-slate-400">4:5 feed thumbnail</p>
            </div>
            <Plus className="h-4 w-4 text-indigo-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admob')}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090A12] hover:border-[#7C3AED]/60 px-4 py-3 text-left transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-white">Configure AdMob</p>
              <p className="text-xs text-slate-400">Formats & intervals</p>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#090A12] hover:border-[#7C3AED]/60 px-4 py-3 text-left transition-colors"
          >
            <div>
              <p className="text-sm font-medium text-white">Queue Notification</p>
              <p className="text-xs text-slate-400">FCM topic composer</p>
            </div>
            <Bell className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Recent Content Split */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <h3 className="text-sm font-semibold text-white">Recent Video Posts</h3>
            <button
              type="button"
              onClick={() => onNavigate('video-posts')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200 whitespace-nowrap"
            >
              View all ({videoCount})
            </button>
          </div>
          {loading ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : recentVideos.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-400">No video posts found yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('video-posts', true)}
                className="mt-3 text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                Create your first video post
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {recentVideos.map((post) => {
                const thumb = getVideoThumb(post);
                return (
                  <li key={post.id} className="flex items-center gap-3.5 px-5 py-3">
                    <div className="h-11 w-20 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#090A12]">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <Video className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100 truncate">{post.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {getVideoCategory(post)} · {post.StepsNumbers || (post.has2bean ? '2 Steps' : '1 Step')} ·{' '}
                        {formatTimestamp(post.createdAt ?? post.createdTime)}
                      </p>
                    </div>
                    <StatusBadge
                      variant={isOwnedByThisPanel(post.adminPanelSource) ? 'this-panel' : 'protected'}
                      label={isOwnedByThisPanel(post.adminPanelSource) ? 'This Panel' : 'Protected'}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <h3 className="text-sm font-semibold text-white">Recent Image Posts</h3>
            <button
              type="button"
              onClick={() => onNavigate('image-posts')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200 whitespace-nowrap"
            >
              View all ({imageCount})
            </button>
          </div>
          {loading ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : recentImages.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-400">No image posts found yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('image-posts', true)}
                className="mt-3 text-xs font-medium text-violet-300 hover:text-violet-200"
              >
                Create your first image post
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {recentImages.map((post) => {
                const thumb = getImageThumb(post);
                const title = getImageTitle(post);
                return (
                  <li key={post.id} className="flex items-center gap-3.5 px-5 py-3">
                    <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#090A12]">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100 truncate">{title}</p>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {getImageCategory(post)} · {formatTimestamp(post.createdAt ?? post.createdTime)}
                      </p>
                    </div>
                    <StatusBadge
                      variant={isOwnedByThisPanel(post.adminPanelSource) ? 'this-panel' : 'protected'}
                      label={isOwnedByThisPanel(post.adminPanelSource) ? 'This Panel' : 'Protected'}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Ownership Protection Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#141728] p-4">
        <ShieldCheck className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-400 leading-relaxed">
          <p className="font-medium text-slate-200">Strict Delete Ownership Protection Active</p>
          <p className="mt-1">
            Every post created here writes{' '}
            <span className="font-mono text-violet-300">
              adminPanelSource: &quot;{PANEL_ORIGIN_ID}&quot;
            </span>
            . Pre-existing and external posts are marked Protected and cannot be deleted from this
            panel. Every delete re-verifies ownership from Firestore via <span className="font-mono">getDoc()</span> before executing.
          </p>
        </div>
      </div>
    </div>
  );
}
