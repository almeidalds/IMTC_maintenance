import { getContext } from '@microsoft/power-apps/app';
import type { IOperationResult } from '@microsoft/power-apps/data';
import type { IGetAllOptions } from '../generated/models/CommonModels';
import type { Imtcbra_maintenanceevidences, Imtcbra_maintenanceevidencesBase } from '../generated/models/Imtcbra_maintenanceevidencesModel';
import type { Imtcbra_maintenancehistories, Imtcbra_maintenancehistoriesBase } from '../generated/models/Imtcbra_maintenancehistoriesModel';
import type { Imtcbra_maintenancerequests, Imtcbra_maintenancerequestsBase } from '../generated/models/Imtcbra_maintenancerequestsModel';
import type { Systemusers } from '../generated/models/SystemusersModel';
import { Imtcbra_maintenanceevidencesService } from '../generated/services/Imtcbra_maintenanceevidencesService';
import { Imtcbra_maintenancehistoriesService } from '../generated/services/Imtcbra_maintenancehistoriesService';
import { Imtcbra_maintenancerequestsService } from '../generated/services/Imtcbra_maintenancerequestsService';
import { SystemusersService } from '../generated/services/SystemusersService';
import type { Activity, EvidenceType, MaintenanceRequest, MaintenanceStatus, PhotoEvidence, User } from '../types';
import { blobToDataUrl } from '../utils/dataUrl';
import { activityTypeChoice, evidenceTypeChoice, historyNewStatusChoice, historyPreviousStatusChoice, mapActivityType, mapCategories, mapEvidenceType, mapOptionalHistoryStatus, mapRequestSource, mapRequestStatus, requestStatusChoice } from './dataverseMappings';
import { IdentityResolutionError, resolveDataverseIdentity, type PowerAppsIdentityContext } from './userIdentity';

export type MaintenanceErrorCode = 'context-unavailable' | 'user-not-found' | 'user-disabled' | 'identity' | 'permission' | 'connection' | 'mapping' | 'readonly' | 'validation' | 'conflict' | 'notfound' | 'partial';

export class MaintenanceDataError extends Error {
  constructor(public readonly code: MaintenanceErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'MaintenanceDataError';
  }
}

export class PartialWriteError extends MaintenanceDataError {
  constructor(message: string, public readonly request?: MaintenanceRequest, options?: ErrorOptions) {
    super('partial', message, options);
    this.name = 'PartialWriteError';
  }
}

type DataverseUserRef = { systemuserid?: string; fullname?: string };
type RequestRow = Omit<Imtcbra_maintenancerequests, 'imtcbra_assignedto' | 'imtcbra_relatedrequest'> & {
  imtcbra_assignedto?: DataverseUserRef;
  imtcbra_AssignedTo?: DataverseUserRef;
  imtcbra_assignedtoname?: string;
  imtcbra_relatedrequest?: Pick<Imtcbra_maintenancerequests, 'imtcbra_maintenancerequestid'>;
  imtcbra_RelatedRequest?: Pick<Imtcbra_maintenancerequests, 'imtcbra_maintenancerequestid'>;
};
type HistoryRow = Omit<Imtcbra_maintenancehistories, 'imtcbra_performedby' | 'imtcbra_previousstatus' | 'imtcbra_newstatus'> & {
  imtcbra_performedby?: DataverseUserRef | null;
  imtcbra_PerformedBy?: DataverseUserRef | null;
  imtcbra_performedbyname?: string | null;
  imtcbra_previousstatus?: Imtcbra_maintenancehistories['imtcbra_previousstatus'] | null;
  imtcbra_newstatus?: Imtcbra_maintenancehistories['imtcbra_newstatus'] | null;
  imtcbra_previousstatusname?: string | null;
  imtcbra_newstatusname?: string | null;
};
type EvidenceRow = Omit<Imtcbra_maintenanceevidences, 'createdby'> & { createdby?: DataverseUserRef; createdbyname?: string };
type RequestUpdate = Partial<Omit<Imtcbra_maintenancerequestsBase, 'imtcbra_maintenancerequestid'>>;

export interface TransitionPayload {
  assigneeId?: string;
  assignee?: string;
  pendingReason?: string;
  serviceDescription?: string;
  notes?: string;
  justification?: string;
}

interface HistoryInput {
  requestId: string;
  activity: string;
  description?: string;
  actorId: string;
  previousStatus?: MaintenanceStatus;
  newStatus?: MaintenanceStatus;
  previousAssigneeId?: string;
  newAssigneeId?: string;
}

export interface RequestDetails { activities: Activity[]; photos: PhotoEvidence[]; warning?: string }

