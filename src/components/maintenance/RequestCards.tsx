import { CalendarDays, UserRound } from 'lucide-react';
import type { MaintenanceRequest } from '../../types';
import { formatDate, truncate } from '../../utils/format';
import { StatusBadge } from '../ui/StatusBadge';

export function RequestCards({ requests, onSelect }: { requests: MaintenanceRequest[]; onSelect: (request: MaintenanceRequest) => void }) {
  const accent = { Novo: 'border-l-[#007DA5]', 'Em atendimento': 'border-l-[#006184]', Pendente: 'border-l-[#E66A1F]', Concluído: 'border-l-[#318D43]' } as const;
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
      {requests.map((request) => (
        <button key={request.id} onClick={() => onSelect(request)} className={`rounded-lg border border-[#DDE6EC] border-l-[3px] bg-white p-3 text-left shadow-[0_1px_2px_rgba(15,42,61,0.03)] transition-[border-color,box-shadow,transform] hover:-translate-y-1 hover:border-brand/35 hover:shadow-[0_10px_24px_rgba(15,42,61,0.08)] sm:rounded-2xl sm:p-4 ${accent[request.status]}`}>
          <div className="flex items-start justify-between gap-3"><span className="text-sm font-bold text-brand-dark">{request.protocol}</span><StatusBadge status={request.status} /></div>
          <div className="mt-2 flex items-center gap-2 sm:mt-3"><span className="rounded-md bg-[#E9F7FA] px-2 py-0.5 text-sm font-bold text-[#075E7B] sm:rounded-lg sm:px-2.5 sm:py-1 sm:text-base">{request.room}</span><span className="text-xs font-medium text-slate-600 sm:text-sm">{request.category}</span></div>
          <p className="mt-1.5 text-xs leading-4 text-slate-600 sm:mt-2 sm:text-sm sm:leading-5">{truncate(request.description, 110)}</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 sm:mt-3 sm:gap-x-4 sm:text-xs">
            <span className="flex items-center gap-1"><CalendarDays size={13} />{formatDate(request.openedAt)}</span>
            <span className="flex items-center gap-1"><UserRound size={13} />{request.assignee ?? 'Não definido'}</span>
          </div>
        </button>
      ))}
    </div>
  );
}
