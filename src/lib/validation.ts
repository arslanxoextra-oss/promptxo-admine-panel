import { serverTimestamp, type FieldValue, Timestamp } from 'firebase/firestore';
import {
  IMAGE_POST_FORBIDDEN_KEYS,
  PANEL_ORIGIN_ID,
  VIDEO_POST_FORBIDDEN_KEYS,
  type ImagePost,
  type ImagePostFormValues,
  type VideoPost,
  type VideoPostFormValues,
} from '../types/promptxo';

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeHref(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  return isSafeHttpUrl(raw) ? raw.trim() : undefined;
}

export function isValidAdUnitId(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('ca-app-pub-') && trimmed.includes('/');
}

export function isValidAdMobAppId(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('ca-app-pub-') && trimmed.includes('~');
}

export function isValidPaginationCount(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

export function isValidPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

export function isOwnedByThisPanel(adminPanelSource?: string | null): boolean {
  return adminPanelSource === PANEL_ORIGIN_ID;
}

// Read-only display helpers so pre-existing Firestore docs render accurately
export function getVideoThumb(post: VideoPost): string | undefined {
  return sanitizeHref(post.thumbUrl || post.thumbnail || post.thumbnailUrl || post.thumb || post.imageUrl || post.originalImageUrl);
}

export function getVideoOriginal(post: VideoPost): string | undefined {
  return sanitizeHref(post.originalImageUrl || post.thumbUrl || post.thumbnail || post.thumbnailUrl || post.imageUrl);
}

export function getVideoRefUrl(post: VideoPost): string | undefined {
  return sanitizeHref(post.referenceVideoUrl);
}

export function getVideoRefThumb(post: VideoPost): string | undefined {
  return sanitizeHref(post.referenceVideoThumbnail) || getVideoThumb(post);
}

export function isDirectVideoUrl(raw: string): boolean {
  const safe = sanitizeHref(raw);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (/\.(mp4|webm|mov|m4v|ogv|ogg)(?:$|\?)/i.test(path)) return true;
    if (host.includes('firebasestorage.googleapis.com') || host.includes('.firebasestorage.app')) {
      return !/\.(png|jpe?g|webp|gif|svg)$/i.test(decodeURIComponent(path));
    }
    if (host.includes('dropbox.com') && parsed.searchParams.get('raw') === '1') return true;
    if (host.includes('dl.dropboxusercontent.com')) return true;
    return false;
  } catch {
    return false;
  }
}

export function getVideoCategory(post: VideoPost): string {
  const cat = (post.category || '').trim();
  const home = (post.homeCategory || '').trim();
  if (cat && cat.toLowerCase() !== 'all') return cat;
  if (home && home.toLowerCase() !== 'all') return home;
  return cat || home || 'Uncategorized';
}

export function getImageThumb(post: ImagePost): string | undefined {
  return sanitizeHref(post.thumbUrl || post.thumbnail || post.thumbnailUrl || post.thumb || post.imageUrl || post.originalImageUrl);
}

export function getImageOriginal(post: ImagePost): string | undefined {
  return sanitizeHref(post.originalImageUrl || post.thumbUrl || post.thumbnail || post.thumbnailUrl || post.imageUrl);
}

