/* Кафе «Причал» — меню, корзина, заказ в WhatsApp, галерея */
(() => {
  'use strict';

  const WA_PHONE = '79896662252';
  const fmt = (n) => n.toLocaleString('ru-RU') + ' ₽';
  const imgSrc = (slug, size) => `assets/img/${slug}-${size}.webp`;

  // Быстрый доступ к позициям по id
  const ITEMS = new Map();
  MENU.forEach((cat) => cat.items.forEach((it) => ITEMS.set(it.id, it)));

  /* ===================== МЕНЮ ===================== */
  const chipsEl = document.getElementById('chips');
  const gridEl = document.getElementById('menuGrid');
  const selectedVariant = new Map(); // itemId -> index выбранного варианта

  function renderChips(activeId) {
    chipsEl.innerHTML = '';
    MENU.forEach((cat) => {
      const b = document.createElement('button');
      b.className = 'chip' + (cat.id === activeId ? ' is-active' : '');
      b.textContent = cat.name;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(cat.id === activeId));
      b.addEventListener('click', () => {
        renderChips(cat.id);
        renderCategory(cat.id);
        document.getElementById('menu').scrollIntoView({ block: 'start' });
      });
      chipsEl.appendChild(b);
    });
  }

  function priceOf(item, vIdx = 0) {
    return item.variants ? item.variants[vIdx].price : item.price;
  }

  function dishCard(item) {
    const card = document.createElement('article');
    card.className = 'dish' + (item.img ? '' : ' dish--noimg');

    if (item.img) {
      const wrap = document.createElement('div');
      wrap.className = 'dish__imgwrap';
      const img = document.createElement('img');
      img.src = imgSrc(item.img, 'sm');
      img.srcset = `${imgSrc(item.img, 'sm')} 480w, ${imgSrc(item.img, 'md')} 900w`;
      img.sizes = '(min-width: 1024px) 260px, (min-width: 768px) 30vw, 45vw';
      img.alt = item.name;
      img.loading = 'lazy';
      img.width = 480; img.height = 360;
      wrap.appendChild(img);
      card.appendChild(wrap);
    }

    const body = document.createElement('div');
    body.className = 'dish__body';

    const name = document.createElement('h3');
    name.className = 'dish__name';
    name.textContent = item.name;
    body.appendChild(name);

    if (item.desc) {
      const d = document.createElement('p');
      d.className = 'dish__desc';
      d.textContent = item.desc;
      body.appendChild(d);
    }

    const priceEl = document.createElement('span');
    priceEl.className = 'dish__price';

    if (item.variants) {
      const vwrap = document.createElement('div');
      vwrap.className = 'dish__variants';
      const cur = selectedVariant.get(item.id) ?? 0;
      item.variants.forEach((v, i) => {
        const vb = document.createElement('button');
        vb.className = 'variant' + (i === cur ? ' is-active' : '');
        vb.type = 'button';
        vb.textContent = v.label;
        vb.addEventListener('click', () => {
          selectedVariant.set(item.id, i);
          vwrap.querySelectorAll('.variant').forEach((el, j) => el.classList.toggle('is-active', j === i));
          priceEl.textContent = fmt(v.price);
        });
        vwrap.appendChild(vb);
      });
      body.appendChild(vwrap);
    }

    const foot = document.createElement('div');
    foot.className = 'dish__foot';
    priceEl.textContent = fmt(priceOf(item, selectedVariant.get(item.id) ?? 0));
    foot.appendChild(priceEl);

    const add = document.createElement('button');
    add.className = 'dish__add';
    add.type = 'button';
    add.setAttribute('aria-label', `Добавить «${item.name}» в заказ`);
    add.textContent = '+';
    add.addEventListener('click', () => addToCart(item.id, item.variants ? (selectedVariant.get(item.id) ?? 0) : null));
    foot.appendChild(add);

    body.appendChild(foot);
    card.appendChild(body);
    return card;
  }

  function renderCategory(catId) {
    const cat = MENU.find((c) => c.id === catId);
    gridEl.innerHTML = '';
    let lastGroup = null;
    cat.items.forEach((item) => {
      if (item.group && item.group !== lastGroup) {
        const h = document.createElement('h3');
        h.className = 'menu-group-title';
        h.textContent = item.group;
        gridEl.appendChild(h);
        lastGroup = item.group;
      }
      gridEl.appendChild(dishCard(item));
    });
  }

  renderChips(MENU[0].id);
  renderCategory(MENU[0].id);

  /* ===================== КОРЗИНА ===================== */
  const LS_KEY = 'prichal-cart-v1';
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { cart = []; }
  // выбрасываем позиции, которых больше нет в меню
  cart = cart.filter((r) => ITEMS.has(r.id));

  const fab = document.getElementById('cartFab');
  const fabCount = document.getElementById('cartCount');
  const sheet = document.getElementById('cartSheet');
  const backdrop = document.getElementById('cartBackdrop');
  const itemsEl = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  const sendBtn = document.getElementById('cartSend');
  const nameInput = document.getElementById('cartName');
  const commentInput = document.getElementById('cartComment');

  const rowKey = (id, v) => `${id}::${v ?? ''}`;

  function saveCart() { localStorage.setItem(LS_KEY, JSON.stringify(cart)); }

  function cartTotal() {
    return cart.reduce((sum, r) => sum + priceOf(ITEMS.get(r.id), r.v ?? 0) * r.qty, 0);
  }

  function addToCart(id, v) {
    const key = rowKey(id, v);
    const row = cart.find((r) => rowKey(r.id, r.v) === key);
    if (row) row.qty += 1;
    else cart.push({ id, v, qty: 1 });
    saveCart();
    updateCartUI();
    fab.classList.remove('bump');
    requestAnimationFrame(() => fab.classList.add('bump'));
  }

  function changeQty(index, delta) {
    cart[index].qty += delta;
    if (cart[index].qty <= 0) cart.splice(index, 1);
    saveCart();
    updateCartUI();
  }

  function cartLines() {
    return cart.map((r) => {
      const item = ITEMS.get(r.id);
      const variant = r.v != null && item.variants ? ` (${item.variants[r.v].label})` : '';
      const price = priceOf(item, r.v ?? 0);
      return { name: item.name + variant, qty: r.qty, sum: price * r.qty };
    });
  }

  function updateWaLink() {
    const mode = document.querySelector('input[name="mode"]:checked')?.value || 'Самовывоз';
    const lines = cartLines().map((l) => `• ${l.name} ×${l.qty} — ${l.sum.toLocaleString('ru-RU')} ₽`);
    let msg = 'Здравствуйте! Хочу сделать заказ в кафе «Причал»:\n' + lines.join('\n');
    msg += `\n\nИтого: ${cartTotal().toLocaleString('ru-RU')} ₽`;
    msg += `\nСпособ получения: ${mode}`;
    if (nameInput.value.trim()) msg += `\nИмя: ${nameInput.value.trim()}`;
    if (commentInput.value.trim()) msg += `\nКомментарий: ${commentInput.value.trim()}`;
    sendBtn.href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`;
  }

  function updateCartUI() {
    const count = cart.reduce((s, r) => s + r.qty, 0);
    fabCount.textContent = count;
    fab.hidden = count === 0 && sheet.hidden;

    itemsEl.innerHTML = '';
    if (cart.length === 0) {
      itemsEl.innerHTML = '<p class="cart__empty">Корзина пуста.<br>Добавьте что-нибудь вкусное из меню 🙂</p>';
    } else {
      cart.forEach((r, i) => {
        const item = ITEMS.get(r.id);
        const price = priceOf(item, r.v ?? 0);
        const row = document.createElement('div');
        row.className = 'cart-row';

        const info = document.createElement('div');
        info.className = 'cart-row__info';
        const nm = document.createElement('div');
        nm.className = 'cart-row__name';
        nm.textContent = item.name;
        info.appendChild(nm);
        const meta = document.createElement('div');
        meta.className = 'cart-row__meta';
        meta.textContent = (r.v != null && item.variants ? item.variants[r.v].label + ' · ' : '') + fmt(price);
        info.appendChild(meta);
        row.appendChild(info);

        const qty = document.createElement('div');
        qty.className = 'cart-row__qty';
        const minus = document.createElement('button');
        minus.textContent = '−';
        minus.setAttribute('aria-label', `Убрать одну порцию «${item.name}»`);
        minus.addEventListener('click', () => changeQty(i, -1));
        const num = document.createElement('span');
        num.textContent = r.qty;
        const plus = document.createElement('button');
        plus.textContent = '+';
        plus.setAttribute('aria-label', `Добавить ещё одну порцию «${item.name}»`);
        plus.addEventListener('click', () => changeQty(i, 1));
        qty.append(minus, num, plus);
        row.appendChild(qty);

        const sum = document.createElement('div');
        sum.className = 'cart-row__sum';
        sum.textContent = fmt(price * r.qty);
        row.appendChild(sum);

        itemsEl.appendChild(row);
      });
    }

    totalEl.textContent = fmt(cartTotal());
    updateWaLink();
  }

  function openCart() {
    sheet.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    updateCartUI();
  }
  function closeCart() {
    sheet.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = '';
    updateCartUI();
  }

  fab.addEventListener('click', openCart);
  document.getElementById('cartClose').addEventListener('click', closeCart);
  backdrop.addEventListener('click', closeCart);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeCart(); closeLightbox(); }
  });
  [nameInput, commentInput].forEach((el) => el.addEventListener('input', updateWaLink));
  document.querySelectorAll('input[name="mode"]').forEach((el) => el.addEventListener('change', updateWaLink));
  sendBtn.addEventListener('click', (e) => {
    if (cart.length === 0) { e.preventDefault(); return; }
    updateWaLink();
  });

  updateCartUI();

  /* ===================== ГАЛЕРЕЯ ===================== */
  const galleryEl = document.getElementById('galleryGrid');
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbCaption = document.getElementById('lbCaption');
  let lbIndex = 0;

  GALLERY.forEach((g, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Открыть фото: ${g.title}`);
    const img = document.createElement('img');
    img.src = imgSrc(g.img, 'sm');
    img.alt = g.title;
    img.loading = 'lazy';
    img.width = 480; img.height = 640;
    btn.appendChild(img);
    btn.addEventListener('click', () => openLightbox(i));
    galleryEl.appendChild(btn);
  });

  function showLb(i) {
    lbIndex = (i + GALLERY.length) % GALLERY.length;
    const g = GALLERY[lbIndex];
    lbImg.src = imgSrc(g.img, 'md');
    lbImg.alt = g.title;
    lbCaption.textContent = g.title;
  }
  function openLightbox(i) {
    showLb(i);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
  }
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', () => showLb(lbIndex - 1));
  document.getElementById('lbNext').addEventListener('click', () => showLb(lbIndex + 1));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (lightbox.hidden) return;
    if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
    if (e.key === 'ArrowRight') showLb(lbIndex + 1);
  });

  /* ===================== Мелочи ===================== */
  document.getElementById('year').textContent = new Date().getFullYear();
})();
