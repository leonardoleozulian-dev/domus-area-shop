
const state = {
  products: [],
  filtered: [],
  cart: JSON.parse(localStorage.getItem('domus_cart') || '[]'),
  filters: { category: 'All', query: '', maxPrice: 999, sort: 'featured' }
};

const euro = new Intl.NumberFormat('en-NL', { style: 'currency', currency: 'EUR' });

function saveCart() {
  localStorage.setItem('domus_cart', JSON.stringify(state.cart));
  updateCartCount();
  renderCartDrawer();
}

function updateCartCount() {
  const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach(el => el.textContent = count);
}

function addToCart(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
  const existing = state.cart.find(item => item.id === id);
  if (existing) existing.qty += 1;
  else state.cart.push({ id, qty: 1 });
  saveCart();
  openCart();
}

function changeQty(id, delta) {
  const item = state.cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter(i => i.id !== id);
  saveCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter(i => i.id !== id);
  saveCart();
}

function getCartLines() {
  return state.cart.map(item => {
    const product = state.products.find(p => p.id === item.id);
    return product ? { ...product, qty: item.qty } : null;
  }).filter(Boolean);
}

function getCartSubtotal() {
  return getCartLines().reduce((sum, item) => sum + ((item.price || 0) * item.qty), 0);
}

function renderFeatured() {
  const wrap = document.querySelector('#featuredProducts');
  if (!wrap) return;
  wrap.innerHTML = state.products.slice(0, 8).map(productCard).join('');
}

function uniqueCategories() {
  return ['All', ...new Set(state.products.map(p => p.category))];
}

function renderFilters() {
  const wrap = document.querySelector('#categoryFilters');
  if (!wrap) return;
  wrap.innerHTML = uniqueCategories().map(cat => `<button class="chip ${cat===state.filters.category ? 'active': ''}" data-category="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('');
}

function productCard(p) {
  const price = p.price ? euro.format(p.price) : 'Price on request';
  const badge = p.price ? '' : '<span class="badge subtle">B2B quote</span>';
  return `
    <article class="product-card reveal">
      <div class="product-media">
        <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy">
        <div class="product-actions">
          <button class="ghost-btn" data-quick-view="${p.id}">Quick view</button>
          <button class="ghost-btn" data-add="${p.id}">Add</button>
        </div>
      </div>
      <div class="product-body">
        <div class="eyebrow-row">
          <span class="eyebrow">${escapeHtml(p.category)}</span>
          ${badge}
        </div>
        <h3>${escapeHtml(p.name)}</h3>
        <p class="muted">${escapeHtml(p.tag || '')}</p>
        <p>${escapeHtml(p.desc || '')}</p>
        <div class="product-meta">
          <span>${escapeHtml(p.size || '')}</span>
          <strong>${price}</strong>
        </div>
      </div>
    </article>
  `;
}

function applyFilters() {
  let list = [...state.products];
  const q = state.filters.query.toLowerCase().trim();
  if (state.filters.category !== 'All') list = list.filter(p => p.category === state.filters.category);
  if (q) list = list.filter(p => [p.name, p.category, p.tag, p.desc].join(' ').toLowerCase().includes(q));
  list = list.filter(p => (p.price || 0) <= state.filters.maxPrice || p.price === null);
  switch (state.filters.sort) {
    case 'price-asc': list.sort((a,b)=> (a.price ?? 999) - (b.price ?? 999)); break;
    case 'price-desc': list.sort((a,b)=> (b.price ?? 0) - (a.price ?? 0)); break;
    case 'name': list.sort((a,b)=> a.name.localeCompare(b.name)); break;
    default:
      list.sort((a,b)=> (a.price===null) - (b.price===null));
  }
  state.filtered = list;
  renderCatalog();
}

function renderCatalog() {
  const grid = document.querySelector('#catalogGrid');
  const results = document.querySelector('#resultsCount');
  if (!grid) return;
  results.textContent = `${state.filtered.length} product${state.filtered.length===1?'':'s'}`;
  grid.innerHTML = state.filtered.map(productCard).join('');
}

function renderCartDrawer() {
  const wrap = document.querySelector('#cartItems');
  const subtotal = document.querySelector('#cartSubtotal');
  if (!wrap) return;
  const lines = getCartLines();
  wrap.innerHTML = lines.length ? lines.map(item => `
    <div class="cart-line">
      <img src="${item.image}" alt="${escapeHtml(item.name)}">
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <p>${escapeHtml(item.size || '')}</p>
        <div class="qty-controls">
          <button data-qty="${item.id}" data-delta="-1">−</button>
          <span>${item.qty}</span>
          <button data-qty="${item.id}" data-delta="1">+</button>
          <button class="link-btn" data-remove="${item.id}">Remove</button>
        </div>
      </div>
      <strong>${item.price ? euro.format(item.price * item.qty) : 'Quote'}</strong>
    </div>
  `).join('') : '<p class="muted">Your cart is empty. A modern tragedy.</p>';
  subtotal.textContent = euro.format(getCartSubtotal());
  const summary = buildOrderSummary();
  const wa = document.querySelector('#checkoutWhatsapp');
  if (wa) {
    const txt = encodeURIComponent(summary);
    wa.href = `https://wa.me/${window.DOMUS_CONFIG.whatsappNumber}?text=${txt}`;
  }
}

