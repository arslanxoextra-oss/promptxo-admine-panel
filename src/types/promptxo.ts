import type { Timestamp } from 'firebase/firestore';

export const PANEL_ORIGIN_ID = 'promptxo_admin_panel_v2' as const;
export const FIREBASE_PROJECT_ID = 'you-prompt-27a23' as const;
export const FIREBASE_STORAGE_BUCKET = 'you-prompt-27a23.firebasestorage.app' as const;
export const VIDEO_POSTS_COLLECTION = 'Post' as const;
export const IMAGE_POSTS_COLLECTION = 'imagepost' as const;

export type NavModule =
  | 'dashboard'
  | 'video-posts'
  | 'image-posts'
  | 'categories'
  | 'admob'
  | 'pagination'
  | 'notifications'
  | 'policies'
  | 'studio';

export interface VideoPost {
  id: string;
  title: string;
  thumbUrl?: string;
  originalImageUrl?: string;
  /** Legacy read-only fallback field from existing Firestore documents */
  thumbnail?: string;
  thumbnailUrl?: string;
  thumb?: string;
  imageUrl?: string;
  category?: string;
  /** Legacy read-only fallback field from existing Firestore documents */
  homeCategory?: string;
  has2bean?: boolean;
  StepsNumbers?: string;
  step1title?: string;
  step1description?: string;
  /** Legacy typo fallback found in some pre-existing Firestore docs */
  step1decription?: string;
  step1prompt?: string;
  step1toolname?: string;
  step1toollink?: string;
  step2title?: string;
  step2description?: string;
  step2prompt?: string;
  step2toolname?: string;
  step2toollink?: string;
  referenceVideoUrl?: string;
  referenceVideoThumbnail?: string;
  createdAt?: Timestamp | Date | string | number | null;
  /** Legacy read-only timestamp fallback */
  createdTime?: Timestamp | Date | string | number | null;
  adminPanelSource?: string;
}

export interface VideoPostFormValues {
  title: string;
  thumbUrl: string;
  originalImageUrl: string;
  category: string;
  has2bean: boolean;
  step1title: string;
  step1description: string;
  step1prompt: string;
  step1toolname: string;
  step1toollink: string;
  step2title: string;
  step2description: string;
  step2prompt: string;
  step2toolname: string;
  step2toollink: string;
  referenceVideoUrl: string;
  referenceVideoThumbnail: string;
}

export interface ImagePost {
  id: string;
  imagetitle?: string;
  /** Legacy read-only fallback */
  title?: string;
  imageprompt?: string;
  /** Legacy read-only fallback */
  prompt?: string;
  thumbUrl?: string;
  originalImageUrl?: string;
  /** Legacy read-only fallback fields from existing Firestore documents */
  thumbnail?: string;
  thumbnailUrl?: string;
  thumb?: string;
  imageUrl?: string;
  category?: string;
  /** Legacy read-only category fallback fields */
  categoryforall?: string;
  categoryfortrending?: string;
  categoryfornew?: string;
  imagetoolname?: string;
  imagetoollink?: string;
  createdAt?: Timestamp | Date | string | number | null;
  createdTime?: Timestamp | Date | string | number | null;
  adminPanelSource?: string;
}

export interface ImagePostFormValues {
  imagetitle: string;
  imageprompt: string;
  thumbUrl: string;
  originalImageUrl: string;
  category: string;
}

export interface CategoriesSettings {
  homeCategories: string[];
  imageCategories: string[];
}

export interface AdMobSettings {
  appId: string;
  enabled: boolean;

  nativeEnabled: boolean;
  nativeAdUnitId: string;
  nativeVideoInterval: number;
  nativeImageInterval: number;

  interstitialEnabled: boolean;
  interstitialAdUnitId: string;
  interstitialClickInterval: number;

  rewardedEnabled: boolean;
  rewardedAdUnitId: string;
  rewardedInterval: number;

  rewardedReferenceDownloadEnabled: boolean;
  rewardedReferenceDownloadAdUnitId: string;

  appOpenEnabled: boolean;
  appOpenAdUnitId: string;
}

export interface PaginationSettings {
  videoLoadMoreEnabled: boolean;
  videoInitialCount: number;
  videoLoadMoreCount: number;
  imageLoadMoreEnabled: boolean;
  imageInitialCount: number;
  imageLoadMoreCount: number;
}

