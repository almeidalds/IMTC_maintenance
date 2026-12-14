import { ClipboardList, Filter, LayoutGrid, List, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, PAGE_SIZE } from '../config/constants';
import type { MaintenanceRequest, MaintenanceStatus, RequestFilters, User } from '../types';
import { matchesSearch, toSaoPauloDateKey } from '../utils/format';
import { KanbanBoard } from '../components/maintenance/KanbanBoard';
import { RequestCards } from '../components/maintenance/RequestCards';
import { RequestTable } from '../components/maintenance/RequestTable';
import { StatusActionModal, type TransitionPayload } from '../components/maintenance/StatusActionModal';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { canTransition } from '../services/maintenanceService';

const emptyFilters: RequestFilters = { search: '', status: 'Todas', category: '', room: '', assignee: '', startDate: '', endDate: '' };
const statusTabs: Array<'Todas' | Exclude<MaintenanceStatus, 'Concluído'>> = ['Todas', 'Novo', 'Em atendimento', 'Pendente'];

export function RequestsPage({ requests, currentUser, preset, saving, readOnly, onSelect, onRefresh, onTransition }: { requests: MaintenanceRequest[]; currentUser: User | null; preset?: { status?: MaintenanceStatus | 'Todas'; category?: string; room?: string; search?: string }; saving: boolean; readOnly: boolean; onSelect: (request: MaintenanceRequest) => void; onRefresh: () => void; onTransition: (id: string, status: MaintenanceStatus, payload?: TransitionPayload) => Promise<unknown> }) {
  const [filters, setFilters] = useState<RequestFilters>(emptyFilters);
  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [advanced, setAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [dropAction, setDropAction] = useState<{ request: MaintenanceRequest; status: MaintenanceStatus } | null>(null);

  useEffect(() => {
    if (preset) setFilters({ ...emptyFilters, status: preset.status ?? 'Todas', category: preset.category ?? '', room: preset.room ?? '', search: preset.search ?? '' });
  }, [preset]);

  const openRequests = requests.filter((request) => request.status !== 'Concluído');
  const filtered = useMemo(() => requests.filter((request) => {
    if (filters.status === 'Todas' && request.status === 'Concluído') return false;
    if (filters.status !== 'Todas' && request.status !== filters.status) return false;
    if (!matchesSearch(request, filters.search)) return false;
    if (filters.category && !request.categories.includes(filters.category)) return false;
    if (filters.room && request.room !== filters.room) return false;
    if (filters.assignee && request.assignee !== filters.assignee) return false;
    const openedDate = toSaoPauloDateKey(request.openedAt);
    if (filters.startDate && openedDate < filters.startDate) return false;
    if (filters.endDate && openedDate > filters.endDate) return false;
    return true;
  }), [requests, filters]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const rooms = [...new Set(requests.map((request) => request.room))].sort();
  const assignees = [...new Set(requests.map((request) => request.assignee).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  useEffect(() => setPage(1), [filters]);

  const handleDrop = (request: MaintenanceRequest, status: MaintenanceStatus) => {
    if (readOnly) return;
    if (canTransition(request.status, status)) setDropAction({ request, status });
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><div><h1 className="page-title">Solicitações</h1><p className="page-subtitle">Gerencie os atendimentos.</p></div></div>

      <div className="filter-surface">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full max-w-full overflow-x-auto rounded-xl bg-[#EDF2F5] p-1 md:w-auto">
            {statusTabs.map((status) => {
              const amount = status === 'Todas' ? openRequests.length : openRequests.filter((request) => request.status === status).length;
              return <button key={status} onClick={() => setFilters((current) => ({ ...current, status }))} className={`flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold transition-colors sm:min-h-9 sm:gap-2 sm:rounded-lg sm:px-3 sm:text-sm ${filters.status === status ? 'bg-white text-[#073B5B] shadow-[0_2px_7px_rgba(15,42,61,0.09)]' : 'text-slate-500 hover:bg-white/60 hover:text-[#073B5B]'}`}>{status === 'Novo' ? 'Novas' : status}<span className={`rounded-full px-1.5 py-0.5 text-[10px] sm:text-xs ${filters.status === status ? 'bg-[#E1F8FC] text-[#075E7B]' : 'bg-white text-slate-500'}`}>{amount}</span></button>;
            })}
          </div>
          <div className="relative min-w-0 basis-full md:min-w-[220px] md:flex-1 md:basis-auto"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} className="field pl-9" placeholder="Buscar" /></div>
          <Button icon={<Filter size={16} />} onClick={() => setAdvanced((current) => !current)} className={advanced ? 'border-brand text-brand-dark' : ''}>Filtros</Button>
          <div className="hidden rounded-xl border border-[#D8E2E8] bg-white p-1 md:flex"><button onClick={() => setView('table')} className={`rounded-lg p-1.5 transition-colors ${view === 'table' ? 'bg-[#E1F8FC] text-[#075E7B]' : 'text-slate-500 hover:bg-slate-100'}`} aria-label="Visualização em tabela"><List size={18} /></button><button onClick={() => setView('kanban')} className={`rounded-lg p-1.5 transition-colors ${view === 'kanban' ? 'bg-[#E1F8FC] text-[#075E7B]' : 'text-slate-500 hover:bg-slate-100'}`} aria-label="Visualização em Kanban"><LayoutGrid size={18} /></button></div>
        </div>

        {advanced && <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-6">
          <FilterSelect label="Categoria" value={filters.category} onChange={(value) => setFilters((current) => ({ ...current, category: value }))} options={[...CATEGORIES]} />
          <FilterSelect label="Quarto" value={filters.room} onChange={(value) => setFilters((current) => ({ ...current, room: value }))} options={rooms} />
          <FilterSelect label="Responsável" value={filters.assignee} onChange={(value) => setFilters((current) => ({ ...current, assignee: value }))} options={assignees} />
          <label className="text-xs font-semibold text-slate-500">Data inicial<input type="date" className="field mt-1" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} /></label>
          <label className="text-xs font-semibold text-slate-500">Data final<input type="date" className="field mt-1" value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} /></label>
          <Button variant="ghost" icon={<X size={15} />} onClick={() => setFilters(emptyFilters)} className="self-end">Limpar filtros</Button>
        </div>}
      </div>

      {view === 'table' ? (
        <section className="panel overflow-hidden">
          <div className="hidden md:block"><RequestTable requests={paged} onSelect={onSelect} /></div>
          <div className="p-2.5 sm:p-3 md:hidden">{paged.length ? <RequestCards requests={paged} onSelect={onSelect} /> : <EmptyState />}</div>
          <div className="border-t border-slate-200 px-3 py-2.5 sm:px-4 sm:py-3"><Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} /></div>
        </section>
      ) : <>
        <section className="panel overflow-hidden md:hidden"><div className="p-2.5 sm:p-3">{paged.length ? <RequestCards requests={paged} onSelect={onSelect} /> : <EmptyState />}</div><div className="border-t border-slate-200 px-3 py-2.5 sm:px-4 sm:py-3"><Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} /></div></section>
        <div className="hidden overflow-x-auto pb-2 md:block"><KanbanBoard requests={filtered.filter((request) => request.status !== 'Concluído')} readOnly={readOnly} onSelect={onSelect} onDropStatus={handleDrop} /></div>
      </>}

      {dropAction && <StatusActionModal request={dropAction.request} currentUser={currentUser} targetStatus={dropAction.status} open saving={saving} onClose={() => setDropAction(null)} onConfirm={(payload) => onTransition(dropAction.request.id, dropAction.status, payload)} />}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="text-xs font-semibold text-slate-500">{label}<select className="field mt-1" value={value} onChange={(event) => onChange(event.target.value)}><option value="">Todos</option>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;
}
