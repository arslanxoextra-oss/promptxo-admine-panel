import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchCategories } from '../lib/firestoreService';
import {
  DEFAULT_HOME_CATEGORIES,
  DEFAULT_IMAGE_CATEGORIES,
  type CategoriesSettings,
} from '../types/promptxo';

interface SettingsContextValue {
  categories: CategoriesSettings;
  categoriesLoading: boolean;
  refreshCategories: () => Promise<void>;
  setCategoriesLocal: (next: CategoriesSettings) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<CategoriesSettings>({
    homeCategories: [...DEFAULT_HOME_CATEGORIES],
    imageCategories: [...DEFAULT_IMAGE_CATEGORIES],
  });
  const [categoriesLoading, setCategoriesLoading] = useState(false);

  const refreshCategories = useCallback(async () => {
    setCategoriesLoading(true);
    try {
      const loaded = await fetchCategories();
      setCategories(loaded);
    } catch {
      // Keep default categories if fetch fails temporarily
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCategories();
  }, [refreshCategories]);

  return (
    <SettingsContext.Provider
      value={{
        categories,
        categoriesLoading,
        refreshCategories,
        setCategoriesLocal: setCategories,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
