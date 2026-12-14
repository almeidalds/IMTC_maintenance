import { Activity, ArrowUpRight, CalendarDays, CheckCircle2, CircleDot, Clock3, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MaintenanceRequest, MaintenanceStatus } from '../types';
import { formatDate, toSaoPauloDateKey } from '../utils/format';
import { MetricCard } from '../components/maintenance/MetricCard';
import { RequestCards } from '../components/maintenance/RequestCards';
import { RequestTable } from '../components/maintenance/RequestTable';

export function OverviewPage({ requests, onSelect, onOpenRequests }: { requests: MaintenanceRequest[]; onSelect: (request: MaintenanceRequest) => void; onOpenRequests: (preset?: { status?: MaintenanceStatus | 'Todas'; category?: string; room?: string }) => void }) {
  const today = useMemo(() => toSaoPauloDateKey(new Date().toISOString()), []);
  const [startDate, setStartDate] = useState(() => today.slice(0, 8) + '01');
  const [endDate, setEndDate] = useState(today);
  const openedInPeriod = useMemo(() => requests.filter((request) => { const date = toSaoPauloDateKey(request.openedAt); return date >= startDate && date <= endDate; }), [requests, startDate, endDate]);
  const completedInPeriod = useMemo(() => requests.filter((request) => { const date = toSaoPauloDateKey(request.completedAt); return request.status === 'Concluído' && date >= startDate && date <= endDate; }), [requests, startDate, endDate]);
  const count = (status: MaintenanceStatus) => status === 'Concluído' ? completedInPeriod.length : openedInPeriod.filter((request) => request.status === status).length;
  const recent = [...openedInPeriod].sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 6);
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    openedInPeriod.forEach((request) => request.categories.forEach((category) => counts.set(category, (counts.get(category) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [openedInPeriod]);
  const maxCategory = Math.max(...categories.map(([, value]) => value), 1);
  const rooms = useMemo(() => {
    const map = new Map<string, MaintenanceRequest[]>();
    requests.filter((request) => request.status !== 'Concluído').forEach((request) => map.set(request.room, [...(map.get(request.room) ?? []), request]));
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  }, [requests]);

  return (
    <div className="space-y-3 sm:space-y-6">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div><h1 className="page-title">Visão Geral</h1><p className="page-subtitle">Acompanhe e gerencie as solicitações de manutenção do CTM Brasil.</p></div>
        <div className="filter-surface grid grid-cols-2 items-end gap-2.5 sm:flex sm:flex-wrap">
          <span className="mb-2 hidden rounded-xl bg-[#E6F8FC] p-2.5 text-[#007DA5] sm:block"><CalendarDays size={18} /></span>
          <label className="min-w-0 text-xs font-semibold text-slate-500">Inicial<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="field mt-1 block min-w-0 sm:w-36" /></label>
          <label className="min-w-0 text-xs font-semibold text-slate-500">Final<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="field mt-1 block min-w-0 sm:w-36" /></label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <MetricCard label="Novas solicitações" value={count('Novo')} helper="Aguardando início" icon={CircleDot} tone="blue" onClick={() => onOpenRequests({ status: 'Novo' })} />
        <MetricCard label="Em atendimento" value={count('Em atendimento')} helper="Serviços em execução" icon={Wrench} tone="navy" onClick={() => onOpenRequests({ status: 'Em atendimento' })} />
        <MetricCard label="Pendentes" value={count('Pendente')} helper="Aguardando uma condição" icon={Clock3} tone="amber" onClick={() => onOpenRequests({ status: 'Pendente' })} />
        <MetricCard label="Concluídas" value={count('Concluído')} helper="No período selecionado" icon={CheckCircle2} tone="green" onClick={() => onOpenRequests({ status: 'Concluído' })} />
      </div>

      <section className="panel">
        <div className="panel-header"><div><h2 className="panel-title">Solicitações</h2><p className="panel-subtitle">Registros mais recentes</p></div><button onClick={() => onOpenRequests()} className="group flex items-center gap-1.5 text-sm font-semibold text-[#007DA5] hover:text-[#005175]">Ver todas <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></button></div>
        <div className="hidden md:block"><RequestTable requests={recent} onSelect={onSelect} compact /></div>
        <div className="p-2.5 sm:p-3 md:hidden"><RequestCards requests={recent} onSelect={onSelect} /></div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-3.5 sm:p-5 lg:p-6">
          <div><h2 className="panel-title">Categoria</h2></div>
          <div className="mt-5 space-y-4">
            {categories.map(([category, value]) => (
              <button key={category} onClick={() => onOpenRequests({ category })} className="block w-full text-left">
                <span className="flex items-center justify-between text-sm"><span className="font-medium text-slate-700">{category}</span><strong className="text-slate-900">{value}</strong></span>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#0793B6] transition-[width] duration-500" style={{ width: `${Math.max((value / maxCategory) * 100, 10)}%` }} /></span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel p-3.5 sm:p-5 lg:p-6">
          <div><h2 className="panel-title">Quartos com solicitações</h2></div>
          <div className="mt-3 divide-y divide-slate-100">
            {rooms.map(([room, items]) => (
              <button key={room} onClick={() => onOpenRequests({ room })} className="group -mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-xl px-2 py-3 text-left transition-colors hover:bg-[#F2FAFC]">
                <span className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-12 place-items-center rounded-xl border border-[#C5EAF0] bg-[#E9F9FC] font-bold text-[#075E7B] transition-colors group-hover:border-[#8FDCE9]">{room}</span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{items.length} solicitação{items.length > 1 ? 'ões' : ''} aberta{items.length > 1 ? 's' : ''}</span><span className="block truncate text-xs text-slate-500">{[...new Set(items.map((item) => item.category))].join(' · ')}</span></span></span>
                <span className="shrink-0 text-right text-xs text-slate-500"><span className="block">Mais antiga</span><strong className="text-slate-700">{formatDate([...items].sort((a, b) => a.openedAt.localeCompare(b.openedAt))[0].openedAt)}</strong></span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
