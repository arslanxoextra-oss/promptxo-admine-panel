import { Loader2, RefreshCw, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { extractReadableError } from '../../lib/firebase';
import {
  fetchAdMobSettings,
  saveAdMobPartial,
  saveReferenceDownloadAdMob,
} from '../../lib/firestoreService';
import {
  isValidAdMobAppId,
  isValidAdUnitId,
  isValidPositiveInt,
} from '../../lib/validation';
import { DEFAULT_ADMOB_SETTINGS, type AdMobSettings } from '../../types/promptxo';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/ToastProvider';
import { ToggleSwitch } from '../ui/ToggleSwitch';

interface AdUnitConfig {
  label: string;
  enabledKey:
    | 'nativeEnabled'
    | 'interstitialEnabled'
    | 'rewardedEnabled'
    | 'appOpenEnabled';
  unitIdKey:
    | 'nativeAdUnitId'
    | 'interstitialAdUnitId'
    | 'rewardedAdUnitId'
    | 'appOpenAdUnitId';
  intervalKey?: 'interstitialClickInterval' | 'rewardedInterval';
  intervalLabel?: string;
}

const AD_UNITS: readonly AdUnitConfig[] = [
  { label: 'Native Ad Unit', enabledKey: 'nativeEnabled', unitIdKey: 'nativeAdUnitId' },
  {
    label: 'Interstitial Ad Unit',
    enabledKey: 'interstitialEnabled',
    unitIdKey: 'interstitialAdUnitId',
    intervalKey: 'interstitialClickInterval',
    intervalLabel: 'Show After Clicks',
  },
  {
    label: 'Rewarded Ad Unit',
    enabledKey: 'rewardedEnabled',
    unitIdKey: 'rewardedAdUnitId',
    intervalKey: 'rewardedInterval',
    intervalLabel: 'Show After Clicks',
  },
  { label: 'App Open Ad Unit', enabledKey: 'appOpenEnabled', unitIdKey: 'appOpenAdUnitId' },
];

export function AdMobView() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<AdMobSettings>({ ...DEFAULT_ADMOB_SETTINGS });
  const [loading, setLoading] = useState(true);
  const [savingAll, setSavingAll] = useState(false);
  const [savingRefDownload, setSavingRefDownload] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdMobSettings();
      setSettings(data);
    } catch (error) {
      showToast('error', 'Failed to load AdMob settings', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (
    key: 'enabled' | AdUnitConfig['enabledKey'],
    label: string,
    next: boolean
  ) => {
    const prev = settings[key];
    setSettings((current) => ({ ...current, [key]: next }));
    setTogglingKey(key);
    try {
      await saveAdMobPartial({ [key]: next });
      showToast('success', `${label} ${next ? 'enabled' : 'disabled'}`);
    } catch (error) {
      setSettings((current) => ({ ...current, [key]: prev }));
      showToast('error', `Failed to update ${label}`, extractReadableError(error));
    } finally {
      setTogglingKey(null);
    }
  };

  const handleToggleRefDownload = async (next: boolean) => {
    const prev = settings.rewardedReferenceDownloadEnabled;
    setSettings((current) => ({ ...current, rewardedReferenceDownloadEnabled: next }));
    setTogglingKey('rewardedReferenceDownloadEnabled');
    try {
      await saveReferenceDownloadAdMob({ rewardedReferenceDownloadEnabled: next });
      showToast(
        'success',
        `Reference Video Download Rewarded Ad ${next ? 'enabled' : 'disabled'}`
      );
    } catch (error) {
      setSettings((current) => ({ ...current, rewardedReferenceDownloadEnabled: prev }));
      showToast(
        'error',
        'Failed to update Reference Video Download Rewarded Ad',
        extractReadableError(error)
      );
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSaveRefDownload = async () => {
    const cleanId = settings.rewardedReferenceDownloadAdUnitId.trim();
    if (!isValidAdUnitId(cleanId)) {
      showToast(
        'warning',
        'Invalid Reference Download Rewarded Ad Unit ID',
        'Must start with ca-app-pub- and contain /'
      );
      return;
    }

    setSavingRefDownload(true);
    try {
      await saveReferenceDownloadAdMob({
        rewardedReferenceDownloadEnabled: settings.rewardedReferenceDownloadEnabled,
        rewardedReferenceDownloadAdUnitId: cleanId,
      });
      setSettings((current) => ({
        ...current,
        rewardedReferenceDownloadAdUnitId: cleanId,
      }));
      showToast('success', 'Reference Video Download Rewarded Ad saved');
    } catch (error) {
      showToast(
        'error',
        'Failed to save Reference Video Download Rewarded Ad',
        extractReadableError(error)
      );
    } finally {
      setSavingRefDownload(false);
    }
  };

  const handleSaveAll = async () => {
    const cleanAppId = settings.appId.trim();
    if (!isValidAdMobAppId(cleanAppId)) {
      showToast('warning', 'Invalid App ID', 'Must start with ca-app-pub- and contain ~');
      return;
    }

    for (const unit of AD_UNITS) {
      const val = settings[unit.unitIdKey].trim();
      if (!isValidAdUnitId(val)) {
        showToast(
          'warning',
          `Invalid ${unit.label} ID`,
          'Must start with ca-app-pub- and contain /'
        );
        return;
      }
      if (unit.intervalKey && !isValidPositiveInt(settings[unit.intervalKey])) {
        showToast(
          'warning',
          `Invalid ${unit.label} interval`,
          'Must be a whole number of 1 or more.'
        );
        return;
      }
    }

    if (
      !isValidPositiveInt(settings.nativeVideoInterval) ||
      !isValidPositiveInt(settings.nativeImageInterval)
    ) {
      showToast(
        'warning',
        'Invalid Native Ad post count',
        'Video and Image section counts must be whole numbers of 1 or more.'
      );
      return;
    }

    if (!isValidAdUnitId(settings.rewardedReferenceDownloadAdUnitId.trim())) {
      showToast(
        'warning',
        'Invalid Reference Download Rewarded Ad Unit ID',
        'Must start with ca-app-pub- and contain /'
      );
      return;
    }

    const payload: AdMobSettings = {
      appId: cleanAppId,
      enabled: settings.enabled,
      nativeEnabled: settings.nativeEnabled,
      nativeAdUnitId: settings.nativeAdUnitId.trim(),
      nativeVideoInterval: settings.nativeVideoInterval,
      nativeImageInterval: settings.nativeImageInterval,
      interstitialEnabled: settings.interstitialEnabled,
      interstitialAdUnitId: settings.interstitialAdUnitId.trim(),
      interstitialClickInterval: settings.interstitialClickInterval,
      rewardedEnabled: settings.rewardedEnabled,
      rewardedAdUnitId: settings.rewardedAdUnitId.trim(),
      rewardedInterval: settings.rewardedInterval,
      rewardedReferenceDownloadEnabled: settings.rewardedReferenceDownloadEnabled,
      rewardedReferenceDownloadAdUnitId: settings.rewardedReferenceDownloadAdUnitId.trim(),
      appOpenEnabled: settings.appOpenEnabled,
      appOpenAdUnitId: settings.appOpenAdUnitId.trim(),
    };

    setSavingAll(true);
    try {
      await saveAdMobPartial(payload);
      const fresh = await fetchAdMobSettings();
      setSettings(fresh);
      showToast('success', 'AdMob settings saved');
    } catch (error) {
      showToast('error', 'Failed to save AdMob settings', extractReadableError(error));
    } finally {
      setSavingAll(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:border-[#7C3AED] focus:outline-none';

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={load}
          disabled={loading || savingAll}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#141728] hover:bg-white/[0.06] px-3.5 py-2 text-sm font-medium text-slate-200 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Reload
        </button>
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={loading || savingAll || togglingKey !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {savingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* App ID & Master Switch */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-semibold text-white">Ads</h3>
                <StatusBadge variant={settings.enabled ? 'active' : 'disabled'} />
              </div>
              <ToggleSwitch
                id="admob-master-enabled"
                checked={settings.enabled}
                disabled={togglingKey === 'enabled' || savingAll}
                onChange={(next) => handleToggle('enabled', 'Ads', next)}
              />
            </div>

            <div className="border-t border-white/[0.06] pt-4">
              <label
                htmlFor="admob-app-id"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                App ID
              </label>
              <input
                id="admob-app-id"
                type="text"
                value={settings.appId}
                onChange={(e) => setSettings((prev) => ({ ...prev, appId: e.target.value }))}
                placeholder="ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy"
                className={inputClass}
              />
              {settings.appId.trim() && !isValidAdMobAppId(settings.appId) && (
                <p className="mt-1 text-xs text-rose-400">
                  Must start with ca-app-pub- and contain ~
                </p>
              )}
            </div>
          </section>

          {/* Ad Units */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] divide-y divide-white/[0.06]">
            {AD_UNITS.map((unit) => {
              const value = settings[unit.unitIdKey];
              const enabled = settings[unit.enabledKey];
              const isInvalid = value.trim().length > 0 && !isValidAdUnitId(value);

              return (
                <div key={unit.unitIdKey} className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <label htmlFor={unit.unitIdKey} className="text-sm font-medium text-white">
                        {unit.label}
                      </label>
                      <StatusBadge variant={enabled ? 'active' : 'disabled'} />
                    </div>
                    <ToggleSwitch
                      id={unit.enabledKey}
                      checked={enabled}
                      disabled={togglingKey === unit.enabledKey || savingAll}
                      onChange={(next) => handleToggle(unit.enabledKey, unit.label, next)}
                    />
                  </div>

                  {unit.intervalKey ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="md:col-span-2">
                        <input
                          id={unit.unitIdKey}
                          type="text"
                          value={value}
                          onChange={(e) =>
                            setSettings((prev) => ({ ...prev, [unit.unitIdKey]: e.target.value }))
                          }
                          placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/yyyyyyyyyy"
                          className={inputClass}
                        />
                        {isInvalid && (
                          <p className="mt-1 text-xs text-rose-400">
                            Must start with ca-app-pub- and contain /
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor={unit.intervalKey}
                          className="sr-only"
                        >
                          {unit.label} {unit.intervalLabel}
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400 whitespace-nowrap">
                            {unit.intervalLabel}
                          </span>
                          <input
                            id={unit.intervalKey}
                            type="number"
                            min={1}
                            step={1}
                            value={settings[unit.intervalKey]}
                            onChange={(e) => {
                              const parsed = Number.parseInt(e.target.value, 10);
                              setSettings((prev) => ({
                                ...prev,
                                [unit.intervalKey!]: Number.isNaN(parsed) ? 1 : Math.max(1, parsed),
                              }));
                            }}
                            className={`${inputClass} tabular-nums w-24`}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input
                        id={unit.unitIdKey}
                        type="text"
                        value={value}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, [unit.unitIdKey]: e.target.value }))
                        }
                        placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/yyyyyyyyyy"
                        className={inputClass}
                      />
                      {isInvalid && (
                        <p className="text-xs text-rose-400">
                          Must start with ca-app-pub- and contain /
                        </p>
                      )}
                      {unit.unitIdKey === 'nativeAdUnitId' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090A12] px-3.5 py-2">
                            <label
                              htmlFor="native-video-interval"
                              className="text-xs font-medium text-slate-300"
                            >
                              Video Section (Show After Posts)
                            </label>
                            <input
                              id="native-video-interval"
                              type="number"
                              min={1}
                              step={1}
                              value={settings.nativeVideoInterval}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                setSettings((prev) => ({
                                  ...prev,
                                  nativeVideoInterval: Number.isNaN(parsed)
                                    ? 1
                                    : Math.max(1, parsed),
                                }));
                              }}
                              className="w-20 rounded-md border border-white/10 bg-[#141728] px-2.5 py-1.5 text-sm font-mono text-slate-100 tabular-nums focus:border-[#7C3AED] focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#090A12] px-3.5 py-2">
                            <label
                              htmlFor="native-image-interval"
                              className="text-xs font-medium text-slate-300"
                            >
                              Image Section (Show After Posts)
                            </label>
                            <input
                              id="native-image-interval"
                              type="number"
                              min={1}
                              step={1}
                              value={settings.nativeImageInterval}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                setSettings((prev) => ({
                                  ...prev,
                                  nativeImageInterval: Number.isNaN(parsed)
                                    ? 1
                                    : Math.max(1, parsed),
                                }));
                              }}
                              className="w-20 rounded-md border border-white/10 bg-[#141728] px-2.5 py-1.5 text-sm font-mono text-slate-100 tabular-nums focus:border-[#7C3AED] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </section>

          {/* Independent Reference Video Download Rewarded Ad Section */}
          <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-semibold text-white">
                  Reference Video Download Rewarded Ad
                </h3>
                <StatusBadge
                  variant={settings.rewardedReferenceDownloadEnabled ? 'active' : 'disabled'}
                />
              </div>
              <div className="flex items-center gap-3">
                <ToggleSwitch
                  id="rewarded-reference-download-enabled"
                  checked={settings.rewardedReferenceDownloadEnabled}
                  disabled={
                    togglingKey === 'rewardedReferenceDownloadEnabled' ||
                    savingRefDownload ||
                    savingAll
                  }
                  onChange={handleToggleRefDownload}
                />
                <button
                  type="button"
                  onClick={handleSaveRefDownload}
                  disabled={savingRefDownload || savingAll}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-60 whitespace-nowrap"
                >
                  {savingRefDownload ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              Turn off to let users download reference videos without watching a rewarded ad. Does
              not affect Copy Prompt or Load More rewarded ads.
            </p>

            <div className="border-t border-white/[0.06] pt-4 space-y-1.5">
              <label
                htmlFor="rewarded-reference-download-ad-unit-id"
                className="block text-xs font-medium text-slate-300"
              >
                Reference Download Rewarded Ad Unit ID (Optional)
              </label>
              <input
                id="rewarded-reference-download-ad-unit-id"
                type="text"
                value={settings.rewardedReferenceDownloadAdUnitId}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    rewardedReferenceDownloadAdUnitId: e.target.value,
                  }))
                }
                placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/yyyyyyyyyy"
                className={inputClass}
              />
              <p className="text-xs text-slate-400">
                Leave blank to automatically reuse the main Rewarded Ad Unit ID (
                <span className="font-mono text-slate-300">rewardedAdUnitId</span>).
              </p>
              {settings.rewardedReferenceDownloadAdUnitId.trim() &&
                !isValidAdUnitId(settings.rewardedReferenceDownloadAdUnitId) && (
                  <p className="text-xs text-rose-400">
                    Must start with ca-app-pub- and contain /
                  </p>
                )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
