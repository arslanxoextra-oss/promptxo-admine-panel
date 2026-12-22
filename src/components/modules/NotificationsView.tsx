import {
  Bell,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractReadableError } from '../../lib/firebase';
import { createNotification, fetchNotifications } from '../../lib/firestoreService';
import { formatTimestamp, isSafeHttpUrl, sanitizeHref } from '../../lib/validation';
import type { NotificationRecord, NotificationTargetType } from '../../types/promptxo';
import { ImageUploader } from '../ui/ImageUploader';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';

const CLOUD_FUNCTION_SNIPPET = `// functions/index.js (Firebase Cloud Functions v2)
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
);`;

export function NotificationsView() {
  const { showToast } = useToast();
  const [history, setHistory] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [topic, setTopic] = useState('all');
  const [targetType, setTargetType] = useState<NotificationTargetType>('none');
  const [targetValue, setTargetValue] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotifications(50);
      setHistory(data);
    } catch (error) {
      showToast('error', 'Failed to load notifications', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast('warning', 'Missing fields', 'Notification title and body are required.');
      return;
    }
    if (imageUrl.trim() && !isSafeHttpUrl(imageUrl)) {
      showToast('warning', 'Invalid image URL', 'Must be a valid http:// or https:// URL.');
      return;
    }
    if (targetType === 'url' && targetValue.trim() && !isSafeHttpUrl(targetValue)) {
      showToast('warning', 'Invalid target URL', 'Must be a valid http:// or https:// URL.');
      return;
    }

    setSubmitting(true);
    try {
      await createNotification({
        title,
        body,
        imageUrl,
        topic: topic.trim() || 'all',
        targetType,
        targetValue: targetType === 'none' ? '' : targetValue,
      });
      showToast('success', 'Notification queued', 'Saved with status "queued" for FCM dispatch.');
      setTitle('');
      setBody('');
      setImageUrl('');
      setTargetType('none');
      setTargetValue('');
      await load();
    } catch (error) {
      showToast('error', 'Failed to queue notification', extractReadableError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Info Banner */}
      <div className="rounded-xl border border-indigo-400/25 bg-[#141728] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed">
              <p className="font-medium text-white">Queued for Firebase Cloud Functions / FCM</p>
              <p className="mt-1 text-slate-400">
                Documents saved to the <span className="font-mono text-slate-200">notifications</span>{' '}
                collection are stored with <span className="font-mono text-indigo-300">status: &quot;queued&quot;</span>.
                Client-side web apps should never hold FCM server credentials — deploy the Cloud
                Function trigger below to dispatch notifications securely via the Firebase Admin SDK.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap shrink-0"
          >
            Setup Guide
            {showGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showGuide && (
          <pre className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#090A12] p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            {CLOUD_FUNCTION_SNIPPET}
          </pre>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-white">Compose Notification</h3>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1.5">
              Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New viral prompt added"
              className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1.5">
              Body <span className="text-rose-400">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tap to explore the latest AI video workflow."
              className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <ImageUploader
            label="Notification Image (optional)"
            value={imageUrl}
            onChange={setImageUrl}
            folder="notifications"
            aspect="16:9"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                FCM Topic (topic)
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="all"
                className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3 py-2 text-sm font-mono text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Deep Link Target
              </label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as NotificationTargetType)}
                className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3 py-2 text-sm text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              >
                <option value="none">None</option>
                <option value="video_post">Video Post ID</option>
                <option value="image_post">Image Post ID</option>
                <option value="url">External URL</option>
              </select>
            </div>
          </div>

          {targetType !== 'none' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {targetType === 'url' ? 'Target URL' : 'Target Post ID'}
              </label>
              <input
                type={targetType === 'url' ? 'url' : 'text'}
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder={
                  targetType === 'url' ? 'https://...' : 'Firestore document ID'
                }
                className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2 text-sm font-mono text-slate-100 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {submitting ? 'Queueing...' : 'Queue Notification'}
          </button>
        </form>

        {/* History */}
        <section className="xl:col-span-7 rounded-xl border border-white/[0.08] bg-[#141728] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
            <h3 className="text-base font-semibold text-white">Notification History</h3>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Bell className="h-8 w-8 text-slate-600 mx-auto" />
              <p className="mt-3 text-sm font-medium text-slate-200">No notifications queued yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Submit the composer to queue a push notification for FCM dispatch.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {history.map((item) => {
                const img = sanitizeHref(item.imageUrl);
                return (
                  <li key={item.id} className="flex items-start gap-3.5 px-5 py-4">
                    {img && (
                      <div className="h-12 w-20 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#090A12]">
                        <img
                          src={img}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-white truncate">{item.title}</p>
                        <StatusBadge
                          variant={
                            item.status === 'sent'
                              ? 'sent'
                              : item.status === 'failed'
                                ? 'failed'
                                : 'queued'
                          }
                          label={
                            item.status === 'sent'
                              ? 'Sent'
                              : item.status === 'failed'
                                ? 'Failed'
                                : 'Queued'
                          }
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.body}</p>
                      <p className="mt-1.5 text-[11px] text-slate-500 font-mono">
                        topic: {item.topic || 'all'} · target: {item.targetType || 'none'}
                        {item.targetValue ? ` (${item.targetValue})` : ''} ·{' '}
                        {formatTimestamp(item.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
