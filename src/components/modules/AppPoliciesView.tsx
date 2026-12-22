import { ExternalLink, Loader2, RefreshCw, Save } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractReadableError } from '../../lib/firebase';
import { fetchAppPolicies, saveAppPolicies } from '../../lib/firestoreService';
import { isSafeHttpUrl, sanitizeHref } from '../../lib/validation';
import { DEFAULT_APP_POLICIES, type AppPolicies } from '../../types/promptxo';
import { useToast } from '../ui/ToastProvider';

export function AppPoliciesView() {
  const { showToast } = useToast();
  const [policies, setPolicies] = useState<AppPolicies>({ ...DEFAULT_APP_POLICIES });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppPolicies();
      setPolicies(data);
    } catch (error) {
      showToast('error', 'Failed to load app policies', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const fields: [string, string][] = [
      ['WhatsApp Channel URL', policies.whatsappchannel],
      ['Rate Us (Play Store) URL', policies.rateus],
      ['Privacy Policy URL', policies.privatepolicies],
    ];
    for (const [label, value] of fields) {
      if (value.trim() && !isSafeHttpUrl(value)) {
        showToast('warning', 'Invalid URL', `${label} must start with http:// or https://.`);
        return;
      }
    }

    setSaving(true);
    try {
      await saveAppPolicies(policies);
      showToast('success', 'App links saved', `Updated apppolices/${policies.docId || 'default'}.`);
    } catch (error) {
      showToast('error', 'Failed to save app links', extractReadableError(error));
    } finally {
      setSaving(false);
    }
  };

  const linkFields: {
    key: 'whatsappchannel' | 'rateus' | 'privatepolicies';
    label: string;
    placeholder: string;
    description: string;
  }[] = [
    {
      key: 'whatsappchannel',
      label: 'WhatsApp Channel (whatsappchannel)',
      placeholder: 'https://whatsapp.com/channel/...',
      description: 'Official WhatsApp channel invite link opened from the app menu.',
    },
    {
      key: 'rateus',
      label: 'Rate Us / Play Store (rateus)',
      placeholder: 'https://play.google.com/store/apps/details?id=com.arslanaziz.promptxo',
      description: 'Google Play listing URL opened when users tap Rate Us.',
    },
    {
      key: 'privatepolicies',
      label: 'Privacy Policy (privatepolicies)',
      placeholder: 'https://...',
      description: 'Public privacy policy URL displayed in settings and compliance links.',
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-400">
          Reads and updates the first document in exact collection{' '}
          <span className="font-mono text-slate-200">apppolices</span>{' '}
          <span className="font-mono text-xs text-slate-500">(doc: {policies.docId})</span>.
        </p>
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
            Save Links
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-72 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
      ) : (
        <section className="rounded-xl border border-white/[0.08] bg-[#141728] divide-y divide-white/[0.06]">
          {linkFields.map((field) => {
            const safeHref = sanitizeHref(policies[field.key]);
            return (
              <div key={field.key} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-medium text-slate-100">{field.label}</label>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 whitespace-nowrap"
                    >
                      Open link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-slate-400">{field.description}</p>
                <input
                  type="url"
                  value={policies[field.key]}
                  onChange={(e) =>
                    setPolicies((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={field.placeholder}
                  className="w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            );
          })}
        </section>
      )}
    </form>
  );
}
