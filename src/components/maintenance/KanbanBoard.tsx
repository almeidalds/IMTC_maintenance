import { CalendarDays, CircleDot, Clock3, GripVertical, Inbox, UserRound, Wrench, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { MaintenanceRequest, MaintenanceStatus } from '../../types';
import { formatDate, truncate } from '../../utils/format';

const columns: Array<{
  status: Exclude<MaintenanceStatus, 'Concluído'>;
  label: string;
  helper: string;
  icon: LucideIcon;
  accent: string;
  header: string;
  iconStyle: string;
  countStyle: string;
}> = [
  {
    status: 'Novo',
    label: 'Novas',
    helper: 'Aguardando início',
    icon: CircleDot,
    accent: 'border-t-[#0793B6]',
    header: 'bg-[#F2FBFD]',
    iconStyle: 'bg-[#DDF6FA] text-[#057796]',
    countStyle: 'bg-[#DDF6FA] text-[#05708C]',
  },
  {
    status: 'Em atendimento',
    label: 'Em atendimento',
    helper: 'Serviços em execução',
    icon: Wrench,
    accent: 'border-t-[#006184]',
    header: 'bg-[#F1F7FA]',
    iconStyle: 'bg-[#DDEBF1] text-[#07536E]',
    countStyle: 'bg-[#DDEBF1] text-[#074C65]',
  },
  {
    status: 'Pendente',
    label: 'Pendentes',
    helper: 'Aguardando uma condição',
    icon: Clock3,
    accent: 'border-t-[#E66A1F]',
    header: 'bg-[#FFF9F1]',
    iconStyle: 'bg-[#FFF0D6] text-[#B85C0A]',
    countStyle: 'bg-[#FFF0D6] text-[#A65309]',
  },
];

export function KanbanBoard({ requests, readOnly, onSelect, onDropStatus }: { requests: MaintenanceRequest[]; readOnly: boolean; onSelect: (request: MaintenanceRequest) => void; onDropStatus: (request: MaintenanceRequest, status: MaintenanceStatus) => void }) {
  const [dropTarget, setDropTarget] = useState<MaintenanceStatus | null>(null);

  return (
    <div className="grid min-w-[900px] grid-cols-3 items-stretch gap-3">
      {columns.map((column) => {
        const items = requests.filter((request) => request.status === column.status);
        const Icon = column.icon;
        const highlighted = dropTarget === column.status;
        return (
          <section
            key={column.status}
            className={`h-full min-h-[220px] overflow-hidden rounded-2xl border border-[#D9E3E8] border-t-[3px] bg-[#F4F7F9] shadow-[0_5px_18px_rgba(15,42,61,0.045)] transition-[border-color,box-shadow,background-color] ${column.accent} ${highlighted ? 'border-[#69C9DC] bg-[#EDF9FB] shadow-[0_0_0_3px_rgba(105,201,220,0.18)]' : ''}`}
            onDragEnter={(event) => { if (!readOnly) { event.preventDefault(); setDropTarget(column.status); } }}
            onDragOver={(event) => { if (!readOnly) event.preventDefault(); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null); }}
            onDrop={(event) => {
              setDropTarget(null);
              const item = requests.find((request) => request.id === event.dataTransfer.getData('text/request-id'));
              if (item && item.status !== column.status) onDropStatus(item, column.status);
            }}
          >
            <header className={`flex items-center gap-3 border-b border-[#D9E3E8] px-3.5 py-3 ${column.header}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${column.iconStyle}`}><Icon size={18} /></span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-bold text-slate-800">{column.label}</strong>
                <span className="block truncate text-[11px] text-slate-500">{column.helper}</span>
              </span>
              <span className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-2 text-xs font-extrabold ${column.countStyle}`}>{items.length}</span>
            </header>

            <div className="space-y-2.5 p-2.5">
              {items.map((request) => (
                <article
                  key={request.id}
                  draggable={!readOnly}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/request-id', request.id);
                  }}
                  onDragEnd={() => setDropTarget(null)}
                  onClick={() => onSelect(request)}
                  className={`group cursor-pointer rounded-xl border border-[#D8E3E8] bg-white p-3.5 shadow-[0_2px_7px_rgba(15,42,61,0.045)] transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-[#8FC9D7] hover:shadow-[0_9px_22px_rgba(15,42,61,0.09)] ${readOnly ? '' : 'active:cursor-grabbing'}`}
                  aria-label={`Abrir solicitação ${request.protocol}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-[0.02em] text-[#075E7B]">{request.protocol}</span>
                    {!readOnly && <GripVertical size={16} className="shrink-0 cursor-grab text-slate-300 transition-colors group-hover:text-slate-500" aria-hidden="true" />}
                  </div>

                  <div className="mt-2.5 flex min-w-0 items-center gap-2">
                    <span className="grid min-w-11 shrink-0 place-items-center rounded-lg bg-[#DDF6FA] px-2 py-1 text-base font-extrabold text-[#075E7B]">{request.room}</span>
                    <span className="min-w-0 truncate text-sm font-semibold text-slate-700" title={request.category}>{request.category}</span>
                  </div>

                  <p className="mt-2.5 min-h-10 text-sm leading-5 text-slate-600">{truncate(request.description, 100)}</p>

                  <div className="mt-3 border-t border-[#EDF1F3] pt-2.5 text-xs text-slate-500">
                    <span className="flex min-w-0 items-center gap-1.5"><UserRound size={13} className="shrink-0 text-slate-400" /><span className="truncate">{request.assignee ?? 'Responsável não definido'}</span></span>
                    <span className="mt-1.5 flex items-center gap-1.5"><CalendarDays size={13} className="shrink-0 text-slate-400" />{formatDate(request.openedAt)}</span>
                  </div>
                </article>
              ))}

              {!items.length && (
                <div className="grid min-h-[125px] place-items-center rounded-xl border border-dashed border-[#CFDCE2] bg-white/55 px-4 text-center">
                  <span><Inbox size={22} className="mx-auto text-slate-300" /><span className="mt-2 block text-xs font-medium text-slate-400">Nenhuma solicitação nesta etapa</span></span>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
