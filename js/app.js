/* Yasithma Products — Interactive Storefront Logic (Vanilla JS) */

(function () {
  const DATA = window.YASITHMA_DATA;
  const STORAGE_KEY = 'yasithma-cart-storage';

  // --- State ---
  let state = {
    items: [],
    wishlistIds: [],
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.state) {
          state.items = Array.isArray(parsed.state.items) ? parsed.state.items : [];
          state.wishlistIds = Array.isArray(parsed.state.wishlistIds) ? parsed.state.wishlistIds : [];
        } else if (parsed) {
          state.items = Array.isArray(parsed.items) ? parsed.items : [];
          state.wishlistIds = Array.isArray(parsed.wishlistIds) ? parsed.wishlistIds : [];
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ state }));
    } catch {
      // Ignore storage errors
    }
  }

  function formatLkr(amount, withDecimals = true) {
    return Number(amount).toLocaleString('en-LK', {
      minimumFractionDigits: withDecimals ? 2 : 0,
      maximumFractionDigits: withDecimals ? 2 : 0,
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- Header Scroll Behavior ---
  function initHeaderScroll() {
    const header = document.getElementById('site-header');
    if (!header) return;
    const onScroll = () => {
      if (window.scrollY > 24) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // --- Search Toggle & Mobile Menu ---
  function initNavControls() {
    const searchToggle = document.getElementById('search-toggle-btn');
    const searchBar = document.getElementById('header-search-bar');
    const searchInput = document.getElementById('header-search-input');

    if (searchToggle && searchBar) {
      searchToggle.addEventListener('click', () => {
        const isHidden = searchBar.classList.toggle('hidden');
        if (!isHidden && searchInput) searchInput.focus();
      });
    }

    const mobileOpen = document.getElementById('mobile-menu-open');
    const mobileDrawer = document.getElementById('mobile-menu-drawer');
    const mobileClose = document.getElementById('mobile-menu-close');
    const mobileScrim = document.getElementById('mobile-menu-scrim');

    if (mobileOpen && mobileDrawer) {
      const closeMenu = () => mobileDrawer.classList.add('hidden');
      mobileOpen.addEventListener('click', () => mobileDrawer.classList.remove('hidden'));
      if (mobileClose) mobileClose.addEventListener('click', closeMenu);
      if (mobileScrim) mobileScrim.addEventListener('click', closeMenu);
      mobileDrawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
    }
  }

  // --- Badges ---
  function updateHeaderBadges() {
    const cartBadge = document.getElementById('cart-count-badge');
    const wishlistBadge = document.getElementById('wishlist-count-badge');
    const totalCount = state.items.reduce((acc, i) => acc + i.quantity, 0);

    if (cartBadge) {
      cartBadge.textContent = String(totalCount);
      cartBadge.classList.toggle('hidden', totalCount === 0);
    }
    if (wishlistBadge) {
      wishlistBadge.textContent = String(state.wishlistIds.length);
      wishlistBadge.classList.toggle('hidden', state.wishlistIds.length === 0);
    }
  }

  // --- Cart Operations ---
  function addToCart(productId, qty = 1) {
    const product = DATA.products.find((p) => p.id === productId);
    if (!product || !product.isAvailable || product.stockQuantity <= 0) return;

    const existing = state.items.find((i) => i.productId === productId);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + qty, product.stockQuantity);
    } else {
      state.items.push({
        productId: product.id,
        name: product.name,
        sinhalaName: product.sinhalaName || '',
        tamilName: product.tamilName || '',
        slug: product.slug,
        netWeight: product.netWeight,
        priceLkr: product.priceLkr,
        imageUrl: product.imageUrl,
        stockQuantity: product.stockQuantity,
        quantity: Math.min(qty, product.stockQuantity),
      });
    }
    saveState();
    updateHeaderBadges();
    renderCartDrawer();
    openCartDrawer();
  }

  function updateCartQty(productId, newQty) {
    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }
    state.items = state.items.map((item) =>
      item.productId === productId
        ? { ...item, quantity: Math.min(newQty, item.stockQuantity) }
        : item
    );
    saveState();
    updateHeaderBadges();
    renderCartDrawer();
  }

  function removeFromCart(productId) {
    state.items = state.items.filter((i) => i.productId !== productId);
    saveState();
    updateHeaderBadges();
    renderCartDrawer();
  }

  function toggleWishlist(productId) {
    if (state.wishlistIds.includes(productId)) {
      state.wishlistIds = state.wishlistIds.filter((id) => id !== productId);
    } else {
      state.wishlistIds.push(productId);
    }
    saveState();
    updateHeaderBadges();
    document.querySelectorAll(`[data-wishlist-btn="${productId}"]`).forEach((btn) => {
      const active = state.wishlistIds.includes(productId);
      btn.classList.toggle('is-wishlisted', active);
      btn.setAttribute('aria-label', active ? 'Remove from wishlist' : 'Add to wishlist');
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', active ? 'currentColor' : 'none');
    });
  }

  // --- Cart Drawer ---
  function openCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer) {
      renderCartDrawer();
      drawer.classList.remove('hidden');
    }
  }

  function closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    if (drawer) drawer.classList.add('hidden');
  }

  function buildWhatsAppUrl(subtotal, deliveryFee) {
    const lines = [
      'Hello Yasithma Products, I would like to place an order:',
      '',
      ...state.items.map(
        (i) => `- ${i.name} (${i.netWeight}) x ${i.quantity} = LKR ${formatLkr(i.priceLkr * i.quantity)}`
      ),
      '',
      `Subtotal: LKR ${formatLkr(subtotal)}`,
      `Delivery: ${deliveryFee === 0 ? 'FREE' : 'LKR ' + formatLkr(deliveryFee)}`,
      `Total: LKR ${formatLkr(subtotal + deliveryFee)}`,
    ];
    return `https://wa.me/${DATA.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  function renderCartDrawer() {
    const itemsEl = document.getElementById('cart-items-container');
    const bannerEl = document.getElementById('cart-free-banner');
    const footerEl = document.getElementById('cart-footer');
    if (!itemsEl) return;

    const subtotal = state.items.reduce((acc, i) => acc + i.priceLkr * i.quantity, 0);
    const threshold = DATA.freeDeliveryThresholdLkr;
    const deliveryFee = subtotal === 0 ? 0 : subtotal >= threshold ? 0 : DATA.standardDeliveryLkr;
    const total = subtotal + deliveryFee;

    if (bannerEl) {
      if (state.items.length > 0 && subtotal < threshold) {
        bannerEl.innerHTML = `Add <strong>LKR ${formatLkr(threshold - subtotal)}</strong> more for <strong>FREE Islandwide Delivery</strong>`;
        bannerEl.classList.remove('hidden');
      } else {
        bannerEl.classList.add('hidden');
      }
    }

    if (state.items.length === 0) {
      itemsEl.innerHTML = `
        <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1rem;padding:3rem 0;">
          <div style="width:4rem;height:4rem;border-radius:9999px;background:var(--sage-soft);display:flex;align-items:center;justify-content:center;color:var(--forest);">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
          </div>
          <p class="font-serif" style="font-size:1.25rem;color:var(--forest);">Your herbal basket is empty</p>
          <p style="font-size:0.75rem;color:rgba(38,53,44,0.7);max-width:20rem;">
            Explore our Ceylon floral teas and finely milled botanical powders.
          </p>
          <a href="shop.html" class="btn-primary" style="font-size:0.75rem;padding:0.75rem 1.5rem;">
            Browse Products
          </a>
        </div>
      `;
      if (footerEl) footerEl.classList.add('hidden');
      return;
    }

    itemsEl.innerHTML = state.items
      .map((item) => {
        const matchedProduct = DATA.products.find((p) => p.id === item.productId);
        const sinhalaName = item.sinhalaName || (matchedProduct ? matchedProduct.sinhalaName : '');
        const tamilName = item.tamilName || (matchedProduct ? matchedProduct.tamilName : '');
        return `
        <div class="cart-item">
          <div class="cart-item__img-wrap">
            <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" />
          </div>
          <div class="cart-item__info">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                <div>
                  ${sinhalaName ? `<p style="font-family:var(--font-sinhala);font-size:1rem;font-weight:700;color:var(--forest);line-height:1.25;">${escapeHtml(sinhalaName)}</p>` : ''}
                  <span class="font-serif" style="font-size:0.875rem;font-weight:600;color:var(--botanical-text);">${escapeHtml(item.name)}</span>
                  ${tamilName ? `<p style="font-family:var(--font-tamil);font-size:0.75rem;font-weight:500;color:var(--sage);line-height:1.3;">${escapeHtml(tamilName)}</p>` : ''}
                </div>
                <button type="button" aria-label="Remove item" data-cart-remove="${escapeHtml(item.productId)}" style="color:rgba(38,53,44,0.5);">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
              </div>
              <p style="font-size:0.75rem;color:var(--sage);">${escapeHtml(item.netWeight)}</p>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.5rem;">
              <div class="qty-control">
                <button type="button" aria-label="Decrease quantity" data-cart-dec="${escapeHtml(item.productId)}">−</button>
                <span>${item.quantity}</span>
                <button type="button" aria-label="Increase quantity" data-cart-inc="${escapeHtml(item.productId)}">+</button>
              </div>
              <span style="font-size:0.875rem;font-weight:700;color:var(--forest);">
                LKR ${formatLkr(item.priceLkr * item.quantity, false)}
              </span>
            </div>
          </div>
        </div>
      `;
      })
      .join('');

    if (footerEl) {
      footerEl.classList.remove('hidden');
      const subEl = document.getElementById('cart-subtotal');
      const delEl = document.getElementById('cart-delivery');
      const totEl = document.getElementById('cart-total');
      const waEl = document.getElementById('cart-whatsapp-btn');

      if (subEl) subEl.textContent = `LKR ${formatLkr(subtotal)}`;
      if (delEl) delEl.textContent = deliveryFee === 0 ? 'FREE' : `LKR ${formatLkr(deliveryFee)}`;
      if (totEl) totEl.textContent = `LKR ${formatLkr(total)}`;
      if (waEl) waEl.setAttribute('href', buildWhatsAppUrl(subtotal, deliveryFee));
    }

    itemsEl.querySelectorAll('[data-cart-remove]').forEach((btn) =>
      btn.addEventListener('click', () => removeFromCart(btn.getAttribute('data-cart-remove')))
    );
    itemsEl.querySelectorAll('[data-cart-dec]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cart-dec');
        const found = state.items.find((i) => i.productId === id);
        if (found) updateCartQty(id, found.quantity - 1);
      })
    );
    itemsEl.querySelectorAll('[data-cart-inc]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cart-inc');
        const found = state.items.find((i) => i.productId === id);
        if (found) updateCartQty(id, found.quantity + 1);
      })
    );
  }

  function initCartDrawerEvents() {
    const openBtn = document.getElementById('open-cart-btn');
    const closeBtn = document.getElementById('close-cart-btn');
    const scrim = document.getElementById('cart-drawer-scrim');

    if (openBtn) openBtn.addEventListener('click', openCartDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeCartDrawer);
    if (scrim) scrim.addEventListener('click', closeCartDrawer);
  }

  // --- Product Card Rendering ---
  function renderProductCard(product, includeQuickView = true) {
    const inStock = product.isAvailable && product.stockQuantity > 0;
    const isWishlisted = state.wishlistIds.includes(product.id);

    return `
      <article class="product-card">
        <div class="product-card__media">
          <a href="shop.html?q=${encodeURIComponent(product.name)}" style="display:block;width:100%;height:100%;">
            <img
              src="${escapeHtml(product.imageUrl)}"
              alt="${escapeHtml(product.name)} - Yasithma Products"
              class="product-card__img"
              loading="lazy"
            />
          </a>
          <div class="product-card__badges">
            <span class="pill-badge">${escapeHtml(product.categoryName)}</span>
            ${!inStock ? '<span class="pill-badge pill-badge--out">Out of Stock</span>' : ''}
          </div>
          <div class="product-card__actions">
            <button
              type="button"
              class="card-action-btn ${isWishlisted ? 'is-wishlisted' : ''}"
              data-wishlist-btn="${escapeHtml(product.id)}"
              aria-label="${isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="${isWishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            </button>
            ${
              includeQuickView
                ? `<button
                    type="button"
                    class="card-action-btn card-action-btn--quickview"
                    data-quickview-btn="${escapeHtml(product.id)}"
                    aria-label="Quick view product"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>`
                : ''
            }
          </div>
        </div>
        <div class="product-card__body">
          <div>
            <div class="product-card__meta">
              <span>Net Wt: ${escapeHtml(product.netWeight)}</span>
              <span class="${inStock ? 'stock-ok' : 'stock-out'}">${inStock ? 'In Stock' : 'Unavailable'}</span>
            </div>
            ${product.sinhalaName ? `<p class="product-card__sinhala">${escapeHtml(product.sinhalaName)}</p>` : ''}
            <h3 class="product-card__title">${escapeHtml(product.name)}</h3>
            ${product.tamilName ? `<p class="product-card__tamil">${escapeHtml(product.tamilName)}</p>` : ''}
            <div class="product-card__desc-group">
              ${product.shortDescriptionSi ? `<p class="product-card__desc product-card__desc--si">${escapeHtml(product.shortDescriptionSi)}</p>` : ''}
              <p class="product-card__desc">${escapeHtml(product.shortDescription)}</p>
              ${product.shortDescriptionTa ? `<p class="product-card__desc product-card__desc--ta">${escapeHtml(product.shortDescriptionTa)}</p>` : ''}
            </div>
          </div>
          <div class="product-card__footer">
            <div>
              <span class="product-card__price">LKR ${formatLkr(product.priceLkr)}</span>
              ${product.isSamplePrice ? '<span class="product-card__sample">Sample price • Editable</span>' : ''}
            </div>
            <button
              type="button"
              class="btn-add-cart"
              data-add-cart="${escapeHtml(product.id)}"
              ${!inStock ? 'disabled' : ''}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
              Add
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductGridEvents(container) {
    container.querySelectorAll('[data-add-cart]').forEach((btn) =>
      btn.addEventListener('click', () => addToCart(btn.getAttribute('data-add-cart')))
    );
    container.querySelectorAll('[data-wishlist-btn]').forEach((btn) =>
      btn.addEventListener('click', () => toggleWishlist(btn.getAttribute('data-wishlist-btn')))
    );
    container.querySelectorAll('[data-quickview-btn]').forEach((btn) =>
      btn.addEventListener('click', () => openQuickView(btn.getAttribute('data-quickview-btn')))
    );
  }

  // --- Quick View Modal ---
  let activeQuickViewId = null;

  function openQuickView(productId) {
    const product = DATA.products.find((p) => p.id === productId);
    const modal = document.getElementById('quickview-modal');
    if (!product || !modal) return;

    activeQuickViewId = product.id;
    document.getElementById('qv-img').src = product.imageUrl;
    document.getElementById('qv-img').alt = product.name;
    document.getElementById('qv-meta').textContent = `${product.categoryName} • ${product.netWeight}`;
    const qvSinhala = document.getElementById('qv-sinhala');
    if (qvSinhala) {
      qvSinhala.textContent = product.sinhalaName || '';
      qvSinhala.classList.toggle('hidden', !product.sinhalaName);
    }
    document.getElementById('qv-title').textContent = product.name;
    const qvTamil = document.getElementById('qv-tamil');
    if (qvTamil) {
      qvTamil.textContent = product.tamilName || '';
      qvTamil.classList.toggle('hidden', !product.tamilName);
    }
    document.getElementById('qv-price').textContent = `LKR ${formatLkr(product.priceLkr)}`;
    const qvDescSi = document.getElementById('qv-desc-si');
    if (qvDescSi) {
      qvDescSi.textContent = product.shortDescriptionSi || '';
      qvDescSi.classList.toggle('hidden', !product.shortDescriptionSi);
    }
    document.getElementById('qv-desc').textContent = product.shortDescription;
    const qvDescTa = document.getElementById('qv-desc-ta');
    if (qvDescTa) {
      qvDescTa.textContent = product.shortDescriptionTa || '';
      qvDescTa.classList.toggle('hidden', !product.shortDescriptionTa);
    }
    document.getElementById('qv-ingredients').textContent = product.ingredients;
    const shopLink = document.getElementById('qv-shop-link');
    if (shopLink) {
      shopLink.href = `shop.html?q=${encodeURIComponent(product.name)}`;
    }
    modal.classList.remove('hidden');
  }

  function closeQuickView() {
    const modal = document.getElementById('quickview-modal');
    if (modal) modal.classList.add('hidden');
    activeQuickViewId = null;
  }

  function initQuickViewEvents() {
    const modal = document.getElementById('quickview-modal');
    const closeBtn = document.getElementById('qv-close-btn');
    const addBtn = document.getElementById('qv-add-btn');

    if (closeBtn) closeBtn.addEventListener('click', closeQuickView);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeQuickView();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeQuickView();
        closeCartDrawer();
        const mobileMenu = document.getElementById('mobile-menu-drawer');
        if (mobileMenu) mobileMenu.classList.add('hidden');
        const mobileFilter = document.getElementById('mobile-filter-drawer');
        if (mobileFilter) mobileFilter.classList.add('hidden');
      }
    });
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (activeQuickViewId) {
          const idToAdd = activeQuickViewId;
          closeQuickView();
          addToCart(idToAdd);
        }
      });
    }
  }

  // --- Homepage Init ---
  function initHomePage() {
    const catGrid = document.getElementById('categories-grid');
    if (catGrid) {
      catGrid.innerHTML = DATA.categories
        .map(
          (cat) => `
          <a href="shop.html?category=${encodeURIComponent(cat.slug)}" class="category-card">
            <div class="category-card__media">
              <img src="${escapeHtml(cat.imageUrl)}" alt="${escapeHtml(cat.name)}" class="category-card__img" />
              <div class="category-card__overlay"></div>
              <div class="category-card__caption">
                <h3>${escapeHtml(cat.name)}</h3>
                <p>${escapeHtml(cat.description)}</p>
              </div>
            </div>
            <div class="category-card__footer">
              <span>Explore ${escapeHtml(cat.name)}</span>
              <svg width="16" height="16" class="category-card__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </div>
          </a>
        `
        )
        .join('');
    }

    const featuredGrid = document.getElementById('featured-products-grid');
    if (featuredGrid) {
      const sorted = [...DATA.products].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
      featuredGrid.innerHTML = sorted.map((p) => renderProductCard(p, true)).join('');
      bindProductGridEvents(featuredGrid);
    }

    const newsletterForm = document.getElementById('newsletter-form');
    if (newsletterForm) {
      newsletterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const consent = document.getElementById('newsletter-consent');
        const email = document.getElementById('newsletter-email');
        const errorEl = document.getElementById('newsletter-error');
        const successEl = document.getElementById('newsletter-success');

        if (!consent.checked) {
          errorEl.textContent = 'Please agree to receive botanical updates.';
          errorEl.classList.remove('hidden');
          return;
        }
        if (!email.value.trim()) return;

        errorEl.classList.add('hidden');
        newsletterForm.classList.add('hidden');
        successEl.classList.remove('hidden');
      });
    }
  }

  // --- Shop Page Init ---
  function initShopPage() {
    const grid = document.getElementById('shop-products-grid');
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    let filterState = {
      search: params.get('q') || '',
      category: params.get('category') || '',
      maxPrice: 1000,
      inStockOnly: false,
      sortBy: 'featured',
    };

    const searchInput = document.getElementById('shop-search-input');
    const sortSelect = document.getElementById('shop-sort-select');
    const desktopFilters = document.getElementById('desktop-filters-slot');
    const mobileFilters = document.getElementById('mobile-filters-slot');
    const mobileFilterOpen = document.getElementById('mobile-filter-open');
    const mobileFilterDrawer = document.getElementById('mobile-filter-drawer');
    const mobileFilterClose = document.getElementById('mobile-filter-close');
    const mobileFilterScrim = document.getElementById('mobile-filter-scrim');

    if (searchInput) {
      searchInput.value = filterState.search;
      searchInput.addEventListener('input', (e) => {
        filterState.search = e.target.value;
        renderShopResults();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        filterState.sortBy = e.target.value;
        renderShopResults();
      });
    }

    if (mobileFilterOpen && mobileFilterDrawer) {
      const close = () => mobileFilterDrawer.classList.add('hidden');
      mobileFilterOpen.addEventListener('click', () => mobileFilterDrawer.classList.remove('hidden'));
      if (mobileFilterClose) mobileFilterClose.addEventListener('click', close);
      if (mobileFilterScrim) mobileFilterScrim.addEventListener('click', close);
    }

    function renderFilterControls(target) {
      if (!target) return;
      target.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:1.5rem;">
          <div>
            <h3 class="font-serif" style="font-size:1rem;font-weight:600;color:var(--forest);margin-bottom:0.75rem;">Categories</h3>
            <div style="display:flex;flex-direction:column;gap:0.5rem;">
              <button type="button" class="filter-cat-btn ${filterState.category === '' ? 'is-active' : ''}" data-filter-cat="">
                All Botanicals (${DATA.products.length})
              </button>
              ${DATA.categories
                .map(
                  (cat) => `
                  <button type="button" class="filter-cat-btn ${filterState.category === cat.slug ? 'is-active' : ''}" data-filter-cat="${escapeHtml(cat.slug)}">
                    ${escapeHtml(cat.name)}
                  </button>
                `
                )
                .join('')}
            </div>
          </div>

          <div style="padding-top:1rem;border-top:1px solid rgba(120,145,106,0.2);">
            <div style="display:flex;justify-content:space-between;font-size:0.75rem;font-weight:600;color:var(--forest);margin-bottom:0.5rem;">
              <span>Max Price</span>
              <span data-max-price-label>LKR ${filterState.maxPrice}</span>
            </div>
            <input type="range" min="200" max="1000" step="50" value="${filterState.maxPrice}" data-max-price-input style="width:100%;accent-color:var(--forest);" />
          </div>

          <div style="padding-top:1rem;border-top:1px solid rgba(120,145,106,0.2);">
            <label style="display:flex;align-items:center;gap:0.625rem;font-size:0.75rem;font-weight:500;cursor:pointer;">
              <input type="checkbox" ${filterState.inStockOnly ? 'checked' : ''} data-instock-input style="accent-color:var(--forest);" />
              <span>In Stock Only</span>
            </label>
          </div>
        </div>
      `;

      target.querySelectorAll('[data-filter-cat]').forEach((btn) =>
        btn.addEventListener('click', () => {
          filterState.category = btn.getAttribute('data-filter-cat');
          syncFilterUI();
          renderShopResults();
        })
      );

      const rangeInput = target.querySelector('[data-max-price-input]');
      if (rangeInput) {
        rangeInput.addEventListener('input', (e) => {
          filterState.maxPrice = Number(e.target.value);
          document.querySelectorAll('[data-max-price-label]').forEach((el) => {
            el.textContent = `LKR ${filterState.maxPrice}`;
          });
          document.querySelectorAll('[data-max-price-input]').forEach((el) => {
            el.value = filterState.maxPrice;
          });
          renderShopResults();
        });
      }

      const stockInput = target.querySelector('[data-instock-input]');
      if (stockInput) {
        stockInput.addEventListener('change', (e) => {
          filterState.inStockOnly = e.target.checked;
          document.querySelectorAll('[data-instock-input]').forEach((el) => {
            el.checked = filterState.inStockOnly;
          });
          renderShopResults();
        });
      }
    }

    function syncFilterUI() {
      renderFilterControls(desktopFilters);
      renderFilterControls(mobileFilters);
    }

    function renderShopResults() {
      const q = filterState.search.trim().toLowerCase();
      const filtered = DATA.products
        .filter((p) => {
          if (filterState.category && p.categorySlug !== filterState.category) return false;
          if (filterState.inStockOnly && (!p.isAvailable || p.stockQuantity <= 0)) return false;
          if (p.priceLkr > filterState.maxPrice) return false;
          if (q) {
            const match =
              p.name.toLowerCase().includes(q) ||
              (p.sinhalaName && p.sinhalaName.toLowerCase().includes(q)) ||
              (p.tamilName && p.tamilName.toLowerCase().includes(q)) ||
              p.ingredients.toLowerCase().includes(q) ||
              p.shortDescription.toLowerCase().includes(q);
            if (!match) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (filterState.sortBy === 'price-asc') return a.priceLkr - b.priceLkr;
          if (filterState.sortBy === 'price-desc') return b.priceLkr - a.priceLkr;
          if (filterState.sortBy === 'name-asc') return a.name.localeCompare(b.name);
          return 0;
        });

      const emptyEl = document.getElementById('shop-empty-state');
      if (filtered.length === 0) {
        grid.classList.add('hidden');
        if (emptyEl) emptyEl.classList.remove('hidden');
      } else {
        grid.classList.remove('hidden');
        if (emptyEl) emptyEl.classList.add('hidden');
        grid.innerHTML = filtered.map((p) => renderProductCard(p, true)).join('');
        bindProductGridEvents(grid);
      }
    }

    const resetBtn = document.getElementById('shop-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        filterState = { search: '', category: '', maxPrice: 1000, inStockOnly: false, sortBy: 'featured' };
        if (searchInput) searchInput.value = '';
        if (sortSelect) sortSelect.value = 'featured';
        syncFilterUI();
        renderShopResults();
      });
    }

    syncFilterUI();
    renderShopResults();
  }

  // --- Footer Year ---
  function initFooterYear() {
    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  // --- Festive Snowfall Overlay ---
  function initSnowfall() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.id = 'snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakeCount = Math.min(55, Math.max(25, Math.floor(width / 26)));
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 2.8,
      speedY: 0.45 + Math.random() * 0.9,
      drift: Math.random() * Math.PI * 2,
      driftSpeed: 0.01 + Math.random() * 0.02,
      opacity: 0.35 + Math.random() * 0.45,
    }));

    window.addEventListener(
      'resize',
      () => {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
      },
      { passive: true }
    );

    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speedY;
        f.drift += f.driftSpeed;
        f.x += Math.sin(f.drift) * 0.45;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
        ctx.fill();
      }
      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  // --- Scroll Reveal Transitions ---
  function initScrollReveal() {
    const targets = document.querySelectorAll(
      '.hero-copy, .hero-media, .category-card, .product-card, .promise-card, .ritual-card, .story-media, .story-copy, .journal-card, .newsletter-inner'
    );
    if (!targets.length) return;

    if (
      !('IntersectionObserver' in window) ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }

    targets.forEach((el, idx) => {
      el.classList.add('reveal');
      el.style.transitionDelay = `${Math.min((idx % 4) * 70, 210)}ms`;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
  }

  // --- Boot ---
  document.addEventListener('DOMContentLoaded', () => {
    loadState();
    initHeaderScroll();
    initNavControls();
    initCartDrawerEvents();
    initQuickViewEvents();
    updateHeaderBadges();
    initHomePage();
    initShopPage();
    initFooterYear();
    initSnowfall();
    initScrollReveal();
  });
})();
