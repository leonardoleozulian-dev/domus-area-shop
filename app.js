
const state = {
  products: [],
  filtered: [],
  cart: loadCart(),
  activeCategory: "All",
  search: "",
  sort: "featured"
};

const formatPrice = (price) => {
  if (price === null || Number.isNaN(price)) return "Price on request";
  return new Intl.NumberFormat(window.DOMUS_CONFIG.locale, {
    style: "currency",
    currency: "EUR"
  }).format(price);
};

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("domus-cart")) || [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("domus-cart", JSON.stringify(state.cart));
}

function cartCount() {
  return state.cart.reduce((sum, item) => sum + item.qty, 0);
}

function cartTotal() {
  return state.cart.reduce((sum, item) => sum + ((item.price || 0) * item.qty), 0);
}

function updateConfigUI() {
  const wa = document.getElementById("waDisplay");
  const email = document.getElementById("emailDisplay");
  const ig = document.getElementById("igDisplay");
  const note = document.getElementById("deliveryNote");
  wa.textContent = window.DOMUS_CONFIG.whatsappDisplay;
  wa.href = `https://wa.me/${window.DOMUS_CONFIG.whatsapp.replace(/\D/g, "")}`;
  email.textContent = window.DOMUS_CONFIG.email;
  email.href = `mailto:${window.DOMUS_CONFIG.email}`;
  ig.textContent = window.DOMUS_CONFIG.instagram;
  note.textContent = window.DOMUS_CONFIG.deliveryNote;
}

function renderFilters() {
  const root = document.getElementById("categoryFilters");
  const categories = ["All", ...new Set(state.products.map(p => p.category))];
  root.innerHTML = categories.map(cat => `
    <button class="filter-chip ${cat === state.activeCategory ? "active" : ""}" data-cat="${cat}">
      ${cat}
    </button>
  `).join("");
  root.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      state.activeCategory = btn.dataset.cat;
      renderFilters();
      applyFilters();
    });
  });
}

function applyFilters() {
  let items = [...state.products];

  if (state.activeCategory !== "All") {
    items = items.filter(p => p.category === state.activeCategory);
  }

  if (state.search.trim()) {
    const q = state.search.toLowerCase();
    items = items.filter(p =>
      [p.name, p.category, p.subtitle, p.tagline, p.description]
        .filter(Boolean)
        .some(v => v.toLowerCase().includes(q))
    );
  }

  switch (state.sort) {
    case "name-asc":
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "price-asc":
      items.sort((a, b) => (a.price ?? Number.MAX_VALUE) - (b.price ?? Number.MAX_VALUE));
      break;
    case "price-desc":
      items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
      break;
    default:
      break;
  }

  state.filtered = items;
  document.getElementById("shopSummary").textContent = `${items.length} products visible across the current selection.`;
  renderProducts();
}

function renderProducts() {
  const root = document.getElementById("productGrid");
  if (!state.filtered.length) {
    root.innerHTML = `<div class="empty-state">
      <p class="eyebrow">No results</p>
      <h3>Nothing matched this search.</h3>
      <p>Try another keyword or collection filter. Humans do love making catalogues harder than necessary.</p>
    </div>`;
    return;
  }
  root.innerHTML = state.filtered.map(product => `
    <article class="product-card">
      <div class="product-image">
        <span class="product-badge">${product.category}</span>
        <img src="${product.image}" alt="${product.name}" loading="lazy" />
      </div>
      <div class="product-body">
        <div class="product-head">
          <div>
            <h3 class="product-title">${product.name}</h3>
            <p class="product-subtitle">${product.subtitle || "Curated artisanal product"}</p>
          </div>
          <span class="product-price">${formatPrice(product.price)}</span>
        </div>
        <p class="product-tagline">${product.tagline ? product.tagline : "Selected with care"}</p>
        <p class="product-desc">${product.description}</p>
        <div class="product-actions">
          <button class="btn btn-outline" data-view="${product.page}">Quick view</button>
          <button class="btn btn-dark" data-add="${product.page}">Add to cart</button>
        </div>
      </div>
    </article>
  `).join("");

  root.querySelectorAll("[data-view]").forEach(btn => {
    btn.addEventListener("click", () => openProductModal(Number(btn.dataset.view)));
  });
  root.querySelectorAll("[data-add]").forEach(btn => {
    btn.addEventListener("click", () => addToCart(Number(btn.dataset.add)));
  });
}

function addToCart(page) {
  const product = state.products.find(p => p.page === page);
  const existing = state.cart.find(item => item.page === page);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ ...product, qty: 1 });
  }
  saveCart();
  renderCart();
  openCart();
}

function updateQty(page, delta) {
  const item = state.cart.find(p => p.page === page);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    state.cart = state.cart.filter(p => p.page !== page);
  }
  saveCart();
  renderCart();
}

function removeFromCart(page) {
  state.cart = state.cart.filter(item => item.page !== page);
  saveCart();
  renderCart();
}

