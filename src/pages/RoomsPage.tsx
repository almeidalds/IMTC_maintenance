import { CalendarDays, ChevronRight, ListFilter, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES } from '../config/constants';
import type { MaintenanceRequest, RoomSummary } from '../types';
import { formatDate, normalize } from '../utils/format';
import { EmptyState } from '../components/ui/EmptyState';

export function RoomsPage({ requests, onSelectRequest }: { requests: MaintenanceRequest[]; onSelectRequest: (request: MaintenanceRequest) => void }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [situation, setSituation] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const summaries = useMemo<RoomSummary[]>(() => {
    const rooms = new Map<string, MaintenanceRequest[]>();
    requests.forEach((request) => rooms.set(request.room, [...(rooms.get(request.room) ?? []), request]));
    return [...rooms.entries()].map(([room, items]) => ({
      room,
      open: items.filter((item) => item.status !== 'Concluído').length,
      inProgress: items.filter((item) => item.status === 'Em atendimento').length,
      pending: items.filter((item) => item.status === 'Pendente').length,
      completed: items.filter((item) => item.status === 'Concluído').length,
      lastMaintenance: [...items].filter((item) => item.completedAt).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))[0]?.completedAt,
      categories: [...new Set(items.flatMap((item) => item.categories))],
    })).sort((a, b) => a.room.localeCompare(b.room, 'pt-BR', { numeric: true }));
  }, [requests]);
  const filtered = summaries.filter((room) => normalize(room.room).includes(normalize(search)) && (!category || room.categories.includes(category)) && (!situation || (situation === 'open' ? room.open > 0 : situation === 'pending' ? room.pending > 0 : room.open === 0)));
  const roomRequests = requests.filter((request) => request.room === selectedRoom).sort((a, b) => b.openedAt.localeCompare(a.openedAt));

  return (
    <div className="space-y-3 sm:space-y-5">
      <div><h1 className="page-title">Quartos</h1><p className="page-subtitle">Solicitações por quarto</p></div>
      <div className="filter-surface grid gap-2.5 sm:grid-cols-2 sm:gap-3 xl:grid-cols-[1fr_240px_220px]">
        <div className="flex gap-2 sm:contents"><div className="relative min-w-0 flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className="field pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Localizar quarto" /></div><button onClick={() => setFiltersOpen((current) => !current)} className={`icon-button shrink-0 sm:hidden ${filtersOpen ? 'border-brand bg-[#E4F7FB] text-brand-dark' : ''}`} aria-label="Mostrar filtros"><ListFilter size={18} /></button></div>
        <select className={`field ${filtersOpen ? 'block' : 'hidden'} sm:block`} value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Todas as categorias</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        <select className={`field ${filtersOpen ? 'block' : 'hidden'} sm:block`} value={situation} onChange={(event) => setSituation(event.target.value)}><option value="">Todas as situações</option><option value="open">Com solicitações abertas</option><option value="pending">Com solicitações pendentes</option><option value="clear">Sem solicitações abertas</option></select>
      </div>

      {filtered.length ? <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">{filtered.map((room) => <RoomCard key={room.room} room={room} onClick={() => setSelectedRoom(room.room)} />)}</div> : <div className="panel"><EmptyState title="Nenhum quarto encontrado" /></div>}

      {selectedRoom && <>
        <div className="fixed inset-0 z-50 bg-[#062A40]/45 backdrop-blur-[3px]" onClick={() => setSelectedRoom(null)} />
        <aside
          className="fixed inset-0 z-[55] flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-[0_24px_70px_rgba(7,42,62,0.24)] sm:left-1/2 sm:top-1/2 sm:h-[calc(100vh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-[1040px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[10px] sm:border sm:border-white/50 sm:max-h-[940px]"
          aria-label={`Detalhes do quarto ${selectedRoom}`}
          aria-modal="true"
          role="dialog"
        >
          <div className="flex shrink-0 items-start justify-between border-b border-[#0A5275] bg-[#073B5B] px-3 py-3 text-white sm:px-6 sm:py-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-sky-100/75">Detalhes do quarto</span>
              <h2 className="mt-0.5 text-xl font-bold tracking-[-0.025em] text-white sm:mt-1 sm:text-2xl">Quarto {selectedRoom}</h2>
            </div>
            <button onClick={() => setSelectedRoom(null)} className="rounded-lg border border-white/15 p-2.5 text-white transition-colors hover:bg-white/10" aria-label="Fechar janela"><X size={20} /></button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto bg-[#FBFCFD] px-2.5 py-3 sm:px-6 sm:py-6">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                ['Abertas', roomRequests.filter((item) => item.status !== 'Concluído').length],
                ['Em atendimento', roomRequests.filter((item) => item.status === 'Em atendimento').length],
                ['Pendentes', roomRequests.filter((item) => item.status === 'Pendente').length],
              ].map(([label, value]) => <div key={String(label)} className="rounded-lg border border-[#DCE5EA] bg-white p-2.5 sm:rounded-xl sm:p-4"><strong className="block text-lg text-slate-950 sm:text-2xl">{value}</strong><span className="mt-0.5 block text-[10px] leading-[0.875rem] text-slate-500 sm:mt-1 sm:text-xs sm:leading-4">{label}</span></div>)}
            </div>

            <h3 className="section-title mt-6">Solicitações e histórico</h3>
            <div className="mt-3 divide-y divide-[#E7EDF1] overflow-hidden rounded-xl border border-[#DCE5EA] bg-white">
              {roomRequests.map((request) => <button key={request.id} onClick={() => onSelectRequest(request)} className="group flex w-full items-center justify-between gap-2 p-3 text-left transition-colors hover:bg-[#F4F9FB] sm:gap-3 sm:p-4"><span className="min-w-0"><span className="block text-xs font-bold text-brand-dark sm:text-sm">{request.protocol} · {request.category}</span><span className="mt-0.5 block truncate text-xs text-slate-600 sm:mt-1 sm:text-sm">{request.description}</span><span className="mt-0.5 block text-[10px] text-slate-400 sm:mt-1 sm:text-xs">{request.status} · {formatDate(request.openedAt)}</span></span><ChevronRight size={16} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" /></button>)}
            </div>

            <section className="mt-4 rounded-lg border border-[#DCE5EA] bg-white p-3 sm:mt-6 sm:rounded-xl sm:p-4">
              <h3 className="section-title">Problemas recorrentes</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{roomRequests.length > 1 ? `Há ${roomRequests.length} registros neste quarto, concentrados em ${[...new Set(roomRequests.map((item) => item.category))].join(', ')}.` : 'Ainda não há dados suficientes para identificar recorrência.'}</p>
            </section>
          </div>
        </aside>
      </>}
    </div>
  );
}

function RoomCard({ room, onClick }: { room: RoomSummary; onClick: () => void }) {
  const situation = room.pending
    ? { dot: 'bg-[#E88518]', text: `${room.pending} pendente${room.pending > 1 ? 's' : ''}` }
    : room.inProgress
      ? { dot: 'bg-[#08799E]', text: `${room.inProgress} em atendimento` }
      : room.open
        ? { dot: 'bg-[#0793B6]', text: `${room.open} aberta${room.open > 1 ? 's' : ''}` }
        : { dot: 'bg-[#43A053]', text: 'Sem solicitações abertas' };

  return (
    <button onClick={onClick} className="group rounded-lg border border-[#DCE5EA] bg-white p-3 text-left shadow-[0_3px_12px_rgba(15,42,61,0.04)] transition-[border-color,box-shadow] hover:border-[#B9CCD6] hover:shadow-[0_6px_16px_rgba(15,42,61,0.07)] sm:rounded-2xl sm:p-4">
      <span className="flex items-start justify-between gap-4">
        <span>
          <strong className="block text-base tracking-[-0.025em] text-slate-950 sm:text-lg">Quarto {room.room}</strong>
        </span>
        <span className="flex max-w-[52%] items-center justify-end gap-2 pt-1 text-right text-xs font-semibold leading-4 text-slate-600"><span className={`h-2 w-2 shrink-0 rounded-full ${situation.dot}`} />{situation.text}</span>
      </span>

      <span className="mt-2.5 block truncate text-xs text-slate-600 sm:mt-4 sm:text-sm">{room.categories.join(' · ')}</span>

      <span className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E7EDF1] pt-2.5 text-[10px] text-slate-500 sm:mt-4 sm:gap-3 sm:pt-3 sm:text-xs">
        <span className="flex items-center gap-1.5"><CalendarDays size={14} />Última manutenção: <strong className="font-semibold text-slate-700">{formatDate(room.lastMaintenance)}</strong></span>
        <ChevronRight size={17} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}
