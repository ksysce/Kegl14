(() => {
  let list = store.get('sources', []);
  const open = new Set(), fresh = new Set();
  const save = () => { if (!store.set('sources', list)) toast('Браузер не дает сохранить список. Скопируйте его перед уходом.'); };
  const FIELDS = [
    ['authors', 'Авторы через точку с запятой', 'Иванов И. И.; Петров П. П.'], ['title', 'Название'],
    ['journal', { article: 'Журнал', web: 'Название сайта' }], ['publisher', { book: 'Издательство' }], ['city', { book: 'Город' }, 'Москва', 'h'],
    ['year', 'Год', '', 'h'], ['volume', { article: 'Том' }, '', 'h'], ['issue', { article: 'Номер' }, '', 'h'],
    ['pages', { article: 'Страницы', book: 'Всего страниц' }, '', 'h'], ['isbn', { book: 'ISBN' }, '', 'h'],
    ['url', 'Ссылка'], ['doi', { article: 'DOI' }], ['access', { article: 'Дата обращения', web: 'Дата обращения', book: 'Дата обращения' }, '', 'h']
  ];
  const sorted = () => {
    if (!$('sort').checked) return [...list];
    const key = r => formatGost(r).toLowerCase();
    const lat = s => /^[a-z]/.test(s) ? 1 : 0;
    return [...list].sort((a, b) => { const x = key(a), y = key(b); return lat(x) - lat(y) || x.localeCompare(y, 'ru'); });
  };
  const numbered = () => sorted().map((r, i) => `${i + 1}. ${formatGost(r)}`);

  function card(r, i) {
    const c = el('article', { className: fresh.delete(r.id) ? 'rec pop' : 'rec', id: 'r' + r.id });
    const num = el('span', { className: 'num' }), text = el('span'), miss = el('p', { className: 'miss' });
    const refresh = () => {
      text.textContent = formatGost(r); num.textContent = i + 1 + '.';
      const m = missing(r);
      miss.textContent = m.length ? 'Проверьте, не хватает: ' + m.join(', ') : '';
      miss.hidden = !m.length; c.classList.toggle('need', !!m.length);
    };
    const btn = (t, cls, fn) => el('button', { type: 'button', className: 'btn small ' + cls, textContent: t, onclick: fn });
    const editor = el('div', { className: 'grid', hidden: !open.has(r.id) });
    const build = () => {
      const kind = el('select', {}, ...[['article', 'Статья из журнала'], ['web', 'Страница сайта'], ['book', 'Книга']].map(([value, textContent]) => el('option', { value, textContent })));
      kind.value = r.kind;
      kind.onchange = () => { r.kind = kind.value; build(); refresh(); save(); };
      editor.replaceChildren(el('label', { className: 'f' }, el('span', { textContent: 'Тип источника' }), kind));
      for (const [key, label, ph, cls] of FIELDS) {
        const name = typeof label === 'string' ? label : label[r.kind];
        if (!name) continue;
        const input = el('input', { value: r[key] || '', placeholder: ph || '' });
        input.oninput = () => { r[key] = input.value.trim(); refresh(); save(); };
        editor.append(el('label', { className: 'f ' + (cls || '') }, el('span', { textContent: name }), input));
      }
    };
    build();
    const edit = btn(open.has(r.id) ? 'Свернуть' : 'Изменить', 'sec', () => {
      editor.hidden = !editor.hidden;
      editor.hidden ? open.delete(r.id) : open.add(r.id);
      edit.textContent = editor.hidden ? 'Изменить' : 'Свернуть';
      if (editor.hidden) render();
    });
    c.append(el('p', { className: 'cite' }, num, text), miss,
      el('div', { className: 'actions' },
        btn('Копировать', '', () => copyText(formatGost(r), 'Запись скопирована')), edit,
        btn('Удалить', 'del', () => { list = list.filter(x => x !== r); save(); render(); })),
      editor);
    refresh();
    return c;
  }
  function render() {
    $('list').replaceChildren(...sorted().map(card));
    $('empty').hidden = list.length > 0;
    $('bulk').hidden = !list.length;
    $('count').textContent = list.length ? `Ваш список: ${list.length}` : 'Ваш список';
  }

  /* ---------- получение данных по ссылке ---------- */
  const findDoi = s => {
    let t = s; try { t = decodeURIComponent(s); } catch {}
    const m = t.match(/10\.\d{4,9}\/[^\s"<>?#]+/);
    return m ? m[0].replace(/[.,;)\]]+$/, '').replace(/\/(full|abstract|pdf|fulltext)$/i, '') : '';
  };
  async function byDoi(doi) {
    try { return fromCrossref((await getJSON('https://api.crossref.org/works/' + encodeURIComponent(doi))).message); }
    catch (e) {
      if (e.status !== 404) throw e;
      const w = await getJSON('https://doi.org/' + encodeURI(doi), { headers: { Accept: 'application/vnd.citationstyles.csl+json' } });
      return fromCrossref({ ...w, DOI: w.DOI || doi, type: w.type === 'book' ? 'book' : 'journal-article' });
    }
  }
  async function byUrl(url) {
    const q = new URLSearchParams({ url });
    const meta = (key, name, all) => {
      q.set(`data.${key}.${all ? 'selectorAll' : 'selector'}`, `meta[name="${name}"]`);
      q.set(`data.${key}.attr`, 'content');
    };
    meta('ctitle', 'citation_title'); meta('cauthors', 'citation_author', true); meta('cjournal', 'citation_journal_title');
    meta('cdate', 'citation_publication_date'); meta('cyear', 'citation_year'); meta('cvol', 'citation_volume'); meta('cissue', 'citation_issue');
    meta('cfirst', 'citation_firstpage'); meta('clast', 'citation_lastpage'); meta('cdoi', 'citation_doi');
    const d = (await getJSON('https://api.microlink.io/?' + q)).data || {};
    const str = v => clean(Array.isArray(v) ? v[0] : v || '');
    const authors = [].concat(d.cauthors || []).filter(Boolean).map(clean);
    const host = new URL(url).hostname.replace(/^www\./, '');
    const scholarly = !!(d.cjournal || authors.length && d.ctitle);
    const doi = findDoi(str(d.cdoi));
    if (doi) { try { const r = await byDoi(doi); if (r.title) return r; } catch {} }
    let title = str(d.ctitle) || str(d.title);
    if (/^(403|404|access denied|just a moment|attention required|are you a robot|доступ|вы робот|проверка)/i.test(title)) title = '';
    const year = (str(d.cyear) || str(d.cdate) || str(d.date)).match(/(19|20)\d\d/)?.[0] || '';
    return newRecord({
      kind: scholarly ? 'article' : 'web',
      authors: authorLine(authors.length ? authors : (d.author && !/https?:|\.(ru|com)$/i.test(str(d.author)) ? [str(d.author)] : [])),
      title: tidyTitle(title),
      journal: scholarly ? str(d.cjournal) : (str(d.publisher) || host),
      year, volume: str(d.cvol), issue: str(d.cissue),
      pages: d.cfirst ? str(d.cfirst) + (d.clast ? '–' + str(d.clast) : '') : '',
      url, doi
    });
  }
  const status = (t, bad) => { $('status').textContent = t; $('status').classList.toggle('bad', !!bad); };

  $('add').addEventListener('submit', async e => {
    e.preventDefault();
    const lines = $('links').value.split(/\n+/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) return status('Вставьте ссылку или DOI в поле выше.', true);
    $('go').disabled = true;
    const failed = [], notes = [];
    let added = 0;
    for (const [i, line] of lines.entries()) {
      status(lines.length > 1 ? `Читаю источник ${i + 1} из ${lines.length}…` : 'Читаю источник…');
      const doi = findDoi(line);
      let url = /^https?:\/\//i.test(line) ? line : /^[\w.-]+\.[a-zа-я]{2,}\//i.test(line) ? 'https://' + line : '';
      try { if (url) new URL(url); } catch { url = ''; }
      if (!doi && !url) { failed.push(line); notes.push('это не похоже на ссылку или DOI'); continue; }
      let r = null;
      try { if (doi) r = await byDoi(doi); } catch (err) { if (!url) notes.push(err.status === 404 ? 'DOI не найден' : 'база DOI не отвечает'); }
      if (!r && url) {
        try { r = await byUrl(url); }
        catch (err) {
          notes.push(err.status === 429 ? 'дневной лимит чтения ссылок исчерпан' : 'сайт не отдал данные');
          r = newRecord({ kind: 'web', url, journal: new URL(url).hostname.replace(/^www\./, '') });
        }
      }
      if (!r) { failed.push(line); continue; }
      if (list.some(x => sameSource(x, r))) { notes.push('этот источник уже в списке'); continue; }
      if (!r.title || missing(r).length) open.add(r.id);
      fresh.add(r.id); list.push(r); added++; save(); render();
    }
    $('go').disabled = false;
    $('links').value = failed.join('\n');
    const why = [...new Set(notes)].join('; ');
    status((added ? `Добавлено: ${added}.` : 'Ничего не добавлено.') + (why ? ' ' + why[0].toUpperCase() + why.slice(1) + '.' : ''), !!why);
  });
  $('manual').addEventListener('click', () => {
    const r = newRecord();
    list.push(r); open.add(r.id); fresh.add(r.id); save(); render();
    $('r' + r.id).scrollIntoView({ behavior: 'smooth' });
  });
  $('sort').checked = store.get('sort', true);
  $('sort').addEventListener('change', () => { store.set('sort', $('sort').checked); render(); });
  $('copyAll').addEventListener('click', () => copyText(numbered().join('\n'), 'Список скопирован'));
  $('wordList').addEventListener('click', () => {
    const body = wPara('СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ', { b: true, line: 360 }) +
      numbered().map(t => wPara(t, { align: 'both', first: 12.5, line: 360 })).join('');
    download(makeDocx({ body, margins: { l: 30, r: 15, t: 20, b: 20 } }), 'Список источников.docx');
    toast('Файл Word готов');
  });
  $('wipe').addEventListener('click', () => { if (confirm('Удалить весь список?')) { list = []; save(); render(); } });
  addEventListener('pageshow', e => { if (e.persisted) { list = store.get('sources', []); render(); } });
  render();
})();
