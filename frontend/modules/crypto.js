// Шифрование в браузере: AES для текста и файлов, пароль на сервер не уходит.
import CryptoJS from 'crypto-js';
import { postMessage } from './api.js';
import { askPassword } from './password-dialog.js';

export function encryptText(text, password) {
  return CryptoJS.AES.encrypt(text, password).toString();
}

export function decryptText(encrypted, password) {
  try {
    const bytes = CryptoJS.AES.decrypt(encrypted, password);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (e) {
    console.error('decryptText error:', e);
    return '';
  }
}

// Метка внутри файла: по ней проверяем, что пароль верный.
const FILE_MAGIC = 'CHAOSFILE1';

function wordArrayToBytes(wordArray) {
  const { words, sigBytes } = wordArray;
  const bytes = new Uint8Array(sigBytes);
  for (let i = 0; i < sigBytes; i++) {
    bytes[i] = (words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
  }
  return bytes;
}

export function bytesToBase64(bytes) {
  let binary = '';
  // Режем на куски, иначе String.fromCharCode переполнит стек.
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function encryptFileToBase64(bytes, password) {
  const magic = CryptoJS.enc.Utf8.parse(FILE_MAGIC);
  const payload = magic.concat(CryptoJS.lib.WordArray.create(bytes));
  return CryptoJS.AES.encrypt(payload, password).toString();
}

export function decryptFileBytes(encryptedBytes, password) {
  try {
    const encryptedBase64 = bytesToBase64(encryptedBytes);
    const decrypted = CryptoJS.AES.decrypt(encryptedBase64, password);
    const bytes = wordArrayToBytes(decrypted);
    const magicBytes = wordArrayToBytes(CryptoJS.enc.Utf8.parse(FILE_MAGIC));
    if (bytes.length <= magicBytes.length) return null;
    for (let i = 0; i < magicBytes.length; i++) {
      if (bytes[i] !== magicBytes[i]) return null;
    }
    return bytes.slice(magicBytes.length);
  } catch (e) {
    console.error('decryptFileBytes error:', e);
    return null;
  }
}

export function setupCrypto() {
  document.addEventListener('keydown', async (e) => {
    // Ctrl+Shift+Enter — зашифровать текст из поля ввода.
    if (e.ctrlKey && e.shiftKey && e.key === 'Enter') {
      const input = document.getElementById('message-input');
      const text = input.value.trim();
      if (!text) return;

      const password = await askPassword({
        title: 'Шифрование сообщения',
        message: 'Введите пароль для шифрования текста.',
      });
      if (!password) return;

      const encrypted = encryptText(text, password);
      await postMessage({ type: 'crypto', text: encrypted });
      input.value = '';
    }
  });

  window.encryptAndSend = async (text, password = 'chaos-organizer-demo-key') => {
    const encrypted = encryptText(text, password);
    await postMessage({ type: 'crypto', text: encrypted });
    return encrypted;
  };
  window.decryptText = decryptText;
}
