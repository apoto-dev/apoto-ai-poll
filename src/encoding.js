function decodeGithubContent(content) {
  const bin = atob(content.replace(/\n/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
}

// Encode UTF-8 bytes before converting to base64.
function encodeGithubContent(text) {
  const bytes = new TextEncoder().encode(text);
  const CHUNK = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK)
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

export { decodeGithubContent, encodeGithubContent };
