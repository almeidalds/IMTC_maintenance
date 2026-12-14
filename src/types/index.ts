export type MaintenanceStatus = 'Novo' | 'Em atendimento' | 'Pendente' | 'Concluído';
export type EvidenceType = 'Antes da manutenção' | 'Durante a manutenção' | 'Depois da manutenção' | 'Outros';
export type UserRole = 'maintenance' | 'admin';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  platform: 'web' | 'android' | 'ios';
  email?: string;
  directoryObjectId?: string;
  avatarUrl?: string;
}

export interface PhotoEvidence {
  id: string;
  requestId: string;
  url: string;
  fileStored?: boolean;
  fileName: string;
  type: EvidenceType;
  description?: string;
  createdAt: string;
  createdBy: string;
}

export interface Activity {
  id: string;
  requestId: string;
  type: string;
  previousStatus: MaintenanceStatus | null;
  newStatus: MaintenanceStatus | null;
  description: string;
  timestamp: string;
  performedBy: string;
}

export interface MaintenanceRequest {
  id: string;
  protocol: string;
  missionaryName: string;
  missionaryId: string;
  verifiedEmail: string;
  room: string;
  category: string;
  categories: string[];
  description: string;
  status: MaintenanceStatus;
  assigneeId?: string;
  assignee?: string;
  openedAt: string;
  startedAt?: string;
  completedAt?: string;
  pendingReason?: string;
  serviceDescription?: string;
  notes?: string;
  source?: string;
  modifiedAt?: string;
  versionNumber?: number;
  relatedRequestIds: string[];
  photos: PhotoEvidence[];
  activities: Activity[];
  detailsState?: 'idle' | 'loading' | 'loaded' | 'error';
  detailsError?: string;
}

export interface RoomSummary {
  room: string;
  open: number;
  inProgress: number;
  pending: number;
  completed: number;
  lastMaintenance?: string;
  categories: string[];
}

export interface RequestFilters {
  search: string;
  status: 'Todas' | MaintenanceStatus;
  category: string;
  room: string;
  assignee: string;
  startDate: string;
  endDate: string;
}
