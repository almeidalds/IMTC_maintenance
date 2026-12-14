import type { MaintenanceRequest } from '../types';

export const formatDate = (value?: string, withTime = false) => {
  if (!value) return '—';
  if (Number.isNaN(new Date(value).getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(value));
};

export const toSaoPauloDateKey = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return part('year') + '-' + part('month') + '-' + part('day');
};

export const formatDuration = (start?: string, end?: string) => {
  if (!start || !end) return '—';
  const difference = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(difference) || difference < 0) return '—';
  const minutes = Math.round(difference / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
};

export const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const matchesSearch = (request: MaintenanceRequest, term: string) => {
  if (!term.trim()) return true;
  const haystack = [
    request.protocol,
    request.room,
    request.missionaryName,
    request.missionaryId,
    request.verifiedEmail,
    request.category,
    request.description,
    request.assignee ?? '',
  ].join(' ');
  return normalize(haystack).includes(normalize(term));
};

export const truncate = (value: string, size = 70) => (value.length > size ? `${value.slice(0, size).trim()}…` : value);
