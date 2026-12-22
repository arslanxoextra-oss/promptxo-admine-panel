import { ArrowDown, ArrowUp, Loader2, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractReadableError } from '../../lib/firebase';
import { fetchStudioInfo, saveSplashBranding, saveStudioInfo } from '../../lib/firestoreService';
import { isSafeHttpUrl } from '../../lib/validation';
import {
  DEFAULT_STUDIO_INFO,
  type SocialLinkItem,
  type StudioContactType,
  type StudioInfo,
} from '../../types/promptxo';
import { ImageUploader } from '../ui/ImageUploader';
import { useToast } from '../ui/ToastProvider';
import { ToggleSwitch } from '../ui/ToggleSwitch';

export function StudioInfoView() {
  const { showToast } = useToast();
  const [studio, setStudio] = useState<StudioInfo>({ ...DEFAULT_STUDIO_INFO });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSplash, setSavingSplash] = useState(false);

  const handleSaveSplash = async () => {
    setSavingSplash(true);
    try {
      await saveSplashBranding({
        splashPrefix: studio.splashPrefix,
        splashStudioName: studio.splashStudioName,
      });
      showToast(
        'success',
        'Splash branding saved',
        'Updated splashPrefix and splashStudioName only (social/contact fields untouched).'
      );
    } catch (error) {
      showToast('error', 'Failed to save splash branding', extractReadableError(error));
    } finally {
      setSavingSplash(false);
    }
  };

  const resolvedSplashName = (
    studio.splashStudioName.trim() ||
    studio.studioName.trim() ||
    'Xo Studio'
  );
  const splashWords = resolvedSplashName.split(/\s+/).filter(Boolean);
  const splashLastWord = splashWords.length > 0 ? splashWords[splashWords.length - 1] : '';
  const splashLeadingWords = splashWords.length > 1 ? splashWords.slice(0, -1).join(' ') : '';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchStudioInfo();
      setStudio(data);
    } catch (error) {
      showToast('error', 'Failed to load studio info', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateField = <K extends keyof StudioInfo>(key: K, value: StudioInfo[K]) => {
    setStudio((prev) => ({ ...prev, [key]: value }));
  };

  const addSocialLink = () => {
    setStudio((prev) => ({
      ...prev,
      socialLinks: [
        ...prev.socialLinks,
        { name: '', subtitle: '', url: '', iconUrl: '', enabled: true },
      ],
    }));
  };

  const updateSocialLink = <K extends keyof SocialLinkItem>(
    index: number,
    key: K,
    value: SocialLinkItem[K]
  ) => {
    setStudio((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((item, idx) =>
        idx === index ? { ...item, [key]: value } : item
      ),
    }));
  };

  const moveSocialLink = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= studio.socialLinks.length) return;
    setStudio((prev) => {
      const copy = [...prev.socialLinks];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, socialLinks: copy };
    });
  };

  const removeSocialLink = (index: number) => {
    setStudio((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, idx) => idx !== index),
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (studio.logoUrl.trim() && !isSafeHttpUrl(studio.logoUrl)) {
      showToast('warning', 'Invalid logo URL', 'Must start with http:// or https://.');
      return;
    }
    if (studio.contactUrl.trim() && !isSafeHttpUrl(studio.contactUrl)) {
      showToast('warning', 'Invalid contact URL', 'Must start with http:// or https://.');
      return;
    }
    for (let i = 0; i < studio.socialLinks.length; i++) {
      const link = studio.socialLinks[i];
      if (link.url.trim() && !isSafeHttpUrl(link.url)) {
        showToast('warning', 'Invalid social URL', `Row #${i + 1} URL must be http:// or https://.`);
        return;
      }
      if (link.iconUrl.trim() && !isSafeHttpUrl(link.iconUrl)) {
        showToast(
          'warning',
          'Invalid social icon URL',
          `Row #${i + 1} icon URL must be http:// or https://.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      await saveStudioInfo(studio);
      showToast('success', 'Studio info saved', 'Synced to Settings/studio.');
    } catch (error) {
      showToast('error', 'Failed to save studio info', extractReadableError(error));
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none';

  return (
    <form onSubmit={handleSave} className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-400">
          Manage the Studio profile, social channels, and contact action stored in{' '}
          <span className="font-mono text-slate-200">Settings/studio</span>.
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
            Save Studio Info
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-64 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
          <div className="h-64 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Splash Screen Studio Branding */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Splash Screen Studio Branding
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Footer attribution shown at the bottom of the PromptXo splash screen. Saves via{' '}
                  <span className="font-mono text-slate-200">setDoc(..., &#123; merge: true &#125;)</span>{' '}
                  without touching social or contact fields.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveSplash}
                disabled={savingSplash || saving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-3.5 py-2 text-xs font-medium text-white transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {savingSplash ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Splash Branding
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Splash Prefix Text
                </label>
                <input
                  type="text"
                  value={studio.splashPrefix}
                  onChange={(e) => updateField('splashPrefix', e.target.value)}
                  placeholder="Made by"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono">splashPrefix</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Splash Studio Name (leave blank to use main Studio Name)
                </label>
                <input
                  type="text"
                  value={studio.splashStudioName}
                  onChange={(e) => updateField('splashStudioName', e.target.value)}
                  placeholder={studio.studioName || 'Xo Studio'}
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono">splashStudioName</p>
              </div>
            </div>

            {/* Live Splash Screen Footer Preview */}
            <div className="rounded-xl border border-white/[0.08] bg-[#090A12] px-6 py-7 flex flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C3AED] text-white font-display font-bold text-xs tracking-tight">
                PX
              </div>
              <p className="text-[11px] text-slate-500 mb-2">Live splash footer preview</p>
              <div className="text-sm tracking-tight flex flex-wrap items-baseline justify-center gap-1.5">
                {studio.splashPrefix.trim() && (
                  <span className="text-slate-400 font-normal">{studio.splashPrefix.trim()}</span>
                )}
                {splashLeadingWords && (
                  <span className="text-white font-semibold">{splashLeadingWords}</span>
                )}
                {splashLastWord && (
                  <span className="text-violet-300 font-semibold">{splashLastWord}</span>
                )}
              </div>
            </div>
          </section>

          {/* Identity & About */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">Studio Identity & About</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Screen Title (screenTitle)
                </label>
                <input
                  type="text"
                  value={studio.screenTitle}
                  onChange={(e) => updateField('screenTitle', e.target.value)}
                  placeholder="Made by Xo Studio"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Studio Name (studioName)
                </label>
                <input
                  type="text"
                  value={studio.studioName}
                  onChange={(e) => updateField('studioName', e.target.value)}
                  placeholder="Xo Studio"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Studio Subtitle (studioSubtitle)
                </label>
                <input
                  type="text"
                  value={studio.studioSubtitle}
                  onChange={(e) => updateField('studioSubtitle', e.target.value)}
                  placeholder="AI Creators & Mobile Apps"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Badge Text (badgeText)
                </label>
                <input
                  type="text"
                  value={studio.badgeText}
                  onChange={(e) => updateField('badgeText', e.target.value)}
                  placeholder="Official Studio"
                  className={inputClass}
                />
              </div>
            </div>

            <ToggleSwitch
              id="studio-verified"
              checked={studio.isVerified}
              onChange={(next) => updateField('isVerified', next)}
              label="Verified Badge (isVerified)"
            />

            <ImageUploader
              label="Studio Logo (logoUrl)"
              value={studio.logoUrl}
              onChange={(url) => updateField('logoUrl', url)}
              folder="studio"
              aspect="1:1"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06]">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  About Title (aboutTitle)
                </label>
                <input
                  type="text"
                  value={studio.aboutTitle}
                  onChange={(e) => updateField('aboutTitle', e.target.value)}
                  placeholder="About Us"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  About Description (aboutDescription)
                </label>
                <textarea
                  rows={3}
                  value={studio.aboutDescription}
                  onChange={(e) => updateField('aboutDescription', e.target.value)}
                  placeholder="Describe your studio..."
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Social Links */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">Social Links (socialLinks)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add, edit, toggle, reorder, or delete studio social rows.
                </p>
              </div>
              <button
                type="button"
                onClick={addSocialLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-3.5 py-2 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Social Link
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Section Title (socialSectionTitle)
                </label>
                <input
                  type="text"
                  value={studio.socialSectionTitle}
                  onChange={(e) => updateField('socialSectionTitle', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Section Subtitle (socialSectionSubtitle)
                </label>
                <input
                  type="text"
                  value={studio.socialSectionSubtitle}
                  onChange={(e) => updateField('socialSectionSubtitle', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {studio.socialLinks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/15 bg-[#090A12] px-4 py-8 text-center text-xs text-slate-400">
                No social links configured yet. Click &quot;Add Social Link&quot; to add one.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#090A12]">
                {studio.socialLinks.map((link, idx) => (
                  <div key={idx} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        Link #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <ToggleSwitch
                          checked={link.enabled}
                          onChange={(next) => updateSocialLink(idx, 'enabled', next)}
                        />
                        <button
                          type="button"
                          onClick={() => moveSocialLink(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move row up"
                          className="rounded p-1.5 text-slate-400 hover:bg-white/[0.08] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSocialLink(idx, 1)}
                          disabled={idx === studio.socialLinks.length - 1}
                          aria-label="Move row down"
                          className="rounded p-1.5 text-slate-400 hover:bg-white/[0.08] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSocialLink(idx)}
                          aria-label="Delete social link"
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={link.name}
                        onChange={(e) => updateSocialLink(idx, 'name', e.target.value)}
                        placeholder="Platform name (e.g. YouTube)"
                        className="rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={link.subtitle}
                        onChange={(e) => updateSocialLink(idx, 'subtitle', e.target.value)}
                        placeholder="Subtitle (e.g. @xostudio)"
                        className="rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => updateSocialLink(idx, 'url', e.target.value)}
                        placeholder="Profile URL (https://...)"
                        className="rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                      <input
                        type="url"
                        value={link.iconUrl}
                        onChange={(e) => updateSocialLink(idx, 'iconUrl', e.target.value)}
                        placeholder="Icon URL (optional https://...)"
                        className="rounded-lg border border-white/10 bg-[#141728] px-3 py-2 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Contact Section */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">Contact Action</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Section Title (contactSectionTitle)
                </label>
                <input
                  type="text"
                  value={studio.contactSectionTitle}
                  onChange={(e) => updateField('contactSectionTitle', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Title (contactTitle)
                </label>
                <input
                  type="text"
                  value={studio.contactTitle}
                  onChange={(e) => updateField('contactTitle', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Description (contactDescription)
                </label>
                <textarea
                  rows={2}
                  value={studio.contactDescription}
                  onChange={(e) => updateField('contactDescription', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Button Text (contactButtonText)
                </label>
                <input
                  type="text"
                  value={studio.contactButtonText}
                  onChange={(e) => updateField('contactButtonText', e.target.value)}
                  placeholder="Contact Us"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Type (contactType)
                </label>
                <select
                  value={studio.contactType}
                  onChange={(e) => updateField('contactType', e.target.value as StudioContactType)}
                  className={inputClass}
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="url">URL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Email (contactEmail)
                </label>
                <input
                  type="email"
                  value={studio.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  placeholder="support@xostudio.app"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Subject (contactEmailSubject)
                </label>
                <input
                  type="text"
                  value={studio.contactEmailSubject}
                  onChange={(e) => updateField('contactEmailSubject', e.target.value)}
                  placeholder="PromptXo Support"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Phone / WhatsApp (contactPhone)
                </label>
                <input
                  type="text"
                  value={studio.contactPhone}
                  onChange={(e) => updateField('contactPhone', e.target.value)}
                  placeholder="+1234567890"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  WhatsApp Message (contactWhatsappMessage)
                </label>
                <input
                  type="text"
                  value={studio.contactWhatsappMessage}
                  onChange={(e) => updateField('contactWhatsappMessage', e.target.value)}
                  placeholder="Hello Xo Studio!"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact URL (contactUrl)
                </label>
                <input
                  type="url"
                  value={studio.contactUrl}
                  onChange={(e) => updateField('contactUrl', e.target.value)}
                  placeholder="https://..."
                  className={inputClass}
                />
              </div>
            </div>
          </section>
        </div>
      )}
    </form>
  );
}
