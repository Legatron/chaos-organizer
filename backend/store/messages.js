// Хранилище сообщений в памяти: демо-данные, добавление, выборки и поиск.
let messages = [];
let nextId = 1;

// Демо-лента с относительными временами; id 1…9 фиксированы.
(function seed() {
  const now = Date.now();
  const demo = [
    {
      type: 'text',
      text: 'Привет! Я бот-органайзер.',
      timestamp: now - 1000 * 60 * 60,
    },
    {
      type: 'text',
      text: 'Попробуйте ссылку: https://netology.ru',
      timestamp: now - 1000 * 60 * 55,
    },
    {
      type: 'text',
      text: 'Или загрузите файл (Drag & Drop или через 📎).',
      timestamp: now - 1000 * 60 * 50,
    },
    {
      type: 'file',
      fileId: 1,
      fileName: 'demo.txt',
      mime: 'text/plain',
      timestamp: now - 1000 * 60 * 45,
    },
    {
      type: 'file',
      fileId: 2,
      fileName: 'demo.jpg',
      mime: 'image/jpg',
      timestamp: now - 1000 * 60 * 40,
    },
    {
      type: 'geo',
      lat: 55.7560,
      lng: 37.5791,
      timestamp: now - 1000 * 60 * 35,
    },
    {
      type: 'crypto',
      text: 'U2FsdGVkX1/gy8OeJh9B7z7mWivYhHWRRcmzS2CbenxRHxSY9mMIGtwpKEuNcFN/DrxfDyn3YcFv+wc58VvtEZ0Cus3N5GFP+sozkhBhuazvrMRdFnqeP2iy5krFza6BYFceFRlq/FxolUIVJgOpu1y+ZO3ud0zt8xzwtPhFPRTDkZST3LWzSlD24vOurK2+',
      timestamp: now - 1000 * 60 * 30,
    },
    {
      type: 'file',
      fileId: 3,
      fileName: 'Demo.mp4',
      mime: 'video/mp4',
      timestamp: now - 1000 * 60 * 38,
    },
    {
      type: 'text',
      text: 'Видео взято с: https://www.tiktok.com/@tebenazlo/video/7035513156801793282',
      timestamp: now - 1000 * 60 * 37,
    },
  ];

  demo.forEach((m) => {
    messages.push({ id: nextId++, ...m });
  });
})();

function addMessage(payload) {
  const message = { id: nextId++, ...payload, timestamp: Date.now() };
  messages.push(message);
  return message;
}

// offset считается от конца: 0 — самые новые.
function getMessages(offset = 0, limit = 10) {
  const end = Math.max(0, messages.length - offset);
  const start = Math.max(0, end - limit);
  return messages.slice(start, end);
}

function searchMessages(query, type) {
  const q = (query || '').toLowerCase().trim();

  let results = messages.filter((m) => {
    if (!q) return true;
    const text = (m.text || '').toLowerCase();
    const fileName = (m.fileName || '').toLowerCase();
    // Гео ищем по строке "lat,lng": DMS не хранится.
    const geo = m.lat != null && m.lng != null ? `${m.lat},${m.lng}`.toLowerCase() : '';
    return text.includes(q) || fileName.includes(q) || geo.includes(q);
  });

  if (type) results = results.filter((m) => m.type === type);
  return results;
}

// Для догрузки после обрыва WS/SSE — только сообщения новее id.
function getMessagesAfter(id, limit = 200) {
  const after = Number.isFinite(Number(id)) ? Number(id) : 0;
  return messages.filter((message) => message.id > after).slice(0, limit);
}

function getAllMessages() {
  return messages;
}

module.exports = { addMessage, getMessages, getMessagesAfter, searchMessages, getAllMessages };
