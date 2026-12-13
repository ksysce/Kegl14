(() => {
  const form = $('form'), a4 = $('a4'), box = $('box');
  box.append(el('div', { className: 'slide', id: 'slide', hidden: true }));
  const HEADER = 'МИНОБРНАУКИ РОССИИ\nФедеральное государственное бюджетное образовательное учреждение\nвысшего образования\n«МИРЭА – Российский технологический университет»\nРТУ МИРЭА';
  const DEF = { emblem: true, kind: 'course', verb: 'Выполнил', role: 'auto', city: 'Москва', header: HEADER, ml: '30', mr: '15', mt: '20', mb: '20' };
  const KIND = {
    course: ['КУРСОВАЯ РАБОТА', 'Руководитель'], project: ['КУРСОВОЙ ПРОЕКТ', 'Руководитель'],
    practical: ['ОТЧЕТ ПО ПРАКТИЧЕСКОЙ РАБОТЕ', 'Принял'], lab: ['ОТЧЕТ ПО ЛАБОРАТОРНОЙ РАБОТЕ', 'Принял'],
    report: ['РЕФЕРАТ', 'Проверил'], talk: ['ДОКЛАД', 'Проверил'], essay: ['ЭССЕ', 'Проверил'], control: ['КОНТРОЛЬНАЯ РАБОТА', 'Проверил'],
    study: ['ОТЧЕТ ПО УЧЕБНОЙ ПРАКТИКЕ', 'Руководитель'], work: ['ОТЧЕТ ПО ПРОИЗВОДСТВЕННОЙ ПРАКТИКЕ', 'Руководитель'], custom: ['', 'Проверил']
  };
  let custom = store.get('logo', null), builtin = null;
  let logo = custom;
  let mode = store.get('mode', 'doc'), style = store.get('style', 'bright');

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
    logo = d.emblem ? custom || builtin : null;
    $('nologo').hidden = !custom;
    const any = custom || builtin;
    $('thumb').replaceChildren(any ? el('img', { src: any.url, alt: 'Герб' }) : 'нет');
    $('gerbhint').textContent = any ? (custom ? 'Используется ваш файл.' : 'Используется герб из файлов сайта.') : 'Загрузите PNG или JPG с гербом. Он запомнится на этом устройстве.';
    $('mode').dataset.on = mode;
    for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.v === mode);
    for (const b of $('styles').children) b.setAttribute('aria-pressed', b.dataset.v === style);
    const slide = mode === 'slide';
    $('styles').hidden = !slide; $('print').hidden = slide;
    form.querySelectorAll('[data-doc]').forEach(n => n.hidden = slide);
    $('docx').textContent = slide ? 'Скачать PowerPoint' : 'Скачать Word';
    $('exporthint').textContent = slide ? 'Файл .pptx с одним слайдом 16:9. Текст в нем можно править.' : 'Для сдачи берите Word: поля и шрифт в нем точные. PDF через печать лучше получается с компьютера.';
    if (slide) return renderSlide(d);
    a4.hidden = false; $('slide').hidden = true;
    a4.style.padding = `${mg.t}mm ${mg.r}mm ${mg.b}mm ${mg.l}mm`;
    const body = el('div', { className: 'body' });
    if (logo) body.append(el('img', { src: logo.url, alt: '', onload: fit }));
    else if (d.emblem) body.append(el('label', { className: 'emblemslot', htmlFor: 'logo', textContent: 'герб' }));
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
    const sheet = mode === 'slide' ? $('slide') : a4;
    const k = box.clientWidth / sheet.offsetWidth;
    sheet.style.transform = `scale(${k})`;
    box.style.height = sheet.offsetHeight * k + 'px';
    const body = mode === 'slide' ? null : a4.querySelector('.body');
    let over = body && body.scrollHeight > body.clientHeight + 2;
    if (mode === 'slide') over = [...$('slide').querySelectorAll('div')].some(n => n.scrollHeight > n.clientHeight + 3);
    $('over').hidden = !over;
  }

  /* ---------- слайд 16:9: одна модель для предпросмотра и PowerPoint ---------- */
  const LOOK = {
    plain: { bg: ['FFFFFF'], text: '000000', soft: '000000', font: 'Times New Roman', plain: true },
    light: { bg: ['FFFFFF'], text: '17123F', soft: '5C5884', bar: ['5236E8', 'D63AA8'] },
    bright: { bg: ['3B2FD9', 'A533E0', 'F0437E'], text: 'FFFFFF', soft: 'F1E9FF' },
    dark: { bg: ['0F0C2B', '2A1C66'], text: 'FFFFFF', soft: 'BDB6EE', bar: ['8A6CFF', 'FF5F95'] }
  };
  const DOING = { course: 'к курсовой работе', project: 'к курсовому проекту', practical: 'к практической работе', lab: 'к лабораторной работе', report: 'к реферату', talk: 'к докладу', study: 'по учебной практике', work: 'по производственной практике' };
  function slideModel(d) {
    const m = model(d), c = LOOK[style] || LOOK.bright;
    const need = l => '\u0001' + l + '\u0001';
    const head = (d.header || HEADER).split('\n').map(s => s.trim()).filter(Boolean);
    const uni = head.length > 3 ? [head[0], head[head.length - 2]] : head;
    const inst = [m.lines[head.length].t, m.lines[head.length + 1].t].join(', ');
    const topic = unquote(d.topic.replace(/\s+/g, ' ')) || need('тема');
    const size = topic.length > 150 ? 32 : topic.length > 90 ? 38 : topic.length > 50 ? 46 : 56;
    const what = 'Презентация ' + (DOING[d.kind] ? DOING[d.kind] + (d.number ? ' № ' + d.number : '') + ' ' : '') + 'по дисциплине «' + (unquote(d.subject) || need('дисциплина')) + '»';
    const left = logo ? 200 : 88;
    const teacher = m.rows[m.rows.length - 1], students = m.rows.slice(0, -1);
    const t = (text, sz, o = {}) => ({ t: text, sz, color: c.text, ...o });
    if (c.plain) {
      /* строгий вариант: все по центру, черным по белому, без декора */
      const mid = (y, h, anchor, lines) => ({ x: 88, y, w: 1104, h, anchor, align: 'center', lines });
      const top = logo ? 132 : 40;
      return {
        c, logo,
        boxes: [
          mid(top, 100, 'top', [...uni.map((x, i) => t(x, 20, { b: i > 0 })), t(inst, 18)]),
          mid(246, 40, 'bottom', [t(what, 22)]),
          mid(296, 192, 'middle', [t(topic, Math.min(size, 48), { b: true })]),
          { x: 88, y: 504, w: 540, h: 140, anchor: 'bottom', lines: [t(students[0][0], 20), ...students.map(r => t(r[1], students.length > 3 ? 18 : 22))] },
          { x: 692, y: 504, w: 500, h: 140, anchor: 'bottom', align: 'right', lines: [t(teacher[0] || 'Преподаватель', 20), t(teacher[1], 22)] },
          mid(664, 32, 'middle', [t(m.foot, 18)])
        ]
      };
    }
    return {
      c, logo,
      boxes: [
        { x: left, y: 48, w: 1200 - left, h: 112, anchor: 'middle', lines: [...uni.map((x, i) => t(x, 20, { b: i > 0, color: i ? c.text : c.soft })), t(inst, 18, { color: c.soft })] },
        { x: 88, y: 200, w: 1112, h: 64, anchor: 'bottom', lines: [t(what, 22, { color: c.soft })] },
        { x: 88, y: 278, w: 1112, h: 200, anchor: 'top', lines: [t(topic, size, { b: true })] },
        { x: 88, y: 500, w: 560, h: 140, anchor: 'bottom', lines: [t(students[0][0], 18, { color: c.soft }), ...students.map(r => t(r[1], students.length > 3 ? 18 : 24, { b: true }))] },
        { x: 672, y: 500, w: 528, h: 140, anchor: 'bottom', align: 'right', lines: [t(teacher[0] || 'Преподаватель', 18, { color: c.soft }), t(teacher[1], 24, { b: true })] },
        { x: 88, y: 664, w: 1112, h: 32, anchor: 'middle', align: 'center', lines: [t(m.foot, 15, { color: c.soft })] }
      ]
    };
  }
  const grad = (cols, deg = 135) => cols.length > 1 ? `linear-gradient(${deg}deg,${cols.map(x => '#' + x).join(',')})` : '#' + cols[0];
  function renderSlide(d) {
    const s = slideModel(d), node = $('slide');
    a4.hidden = true; node.hidden = false;
    node.style.background = grad(s.c.bg);
    node.style.fontFamily = s.c.font ? "'Times New Roman','Liberation Serif',serif" : '';
    node.replaceChildren();
    const rect = (css) => { const n = el('div'); n.style.cssText = css; node.append(n); return n; };
    if (s.c.bar) rect(`left:0;top:0;width:28px;height:720px;background:${grad(s.c.bar, 180)}`);
    if (s.logo && s.c.plain) {
      const img = el('img', { src: s.logo.url, alt: '' }); img.style.cssText = 'left:595px;top:32px;width:90px;height:90px;filter:grayscale(1)'; node.append(img);
    } else if (s.logo) {
      rect('left:84px;top:54px;width:100px;height:100px;border-radius:14px;background:#fff');
      const img = el('img', { src: s.logo.url, alt: '' }); img.style.cssText = 'left:90px;top:60px;width:88px;height:88px'; node.append(img);
    }
    for (const b of s.boxes) {
      const n = rect(`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;justify-content:${{ top: 'flex-start', middle: 'center', bottom: 'flex-end' }[b.anchor]};text-align:${b.align || 'left'}`);
      for (const l of b.lines) {
        const p = fill(el('p'), l.t);
        p.style.cssText = `font-size:${l.sz}px;font-weight:${l.b ? 700 : 400};color:#${l.color}`;
        n.append(p);
      }
    }
    fit();
  }
  function buildPptx() {
    const s = slideModel(read()), E = v => Math.round(v * 9525);
    const plain = x => String(x).replace(/\u0001[^\u0001]*\u0001/g, '__________');
    const solid = c => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`;
    const gradient = (cols, ang) => cols.length < 2 ? solid(cols[0]) : `<a:gradFill rotWithShape="1"><a:gsLst>${cols.map((c, i) => `<a:gs pos="${Math.round(i / (cols.length - 1) * 100000)}"><a:srgbClr val="${c}"/></a:gs>`).join('')}</a:gsLst><a:lin ang="${ang * 60000}" scaled="1"/></a:gradFill>`;
    let id = 1;
    const xfrm = (x, y, w, h) => `<a:xfrm><a:off x="${E(x)}" y="${E(y)}"/><a:ext cx="${E(w)}" cy="${E(h)}"/></a:xfrm>`;
    const shape = (x, y, w, h, fillXml, geom = 'rect') => `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="s${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, w, h)}<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>${fillXml}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
    let tree = '';
    if (s.c.bar) tree += shape(0, 0, 28, 720, gradient(s.c.bar, 90));
    const files = { ...PPTX_BASE };
    let media = null;
    if (s.logo) {
      const k = Math.min((s.c.plain ? 90 : 88) / s.logo.w, (s.c.plain ? 90 : 88) / s.logo.h), w = s.logo.w * k, h = s.logo.h * k;
      const [bx, by, bs] = s.c.plain ? [595, 32, 90] : [90, 60, 88];
      if (!s.c.plain) tree += shape(84, 54, 100, 100, solid('FFFFFF'), 'roundRect');
      tree += `<p:pic><p:nvPicPr><p:cNvPr id="${++id}" name="gerb"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId9">${s.c.plain ? '<a:grayscl/>' : ''}</a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(bx + (bs - w) / 2, by + (bs - h) / 2, w, h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
      media = Uint8Array.from(atob(s.logo.url.split(',')[1]), ch => ch.charCodeAt(0));
      const rels = 'ppt/slides/_rels/slide1.xml.rels';
      files[rels] = files[rels].replace('</Relationships>', '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/gerb.png"/></Relationships>');
    }
    for (const b of s.boxes) {
      const paras = b.lines.map(l => {
        const rpr = `lang="ru-RU" sz="${Math.round(l.sz * 75)}" b="${l.b ? 1 : 0}" dirty="0"`;
        return `<a:p><a:pPr algn="${{ right: 'r', center: 'ctr' }[b.align] || 'l'}"/><a:r><a:rPr ${rpr}>${solid(l.color)}<a:latin typeface="${s.c.font || 'Arial'}"/><a:cs typeface="${s.c.font || 'Arial'}"/></a:rPr><a:t>${xml(plain(l.t))}</a:t></a:r></a:p>`;
      }).join('');
      tree += `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="t${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(b.x, b.y, b.w, b.h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${{ top: 't', middle: 'ctr', bottom: 'b' }[b.anchor]}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody></p:sp>`;
    }
    files['ppt/slides/slide1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr>${gradient(s.c.bg, 30)}<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${tree}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
    const list = Object.entries(files);
    if (media) list.push(['ppt/media/gerb.png', media]);
    return zip(list, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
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
      custom = { url: c.toDataURL('image/png'), w: c.width, h: c.height };
      form.elements.emblem.checked = true;
      if (!store.set('logo', custom)) toast('Герб не сохранится после закрытия: картинка слишком большая');
      URL.revokeObjectURL(src); render();
    };
    img.onerror = () => toast('Не получилось открыть картинку. Нужен PNG или JPG.');
    img.src = src;
  });
  $('nologo').addEventListener('click', () => { custom = null; store.set('logo', null); $('logo').value = ''; render(); });
  $('clear').addEventListener('click', () => {
    if (!confirm('Очистить все поля титульника?')) return;
    wiping = true; clearTimeout(saving); form.reset(); store.set('title', {}); store.set('logo', null); location.reload();
  });
  $('docx').addEventListener('click', () => {
    const name = shortName(read().student.split('\n')[0]).replace(/[^\p{L}\d ]/gu, '').trim();
    if (mode === 'slide') download(buildPptx(), `Титульный слайд${name ? ' ' + name : ''}.pptx`);
    else download(buildDocx(), `Титульный лист${name ? ' ' + name : ''}.docx`);
    toast(mode === 'slide' ? 'Презентация готова' : 'Файл Word готов');
  });
  $('print').addEventListener('click', () => window.print());
  if ('IntersectionObserver' in window) new IntersectionObserver(([x]) => $('jump').hidden = x.isIntersecting).observe($('preview'));
  const pick = (id, set) => $(id).addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (v) { set(v); render(); } });
  pick('mode', v => { mode = v; store.set('mode', v); });
  pick('styles', v => { style = v; store.set('style', v); });
  /* если в репозитории лежит gerb.png (или .jpg), подставляем его сам */
  (function find(names) {
    if (!names.length) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 500 / Math.max(img.width, img.height));
      const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      try { builtin = { url: c.toDataURL('image/png'), w: c.width, h: c.height }; render(); } catch {}
    };
    img.onerror = () => find(names.slice(1));
    img.src = names[0];
  })(['gerb.png', 'gerb.PNG', 'gerb.jpg', 'gerb.JPG', 'gerb.jpeg', 'gerb.JPEG']);
  new ResizeObserver(fit).observe(box);
  render();
})();