const REQUEST_SELECT = [
  'imtcbra_maintenancerequestid', 'imtcbra_protocol', 'imtcbra_missionaryname', 'imtcbra_missionaryid',
  'imtcbra_verifiedemail', 'imtcbra_roomnumber', 'imtcbra_category', 'imtcbra_description',
  'imtcbra_requeststatus', 'imtcbra_submittedat', 'imtcbra_startedat', 'imtcbra_completedat',
  'imtcbra_pendingreason', 'imtcbra_serviceperformed', 'imtcbra_internalnotes', 'imtcbra_source',
  'modifiedon', 'versionnumber',
];
const REQUEST_EXPAND = [
  'imtcbra_AssignedTo($select=systemuserid,fullname)',
  'imtcbra_RelatedRequest($select=imtcbra_maintenancerequestid)',
];
const HISTORY_SELECT = ['imtcbra_maintenancehistoryid', 'imtcbra_activityname', 'imtcbra_activitytype', 'imtcbra_previousstatus', 'imtcbra_newstatus', 'imtcbra_description', 'createdon'];
const EVIDENCE_SELECT = ['imtcbra_maintenanceevidenceid', 'imtcbra_evidencename', 'imtcbra_evidencetype', 'imtcbra_description', 'imtcbra_photograph_name', 'createdon'];

function cleanGuid(value: string): string { return value.replace(/[{}]/g, '').trim(); }
function userBind(id: string): string { return `/systemusers(${cleanGuid(id)})`; }
function requestBind(id: string): string { return `/imtcbra_maintenancerequests(${cleanGuid(id)})`; }

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const record = error as Record<string, unknown>;
  const response = record.response && typeof record.response === 'object' ? record.response as Record<string, unknown> : undefined;
  const value = record.status ?? record.statusCode ?? record.httpStatusCode ?? response?.status;
  return typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : undefined;
}

function operationError(error: unknown, fallback: string): MaintenanceDataError {
  const status = errorStatus(error);
  if (status === 401) return new MaintenanceDataError('context-unavailable', 'Não foi possível validar a sessão do Power Apps.', { cause: error });
  if (status === 403) return new MaintenanceDataError('permission', 'Seu usuário não possui permissão para realizar esta operação.', { cause: error });
  if (status === 404) return new MaintenanceDataError('notfound', 'A solicitação não foi encontrada no Dataverse.', { cause: error });
  if (status === 409 || status === 412) return new MaintenanceDataError('conflict', 'A solicitação foi alterada por outro usuário. Atualize os dados antes de tentar novamente.', { cause: error });
  return new MaintenanceDataError('connection', fallback, { cause: error });
}

function logDataverseIssue(operation: string, table: string, step: string, error: unknown, result?: unknown): void {
  const code = errorStatus(error);
  console.error('[Dataverse]', {
    operation,
    table,
    step,
    errorCode: code,
    result: result === undefined ? undefined : typeof result === 'object' && result !== null ? 'returned' : String(result),
  });
}

function requireResult<T>(result: IOperationResult<T>, fallback: string): T {
  if (!result.success) throw operationError(result.error, fallback);
  return result.data;
}

async function fetchAllPages<T>(fetchPage: (options: IGetAllOptions) => Promise<IOperationResult<T[]>>, options: Omit<IGetAllOptions, 'skipToken'>, fallback: string): Promise<T[]> {
  const records: T[] = [];
  let skipToken: string | undefined;
  do {
    const result = await fetchPage({ ...options, maxPageSize: 250, skipToken });
    records.push(...requireResult(result, fallback));
    skipToken = result.skipToken;
  } while (skipToken);
  return records;
}

function userRef(row: RequestRow): DataverseUserRef | undefined { return row.imtcbra_assignedto ?? row.imtcbra_AssignedTo; }

function mapRequest(row: RequestRow): MaintenanceRequest {
  try {
    const categories = mapCategories(row.imtcbra_category, row.imtcbra_categoryname);
    const assignedUser = userRef(row);
    const relatedRequest = row.imtcbra_relatedrequest ?? row.imtcbra_RelatedRequest;
    return {
      id: row.imtcbra_maintenancerequestid,
      protocol: row.imtcbra_protocol,
      missionaryName: row.imtcbra_missionaryname,
      missionaryId: row.imtcbra_missionaryid,
      verifiedEmail: row.imtcbra_verifiedemail,
      room: row.imtcbra_roomnumber,
      category: categories.join(' · ') || 'Não informada',
      categories,
      description: row.imtcbra_description,
      status: mapRequestStatus(row.imtcbra_requeststatus, row.imtcbra_requeststatusname),
      assigneeId: row._imtcbra_assignedto_value ?? assignedUser?.systemuserid,
      assignee: assignedUser?.fullname ?? row.imtcbra_assignedtoname,
      openedAt: row.imtcbra_submittedat,
      startedAt: row.imtcbra_startedat,
      completedAt: row.imtcbra_completedat,
      pendingReason: row.imtcbra_pendingreason,
      serviceDescription: row.imtcbra_serviceperformed,
      notes: row.imtcbra_internalnotes,
      source: mapRequestSource(row.imtcbra_source, row.imtcbra_sourcename),
      modifiedAt: row.modifiedon,
      versionNumber: row.versionnumber,
      relatedRequestIds: row._imtcbra_relatedrequest_value ? [row._imtcbra_relatedrequest_value] : relatedRequest?.imtcbra_maintenancerequestid ? [relatedRequest.imtcbra_maintenancerequestid] : [],
      photos: [], activities: [], detailsState: 'idle',
    };
  } catch (error) {
    throw new MaintenanceDataError('mapping', `Não foi possível interpretar a solicitação ${row.imtcbra_protocol || row.imtcbra_maintenancerequestid}.`, { cause: error });
  }
}

