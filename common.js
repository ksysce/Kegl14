/* Общие функции: хранение, уведомления, Word, ГОСТ */
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('k14_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('k14_' + k, JSON.stringify(v)); return true; } catch { return false; } }
};
function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove();
    if (!ok) return toast('Не получилось скопировать. Выделите текст вручную.');
  }
  toast(done || 'Скопировано');
}
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
}
const today = () => new Date().toLocaleDateString('ru-RU');

/* ---------- Word (.docx) без библиотек ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(b) { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }
function zip(files, type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  const head = (size, fields) => { const d = new DataView(new ArrayBuffer(size)); let p = 0; for (const [v, n] of fields) { n === 2 ? d.setUint16(p, v, true) : d.setUint32(p, v, true); p += n; } return new Uint8Array(d.buffer); };
  for (const [name, content] of files) {
    const nm = enc.encode(name), data = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(data);
    const common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc, 4], [data.length, 4], [data.length, 4], [nm.length, 2], [0, 2]];
    parts.push(head(30, [[0x04034b50, 4], ...common]), nm, data);
    dir.push(head(46, [[0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]]), nm);
    off += 30 + nm.length + data.length;
  }
  const dsize = dir.reduce((s, x) => s + x.length, 0);
  const end = head(22, [[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dsize, 4], [off, 4], [0, 2]]);
  return new Blob([...parts, ...dir, end], { type });
}
const xml = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tw = mm => Math.round(mm * 56.6929);
function wPara(text, o = {}) {
  const sz = (o.sz || 14) * 2;
  const rpr = `<w:rPr>${o.b ? '<w:b/><w:bCs/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
  const ind = o.first ? `<w:ind w:firstLine="${tw(o.first)}"/>` : '';
  return `<w:p><w:pPr><w:spacing w:before="${(o.before || 0) * 20}" w:after="0" w:line="${o.line || 240}" w:lineRule="auto"/>${ind}<w:jc w:val="${o.align || 'center'}"/>${rpr}</w:pPr>` +
    (text ? `<w:r>${rpr}<w:t xml:space="preserve">${xml(text)}</w:t></w:r>` : '') + '</w:p>';
}
function makeDocx({ body, footer, margins, image }) {
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  let drawing = '', imgRel = '';
  const files = [];
  if (image) {
    const cx = Math.round(image.w * 36000), cy = Math.round(image.h * 36000);
    drawing = `<w:p><w:pPr><w:spacing w:after="120" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="logo"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    imgRel = `<Relationship Id="rImg" Type="${R}image" Target="media/logo.${image.ext}"/>`;
    files.push([`word/media/logo.${image.ext}`, image.bytes]);
  }
  const m = margins;
  const sect = `<w:sectPr>${footer ? '<w:footerReference w:type="default" r:id="rFt"/>' : ''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(m.t)}" w:right="${tw(m.r)}" w:bottom="${tw(m.b)}" w:left="${tw(m.l)}" w:header="0" w:footer="${tw(m.b)}" w:gutter="0"/></w:sectPr>`;
  files.unshift(
    ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${footer ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ''}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', `${X}<w:document ${NS}><w:body>${drawing}${body}${sect}</w:body></w:document>`],
    ['word/styles.xml', `${X}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="ru-RU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`],
    ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rSt" Type="${R}styles" Target="styles.xml"/>${footer ? `<Relationship Id="rFt" Type="${R}footer" Target="footer1.xml"/>` : ''}${imgRel}</Relationships>`]
  );
  if (footer) files.push(['word/footer1.xml', `${X}<w:ftr ${NS}>${footer}</w:ftr>`]);
  return zip(files);
}
function download(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/* ---------- имена и ГОСТ Р 7.0.100-2018 ---------- */
const isInit = t => /^(\p{Lu}\.?|\p{Lu}\.-?\p{Lu}\.)$/u.test(t);
const patron = t => /(вич|вна|ична|инична|ьич|оглы|кызы)$/i.test(t);
const cap = w => w === w.toUpperCase() && w.length > 2 ? w.split('-').map(x => x[0] + x.slice(1).toLowerCase()).join('-') : w;
function initials(given) {
  return (given || '').replace(/\./g, '. ').split(/\s+/).filter(Boolean)
    .map(p => p.split('-').filter(Boolean).map(x => x[0].toUpperCase() + '.').join('-')).join(' ');
}
function parseName(s) {
  s = String(s).replace(/\s+/g, ' ').trim();
  if (!s) return null;
  const c = s.indexOf(',');
  if (c > 0) return { last: cap(s.slice(0, c).trim()), ini: initials(s.slice(c + 1)) };
  const t = s.replace(/\./g, '. ').split(/\s+/).filter(Boolean);
  if (t.length === 1) return { last: cap(t[0]), ini: '' };
  if (t.length > 4) return { last: s, ini: '' };
  let i;
  if (t.some(isInit)) i = isInit(t[0]) ? t.length - 1 : t.findIndex(x => !isInit(x));
  else if (t.length === 3 && patron(t[2])) i = 0;
  else if (t.length === 3 && patron(t[1])) i = 2;
  else i = /[а-яё]/i.test(s) ? 0 : t.length - 1;
  return { last: cap(t[i]), ini: initials(t.filter((_, k) => k !== i).join(' ')) };
}
function parseAuthors(str) {
  const out = [];
  for (const chunk of String(str || '').split(';')) {
    const p = chunk.split(',').map(x => x.trim()).filter(Boolean);
    if (p.length === 2 && !/\s/.test(p[0]) && (p[1].split(/\s+/).every(isInit) || isInit(p[1].replace(/\s/g, '').slice(0, 2)))) out.push(parseName(chunk));
    else p.forEach(x => out.push(parseName(x)));
  }
  return out.filter(Boolean);
}
const clean = s => new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
function tidyTitle(s) {
  s = clean(s).replace(/\s*\.$/, '');
  if (s.length > 8 && s === s.toUpperCase() && /[А-ЯЁA-Z]{4}/.test(s)) {
    s = (s[0] + s.slice(1).toLowerCase()).replace(/(росси[йи]\p{L}*|москв\p{L}*)/gu, w => w[0].toUpperCase() + w.slice(1)).replace(/(?<!\p{L})(рф|ссср|еаэс|ввп|сша)(?!\p{L})/gu, w => w.toUpperCase());
  }
  return s;
}
const dot = s => /[.?!…]$/.test(s) ? s : s + '.';
function formatGost(r) {
  const a = parseAuthors(r.authors), n = a.length;
  const person = x => (x.ini ? x.ini + ' ' : '') + x.last;
  let s = (r.title || '[название]').trim().replace(/\.$/, '');
  if (n && n <= 3) s = a[0].last + (a[0].ini ? ', ' + a[0].ini : '') + ' ' + s;
  if (n) s += ' / ' + (n <= 4 ? a.map(person).join(', ') : a.slice(0, 3).map(person).join(', ') + ' [и др.]');
  const part = t => { s = dot(s) + ' — ' + t; };
  const url = () => { if (r.url) part(`URL: ${r.url} (дата обращения: ${r.access || today()})`); };
  if (r.kind === 'book') {
    part([[r.city, r.publisher].filter(Boolean).join(' : '), r.year || '[год]'].filter(Boolean).join(', '));
    if (r.pages) part(r.pages.replace(/\s*с\.?$/i, '') + ' с');
    if (r.isbn) part('ISBN ' + r.isbn);
    part('Текст : ' + (r.url ? 'электронный' : 'непосредственный'));
    url();
  } else if (r.kind === 'web') {
    part('Текст : электронный // ' + (r.journal || '[название сайта]') + ' : [сайт]');
    if (r.year) part(r.year);
    url();
  } else {
    part('Текст : ' + (r.url || r.doi ? 'электронный' : 'непосредственный') + ' // ' + (r.journal || '[название журнала]'));
    part(r.year || '[год]');
    const vi = [r.volume && 'Т. ' + r.volume, r.issue && '№ ' + r.issue].filter(Boolean).join(', ');
    if (vi) part(vi);
    if (r.pages) part('С. ' + r.pages.replace(/\s*с\.?$/i, '').replace(/\s*[-—–]\s*/g, '–'));
    url();
    if (r.doi) part('DOI ' + r.doi);
  }
  return dot(s);
}
function missing(r) {
  const m = [];
  if (!r.title) m.push('название');
  if (!r.authors && r.kind !== 'web') m.push('авторы');
  if (r.kind === 'web') { if (!r.journal) m.push('название сайта'); if (!r.url) m.push('ссылка'); }
  else if (!r.year) m.push('год');
  if (r.kind === 'article') { if (!r.journal) m.push('журнал'); if (!r.pages) m.push('страницы'); }
  if (r.kind === 'book') { if (!r.publisher) m.push('издательство'); if (!r.pages) m.push('объем'); }
  return m;
}
const newRecord = (o = {}) => Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), kind: 'article', authors: '', title: '', journal: '', year: '', volume: '', issue: '', pages: '', publisher: '', city: '', isbn: '', url: '', doi: '', access: today() }, o);
const authorLine = list => list.map(parseName).filter(Boolean).map(x => x.last + (x.ini ? ' ' + x.ini : '')).join('; ');
function fromCrossref(w) {
  const first = v => clean(Array.isArray(v) ? v[0] : v);
  const names = (w.author || []).map(a => a.family ? (a.given ? (/\s/.test(a.given.trim()) && !a.family.includes(' ') && patron(a.family) ? `${a.given} ${a.family}` : `${a.family}, ${a.given}`) : a.family) : a.name).filter(Boolean);
  const book = /^(book|monograph|reference-book|edited-book)$/.test(w.type);
  const sub = first(w.subtitle);
  return newRecord({
    kind: book ? 'book' : 'article',
    authors: authorLine(names),
    title: tidyTitle(first(w.title)) + (sub ? ' : ' + tidyTitle(sub).toLowerCase() : ''),
    journal: first(w['container-title']),
    year: String(w.issued?.['date-parts']?.[0]?.[0] || ''),
    volume: w.volume || '', issue: w.issue || w['journal-issue']?.issue || '', pages: w.page || '',
    publisher: book ? clean(w.publisher) : '', isbn: book ? (w.ISBN?.[0] || '') : '',
    doi: w.DOI || '', url: w.DOI ? 'https://doi.org/' + w.DOI : (w.URL || '')
  });
}
function fromOpenAlex(w) {
  const src = w.primary_location?.source, b = w.biblio || {};
  const doi = (w.doi || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  return newRecord({
    authors: authorLine((w.authorships || []).map(a => a.raw_author_name || a.author?.display_name).filter(Boolean)),
    title: tidyTitle(w.title || w.display_name), journal: clean(src?.display_name),
    year: String(w.publication_year || ''), volume: b.volume || '', issue: b.issue || '',
    pages: b.first_page ? b.first_page + (b.last_page && b.last_page !== b.first_page ? '–' + b.last_page : '') : '',
    doi, url: w.doi || w.primary_location?.landing_page_url || ''
  });
}
async function getJSON(url, opts = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(url, { ...opts, signal: c.signal });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return await r.json();
  } finally { clearTimeout(t); }
}
const sameSource = (a, b) => (a.doi && a.doi.toLowerCase() === (b.doi || '').toLowerCase()) || (a.url && a.url === b.url);
