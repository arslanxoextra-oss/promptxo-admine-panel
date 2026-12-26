import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  DEFAULT_ADMOB_SETTINGS,
  DEFAULT_APP_POLICIES,
  DEFAULT_HOME_CATEGORIES,
  DEFAULT_IMAGE_CATEGORIES,
  DEFAULT_PAGINATION_SETTINGS,
  DEFAULT_STUDIO_INFO,
  IMAGE_POSTS_COLLECTION,
  PANEL_ORIGIN_ID,
  VIDEO_POSTS_COLLECTION,
  type AdMobSettings,
  type AppPolicies,
  type CategoriesSettings,
  type ImagePost,
  type ImagePostFormValues,
  type NotificationRecord,
  type NotificationTargetType,
  type PaginationSettings,
  type StudioInfo,
  type VideoPost,
  type VideoPostFormValues,
} from '../types/promptxo';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildImagePostPayload,
  buildVideoPostPayload,
  buildVideoPostUpdatePayload,
  toMillis,
} from './validation';

// ============================================================
// DASHBOARD STATS
// ============================================================
export async function fetchCollectionCount(
  collectionName: typeof VIDEO_POSTS_COLLECTION | typeof IMAGE_POSTS_COLLECTION
): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, collectionName));
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

// ============================================================
// VIDEO POSTS (Live Collection: Post)
// ============================================================
export async function fetchVideoPosts(maxItems = 1000): Promise<VideoPost[]> {
  try {
    const q = query(collection(db, VIDEO_POSTS_COLLECTION), limit(maxItems));
    const snap = await getDocs(q);
    const items = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<VideoPost, 'id'>),
    }));
    // Sort newest-first client-side so docs missing createdAt are never silently hidden
    items.sort(
      (a, b) =>
        toMillis(b.createdAt ?? b.createdTime) - toMillis(a.createdAt ?? a.createdTime)
    );
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VIDEO_POSTS_COLLECTION);
  }
}

export async function createVideoPost(values: VideoPostFormValues): Promise<string> {
  const payload = buildVideoPostPayload(values);
  try {
    const ref = await addDoc(collection(db, VIDEO_POSTS_COLLECTION), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, VIDEO_POSTS_COLLECTION);
  }
}

export async function updateVideoPost(postId: string, values: VideoPostFormValues): Promise<void> {
  const path = `${VIDEO_POSTS_COLLECTION}/${postId}`;
  const payload = buildVideoPostUpdatePayload(values);
  try {
    await setDoc(doc(db, VIDEO_POSTS_COLLECTION, postId), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoPostWithGuard(postId: string): Promise<void> {
  const path = `${VIDEO_POSTS_COLLECTION}/${postId}`;
  const docRef = doc(db, VIDEO_POSTS_COLLECTION, postId);

  let snap;
  try {
    snap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error('Post no longer exists in Firestore.');
  }

  const origin = snap.data()?.adminPanelSource;
  if (origin !== PANEL_ORIGIN_ID) {
    throw new Error(
      `Delete blocked: this post is protected (origin "${String(origin || 'external')}"). Only posts created by ${PANEL_ORIGIN_ID} can be deleted.`
    );
  }

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================
// IMAGE POSTS (Live Collection: imagepost)
// ============================================================
export async function fetchImagePosts(maxItems = 1000): Promise<ImagePost[]> {
  try {
    const q = query(collection(db, IMAGE_POSTS_COLLECTION), limit(maxItems));
    const snap = await getDocs(q);
    const items = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<ImagePost, 'id'>),
    }));
    items.sort(
      (a, b) =>
        toMillis(b.createdAt ?? b.createdTime) - toMillis(a.createdAt ?? a.createdTime)
    );
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, IMAGE_POSTS_COLLECTION);
  }
}

export async function createImagePost(values: ImagePostFormValues): Promise<string> {
  const payload = buildImagePostPayload(values);
  try {
    const ref = await addDoc(collection(db, IMAGE_POSTS_COLLECTION), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, IMAGE_POSTS_COLLECTION);
  }
}