export type NotificationTargetType = 'none' | 'video_post' | 'image_post' | 'url';
export type NotificationStatus = 'queued' | 'sent' | 'failed';

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  topic: string;
  targetType: NotificationTargetType;
  targetValue?: string;
  status: NotificationStatus;
  createdAt?: Timestamp | Date | null;
}

export interface AppPolicies {
  docId: string;
  whatsappchannel: string;
  rateus: string;
  privatepolicies: string;
}

export interface SocialLinkItem {
  name: string;
  subtitle: string;
  url: string;
  iconUrl: string;
  enabled: boolean;
}

export type StudioContactType = 'whatsapp' | 'email' | 'phone' | 'url';

export interface StudioInfo {
  screenTitle: string;
  splashPrefix: string;
  splashStudioName: string;
  logoUrl: string;
  studioName: string;
  isVerified: boolean;
  studioSubtitle: string;
  badgeText: string;
  aboutTitle: string;
  aboutDescription: string;
  socialSectionTitle: string;
  socialSectionSubtitle: string;
  socialLinks: SocialLinkItem[];
  contactSectionTitle: string;
  contactTitle: string;
  contactDescription: string;
  contactButtonText: string;
  contactType: StudioContactType;
  contactEmail: string;
  contactEmailSubject: string;
  contactPhone: string;
  contactWhatsappMessage: string;
  contactUrl: string;
}

export const DEFAULT_HOME_CATEGORIES: string[] = [
  'Trending',
  'Cartoon',
  'Faceless',
  'Finance',
];

export const DEFAULT_IMAGE_CATEGORIES: string[] = [
  'Trending',
  'New',
  'Portrait',
  'Video',
];

export const DEFAULT_ADMOB_SETTINGS: AdMobSettings = {
  appId: '',
  enabled: false,
  nativeEnabled: false,
  nativeAdUnitId: '',
  nativeVideoInterval: 4,
  nativeImageInterval: 4,
  interstitialEnabled: false,
  interstitialAdUnitId: '',
  interstitialClickInterval: 2,
  rewardedEnabled: false,
  rewardedAdUnitId: '',
  rewardedInterval: 1,
  rewardedReferenceDownloadEnabled: true,
  rewardedReferenceDownloadAdUnitId: '',
  appOpenEnabled: false,
  appOpenAdUnitId: '',
};

export const DEFAULT_PAGINATION_SETTINGS: PaginationSettings = {
  videoLoadMoreEnabled: true,
  videoInitialCount: 5,
  videoLoadMoreCount: 3,
  imageLoadMoreEnabled: true,
  imageInitialCount: 8,
  imageLoadMoreCount: 4,
};

export const DEFAULT_APP_POLICIES: AppPolicies = {
  docId: 'default',
  whatsappchannel: '',
  rateus: '',
  privatepolicies: '',
};

export const DEFAULT_STUDIO_INFO: StudioInfo = {
  screenTitle: 'Made by Xo Studio',
  splashPrefix: 'Made by',
  splashStudioName: 'Xo Studio',
  logoUrl: '',
  studioName: 'Xo Studio',
  isVerified: true,
  studioSubtitle: '',
  badgeText: '',
  aboutTitle: '',
  aboutDescription: '',
  socialSectionTitle: 'Connect With Us',
  socialSectionSubtitle: '',
  socialLinks: [],
  contactSectionTitle: 'Get in Touch',
  contactTitle: '',
  contactDescription: '',
  contactButtonText: 'Contact Us',
  contactType: 'whatsapp',
  contactEmail: '',
  contactEmailSubject: '',
  contactPhone: '',
  contactWhatsappMessage: '',
  contactUrl: '',
};

export const VIDEO_POST_FORBIDDEN_KEYS: readonly string[] = [
  'description',
  'text',
  'thumbnail',
  'thumbnailUrl',
  'thumb',
  'previewUrl',
  'imageUrl',
  'homeCategory',
  'categories',
  'createdTime',
  'createTime',
  'created_at',
  'updatedAt',
  'date',
  'timestamp',
  'resolvedTimestamp',
];

export const IMAGE_POST_FORBIDDEN_KEYS: readonly string[] = [
  'title',
  'prompt',
  'imagetoollink',
  'imagetoolname',
  'thumbnail',
  'thumbnailUrl',
  'thumb',
  'previewUrl',
  'imageUrl',
  'categoryforall',
  'categoryfornew',
  'categoryfortrending',
  'categories',
  'createdTime',
  'createTime',
  'created_at',
  'updatedAt',
  'date',
  'timestamp',
  'resolvedTimestamp',
];
