import {
  Bell,
  Building2,
  Database,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Link2,
  Megaphone,
  Menu,
  Video,
  X,
} from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import {
  FIREBASE_PROJECT_ID,
  IMAGE_POSTS_COLLECTION,
  PANEL_ORIGIN_ID,
  VIDEO_POSTS_COLLECTION,
  type NavModule,
} from '../../types/promptxo';

interface NavItem {
  id: NavModule;
  label: string;
  collectionHint: string;
  icon: ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        collectionHint: 'Summary',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    heading: 'Content',
    items: [
      {
        id: 'video-posts',
        label: 'Video Posts',
        collectionHint: VIDEO_POSTS_COLLECTION,
        icon: Video,
      },
      {
        id: 'image-posts',
        label: 'Image Posts',
        collectionHint: IMAGE_POSTS_COLLECTION,
        icon: ImageIcon,
      },
      {
        id: 'categories',
        label: 'Categories',
        collectionHint: 'Settings/categories',
        icon: FolderKanban,
      },
    ],
  },
  {
    heading: 'Monetization & App',
    items: [
      {
        id: 'admob',
        label: 'AdMob Settings',
        collectionHint: 'Settings/admob',
        icon: Megaphone,
      },
      {
        id: 'pagination',
        label: 'Pagination',
        collectionHint: 'Settings/pagination',
        icon: Layers,
      },
      {
        id: 'notifications',
        label: 'Notifications',
        collectionHint: 'notifications',
        icon: Bell,
      },
      {
        id: 'policies',
        label: 'App Links & Policies',
        collectionHint: 'apppolices',
        icon: Link2,
      },
      {
        id: 'studio',
        label: 'Studio Info',
        collectionHint: 'Settings/studio',
        icon: Building2,
      },
    ],
  },
];

const MODULE_META: Record<NavModule, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Overview',
    subtitle: `Project ${FIREBASE_PROJECT_ID}`,
  },
  'video-posts': {
    title: 'Video Posts',
    subtitle: `Collection: ${VIDEO_POSTS_COLLECTION}`,
  },
  'image-posts': {
    title: 'Image Posts',
    subtitle: `Collection: ${IMAGE_POSTS_COLLECTION}`,
  },
  categories: {
    title: 'Categories',
    subtitle: 'Document: Settings/categories',
  },
  admob: {
    title: 'AdMob Settings',
    subtitle: 'Document: Settings/admob',
  },
  pagination: {
    title: 'Load More Pagination',
    subtitle: 'Document: Settings/pagination',
  },
  notifications: {
    title: 'Notifications',
    subtitle: 'Collection: notifications',
  },
  policies: {
    title: 'App Links & Policies',
    subtitle: 'Collection: apppolices',
  },
  studio: {
    title: 'Studio Info',
    subtitle: 'Document: Settings/studio',
  },
};

interface AdminShellProps {
  activeModule: NavModule;
  onSelectModule: (module: NavModule) => void;
  children: ReactNode;
}

export function AdminShell({ activeModule, onSelectModule, children }: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const meta = MODULE_META[activeModule];

  const handleNav = (id: NavModule) => {
    onSelectModule(id);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#141728] border-r border-white/[0.08]">
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED] text-white font-display font-bold text-xs tracking-tight shrink-0">
            PX
          </div>
          <div className="min-w-0">
            <span className="block font-display text-sm font-semibold text-white whitespace-nowrap">
              PromptXo Admin
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">{group.heading}</p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.08] p-3.5 space-y-2.5 shrink-0">
        <div className="rounded-lg bg-[#090A12] border border-white/[0.06] px-3 py-2">
          <p className="text-[11px] text-slate-500">Panel origin ID</p>
          <p className="mt-0.5 font-mono text-[11px] text-violet-300 truncate" title={PANEL_ORIGIN_ID}>
            {PANEL_ORIGIN_ID}
          </p>
        </div>

        <div className="flex items-center gap-2 px-1 text-xs text-slate-400">
          <Database className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span className="font-mono text-[11px] truncate">{FIREBASE_PROJECT_ID}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090A12] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full animate-fade-in">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.08] bg-[#090A12]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/[0.06]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-white truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-400 truncate font-mono">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-block text-xs text-slate-400 font-mono whitespace-nowrap">
              {FIREBASE_PROJECT_ID}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
