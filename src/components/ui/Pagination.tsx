import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export function Pagination({ page, totalPages, totalItems, onChange }: { page: number; totalPages: number; totalItems: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return <p className="text-xs text-slate-500 sm:text-sm">{totalItems} registro{totalItems === 1 ? '' : 's'}</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      <p className="text-xs text-slate-500 sm:text-sm">{totalItems} registros · Página {page} de {totalPages}</p>
      <div className="flex gap-1.5 sm:gap-2">
        <Button size="sm" icon={<ChevronLeft size={15} />} disabled={page <= 1} onClick={() => onChange(page - 1)}>Anterior</Button>
        <Button size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Próxima <ChevronRight size={15} /></Button>
      </div>
    </div>
  );
}