function mapActivity(row: HistoryRow, request: MaintenanceRequest): Activity {
  const performed = row.imtcbra_performedby ?? row.imtcbra_PerformedBy;
  let previousStatus: MaintenanceStatus | null = null;
  let newStatus: MaintenanceStatus | null = null;
  try {
    previousStatus = mapOptionalHistoryStatus(row.imtcbra_previousstatus, row.imtcbra_previousstatusname);
  } catch (error) {
    logDataverseIssue('carregar histórico', 'Maintenance History', 'mapeamento de Previous Status', error);
  }
  try {
    newStatus = mapOptionalHistoryStatus(row.imtcbra_newstatus, row.imtcbra_newstatusname);
  } catch (error) {
    logDataverseIssue('carregar histórico', 'Maintenance History', 'mapeamento de New Status', error);
  }
  return {
    id: row.imtcbra_maintenancehistoryid,
    requestId: request.id,
    type: mapActivityType(row.imtcbra_activitytype, row.imtcbra_activitytypename),
    previousStatus,
    newStatus,
    description: row.imtcbra_description ?? row.imtcbra_activityname ?? 'Sem descrição',
    timestamp: row.createdon ?? '',
    performedBy: performed?.fullname ?? row.imtcbra_performedbyname ?? (request.source === 'Google Forms' || row.imtcbra_activitytype === 583150000 ? 'Sistema — Power Automate' : 'Responsável não informado'),
  };
}

function mapEvidence(row: EvidenceRow, requestId: string): PhotoEvidence {
  return {
    id: row.imtcbra_maintenanceevidenceid, requestId, url: '',
    fileName: row.imtcbra_photograph_name ?? row.imtcbra_evidencename,
    fileStored: Boolean(row.imtcbra_photograph_name),
    type: mapEvidenceType(row.imtcbra_evidencetype, row.imtcbra_evidencetypename),
    description: row.imtcbra_description, createdAt: row.createdon ?? '',
    createdBy: row.createdby?.fullname ?? row.createdbyname ?? 'Registro automático',
  };
}

function mimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  if (extension === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function required(value: string | undefined, message: string): string {
  const normalized = value?.trim();
  if (!normalized) throw new MaintenanceDataError('validation', message);
  return normalized;
}

function appendNote(previous: string | undefined, note: string, actor: User): string {
  const timestamp = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  return [previous?.trim(), `[${timestamp}] ${actor.name}: ${note.trim()}`].filter(Boolean).join('\n\n');
}

export function canTransition(from: MaintenanceStatus, to: MaintenanceStatus, isAdmin = false): boolean {
  return (from === 'Novo' && to === 'Em atendimento')
    || (from === 'Em atendimento' && to === 'Pendente')
    || (from === 'Pendente' && to === 'Em atendimento')
    || (from === 'Em atendimento' && to === 'Concluído')
    || (isAdmin && from === 'Concluído' && to === 'Em atendimento');
}

function validateTransition(from: MaintenanceStatus, to: MaintenanceStatus): void {
  if (!canTransition(from, to)) throw new MaintenanceDataError('validation', `A transição de “${from}” para “${to}” não é permitida.`);
}

async function list(): Promise<MaintenanceRequest[]> {
  const rows = await fetchAllPages<RequestRow>(
    (options) => Imtcbra_maintenancerequestsService.getAll<RequestRow>(options),
    { select: REQUEST_SELECT, expand: REQUEST_EXPAND, orderBy: ['imtcbra_submittedat desc'] },
    'Não foi possível consultar as solicitações no Dataverse.',
  );
  return rows.map(mapRequest);
}

async function refreshRequest(id: string): Promise<MaintenanceRequest> {
  const result = await Imtcbra_maintenancerequestsService.get<RequestRow>(cleanGuid(id), { select: REQUEST_SELECT, expand: REQUEST_EXPAND });
  return mapRequest(requireResult(result, 'Não foi possível atualizar a solicitação pelo Dataverse.'));
}

async function getDetails(request: MaintenanceRequest): Promise<RequestDetails> {
  const requestFilter = `_imtcbra_maintenancerequest_value eq ${cleanGuid(request.id)}`;
  const historyPromise = fetchAllPages<HistoryRow>(
    (options) => Imtcbra_maintenancehistoriesService.getAll<HistoryRow>(options),
    { select: HISTORY_SELECT, expand: ['imtcbra_PerformedBy($select=systemuserid,fullname)'], filter: requestFilter, orderBy: ['createdon desc'] },
    'Não foi possível consultar o histórico da solicitação.',
  );
  const evidencePromise = fetchAllPages<EvidenceRow>(
    (options) => Imtcbra_maintenanceevidencesService.getAll<EvidenceRow>(options),
    { select: EVIDENCE_SELECT, expand: ['createdby($select=systemuserid,fullname)'], filter: requestFilter, orderBy: ['createdon desc'] },
    'Não foi possível consultar as evidências da solicitação.',
  );
  const [historyResult, evidenceResult] = await Promise.allSettled([historyPromise, evidencePromise]);
  if (historyResult.status === 'rejected' && evidenceResult.status === 'rejected') throw historyResult.reason;
  const warnings: string[] = [];
  if (historyResult.status === 'rejected') warnings.push('Histórico indisponível.');
  if (evidenceResult.status === 'rejected') warnings.push('Evidências indisponíveis.');
  const activityWarnings: string[] = [];
  const activities = historyResult.status === 'fulfilled' ? historyResult.value.flatMap((row) => {
    try {
      return [mapActivity(row, request)];
    } catch (error) {
      activityWarnings.push('Uma atividade do histórico não pôde ser interpretada.');
      logDataverseIssue('carregar histórico', 'Maintenance History', 'mapeamento de atividade', error);
      return [];
    }
  }) : [];
  const photos = evidenceResult.status === 'fulfilled' ? evidenceResult.value.map((row) => mapEvidence(row, request.id)) : [];
  const downloads = await Promise.allSettled(photos.filter((photo) => photo.fileStored).map(async (photo) => ({ id: photo.id, url: await downloadEvidenceFile(photo.id, photo.fileName) })));
  const urls = new Map(downloads.flatMap((result) => result.status === 'fulfilled' ? [[result.value.id, result.value.url] as const] : []));
  const downloadWarnings = downloads.some((result) => result.status === 'rejected') ? ['Uma fotografia não pôde ser carregada.'] : [];
  return {
    activities,
    photos: photos.map((photo) => ({ ...photo, url: urls.get(photo.id) ?? '' })),
    warning: [...warnings, ...activityWarnings, ...downloadWarnings].length ? [...warnings, ...activityWarnings, ...downloadWarnings].join(' ') : undefined,
  };
}

async function downloadEvidenceFile(evidenceId: string, fileName: string): Promise<string> {
  const result = await Imtcbra_maintenanceevidencesService.downloadFile(evidenceId, 'imtcbra_photograph');
  const payload = requireResult(result, 'Não foi possível baixar a fotografia.');
  const raw = normalizeFileBytes(payload);
  const detectedMime = detectImageMime(raw) ?? mimeType(result.fileName ?? fileName);
  const signatureValid = Boolean(detectImageMime(raw));
  if (import.meta.env?.DEV) console.debug('[Dataverse] download de fotografia', { evidenceId, runtimeType: Object.prototype.toString.call(payload), bytes: raw.byteLength, mimeType: detectedMime, signatureValid });
  if (!raw.byteLength || !signatureValid) throw new MaintenanceDataError('mapping', 'O conteúdo retornado para esta fotografia é inválido ou está vazio.');
  const blob = new Blob([raw.slice().buffer as ArrayBuffer], { type: detectedMime });
  if (import.meta.env?.DEV) console.debug('[Dataverse] Blob de fotografia criado', { evidenceId, size: blob.size, type: blob.type });
  return blobToDataUrl(blob);
}

function normalizeFileBytes(payload: unknown): Uint8Array {
  const value = payload && typeof payload === 'object' && 'data' in payload ? (payload as { data: unknown }).data : payload;
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value as number[]);
  if (typeof value === 'string') {
    const normalized = value.replace(/^data:[^;]+;base64,/, '');
    const binary = atob(normalized);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
  throw new MaintenanceDataError('mapping', 'O Dataverse retornou um formato de arquivo não suportado.');
}

function detectImageMime(bytes: Uint8Array): string | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  return undefined;
}

async function hydrate(id: string): Promise<MaintenanceRequest> {
  const request = await refreshRequest(id);
  const details = await getDetails(request);
  return { ...request, activities: details.activities, photos: details.photos, detailsState: 'loaded', detailsError: details.warning };
}

async function refreshAfterWrite(id: string, previous: MaintenanceRequest): Promise<MaintenanceRequest> {
  let request: MaintenanceRequest;
  try {
    request = await refreshRequest(id);
  } catch (singleReadError) {
    try {
      const refreshed = await list();
      const match = refreshed.find((item) => cleanGuid(item.id) === cleanGuid(id));
      if (!match) throw new Error('A solicitação atualizada não foi encontrada na listagem.');
      request = match;
    } catch (listReadError) {
      throw new MaintenanceDataError(
        'connection',
        'Os dados foram salvos no Dataverse, mas a interface não pôde ser atualizada. Use a ação “Atualizar” antes de continuar.',
        { cause: listReadError instanceof Error ? listReadError : singleReadError },
      );
    }
  }

  try {
    const details = await getDetails(request);
    return {
      ...request,
      activities: details.activities,
      photos: details.photos,
      detailsState: 'loaded',
      detailsError: details.warning,
    };
  } catch (error) {
    logDataverseIssue('atualizar interface após gravação', 'Maintenance History/Evidences', 'leitura dos detalhes', error);
    // A solicitação principal já foi relida com sucesso. Uma falha de permissão,
    // mapeamento ou conexão nos dados auxiliares não deve desfazer a atualização
    // visual do status, dos indicadores e dos cards.
    return {
      ...request,
      activities: previous.activities,
      photos: previous.photos,
      detailsState: 'error',
      detailsError: 'A solicitação foi atualizada, mas o histórico e as evidências não puderam ser recarregados agora.',
    };
  }
}

