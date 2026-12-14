import { BedDouble, CheckCircle2, Download, ListFilter, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, PAGE_SIZE } from '../config/constants';
import type { MaintenanceRequest } from '../types';
import { formatDate, matchesSearch, toSaoPauloDateKey } from '../utils/format';
import { MetricCard } from '../components/maintenance/MetricCard';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { RequestCards } from '../components/maintenance/RequestCards';

export function HistoryPage({ requests, readOnly, onSelect }: { requests: MaintenanceRequest[]; readOnly: boolean; onSelect: (request: MaintenanceRequest) => void }) {
  const [search, setSearch] = useState('');
  const [room, setRoom] = useState('');
  const [category, setCategory] = useState('');
  const [assignee, setAssignee] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const completed = requests.filter((request) => request.status === 'Concluído');
  const filtered = useMemo(() => completed.filter((request) => { const completedDate = toSaoPauloDateKey(request.completedAt); return matchesSearch(request, search) && (!room || request.room === room) && (!category || request.categories.includes(category)) && (!assignee || request.assignee === assignee) && (!startDate || completedDate >= startDate) && (!endDate || completedDate <= endDate); }), [completed, search, room, category, assignee, startDate, endDate]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const assignees = [...new Set(completed.map((item) => item.assignee).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const exportCsv = () => {
    const rows = [['Protocolo', 'Quarto', 'Categoria', 'Problema', 'Serviço realizado', 'Data de abertura', 'Data de conclusão', 'Responsável'], ...filtered.map((item) => [item.protocol, item.room, item.category, item.description, item.serviceDescription ?? '', item.openedAt, item.completedAt ?? '', item.assignee ?? ''])];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'historico-manutencao-ctm.csv'; link.click(); URL.revokeObjectURL(url);
  };

  return <div className="space-y-3 sm:space-y-5">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="page-title">Histórico</h1><p className="page-subtitle"></p></div><Button className="hidden sm:inline-flex" icon={<Download size={16} />} onClick={exportCsv} disabled={readOnly || !filtered.length} title="Exportação indisponível até a validação das permissões administrativas">Exportar CSV</Button></div>
    <div className="grid grid-cols-2 gap-2 sm:gap-3"><MetricCard label="Manutenções concluídas" value={filtered.length} icon={CheckCircle2} tone="green" /><MetricCard label="Quartos atendidos" value={new Set(filtered.map((item) => item.room)).size} icon={BedDouble} tone="blue" /></div>
    <div className="filter-surface grid gap-2.5 md:grid-cols-3 md:gap-3 xl:grid-cols-7"><div className="flex gap-2 md:col-span-2"><div className="relative min-w-0 flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className="field pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar no histórico" /></div><button onClick={() => setFiltersOpen((current) => !current)} className={`icon-button shrink-0 md:hidden ${filtersOpen ? 'border-brand bg-[#E4F7FB] text-brand-dark' : ''}`} aria-label="Mostrar filtros"><ListFilter size={18} /></button></div><div className={`${filtersOpen ? 'contents' : 'hidden'} md:contents`}><select className="field" value={room} onChange={(event) => setRoom(event.target.value)}><option value="">Todos os quartos</option>{[...new Set(completed.map((item) => item.room))].sort().map((item) => <option key={item}>{item}</option>)}</select><select className="field" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Todas as categorias</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><select className="field" value={assignee} onChange={(event) => setAssignee(event.target.value)}><option value="">Todos os responsáveis</option>{assignees.map((item) => <option key={item}>{item}</option>)}</select><input type="date" className="field" value={startDate} onChange={(event) => setStartDate(event.target.value)} title="Data inicial da conclusão" aria-label="Data inicial" /><div className="flex gap-2"><input type="date" className="field min-w-0" value={endDate} onChange={(event) => setEndDate(event.target.value)} title="Data final da conclusão" aria-label="Data final" /><button onClick={() => { setSearch(''); setRoom(''); setCategory(''); setAssignee(''); setStartDate(''); setEndDate(''); }} className="icon-button shrink-0" aria-label="Limpar filtros"><X size={17} /></button></div></div></div>
    <section className="panel overflow-hidden">{paged.length ? <><div className="p-2.5 sm:p-3 md:hidden"><RequestCards requests={paged} onSelect={onSelect} /></div><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[950px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{['Protocolo', 'Quarto', 'Categoria', 'Problema', 'Serviço realizado', 'Abertura', 'Conclusão', 'Responsável'].map((label) => <th key={label} className="border-b border-slate-200 px-3 py-3">{label}</th>)}</tr></thead><tbody>{paged.map((request) => <tr key={request.id} onClick={() => onSelect(request)} className="cursor-pointer border-b border-slate-100 hover:bg-brand-light/40"><td className="whitespace-nowrap px-3 py-3 font-bold text-brand-dark">{request.protocol}</td><td className="px-3 py-3 font-bold">{request.room}</td><td className="px-3 py-3">{request.category}</td><td className="max-w-52 px-3 py-3 text-slate-600">{request.description}</td><td className="max-w-52 px-3 py-3 text-slate-600">{request.serviceDescription}</td><td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDate(request.openedAt)}</td><td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDate(request.completedAt)}</td><td className="whitespace-nowrap px-3 py-3">{request.assignee}</td></tr>)}</tbody></table></div></> : <EmptyState title="Nenhuma manutenção concluída" />}<div className="border-t border-slate-200 px-3 py-2.5 sm:px-4 sm:py-3"><Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} /></div></section>
  </div>;
}
