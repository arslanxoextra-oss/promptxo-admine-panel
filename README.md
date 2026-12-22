# PromptXo Web Admin Panel

Production-ready React + TypeScript + Tailwind CSS + Firebase v10 admin panel for managing the **PromptXo** Android app (`com.arslanaziz.promptxo`) on Firebase project **`you-prompt-27a23`** (`you-prompt-27a23.firebasestorage.app`).

## 1. Environment Setup

Copy `.env.example` to `.env` (or configure these variables in your deployment Secrets panel) using your **Web App** config from **Firebase Console → Project Settings → General → Your apps**:

```env
VITE_FIREBASE_API_KEY="YOUR_FIREBASE_WEB_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="you-prompt-27a23.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="you-prompt-27a23"
VITE_FIREBASE_STORAGE_BUCKET="you-prompt-27a23.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="1051578631700"
VITE_FIREBASE_APP_ID="YOUR_FIREBASE_WEB_APP_ID"
```

Enable **Google** and/or **Email/Password** sign-in under **Firebase Console → Authentication → Sign-in method**.

## 2. Deploy Firestore Security Rules

Deploy `firestore.rules` to `you-prompt-27a23` via Firebase CLI or paste its contents in **Firebase Console → Firestore Database → Rules**:

```bash
firebase deploy --only firestore:rules --project you-prompt-27a23
```

### Delete Ownership Protection

- Every Video Post (`posts`) and Image Post (`imageposts`) created from this panel writes:
  `adminPanelSource: "promptxo_admin_panel_v2"`
- Existing/external posts display **Protected (External / Pre-existing)** and cannot be deleted.
- Before calling `deleteDoc()`, the panel calls `getDoc()` to verify `adminPanelSource === "promptxo_admin_panel_v2"` on the live document.
- `firestore.rules` enforces this same rule server-side so no external or pre-existing post can ever be deleted.
- Verified admin access checks `request.auth.token.email_verified == true` against either the `/admins/{uid}` allowlist collection or the configured owner email (`arslanxoextra@gmail.com`). Review and update the admin list before sharing broadly.

## 3. Firebase Cloud Function for FCM Notifications

Notifications created in the panel are saved to `notifications` with `status: "queued"`. Deploy this Cloud Functions v2 trigger to dispatch push messages securely using the Firebase Admin SDK:

```js
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

initializeApp();

export const dispatchPromptXoNotification = onDocumentCreated(
  'notifications/{notificationId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const data = snap.data();
    if (data.status !== 'queued') return;

    const message = {
      topic: data.topic || 'all',
      notification: {
        title: data.title,
        body: data.body,
        ...(data.imageUrl ? { imageUrl: data.imageUrl } : {}),
      },
      data: {
        targetType: data.targetType || 'none',
        targetValue: data.targetValue || '',
      },
    };

    try {
      await getMessaging().send(message);
      await snap.ref.update({ status: 'sent' });
    } catch (error) {
      console.error('FCM dispatch failed:', error);
      await snap.ref.update({ status: 'failed' });
    }
  }
);
```

## 4. Firebase Storage Rules (Recommended)

Ensure authenticated admins can upload thumbnails and media assets to `promptxo_admin/**`:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /promptxo_admin/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null
                   && request.auth.token.email_verified == true
                   && request.resource.size < 10 * 1024 * 1024
                   && request.resource.contentType.matches('image/.*');
    }
  }
}
```
