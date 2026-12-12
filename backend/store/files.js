// Хранилище файлов в памяти; демо-файлы читаются с диска при старте.
const fs = require('fs');
const path = require('path');

let files = new Map();
let nextFileId = 1;

const DEMO_FILES = [
  { name: 'demo.txt', mime: 'text/plain' },
  { name: 'demo.jpg', mime: 'image/jpg' },
  { name: 'Demo.mp4', mime: 'video/mp4' },
];

function seedDemoFiles() {
  const demoDir = path.join(__dirname, '..', 'demo_files');

  DEMO_FILES.forEach(({ name, mime }) => {
    const filePath = path.join(demoDir, name);
    if (!fs.existsSync(filePath)) {
      console.warn(`[files] demo file not found: ${filePath}`);
      return;
    }
    const buffer = fs.readFileSync(filePath);
    const id = nextFileId++;
    files.set(id, { id, name, mime, buffer });
    console.log(`[files] seeded demo file #${id}: ${name} (${buffer.length} bytes)`);
  });
}

// id 1,2,3 — на них ссылаются демо-сообщения.
seedDemoFiles();

function addFile({ name, mime, buffer }) {
  const id = nextFileId++;
  files.set(id, { id, name, mime, buffer });
  // Наружу только метаданные, буфер остаётся на сервере.
  return { id, name, mime };
}

function getFile(id) {
  return files.get(id);
}

module.exports = { addFile, getFile };
