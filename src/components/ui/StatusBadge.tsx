import type { MaintenanceStatus } from '../../types';

const styles: Record<MaintenanceStatus, string> = {
  Novo: 'bg-[#E4F9FC] text-[#05607B] ring-[#A9E8F2] before:bg-[#00A2C6]',
  'Em atendimento': 'bg-[#E9F2F7] text-[#073B5B] ring-[#C6DDE8] before:bg-[#08799E]',
  Pendente: 'bg-[#FFF6DB] text-[#995006] ring-[#FFE097] before:bg-[#E88518]',
  Concluído: 'bg-[#EBF7E8] text-[#28683A] ring-[#C7E7BD] before:bg-[#43A053]',
};

export function StatusBadge({ status }: { status: MaintenanceStatus }) {
  return <span className={`before:content-[''] inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset before:h-1 before:w-1 before:rounded-full sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px] sm:before:h-1.5 sm:before:w-1.5 ${styles[status]}`}>{status}</span>;
}
