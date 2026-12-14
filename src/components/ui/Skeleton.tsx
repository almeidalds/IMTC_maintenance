export function PageSkeleton({ label = 'Carregando dados' }: { label?: string }) {
  return (
    <div className="animate-pulse space-y-5" aria-label={label} aria-live="polite">
      <div className="h-8 w-52 rounded bg-slate-200" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => <div key={item} className="h-28 rounded-lg border border-slate-200 bg-white" />)}
      </div>
      <div className="h-80 rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}
