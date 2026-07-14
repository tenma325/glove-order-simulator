(function () {
  'use strict';

  const catalog = window.GLOVE_CATALOG;
  const qs = (selector, scope = document) => scope.querySelector(selector);
  const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const yen = (value) => new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 }).format(Math.round(value));

  const byId = (items, id) => items.find((item) => item.id === id) || items[0];
  const colorById = (id, type = 'leather') => byId(type === 'stitch' ? catalog.stitchColors : catalog.colors, id);

  const state = structuredClone(catalog.defaults);
  const orderMeta = {
    customerName: '',
    email: '',
    tel: '',
    postal: '',
    address: '',
    note: ''
  };

  const canvases = qsa('[data-glove-canvas]');
  let canvas = qs('#builderGloveCanvas') || qs('#gloveCanvas');
  let ctx = canvas.getContext('2d');
  const admin = {
    token: sessionStorage.getItem('adminToken') || '',
    orders: [],
    current: null
  };

  function init() {
    buildBasicSelectors();
    buildColorControls();
    buildSpecSelectors();
    bindInputs();
    bindNavigation();
    bindAdmin();
    calculateAndRender();
    loadOrderSequence();
  }

  function buildBasicSelectors() {
    renderSegment('baseTypeGroup', catalog.baseTypes, 'baseType');
    renderSegment('positionGroup', catalog.positions, 'position');
    renderSelect('modelSelect', catalog.models.map(({ id, label, price }) => ({ id, label: `${label}${price ? ' +' + yen(price) : ''}` })), state.model);
    updateSizes();
    updateWebOptions();
  }

  function renderSegment(containerId, items, key) {
    const container = qs(`#${containerId}`);
    container.innerHTML = '';
    items.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice-card';
      button.dataset.key = key;
      button.dataset.value = item.id;
      button.setAttribute('aria-pressed', String(state[key] === item.id));
      const small = item.price ? `<small>${yen(item.price)}</small>` : item.multiplier ? `<small>係数 ${item.multiplier.toFixed(2)}</small>` : '';
      button.innerHTML = `<strong>${item.label}</strong>${small}`;
      button.addEventListener('click', () => {
        state[key] = item.id;
        qsa(`[data-key="${key}"]`).forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.value === item.id)));
        if (key === 'position') updateWebOptions();
        calculateAndRender();
      });
      container.appendChild(button);
    });
  }

  function renderSelect(id, items, selected) {
    const select = qs(`#${id}`);
    select.innerHTML = items.map((item) => `<option value="${escapeHtml(item.id)}" ${item.id === selected ? 'selected' : ''}>${escapeHtml(item.label)}</option>`).join('');
  }

  function updateSizes() {
    const model = byId(catalog.models, state.model);
    if (!model.sizes.includes(state.size)) state.size = model.sizes[0];
    renderSelect('sizeSelect', model.sizes.map((size) => ({ id: size, label: size })), state.size);
  }

  function updateWebOptions() {
    const position = byId(catalog.positions, state.position);
    const allowed = catalog.webs.filter((web) => position.allowedWebs.includes(web.id));
    if (!allowed.some((web) => web.id === state.webShape)) state.webShape = allowed[0].id;
    renderSelect('webSelect', allowed.map((web) => ({ id: web.id, label: `${web.label}${web.price ? ' +' + yen(web.price) : ''}` })), state.webShape);
  }

  function buildColorControls() {
    const wrap = qs('#partsControls');
    wrap.innerHTML = '';
    catalog.parts.forEach((part) => {
      const colors = part.type === 'stitch' ? catalog.stitchColors : catalog.colors;
      const row = document.createElement('fieldset');
      row.className = 'part-row';
      row.innerHTML = `<legend>${escapeHtml(part.label)}</legend><div class="swatch-row" role="radiogroup" aria-label="${escapeHtml(part.label)}"></div>`;
      const swatches = qs('.swatch-row', row);
      colors.forEach((color) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'swatch';
        button.dataset.part = part.id;
        button.dataset.color = color.id;
        button.title = `${color.label}${color.premium ? ' +' + yen(color.premium) : ''}`;
        button.style.setProperty('--swatch', color.hex);
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(state.colors[part.id] === color.id));
        button.addEventListener('click', () => {
          state.colors[part.id] = color.id;
          qsa(`[data-part="${part.id}"]`).forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.color === color.id)));
          calculateAndRender();
        });
        swatches.appendChild(button);
      });
      wrap.appendChild(row);
    });
  }

  function buildSpecSelectors() {
    renderSelect('edgeSelect', catalog.specs.edge.map((item) => ({ id: item.id, label: `${item.label}${item.price ? ' +' + yen(item.price) : ''}` })), state.edge);
    renderSelect('coreSelect', catalog.specs.core.map((item) => ({ id: item.id, label: `${item.label}${item.price ? ' +' + yen(item.price) : ''}` })), state.core);
    renderSelect('embroideryFont', catalog.specs.embroideryFonts, state.embroidery.font);
    renderSelect('embroideryColor', catalog.stitchColors.map((color) => ({ id: color.id, label: `${color.label}${color.premium ? ' +' + yen(color.premium) : ''}` })), state.embroidery.color);
  }

  function bindInputs() {
    const map = {
      modelSelect: (value) => { state.model = value; updateSizes(); },
      sizeSelect: (value) => { state.size = value; },
      webSelect: (value) => { state.webShape = value; },
      edgeSelect: (value) => { state.edge = value; },
      coreSelect: (value) => { state.core = value; },
      embroideryFont: (value) => { state.embroidery.font = value; },
      embroideryColor: (value) => { state.embroidery.color = value; },
      embroideryText: (value) => { state.embroidery.text = value.slice(0, 16).toUpperCase(); qs('#embroideryText').value = state.embroidery.text; },
      viewSelect: (value) => { state.view = value; }
    };
    Object.entries(map).forEach(([id, setter]) => qs(`#${id}`).addEventListener('input', (event) => { setter(event.target.value); calculateAndRender(); }));

    ['tilt', 'pocketDepth', 'firmness'].forEach((id) => {
      qs(`#${id}Range`).addEventListener('input', (event) => {
        state[id] = Number(event.target.value);
        qs(`#${id}Value`).textContent = event.target.value;
        calculateAndRender();
      });
    });

    ['embroideryEnabled', 'embossing', 'specialLeatherLabel', 'fastProof'].forEach((id) => {
      qs(`#${id}`).addEventListener('change', (event) => {
        if (id === 'embroideryEnabled') state.embroidery.enabled = event.target.checked;
        else state[id] = event.target.checked;
        calculateAndRender();
      });
    });

    Object.keys(orderMeta).forEach((key) => {
      const input = qs(`#${key}`);
      if (input) input.addEventListener('input', (event) => { orderMeta[key] = event.target.value; });
    });

    qs('#resetDesign').addEventListener('click', () => {
      Object.assign(state, structuredClone(catalog.defaults));
      location.reload();
    });

    qs('#orderForm').addEventListener('submit', submitOrder);
    qs('#downloadImage').addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = (qs('#builderGloveCanvas') || qs('#gloveCanvas')).toDataURL('image/png');
      link.download = 'glove-preview.png';
      link.click();
    });
  }

  function bindNavigation() {
    const header = qs('.site-header');
    window.addEventListener('scroll', () => header.classList.toggle('is-scrolled', window.scrollY > 40), { passive: true });
    qsa('a[href^="#"]').forEach((link) => link.addEventListener('click', (event) => {
      const target = qs(link.getAttribute('href'));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      qs('#mobileMenu').classList.remove('open');
    }));
    qs('#menuToggle').addEventListener('click', () => qs('#mobileMenu').classList.toggle('open'));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    qsa('[data-reveal]').forEach((node) => observer.observe(node));
  }

  function calculatePrice() {
    const base = byId(catalog.baseTypes, state.baseType);
    const position = byId(catalog.positions, state.position);
    const model = byId(catalog.models, state.model);
    const web = byId(catalog.webs, state.webShape);
    const edge = byId(catalog.specs.edge, state.edge);
    const core = byId(catalog.specs.core, state.core);
    const rows = [];
    const basePrice = base.price * position.multiplier;
    rows.push(['基本価格', `${base.label} / ${position.label}`, basePrice]);
    if (model.price) rows.push(['モデル加算', model.label, model.price]);
    if (web.price) rows.push(['ウェブ形状', web.label, web.price]);
    if (edge.price) rows.push(['ハミダシ仕様', edge.label, edge.price]);
    if (core.price) rows.push(['芯の硬さ', core.label, core.price]);

    const colorPremiums = {};
    catalog.parts.forEach((part) => {
      const color = colorById(state.colors[part.id], part.type);
      if (color.premium) {
        const key = `${color.label}（${part.type === 'stitch' ? '糸' : '革'}）`;
        colorPremiums[key] = (colorPremiums[key] || 0) + color.premium;
      }
    });
    Object.entries(colorPremiums).forEach(([label, price]) => rows.push(['カラー加算', label, price]));

    if (state.embroidery.enabled && state.embroidery.text.trim()) {
      const chars = [...state.embroidery.text.trim()].length;
      rows.push(['刺繍', `${state.embroidery.text.trim()} / ${byId(catalog.specs.embroideryFonts, state.embroidery.font).label}`, catalog.options.embroideryBase + chars * catalog.options.embroideryPerChar]);
    }
    if (state.embossing) rows.push(['オプション', '型押し刻印', catalog.options.embossing]);
    if (state.specialLeatherLabel) rows.push(['オプション', '限定レザーラベル', catalog.options.specialLeatherLabel]);
    if (state.fastProof) rows.push(['オプション', '優先デザイン確認', catalog.options.fastProof]);
    const total = rows.reduce((sum, row) => sum + row[2], 0);
    return { rows, total };
  }

  function calculateAndRender() {
    const price = calculatePrice();
    renderPrice(price);
    renderSummary(price.total);
    drawGlove();
  }

  function renderPrice(price) {
    qsa('#totalPrice, #totalPriceDuplicate').forEach((node) => { node.textContent = yen(price.total); });
    qs('#priceBreakdown').innerHTML = price.rows.map(([kind, label, amount]) => `<li><span><b>${escapeHtml(kind)}</b>${escapeHtml(label)}</span><strong>${yen(amount)}</strong></li>`).join('');
  }

  function renderSummary(total) {
    const base = byId(catalog.baseTypes, state.baseType);
    const position = byId(catalog.positions, state.position);
    const model = byId(catalog.models, state.model);
    const web = byId(catalog.webs, state.webShape);
    const edge = byId(catalog.specs.edge, state.edge);
    const core = byId(catalog.specs.core, state.core);
    const partList = catalog.parts.map((part) => `${part.label}: ${colorById(state.colors[part.id], part.type).label}`).join(' / ');
    qs('#orderSummary').innerHTML = `
      <dl>
        <div><dt>カテゴリー</dt><dd>${escapeHtml(base.label)}・${escapeHtml(position.label)}</dd></div>
        <div><dt>モデル</dt><dd>${escapeHtml(model.label)} / ${escapeHtml(state.size)}</dd></div>
        <div><dt>仕様</dt><dd>${escapeHtml(web.label)}・${escapeHtml(edge.label)}・芯${escapeHtml(core.label)}</dd></div>
        <div><dt>カラー</dt><dd>${escapeHtml(partList)}</dd></div>
        <div><dt>刺繍</dt><dd>${state.embroidery.enabled && state.embroidery.text ? escapeHtml(state.embroidery.text + ' / ' + byId(catalog.specs.embroideryFonts, state.embroidery.font).label) : 'なし'}</dd></div>
        <div><dt>合計</dt><dd>${yen(total)}</dd></div>
      </dl>`;
  }

  function drawGlove() {
    canvases.forEach((targetCanvas) => {
      canvas = targetCanvas;
      ctx = canvas.getContext('2d');
      drawGloveOnCurrentCanvas();
    });
    canvas = qs('#builderGloveCanvas') || qs('#gloveCanvas');
    ctx = canvas.getContext('2d');
    qs('#previewImage').value = canvas.toDataURL('image/png');
  }

  function drawGloveOnCurrentCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2 + 6);
    ctx.rotate((state.view === 'back' ? -state.tilt : state.tilt) * Math.PI / 180 / 3);
    const scale = Math.min(w / 560, h / 440);
    ctx.scale(scale, scale);
    ctx.translate(-280, -220);
    drawShadow();
    if (state.view === 'front') drawFrontGlove();
    else drawBackGlove();
    drawLaces();
    drawStitches();
    drawEmbroidery();
    drawWebDetails();
    ctx.restore();
  }

  function capturePreview(view) {
    const originalView = state.view;
    state.view = view;
    drawGlove();
    const dataUrl = (qs('#builderGloveCanvas') || qs('#gloveCanvas')).toDataURL('image/png');
    state.view = originalView;
    qs('#viewSelect').value = originalView;
    drawGlove();
    return dataUrl;
  }

  function drawShadow() {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#231308';
    ctx.filter = 'blur(18px)';
    ellipsePath(280, 386, 210, 34, -0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.08;
    ctx.filter = 'blur(34px)';
    ellipsePath(282, 368, 155, 70, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFrontGlove() {
    const palm = colorById(state.colors.palm).hex;
    const fingers = colorById(state.colors.fingers).hex;
    const thumb = colorById(state.colors.thumb).hex;
    const web = colorById(state.colors.web).hex;
    const binding = colorById(state.colors.binding).hex;
    const depth = state.pocketDepth / 100;

    drawDepthRim();
    drawFingerPanel(151, 135, 69, 214, -13, fingers, 'index');
    drawFingerPanel(216, 100, 72, 244, -3, fingers, 'middle');
    drawFingerPanel(286, 96, 72, 250, 7, fingers, 'ring');
    drawFingerPanel(354, 126, 70, 220, 18, fingers, 'pinky');
    drawThumbPanel(thumb, binding);
    drawPalmPanel(palm, binding, depth);
    drawHeelPanel(palm, binding);
    drawWebPatch(web, binding);
    drawPanelHighlights();
    drawPerforations();
  }

  function drawBackGlove() {
    const back = colorById(state.colors.back).hex;
    const fingers = colorById(state.colors.fingers).hex;
    const thumb = colorById(state.colors.thumb).hex;
    const binding = colorById(state.colors.binding).hex;

    drawDepthRim();
    drawFingerPanel(151, 133, 70, 216, -13, fingers, 'index');
    drawFingerPanel(217, 96, 73, 248, -3, back, 'middle');
    drawFingerPanel(288, 94, 73, 252, 7, back, 'ring');
    drawFingerPanel(356, 126, 70, 221, 18, fingers, 'pinky');
    drawThumbPanel(thumb, binding);
    drawPalmPanel(back, binding, 0.34, true);
    drawBackHandOpening(back, binding);
    drawHeelPanel(back, binding);
    drawPanelHighlights(true);
    drawPerforations(true);
  }

  function drawDepthRim() {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = 'rgba(46, 23, 8, .55)';
    ctx.lineWidth = 15;
    ctx.lineJoin = 'round';
    pathStroke([[143,333],[121,246],[129,158],[174,94],[248,64],[327,72],[414,131],[468,225],[432,341],[333,424],[216,421]], false);
    ctx.restore();
  }

  function drawFingerPanel(x, y, rw, rh, rot, fill, name) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot * Math.PI / 180);
    const path = new Path2D();
    const w = rw;
    const h = rh;
    path.moveTo(-w * 0.32, h * 0.95);
    path.bezierCurveTo(-w * 0.52, h * 0.62, -w * 0.56, h * 0.18, -w * 0.18, 9);
    path.bezierCurveTo(-w * 0.05, -10, w * 0.34, -8, w * 0.48, 20);
    path.bezierCurveTo(w * 0.62, h * 0.34, w * 0.43, h * 0.73, w * 0.22, h);
    path.bezierCurveTo(w * 0.05, h * 1.07, -w * 0.18, h * 1.05, -w * 0.32, h * 0.95);
    drawLeatherPath(path, fill, colorById(state.colors.binding).hex, 7, { x1: -w/2, y1: 0, x2: w/2, y2: h });
    ctx.clip(path);
    drawLeatherGrain(-w, 0, w * 2, h, fill, 0.42);
    drawInsetHighlight(path, -w * 0.25, 25, w * 0.32, h * 0.78);
    ctx.restore();

    // Raised center seam on each finger stall.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot * Math.PI / 180);
    ctx.strokeStyle = 'rgba(255,255,255,.20)';
    ctx.lineWidth = 4;
    line(2, 28, -4, rh * 0.86);
    ctx.strokeStyle = 'rgba(55,28,12,.18)';
    ctx.lineWidth = 2;
    line(8, 34, 2, rh * 0.84);
    ctx.restore();

    if (name === 'middle' || name === 'ring') {
      drawRaisedStitchLine([[x - 7, y + 35], [x - 10, y + rh * 0.76]], colorById(state.colors.stitch, 'stitch').hex, rot);
    }
  }

  function drawThumbPanel(fill, binding) {
    const path = new Path2D();
    path.moveTo(121, 331);
    path.bezierCurveTo(73, 298, 50, 253, 68, 200);
    path.bezierCurveTo(77, 171, 103, 160, 129, 178);
    path.bezierCurveTo(165, 202, 184, 253, 194, 337);
    path.bezierCurveTo(176, 357, 148, 350, 121, 331);
    drawLeatherPath(path, fill, binding, 9, { x1: 60, y1: 160, x2: 194, y2: 350 });
    ctx.save();
    ctx.clip(path);
    drawLeatherGrain(62, 164, 130, 188, fill, 0.58);
    drawRidge(92, 213, 155, 281, 8);
    drawRidge(86, 246, 168, 321, 7);
    ctx.restore();
  }

  function drawPalmPanel(fill, binding, depth, isBack = false) {
    const path = new Path2D();
    path.moveTo(149, 328);
    path.bezierCurveTo(168, 260, 221, 222, 295, 221);
    path.bezierCurveTo(370, 221, 424, 264, 438, 330);
    path.bezierCurveTo(411, 390, 347, 420, 280, 415);
    path.bezierCurveTo(210, 410, 156, 381, 149, 328);
    drawLeatherPath(path, fill, binding, 11, { x1: 150, y1: 220, x2: 438, y2: 416 });
    ctx.save();
    ctx.clip(path);
    drawLeatherGrain(145, 215, 295, 205, fill, 0.68);

    const pocket = ctx.createRadialGradient(286, 324, 20, 286, 324, 116 + depth * 18);
    pocket.addColorStop(0, 'rgba(45, 20, 8, .36)');
    pocket.addColorStop(0.52, 'rgba(80, 35, 12, .18)');
    pocket.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = pocket;
    ellipsePath(286, 324, 105 + depth * 18, 73 + depth * 16, -0.02, 0, Math.PI * 2);
    ctx.fill();

    const shine = ctx.createLinearGradient(184, 238, 405, 410);
    shine.addColorStop(0, 'rgba(255,255,255,.22)');
    shine.addColorStop(.42, 'rgba(255,255,255,.03)');
    shine.addColorStop(1, 'rgba(0,0,0,.12)');
    ctx.fillStyle = shine;
    ctx.fillRect(142, 218, 305, 210);
    ctx.restore();

    if (isBack) drawRaisedSeam([[193, 286], [250, 263], [342, 266], [395, 306], [373, 352], [296, 365], [218, 342], [193, 286]], binding, true);
  }

  function drawHeelPanel(fill, binding) {
    const path = new Path2D();
    path.moveTo(186, 371);
    path.bezierCurveTo(232, 398, 309, 409, 383, 372);
    path.bezierCurveTo(401, 386, 394, 416, 363, 433);
    path.bezierCurveTo(314, 459, 235, 445, 205, 421);
    path.bezierCurveTo(186, 407, 179, 386, 186, 371);
    drawLeatherPath(path, fill, binding, 8, { x1: 180, y1: 370, x2: 390, y2: 450 });
    ctx.save();
    ctx.clip(path);
    drawLeatherGrain(180, 368, 220, 85, fill, 0.62);
    ctx.restore();
  }

  function drawWebPatch(fill, binding) {
    const path = new Path2D();
    path.moveTo(382, 169);
    path.bezierCurveTo(414, 159, 455, 172, 470, 212);
    path.bezierCurveTo(483, 247, 462, 284, 423, 299);
    path.bezierCurveTo(401, 282, 381, 262, 366, 235);
    path.bezierCurveTo(367, 205, 372, 184, 382, 169);
    drawLeatherPath(path, fill, binding, 8, { x1: 365, y1: 165, x2: 475, y2: 300 });
    ctx.save();
    ctx.clip(path);
    drawLeatherGrain(365, 165, 118, 138, fill, 0.52);
    ctx.restore();
  }

  function drawBackHandOpening(fill, binding) {
    const path = new Path2D();
    path.moveTo(191, 289);
    path.bezierCurveTo(248, 258, 334, 260, 393, 305);
    path.bezierCurveTo(376, 352, 300, 374, 220, 343);
    path.bezierCurveTo(201, 334, 191, 314, 191, 289);
    drawLeatherPath(path, lighten(fill, 0.16), binding, 5, { x1: 190, y1: 258, x2: 395, y2: 374 });
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#1f1109';
    ellipsePath(295, 318, 72, 25, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPanelHighlights(isBack = false) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = isBack ? 0.12 : 0.18;
    ctx.strokeStyle = '#fff1d9';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(174, 254);
    ctx.bezierCurveTo(235, 218, 338, 219, 395, 267);
    ctx.stroke();
    ctx.globalAlpha = 0.1;
    ctx.beginPath();
    ctx.moveTo(221, 111);
    ctx.bezierCurveTo(249, 87, 306, 84, 335, 112);
    ctx.stroke();
    ctx.restore();
  }

  function drawPerforations(isBack = false) {
    ctx.save();
    ctx.fillStyle = 'rgba(54, 27, 11, .35)';
    const rows = isBack ? [[210, 298, 7], [356, 296, 7]] : [[218, 303, 8], [350, 303, 8], [284, 367, 10]];
    rows.forEach(([x, y, count]) => {
      for (let i = 0; i < count; i++) {
        ellipsePath(x + i * 9, y + Math.sin(i) * 3, 2.2, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function drawWebDetails() {
    const lace = colorById(state.colors.laces).hex;
    ctx.save();
    ctx.strokeStyle = makeLaceGradient(lace, 370, 170, 466, 294);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.28)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    const id = state.webShape;
    if (['single', 'mitt', 'catcher'].includes(id)) {
      laceCurve(397, 185, 417, 226, 442, 279);
      laceCurve(444, 187, 421, 229, 392, 275);
    } else if (id === 'cross') {
      for (let i = 0; i < 4; i++) { laceCurve(394 + i * 16, 184, 397 + i * 14, 228, 376 + i * 22, 268); laceCurve(454 - i * 15, 189, 435 - i * 11, 231, 417 - i * 18, 275); }
    } else if (id === 'iWeb' || id === 'hWeb') {
      laceCurve(418, 177, 416, 228, 413, 285); laceCurve(390, 224, 421, 226, 453, 230); if (id === 'hWeb') laceCurve(392, 252, 419, 253, 442, 256);
    } else if (id === 'basket') {
      for (let i = 0; i < 5; i++) laceCurve(393 + i * 13, 188, 399 + i * 12, 228, 379 + i * 19, 272);
      for (let i = 0; i < 4; i++) laceCurve(449 - i * 16, 191, 437 - i * 14, 230, 421 - i * 16, 276);
    } else if (id === 'closed' || id === 'twoPiece') {
      drawClosedWebPlate();
      if (id === 'twoPiece') { laceCurve(422, 184, 418, 232, 416, 284); laceCurve(394, 225, 421, 228, 449, 232); }
    } else if (id === 'trapeze') {
      laceCurve(390, 187, 423, 195, 455, 205); laceCurve(382, 248, 410, 263, 444, 279); laceCurve(391, 187, 381, 218, 382, 248); laceCurve(455, 205, 451, 243, 444, 279);
    }
    ctx.restore();
  }

  function drawClosedWebPlate() {
    const fill = colorById(state.colors.web).hex;
    const binding = colorById(state.colors.binding).hex;
    const path = new Path2D();
    path.moveTo(397, 181);
    path.bezierCurveTo(426, 179, 454, 195, 456, 223);
    path.bezierCurveTo(460, 256, 439, 278, 417, 286);
    path.bezierCurveTo(390, 268, 381, 241, 386, 213);
    path.bezierCurveTo(388, 197, 391, 187, 397, 181);
    drawLeatherPath(path, fill, binding, 4, { x1: 385, y1: 180, x2: 456, y2: 286 });
  }

  function drawLaces() {
    const lace = colorById(state.colors.laces).hex;
    ctx.save();
    ctx.strokeStyle = makeLaceGradient(lace, 90, 180, 430, 400);
    ctx.lineWidth = 5.5 + state.firmness / 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 2;
    for (let x = 160; x <= 382; x += 32) laceCurve(x, 354, x + 7, 369, x + 18, 386);
    for (let y = 190; y <= 330; y += 35) laceCurve(104, y, 117, y + 10, 139, y + 19);
    laceCurve(176, 244, 256, 253, 396, 248);
    laceCurve(181, 270, 288, 276, 407, 294);
    laceCurve(184, 382, 272, 388, 390, 380);
    ctx.restore();
  }

  function drawStitches() {
    const stitch = colorById(state.colors.stitch, 'stitch').hex;
    ctx.save();
    ctx.strokeStyle = stitch;
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,255,255,.35)';
    ctx.shadowBlur = 1;
    drawHandStitches([[169,258],[232,235],[321,234],[386,273],[405,331],[376,369],[298,386],[217,364],[166,324]], false);
    drawHandStitches([[205,118],[218,325]], false);
    drawHandStitches([[286,86],[293,338]], false);
    drawHandStitches([[365,139],[363,331]], false);
    drawHandStitches([[198,388],[255,407],[323,407],[379,384]], false);
    ctx.restore();
  }

  function drawEmbroidery() {
    if (!state.embroidery.enabled || !state.embroidery.text.trim()) return;
    const stitch = colorById(state.embroidery.color, 'stitch').hex;
    ctx.save();
    ctx.fillStyle = stitch;
    ctx.strokeStyle = 'rgba(42, 20, 8, .55)';
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    ctx.lineWidth = 2;
    const font = state.embroidery.font === 'script' ? 'italic 25px Playfair Display' : state.embroidery.font === 'mincho' ? '23px serif' : '800 23px Inter Tight';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.translate(298, 315);
    ctx.rotate(-0.045);
    ctx.strokeText(state.embroidery.text.trim(), 0, 0);
    ctx.fillText(state.embroidery.text.trim(), 0, 0);
    ctx.globalAlpha = .35;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1;
    ctx.strokeText(state.embroidery.text.trim(), 0, -1);
    ctx.restore();
  }

  function drawShape(points, fill, stroke, width) {
    const path = new Path2D();
    path.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) path.lineTo(points[i][0], points[i][1]);
    path.closePath();
    drawLeatherPath(path, fill, stroke, width, boundsFor(points));
  }

  function roundRect(x, y, w, h, r, fill, stroke, width) {
    const path = new Path2D();
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    path.lineTo(x + w, y + h - r);
    path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    drawLeatherPath(path, fill, stroke, width, { x1: x, y1: y, x2: x + w, y2: y + h });
  }

  function drawLeatherPath(path, fill, stroke, width, bounds) {
    const b = normalizeBounds(bounds);
    ctx.save();
    ctx.fillStyle = makeLeatherGradient(fill, b.x1, b.y1, b.x2, b.y2);
    ctx.strokeStyle = darken(stroke, 0.1);
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(30, 14, 5, .22)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    ctx.fill(path);
    ctx.stroke(path);
    ctx.shadowColor = 'transparent';
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#fff4de';
    ctx.lineWidth = Math.max(1.5, width * 0.32);
    ctx.stroke(path);
    ctx.restore();
  }

  function makeLeatherGradient(hex, x1, y1, x2, y2) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, lighten(hex, 0.22));
    g.addColorStop(0.22, lighten(hex, 0.08));
    g.addColorStop(0.58, hex);
    g.addColorStop(1, darken(hex, 0.24));
    return g;
  }

  function makeLaceGradient(hex, x1, y1, x2, y2) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, lighten(hex, 0.18));
    g.addColorStop(0.5, hex);
    g.addColorStop(1, darken(hex, 0.26));
    return g;
  }

  function drawLeatherGrain(x, y, w, h, hex, density = 0.5) {
    const count = Math.floor((w * h) / 820 * density);
    for (let i = 0; i < count; i++) {
      const px = x + pseudoRand(i * 11 + w) * w;
      const py = y + pseudoRand(i * 17 + h) * h;
      const len = 3 + pseudoRand(i * 29) * 8;
      const alpha = 0.035 + pseudoRand(i * 7) * 0.055;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((pseudoRand(i * 13) - .5) * .8);
      ctx.strokeStyle = pseudoRand(i) > .5 ? `rgba(255,255,255,${alpha})` : `rgba(40,18,8,${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(len / 2, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawInsetHighlight(path, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  function drawRidge(x1, y1, x2, y2, width) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    line(x1, y1, x2, y2);
    ctx.strokeStyle = 'rgba(35,16,7,.18)';
    ctx.lineWidth = Math.max(2, width * .45);
    line(x1 + 4, y1 + 5, x2 + 4, y2 + 5);
    ctx.restore();
  }

  function drawRaisedSeam(points, color, closed = false) {
    ctx.save();
    ctx.strokeStyle = darken(color, .12);
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    pathStroke(points, closed);
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2;
    pathStroke(points, closed);
    ctx.restore();
  }

  function drawRaisedStitchLine(points, color, rotation = 0) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 8]);
    pathStroke(points, false);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawHandStitches(points, closed) {
    ctx.save();
    ctx.setLineDash([5, 7, 2, 7]);
    pathStroke(points, closed);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function laceCurve(x1, y1, cx, cy, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  function boundsFor(points) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
  }

  function normalizeBounds(bounds) {
    if (!bounds) return { x1: 0, y1: 0, x2: 560, y2: 440 };
    return bounds;
  }

  function pseudoRand(seed) {
    return Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
  }

  function darken(hex, amt) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.max(0, (num >> 16) - Math.round(255 * amt));
    const g = Math.max(0, ((num >> 8) & 0xff) - Math.round(255 * amt));
    const b = Math.max(0, (num & 0xff) - Math.round(255 * amt));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function pathStroke(points, close) { ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); points.slice(1).forEach((p) => ctx.lineTo(p[0], p[1])); if (close) ctx.closePath(); ctx.stroke(); }
  function ellipsePath(x, y, rx, ry, rot, start, end) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, start, end); }

  function lighten(hex, amt) {
    const num = parseInt(hex.replace('#', ''), 16);
    let r = (num >> 16) + Math.round(255 * amt);
    let g = ((num >> 8) & 0xff) + Math.round(255 * amt);
    let b = (num & 0xff) + Math.round(255 * amt);
    return `rgb(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)})`;
  }

  async function loadOrderSequence() {
    try {
      const res = await fetch('api/next_order_id.php');
      const data = await res.json();
      qs('#nextOrderId').textContent = data.nextOrderId || 'ORD-000001';
    } catch (_) {
      qs('#nextOrderId').textContent = localNextId();
    }
  }

  function localNextId() {
    const current = Number(localStorage.getItem('gloveOrderSeq') || '0') + 1;
    return `ORD-${String(current).padStart(6, '0')}`;
  }

  async function submitOrder(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const price = calculatePrice();
    const previewImages = { front: capturePreview('front'), back: capturePreview('back') };
    const payload = {
      design: state,
      price,
      customer: orderMeta,
      previewImage: previewImages.front,
      previewImages
    };
    const status = qs('#orderStatus');
    status.textContent = '注文内容を保存しています…';
    status.className = 'status-message';
    try {
      const res = await fetch('api/create_order.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'server error');
      const mailText = data.mailSent === false ? '注文を保存しました。メール送信はサーバー設定を確認してください。' : '確認メールを送信しました。';
      status.innerHTML = `<strong>注文を受け付けました。</strong><br>注文ID：<b>${escapeHtml(data.orderId)}</b><br>${mailText}`;
      status.classList.add('success');
      qs('#issuedOrderId').textContent = data.orderId;
      loadOrderSequence();
    } catch (error) {
      const seq = Number(localStorage.getItem('gloveOrderSeq') || '0') + 1;
      localStorage.setItem('gloveOrderSeq', String(seq));
      const orderId = `ORD-${String(seq).padStart(6, '0')}`;
      const localOrder = { orderId, ...payload, status: '新規受付', createdAt: new Date().toISOString() };
      const orders = JSON.parse(localStorage.getItem('gloveOrders') || '[]');
      orders.unshift(localOrder);
      localStorage.setItem('gloveOrders', JSON.stringify(orders));
      status.innerHTML = `<strong>デモ保存で注文を受け付けました。</strong><br>注文ID：<b>${orderId}</b><br>PHP/MySQL環境ではサーバー保存とメール送信に切り替わります。`;
      status.classList.add('success');
      qs('#issuedOrderId').textContent = orderId;
      loadOrderSequence();
    }
  }

  function bindAdmin() {
    qs('#adminLoginForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const id = qs('#adminId').value.trim();
      const password = qs('#adminPassword').value;
      const msg = qs('#loginMessage');
      try {
        const res = await fetch('api/admin_login.php', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, password })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'login failed');
        admin.token = data.token;
        sessionStorage.setItem('adminToken', admin.token);
        msg.textContent = 'ログインしました。';
        await fetchOrders();
      } catch (_) {
        if (id === 'admin' && password === 'admin123') {
          admin.token = 'demo-token';
          sessionStorage.setItem('adminToken', admin.token);
          msg.textContent = 'デモログインしました。';
          fetchOrders();
        } else {
          msg.textContent = 'ログインに失敗しました。初期デモ: admin / admin123';
        }
      }
    });
    qs('#adminSearch').addEventListener('input', renderOrders);
    qs('#refreshOrders').addEventListener('click', fetchOrders);
    qs('#orderStatusSelect').addEventListener('change', updateOrderStatus);
    if (admin.token) fetchOrders();
  }

  async function fetchOrders() {
    if (!admin.token) return;
    try {
      const res = await fetch('api/admin_orders.php', { headers: { Authorization: `Bearer ${admin.token}` } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error('fetch failed');
      admin.orders = data.orders;
    } catch (_) {
      admin.orders = JSON.parse(localStorage.getItem('gloveOrders') || '[]');
    }
    qs('#adminPanel').hidden = false;
    renderOrders();
  }

  function renderOrders() {
    const keyword = qs('#adminSearch').value.trim().toLowerCase();
    const list = qs('#ordersList');
    const filtered = admin.orders.filter((order) => !keyword || order.orderId.toLowerCase().includes(keyword) || (order.customer?.customerName || order.customer?.name || '').toLowerCase().includes(keyword));
    list.innerHTML = filtered.length ? filtered.map((order) => `
      <button type="button" class="order-row" data-order-id="${escapeHtml(order.orderId)}">
        <span><b>${escapeHtml(order.orderId)}</b><small>${escapeHtml(order.customer?.customerName || order.customer?.name || '未入力')}</small></span>
        <span>${escapeHtml(order.status || '新規受付')}</span>
        <strong>${yen(order.price?.total || order.total || 0)}</strong>
      </button>`).join('') : '<p class="muted">注文がありません。</p>';
    qsa('.order-row', list).forEach((row) => row.addEventListener('click', () => showOrder(row.dataset.orderId)));
  }

  function showOrder(orderId) {
    const order = admin.orders.find((item) => item.orderId === orderId);
    if (!order) return;
    admin.current = order;
    qs('#adminDetail').hidden = false;
    qs('#detailTitle').textContent = `${order.orderId} の詳細`;
    qs('#orderStatusSelect').innerHTML = catalog.statuses.map((status) => `<option ${status === (order.status || '新規受付') ? 'selected' : ''}>${escapeHtml(status)}</option>`).join('');
    const previews = order.previewImages || {};
    const preview = order.previewFrontUrl || previews.front || order.previewUrl || order.previewImage;
    const backPreview = order.previewBackUrl || previews.back;
    qs('#detailPreview').src = preview || '';
    qs('#detailPreview').hidden = !preview;
    qs('#detailBackPreview').src = backPreview || '';
    qs('#detailBackPreview').hidden = !backPreview;
    const design = order.design || {};
    qs('#detailBody').innerHTML = `
      <dl>
        <div><dt>お客様</dt><dd>${escapeHtml(order.customer?.customerName || order.customer?.name || '')} / ${escapeHtml(order.customer?.email || '')} / ${escapeHtml(order.customer?.tel || '')}</dd></div>
        <div><dt>住所</dt><dd>${escapeHtml((order.customer?.postal || '') + ' ' + (order.customer?.address || ''))}</dd></div>
        <div><dt>品目</dt><dd>${escapeHtml(labelOf(catalog.baseTypes, design.baseType))}・${escapeHtml(labelOf(catalog.positions, design.position))}・${escapeHtml(labelOf(catalog.models, design.model))} ${escapeHtml(design.size || '')}</dd></div>
        <div><dt>仕様</dt><dd>${escapeHtml(labelOf(catalog.webs, design.webShape))} / ${escapeHtml(labelOf(catalog.specs.edge, design.edge))} / ${escapeHtml(labelOf(catalog.specs.core, design.core))}</dd></div>
        <div><dt>刺繍</dt><dd>${design.embroidery?.enabled ? escapeHtml(design.embroidery.text || '') : 'なし'}</dd></div>
        <div><dt>合計</dt><dd>${yen(order.price?.total || order.total || 0)}</dd></div>
        <div><dt>備考</dt><dd>${escapeHtml(order.customer?.note || '')}</dd></div>
      </dl>`;
  }

  async function updateOrderStatus() {
    if (!admin.current) return;
    const status = qs('#orderStatusSelect').value;
    admin.current.status = status;
    try {
      const res = await fetch('api/admin_update_status.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
        body: JSON.stringify({ orderId: admin.current.orderId, status })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'update failed');
    } catch (_) {
      const orders = JSON.parse(localStorage.getItem('gloveOrders') || '[]').map((order) => order.orderId === admin.current.orderId ? { ...order, status } : order);
      localStorage.setItem('gloveOrders', JSON.stringify(orders));
    }
    renderOrders();
  }

  function labelOf(items, id) { return (items.find((item) => item.id === id) || {}).label || id || ''; }
  function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }

  window.addEventListener('resize', drawGlove);
  document.addEventListener('DOMContentLoaded', init);
})();









