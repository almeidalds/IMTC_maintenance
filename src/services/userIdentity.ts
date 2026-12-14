export type HostPlatform = 'web' | 'android' | 'ios';

export type IdentityResolutionCode =
  | 'context-unavailable'
  | 'user-not-found'
  | 'user-disabled'
  | 'identity-ambiguous'
  | 'identity-invalid';

export class IdentityResolutionError extends Error {
  readonly code: IdentityResolutionCode;

  constructor(code: IdentityResolutionCode, message: string) {
    super(message);
    this.name = 'IdentityResolutionError';
    this.code = code;
  }
}

export interface PowerAppsUserContext {
  fullName?: string;
  objectId?: string;
  systemUserId?: string;
  userPrincipalName?: string;
}

export interface PowerAppsIdentityContext {
  user?: PowerAppsUserContext;
  host?: { platform?: unknown };
}

export interface DataverseIdentityRow {
  systemuserid?: string;
  fullname?: string;
  internalemailaddress?: string;
  azureactivedirectoryobjectid?: string;
  isdisabled?: boolean;
}

export interface IdentityGateway {
  retrieveBySystemUserId(systemUserId: string): Promise<DataverseIdentityRow | null>;
  findByDirectoryObjectId(objectId: string): Promise<DataverseIdentityRow[]>;
}

export interface ResolvedIdentity {
  row: DataverseIdentityRow & { systemuserid: string; isdisabled: false };
  platform: HostPlatform;
  source: 'systemUserId' | 'objectId';
}

const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeGuid(value: string | undefined): string | undefined {
  const normalized = value?.replace(/[{}]/g, '').trim();
  return normalized && GUID_PATTERN.test(normalized) ? normalized.toLowerCase() : undefined;
}

export function detectHostPlatform(platform: unknown, userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): HostPlatform {
  if (platform === 'android' || platform === 'ios' || platform === 'web') return platform;

  // Hosts antigos podem omitir platform. O fallback de user agent só é usado
  // quando há indício do contêiner Power Apps, para não classificar um
  // navegador móvel comum como o aplicativo nativo.
  const normalizedUserAgent = userAgent.toLowerCase();
  const isPowerAppsHost = normalizedUserAgent.includes('powerapps') || normalizedUserAgent.includes('power apps');
  if (isPowerAppsHost && normalizedUserAgent.includes('android')) return 'android';
  if (isPowerAppsHost && /iphone|ipad|ipod/.test(normalizedUserAgent)) return 'ios';
  return 'web';
}

function validateRow(row: DataverseIdentityRow, source: ResolvedIdentity['source']): ResolvedIdentity['row'] {
  const systemuserid = normalizeGuid(row.systemuserid);
  if (!systemuserid) {
    throw new IdentityResolutionError('identity-invalid', 'O registro do usuário no Dataverse não possui um systemuserid válido.');
  }
  if (row.isdisabled === true) {
    throw new IdentityResolutionError('user-disabled', 'O usuário conectado está desativado no Dataverse.');
  }
  if (row.isdisabled !== false) {
    throw new IdentityResolutionError('identity-invalid', `Não foi possível confirmar que o usuário localizado por ${source} está ativo no Dataverse.`);
  }
  return { ...row, systemuserid, isdisabled: false };
}

export async function resolveDataverseIdentity(
  context: PowerAppsIdentityContext,
  gateway: IdentityGateway,
  userAgent?: string,
): Promise<ResolvedIdentity> {
  const user = context.user;
  if (!user) {
    throw new IdentityResolutionError('context-unavailable', 'O Power Apps não forneceu o contexto do usuário conectado.');
  }

  const platform = detectHostPlatform(context.host?.platform, userAgent);
  const systemUserId = normalizeGuid(user.systemUserId);
  let systemUserLookupMissed = false;
  if (systemUserId) {
    const directMatch = await gateway.retrieveBySystemUserId(systemUserId);
    if (directMatch) {
      const row = validateRow(directMatch, 'systemUserId');
      if (row.systemuserid !== systemUserId) {
        throw new IdentityResolutionError('identity-invalid', 'O Dataverse retornou um usuário diferente do systemUserId informado pelo Power Apps.');
      }
      return { row, platform, source: 'systemUserId' };
    }
    systemUserLookupMissed = true;
  }

  const objectId = normalizeGuid(user.objectId);
  if (!objectId) {
    if (systemUserLookupMissed) {
      throw new IdentityResolutionError('user-not-found', 'O systemUserId informado pelo Power Apps não foi localizado no Dataverse e não há um Object ID válido para uma segunda verificação.');
    }
    throw new IdentityResolutionError(
      'context-unavailable',
      'O Power Apps não forneceu um identificador Dataverse nem um identificador Microsoft Entra válido para o usuário conectado.',
    );
  }

  const matches = await gateway.findByDirectoryObjectId(objectId);
  if (matches.length === 0) {
    throw new IdentityResolutionError('user-not-found', 'O usuário conectado não foi localizado na tabela systemuser do Dataverse.');
  }
  if (matches.length !== 1) {
    throw new IdentityResolutionError(
      'identity-ambiguous',
      'Mais de um usuário do Dataverse corresponde à identidade Microsoft Entra conectada. O acesso foi bloqueado.',
    );
  }

  const row = validateRow(matches[0], 'objectId');
  if (normalizeGuid(row.azureactivedirectoryobjectid) !== objectId) {
    throw new IdentityResolutionError('identity-invalid', 'O usuário retornado pelo Dataverse não corresponde ao Object ID Microsoft Entra conectado.');
  }
  return { row, platform, source: 'objectId' };
}
