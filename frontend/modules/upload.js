// Загрузка файлов: обычная (📎/Drag&Drop) и зашифрованная (🔒).
import { uploadFile, uploadFileData, postMessage } from './api.js';
import { encryptFileToBase64 } from './crypto.js';
import { askPassword } from './password-dialog.js';

export const MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = '20 МБ';

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} ГБ`;
}

function warnTooLarge(file) {
  const msg =
    `Файл «${file.name}» слишком большой: ${formatSize(file.size)}.\n` +
    `Максимальный размер — ${MAX_FILE_SIZE_LABEL}.\n` +
    `Пожалуйста, выберите файл меньшего размера.`;
  alert(msg);
  console.warn('[upload] file too large:', {
    name: file.name,
    size: file.size,
    limit: MAX_FILE_SIZE,
  });
}

async function handleFile(file) {
  if (!file) return;

  // Проверяем размер и пустоту до чтения файла.
  if (file.size > MAX_FILE_SIZE) {
    warnTooLarge(file);
    return;
  }

  if (file.size === 0) {
    alert(`Файл «${file.name}» пустой.`);
    return;
  }

  try {
    const info = await uploadFile(file);
    await postMessage({
      type: 'file',
      fileId: info.id,
      fileName: info.name,
      mime: info.mime,
    });
  } catch (e) {
    console.error('Upload failed:', e);
    alert('Не удалось загрузить файл: ' + e.message);
  }
}

export function setupUpload() {
  const input = document.getElementById('file-input');

  input.addEventListener('change', () => {
    if (input.files && input.files[0]) handleFile(input.files[0]);
    input.value = '';
  });

  const zone = document.getElementById('messages');
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.style.background = '#eef';
  });
  zone.addEventListener('dragleave', () => {
    zone.style.background = '';
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.style.background = '';
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });
}

export function setupEncryptedUpload() {
  const input = document.getElementById('encrypted-file-input');
  if (!input) return;

  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    if (file.size === 0) {
      alert(`Файл «${file.name}» пустой.`);
      return;
    }

    // Запас под соль/IV и base64, чтобы не превысить лимит сервера.
    const maxPlainSize = MAX_FILE_SIZE - 1024;
    if (file.size > maxPlainSize) {
      alert(
        `Для зашифрованной отправки файл должен быть не больше ${formatSize(maxPlainSize)}.\n` +
          `Выбранный файл: ${formatSize(file.size)}.`
      );
      return;
    }

    const password = await askPassword({
      title: 'Шифрование файла',
      message: 'Введите пароль для шифрования файла.',
    });
    if (!password) return;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const encrypted = encryptFileToBase64(bytes, password);
      // На сервер уходит только шифротекст, пароль остаётся в браузере.
      const info = await uploadFileData(`${file.name}.enc`, 'application/octet-stream', encrypted);
      await postMessage({
        type: 'file',
        fileId: info.id,
        fileName: file.name,
        mime: file.type || 'application/octet-stream',
        encrypted: true,
      });
    } catch (e) {
      console.error('Encrypted upload failed:', e);
      alert('Не удалось зашифровать и загрузить файл: ' + e.message);
    }
  });
}
