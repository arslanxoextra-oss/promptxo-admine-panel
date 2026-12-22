import {
  Eye,
  ExternalLink,
  Film,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { extractReadableError } from '../../lib/firebase';
import {
  createVideoPost,
  deleteVideoPostWithGuard,
  fetchVideoPosts,
  updateVideoPost,
} from '../../lib/firestoreService';
import {
  formatTimestamp,
  getVideoCategory,
  getVideoOriginal,
  getVideoRefThumb,
  getVideoRefUrl,
  getVideoThumb,
  isDirectVideoUrl,
  isOwnedByThisPanel,
  sanitizeHref,
  validateVideoPostForm,
} from '../../lib/validation';
import {
  PANEL_ORIGIN_ID,
  VIDEO_POSTS_COLLECTION,
  type VideoPost,
  type VideoPostFormValues,
} from '../../types/promptxo';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { ImageUploader } from '../ui/ImageUploader';
import { ReferenceVideoSection } from '../ui/ReferenceVideoSection';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';
import { ToggleSwitch } from '../ui/ToggleSwitch';

interface VideoPostsViewProps {
  initialOpenCreate?: boolean;
  onConsumeOpenCreate?: () => void;
}

const TOOL_PRESETS = [
  { name: 'Try in ChatGPT', link: 'https://chatgpt.com/app' },
  { name: 'Try in Flow', link: 'https://flow.google.com/' },
  { name: 'Try in Gemini', link: 'https://gemini.google.com/app' },
] as const;

const createEmptyForm = (defaultCategory: string): VideoPostFormValues => ({
  title: '',
  thumbUrl: '',
  originalImageUrl: '',
  category: defaultCategory,
  has2bean: false,
  step1title: '',
  step1description: '',
  step1prompt: '',
  step1toolname: 'Try in ChatGPT',
  step1toollink: 'https://chatgpt.com/app',
  step2title: '',
  step2description: '',
  step2prompt: '',
  step2toolname: 'Try in Flow',
  step2toollink: 'https://flow.google.com/',
  referenceVideoUrl: '',
  referenceVideoThumbnail: '',
});

const postToFormValues = (post: VideoPost, fallbackCategory: string): VideoPostFormValues => ({
  title: post.title || '',
  thumbUrl: getVideoThumb(post) || '',
  originalImageUrl: post.originalImageUrl || '',
  category: (post.category || post.homeCategory || fallbackCategory).trim(),
  has2bean: Boolean(post.has2bean),
  step1title: post.step1title || '',
  step1description: post.step1description || post.step1decription || '',
  step1prompt: post.step1prompt || '',
  step1toolname: post.step1toolname || '',
  step1toollink: post.step1toollink || '',
  step2title: post.step2title || '',
  step2description: post.step2description || '',
  step2prompt: post.step2prompt || '',
  step2toolname: post.step2toolname || '',
  step2toollink: post.step2toollink || '',
  referenceVideoUrl: post.referenceVideoUrl || '',
  referenceVideoThumbnail: post.referenceVideoThumbnail || '',
});

export function VideoPostsView({ initialOpenCreate, onConsumeOpenCreate }: VideoPostsViewProps) {
  const { categories } = useSettings();
  const { showToast } = useToast();
  const homeCategories = categories.homeCategories;

  const [posts, setPosts] = useState<VideoPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'this-panel' | 'protected'>('all');
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPost, setEditingPost] = useState<VideoPost | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<VideoPostFormValues>(() =>
    createEmptyForm(homeCategories[0] || 'Cartoon')
  );
  const [previewPost, setPreviewPost] = useState<VideoPost | null>(null);
  const [showPreviewVideo, setShowPreviewVideo] = useState(false);
  const [previewVideoError, setPreviewVideoError] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VideoPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchVideoPosts(1000);
      setPosts(data);
    } catch (error) {
      showToast('error', 'Failed to load video posts', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (initialOpenCreate) {
      setEditingPost(null);
      setForm(createEmptyForm(homeCategories[0] || 'Cartoon'));
      setShowFormModal(true);
      onConsumeOpenCreate?.();
    }
  }, [initialOpenCreate, homeCategories, onConsumeOpenCreate]);

  useEffect(() => {
    setShowPreviewVideo(false);
    setPreviewVideoError(false);
  }, [previewPost]);

  const filterCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of homeCategories) {
      if (c.trim()) map.set(c.trim().toLowerCase(), c.trim());
    }
    for (const p of posts) {
      const dc = getVideoCategory(p);
      if (dc && dc.toLowerCase() !== 'all' && !map.has(dc.toLowerCase())) {
        map.set(dc.toLowerCase(), dc);
      }
    }
    return [...map.values()];
  }, [homeCategories, posts]);

  const formCategoryOptions = useMemo(() => {
    const opts = [...homeCategories];
    const current = form.category.trim();
    if (current && !opts.some((c) => c.toLowerCase() === current.toLowerCase())) {
      opts.push(current);
    }
    return opts;
  }, [homeCategories, form.category]);

  const ownedCount = useMemo(
    () => posts.filter((p) => isOwnedByThisPanel(p.adminPanelSource)).length,
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((post) => {
      const isOwned = isOwnedByThisPanel(post.adminPanelSource);
      if (ownershipFilter === 'this-panel' && !isOwned) return false;
      if (ownershipFilter === 'protected' && isOwned) return false;
      const displayCat = getVideoCategory(post);
      const matchesCat =
        categoryFilter === 'All' ||
        displayCat.toLowerCase() === categoryFilter.toLowerCase();
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        (post.title || '').toLowerCase().includes(q) ||
        displayCat.toLowerCase().includes(q) ||
        (post.step1title || '').toLowerCase().includes(q) ||
        (post.step1prompt || '').toLowerCase().includes(q)
      );
    });
  }, [posts, search, categoryFilter, ownershipFilter]);

  const handleOpenCreate = () => {
    setEditingPost(null);
    setForm(createEmptyForm(homeCategories[0] || 'Cartoon'));
    setShowFormModal(true);
  };

  const handleOpenEdit = (post: VideoPost) => {
    setPreviewPost(null);
    setEditingPost(post);
    setForm(postToFormValues(post, homeCategories[0] || 'Cartoon'));
    setShowFormModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateVideoPostForm(form);
    if (err) {
      showToast('warning', 'Check form fields', err);
      return;
    }
    setSubmitting(true);
    try {
      if (editingPost) {
        await updateVideoPost(editingPost.id, form);
        showToast('success', 'Video post updated', `"${form.title.trim()}" saved.`);
      } else {
        await createVideoPost(form);
        showToast('success', 'Video post created', `Tagged with ${PANEL_ORIGIN_ID}`);
      }
      setShowFormModal(false);
      setEditingPost(null);
      await loadPosts();
    } catch (error) {
      showToast(
        'error',
        editingPost ? 'Failed to update video post' : 'Failed to create video post',
        extractReadableError(error)
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteVideoPostWithGuard(deleteTarget.id);
      setPosts((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast('success', 'Video post deleted', `"${deleteTarget.title}" removed.`);
      setDeleteTarget(null);
    } catch (error) {
      showToast('error', 'Delete blocked', extractReadableError(error));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search video posts..."
              className="w-full rounded-lg border border-white/10 bg-[#141728] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-sm text-slate-200 focus:border-[#7C3AED] focus:outline-none"
          >
            <option value="All">All Categories</option>
            {filterCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#141728] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setOwnershipFilter('all')}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                ownershipFilter === 'all' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              All ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => setOwnershipFilter('this-panel')}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                ownershipFilter === 'this-panel' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              This Panel ({ownedCount})
            </button>
            <button
              type="button"
              onClick={() => setOwnershipFilter('protected')}
              className={`rounded-md px-2.5 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                ownershipFilter === 'protected' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Protected ({posts.length - ownedCount})
            </button>
          </div>

          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            Showing {filteredPosts.length}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadPosts}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141728] hover:bg-white/[0.06] px-3 py-2 text-sm font-medium text-slate-200 transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Video Post
          </button>
        </div>
      </div>

      {/* Table / List */}
      <div className="rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-lg bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Video className="h-8 w-8 text-slate-600 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-200">No video posts match your view</p>
            <p className="mt-1 text-xs text-slate-400">
              Create a new video post or adjust your search/category filter.
            </p>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Video Post
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                  <th className="py-3 pl-5 pr-3">Post</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Steps</th>
                  <th className="py-3 px-3">Ownership</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {filteredPosts.map((post) => {
                  const canDelete = isOwnedByThisPanel(post.adminPanelSource);
                  const thumb = getVideoThumb(post);
                  const displayCat = getVideoCategory(post);
                  const hasRefVideo = Boolean((post.referenceVideoUrl || '').trim());
                  return (
                    <tr key={post.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="h-12 w-21 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#090A12]">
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
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="font-medium text-slate-100 truncate max-w-[240px]">
                                {post.title}
                              </p>
                              {hasRefVideo && (
                                <span
                                  title="Has reference video"
                                  className="inline-flex items-center gap-1 shrink-0 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-300"
                                >
                                  <Film className="h-3 w-3" />
                                  Ref
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 font-mono truncate max-w-[220px]">
                              {post.id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-300 whitespace-nowrap">{displayCat}</td>
                      <td className="py-3 px-3 text-slate-300 whitespace-nowrap tabular-nums">
                        {post.StepsNumbers || (post.has2bean ? '2 Steps' : '1 Step')}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge variant={canDelete ? 'this-panel' : 'protected'} />
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-400 whitespace-nowrap tabular-nums">
                        {formatTimestamp(post.createdAt ?? post.createdTime)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(post)}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewPost(post)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(post)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Video Post Modal */}
      {showFormModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-form-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl border border-white/10 bg-[#141728] shadow-2xl shadow-black/60 animate-fade-in">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 shrink-0">
              <div>
                <h2 id="video-form-heading" className="text-base font-semibold text-white">
                  {editingPost ? 'Edit Video Post' : 'Add Video Post'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {editingPost
                    ? `${VIDEO_POSTS_COLLECTION}/${editingPost.id} · merge update`
                    : `${VIDEO_POSTS_COLLECTION} · active fields only · adminPanelSource: ${PANEL_ORIGIN_ID}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowFormModal(false);
                  setEditingPost(null);
                }}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g. Viral 3D Cartoon Story"
                    className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Category <span className="text-rose-400">*</span>
                  </label>
                  <select
                    required
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 focus:border-[#7C3AED] focus:outline-none"
                  >
                    {formCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="max-w-md">
                <ImageUploader
                  label="Thumbnail (16:9)"
                  value={form.thumbUrl}
                  onChange={(url) =>
                    setForm((prev) => ({
                      ...prev,
                      thumbUrl: url,
                      originalImageUrl: url,
                    }))
                  }
                  folder="video-thumbs"
                  aspect="16:9"
                  required
                  helperText="Field: thumbUrl"
                />
              </div>

              {/* Optional Reference Video Section */}
              <ReferenceVideoSection
                videoUrl={form.referenceVideoUrl}
                thumbnailUrl={form.referenceVideoThumbnail}
                mainThumbUrl={form.thumbUrl.trim()}
                onVideoUrlChange={(url) =>
                  setForm((prev) => ({ ...prev, referenceVideoUrl: url }))
                }
                onThumbnailUrlChange={(url) =>
                  setForm((prev) => ({ ...prev, referenceVideoThumbnail: url }))
                }
                onClearAll={() =>
                  setForm((prev) => ({
                    ...prev,
                    referenceVideoUrl: '',
                    referenceVideoThumbnail: '',
                  }))
                }
              />

              {/* 1-Step / 2-Step Switch */}
              <div className="border-t border-white/[0.08] pt-5">
                <ToggleSwitch
                  id="has2bean-toggle"
                  checked={form.has2bean}
                  onChange={(next) => setForm((prev) => ({ ...prev, has2bean: next }))}
                  label="Enable 2-Step Workflow (has2bean)"
                  description={`Sets StepsNumbers to "${form.has2bean ? '2 Steps' : '1 Step'}". Step 2 fields are omitted from Firestore when disabled.`}
                />
              </div>

              {/* Step 1 Fields */}
              <div className="space-y-4 border-t border-white/[0.08] pt-5">
                <h3 className="text-sm font-semibold text-white">Step 1 Configuration</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Step 1 Title <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.step1title}
                      onChange={(e) => setForm((prev) => ({ ...prev, step1title: e.target.value }))}
                      placeholder="e.g. Generate Script & Scenes"
                      className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Step 1 Description
                    </label>
                    <input
                      type="text"
                      value={form.step1description}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, step1description: e.target.value }))
                      }
                      placeholder="Optional subtitle"
                      className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Step 1 Prompt <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={form.step1prompt}
                    onChange={(e) => setForm((prev) => ({ ...prev, step1prompt: e.target.value }))}
                    placeholder="Write the full Step 1 prompt..."
                    className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1.5">
                        Step 1 Tool Name
                      </label>
                      <input
                        type="text"
                        value={form.step1toolname}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, step1toolname: e.target.value }))
                        }
                        placeholder="Try in ChatGPT"
                        className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1.5">
                        Step 1 Tool Link
                      </label>
                      <input
                        type="url"
                        value={form.step1toollink}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, step1toollink: e.target.value }))
                        }
                        placeholder="https://chatgpt.com/app"
                        className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400">Quick select:</span>
                    {TOOL_PRESETS.map((preset) => {
                      const active =
                        form.step1toolname.trim() === preset.name &&
                        form.step1toollink.trim() === preset.link;
                      return (
                        <button
                          key={`step1-${preset.name}`}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              step1toolname: preset.name,
                              step1toollink: preset.link,
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-violet-200'
                              : 'border-white/10 bg-[#090A12] text-slate-300 hover:border-[#7C3AED]/60 hover:text-white'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Conditional Step 2 Fields */}
              {form.has2bean && (
                <div className="space-y-4 border-t border-white/[0.08] pt-5 animate-fade-in">
                  <h3 className="text-sm font-semibold text-white">Step 2 Configuration</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1.5">
                        Step 2 Title <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.step2title}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, step2title: e.target.value }))
                        }
                        placeholder="e.g. Animate Scenes"
                        className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1.5">
                        Step 2 Description
                      </label>
                      <input
                        type="text"
                        value={form.step2description}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, step2description: e.target.value }))
                        }
                        placeholder="Optional subtitle"
                        className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1.5">
                      Step 2 Prompt <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={form.step2prompt}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, step2prompt: e.target.value }))
                      }
                      placeholder="Write the full Step 2 prompt..."
                      className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1.5">
                          Step 2 Tool Name
                        </label>
                        <input
                          type="text"
                          value={form.step2toolname}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, step2toolname: e.target.value }))
                          }
                          placeholder="Try in Flow"
                          className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1.5">
                          Step 2 Tool Link
                        </label>
                        <input
                          type="url"
                          value={form.step2toollink}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, step2toollink: e.target.value }))
                          }
                          placeholder="https://flow.google.com/"
                          className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">Quick select:</span>
                      {TOOL_PRESETS.map((preset) => {
                        const active =
                          form.step2toolname.trim() === preset.name &&
                          form.step2toollink.trim() === preset.link;
                        return (
                          <button
                            key={`step2-${preset.name}`}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                step2toolname: preset.name,
                                step2toollink: preset.link,
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'border-[#7C3AED] bg-[#7C3AED]/20 text-violet-200'
                                : 'border-white/10 bg-[#090A12] text-slate-300 hover:border-[#7C3AED]/60 hover:text-white'
                            }`}
                          >
                            {preset.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowFormModal(false);
                    setEditingPost(null);
                  }}
                  disabled={submitting}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-5 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting
                    ? editingPost
                      ? 'Saving...'
                      : 'Publishing...'
                    : editingPost
                      ? 'Save Changes'
                      : 'Publish Video Post'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewPost && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-white/10 bg-[#141728] shadow-2xl shadow-black/60 animate-fade-in">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 shrink-0">
              <div className="min-w-0 pr-3">
                <h2 className="text-base font-semibold text-white truncate">{previewPost.title}</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {getVideoCategory(previewPost)} ·{' '}
                  {previewPost.StepsNumbers || (previewPost.has2bean ? '2 Steps' : '1 Step')} ·{' '}
                  {formatTimestamp(previewPost.createdAt ?? previewPost.createdTime)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(previewPost)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewPost(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-5 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge
                  variant={isOwnedByThisPanel(previewPost.adminPanelSource) ? 'this-panel' : 'protected'}
                />
                <span className="font-mono text-xs text-slate-500">{previewPost.id}</span>
              </div>

              {getVideoOriginal(previewPost) && (
                <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#090A12]">
                  <img
                    src={getVideoOriginal(previewPost)}
                    alt={previewPost.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              {/* Reference Video Preview in View Modal */}
              {(() => {
                const refUrl = getVideoRefUrl(previewPost);
                if (!refUrl) return null;
                const refThumb = getVideoRefThumb(previewPost);
                const inlinePlayable = isDirectVideoUrl(refUrl);
                return (
                  <div className="rounded-lg border border-sky-500/25 bg-[#090A12] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Film className="h-4 w-4 text-sky-400" />
                        <span className="text-sm font-medium text-white">Reference Video</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {inlinePlayable && (
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewVideoError(false);
                              setShowPreviewVideo((prev) => !prev);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
                          >
                            <Play className="h-3 w-3 text-sky-400" />
                            {showPreviewVideo ? 'Hide' : 'Preview'}
                          </button>
                        )}
                        <a
                          href={refUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open Link
                        </a>
                      </div>
                    </div>

                    {showPreviewVideo && inlinePlayable ? (
                      previewVideoError ? (
                        <p className="text-xs text-slate-400">
                          Could not play inline. Use Open Link to verify.
                        </p>
                      ) : (
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          poster={refThumb}
                          src={refUrl}
                          onError={() => setPreviewVideoError(true)}
                          className="aspect-video w-full rounded-md bg-black object-contain"
                        />
                      )
                    ) : refThumb ? (
                      <div className="relative aspect-video w-full max-w-xs overflow-hidden rounded-md border border-white/[0.08]">
                        <img
                          src={refThumb}
                          alt={`${previewPost.title} reference preview`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        {!previewPost.referenceVideoThumbnail?.trim() && (
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-slate-200">
                            Main thumbnail
                          </span>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-white">
                  Step 1: {previewPost.step1title || 'Prompt'}
                </h3>
                {(previewPost.step1description || previewPost.step1decription) && (
                  <p className="text-xs text-slate-400">
                    {previewPost.step1description || previewPost.step1decription}
                  </p>
                )}
                <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-[#090A12] p-3.5 text-xs text-slate-200 font-mono leading-relaxed">
                  {previewPost.step1prompt || 'No prompt text'}
                </pre>
                {sanitizeHref(previewPost.step1toollink) && (
                  <a
                    href={sanitizeHref(previewPost.step1toollink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200"
                  >
                    {previewPost.step1toolname || previewPost.step1toollink}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {previewPost.has2bean && previewPost.step2title && (
                <div className="space-y-2 border-t border-white/[0.08] pt-4">
                  <h3 className="text-sm font-semibold text-white">
                    Step 2: {previewPost.step2title}
                  </h3>
                  {previewPost.step2description && (
                    <p className="text-xs text-slate-400">{previewPost.step2description}</p>
                  )}
                  <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-[#090A12] p-3.5 text-xs text-slate-200 font-mono leading-relaxed">
                    {previewPost.step2prompt}
                  </pre>
                  {sanitizeHref(previewPost.step2toollink) && (
                    <a
                      href={sanitizeHref(previewPost.step2toollink)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200"
                    >
                      {previewPost.step2toolname || previewPost.step2toollink}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Video Post"
        itemLabel={deleteTarget?.title || ''}
        collectionName={VIDEO_POSTS_COLLECTION}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