function assertUnchanged(expected: MaintenanceRequest, current: MaintenanceRequest): void {
  const versionChanged = expected.versionNumber !== undefined && current.versionNumber !== undefined && expected.versionNumber !== current.versionNumber;
  const modifiedChanged = expected.versionNumber === undefined && Boolean(expected.modifiedAt && current.modifiedAt && expected.modifiedAt !== current.modifiedAt);
  if (versionChanged || modifiedChanged) throw new MaintenanceDataError('conflict', 'Esta solicitação foi alterada desde que você abriu o painel. Atualize e revise os dados antes de tentar novamente.');
}

async function preflight(expected: MaintenanceRequest): Promise<MaintenanceRequest> {
  const current = await refreshRequest(expected.id);
  assertUnchanged(expected, current);
  return current;
}

async function createHistoryEntry(input: HistoryInput): Promise<void> {
  const record: Omit<Imtcbra_maintenancehistoriesBase, 'imtcbra_maintenancehistoryid'> = {
    imtcbra_activityname: input.activity,
    imtcbra_activitytype: activityTypeChoice(input.activity),
    'imtcbra_MaintenanceRequest@odata.bind': requestBind(input.requestId),
    'imtcbra_PerformedBy@odata.bind': userBind(input.actorId),
    statecode: 0,
  };
  if (input.description) record.imtcbra_description = input.description;
  if (input.previousStatus) record.imtcbra_previousstatus = historyPreviousStatusChoice(input.previousStatus);
  if (input.newStatus) record.imtcbra_newstatus = historyNewStatusChoice(input.newStatus);
  if (input.previousAssigneeId) record['imtcbra_PreviousAssignedTo@odata.bind'] = userBind(input.previousAssigneeId);
  if (input.newAssigneeId) record['imtcbra_NewAssignedTo@odata.bind'] = userBind(input.newAssigneeId);
  const result = await Imtcbra_maintenancehistoriesService.create(record);
  const created = requireResult(result, 'A solicitação foi atualizada, mas não foi possível registrar o histórico.');
  if (!created?.imtcbra_maintenancehistoryid) {
    logDataverseIssue('criar histórico', 'Maintenance History', 'confirmação do registro criado', result);
    throw new MaintenanceDataError('partial', 'O Dataverse não confirmou o identificador do registro de histórico criado.');
  }
}

async function updateAndRecord(current: MaintenanceRequest, fields: RequestUpdate, history: HistoryInput): Promise<MaintenanceRequest> {
  const updateResult = await Imtcbra_maintenancerequestsService.update(cleanGuid(current.id), fields);
  try {
    requireResult(updateResult, 'Não foi possível atualizar a solicitação no Dataverse.');
  } catch (error) {
    logDataverseIssue(history.activity, 'Maintenance Requests', 'gravação da solicitação', error, updateResult);
    throw error;
  }
  try {
    await createHistoryEntry(history);
  } catch (error) {
    logDataverseIssue(history.activity, 'Maintenance History', 'gravação do histórico após atualização', error);
    let actual: MaintenanceRequest | undefined;
    try {
      actual = await hydrate(current.id);
    } catch (reloadError) {
      logDataverseIssue(history.activity, 'Maintenance Requests/Maintenance History', 'recarga após falha parcial', reloadError);
    }
    throw new PartialWriteError('A solicitação foi atualizada, mas o histórico não foi registrado. Os dados reais foram recarregados; não repita a operação. Encaminhe a inconsistência para revisão.', actual, { cause: error });
  }
  return refreshAfterWrite(current.id, current);
}