function renderCart() {
  document.getElementById("cartCount").textContent = cartCount();
  document.getElementById("cartTotal").textContent = formatPrice(cartTotal());
  const root = document.getElementById("cartItems");

  if (!state.cart.length) {
    root.innerHTML = `<div class="empty-state">
      <p class="eyebrow">Cart empty</p>
      <h3>Nothing selected yet.</h3>
      <p>Choose a few products first. Even the best checkout cannot sell philosophical absence.</p>
    </div>`;
  } else {
    root.innerHTML = state.cart.map(item => `
      <article class="cart-item">
        <img src="${item.image}" alt="${item.name}" />
        <div>
          <h3>${item.name}</h3>
          <p>${item.category}</p>
          <p>${formatPrice(item.price)} ${item.price === null ? "" : `each`}</p>
          <span class="remove-link" data-remove="${item.page}">Remove</span>
        </div>
        <div>
          <div class="qty-controls">
            <button data-qty="${item.page}" data-delta="-1">−</button>
            <strong>${item.qty}</strong>
            <button data-qty="${item.page}" data-delta="1">+</button>
          </div>
        </div>
      </article>
    `).join("");
  }

  root.querySelectorAll("[data-qty]").forEach(btn => {
    btn.addEventListener("click", () => updateQty(Number(btn.dataset.qty), Number(btn.dataset.delta)));
  });
  root.querySelectorAll("[data-remove]").forEach(btn => {
    btn.addEventListener("click", () => removeFromCart(Number(btn.dataset.remove)));
  });

  updateCheckoutLink();
}

function updateCheckoutLink() {
  const waLink = document.getElementById("checkoutWhatsApp");
  const base = window.DOMUS_CONFIG.whatsapp.replace(/\D/g, "");
  let lines = [
    `Hello Luca, I'd like to order from ${window.DOMUS_CONFIG.brandName}:`,
    ""
  ];
  if (!state.cart.length) {
    lines.push("- I'm interested in receiving a curated offer.");
  } else {
    state.cart.forEach(item => {
      const unit = item.price === null ? "price on request" : formatPrice(item.price);
      lines.push(`- ${item.qty} x ${item.name} (${unit})`);
    });
  }
  lines.push("");
  lines.push(window.DOMUS_CONFIG.deliveryNote);
  if (window.DOMUS_CONFIG.paymentLink) {
    lines.push(`Payment link available: ${window.DOMUS_CONFIG.paymentLink}`);
  }
  waLink.href = `https://wa.me/${base}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function openCart() {
  document.getElementById("cartDrawer").classList.add("open");
  document.getElementById("drawerBackdrop").classList.add("show");
  document.getElementById("cartDrawer").setAttribute("aria-hidden", "false");
}

function closeCart() {
  document.getElementById("cartDrawer").classList.remove("open");
  document.getElementById("drawerBackdrop").classList.remove("show");
  document.getElementById("cartDrawer").setAttribute("aria-hidden", "true");
}

function openProductModal(page) {
  const product = state.products.find(p => p.page === page);
  const modal = document.getElementById("productModal");
  const root = document.getElementById("modalContent");
  root.innerHTML = `
    <figure><img src="${product.image}" alt="${product.name}" /></figure>
    <div class="modal-copy">
      <p class="eyebrow">${product.category}</p>
      <h2 class="product-title">${product.name}</h2>
      <div class="modal-meta">
        <span class="meta-pill">${formatPrice(product.price)}</span>
        ${product.subtitle ? `<span class="meta-pill">${product.subtitle}</span>` : ""}
      </div>
      ${product.tagline ? `<p class="product-tagline">${product.tagline}</p>` : ""}
      <p class="product-desc">${product.description}</p>
      <div class="modal-actions">
        <button class="btn btn-secondary" id="modalAdd">Add to cart</button>
        <a class="btn btn-solid" href="#contact" onclick="document.getElementById('productModal').close()">Request private offer</a>
      </div>
    </div>
  `;
  modal.showModal();
  document.getElementById("modalAdd").addEventListener("click", () => {
    addToCart(product.page);
    modal.close();
  });
}

async function init() {
  updateConfigUI();
  const response = await fetch("products.json");
  state.products = await response.json();
  state.filtered = [...state.products];

  renderFilters();
  renderCart();
  applyFilters();

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    applyFilters();
  });

  document.getElementById("sortSelect").addEventListener("change", (e) => {
    state.sort = e.target.value;
    applyFilters();
  });

  document.getElementById("cartToggle").addEventListener("click", openCart);
  document.getElementById("cartClose").addEventListener("click", closeCart);
  document.getElementById("drawerBackdrop").addEventListener("click", closeCart);
  document.getElementById("clearCart").addEventListener("click", () => {
    state.cart = [];
    saveCart();
    renderCart();
  });

  document.getElementById("modalClose").addEventListener("click", () => {
    document.getElementById("productModal").close();
  });
}
init();
