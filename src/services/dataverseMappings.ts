import {
  Imtcbra_maintenancerequestsimtcbra_category,
  Imtcbra_maintenancerequestsimtcbra_requeststatus,
  Imtcbra_maintenancerequestsimtcbra_source,
  type Imtcbra_maintenancerequestsimtcbra_category as CategoryChoice,
  type Imtcbra_maintenancerequestsimtcbra_requeststatus as StatusChoice,
  type Imtcbra_maintenancerequestsimtcbra_source as SourceChoice,
} from '../generated/models/Imtcbra_maintenancerequestsModel';
import {
  Imtcbra_maintenanceevidencesimtcbra_evidencetype,
  type Imtcbra_maintenanceevidencesimtcbra_evidencetype as EvidenceChoice,
} from '../generated/models/Imtcbra_maintenanceevidencesModel';
import {
  Imtcbra_maintenancehistoriesimtcbra_activitytype,
  Imtcbra_maintenancehistoriesimtcbra_newstatus,
  Imtcbra_maintenancehistoriesimtcbra_previousstatus,
  type Imtcbra_maintenancehistoriesimtcbra_activitytype as ActivityChoice,
  type Imtcbra_maintenancehistoriesimtcbra_newstatus as NewStatusChoice,
  type Imtcbra_maintenancehistoriesimtcbra_previousstatus as PreviousStatusChoice,
} from '../generated/models/Imtcbra_maintenancehistoriesModel';
import type { EvidenceType, MaintenanceStatus } from '../types';

const maintenanceStatuses = new Set<MaintenanceStatus>(['Novo', 'Em atendimento', 'Pendente', 'Concluído']);
const evidenceTypes = new Set<EvidenceType>(['Antes da manutenção', 'Durante a manutenção', 'Depois da manutenção', 'Outros']);

export const MAINTENANCE_CATEGORIES = Object.values(Imtcbra_maintenancerequestsimtcbra_category);

export function mapRequestStatus(value: StatusChoice, formatted?: string): MaintenanceStatus {
  const label = formatted ?? Imtcbra_maintenancerequestsimtcbra_requeststatus[value];
  if (!maintenanceStatuses.has(label as MaintenanceStatus)) {
    throw new Error(`Status do Dataverse não reconhecido: ${String(value)}${formatted ? ` (${formatted})` : ''}.`);
  }
  return label as MaintenanceStatus;
}

export function mapOptionalHistoryStatus(
  value?: NewStatusChoice | PreviousStatusChoice | null,
  formatted?: string | null,
): MaintenanceStatus | null {
  if (value === null || value === undefined) {
    if (!formatted) return null;
  }
  const label = formatted
    ?? (value !== undefined ? Imtcbra_maintenancehistoriesimtcbra_newstatus[value as NewStatusChoice] : undefined)
    ?? (value !== undefined ? Imtcbra_maintenancehistoriesimtcbra_previousstatus[value as PreviousStatusChoice] : undefined);
  if (!label || !maintenanceStatuses.has(label as MaintenanceStatus)) {
    throw new Error(`Status de histórico do Dataverse não reconhecido: ${String(value)}.`);
  }
  return label as MaintenanceStatus;
}

/** @deprecated Use mapOptionalHistoryStatus for nullable history fields. */
export const mapHistoryStatus = mapOptionalHistoryStatus;

export function mapCategories(values: CategoryChoice[], formatted?: string): string[] {
  const labels = values.map((value) => Imtcbra_maintenancerequestsimtcbra_category[value]);
  if (labels.some((label) => !label)) {
    throw new Error(`Categoria do Dataverse não reconhecida: ${values.join(', ')}.`);
  }
  if (labels.length) return labels;
  if (formatted) return formatted.split(/[;,]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

export function mapEvidenceType(value?: EvidenceChoice, formatted?: string): EvidenceType {
  const label = formatted ?? (value !== undefined ? Imtcbra_maintenanceevidencesimtcbra_evidencetype[value] : undefined);
  if (!label || !evidenceTypes.has(label as EvidenceType)) throw new Error(`Tipo de evidência do Dataverse não reconhecido: ${String(value)}.`);
  return label as EvidenceType;
}

export function evidenceTypeChoice(type: EvidenceType): EvidenceChoice {
  const entry = Object.entries(Imtcbra_maintenanceevidencesimtcbra_evidencetype)
    .find(([, label]) => label === type);
  if (!entry) throw new Error(`Tipo de evidência não configurado no Dataverse: ${type}.`);
  return Number(entry[0]) as EvidenceChoice;
}

export function mapActivityType(value: ActivityChoice, formatted?: string): string {
  const label = formatted ?? Imtcbra_maintenancehistoriesimtcbra_activitytype[value];
  if (!label) throw new Error(`Tipo de atividade do Dataverse não reconhecido: ${String(value)}.`);
  return label;
}

export function mapRequestSource(value?: SourceChoice, formatted?: string): string | undefined {
  if (formatted) return formatted;
  return value !== undefined ? Imtcbra_maintenancerequestsimtcbra_source[value] : undefined;
}

export function requestStatusChoice(status: MaintenanceStatus): StatusChoice {
  const entry = Object.entries(Imtcbra_maintenancerequestsimtcbra_requeststatus)
    .find(([, label]) => label === status);
  if (!entry) throw new Error(`Status não configurado no Dataverse: ${status}.`);
  return Number(entry[0]) as StatusChoice;
}

export function historyPreviousStatusChoice(status: MaintenanceStatus): PreviousStatusChoice {
  const entry = Object.entries(Imtcbra_maintenancehistoriesimtcbra_previousstatus)
    .find(([, label]) => label === status);
  if (!entry) throw new Error(`Status anterior não configurado no histórico: ${status}.`);
  return Number(entry[0]) as PreviousStatusChoice;
}

export function historyNewStatusChoice(status: MaintenanceStatus): NewStatusChoice {
  const entry = Object.entries(Imtcbra_maintenancehistoriesimtcbra_newstatus)
    .find(([, label]) => label === status);
  if (!entry) throw new Error(`Novo status não configurado no histórico: ${status}.`);
  return Number(entry[0]) as NewStatusChoice;
}

export function activityTypeChoice(activity: string): ActivityChoice {
  const entry = Object.entries(Imtcbra_maintenancehistoriesimtcbra_activitytype)
    .find(([, label]) => label === activity);
  if (!entry) throw new Error(`Atividade não configurada no Dataverse: ${activity}.`);
  return Number(entry[0]) as ActivityChoice;
}