async function transition(expected: MaintenanceRequest, status: MaintenanceStatus, payload: TransitionPayload, actor: User): Promise<MaintenanceRequest> {
  const current = await preflight(expected);
  validateTransition(current.status, status);
  const now = new Date().toISOString();

  if (current.status === 'Novo' && status === 'Em atendimento') {
    const assigneeId = required(payload.assigneeId, 'Selecione o funcionário responsável pelo atendimento.');
    if (cleanGuid(assigneeId) !== cleanGuid(actor.id)) throw new MaintenanceDataError('permission', 'A atribuição a terceiros permanece indisponível até existir uma lista confiável de operadores autorizados.');
    return updateAndRecord(current, {
      imtcbra_requeststatus: requestStatusChoice(status),
      'imtcbra_AssignedTo@odata.bind': userBind(assigneeId),
      ...(!current.startedAt ? { imtcbra_startedat: now } : {}),
    }, {
      requestId: current.id, activity: 'Atendimento iniciado', description: 'Atendimento iniciado', actorId: actor.id,
      previousStatus: current.status, newStatus: status, newAssigneeId: assigneeId,
    });
  }

  if (current.status === 'Em atendimento' && status === 'Pendente') {
    const reason = required(payload.pendingReason, 'Informe o motivo da pendência.');
    const additional = payload.notes?.trim();
    return updateAndRecord(current, {
      imtcbra_requeststatus: requestStatusChoice(status), imtcbra_pendingreason: reason,
      ...(additional ? { imtcbra_internalnotes: appendNote(current.notes, additional, actor) } : {}),
    }, {
      requestId: current.id, activity: 'Solicitação pendente',
      description: additional ? `${reason}\n\nObservação: ${additional}` : reason,
      actorId: actor.id, previousStatus: current.status, newStatus: status,
    });
  }

  if (current.status === 'Pendente' && status === 'Em atendimento') {
    const previousReason = current.pendingReason?.trim() || 'Motivo da pendência não informado.';
    const resumeResult = await Imtcbra_maintenancerequestsService.update(cleanGuid(current.id), { imtcbra_requeststatus: requestStatusChoice(status) });
    try {
      requireResult(resumeResult, 'Não foi possível retomar o atendimento no Dataverse.');
    } catch (error) {
      logDataverseIssue('Atendimento retomado', 'Maintenance Requests', 'gravação da retomada', error, resumeResult);
      throw error;
    }
    try {
      await createHistoryEntry({
        requestId: current.id, activity: 'Atendimento retomado',
        description: `Atendimento retomado. Motivo anterior da pendência: ${previousReason}`,
        actorId: actor.id, previousStatus: current.status, newStatus: status,
      });
    } catch (error) {
      let actual: MaintenanceRequest | undefined;
      try {
        actual = await hydrate(current.id);
      } catch (reloadError) {
        logDataverseIssue('Atendimento retomado', 'Maintenance Requests/Maintenance History', 'recarga após falha parcial', reloadError);
      }
      throw new PartialWriteError('O atendimento foi retomado, mas o histórico não foi registrado. O motivo da pendência foi preservado; não repita a operação e encaminhe a inconsistência para revisão.', actual, { cause: error });
    }
    try {
      const clearPendingReason = { imtcbra_pendingreason: null } as unknown as RequestUpdate;
      const clearResult = await Imtcbra_maintenancerequestsService.update(cleanGuid(current.id), clearPendingReason);
      requireResult(clearResult, 'O atendimento e o histórico foram atualizados, mas o motivo anterior não pôde ser limpo.');
    } catch (error) {
      logDataverseIssue('Atendimento retomado', 'Maintenance Requests', 'limpeza do motivo da pendência', error);
      let actual: MaintenanceRequest | undefined;
      try {
        actual = await hydrate(current.id);
      } catch (reloadError) {
        logDataverseIssue('Atendimento retomado', 'Maintenance Requests/Maintenance History', 'recarga após falha parcial', reloadError);
      }
      throw new PartialWriteError('O atendimento foi retomado e o histórico foi registrado, mas o campo de pendência não foi limpo. Os dados foram recarregados para revisão.', actual, { cause: error });
    }
    return refreshAfterWrite(current.id, current);
  }

  if (current.status === 'Em atendimento' && status === 'Concluído') {
    const service = required(payload.serviceDescription, 'Informe a descrição do serviço realizado.');
    const finalNotes = payload.notes?.trim();
    return updateAndRecord(current, {
      imtcbra_requeststatus: requestStatusChoice(status), imtcbra_serviceperformed: service,
      imtcbra_completedat: now, 'imtcbra_CompletedBy@odata.bind': userBind(actor.id),
      ...(finalNotes ? { imtcbra_internalnotes: appendNote(current.notes, finalNotes, actor) } : {}),
    }, {
      requestId: current.id, activity: 'Manutenção concluída',
      description: finalNotes ? `${service}\n\nObservações finais: ${finalNotes}` : service,
      actorId: actor.id, previousStatus: current.status, newStatus: status,
    });
  }
  throw new MaintenanceDataError('validation', 'A transição solicitada não possui uma operação configurada.');
}

async function assignRequest(expected: MaintenanceRequest, assigneeId: string, actor: User): Promise<MaintenanceRequest> {
  const current = await preflight(expected);
  if (current.status === 'Concluído') throw new MaintenanceDataError('validation', 'Não é possível alterar o responsável de uma solicitação concluída.');
  if (cleanGuid(assigneeId) !== cleanGuid(actor.id)) throw new MaintenanceDataError('permission', 'A atribuição a terceiros permanece indisponível até existir uma lista confiável de operadores autorizados.');
  if (current.assigneeId && cleanGuid(current.assigneeId) === cleanGuid(assigneeId)) throw new MaintenanceDataError('validation', 'Você já é o responsável por esta solicitação.');
  return updateAndRecord(current, { 'imtcbra_AssignedTo@odata.bind': userBind(assigneeId) }, {
    requestId: current.id, activity: 'Responsável alterado', description: `Responsável alterado para ${actor.name}.`,
    actorId: actor.id, previousAssigneeId: current.assigneeId, newAssigneeId: assigneeId,
  });
}

