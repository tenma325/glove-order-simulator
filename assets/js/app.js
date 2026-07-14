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
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#1b120b';
    ctx.filter = 'blur(10px)';
    ellipsePath(278, 380, 190, 26, 0, 0, Math.PI * 2);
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

    // Finger stalls
    drawFinger(155, 138, 62, 195, -14, fingers);
    drawFinger(218, 106, 62, 218, -4, fingers);
    drawFinger(282, 100, 62, 225, 6, fingers);
    drawFinger(346, 126, 62, 200, 17, fingers);
    drawShape([[141,318],[116,244],[118,166],[157,111],[206,113],[222,236],[216,330]], fingers, binding, 8);
    drawShape([[206,331],[195,134],[235,75],[286,82],[300,249],[292,344]], fingers, binding, 8);
    drawShape([[291,344],[282,82],[331,77],[374,126],[372,255],[364,338]], fingers, binding, 8);
    drawShape([[362,334],[371,130],[422,132],[456,180],[444,286],[420,340]], fingers, binding, 8);

    // Thumb and palm
    drawShape([[119,312],[72,259],[66,196],[102,169],[154,228],[184,343]], thumb, binding, 10);
    drawShape([[166,254],[230,220],[323,218],[399,266],[430,333],[394,391],[298,410],[200,386],[142,337]], palm, binding, 12);
    ctx.save();
    ctx.globalAlpha = 0.2 + depth * 0.18;
    ctx.fillStyle = '#2b1408';
    ellipsePath(283, 318, 86 + depth * 24, 56 + depth * 18, -0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Web patch
    drawShape([[395,166],[450,178],[466,262],[421,293],[371,244]], web, binding, 8);
    // Heel
    drawShape([[190,373],[288,404],[383,374],[390,415],[312,447],[213,423]], palm, binding, 8);
  }

  function drawBackGlove() {
    const back = colorById(state.colors.back).hex;
    const fingers = colorById(state.colors.fingers).hex;
    const thumb = colorById(state.colors.thumb).hex;
    const binding = colorById(state.colors.binding).hex;
    drawShape([[143,326],[116,246],[121,166],[159,109],[205,116],[218,325]], fingers, binding, 9);
    drawShape([[207,331],[198,132],[237,76],[286,84],[293,338]], back, binding, 9);
    drawShape([[294,338],[285,83],[334,78],[374,126],[365,333]], back, binding, 9);
    drawShape([[365,333],[374,129],[425,132],[457,180],[421,337]], fingers, binding, 9);
    drawShape([[121,311],[73,258],[70,201],[105,170],[166,239],[183,344]], thumb, binding, 10);
    drawShape([[175,250],[236,219],[328,221],[395,265],[426,331],[391,388],[301,407],[205,384],[148,336]], back, binding, 12);
    drawShape([[194,286],[257,262],[344,266],[390,305],[370,348],[296,362],[218,341]], lighten(back, 0.12), binding, 5);
    drawShape([[190,372],[287,405],[384,374],[392,414],[313,447],[213,423]], back, binding, 8);
  }

  function drawFinger(x, y, rw, rh, rot, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot * Math.PI / 180);
    roundRect(-rw / 2, 0, rw, rh, 28, fill, colorById(state.colors.binding).hex, 7);
    ctx.restore();
  }

  function drawWebDetails() {
    const lace = colorById(state.colors.laces).hex;
    ctx.save();
    ctx.strokeStyle = lace;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    const id = state.webShape;
    if (['single', 'mitt', 'catcher'].includes(id)) {
      line(399, 181, 442, 276); line(438, 187, 394, 274);
    } else if (id === 'cross') {
      for (let i = 0; i < 4; i++) { line(394 + i * 16, 184, 376 + i * 22, 268); line(454 - i * 15, 189, 417 - i * 18, 275); }
    } else if (id === 'iWeb' || id === 'hWeb') {
      line(418, 177, 413, 285); line(390, 224, 453, 230); if (id === 'hWeb') line(392, 252, 442, 256);
    } else if (id === 'basket') {
      for (let i = 0; i < 5; i++) line(393 + i * 13, 188, 379 + i * 19, 272);
      for (let i = 0; i < 4; i++) line(449 - i * 16, 191, 421 - i * 16, 276);
    } else if (id === 'closed' || id === 'twoPiece') {
      ctx.fillStyle = colorById(state.colors.web).hex;
      drawShape([[398,181],[450,190],[452,260],[419,285],[383,250]], colorById(state.colors.web).hex, lace, 4);
      if (id === 'twoPiece') { line(422, 184, 416, 284); line(394, 225, 449, 232); }
    } else if (id === 'trapeze') {
      line(390, 187, 455, 205); line(382, 248, 444, 279); line(391, 187, 382, 248); line(455, 205, 444, 279);
    }
    ctx.restore();
  }

  function drawLaces() {
    const lace = colorById(state.colors.laces).hex;
    ctx.save();
    ctx.strokeStyle = lace;
    ctx.lineWidth = 5 + state.firmness / 40;
    ctx.lineCap = 'round';
    for (let x = 160; x <= 380; x += 34) line(x, 354, x + 18, 383);
    for (let y = 190; y <= 330; y += 35) line(105, y, 138, y + 18);
    line(179, 245, 392, 248);
    line(182, 270, 404, 292);
    line(186, 381, 386, 380);
    ctx.restore();
  }

  function drawStitches() {
    const stitch = colorById(state.colors.stitch, 'stitch').hex;
    ctx.save();
    ctx.strokeStyle = stitch;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 8]);
    pathStroke([[168,258],[232,233],[321,232],[386,273],[406,331],[376,368],[299,385],[217,363],[165,323]], false);
    pathStroke([[205,118],[218,325]], false);
    pathStroke([[286,86],[293,338]], false);
    pathStroke([[365,139],[363,331]], false);
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawEmbroidery() {
    if (!state.embroidery.enabled || !state.embroidery.text.trim()) return;
    const stitch = colorById(state.embroidery.color, 'stitch').hex;
    ctx.save();
    ctx.fillStyle = stitch;
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 1.5;
    const font = state.embroidery.font === 'script' ? 'italic 24px Playfair Display' : state.embroidery.font === 'mincho' ? '22px serif' : 'bold 22px Inter Tight';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.translate(298, 314);
    ctx.rotate(-0.05);
    ctx.strokeText(state.embroidery.text.trim(), 0, 0);
    ctx.fillText(state.embroidery.text.trim(), 0, 0);
    ctx.restore();
  }

  function drawShape(points, fill, stroke, width) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r, fill, stroke, width) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.fill(); ctx.stroke(); ctx.restore();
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









