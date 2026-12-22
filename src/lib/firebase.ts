import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
  type FirebaseStorage,
} from 'firebase/storage';
import { FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET } from '../types/promptxo';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

const envApiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || '';
const envAppId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || '';
const databaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined)?.trim() || '';

export const firebaseConfig = {
  ...(envApiKey && envApiKey !== 'YOUR_FIREBASE_WEB_API_KEY' ? { apiKey: envApiKey } : {}),
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() ||
    `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ||
    FIREBASE_PROJECT_ID,
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() ||
    FIREBASE_STORAGE_BUCKET,
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() ||
    '1051578631700',
  ...(envAppId && envAppId !== 'YOUR_FIREBASE_WEB_APP_ID' ? { appId: envAppId } : {}),
};

// Always connected directly to you-prompt-27a23 (no login gate)
export const isFirebaseConfigured = true;
export const missingEnvVars: string[] = [];

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db: Firestore = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const storage: FirebaseStorage = getStorage(app, `gs://${firebaseConfig.storageBucket}`);

let storageAppPromise: Promise<FirebaseStorage> | null = null;

async function resolveUploadStorage(): Promise<FirebaseStorage> {
  if (firebaseConfig.apiKey) {
    return storage;
  }
  if (!storageAppPromise) {
    storageAppPromise = (async () => {
      try {
        const res = await fetch('/assets/aistudio/google-services__8__954eb749.json');
        if (!res.ok) return storage;
        const json = (await res.json()) as {
          project_info?: { project_id?: string; storage_bucket?: string; project_number?: string };
          client?: Array<{
            client_info?: { mobilesdk_app_id?: string };
            api_key?: Array<{ current_key?: string }>;
          }>;
        };
        const key = json.client?.[0]?.api_key?.[0]?.current_key;
        const bucket = json.project_info?.storage_bucket || FIREBASE_STORAGE_BUCKET;
        if (!key) return storage;
        const existing = getApps().find((a) => a.name === 'promptxo-storage');
        const storageApp =
          existing ||
          initializeApp(
            {
              apiKey: key,
              projectId: json.project_info?.project_id || FIREBASE_PROJECT_ID,
              storageBucket: bucket,
              messagingSenderId: json.project_info?.project_number || '1051578631700',
            },
            'promptxo-storage'
          );
        return getStorage(storageApp, `gs://${bucket}`);
      } catch {
        return storage;
      }
    })();
  }
  return storageAppPromise;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractReadableError(error: unknown, fallback = 'Operation failed.'): string {
  if (!(error instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
    if (typeof parsed.error === 'string' && parsed.error.length > 0) {
      return parsed.error;
    }
  } catch {
    // Not a JSON-wrapped Firestore error
  }
  return error.message || fallback;
}

export async function uploadMediaFile(
  file: File,
  folder: 'video-thumbs' | 'image-posts' | 'notifications' | 'studio',
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (PNG, JPG, WebP, GIF) are supported.');
  }
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Image file must be 10 MB or smaller.');
  }

  const targetStorage = await resolveUploadStorage();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `promptxo_admin/${folder}/${Date.now()}_${sanitizedName}`;
  const storageRef = ref(targetStorage, storagePath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        reject(new Error(error.message || 'Upload failed.'));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to get uploaded image URL.'));
        }
      }
    );
  });
}

export async function uploadVideoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!file.type.startsWith('video/')) {
    throw new Error('Only video files (MP4, WebM, MOV, etc.) are supported.');
  }
  const maxBytes = 100 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Video file must be 100 MB or smaller.');
  }

  const targetStorage = await resolveUploadStorage();
  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `promptxo_admin/reference-videos/${Date.now()}_${sanitizedName}`;
  const storageRef = ref(targetStorage, storagePath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        reject(new Error(error.message || 'Video upload failed.'));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Failed to get uploaded video URL.'));
        }
      }
    );
  });
}

