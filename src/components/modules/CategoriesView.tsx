import { ArrowDown, ArrowUp, Loader2, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { extractReadableError } from '../../lib/firebase';
import { fetchCategories, saveCategories } from '../../lib/firestoreService';
import {
  DEFAULT_HOME_CATEGORIES,
  DEFAULT_IMAGE_CATEGORIES,
} from '../../types/promptxo';
import { useToast } from '../ui/ToastProvider';

interface CategoryEditorProps {
  title: string;
  fieldName: 'homeCategories' | 'imageCategories';
  description: string;
  items: string[];
  onChange: (next: string[]) => void;
}

function CategoryEditor({ title, fieldName, description, items, onChange }: CategoryEditorProps) {
  const { showToast } = useToast();
  const [newName, setNewName] = useState('');

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) {
      showToast('warning', 'Empty category', 'Enter a category name.');
      return;
    }
    if (cleaned.toLowerCase() === 'all') {
      showToast(
        'warning',
        '"All" is automatic',
        'The PromptXo app automatically prepends "All" — do not store it here.'
      );
      return;
    }
    if (items.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      showToast('warning', 'Duplicate category', `"${cleaned}" already exists in ${fieldName}.`);
      return;
    }
    onChange([...items, cleaned]);
    setNewName('');
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  const handleRemove = (index: number) => {
    if (items.length <= 1) {
      showToast('warning', 'Keep at least one category', `${fieldName} cannot be empty.`);
      return;
    }
    onChange(items.filter((_, idx) => idx !== index));
  };

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#141728] p-5 space-y-4">
      <div>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs text-slate-400">
          {description} · Field: <span className="font-mono text-violet-300">{fieldName}</span>
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add category name..."
          className="flex-1 rounded-lg border border-white/10 bg-[#090A12] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#7C3AED] focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-3.5 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      <ul className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#090A12] overflow-hidden">
        {items.map((item, idx) => (
          <li
            key={`${item}-${idx}`}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-5 text-xs font-mono text-slate-500 tabular-nums">{idx + 1}.</span>
              <span className="text-sm font-medium text-slate-100 truncate">{item}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleMove(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${item} up`}
                className="rounded p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMove(idx, 1)}
                disabled={idx === items.length - 1}
                aria-label={`Move ${item} down`}
                className="rounded p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Remove ${item}`}
                className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="pt-1">
        <p className="text-xs text-slate-500 mb-1.5">App preview order (&quot;All&quot; is prepended automatically)</p>
        <p className="text-xs text-slate-300">
          {['All', ...items].join(' · ')}
        </p>
      </div>
    </section>
  );
}

export function CategoriesView() {
  const { setCategoriesLocal } = useSettings();
  const { showToast } = useToast();
  const [homeCategories, setHomeCategories] = useState<string[]>([...DEFAULT_HOME_CATEGORIES]);
  const [imageCategories, setImageCategories] = useState<string[]>([...DEFAULT_IMAGE_CATEGORIES]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchCategories();
      setHomeCategories(data.homeCategories);
      setImageCategories(data.imageCategories);
      setCategoriesLocal(data);
    } catch (error) {
      showToast('error', 'Failed to load categories', extractReadableError(error));
    } finally {
      setLoading(false);
    }
  }, [setCategoriesLocal, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const next = { homeCategories, imageCategories };
      await saveCategories(next);
      setCategoriesLocal(next);
      showToast('success', 'Categories saved', 'Synced to Settings/categories and post dropdowns.');
    } catch (error) {
      showToast('error', 'Failed to save categories', extractReadableError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">
            Changes sync directly to <span className="font-mono text-slate-200">Settings/categories</span>{' '}
            using merge updates and immediately update post creation dropdowns.
          </p>
        </div>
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
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Categories
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
          <div className="h-72 rounded-xl border border-white/[0.08] bg-[#141728] animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CategoryEditor
            title="Video / Home Categories"
            fieldName="homeCategories"
            description="Shown on the Home screen video prompt feed."
            items={homeCategories}
            onChange={setHomeCategories}
          />
          <CategoryEditor
            title="Image Categories"
            fieldName="imageCategories"
            description="Shown on the Images screen 4:5 prompt grid."
            items={imageCategories}
            onChange={setImageCategories}
          />
        </div>
      )}
    </div>
  );
}
