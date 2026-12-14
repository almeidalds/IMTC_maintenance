const BASE64_CHUNK_SIZE = 0x6000; // Divisível por 3 para concatenar os blocos Base64.

export function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += BASE64_CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, Math.min(offset + BASE64_CHUNK_SIZE, bytes.byteLength));
    let binary = '';
    for (let index = 0; index < chunk.byteLength; index += 1) binary += String.fromCharCode(chunk[index]);
    chunks.push(btoa(binary));
  }
  return chunks.join('');
}

export async function blobToDataUrl(blob: Blob, fallbackMimeType = 'application/octet-stream'): Promise<string> {
  if (!(blob instanceof Blob)) throw new TypeError('O arquivo selecionado não é um Blob válido.');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return `data:${blob.type || fallbackMimeType};base64,${bytesToBase64(bytes)}`;
}
