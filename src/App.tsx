import { useCallback, useState } from 'react';
import { AdminShell } from './components/layout/AdminShell';
import { AdMobView } from './components/modules/AdMobView';
import { AppPoliciesView } from './components/modules/AppPoliciesView';
import { CategoriesView } from './components/modules/CategoriesView';
import { DashboardView } from './components/modules/DashboardView';
import { ImagePostsView } from './components/modules/ImagePostsView';
import { NotificationsView } from './components/modules/NotificationsView';
import { PaginationView } from './components/modules/PaginationView';
import { StudioInfoView } from './components/modules/StudioInfoView';
import { VideoPostsView } from './components/modules/VideoPostsView';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastProvider } from './components/ui/ToastProvider';
import { SettingsProvider } from './context/SettingsContext';
import type { NavModule } from './types/promptxo';

function AdminApp() {
  const [activeModule, setActiveModule] = useState<NavModule>('dashboard');
  const [openCreateVideo, setOpenCreateVideo] = useState(false);
  const [openCreateImage, setOpenCreateImage] = useState(false);

  const handleNavigate = useCallback((module: NavModule, openCreate = false) => {
    setActiveModule(module);
    if (openCreate && module === 'video-posts') {
      setOpenCreateVideo(true);
    } else if (openCreate && module === 'image-posts') {
      setOpenCreateImage(true);
    }
  }, []);

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView onNavigate={handleNavigate} />;
      case 'video-posts':
        return (
          <VideoPostsView
            initialOpenCreate={openCreateVideo}
            onConsumeOpenCreate={() => setOpenCreateVideo(false)}
          />
        );
      case 'image-posts':
        return (
          <ImagePostsView
            initialOpenCreate={openCreateImage}
            onConsumeOpenCreate={() => setOpenCreateImage(false)}
          />
        );
      case 'categories':
        return <CategoriesView />;
      case 'admob':
        return <AdMobView />;
      case 'pagination':
        return <PaginationView />;
      case 'notifications':
        return <NotificationsView />;
      case 'policies':
        return <AppPoliciesView />;
      case 'studio':
        return <StudioInfoView />;
      default:
        return <DashboardView onNavigate={handleNavigate} />;
    }
  };

  return (
    <AdminShell activeModule={activeModule} onSelectModule={(mod) => handleNavigate(mod)}>
      {renderModule()}
    </AdminShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <SettingsProvider>
          <AdminApp />
        </SettingsProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