async function addNote(expected: MaintenanceRequest, note: string, actor: User): Promise<MaintenanceRequest> {
  const normalized = required(note, 'Digite uma observação antes de salvar.');
  const current = await preflight(expected);
  if (current.status === 'Concluído') throw new MaintenanceDataError('validation', 'Solicitações concluídas não aceitam novas observações operacionais.');
  return updateAndRecord(current, { imtcbra_internalnotes: appendNote(current.notes, normalized, actor) }, {
    requestId: current.id, activity: 'Observação adicionada', description: normalized, actorId: actor.id,
  });
}

async function assertNoCircularLink(currentId: string, target: MaintenanceRequest): Promise<void> {
  const visited = new Set<string>([cleanGuid(currentId)]);
  let cursor: MaintenanceRequest | undefined = target;
  while (cursor) {
    const cursorId = cleanGuid(cursor.id);
    if (visited.has(cursorId)) throw new MaintenanceDataError('validation', 'Este vínculo criaria um relacionamento circular.');
    visited.add(cursorId);
    const nextId: string | undefined = cursor.relatedRequestIds[0];
    cursor = nextId ? await refreshRequest(nextId) : undefined;
  }
}

async function linkRelated(expected: MaintenanceRequest, relatedId: string, actor: User): Promise<MaintenanceRequest> {
  if (cleanGuid(expected.id) === cleanGuid(relatedId)) throw new MaintenanceDataError('validation', 'Uma solicitação não pode ser vinculada a ela mesma.');
  const current = await preflight(expected);
  const target = await refreshRequest(relatedId);
  if (current.status === 'Concluído' || target.status === 'Concluído') throw new MaintenanceDataError('validation', 'Somente solicitações abertas podem ser vinculadas.');
  const sharesCategory = current.categories.some((category) => target.categories.includes(category));
  if (current.room !== target.room || !sharesCategory) throw new MaintenanceDataError('validation', 'As solicitações relacionadas devem pertencer ao mesmo quarto e compartilhar uma categoria.');
  await assertNoCircularLink(current.id, target);
  return updateAndRecord(current, { 'imtcbra_RelatedRequest@odata.bind': requestBind(target.id) }, {
    requestId: current.id, activity: 'Solicitação vinculada',
    description: `${current.protocol} vinculada à solicitação principal ${target.protocol}.`, actorId: actor.id,
  });
}

const readonlyPhotoError = () => new MaintenanceDataError('readonly', 'O envio e a exclusão de fotografias serão implementados em uma etapa posterior.');