export function getImageTitle(post: ImagePost): string {
  const explicit = (post.imagetitle || post.title || '').trim();
  if (explicit) return explicit;
  const rawThumb = post.thumbUrl || post.thumbnail || post.thumbnailUrl || '';
  if (rawThumb) {
    try {
      const decoded = decodeURIComponent(rawThumb);
      const match = decoded.match(/\/([^/?#]+)\.[a-z0-9]+(?:\?|$)/i);
      if (match?.[1]) {
        const cleaned = match[1]
          .replace(/^\d+_/, '')
          .replace(/[-_]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned.length >= 3) {
          return cleaned.slice(0, 48);
        }
      }
    } catch {
      // Fallback to prompt snippet
    }
  }
  const promptSnippet = (post.imageprompt || post.prompt || '').replace(/\s+/g, ' ').trim();
  if (promptSnippet) return promptSnippet.slice(0, 48) + (promptSnippet.length > 48 ? '...' : '');
  return post.id;
}

export function getImagePrompt(post: ImagePost): string {
  return post.imageprompt || post.prompt || '';
}

export function getImageCategory(post: ImagePost): string {
  const primary = (post.category || '').trim();
  if (primary && primary.toLowerCase() !== 'all') return primary;
  const forAll = (post.categoryforall || '').trim();
  if (forAll && forAll.toLowerCase() !== 'all') return forAll;
  const trending = (post.categoryfortrending || '').trim();
  if (trending) return trending;
  const isNew = (post.categoryfornew || '').trim();
  if (isNew && isNew.toLowerCase() !== 'all') return isNew;
  return primary || forAll || isNew || 'Uncategorized';
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    if (!Number.isNaN(seconds)) return seconds * 1000;
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function assertNoForbiddenFields(
  payload: Record<string, unknown>,
  forbiddenKeys: readonly string[],
  collectionName: string
): void {
  const presentForbidden = forbiddenKeys.filter((key) => key in payload);
  if (presentForbidden.length > 0) {
    throw new Error(
      `Schema violation on "${collectionName}": forbidden field(s) detected (${presentForbidden.join(', ')}).`
    );
  }
}

export function validateVideoPostForm(values: VideoPostFormValues): string | null {
  if (!values.title.trim()) return 'Title is required.';
  if (!values.thumbUrl.trim()) return 'Thumbnail URL or uploaded image is required.';
  if (!isSafeHttpUrl(values.thumbUrl)) return 'Thumbnail URL must be a valid http:// or https:// URL.';
  if (values.originalImageUrl.trim() && !isSafeHttpUrl(values.originalImageUrl)) {
    return 'Original image URL must be a valid http:// or https:// URL.';
  }
  if (!values.category.trim()) return 'Category is required.';
  if (!values.step1title.trim()) return 'Step 1 title is required.';
  if (!values.step1prompt.trim()) return 'Step 1 prompt is required.';
  if (values.step1toollink.trim() && !isSafeHttpUrl(values.step1toollink)) {
    return 'Step 1 tool link must be a valid http:// or https:// URL.';
  }

  if (values.has2bean) {
    if (!values.step2title.trim()) return 'Step 2 title is required when 2-Step mode is enabled.';
    if (!values.step2prompt.trim()) return 'Step 2 prompt is required when 2-Step mode is enabled.';
    if (values.step2toollink.trim() && !isSafeHttpUrl(values.step2toollink)) {
      return 'Step 2 tool link must be a valid http:// or https:// URL.';
    }
  }

  if (values.referenceVideoUrl.trim() && !isSafeHttpUrl(values.referenceVideoUrl)) {
    return 'Reference video URL must be a valid http:// or https:// URL.';
  }
  if (values.referenceVideoThumbnail.trim() && !isSafeHttpUrl(values.referenceVideoThumbnail)) {
    return 'Reference video thumbnail URL must be a valid http:// or https:// URL.';
  }

  return null;
}

export function buildVideoPostPayload(
  values: VideoPostFormValues
): Record<string, string | boolean | FieldValue> {
  const thumbUrl = values.thumbUrl.trim();
  const originalImageUrl = values.originalImageUrl.trim() || thumbUrl;

  const basePayload: Record<string, string | boolean | FieldValue> = {
    title: values.title.trim().slice(0, 200),
    thumbUrl,
    originalImageUrl,
    category: values.category.trim().slice(0, 80),
    has2bean: values.has2bean,
    StepsNumbers: values.has2bean ? '2 Steps' : '1 Step',
    step1title: values.step1title.trim().slice(0, 200),
    step1description: values.step1description.trim().slice(0, 500),
    step1prompt: values.step1prompt.trim().slice(0, 20000),
    step1toolname: values.step1toolname.trim().slice(0, 120),
    step1toollink: values.step1toollink.trim().slice(0, 500),
    referenceVideoUrl: values.referenceVideoUrl.trim().slice(0, 1000),
    referenceVideoThumbnail: values.referenceVideoThumbnail.trim().slice(0, 1000),
    createdAt: serverTimestamp(),
    adminPanelSource: PANEL_ORIGIN_ID,
  };

  if (values.has2bean) {
    basePayload.step2title = values.step2title.trim().slice(0, 200);
    basePayload.step2description = values.step2description.trim().slice(0, 500);
    basePayload.step2prompt = values.step2prompt.trim().slice(0, 20000);
    basePayload.step2toolname = values.step2toolname.trim().slice(0, 120);
    basePayload.step2toollink = values.step2toollink.trim().slice(0, 500);
  }

  assertNoForbiddenFields(basePayload, VIDEO_POST_FORBIDDEN_KEYS, 'Post');
  return basePayload;
}

export function buildVideoPostUpdatePayload(
  values: VideoPostFormValues
): Record<string, string | boolean> {
  const thumbUrl = values.thumbUrl.trim();
  const originalImageUrl = values.originalImageUrl.trim() || thumbUrl;

  const payload: Record<string, string | boolean> = {
    title: values.title.trim().slice(0, 200),
    thumbUrl,
    originalImageUrl,
    category: values.category.trim().slice(0, 80),
    has2bean: values.has2bean,
    StepsNumbers: values.has2bean ? '2 Steps' : '1 Step',
    step1title: values.step1title.trim().slice(0, 200),
    step1description: values.step1description.trim().slice(0, 500),
    step1prompt: values.step1prompt.trim().slice(0, 20000),
    step1toolname: values.step1toolname.trim().slice(0, 120),
    step1toollink: values.step1toollink.trim().slice(0, 500),
    referenceVideoUrl: values.referenceVideoUrl.trim().slice(0, 1000),
    referenceVideoThumbnail: values.referenceVideoThumbnail.trim().slice(0, 1000),
  };

  if (values.has2bean) {
    payload.step2title = values.step2title.trim().slice(0, 200);
    payload.step2description = values.step2description.trim().slice(0, 500);
    payload.step2prompt = values.step2prompt.trim().slice(0, 20000);
    payload.step2toolname = values.step2toolname.trim().slice(0, 120);
    payload.step2toollink = values.step2toollink.trim().slice(0, 500);
  }

  assertNoForbiddenFields(payload, VIDEO_POST_FORBIDDEN_KEYS, 'Post');
  return payload;
}

export function validateImagePostForm(values: ImagePostFormValues): string | null {
  if (!values.imagetitle.trim()) return 'Image title is required.';
  if (!values.imageprompt.trim()) return 'Image prompt is required.';
  if (!values.thumbUrl.trim()) return 'Thumbnail URL or uploaded image is required.';
  if (!isSafeHttpUrl(values.thumbUrl)) return 'Thumbnail URL must be a valid http:// or https:// URL.';
  if (values.originalImageUrl.trim() && !isSafeHttpUrl(values.originalImageUrl)) {
    return 'Original image URL must be a valid http:// or https:// URL.';
  }
  if (!values.category.trim()) return 'Category is required.';
  return null;
}

export function buildImagePostPayload(
  values: ImagePostFormValues
): Record<string, string | FieldValue> {
  const thumbUrl = values.thumbUrl.trim();
  const originalImageUrl = values.originalImageUrl.trim() || thumbUrl;

  const payload: Record<string, string | FieldValue> = {
    imagetitle: values.imagetitle.trim().slice(0, 200),
    imageprompt: values.imageprompt.trim().slice(0, 20000),
    thumbUrl,
    originalImageUrl,
    category: values.category.trim().slice(0, 80),
    createdAt: serverTimestamp(),
    adminPanelSource: PANEL_ORIGIN_ID,
  };

  assertNoForbiddenFields(payload, IMAGE_POST_FORBIDDEN_KEYS, 'imagepost');
  return payload;
}

export function formatTimestamp(value: unknown): string {
  const ms = toMillis(value);
  if (!ms) return 'No date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}
