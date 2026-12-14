import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MaintenanceDataError,
  PartialWriteError,
  maintenanceService,
  type MaintenanceErrorCode,
  type TransitionPayload,
} from '../services/maintenanceService';
import type { EvidenceType, MaintenanceRequest, MaintenanceStatus, User } from '../types';

export interface ToastState { kind: 'success' | 'error'; message: string }
export interface MaintenanceLoadError { code: MaintenanceErrorCode; message: string }

function toLoadError(error: unknown): MaintenanceLoadError {
  if (error instanceof MaintenanceDataError) return { code: error.code, message: error.message };
  return { code: 'connection', message: error instanceof Error ? error.message : 'Não foi possível consultar o Microsoft Dataverse.' };
}

export const useMaintenance = () => {
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<MaintenanceLoadError | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const detailsInFlight = useRef(new Set<string>());
  const photosInFlight = useRef(new Set<string>());
  const initialLoadStarted = useRef(false);


  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    setLoadError(null);
    try {
      const user = currentUser ?? await maintenanceService.getCurrentUser();
      const data = refresh ? await maintenanceService.refresh() : await maintenanceService.list();
      setCurrentUser(user);
      setRequests(data);
      if (refresh) setToast({ kind: 'success', message: 'Dados atualizados com sucesso.' });
    } catch (error) {
      const normalized = toLoadError(error);
      setLoadError(normalized);
      if (requests.length) setToast({ kind: 'error', message: normalized.message });
    } finally {
      setLoading(false);
    }
  }, [currentUser, requests.length]);

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    void load();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const replace = useCallback((updated: MaintenanceRequest) => {
    setRequests((current) => current.map((request) => {
      if (request.id !== updated.id) return request;
      return updated;
    }));
  }, []);

  const run = async (requestId: string, successMessage: string, operation: () => Promise<MaintenanceRequest>) => {
    if (saving) return undefined;
    setSaving(true);
    try {
      const updated = await operation();
      replace(updated);
      setToast(updated.detailsState === 'error'
        ? { kind: 'error', message: updated.detailsError ?? 'A operação foi salva, mas a visualização não pôde ser atualizada.' }
        : { kind: 'success', message: successMessage });
      return updated;
    } catch (error) {
      if (error instanceof PartialWriteError && error.request) replace(error.request);
      if (error instanceof MaintenanceDataError && error.code === 'conflict') {
        try {
          replace(await maintenanceService.refreshRequest(requestId));
        } catch (refreshError) {
          console.error('[Dataverse]', { operation: 'atualizar após conflito', table: 'Maintenance Requests', step: 'leitura de recuperação', errorCode: refreshError instanceof MaintenanceDataError ? refreshError.code : undefined });
        }
      }
      setToast({ kind: 'error', message: error instanceof Error ? error.message : 'Operação indisponível.' });
      return undefined;
    } finally {
      setSaving(false);
    }
  };

  const loadDetails = useCallback(async (id: string) => {
    if (detailsInFlight.current.has(id)) return;
    const request = requests.find((item) => item.id === id);
    if (!request || request.detailsState === 'loaded' || request.detailsState === 'error') return;
    detailsInFlight.current.add(id);
    setRequests((current) => current.map((item) => item.id === id ? { ...item, detailsState: 'loading', detailsError: undefined } : item));
    try {
      const details = await maintenanceService.getDetails(request);
      setRequests((current) => current.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, activities: details.activities, photos: details.photos, detailsState: 'loaded' as const, detailsError: details.warning };
        return updated;
      }));
      if (details.warning) setToast({ kind: 'error', message: details.warning });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível carregar os detalhes.';
      setRequests((current) => current.map((item) => item.id === id ? { ...item, detailsState: 'error', detailsError: message } : item));
      setToast({ kind: 'error', message });
    } finally {
      detailsInFlight.current.delete(id);
    }
  }, [requests]);

  const loadPhoto = useCallback(async (requestId: string, photoId: string, force = false) => {
    if (photosInFlight.current.has(photoId)) return;
    const request = requests.find((item) => item.id === requestId);
    const photo = request?.photos.find((item) => item.id === photoId);
    if (!photo || (photo.url && !force)) return;
    if (!photo.fileStored) {
      setToast({ kind: 'error', message: 'Arquivo não armazenado.' });
      return;
    }
    photosInFlight.current.add(photoId);
    try {
      const url = await maintenanceService.loadEvidenceFile(photoId, photo.fileName);
      setRequests((current) => current.map((item) => item.id === requestId ? {
        ...item,
        photos: item.photos.map((entry) => entry.id === photoId ? { ...entry, url } : entry),
      } : item));
    } catch (error) {
      setToast({ kind: 'error', message: error instanceof Error ? error.message : 'Não foi possível baixar a fotografia.' });
    } finally {
      photosInFlight.current.delete(photoId);
    }
  }, [requests]);

  const requestAndUser = (id: string): { request: MaintenanceRequest; user: User } | undefined => {
    const request = requests.find((item) => item.id === id);
    if (!request || !currentUser) {
      setToast({ kind: 'error', message: 'Atualize os dados e valide sua identidade antes de continuar.' });
      return undefined;
    }
    return { request, user: currentUser };
  };

  const transition = (id: string, status: MaintenanceStatus, payload: TransitionPayload = {}) => {
    const context = requestAndUser(id);
    if (!context) return Promise.resolve(undefined);
    const messages: Record<MaintenanceStatus, string> = {
      Novo: 'Solicitação atualizada.',
      'Em atendimento': context.request.status === 'Pendente' ? 'Atendimento retomado.' : 'Atendimento iniciado.',
      Pendente: 'Solicitação marcada como pendente.',
      Concluído: 'Manutenção concluída com sucesso.',
    };
    return run(id, messages[status], () => maintenanceService.transition(context.request, status, payload, context.user));
  };

  const assignRequest = (id: string) => {
    const context = requestAndUser(id);
    if (!context) return Promise.resolve(undefined);
    return run(id, 'Você agora é o responsável por esta solicitação.', () => maintenanceService.assignRequest(context.request, context.user.id, context.user));
  };

  const saveNotes = (id: string, notes: string) => {
    const context = requestAndUser(id);
    if (!context) return Promise.resolve(undefined);
    return run(id, 'Observação registrada no histórico.', () => maintenanceService.addNote(context.request, notes, context.user));
  };

  const addPhoto = (id: string, file: File, type: EvidenceType, description: string) => {
    const context = requestAndUser(id);
    if (!context || photosInFlight.current.has(id)) return Promise.resolve(undefined);
    photosInFlight.current.add(id);
    return maintenanceService.addPhoto(id, file, type, description, context.user).then((updated) => { replace(updated); setToast({ kind: 'success', message: 'Fotografia adicionada.' }); return updated; }).catch((error: unknown) => { setToast({ kind: 'error', message: error instanceof Error ? error.message : 'Falha ao enviar fotografia.' }); return undefined; }).finally(() => photosInFlight.current.delete(id));
  };
  const removePhoto = (id: string, photoId: string) =>
    (() => {
      const context = requestAndUser(id);
      if (!context) return Promise.resolve(undefined);
      return run(id, 'Fotografia removida.', () => maintenanceService.removePhoto(id, photoId, context.user));
    })();
  const linkRelated = (id: string, relatedId: string) => {
    const context = requestAndUser(id);
    if (!context) return Promise.resolve(undefined);
    return run(id, 'Solicitações vinculadas.', () => maintenanceService.linkRelated(context.request, relatedId, context.user));
  };

  return {
    requests,
    currentUser,
    loading,
    saving,
    loadError,
    toast,
    setToast,
    refresh: () => load(true),
    loadDetails,
    loadPhoto,
    transition,
    assignRequest,
    saveNotes,
    addPhoto,
    removePhoto,
    linkRelated,
    capabilities: {
      operations: Boolean(currentUser),
      assignOthers: false,
      reopen: false,
      photos: false,
      export: false,
    },
  };
};
