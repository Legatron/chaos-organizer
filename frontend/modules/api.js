// REST-клиент и адреса backend: локально :3000, в проде — Render.
const LOCAL_API_BASE = 'http://localhost:3000';
const REMOTE_API_BASE = 'https://chaos-organizer-1o83.onrender.com';

// На localhost/127.0.0.1 работаем с локальным backend.
const isLocal =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

export const API_BASE = isLocal ? LOCAL_API_BASE : REMOTE_API_BASE;
// http → ws, https → wss.
export const WS_URL = `${API_BASE.replace(/^http/, 'ws')}/ws`;
export const SSE_URL = `${API_BASE}/stream`;

export async function fetchMessages(offset = 0, limit = 10) {
  const res = await fetch(`${API_BASE}/messages?offset=${offset}&limit=${limit}`);
  return res.json();
}

export async function fetchMessagesAfter(afterId, limit = 200) {
  const res = await fetch(`${API_BASE}/messages?after=${afterId}&limit=${limit}`);
  return res.json();
}

export async function postMessage(payload) {
  const res = await fetch(`${API_BASE}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function searchMessages(q, type) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (type) params.set('type', type);
  const res = await fetch(`${API_BASE}/messages/search?${params.toString()}`);
  return res.json();
}

export async function uploadFileData(name, mime, data) {
  const res = await fetch(`${API_BASE}/files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mime, data }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 413) {
      throw new Error(`Файл слишком большой для сервера (413).`);
    }
    throw new Error(`Сервер ответил ${res.status}: ${text || 'без текста'}`);
  }

  return res.json();
}

export async function uploadFile(file) {
  const data = await readAsBase64(file);
  return uploadFileData(file.name, file.type, data);
}

export async function fetchFileBytes(id) {
  const res = await fetch(fileUrl(id));
  if (!res.ok) throw new Error(`Не удалось получить файл (${res.status}).`);
  return new Uint8Array(await res.arrayBuffer());
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // data:...;base64,<data> — берём только часть после запятой.
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function fileUrl(id) {
  return `${API_BASE}/files/${id}`;
}

export function inlineFileUrl(id) {
  return `${API_BASE}/files/${id}?inline=1`;
}