export async function deleteImagePostWithGuard(postId: string): Promise<void> {
  const path = `${IMAGE_POSTS_COLLECTION}/${postId}`;
  const docRef = doc(db, IMAGE_POSTS_COLLECTION, postId);

  let snap;
  try {
    snap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    throw new Error('Image post no longer exists in Firestore.');
  }

  const origin = snap.data()?.adminPanelSource;
  if (origin !== PANEL_ORIGIN_ID) {
    throw new Error(
      `Delete blocked: this image post is protected (origin "${String(origin || 'external')}"). Only posts created by ${PANEL_ORIGIN_ID} can be deleted.`
    );
  }

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================
// CATEGORIES (Document: Settings/categories)
// ============================================================
export async function fetchCategories(): Promise<CategoriesSettings> {
  const path = 'Settings/categories';
  try {
    const snap = await getDoc(doc(db, 'Settings', 'categories'));
    if (!snap.exists()) {
      return {
        homeCategories: [...DEFAULT_HOME_CATEGORIES],
        imageCategories: [...DEFAULT_IMAGE_CATEGORIES],
      };
    }
    const data = snap.data();
    return {
      homeCategories:
        Array.isArray(data?.homeCategories) && data.homeCategories.length > 0
          ? data.homeCategories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          : [...DEFAULT_HOME_CATEGORIES],
      imageCategories:
        Array.isArray(data?.imageCategories) && data.imageCategories.length > 0
          ? data.imageCategories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          : [...DEFAULT_IMAGE_CATEGORIES],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCategories(settings: CategoriesSettings): Promise<void> {
  const path = 'Settings/categories';
  try {
    await setDoc(
      doc(db, 'Settings', 'categories'),
      {
        homeCategories: settings.homeCategories,
        imageCategories: settings.imageCategories,
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// ADMOB SETTINGS (Synced: Settings/admob & admob_config/settings)
// ============================================================
export async function fetchAdMobSettings(): Promise<AdMobSettings> {
  const path = 'Settings/admob';
  try {
    const [primarySnap, legacySnap] = await Promise.all([
      getDoc(doc(db, 'admob_config', 'settings')),
      getDoc(doc(db, 'Settings', 'admob')),
    ]);

    const legacyData = legacySnap.exists() ? legacySnap.data() : {};
    const primaryData = primarySnap.exists() ? primarySnap.data() : {};

    if (!primarySnap.exists() && !legacySnap.exists()) {
      return { ...DEFAULT_ADMOB_SETTINGS };
    }

    const pickBool = (key: string): boolean => {
      if (typeof legacyData[key] === 'boolean' && typeof primaryData[key] === 'boolean') {
        return primaryData[key] as boolean;
      }
      if (typeof primaryData[key] === 'boolean') return primaryData[key] as boolean;
      if (typeof legacyData[key] === 'boolean') return legacyData[key] as boolean;
      return false;
    };

    const pickStr = (key: string): string => {
      if (typeof primaryData[key] === 'string' && (primaryData[key] as string).trim() !== '') {
        return primaryData[key] as string;
      }
      if (typeof legacyData[key] === 'string' && (legacyData[key] as string).trim() !== '') {
        return legacyData[key] as string;
      }
      return '';
    };

    const pickNum = (key: string, fallback: number): number => {
      if (typeof primaryData[key] === 'number' && Number.isFinite(primaryData[key]) && (primaryData[key] as number) >= 1) {
        return Math.floor(primaryData[key] as number);
      }
      if (typeof legacyData[key] === 'number' && Number.isFinite(legacyData[key]) && (legacyData[key] as number) >= 1) {
        return Math.floor(legacyData[key] as number);
      }
      return fallback;
    };

    return {
      appId: pickStr('appId'),
      enabled: pickBool('enabled'),
      nativeEnabled: pickBool('nativeEnabled'),
      nativeAdUnitId: pickStr('nativeAdUnitId'),
      nativeVideoInterval: pickNum('nativeVideoInterval', 4),
      nativeImageInterval: pickNum('nativeImageInterval', 4),
      interstitialEnabled: pickBool('interstitialEnabled'),
      interstitialAdUnitId: pickStr('interstitialAdUnitId'),
      interstitialClickInterval: pickNum('interstitialClickInterval', 2),
      rewardedEnabled: pickBool('rewardedEnabled'),
      rewardedAdUnitId: pickStr('rewardedAdUnitId'),
      rewardedInterval: pickNum('rewardedInterval', 1),
      rewardedReferenceDownloadEnabled:
        typeof primaryData.rewardedReferenceDownloadEnabled === 'boolean'
          ? (primaryData.rewardedReferenceDownloadEnabled as boolean)
          : typeof legacyData.rewardedReferenceDownloadEnabled === 'boolean'
            ? (legacyData.rewardedReferenceDownloadEnabled as boolean)
            : true,
      rewardedReferenceDownloadAdUnitId: pickStr('rewardedReferenceDownloadAdUnitId'),
      appOpenEnabled: pickBool('appOpenEnabled'),
      appOpenAdUnitId: pickStr('appOpenAdUnitId'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdMobPartial(patch: Partial<AdMobSettings>): Promise<void> {
  const path = 'Settings/admob & admob_config/settings';
  try {
    await Promise.all([
      setDoc(
        doc(db, 'Settings', 'admob'),
        { ...patch, updatedAt: serverTimestamp() },
        { merge: true }
      ),
      setDoc(doc(db, 'admob_config', 'settings'), patch, { merge: true }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveReferenceDownloadAdMob(patch: {
  rewardedReferenceDownloadEnabled?: boolean;
  rewardedReferenceDownloadAdUnitId?: string;
}): Promise<void> {
  const path = 'admob_config/settings';
  try {
    await setDoc(doc(db, 'admob_config', 'settings'), patch, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// PAGINATION (Document: Settings/pagination)
// ============================================================
export async function fetchPaginationSettings(): Promise<PaginationSettings> {
  const path = 'Settings/pagination';
  try {
    const snap = await getDoc(doc(db, 'Settings', 'pagination'));
    if (!snap.exists()) {
      return { ...DEFAULT_PAGINATION_SETTINGS };
    }
    const data = snap.data();
    const toSafeNum = (val: unknown, fallback: number) =>
      typeof val === 'number' && Number.isInteger(val) && val >= 1 ? val : fallback;

    return {
      videoLoadMoreEnabled:
        typeof data?.videoLoadMoreEnabled === 'boolean' ? data.videoLoadMoreEnabled : true,
      videoInitialCount: toSafeNum(data?.videoInitialCount, 5),
      videoLoadMoreCount: toSafeNum(data?.videoLoadMoreCount, 3),
      imageLoadMoreEnabled:
        typeof data?.imageLoadMoreEnabled === 'boolean' ? data.imageLoadMoreEnabled : true,
      imageInitialCount: toSafeNum(data?.imageInitialCount, 8),
      imageLoadMoreCount: toSafeNum(data?.imageLoadMoreCount, 4),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePaginationSettings(settings: PaginationSettings): Promise<void> {
  const path = 'Settings/pagination';
  try {
    await setDoc(
      doc(db, 'Settings', 'pagination'),
      {
        videoLoadMoreEnabled: settings.videoLoadMoreEnabled,
        videoInitialCount: settings.videoInitialCount,
        videoLoadMoreCount: settings.videoLoadMoreCount,
        imageLoadMoreEnabled: settings.imageLoadMoreEnabled,
        imageInitialCount: settings.imageInitialCount,
        imageLoadMoreCount: settings.imageLoadMoreCount,
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// NOTIFICATIONS (Collection: notifications)
// ============================================================
export async function fetchNotifications(maxItems = 50): Promise<NotificationRecord[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<NotificationRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateNotificationInput {
  title: string;
  body: string;
  imageUrl: string;
  topic: string;
  targetType: NotificationTargetType;
  targetValue: string;
}

export async function createNotification(input: CreateNotificationInput): Promise<string> {
  const path = 'notifications';
  try {
    const ref = await addDoc(collection(db, path), {
      title: input.title.trim().slice(0, 120),
      body: input.body.trim().slice(0, 500),
      imageUrl: input.imageUrl.trim().slice(0, 500),
      topic: (input.topic.trim() || 'all').slice(0, 80),
      targetType: input.targetType,
      targetValue: input.targetValue.trim().slice(0, 500),
      status: 'queued',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ============================================================
// APP POLICIES (Collection: apppolices — exact existing spelling)
// ============================================================
export async function fetchAppPolicies(): Promise<AppPolicies> {
  const path = 'apppolices';
  try {
    const q = query(collection(db, path), limit(10));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { ...DEFAULT_APP_POLICIES };
    }
    // Prefer the document with the most populated policy fields so an empty duplicate never hides real links
    const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    docs.sort((a, b) => {
      const score = (x: Record<string, unknown>) =>
        (typeof x.whatsappchannel === 'string' && x.whatsappchannel.trim() ? 1 : 0) +
        (typeof x.rateus === 'string' && x.rateus.trim() ? 1 : 0) +
        (typeof x.privatepolicies === 'string' && x.privatepolicies.trim() ? 1 : 0);
      return score(b.data) - score(a.data);
    });
    const best = docs[0];
    const firstNonEmpty = (key: 'whatsappchannel' | 'rateus' | 'privatepolicies'): string => {
      for (const item of docs) {
        const val = item.data[key];
        if (typeof val === 'string' && val.trim()) return val;
      }
      return '';
    };
    return {
      docId: best.id,
      whatsappchannel: firstNonEmpty('whatsappchannel'),
      rateus: firstNonEmpty('rateus'),
      privatepolicies: firstNonEmpty('privatepolicies'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAppPolicies(policies: AppPolicies): Promise<void> {
  const targetId = policies.docId.trim() || 'default';
  const path = `apppolices/${targetId}`;
  try {
    await setDoc(
      doc(db, 'apppolices', targetId),
      {
        whatsappchannel: policies.whatsappchannel.trim().slice(0, 500),
        rateus: policies.rateus.trim().slice(0, 500),
        privatepolicies: policies.privatepolicies.trim().slice(0, 500),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// STUDIO INFO (Document: Settings/studio)
// ============================================================
export async function fetchStudioInfo(): Promise<StudioInfo> {
  const path = 'Settings/studio';
  try {
    const snap = await getDoc(doc(db, 'Settings', 'studio'));
    if (!snap.exists()) {
      return { ...DEFAULT_STUDIO_INFO };
    }
    const data = snap.data();
    return {
      screenTitle: typeof data?.screenTitle === 'string' ? data.screenTitle : 'Made by Xo Studio',
      splashPrefix:
        typeof data?.splashPrefix === 'string' && data.splashPrefix.trim().length > 0
          ? data.splashPrefix
          : 'Made by',
      splashStudioName:
        typeof data?.splashStudioName === 'string' ? data.splashStudioName : '',
      logoUrl: typeof data?.logoUrl === 'string' ? data.logoUrl : '',
      studioName: typeof data?.studioName === 'string' ? data.studioName : '',
      isVerified: Boolean(data?.isVerified),
      studioSubtitle: typeof data?.studioSubtitle === 'string' ? data.studioSubtitle : '',
      badgeText: typeof data?.badgeText === 'string' ? data.badgeText : '',
      aboutTitle: typeof data?.aboutTitle === 'string' ? data.aboutTitle : '',
      aboutDescription: typeof data?.aboutDescription === 'string' ? data.aboutDescription : '',
      socialSectionTitle:
        typeof data?.socialSectionTitle === 'string' ? data.socialSectionTitle : '',
      socialSectionSubtitle:
        typeof data?.socialSectionSubtitle === 'string' ? data.socialSectionSubtitle : '',
      socialLinks: Array.isArray(data?.socialLinks)
        ? data.socialLinks.map((item) => ({
            name: typeof item?.name === 'string' ? item.name : '',
            subtitle: typeof item?.subtitle === 'string' ? item.subtitle : '',
            url: typeof item?.url === 'string' ? item.url : '',
            iconUrl: typeof item?.iconUrl === 'string' ? item.iconUrl : '',
            enabled: Boolean(item?.enabled),
          }))
        : [],
      contactSectionTitle:
        typeof data?.contactSectionTitle === 'string' ? data.contactSectionTitle : '',
      contactTitle: typeof data?.contactTitle === 'string' ? data.contactTitle : '',
      contactDescription:
        typeof data?.contactDescription === 'string' ? data.contactDescription : '',
      contactButtonText:
        typeof data?.contactButtonText === 'string' ? data.contactButtonText : '',
      contactType:
        data?.contactType === 'whatsapp' ||
        data?.contactType === 'email' ||
        data?.contactType === 'phone' ||
        data?.contactType === 'url'
          ? data.contactType
          : 'whatsapp',
      contactEmail: typeof data?.contactEmail === 'string' ? data.contactEmail : '',
      contactEmailSubject:
        typeof data?.contactEmailSubject === 'string' ? data.contactEmailSubject : '',
      contactPhone: typeof data?.contactPhone === 'string' ? data.contactPhone : '',
      contactWhatsappMessage:
        typeof data?.contactWhatsappMessage === 'string' ? data.contactWhatsappMessage : '',
      contactUrl: typeof data?.contactUrl === 'string' ? data.contactUrl : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSplashBranding(branding: {
  splashPrefix: string;
  splashStudioName: string;
}): Promise<void> {
  const path = 'Settings/studio';
  try {
    await setDoc(
      doc(db, 'Settings', 'studio'),
      {
        splashPrefix: branding.splashPrefix.trim(),
        splashStudioName: branding.splashStudioName.trim(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStudioInfo(studio: StudioInfo): Promise<void> {
  const path = 'Settings/studio';
  try {
    await setDoc(
      doc(db, 'Settings', 'studio'),
      {
        ...studio,
        splashPrefix: studio.splashPrefix.trim(),
        splashStudioName: studio.splashStudioName.trim(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
