(() => {
  const year = new Date().getFullYear();
  for (const [v, t] of [['', 'Любой'], [year - 3, year - 3], [year - 5, year - 5], [year - 10, year - 10]])
    $('from').append(el('option', { value: v, textContent: t }));
  const topic = (store.get('title', {}).topic || store.get('title', {}).subject || '').trim();
  $('fromTitle').hidden = !topic;
  $('fromTitle').onclick = () => { $('q').value = topic.replace(/[«»"]/g, ''); $('q').dispatchEvent(new Event('input')); $('find').requestSubmit(); };
  const links = () => {
    const q = encodeURIComponent($('q').value.trim());
    $('leninka').href = q ? 'https://cyberleninka.ru/search?q=' + q : 'https://cyberleninka.ru/';
    $('scholar').href = q ? 'https://scholar.google.com/scholar?hl=ru&q=' + q : 'https://scholar.google.com/';
  };
  $('q').addEventListener('input', links);

  const cyr = r => /[а-яё]/i.test(r.title);
  async function crossref(q, from, ru) {
    const p = new URLSearchParams({ 'query.bibliographic': q, rows: ru ? 60 : 25 });
    if (from) p.set('filter', 'from-pub-date:' + from);
    const items = (await getJSON('https://api.crossref.org/works?' + p)).message.items;
    return items.filter(w => w.title?.[0] && /^(journal-article|proceedings-article|book|monograph|book-chapter|posted-content)$/.test(w.type)).map(fromCrossref).filter(r => !ru || cyr(r));
  }
  async function openalex(q, from, ru) {
    const p = new URLSearchParams({ search: q, 'per-page': 25 });
    const f = [ru && 'language:ru', from && `from_publication_date:${from}-01-01`].filter(Boolean);
    if (f.length) p.set('filter', f.join(','));
    return (await getJSON('https://api.openalex.org/works?' + p)).results.map(fromOpenAlex).filter(r => r.title);
  }
  function show(found) {
    let list = store.get('sources', []);
    $('results').replaceChildren(...found.map((r, i) => {
      const has = list.some(x => sameSource(x, r));
      const add = el('button', { type: 'button', className: 'btn small', textContent: has ? 'Уже в списке' : 'Добавить в список', disabled: has });
      add.onclick = () => {
        list = store.get('sources', []);
        if (!list.some(x => sameSource(x, r))) list.push(r);
        if (!store.set('sources', list)) return toast('Браузер не дает сохранить список');
        add.textContent = 'Уже в списке'; add.disabled = true;
        toast(`Добавлено. В списке: ${list.length}`);
      };
      const safe = /^https?:\/\//i.test(r.url);
      return el('article', { className: 'rec res pop', style: `animation-delay:${Math.min(i, 8) * 60}ms` },
        el('h3', { textContent: r.title }),
        el('p', { textContent: [r.authors, r.journal, r.year].filter(Boolean).map(x => x.replace(/\.$/, '')).join('. ') }),
        el('div', { className: 'actions' }, add,
          safe && el('a', { className: 'btn small sec', href: r.url, target: '_blank', rel: 'noopener', textContent: 'Открыть статью' })));
    }));
    if (found.length) $('results').append(el('div', { className: 'actions', style: 'margin-top:16px' }, el('a', { className: 'btn', href: 'sources.html', textContent: 'Перейти к списку' })));
  }
  const status = (t, bad) => { $('status').textContent = t; $('status').classList.toggle('bad', !!bad); };

  $('find').addEventListener('submit', async e => {
    e.preventDefault(); links();
    const q = $('q').value.trim(), from = $('from').value, ru = $('ru').checked;
    if (q.length < 3) return status('Напишите хотя бы одно слово по теме.', true);
    $('q').blur(); $('go').disabled = true; $('results').replaceChildren(); status('Ищу…');
    const order = ru ? [openalex, crossref] : [crossref, openalex];
    let found = [], answered = false;
    for (const source of order) {
      try { found = await source(q, from, ru); answered = true; if (found.length) break; } catch {}
    }
    $('go').disabled = false;
    if (!answered) return status('Базы статей не ответили. Проверьте интернет и повторите или поищите по ссылкам ниже.', true);
    status(found.length ? `Нашлось: ${found.length}. Перед добавлением откройте статью и убедитесь, что она по теме.` : 'Ничего не нашлось. Сократите запрос до 2–3 слов или поищите по ссылкам ниже.', !found.length);
    show(found);
    try { sessionStorage.setItem('k14_search', JSON.stringify({ q, from, ru, found })); } catch {}
  });
  try {
    const last = JSON.parse(sessionStorage.getItem('k14_search'));
    if (last) { $('q').value = last.q; $('from').value = last.from; $('ru').checked = last.ru; links(); show(last.found); status(`Нашлось: ${last.found.length}.`); }
  } catch {}
})();
