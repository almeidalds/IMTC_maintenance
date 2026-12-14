import { Camera, CheckCircle2, ChevronRight, Clock3, ExternalLink, Link2, MailCheck, Play, RefreshCcw, Trash2, Upload, UserRound, Wrench, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { canTransition } from '../../services/maintenanceService';
import type { EvidenceType, MaintenanceRequest, MaintenanceStatus, User } from '../../types';
import { formatDate } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import { StatusActionModal, type TransitionPayload } from './StatusActionModal';
import { blobToDataUrl } from '../../utils/dataUrl';

interface SelectedPhoto { blob: Blob; name: string }

interface DetailsDrawerProps {
  request: MaintenanceRequest | null;
  allRequests: MaintenanceRequest[];
  currentUser: User | null;
  saving: boolean;
  readOnly: boolean;
  photosEnabled: boolean;
  reopenEnabled: boolean;
  onClose: () => void;
  onSelectRelated: (request: MaintenanceRequest) => void;
  onTransition: (id: string, status: MaintenanceStatus, payload?: TransitionPayload) => Promise<unknown>;
  onAssign: (id: string) => Promise<unknown>;
  onSaveNotes: (id: string, notes: string) => Promise<unknown>;
  onAddPhoto: (id: string, file: Blob, fileName: string, type: EvidenceType, description: string) => Promise<unknown>;
  onRemovePhoto: (id: string, photoId: string) => Promise<unknown>;
  onLinkRelated: (id: string, relatedId: string) => Promise<unknown>;
  onLoadPhoto: (requestId: string, photoId: string, force?: boolean) => Promise<void>;
}

export function DetailsDrawer({ request, allRequests, currentUser, saving, readOnly, photosEnabled, reopenEnabled, onClose, onSelectRelated, onTransition, onAssign, onSaveNotes, onAddPhoto, onRemovePhoto, onLinkRelated, onLoadPhoto }: DetailsDrawerProps) {
  const [notes, setNotes] = useState('');
  const [targetStatus, setTargetStatus] = useState<MaintenanceStatus | null>(null);
  const [photoType, setPhotoType] = useState<EvidenceType>('Antes da manutenção');
  const [photoDescription, setPhotoDescription] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<SelectedPhoto[]>([]);
  const [localPreviews, setLocalPreviews] = useState<string[]>([]);
  const [uploadStates, setUploadStates] = useState<Record<number, 'pending' | 'uploading' | 'done' | 'failed'>>({});
  const [imageStates, setImageStates] = useState<Record<string, 'loading' | 'loaded' | 'error'>>({});
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [removingPhotoId, setRemovingPhotoId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setNotes(''), [request?.id]);
  useEffect(() => setImageStates({}), [request?.id]);
  useEffect(() => {
    let active = true;
    void Promise.all(selectedFiles.map((file) => blobToDataUrl(file.blob))).then((urls) => { if (active) setLocalPreviews(urls); });
    return () => { active = false; };
  }, [selectedFiles]);
  if (!request) return null;

  const related = allRequests.filter((item) => request.relatedRequestIds.includes(item.id));
  const possibleRelated = allRequests.filter((item) => item.id !== request.id && item.room === request.room && item.categories.some((category) => request.categories.includes(category)) && item.status !== 'Concluído' && !request.relatedRequestIds.includes(item.id));

  const upload = async () => {
    for (const [index, file] of selectedFiles.entries()) {
      setUploadStates((current) => ({ ...current, [index]: 'uploading' }));
      const result = await onAddPhoto(request.id, file.blob, file.name, photoType, photoDescription);
      setUploadStates((current) => ({ ...current, [index]: result ? 'done' : 'failed' }));
      if (!result) return;
    }
    setTimeout(() => { setSelectedFiles([]); setUploadStates({}); }, 250);
    setPhotoDescription('');
    if (fileRef.current) fileRef.current.value = '';
  };

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-[#062A40]/45 backdrop-blur-[3px]" onClick={onClose} />
      <aside
        className="fixed inset-0 z-[55] flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-[0_24px_70px_rgba(7,42,62,0.24)] sm:left-1/2 sm:top-1/2 sm:h-[calc(100vh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-[1040px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[10px] sm:border sm:border-white/50 sm:max-h-[940px]"
        aria-label={`Detalhes da solicitação ${request.protocol}`}
        aria-modal="true"
        role="dialog"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-[#0A5275] bg-[#073B5B] px-3 py-3 text-white sm:px-6 sm:py-5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2"><span className="text-xs font-bold text-sky-100 sm:text-sm">{request.protocol}</span><StatusBadge status={request.status} /></div>
            <div className="mt-1.5 flex flex-col items-start gap-0.5 sm:mt-2 sm:flex-row sm:items-end sm:gap-3"><h2 className="text-xl font-bold tracking-[-0.025em] text-white sm:text-2xl">Quarto {request.room}</h2><span className="text-xs text-sky-100 sm:pb-1 sm:text-sm">{request.category}</span></div>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-sky-100/80 sm:mt-1.5 sm:gap-1.5 sm:text-xs"><Clock3 size={12} /> Solicitado em {formatDate(request.openedAt, true)}</p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-white/15 p-2.5 text-white transition-colors hover:bg-white/10" aria-label="Fechar janela"><X size={20} /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FBFCFD] px-2.5 py-3 sm:px-6 sm:py-6">
          <div className="space-y-4 sm:space-y-6">
            <section>
              <h3 className="section-title">Informações do missionário</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg border border-[#dfe5e8] bg-[#f7f9fa] p-2.5 sm:mt-3 sm:gap-4 sm:rounded-xl sm:p-4">
                <Info label="Nome" value={request.missionaryName} icon={<UserRound size={15} />} />
                <Info label="ID" value={request.missionaryId} />
                <Info label="Quarto" value={request.room} />
                <Info label="E-mail verificado" value={request.verifiedEmail} icon={<MailCheck size={15} className="text-emerald-600" />} highlight />
              </div>
            </section>

            <section>
              <h3 className="section-title">Problema</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-lg border border-[#dfe5e8] bg-white p-3 text-[13px] leading-5 text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:mt-3 sm:rounded-xl sm:p-4 sm:text-sm sm:leading-6">{request.description}</p>
            </section>

            {(related.length > 0 || possibleRelated.length > 0) && (
              <section className="rounded-lg border border-[#D9E5EA] bg-white p-3 sm:rounded-xl sm:p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800"><Link2 size={16} className="text-[#007DA5]" /> Solicitações possivelmente relacionadas</h3>
                <p className="mt-1 text-xs text-slate-500">Mesmo quarto e categoria. Nenhum registro será combinado automaticamente.</p>
                <div className="mt-3 space-y-2">
                  {[...related, ...possibleRelated].map((item) => {
                    const isLinked = request.relatedRequestIds.includes(item.id);
                    return <div key={item.id} className="flex items-center gap-2 rounded-lg border border-[#DCE6EB] bg-[#F8FAFB] p-1.5">
                      <button onClick={() => onSelectRelated(item)} className="flex min-w-0 flex-1 items-center justify-between px-1.5 py-1 text-left text-sm">
                        <span className="truncate"><strong className="text-brand-dark">{item.protocol}</strong><span className="ml-2 text-slate-600">{item.status}</span>{isLinked && <span className="ml-2 text-xs font-semibold text-sky-700">Vinculada</span>}</span><ChevronRight size={16} className="shrink-0 text-slate-400" />
                      </button>
                      {!isLinked && <Button size="sm" icon={<Link2 size={14} />} loading={saving} disabled={readOnly} onClick={() => onLinkRelated(request.id, item.id)}>Vincular</Button>}
                    </div>;
                  })}
                </div>
              </section>
            )}

            <section>
              <h3 className="section-title">Informações do atendimento</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Info label="Responsável" value={request.assignee ?? 'Não definido'} />
                <Info label="Início" value={formatDate(request.startedAt, true)} />
                {request.pendingReason && <Info label="Motivo da pendência" value={request.pendingReason} />}
                {request.completedAt && <Info label="Conclusão" value={formatDate(request.completedAt, true)} />}
              </div>
              {request.serviceDescription && <div className="mt-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900"><strong className="block text-xs uppercase tracking-wide">Serviço realizado</strong><span className="mt-1 block">{request.serviceDescription}</span></div>}
              {request.notes && <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3"><strong className="block text-xs uppercase tracking-wide text-slate-500">Observações registradas</strong><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{request.notes}</p></div>}
              <label className="mt-4 block text-sm font-medium text-slate-700">Observações:
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className="field mt-1.5 resize-none" placeholder="Adicione uma nova observação para a equipe" readOnly={readOnly || request.status === 'Concluído'} />
              </label>
              {request.status !== 'Concluído' && <Button className="mt-2 w-full sm:w-auto" size="sm" loading={saving} disabled={readOnly || !notes.trim()} onClick={async () => { const result = await onSaveNotes(request.id, notes); if (result) setNotes(''); }}>Adicionar observação</Button>}
            </section>

            <section>
              <div className="flex items-center justify-between gap-3"><h3 className="section-title">Imagens: </h3><span className="text-xs text-slate-500">{request.photos.length} arquivo{request.photos.length === 1 ? '' : 's'}</span></div>
              {request.detailsState === 'loading' ? (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3 sm:grid-cols-3 sm:gap-3">{[0, 1, 2].map((item) => <div key={item} className="aspect-[4/3] animate-pulse rounded-md bg-slate-200" />)}</div>
              ) : request.photos.length > 0 ? (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3 sm:grid-cols-3 sm:gap-3">
                  {request.photos.map((photo) => (
                    <div key={photo.id} className="group overflow-hidden rounded-md border border-slate-200 bg-white">
                      <button onClick={() => { if (photo.url && imageStates[photo.id] === 'loaded') setPreview(photo.url); else { setImageStates((current) => ({ ...current, [photo.id]: 'loading' })); void onLoadPhoto(request.id, photo.id, imageStates[photo.id] === 'error'); } }} className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-slate-100">
                        {photo.url && imageStates[photo.id] !== 'error' && <img src={photo.url} alt={photo.description ?? photo.fileName} className={`h-full w-full object-cover ${imageStates[photo.id] === 'loaded' ? '' : 'opacity-0'}`} onLoad={() => { setImageStates((current) => ({ ...current, [photo.id]: 'loaded' })); if (import.meta.env?.DEV) console.debug('[Galeria] fotografia decodificada', { photoId: photo.id }); }} onError={(event) => { setImageStates((current) => ({ ...current, [photo.id]: 'error' })); if (import.meta.env?.DEV) console.debug('[Galeria] erro no elemento img', { photoId: photo.id, src: event.currentTarget.src.startsWith('blob:') ? 'blob-url' : 'other-url' }); }} />}
                        {photo.url && !imageStates[photo.id] && <span className="absolute inset-0 animate-pulse bg-slate-200" />}
                        {!photo.fileStored ? <span className="flex flex-col items-center gap-1 px-2 text-center text-xs font-semibold text-slate-500"><Camera size={22} />Arquivo não armazenado.</span> : (imageStates[photo.id] === 'error' || !photo.url) && <span className="flex flex-col items-center gap-1 px-2 text-center text-xs font-semibold text-slate-500"><Camera size={22} />Não foi possível carregar a fotografia<span className="text-[10px] text-sky-700">Tentar novamente</span></span>}
                      </button>
                      <div className="p-2"><p className="truncate text-xs font-semibold text-slate-700">{photo.type}</p><p className="mt-0.5 truncate text-xs text-slate-500">{photo.description || photo.fileName}</p><div className="mt-2 flex items-center justify-between"><span className="text-[11px] text-slate-400">{formatDate(photo.createdAt)}</span><button disabled={readOnly || !photosEnabled || removingPhotoId !== null} onClick={() => setPendingDelete({ id: photo.id, name: photo.fileName })} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35" aria-label="Excluir fotografia" title="Excluir fotografia"><Trash2 size={14} /></button></div></div>
                    </div>
                  ))}
                </div>
              ) : <div className="mt-3 rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500"><Camera size={22} className="mx-auto mb-2 text-slate-400" />Nenhuma imagem anexada.</div>}
              <div className="mt-3 grid gap-2 rounded-xl border border-[#dfe5e8] bg-[#f7f9fa] p-3 sm:grid-cols-[1fr_1fr_auto]">
                <select className="field" value={photoType} onChange={(event) => setPhotoType(event.target.value as EvidenceType)}><option>Antes da manutenção</option><option>Durante a manutenção</option><option>Depois da manutenção</option><option>Outros</option></select>
                <input className="field" value={photoDescription} onChange={(event) => setPhotoDescription(event.target.value)} placeholder="Descrição opcional" />
                <Button icon={<Upload size={16} />} loading={Object.values(uploadStates).some((state) => state === 'uploading')} disabled={readOnly || !photosEnabled || Object.values(uploadStates).some((state) => state === 'uploading')} onClick={() => selectedFiles.length ? void upload() : fileRef.current?.click()}>{selectedFiles.length ? `Enviar ${selectedFiles.length} foto(s)` : 'Adicionar'}</Button>
                {selectedFiles.length > 0 && <div className="col-span-full flex flex-wrap gap-2">{selectedFiles.map((file, index) => <div key={`${file.name}-${index}`} className="relative flex w-full min-w-0 items-center gap-2 rounded border bg-white p-2 text-[11px] sm:w-auto sm:text-xs"><img src={localPreviews[index]} alt={`Prévia de ${file.name}`} className="h-10 w-10 shrink-0 rounded object-cover sm:h-12 sm:w-12" />{uploadStates[index] === 'uploading' && <div className="absolute inset-2 flex flex-col items-center justify-center rounded bg-slate-900/65 text-[10px] font-semibold text-white"><span className="mb-1 h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />Enviando fotografia...</div>}<span className="min-w-0 flex-1 break-words">{file.name} · {(file.blob.size / 1024 / 1024).toFixed(2)} MB · {uploadStates[index] === 'done' ? 'Concluída' : uploadStates[index] === 'failed' ? 'Falhou' : 'Aguardando'}</span>{uploadStates[index] !== 'uploading' && <button className="h-8 w-8 shrink-0 rounded-lg text-base sm:h-9 sm:w-9 sm:text-lg" onClick={() => setSelectedFiles((items) => items.filter((_, itemIndex) => itemIndex !== index))} aria-label="Remover da seleção">×</button>}</div>)}</div>}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple className="hidden" onChange={(event) => {
                  const selected = Array.from(event.target.files ?? []).flatMap((file) => file instanceof Blob ? [{ blob: file, name: file.name }] : []);
                  setSelectedFiles((current) => [...current, ...selected]);
                }} />
              </div>
            </section>

            <section>
              <h3 className="section-title">Histórico: </h3>
              {request.detailsState === 'loading' && <p className="mt-3 text-sm text-slate-500">Carregando histórico do Dataverse…</p>}
              {request.detailsError && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{request.detailsError}</p>}
              <ol className="mt-4 space-y-0">
                {[...request.activities].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).map((event, index) => (
                  <li key={event.id} className="relative flex gap-3 pb-5"><span className="relative z-10 mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-brand bg-white" />{index < request.activities.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-slate-200" />}<div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{event.type}</p><p className="mt-0.5 text-sm text-slate-600">{event.description || 'Sem descrição'}</p>{(event.previousStatus || event.newStatus) && <p className="mt-1 text-xs font-medium text-slate-500">{event.previousStatus && event.newStatus ? `${event.previousStatus} → ${event.newStatus}` : event.newStatus ?? event.previousStatus}</p>}<p className="mt-1 text-xs text-slate-400">{formatDate(event.timestamp, true)} · {event.performedBy || 'Responsável não informado'}</p></div></li>
                ))}
              </ol>
            </section>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[#DCE5EA] bg-white px-3 py-3 [&>button]:flex-1 sm:px-6 sm:py-4 sm:[&>button]:flex-none">
          <span className="mr-auto hidden self-center text-xs font-medium text-slate-400 sm:block">{currentUser ? `Operando como ${currentUser.name}` : 'Identidade não validada'}</span>
          {currentUser && request.status !== 'Novo' && request.status !== 'Concluído' && request.assigneeId !== currentUser.id && <Button icon={<UserRound size={16} />} loading={saving} disabled={readOnly} onClick={() => onAssign(request.id)}>Assumir atendimento</Button>}
          {request.status === 'Novo' && <Button variant="primary" icon={<Play size={16} />} disabled={readOnly || !canTransition(request.status, 'Em atendimento')} onClick={() => setTargetStatus('Em atendimento')}>Iniciar atendimento</Button>}
          {request.status === 'Em atendimento' && <><Button icon={<Clock3 size={16} />} disabled={readOnly || !canTransition(request.status, 'Pendente')} onClick={() => setTargetStatus('Pendente')}>Marcar pendente</Button><Button variant="primary" icon={<CheckCircle2 size={16} />} disabled={readOnly || !canTransition(request.status, 'Concluído')} onClick={() => setTargetStatus('Concluído')}>Concluir</Button></>}
          {request.status === 'Pendente' && <Button variant="primary" icon={<RefreshCcw size={16} />} disabled={readOnly || !canTransition(request.status, 'Em atendimento')} onClick={() => setTargetStatus('Em atendimento')}>Retomar atendimento</Button>}
          {request.status === 'Concluído' && <Button icon={<Wrench size={16} />} disabled={!reopenEnabled} title="A reabertura exige controle administrativo no Dataverse" onClick={() => setTargetStatus('Em atendimento')}>Reabrir solicitação</Button>}
        </div>
      </aside>

      <StatusActionModal request={request} currentUser={currentUser} targetStatus={targetStatus ?? 'Novo'} open={targetStatus !== null} saving={saving} onClose={() => setTargetStatus(null)} onConfirm={(payload) => onTransition(request.id, targetStatus!, payload)} />
      <Modal open={!!pendingDelete} title="Excluir fotografia?" description="Esta fotografia será removida permanentemente do chamado. Esta ação não poderá ser desfeita." onClose={() => { if (!removingPhotoId) setPendingDelete(null); }} footer={<><Button size="sm" disabled={!!removingPhotoId} onClick={() => setPendingDelete(null)}>Cancelar</Button><Button size="sm" variant="danger" loading={!!removingPhotoId} disabled={!pendingDelete} onClick={async () => { if (!pendingDelete) return; setRemovingPhotoId(pendingDelete.id); const result = await onRemovePhoto(request.id, pendingDelete.id); setRemovingPhotoId(null); if (result) setPendingDelete(null); }}>Excluir fotografia</Button></>}><p className="text-sm text-slate-600">{pendingDelete?.name}</p></Modal>
      <Modal open={!!preview} title="Fotografia da manutenção" onClose={() => setPreview(null)}><img src={preview ?? ''} alt="Fotografia ampliada" className="max-h-[65vh] w-full rounded-md object-contain" /></Modal>
    </>,
    document.body,
  );
}

function Info({ label, value, icon, highlight = false }: { label: string; value: string; icon?: React.ReactNode; highlight?: boolean }) {
  return <div><p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:gap-1.5 sm:text-xs">{icon}{label}</p><p className={`mt-0.5 break-words text-[13px] sm:mt-1 sm:text-sm ${highlight ? 'font-semibold text-emerald-800' : 'text-slate-800'}`}>{value}</p></div>;
}
