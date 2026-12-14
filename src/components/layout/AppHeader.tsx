import { BedDouble, ClipboardList, History, LayoutDashboard, PanelLeftClose, PanelLeftOpen, RefreshCw } from 'lucide-react';
import type { AppPage } from '../../App';
import type { User } from '../../types';

const churchLogoUrl = `${import.meta.env.BASE_URL}logo.igreja.png`;

const pages: { id: AppPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'requests', label: 'Solicitações', icon: ClipboardList },
  { id: 'rooms', label: 'Quartos', icon: BedDouble },
  { id: 'history', label: 'Histórico', icon: History },
];

interface AppHeaderProps {
  user: User | null;
  page: AppPage;
  loading: boolean;
  collapsed: boolean;
  onToggleSidebar: () => void;
  onNavigate: (page: AppPage) => void;
  onRefresh: () => void;
}

const initials = (name?: string) => name ? name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() : '—';

export function AppHeader({ user, page, loading, collapsed, onToggleSidebar, onNavigate, onRefresh }: AppHeaderProps) {
  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-50 hidden flex-col overflow-hidden bg-[#073B5B] text-white shadow-[8px_0_30px_rgba(4,35,54,0.13)] transition-[width] duration-200 lg:flex ${collapsed ? 'w-[84px]' : 'w-[248px]'}`}>
        <div className={`flex min-h-[72px] items-center border-b border-white/10 ${collapsed ? 'justify-center px-3' : 'px-5'}`}>
          <button onClick={() => onNavigate('overview')} className="flex min-w-0 items-center gap-3 text-left" aria-label="Ir para Visão Geral" title={collapsed ? 'CTM Brasil — Manutenção' : undefined}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] p-1.5"><img src={churchLogoUrl} alt="Logo da Igreja" className="h-full w-full object-contain" /></span>
            {!collapsed && <span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#8FE8F6]">CTM Brasil</span><span className="mt-0.5 block text-[15px] font-bold leading-4 text-white">Manutenção</span></span>}
          </button>
        </div>

        <div className={`flex-1 py-6 ${collapsed ? 'px-3' : 'px-4'}`}>
          {!collapsed && <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-100/45">Navegação</p>}
          <nav className="space-y-2" aria-label="Navegação principal">
            {pages.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <button key={item.id} onClick={() => onNavigate(item.id)} title={collapsed ? item.label : undefined} className={`group relative flex min-h-12 w-full items-center rounded-[0.9rem] text-sm font-semibold transition-all ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'} ${active ? 'bg-white text-[#073B5B] shadow-[0_8px_22px_rgba(0,24,40,0.18)]' : 'text-sky-50/70 hover:bg-white/10 hover:text-white'}`}>
                  {active && <span className={`absolute rounded-full bg-[#10A7C8] ${collapsed ? '-left-3 h-7 w-1' : '-left-4 h-7 w-1'}`} />}
                  <Icon size={19} strokeWidth={active ? 2.25 : 1.8} className={active ? 'text-[#007DA5]' : 'text-sky-100/65 group-hover:text-white'} />
                  {!collapsed && item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className={`border-t border-white/10 py-4 ${collapsed ? 'flex flex-col items-center gap-3 px-2' : 'flex items-center gap-3 px-4'}`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#B0EEFC] text-xs font-extrabold text-[#07536E] ring-2 ring-white/10">{initials(user?.name)}</span>
          {!collapsed && <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-white">{user?.name ?? 'Validando acesso'}</span><span className="block truncate text-[11px] text-sky-100/50">{user?.email ?? 'Microsoft Power Apps'}</span></span>}
          <button onClick={onRefresh} disabled={loading} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sky-100/60 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50" aria-label="Atualizar dados" title="Atualizar dados"><RefreshCw size={17} className={loading ? 'animate-spin' : ''} /></button>
          <button onClick={onToggleSidebar} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sky-100/60 transition-colors hover:bg-white/10 hover:text-white" aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-[#DDE6EC]/90 bg-white/95 backdrop-blur-xl lg:hidden">
        <div className="flex min-h-14 items-center gap-2 px-2.5 sm:min-h-16 sm:gap-2.5 sm:px-4 lg:min-h-[72px] lg:px-8">
          <button onClick={() => onNavigate('overview')} className="flex shrink-0 items-center gap-2.5 lg:hidden" aria-label="Ir para Visão Geral">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#073B5B] p-1.5 shadow-[0_5px_14px_rgba(7,59,91,0.2)] sm:h-10 sm:w-10 sm:rounded-xl"><img src={churchLogoUrl} alt="Logo da Igreja" className="h-full w-full object-contain" /></span>
            <span className="text-left"><span className="block text-[8px] font-bold uppercase tracking-[0.14em] text-[#007DA5] sm:text-[9px]">CTM Brasil</span><span className="block text-[13px] font-bold leading-4 text-slate-950 sm:text-sm">Manutenção</span></span>
          </button>

          <div className="ml-auto flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#E1F8FC] text-[10px] font-extrabold text-[#07536E] sm:h-9 sm:w-9 sm:text-[11px] lg:hidden" aria-label={user ? `Usuário: ${user.name}` : 'Validando usuário'}>{initials(user?.name)}</span>
            <button onClick={onRefresh} disabled={loading} className="grid h-9 w-9 place-items-center rounded-lg border border-[#DDE6EC] bg-white text-slate-500 shadow-[0_1px_2px_rgba(15,42,61,0.03)] transition-all hover:-translate-y-px hover:border-[#B7CAD4] hover:text-[#007DA5] disabled:opacity-50 sm:h-10 sm:w-10 sm:rounded-xl" aria-label="Atualizar dados" title="Atualizar dados"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
          </div>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-[58px] grid-cols-4 border-t border-[#D8E2E8] bg-white/95 px-1 pb-1 pt-1 shadow-[0_-8px_28px_rgba(7,42,62,0.09)] backdrop-blur-xl sm:h-[68px] sm:px-1.5 sm:pt-1.5 lg:hidden" aria-label="Navegação principal móvel">
        {pages.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return <button key={item.id} onClick={() => onNavigate(item.id)} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[9px] font-semibold transition-colors sm:rounded-xl sm:text-[10px] ${active ? 'bg-[#E4F7FB] text-[#075E7B]' : 'text-slate-500 active:bg-slate-100'}`}><Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={active ? 2.4 : 1.9} /><span className="max-w-full truncate">{item.label}</span></button>;
        })}
      </nav>
    </>
  );
}