export const maintenanceService = {
  async getCurrentUser(): Promise<User> {
    let context: PowerAppsIdentityContext;
    let contextTimeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        contextTimeout = setTimeout(() => reject(new Error('O host do Power Apps não respondeu à solicitação de contexto.')), 10000);
      });
      context = await Promise.race([getContext(), timeout]) as PowerAppsIdentityContext;
    } catch (error) {
      throw new MaintenanceDataError('context-unavailable', 'O contexto de autenticação não está disponível. Abra o aplicativo pelo Microsoft Power Apps e tente novamente.', { cause: error });
    } finally {
      if (contextTimeout !== undefined) clearTimeout(contextTimeout);
    }
    try {
      const resolved = await resolveDataverseIdentity(context, {
        async retrieveBySystemUserId(systemUserId) {
          const result = await SystemusersService.get<Systemusers>(systemUserId, { select: ['systemuserid', 'fullname', 'internalemailaddress', 'azureactivedirectoryobjectid', 'isdisabled'] });
          if (!result.success) {
            if (errorStatus(result.error) === 404) return null;
            throw operationError(result.error, 'Não foi possível consultar o usuário conectado no Dataverse.');
          }
          return result.data;
        },
        async findByDirectoryObjectId(objectId) {
          const result = await SystemusersService.getAll<Systemusers>({
            select: ['systemuserid', 'fullname', 'internalemailaddress', 'azureactivedirectoryobjectid', 'isdisabled'],
            filter: `azureactivedirectoryobjectid eq ${objectId}`,
            top: 2,
          });
          return requireResult(result, 'Não foi possível localizar o usuário conectado no Dataverse.');
        },
      });
      const name = resolved.row.fullname?.trim() || context.user?.fullName?.trim();
      if (!name) throw new MaintenanceDataError('identity', 'O nome do usuário conectado não está disponível no contexto nem no Dataverse.');
      return {
        id: resolved.row.systemuserid,
        name,
        email: resolved.row.internalemailaddress || context.user?.userPrincipalName,
        directoryObjectId: resolved.row.azureactivedirectoryobjectid || context.user?.objectId,
        platform: resolved.platform,
        role: 'maintenance',
      };
    } catch (error) {
      if (!(error instanceof IdentityResolutionError)) throw error;
      const code: MaintenanceErrorCode = error.code === 'context-unavailable'
        ? 'context-unavailable'
        : error.code === 'user-not-found'
          ? 'user-not-found'
          : error.code === 'user-disabled'
            ? 'user-disabled'
            : 'identity';
      throw new MaintenanceDataError(code, error.message, { cause: error });
    }
  },
  list,
  refresh: list,
  refreshRequest,
  getDetails,
  createHistoryEntry,
  transition,
  assignRequest,
  addNote,
  linkRelated,
  async loadEvidenceFile(evidenceId: string, fileName: string): Promise<string> {
    return downloadEvidenceFile(evidenceId, fileName);
  },
  async reopenRequest(): Promise<MaintenanceRequest> { throw new MaintenanceDataError('permission', 'A reabertura exige validação administrativa confiável no Dataverse e permanece desabilitada.'); },
  async addPhoto(id: string, file: Blob, fileName: string, type: EvidenceType, description: string, actor: User): Promise<MaintenanceRequest> {
    if (!(file instanceof Blob) || !file.size || file.size > 10 * 1024 * 1024) throw new MaintenanceDataError('validation', 'A fotografia deve ter conteúdo e não pode exceder 10 MB.');
    const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const valid = (file.type === 'image/jpeg' && signature[0] === 0xff && signature[1] === 0xd8)
      || (file.type === 'image/png' && signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e && signature[3] === 0x47)
      || (file.type === 'image/webp' && String.fromCharCode(...signature.slice(8, 12)) === 'WEBP');
    if (!valid) throw new MaintenanceDataError('validation', 'Formato invalido. Selecione uma imagem JPG, PNG ou WEBP valida.');
    const createdResult = await Imtcbra_maintenanceevidencesService.create({
      imtcbra_evidencename: fileName,
      'imtcbra_MaintenanceRequest@odata.bind': requestBind(id),
      imtcbra_evidencetype: evidenceTypeChoice(type),
      ...(description.trim() ? { imtcbra_description: description.trim() } : {}),
      statecode: 0,
    });
    const created = requireResult(createdResult, 'Nao foi possivel criar a evidencia no Dataverse. Verifique Create e Append.');
    const evidenceId = created?.imtcbra_maintenanceevidenceid;
    if (!evidenceId) throw new MaintenanceDataError('partial', 'Evidencia criada sem GUID retornado; intervencao administrativa necessaria.');
    let uploadResult;
    try {
      // O serviço gerado tipa o argumento como File, mas usa apenas Blob.arrayBuffer().
      // O nome é enviado separadamente para manter compatibilidade com WebViews que retornam Blob.
      uploadResult = await Imtcbra_maintenanceevidencesService.upload(cleanGuid(evidenceId), 'imtcbra_photograph', file as File, fileName);
      requireResult(uploadResult, 'Registro criado, mas o envio do arquivo falhou.');
    } catch (error) {
      logDataverseIssue('enviar fotografia', 'Maintenance Evidences', `upload da evidencia ${cleanGuid(evidenceId)}`, error, uploadResult);
      throw new MaintenanceDataError('partial', `Evidencia ${cleanGuid(evidenceId)} criada, arquivo nao enviado. Preserve o GUID para recuperacao sem duplicar.`, { cause: error });
    }
    try {
      await createHistoryEntry({ requestId: id, activity: 'Fotografia adicionada', description: `${fileName} - ${type}${description.trim() ? `: ${description.trim()}` : ''}`, actorId: actor.id });
    } catch (error) {
      throw new MaintenanceDataError('partial', `Fotografia armazenada na evidencia ${cleanGuid(evidenceId)}, mas historico nao registrado. Nao repita o upload.`, { cause: error });
    }
    const request = await refreshRequest(id);
    const details = await getDetails(request);
    return { ...request, ...details, detailsState: 'loaded', detailsError: details.warning };
  },
  async removePhoto(id: string, photoId: string, actor: User): Promise<MaintenanceRequest> {
    const request = await refreshRequest(id);
    const details = await getDetails(request);
    const photo = details.photos.find((entry) => cleanGuid(entry.id) === cleanGuid(photoId));
    if (!photo) throw new MaintenanceDataError('notfound', 'A fotografia não pertence ao chamado selecionado ou já foi removida.');
    const result = await Imtcbra_maintenanceevidencesService.delete(cleanGuid(photo.id));
    requireResult(result, 'Não foi possível excluir a fotografia. Verifique o privilégio Delete em Maintenance Evidences.');
    try {
      await createHistoryEntry({ requestId: id, activity: 'Fotografia removida', description: `${photo.fileName} — ${photo.type}`, actorId: actor.id });
    } catch (error) {
      throw new MaintenanceDataError('partial', 'A fotografia foi excluída, mas o histórico não foi registrado. Não repita a exclusão.', { cause: error });
    }
    const updated = await refreshRequest(id);
    const updatedDetails = await getDetails(updated);
    return { ...updated, ...updatedDetails, detailsState: 'loaded', detailsError: updatedDetails.warning };
  },
};
