// DOM-хелперы без innerHTML: элементы, ссылки и подсветка поиска.
const URL_REGEX = /(https?:\/\/[^\s]+)/g;

export function el(tag, options = {}, ...children) {
  const node = document.createElement(tag);

  if (options) {
    const { className, text, hidden, dataset, attrs, props, onClick } = options;

    if (className) node.className = className;
    // textContent, а не innerHTML — защита от XSS.
    if (text != null) node.textContent = String(text);
    if (hidden) node.hidden = true;

    if (dataset) {
      for (const [key, value] of Object.entries(dataset)) node.dataset[key] = String(value);
    }
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    }
    if (props) {
      for (const [key, value] of Object.entries(props)) node[key] = value;
    }
    if (onClick) node.addEventListener('click', onClick);
  }

  for (const child of children) {
    if (child == null || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }

  return node;
}

export function link(href, text, options = {}) {
  const a = el('a', { className: options.className, text });
  a.href = href;
  if (options.download != null) {
    a.setAttribute('download', options.download);
  } else {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  return a;
}

export function linkifyFragment(text, query = '') {
  const frag = document.createDocumentFragment();
  const source = String(text ?? '');
  const q = String(query ?? '').trim();
  const lowerQuery = q.toLowerCase();

  let lastIndex = 0;
  for (const match of source.matchAll(URL_REGEX)) {
    const url = match[0];
    const start = match.index;

    if (start > lastIndex) {
      appendTextWithHighlight(frag, source.slice(lastIndex, start), lowerQuery);
    }

    const urlLink = link(url, '');
    // Подсветка поиска сохраняется и внутри ссылки.
    urlLink.replaceChildren(highlightTextNode(url, lowerQuery));
    frag.appendChild(urlLink);

    lastIndex = start + url.length;
  }

  if (lastIndex < source.length) {
    appendTextWithHighlight(frag, source.slice(lastIndex), lowerQuery);
  }
  return frag;
}

function highlightTextNode(text, lowerQuery) {
  const frag = document.createDocumentFragment();
  if (!lowerQuery) {
    frag.appendChild(document.createTextNode(text));
    return frag;
  }

  const lowerText = text.toLowerCase();
  let position = 0;
  let found = lowerText.indexOf(lowerQuery);

  while (found !== -1) {
    if (found > position) {
      frag.appendChild(document.createTextNode(text.slice(position, found)));
    }
    // Совпадение оборачиваем в <mark>.
    frag.appendChild(el('mark', { text: text.slice(found, found + lowerQuery.length) }));
    position = found + lowerQuery.length;
    found = lowerText.indexOf(lowerQuery, position);
  }

  if (position < text.length) {
    frag.appendChild(document.createTextNode(text.slice(position)));
  }
  return frag;
}

function appendTextWithHighlight(parent, text, lowerQuery) {
  parent.appendChild(highlightTextNode(text, lowerQuery));
}
