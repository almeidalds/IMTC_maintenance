import assert from 'node:assert/strict';
import test from 'node:test';
import { detectHostPlatform, IdentityResolutionError, resolveDataverseIdentity } from '../src/services/userIdentity.ts';
import { blobToDataUrl, bytesToBase64 } from '../src/utils/dataUrl.ts';

const SYSTEM_USER_ID = '11111111-1111-4111-8111-111111111111';
const OBJECT_ID = '22222222-2222-4222-8222-222222222222';
const activeRow = {
  systemuserid: SYSTEM_USER_ID,
  azureactivedirectoryobjectid: OBJECT_ID,
  fullname: 'Usuário de Teste',
  isdisabled: false,
};

function gateway({ direct = activeRow, matches = [activeRow], error } = {}) {
  return {
    async retrieveBySystemUserId() {
      if (error) throw error;
      return direct;
    },
    async findByDirectoryObjectId() {
      if (error) throw error;
      return matches;
    },
  };
}

test('prioriza systemUserId quando disponível e válido', async () => {
  const result = await resolveDataverseIdentity({ user: { systemUserId: SYSTEM_USER_ID, objectId: OBJECT_ID } }, gateway());
  assert.equal(result.source, 'systemUserId');
  assert.equal(result.row.systemuserid, SYSTEM_USER_ID);
});

test('consulta pelo objectId quando systemUserId está ausente', async () => {
  const result = await resolveDataverseIdentity({ user: { objectId: OBJECT_ID } }, gateway({ direct: null }));
  assert.equal(result.source, 'objectId');
  assert.equal(result.row.systemuserid, SYSTEM_USER_ID);
});

test('consulta pelo objectId quando o systemUserId não existe no Dataverse', async () => {
  const result = await resolveDataverseIdentity(
    { user: { systemUserId: '33333333-3333-4333-8333-333333333333', objectId: OBJECT_ID } },
    gateway({ direct: null }),
  );
  assert.equal(result.source, 'objectId');
  assert.equal(result.row.systemuserid, SYSTEM_USER_ID);
});

test('bloqueia usuário não encontrado', async () => {
  await assert.rejects(
    resolveDataverseIdentity({ user: { objectId: OBJECT_ID } }, gateway({ direct: null, matches: [] })),
    (error) => error instanceof IdentityResolutionError && error.code === 'user-not-found',
  );
});

test('bloqueia usuário desativado', async () => {
  await assert.rejects(
    resolveDataverseIdentity({ user: { systemUserId: SYSTEM_USER_ID } }, gateway({ direct: { ...activeRow, isdisabled: true } })),
    (error) => error instanceof IdentityResolutionError && error.code === 'user-disabled',
  );
});

test('bloqueia quando o contexto de autenticação está indisponível', async () => {
  await assert.rejects(
    resolveDataverseIdentity({}, gateway()),
    (error) => error instanceof IdentityResolutionError && error.code === 'context-unavailable',
  );
});

test('propaga falha de comunicação com o Dataverse', async () => {
  const connectionError = new Error('Dataverse indisponível');
  await assert.rejects(resolveDataverseIdentity({ user: { objectId: OBJECT_ID } }, gateway({ direct: null, error: connectionError })), connectionError);
});

test('bloqueia identidade ambígua em vez de escolher o primeiro usuário', async () => {
  await assert.rejects(
    resolveDataverseIdentity({ user: { objectId: OBJECT_ID } }, gateway({ direct: null, matches: [activeRow, { ...activeRow }] })),
    (error) => error instanceof IdentityResolutionError && error.code === 'identity-ambiguous',
  );
});

test('codifica bytes binários em Base64 sem FileReader e preserva Data URL', async () => {
  const bytes = Uint8Array.from({ length: 0x6000 + 7 }, (_, index) => index % 256);
  assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString('base64'));
  const dataUrl = await blobToDataUrl(new Blob([bytes], { type: 'image/png' }));
  assert.equal(dataUrl, `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`);
});

test('identifica a plataforma do host e usa fallback para versões antigas do Power Apps Mobile', () => {
  assert.equal(detectHostPlatform('android', ''), 'android');
  assert.equal(detectHostPlatform('ios', ''), 'ios');
  assert.equal(detectHostPlatform(undefined, 'PowerApps/1.0 (iPhone)'), 'ios');
  assert.equal(detectHostPlatform(undefined, 'Mozilla/5.0 (Linux; Android 15) Mobile Safari'), 'web');
});
