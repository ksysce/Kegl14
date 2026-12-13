(() => {
  const form = $('form'), a4 = $('a4'), box = $('box');
  const HEADER = 'МИНОБРНАУКИ РОССИИ\nФедеральное государственное бюджетное образовательное учреждение\nвысшего образования\n«МИРЭА – Российский технологический университет»\nРТУ МИРЭА';
  const DEF = { kind: 'course', verb: 'Выполнил', role: 'auto', city: 'Москва', header: HEADER, ml: '30', mr: '15', mt: '20', mb: '20' };
  const KIND = {
    course: ['КУРСОВАЯ РАБОТА', 'Руководитель'], project: ['КУРСОВОЙ ПРОЕКТ', 'Руководитель'],
    practical: ['ОТЧЕТ ПО ПРАКТИЧЕСКОЙ РАБОТЕ', 'Принял'], lab: ['ОТЧЕТ ПО ЛАБОРАТОРНОЙ РАБОТЕ', 'Принял'],
    report: ['РЕФЕРАТ', 'Проверил'], talk: ['ДОКЛАД', 'Проверил'], essay: ['ЭССЕ', 'Проверил'], control: ['КОНТРОЛЬНАЯ РАБОТА', 'Проверил'],
    study: ['ОТЧЕТ ПО УЧЕБНОЙ ПРАКТИКЕ', 'Руководитель'], work: ['ОТЧЕТ ПО ПРОИЗВОДСТВЕННОЙ ПРАКТИКЕ', 'Руководитель'], custom: ['', 'Проверил']
  };
  let logo = store.get('logo', null);

  const saved = store.get('title', {});
  for (const e of form.elements) {
    if (!e.name) continue;
    const v = saved[e.name] ?? DEF[e.name];
    if (e.type === 'checkbox') e.checked = !!v; else if (v !== undefined) e.value = v;
  }
  const read = () => {
    const d = {};
    for (const e of form.elements) if (e.name) d[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim();
    return d;
  };

  const shortName = s => {
    const p = parseName(s);
    return p ? (p.ini ? p.ini + ' ' : '') + p.last : '';
  };
  /* снимаем внешние кавычки, а внутренние меняем на „лапки“ */
  const unquote = s => (/^[«"“„].*[»"”“]$/.test(s) && !/[»”]./.test(s.slice(0, -1)) ? s.slice(1, -1) : s)
    .replace(/«/g, '„').replace(/»/g, '“');

  /* Одна модель листа для предпросмотра и для Word */
  function model(d) {
    const need = label => '\u0001' + label + '\u0001';
    const lines = [];
    const add = (t, o = {}) => lines.push({ t, ...o });
    const head = (d.header || HEADER).split('\n').map(s => s.trim()).filter(Boolean);
    head.forEach((t, i) => add(t, { sz: 12, b: head.length > 2 && i >= head.length - 2 }));
    const inst = d.institute || need('институт');
    add(inst, { sz: 14, before: 14 });
    add(d.department ? (/^кафедра/i.test(d.department) ? d.department : 'Кафедра ' + d.department) : 'Кафедра ' + need('название'), { sz: 14 });

    let kind = d.kind === 'custom' ? (d.custom || need('тип работы')) : KIND[d.kind][0];
    if (d.kind === 'custom') kind = kind.startsWith('\u0001') ? kind : kind.toUpperCase();
    if (d.number) kind += ' № ' + d.number;
    add(kind, { sz: 16, b: true, before: 60 });
    add('по дисциплине', { before: 8 });
    add('«' + (unquote(d.subject) || need('дисциплина')) + '»');
    const noTopicNeeded = ['practical', 'lab', 'study', 'work', 'control'].includes(d.kind);
    if (d.topic || !noTopicNeeded) add('на тему «' + (unquote(d.topic.replace(/\s+/g, ' ')) || need('тема')) + '»', { before: 8, b: d.kind === 'course' || d.kind === 'project' });
    if (d.variant) add('Вариант ' + d.variant, { before: 8 });

    const students = d.student.split('\n').map(shortName).filter(Boolean);
    if (!students.length) students.push(need('ФИО студента'));
    const verb = students.length > 1 ? 'Выполнили' : d.verb;
    const who = `${verb} ${verb === 'Выполнили' ? 'студенты' : verb === 'Выполнила' ? 'студентка' : 'студент'}${d.course ? ' ' + d.course + ' курса' : ''} группы ${d.group || need('группа')}`;
    const rows = students.map((s, i) => [i ? '' : who, s]);
    const role = d.role === 'auto' ? KIND[d.kind][1] : d.role;
    const teacher = [role, [d.position, d.degree].filter(Boolean).join(', ')].filter(Boolean).join(' ');
    rows.push([teacher, shortName(d.teacher) || need('ФИО преподавателя')]);

    const extra = [];
    const date = d.date ? d.date.split('-').reverse().join('.') : '';
    if (d.showDate) extra.push('Дата сдачи: ' + (date || '«___» ____________ 20___ г.'));
    if (d.grade) extra.push('Оценка: ________________', 'Дата защиты: «___» ____________ 20___ г.');
    const year = d.date ? d.date.slice(0, 4) : String(new Date().getFullYear());
    return { lines, rows, extra, foot: ((d.city || 'Москва') + ' ' + year).trim() };
  }

  const num = (v, def) => { const n = parseFloat(String(v).replace(',', '.')); return n >= 0 && n <= 60 ? n : def; };
  const margins = d => ({ l: num(d.ml, 30), r: num(d.mr, 15), t: num(d.mt, 20), b: num(d.mb, 20) });

  function fill(node, text) {
    String(text).split('\u0001').forEach((p, i) => node.append(i % 2 ? el('mark', { textContent: p }) : p));
    return node;
  }
  function render() {
    const d = read(), m = model(d), mg = margins(d);
    form.querySelector('[data-only=custom]').hidden = d.kind !== 'custom';
    $('nologo').hidden = !logo;
    a4.style.padding = `${mg.t}mm ${mg.r}mm ${mg.b}mm ${mg.l}mm`;
    const body = el('div', { className: 'body' });
    if (logo) body.append(el('img', { src: logo.url, alt: '', onload: fit }));
    const para = (l) => {
      const p = fill(el('p'), l.t);
      p.style.cssText = `text-align:${l.align || 'center'};font-size:${l.sz || 14}pt;font-weight:${l.b ? 700 : 400};margin-top:${l.before || 0}pt`;
      return p;
    };
    m.lines.forEach(l => body.append(para(l)));
    const table = el('table');
    table.style.cssText = 'margin-top:60pt;font-size:14pt';
    table.innerHTML = '<colgroup><col style="width:50%"><col style="width:22%"><col style="width:28%"></colgroup>';
    for (const [who, name] of m.rows) {
      const tr = table.insertRow();
      fill(tr.insertCell(), who).style.paddingTop = '14pt';
      const sign = tr.insertCell(); sign.textContent = '__________'; sign.style.textAlign = 'center';
      fill(tr.insertCell(), name).style.textAlign = 'right';
    }
    body.append(table);
    m.extra.forEach((t, i) => body.append(para({ t, align: 'left', before: i ? 6 : 24 })));
    a4.replaceChildren(body, el('div', { className: 'foot', textContent: m.foot }));
    fit();
  }
  function fit() {
    const k = box.clientWidth / a4.offsetWidth;
    a4.style.transform = `scale(${k})`;
    box.style.height = a4.offsetHeight * k + 'px';
    const body = a4.querySelector('.body');
    $('over').hidden = !body || body.scrollHeight <= body.clientHeight + 2;
  }

  function buildDocx() {
    const d = read(), m = model(d), mg = margins(d);
    const plain = s => String(s).replace(/\u0001[^\u0001]*\u0001/g, '__________');
    let body = m.lines.map(l => wPara(plain(l.t), l)).join('');
    const W = tw(210 - mg.l - mg.r), cols = [Math.round(W * .5), Math.round(W * .22)];
    cols.push(W - cols[0] - cols[1]);
    const cell = (i, text, align) => `<w:tc><w:tcPr><w:tcW w:w="${cols[i]}" w:type="dxa"/><w:vAlign w:val="bottom"/></w:tcPr>${wPara(text, { align, before: 14 })}</w:tc>`;
    body += wPara('', { before: 46 });
    body += `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(c => `<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>` +
      m.rows.map(([who, name]) => `<w:tr>${cell(0, plain(who), 'left')}${cell(1, '__________', 'center')}${cell(2, plain(name), 'right')}</w:tr>`).join('') + '</w:tbl>';
    body += m.extra.map((t, i) => wPara(t, { align: 'left', before: i ? 6 : 24 })).join('') || wPara('', { sz: 2 });
    let image = null;
    if (logo) {
      const k = Math.min(40 / logo.w, 28 / logo.h);
      const bin = atob(logo.url.split(',')[1]);
      image = { bytes: Uint8Array.from(bin, c => c.charCodeAt(0)), ext: logo.url.startsWith('data:image/png') ? 'png' : 'jpeg', w: logo.w * k, h: logo.h * k };
    }
    return makeDocx({ body, footer: wPara(m.foot), margins: mg, image });
  }

  let saving, wiping = false;
  form.addEventListener('input', e => {
    if (e.target.id === 'logo') return;
    render(); clearTimeout(saving);
    saving = setTimeout(() => store.set('title', read()), 200);
  });
  form.addEventListener('submit', e => e.preventDefault());
  addEventListener('pagehide', () => { if (!wiping) store.set('title', read()); });
  $('logo').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image(), src = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 500 / Math.max(img.width, img.height));
      const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      logo = { url: c.toDataURL('image/png'), w: c.width, h: c.height };
      store.set('logo', logo); URL.revokeObjectURL(src); render();
    };
    img.onerror = () => toast('Не получилось открыть картинку. Нужен PNG или JPG.');
    img.src = src;
  });
  $('nologo').addEventListener('click', () => { logo = null; store.set('logo', null); $('logo').value = ''; render(); });
  $('clear').addEventListener('click', () => {
    if (!confirm('Очистить все поля титульника?')) return;
    wiping = true; clearTimeout(saving); form.reset(); store.set('title', {}); store.set('logo', null); location.reload();
  });
  $('docx').addEventListener('click', () => {
    const name = shortName(read().student.split('\n')[0]).replace(/[^\p{L}\d ]/gu, '').trim();
    download(buildDocx(), `Титульный лист${name ? ' ' + name : ''}.docx`);
    toast('Файл Word готов');
  });
  $('print').addEventListener('click', () => window.print());
  if ('IntersectionObserver' in window) new IntersectionObserver(([x]) => $('jump').hidden = x.isIntersecting).observe($('preview'));
  new ResizeObserver(fit).observe(box);
  render();
})();
