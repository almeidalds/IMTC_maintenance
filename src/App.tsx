import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AppHeader } from './components/layout/AppHeader';
import { DetailsDrawer } from './components/maintenance/DetailsDrawer';
import { PageSkeleton } from './components/ui/Skeleton';
import { Toast } from './components/ui/Toast';
import { Button } from './components/ui/Button';
import { useMaintenance } from './hooks/useMaintenance';
import { HistoryPage } from './pages/HistoryPage';
import { OverviewPage } from './pages/OverviewPage';
import { RequestsPage } from './pages/RequestsPage';
import { RoomsPage } from './pages/RoomsPage';
import type { MaintenanceStatus } from './types';

export type AppPage = 'overview' | 'requests' | 'rooms' | 'history';
type RequestPreset = { status?: MaintenanceStatus | 'Todas'; category?: string; room?: string; search?: string };

export default function App() {
  const { requests, currentUser, loading, initializationState, saving, loadError, toast, setToast, refresh, loadDetails, loadPhoto, transition, assignRequest, saveNotes, addPhoto, removePhoto, linkRelated, capabilities } = useMaintenance();
  const [page, setPage] = useState<AppPage>('overview');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [requestPreset, setRequestPreset] = useState<RequestPreset | undefined>();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const selected = useMemo(() => requests.find((request) => request.id === selectedId) ?? null, [requests, selectedId]);
  const loadingLabel = initializationState === 'identifying-user'
    ? 'Identificando usuário'
    : initializationState === 'identity-confirmed'
      ? 'Identidade confirmada'
      : 'Carregando dados';
  const errorTitle = initializationState === 'user-not-found'
    ? 'Usuário não localizado no Dataverse'
    : initializationState === 'user-disabled'
      ? 'Usuário desativado'
      : initializationState === 'permission-denied'
        ? 'Permissão insuficiente'
        : initializationState === 'connection-error'
          ? 'Falha de conexão'
          : initializationState === 'context-unavailable'
            ? 'Contexto de autenticação indisponível'
            : 'Acesso indisponível';

  useEffect(() => {
    if (selectedId) void loadDetails(selectedId);
  }, [selectedId, loadDetails]);

  const openRequests = (preset?: RequestPreset) => {
    if (preset?.status === 'Concluído') {
      setPage('history');
      return;
    }
    setRequestPreset(preset ? { ...preset } : undefined);
    setPage('requests');
  };

  return (
    <div className="min-h-screen overflow-x-hidden pb-[64px] text-slate-700 sm:pb-[76px] lg:pb-0">
      <AppHeader user={currentUser} page={page} loading={loading} collapsed={sidebarCollapsed} onToggleSidebar={() => setSidebarCollapsed((current) => !current)} onNavigate={(nextPage) => { setPage(nextPage); if (nextPage === 'requests') setRequestPreset(undefined); }} onRefresh={refresh} />

      <div className={`min-h-[calc(100vh-72px)] transition-[margin] duration-200 ${sidebarCollapsed ? 'lg:ml-[84px]' : 'lg:ml-[248px]'}`}>
      <main key={page} className="page-enter w-full px-2.5 py-3 sm:px-4 sm:py-6 lg:px-8 lg:py-9">
        {loading && requests.length === 0 ? <PageSkeleton label={loadingLabel} /> : (
          loadError && requests.length === 0 ? <section className="panel flex min-h-[360px] flex-col items-center justify-center px-6 text-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600"><AlertTriangle size={23} /></span><h1 className="mt-4 text-xl font-bold text-slate-950">{errorTitle}</h1><p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">{loadError.message}</p><Button className="mt-5" icon={<RefreshCw size={16} />} onClick={refresh}>Tentar novamente</Button></section> : <>
            {page === 'overview' && <OverviewPage requests={requests} onSelect={(request) => setSelectedId(request.id)} onOpenRequests={openRequests} />}
            {page === 'requests' && <RequestsPage requests={requests} currentUser={currentUser} preset={requestPreset} saving={saving} readOnly={!capabilities.operations || saving} onSelect={(request) => setSelectedId(request.id)} onRefresh={refresh} onTransition={transition} />}
            {page === 'rooms' && <RoomsPage requests={requests} onSelectRequest={(request) => setSelectedId(request.id)} />}
            {page === 'history' && <HistoryPage requests={requests} readOnly={!capabilities.export} onSelect={(request) => setSelectedId(request.id)} />}
          </>
        )}
      </main>
      </div>

      <DetailsDrawer
        request={selected}
        allRequests={requests}
        currentUser={currentUser}
        saving={saving}
        readOnly={!capabilities.operations || saving}
        photosEnabled={capabilities.photos}
        reopenEnabled={capabilities.reopen}
        onClose={() => setSelectedId(null)}
        onSelectRelated={(request) => setSelectedId(request.id)}
        onTransition={transition}
        onAssign={assignRequest}
        onSaveNotes={saveNotes}
        onAddPhoto={addPhoto}
        onRemovePhoto={removePhoto}
        onLinkRelated={linkRelated}
        onLoadPhoto={loadPhoto}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
