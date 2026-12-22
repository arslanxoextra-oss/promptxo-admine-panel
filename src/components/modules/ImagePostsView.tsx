import {
  Eye,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { extractReadableError } from '../../lib/firebase';
import {
  createImagePost,
  deleteImagePostWithGuard,
  fetchImagePosts,
} from '../../lib/firestoreService';
import {
  formatTimestamp,
  getImageCategory,
  getImageOriginal,
  getImagePrompt,
  getImageThumb,
  getImageTitle,
  isOwnedByThisPanel,
  validateImagePostForm,
} from '../../lib/validation';
import {
  IMAGE_POSTS_COLLECTION,
  PANEL_ORIGIN_ID,
  type ImagePost,
  type ImagePostFormValues,
} from '../../types/promptxo';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { ImageUploader } from '../ui/ImageUploader';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';

interface ImagePostsViewProps {
  initialOpenCreate?: boolean;
  onConsumeOpenCreate?: () => void;
}

const createEmptyForm = (defaultCategory: string): ImagePostFormValues => ({
  imagetitle: '',
  imageprompt: '',
  thumbUrl: '',
  originalImageUrl: '',
  category: defaultCategory,
});

export function ImagePostsView({ initialOpenCreate, onConsumeOpenCreate }: ImagePostsViewProps) {
  const { categories } = useSettings();
  const { showToast } = useToast();
  const imageCategories = categories.imageCategories;

  const [posts, setPosts] = useState<ImagePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'this-panel' | 'protected'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<ImagePostFormValues>(() =>
    createEmptyForm(imageCategories[0] || 'Trending')
  );
  const [previewPost, setPreviewPost] = useState<ImagePost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImagePost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchImagePosts(1000);
      setPosts(data);
    } catch (error) {
      showToast('error', 'Failed to load image posts', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (initialOpenCreate) {
      setForm(createEmptyForm(imageCategories[0] || 'Trending'));
      setShowCreateModal(true);
      onConsumeOpenCreate?.();
    }
  }, [initialOpenCreate, imageCategories, onConsumeOpenCreate]);

  const filterCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of imageCategories) {
      if (c.trim()) map.set(c.trim().toLowerCase(), c.trim());
    }
    for (const p of posts) {
      const dc = getImageCategory(p);
      if (dc && dc.toLowerCase() !== 'all' && !map.has(dc.toLowerCase())) {
        map.set(dc.toLowerCase(), dc);
      }
    }
    return [...map.values()];
  }, [imageCategories, posts]);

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
      const displayCat = getImageCategory(post);
      const displayTitle = getImageTitle(post);
      const displayPrompt = getImagePrompt(post);
      const matchesCat =
        categoryFilter === 'All' ||
        displayCat.toLowerCase() === categoryFilter.toLowerCase();
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        displayTitle.toLowerCase().includes(q) ||
        displayCat.toLowerCase().includes(q) ||
        displayPrompt.toLowerCase().includes(q)
      );
    });
  }, [posts, search, categoryFilter, ownershipFilter]);

  const handleOpenCreate = () => {
    setForm(createEmptyForm(imageCategories[0] || 'Trending'));
    setShowCreateModal(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateImagePostForm(form);
    if (err) {
      showToast('warning', 'Check form fields', err);
      return;
    }
    setSubmitting(true);
    try {
      await createImagePost(form);
      showToast('success', 'Image post created', `Tagged with ${PANEL_ORIGIN_ID}`);
      setShowCreateModal(false);
      await loadPosts();
    } catch (error) {
      showToast('error', 'Failed to create image post', extractReadableError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteImagePostWithGuard(deleteTarget.id);
      setPosts((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast('success', 'Image post deleted', `"${deleteTarget.imagetitle}" removed.`);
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
              placeholder="Search image posts..."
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
            Add Image Post
          </button>
        </div>
      </div>

      {/* 4:5 Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden"
            >
              <div className="aspect-[4/5] bg-white/[0.04] animate-pulse" />
              <div className="p-4 space-y-2">
                <div className="h-4 w-3/4 rounded bg-white/[0.06] animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-white/[0.04] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#141728] px-6 py-16 text-center">
          <ImageIcon className="h-8 w-8 text-slate-600 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-200">No image posts match your view</p>
          <p className="mt-1 text-xs text-slate-400">
            Add a new 4:5 image prompt or adjust your search/category filter.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Image Post
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPosts.map((post) => {
            const canDelete = isOwnedByThisPanel(post.adminPanelSource);
            const thumb = getImageThumb(post);
            const title = getImageTitle(post);
            const displayCat = getImageCategory(post);
            return (
              <article
                key={post.id}
                className="flex flex-col rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden"
              >
                <div className="relative aspect-[4/5] w-full bg-[#090A12] overflow-hidden">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-600">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4 space-y-2.5">
                  <div>
                    <h3 className="text-sm font-semibold text-white truncate">{title}</h3>
                    <p className="mt-0.5 text-xs text-slate-400 truncate">
                      {displayCat} · {formatTimestamp(post.createdAt ?? post.createdTime)}
                    </p>
                  </div>

                  <div>
                    <StatusBadge variant={canDelete ? 'this-panel' : 'protected'} />
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setPreviewPost(post)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(post)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Image Post Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-image-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-white/10 bg-[#141728] shadow-2xl shadow-black/60 animate-fade-in">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 shrink-0">
              <div>
                <h2 id="create-image-heading" className="text-base font-semibold text-white">
                  Add Image Post
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {IMAGE_POSTS_COLLECTION} · active fields only · adminPanelSource: {PANEL_ORIGIN_ID}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1.5">
                    Image Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.imagetitle}
                    onChange={(e) => setForm((prev) => ({ ...prev, imagetitle: e.target.value }))}
                    placeholder="e.g. Moody Rain Portrait"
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
                    {imageCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-1.5">
                  Image Prompt <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={5}
                  value={form.imageprompt}
                  onChange={(e) => setForm((prev) => ({ ...prev, imageprompt: e.target.value }))}
                  placeholder="Write the full image generation prompt..."
                  className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div className="max-w-xs">
                <ImageUploader
                  label="Feed Thumbnail (4:5)"
                  value={form.thumbUrl}
                  onChange={(url) =>
                    setForm((prev) => ({ ...prev, thumbUrl: url, originalImageUrl: url }))
                  }
                  folder="image-posts"
                  aspect="4:5"
                  required
                  helperText="Field: thumbUrl"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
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
                  {submitting ? 'Publishing...' : 'Publish Image Post'}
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
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-white/10 bg-[#141728] shadow-2xl shadow-black/60 animate-fade-in">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 shrink-0">
              <div className="min-w-0 pr-3">
                <h2 className="text-base font-semibold text-white truncate">
                  {getImageTitle(previewPost)}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {getImageCategory(previewPost)} · {formatTimestamp(previewPost.createdAt ?? previewPost.createdTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPost(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge
                  variant={
                    isOwnedByThisPanel(previewPost.adminPanelSource) ? 'this-panel' : 'protected'
                  }
                />
                <span className="font-mono text-xs text-slate-500">{previewPost.id}</span>
              </div>

              {getImageOriginal(previewPost) && (
                <div className="mx-auto max-w-[300px] aspect-[4/5] overflow-hidden rounded-lg border border-white/[0.08] bg-[#090A12]">
                  <img
                    src={getImageOriginal(previewPost)}
                    alt={getImageTitle(previewPost)}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div>
                <h3 className="text-xs font-medium text-slate-400 mb-1.5">Image Prompt</h3>
                <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.08] bg-[#090A12] p-3.5 text-xs text-slate-200 font-mono leading-relaxed">
                  {getImagePrompt(previewPost)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Image Post"
        itemLabel={deleteTarget ? getImageTitle(deleteTarget) : ''}
        collectionName={IMAGE_POSTS_COLLECTION}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