function buildOrderSummary(extra = {}) {
  const lines = getCartLines();
  const list = lines.map(l => `• ${l.name} x${l.qty}${l.price ? ` (${euro.format(l.price)} each)` : ' (quote)'}`).join('%0A');
  const formLines = Object.entries(extra).filter(([,v]) => v).map(([k,v]) => `${k}: ${v}`).join('%0A');
  return `${window.DOMUS_CONFIG.whatsappPrefill}%0A%0AOrder:%0A${list || 'No items selected'}%0A%0ASubtotal:%20${encodeURIComponent(euro.format(getCartSubtotal()))}%0A${formLines}`;
}

function openCart() { document.body.classList.add('cart-open'); }
function closeCart() { document.body.classList.remove('cart-open'); }

function openModal(id) {
  const p = state.products.find(x => x.id === id);
  const modal = document.querySelector('#productModal');
  const body = document.querySelector('#modalBody');
  if (!p || !modal || !body) return;
  body.innerHTML = `
    <div class="modal-grid">
      <img src="${p.image}" alt="${escapeHtml(p.name)}">
      <div>
        <span class="eyebrow">${escapeHtml(p.category)}</span>
        <h3>${escapeHtml(p.name)}</h3>
        <p class="muted">${escapeHtml(p.tag || '')}</p>
        <p>${escapeHtml(p.desc || '')}</p>
        <ul class="feature-list">
          <li>Format: ${escapeHtml(p.size || 'N/A')}</li>
          <li>Origin: Italy</li>
          <li>Import format: boutique / curated</li>
        </ul>
        <div class="modal-actions">
          <strong>${p.price ? euro.format(p.price) : 'Price on request'}</strong>
          <button class="primary-btn" data-add="${p.id}">Add to cart</button>
        </div>
      </div>
    </div>`;
  modal.showModal();
}

function setupCheckoutForm() {
  const form = document.querySelector('#checkoutForm');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const message = buildOrderSummary({
      Name: data.name,
      Company: data.company,
      Email: data.email,
      Phone: data.phone,
      Notes: data.notes
    });
    window.location.href = `https://wa.me/${window.DOMUS_CONFIG.whatsappNumber}?text=${message}`;
  });
});

function escapeHtml(str='') {
  return str.replace(/[&<>\"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#039;'}[m]));
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    const cat = e.target.closest('[data-category]');
    const quick = e.target.closest('[data-quick-view]');
    const qty = e.target.closest('[data-qty]');
    const rem = e.target.closest('[data-remove]');
    if (add) addToCart(add.dataset.add);
    if (cat) { state.filters.category = cat.dataset.category; renderFilters(); applyFilters(); }
    if (quick) openModal(quick.dataset.quickView);
    if (qty) changeQty(qty.dataset.qty, Number(qty.dataset.delta));
    if (rem) removeFromCart(rem.dataset.remove);
    if (e.target.matches('[data-open-cart]')) openCart();
    if (e.target.matches('[data-close-cart], .cart-overlay')) closeCart();
  });
  document.querySelector('#searchInput')?.addEventListener('input', e => { state.filters.query = e.target.value; applyFilters(); });
  document.querySelector('#sortSelect')?.addEventListener('change', e => { state.filters.sort = e.target.value; applyFilters(); });
  document.querySelector('#maxPrice')?.addEventListener('input', e => {
    state.filters.maxPrice = Number(e.target.value);
    document.querySelector('#maxPriceLabel').textContent = `€${e.target.value}`;
    applyFilters();
  });
  document.querySelector('#year').textContent = new Date().getFullYear();
}

async function init() {
  const res = await fetch('assets/products.json');
  state.products = await res.json();
  renderFeatured();
  renderFilters();
  applyFilters();
  updateCartCount();
  renderCartDrawer();
  bindEvents();
  setupCheckoutForm();
}

document.addEventListener('DOMContentLoaded', init);
