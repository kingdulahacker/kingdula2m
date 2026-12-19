/**
 * KING DULA 2M secure GitHub storage Worker
 * Required Worker secrets: ADMIN_PASSWORD, GITHUB_TOKEN, SESSION_SECRET
 * Required Worker variables: GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH
 */
const DATA_PATH = 'data/items.json';
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MiB safety limit for GitHub API uploads
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Max-Age': '86400'
};

function response(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
function b64url(bytes) {
  let binary = ''; for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
async function signToken(payload, secret) {
  const head = b64url(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const data = `${head}.${body}`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return `${data}.${b64url(sig)}`;
}
async function verifyToken(token, secret) {
  try {
    const [h, p, s] = token.split('.'); if (!h || !p || !s) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const raw = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
    const valid = await crypto.subtle.verify('HMAC', key, raw, new TextEncoder().encode(`${h}.${p}`));
    if (!valid) return false;
    const payload = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - p.length % 4) % 4)));
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
function repoPath(env, path) {
  const clean = String(path || '').replace(/^\/+/, '');
  if (!clean || clean.includes('..') || clean.startsWith('.git/')) throw new Error('Invalid repository path');
  return `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${clean.split('/').map(encodeURIComponent).join('/')}`;
}
async function gh(env, path, method = 'GET', body) {
  const res = await fetch(repoPath(env, path), {
    method,
    headers: { 'Authorization': `Bearer ${env.GITHUB_TOKEN}`, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'KING-DULA-2M-Worker', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !(method === 'GET' && res.status === 404)) throw new Error(data.message || `GitHub API error ${res.status}`);
  return { res, data };
}
async function readItems(env) {
  const { res, data } = await gh(env, DATA_PATH);
  if (res.status === 404) return [];
  const raw = atob(data.content.replace(/\n/g, ''));
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const text = new TextDecoder().decode(bytes);
  const items = JSON.parse(text);
  return Array.isArray(items) ? items : [];
}
async function writeFile(env, path, bytes, message, contentType) {
  const { res, data } = await gh(env, path);
  const sha = res.ok ? data.sha : undefined;
  let binary = ''; const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 0x8000) binary += String.fromCharCode(...arr.subarray(i, i + 0x8000));
  const content = btoa(binary);
  await gh(env, path, 'PUT', { message, content, branch: env.GITHUB_BRANCH || 'main', ...(sha ? { sha } : {}) });
}
async function deleteFile(env, path, message) {
  const { res, data } = await gh(env, path);
  if (res.status === 404) return;
  await gh(env, path, 'DELETE', { message, sha: data.sha, branch: env.GITHUB_BRANCH || 'main' });
}
async function saveItems(env, items, message) {
  const bytes = new TextEncoder().encode(JSON.stringify(items, null, 2));
  await writeFile(env, DATA_PATH, bytes, message, 'application/json');
}
function safeName(name) {
  return String(name || 'download.bin').normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'download.bin';
}
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    const url = new URL(request.url);
    try {
      if (request.method === 'GET' && url.pathname === '/api/items') {
        return response({ items: await readItems(env) });
      }
      if (request.method === 'POST' && url.pathname === '/api/login') {
        const body = await request.json();
        if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET || body.password !== env.ADMIN_PASSWORD) return response({ error: 'Incorrect password' }, 401);
        const token = await signToken({ sub: 'admin', exp: Math.floor(Date.now() / 1000) + 4 * 60 * 60 }, env.SESSION_SECRET);
        return response({ token, expiresIn: 14400 });
      }
      const auth = request.headers.get('Authorization') || '';
      if (!auth.startsWith('Bearer ') || !await verifyToken(auth.slice(7), env.SESSION_SECRET || '')) return response({ error: 'Admin session expired. Please log in again.' }, 401);

      if (request.method === 'POST' && url.pathname === '/api/items') {
        const form = await request.formData();
        const file = form.get('file');
        const id = `kd-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
        let fileUrl = String(form.get('url') || '').trim();
        let filePath = '';
        if (file && typeof file.arrayBuffer === 'function' && file.size > 0) {
          if (file.size > MAX_FILE_BYTES) return response({ error: 'File is larger than 8 MB. Use a smaller file or external hosting.' }, 413);
          const name = safeName(file.name);
          filePath = `uploads/${id}-${name}`;
          await writeFile(env, filePath, await file.arrayBuffer(), `Upload ${name}`, file.type);
          fileUrl = `https://raw.githubusercontent.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/${env.GITHUB_BRANCH || 'main'}/${filePath}`;
        }
        if (!fileUrl) return response({ error: 'Choose a file or enter an external download URL.' }, 400);
        const item = { id, type: String(form.get('type') || 'App'), brand: String(form.get('brand') || 'Universal'), title: String(form.get('title') || '').trim().slice(0, 100), version: String(form.get('version') || '').trim().slice(0, 40), desc: String(form.get('desc') || '').trim().slice(0, 500), url: fileUrl, filePath, fileName: file && file.name ? safeName(file.name) : '' };
        if (!item.title) return response({ error: 'Title is required.' }, 400);
        const items = await readItems(env); items.unshift(item); await saveItems(env, items, `Publish ${item.title}`);
        return response({ item });
      }
      if (request.method === 'PATCH' && url.pathname.startsWith('/api/items/')) {
        const id = decodeURIComponent(url.pathname.split('/').pop());
        const body = await request.json();
        const items = await readItems(env); const index = items.findIndex(x => x.id === id);
        if (index < 0) return response({ error: 'Item not found.' }, 404);
        for (const key of ['type', 'brand', 'title', 'version', 'desc', 'url']) if (body[key] !== undefined) items[index][key] = String(body[key]).slice(0, key === 'desc' ? 500 : 200);
        await saveItems(env, items, `Edit ${items[index].title}`);
        return response({ item: items[index] });
      }
      if (request.method === 'DELETE' && url.pathname.startsWith('/api/items/')) {
        const id = decodeURIComponent(url.pathname.split('/').pop());
        const items = await readItems(env); const item = items.find(x => x.id === id);
        if (!item) return response({ error: 'Item not found.' }, 404);
        if (item.filePath) await deleteFile(env, item.filePath, `Delete ${item.fileName || item.title}`);
        await saveItems(env, items.filter(x => x.id !== id), `Remove ${item.title}`);
        return response({ deleted: id });
      }
      return response({ error: 'Not found' }, 404);
    } catch (error) {
      return response({ error: error.message || 'Server error' }, 500);
    }
  }
};
