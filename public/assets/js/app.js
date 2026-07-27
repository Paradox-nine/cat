const root = document.documentElement;
const themeToggle = document.querySelector('[data-theme-toggle]');
const searchInput = document.querySelector('[data-catalog-search]');
const productGrid = document.querySelector('[data-product-grid]');
const catalogMessage = document.querySelector('[data-catalog-message]');
const emptyState = document.querySelector('[data-empty-state]');
const toast = document.querySelector('[data-toast]');
const categoryGrid = document.querySelector('[data-category-grid]');
const favoriteList = document.querySelector('[data-favorite-list]');
const favoritesEmpty = document.querySelector('[data-favorites-empty]');
const favoritesSummary = document.querySelector('[data-favorites-summary]');
const selectionCountNodes = [...document.querySelectorAll('[data-selection-count]')];
const selectionList = document.querySelector('[data-selection-list]');
const selectionEmpty = document.querySelector('[data-selection-empty]');
const selectionSummary = document.querySelector('[data-selection-summary]');
const selectionItemCount = document.querySelector('[data-selection-item-count]');
const selectionTotal = document.querySelector('[data-selection-total]');
const selection = new Map();

let products = [];
let productCards = [];
let activeCategory = 'all';
const favorites = new Set();
try {
  const savedFavorites = JSON.parse(localStorage.getItem('northstar-favorites') || '[]');
  if (Array.isArray(savedFavorites)) savedFavorites.forEach((id) => favorites.add(id));
} catch {
  localStorage.removeItem('northstar-favorites');
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  })[character]);
}

function renderIcons() {
  if (window.lucide) {
    window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  localStorage.setItem('northstar-theme', theme);
  themeToggle?.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
  const icon = themeToggle?.querySelector('[data-lucide]');
  if (icon) icon.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
  renderIcons();
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

function updateSelectionCount() {
  const totalItems = [...selection.values()].reduce((total, entry) => total + entry.quantity, 0);
  selectionCountNodes.forEach((node) => { node.textContent = String(totalItems); });
  if (selectionItemCount) selectionItemCount.textContent = String(totalItems);
  if (selectionSummary) selectionSummary.textContent = `${selection.size} product${selection.size === 1 ? '' : 's'} · ${totalItems} item${totalItems === 1 ? '' : 's'}`;
}

function formatCurrency(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function formatPrice(product) {
  if (typeof product.price !== 'number' || !Number.isFinite(product.price)) return 'Price on request';
  return formatCurrency(product.price, product.currency || 'USD');
}

function getProductColors(product) {
  const colors = [
    ...(Array.isArray(product.colors) ? product.colors : []),
    ...(product.color ? [product.color] : []),
    ...(Array.isArray(product.variants) ? product.variants.map((variant) => variant?.color) : [])
  ].filter((color) => typeof color === 'string' && color.trim());
  return [...new Set(colors.map((color) => color.trim()))];
}

function getCardSelectedColor(product) {
  const colors = getProductColors(product);
  const select = productGrid?.querySelector(`[data-product-color][data-product-id="${CSS.escape(product.id)}"]`);
  return colors.includes(select?.value) ? select.value : colors[0] || 'Standard';
}

function colorOptions(product, selectedColor = '') {
  const colors = getProductColors(product);
  if (colors.length === 0) return '';
  if (colors.length === 1) return `<span class="product-color-static">Color: ${escapeHtml(colors[0])}</span>`;
  return `<label class="product-color" title="Choose a color before adding this item"><span class="product-color-label">Choose color</span>
    <select data-product-color data-product-id="${escapeHtml(product.id)}" aria-label="Choose color for ${escapeHtml(product.name)}">
      ${colors.map((color) => `<option value="${escapeHtml(color)}"${color === selectedColor ? ' selected' : ''}>${escapeHtml(color)}</option>`).join('')}
    </select>
  </label>`;
}

function persistFavorites() {
  localStorage.setItem('northstar-favorites', JSON.stringify([...favorites]));
}

function setFavoriteState(button, product) {
  const isFavorite = favorites.has(product.id);
  button.classList.toggle('is-favorite', isFavorite);
  button.setAttribute('aria-pressed', String(isFavorite));
  button.setAttribute('aria-label', `${isFavorite ? 'Remove' : 'Save'} ${product.name} ${isFavorite ? 'from' : 'to'} favorites`);
  button.title = isFavorite ? 'Remove from favorites' : 'Save to favorites';
  button.innerHTML = `<i data-lucide="${isFavorite ? 'heart-handshake' : 'heart'}"></i><span>${isFavorite ? 'Saved' : 'Favorite'}</span>`;
}

function renderFavorites() {
  const savedProducts = products.filter((product) => favorites.has(product.id));
  if (favoritesSummary) favoritesSummary.textContent = `${savedProducts.length} saved`;
  if (favoritesEmpty) favoritesEmpty.hidden = savedProducts.length > 0;
  if (!favoriteList) return;

  favoriteList.innerHTML = savedProducts.map((product) => `
    <div class="favorite-item">
      <div>
        <strong>${escapeHtml(product.name)}</strong>
        <span>${escapeHtml(product.category || 'Catalog')} · ${escapeHtml(formatPrice(product))}</span>
      </div>
      <button class="favorite-remove" type="button" data-favorite-remove="${escapeHtml(product.id)}">Remove favorite</button>
    </div>
  `).join('');
}

function renderCategories() {
  if (!categoryGrid) return;
  const categoryDefinitions = [
    ['all', 'All products', 'grid-2x2', 'sage'],
    ['cosmetic', 'Cosmetic', 'sparkles', 'sand'],
    ['electronic', 'Electronic', 'monitor', 'blue'],
    ['fashion', 'Fashion', 'shirt', 'ink'],
    ['home', 'Home', 'home', 'sage'],
    ['food', 'Food', 'utensils', 'sand'],
    ['other', 'Other', 'layers-3', 'blue']
  ];
  const knownCategories = new Set(categoryDefinitions.map(([value]) => value));
  const extraCategories = products
    .map((product) => product.category)
    .filter(Boolean)
    .filter((category, index, values) => values.findIndex((value) => value.toLowerCase() === category.toLowerCase()) === index)
    .filter((category) => !knownCategories.has(category.toLowerCase()))
    .map((category) => [category.toLowerCase(), category, 'tag', 'ink']);
  const categories = [...categoryDefinitions, ...extraCategories];

  categoryGrid.innerHTML = categories.map(([value, label, icon, theme]) => {
    const count = value === 'all'
      ? products.length
      : products.filter((product) => (product.category || '').toLowerCase() === value).length;
    return `<button class="category-card category-card-${theme}${activeCategory === value ? ' is-selected' : ''}" type="button" data-category-filter="${escapeHtml(value)}" aria-pressed="${activeCategory === value}">
      <span class="category-icon"><i data-lucide="${escapeHtml(icon)}"></i></span>
      <span><strong>${escapeHtml(label)}</strong><small>${count} product${count === 1 ? '' : 's'}</small></span>
      <i class="category-arrow" data-lucide="arrow-right"></i>
    </button>`;
  }).join('');
  renderIcons();
}

function renderSelection() {
  updateSelectionCount();
  if (!selectionList || !selectionEmpty) return;

  selectionEmpty.hidden = selection.size > 0;
  const totalPrice = [...selection.values()].reduce((total, entry) => {
    return total + (typeof entry.product.price === 'number' ? entry.product.price * entry.quantity : 0);
  }, 0);
  const totalCurrency = [...selection.values()].find((entry) => entry.product.currency)?.product.currency || 'USD';
  if (selectionTotal) selectionTotal.textContent = formatCurrency(totalPrice, totalCurrency);
  selectionList.innerHTML = [...selection.values()].map((entry) => {
    const { product, quantity } = entry;
    const colors = getProductColors(product);
    const selectedColor = colors.includes(entry.color) ? entry.color : colors[0] || 'Standard';
    const colorControl = colors.length > 1
      ? `<label class="selection-color">Color<select data-selection-color data-selection-id="${escapeHtml(product.id)}" aria-label="Choose color for ${escapeHtml(product.name)}">${colors.map((color) => `<option value="${escapeHtml(color)}"${color === selectedColor ? ' selected' : ''}>${escapeHtml(color)}</option>`).join('')}</select></label>`
      : `<span class="selection-color-static">Color: ${escapeHtml(selectedColor)}</span>`;
    return `
    <div class="selection-item">
      <div>
        <strong>${escapeHtml(product.name)}</strong>
        <span>${escapeHtml(formatPrice(product))} each · ${product.inStock ? 'In stock' : 'Out of stock'}</span>
      </div>
      <div class="selection-controls">
        ${colorControl}
        <div class="quantity-control" aria-label="Quantity for ${escapeHtml(product.name)}">
          <button type="button" data-quantity-change="-1" data-selection-id="${escapeHtml(product.id)}" aria-label="Decrease quantity"${quantity === 1 ? ' disabled' : ''}>−</button>
          <span data-selection-quantity>${quantity}</span>
          <button type="button" data-quantity-change="1" data-selection-id="${escapeHtml(product.id)}" aria-label="Increase quantity">+</button>
        </div>
        <button class="selection-remove" type="button" data-selection-remove="${escapeHtml(product.id)}">Remove</button>
      </div>
    </div>
  `;
  }).join('');
}

function setSelectionState(button, product) {
  const isSelected = selection.has(product.id);
  button.innerHTML = isSelected
    ? 'Added to selection <i data-lucide="check"></i>'
    : 'Add to selection <i data-lucide="plus"></i>';
  button.setAttribute('aria-pressed', String(isSelected));
}

function bindProductActions() {
  productCards = [...document.querySelectorAll('[data-searchable]')];

  productCards.forEach((card) => {
    const product = products.find((item) => item.id === card.dataset.productId);
    const button = card.querySelector('[data-add-selection]');
    if (!product || !button) return;

    setSelectionState(button, product);
    button.addEventListener('click', () => {
      if (selection.has(product.id)) {
        selection.delete(product.id);
        showToast(`${product.name} removed from your selection`);
      } else {
        selection.set(product.id, { product, quantity: 1, color: getCardSelectedColor(product) });
        showToast(`${product.name} added to your selection`);
      }
      setSelectionState(button, product);
      renderSelection();
      renderIcons();
    });
  });

  document.querySelectorAll('[data-favorite]').forEach((button) => {
    const product = products.find((item) => item.id === button.closest('[data-product-id]')?.dataset.productId);
    if (!product) return;
    setFavoriteState(button, product);
    button.addEventListener('click', () => {
      const isFavorite = favorites.has(product.id);
      if (isFavorite) {
        favorites.delete(product.id);
        showToast(`${product.name} removed from favorites`);
      } else {
        favorites.add(product.id);
        showToast(`${product.name} saved to favorites`);
      }
      persistFavorites();
      setFavoriteState(button, product);
      renderFavorites();
      renderIcons();
    });
  });

  productGrid?.querySelectorAll('img[data-product-image]').forEach((image) => {
    image.addEventListener('error', () => {
      image.hidden = true;
      image.parentElement?.classList.add('has-image-error');
    }, { once: true });
  });
}

function renderProductCard(product) {
  const searchable = [product.name, product.category, product.brand, product.note, product.tag]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const image = product.image
    ? `<img class="product-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" data-product-image />`
    : '<div class="product-image-fallback" aria-hidden="true"><i data-lucide="image-off"></i></div>';
  const tag = product.tag ? `<span class="product-tag">${escapeHtml(product.tag)}</span>` : '';
  const stockLabel = product.inStock ? 'In stock' : 'Out of stock';
  const disabled = product.inStock ? '' : ' disabled';

  return `
    <article class="product-card" data-product-id="${escapeHtml(product.id)}" data-category="${escapeHtml((product.category || '').toLowerCase())}" data-searchable="${escapeHtml(searchable)}">
      <div class="product-art product-art-image">
        ${tag}
        <button class="favorite-button" type="button" aria-label="Save ${escapeHtml(product.name)} to favorites" aria-pressed="false" data-favorite data-product-id="${escapeHtml(product.id)}"><i data-lucide="heart"></i><span>Favorite</span></button>
        ${image}
      </div>
      <div class="product-info">
        <div class="product-meta"><span>${escapeHtml(product.brand || 'Our shop')}</span><span class="product-dot"></span><span>${escapeHtml(product.category || 'Catalog')}</span></div>
        <div class="product-title-row"><h3>${escapeHtml(product.name)}</h3><strong class="product-price">${escapeHtml(formatPrice(product))}</strong></div>
        <p class="product-note">${escapeHtml(product.note || 'A useful find for everyday living.')}</p>
        ${colorOptions(product, getProductColors(product)[0])}
        <div class="product-stock ${product.inStock ? 'is-in-stock' : 'is-out-of-stock'}"><span class="stock-dot"></span>${stockLabel}</div>
        <button class="card-action" type="button" data-add-selection data-product-id="${escapeHtml(product.id)}"${disabled}>Add to selection <i data-lucide="plus"></i></button>
      </div>
    </article>
  `;
}

function renderProducts(nextProducts) {
  products = nextProducts.filter((product) => product && product.id && product.name);
  if (!productGrid) return;
  renderCategories();
  renderFavorites();

  if (catalogMessage) catalogMessage.hidden = products.length > 0;
  if (products.length === 0) {
    productGrid.innerHTML = '<p class="catalog-message">No products have been added yet.</p>';
    productCards = [];
    return;
  }

  productGrid.innerHTML = products.map(renderProductCard).join('');
  bindProductActions();
  renderIcons();
}

function filterProducts(value) {
  const query = value.trim().toLowerCase();
  let visibleCount = 0;
  productCards.forEach((card) => {
    const matchesCategory = activeCategory === 'all' || card.dataset.category === activeCategory;
    const matchesSearch = !query || card.dataset.searchable.includes(query);
    const matches = matchesCategory && matchesSearch;
    card.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  if (emptyState) emptyState.hidden = visibleCount > 0 || productCards.length === 0;
}

function applySiteConfig(site) {
  if (!site || typeof site !== 'object') return;
  const name = site.name || 'Northstar Supply Co.';
  document.title = `${name} · Product Catalog`;
  document.querySelector('[data-site-title]')?.replaceChildren(document.createTextNode(document.title));
  const description = document.querySelector('[data-site-description]');
  if (description && site.description) description.content = site.description;
  document.querySelectorAll('[data-site-short-name]').forEach((node) => { node.textContent = site.shortName || name; });
  document.querySelectorAll('[data-site-descriptor]').forEach((node) => { node.textContent = site.descriptor || ''; });
  document.querySelectorAll('[data-site-address]').forEach((node) => { node.textContent = site.address || ''; });
  document.querySelectorAll('[data-site-hours]').forEach((node) => { node.textContent = site.hours || ''; });
  document.querySelectorAll('[data-site-name-link]').forEach((node) => { node.setAttribute('aria-label', `${name} home`); });
  const emailLink = document.querySelector('[data-site-email-link]');
  if (emailLink && site.email) emailLink.href = `mailto:${site.email}`;

  const logo = document.querySelector('[data-site-logo]');
  const fallback = document.querySelector('[data-logo-fallback]');
  if (logo && fallback && site.logo) {
    logo.addEventListener('error', () => {
      logo.hidden = true;
      fallback.hidden = false;
    }, { once: true });
    logo.src = site.logo;
    logo.hidden = false;
    fallback.hidden = true;
  }
}

async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

async function loadCatalog() {
  try {
    const [site, productData] = await Promise.all([
      loadJson('/data/site.json'),
      loadJson('/data/products.json')
    ]);
    applySiteConfig(site);
    renderProducts(Array.isArray(productData) ? productData : []);
  } catch (error) {
    console.error('Unable to load catalog data', error);
    if (catalogMessage) {
      catalogMessage.hidden = false;
      catalogMessage.textContent = 'Catalog data could not be loaded. Please check the JSON files.';
    }
  }
}

themeToggle?.addEventListener('click', () => {
  setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
});

searchInput?.addEventListener('input', (event) => filterProducts(event.target.value));

document.querySelectorAll('[data-search-suggestion]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!searchInput) return;
    searchInput.value = button.dataset.searchSuggestion;
    filterProducts(searchInput.value);
    searchInput.focus();
  });
});

categoryGrid?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category-filter]');
  if (!button) return;
  activeCategory = button.dataset.categoryFilter;
  categoryGrid.querySelectorAll('[data-category-filter]').forEach((categoryButton) => {
    const isSelected = categoryButton === button;
    categoryButton.classList.toggle('is-selected', isSelected);
    categoryButton.setAttribute('aria-pressed', String(isSelected));
  });
  filterProducts(searchInput?.value || '');
  document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

favoriteList?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-favorite-remove]');
  if (!button) return;
  const product = products.find((item) => item.id === button.dataset.favoriteRemove);
  if (!product) return;
  favorites.delete(product.id);
  persistFavorites();
  const productButton = document.querySelector(`[data-favorite][data-product-id="${CSS.escape(product.id)}"]`);
  if (productButton) setFavoriteState(productButton, product);
  renderFavorites();
  showToast(`${product.name} removed from favorites`);
  renderIcons();
});

selectionList?.addEventListener('click', (event) => {
  const quantityButton = event.target.closest('[data-quantity-change]');
  if (quantityButton) {
    const entry = selection.get(quantityButton.dataset.selectionId);
    if (!entry) return;
    const change = Number.parseInt(quantityButton.dataset.quantityChange, 10);
    entry.quantity = Math.max(1, entry.quantity + change);
    renderSelection();
    return;
  }

  const removeButton = event.target.closest('[data-selection-remove]');
  if (!removeButton) return;
  const entry = selection.get(removeButton.dataset.selectionRemove);
  if (!entry) return;
  selection.delete(entry.product.id);
  const productButton = document.querySelector(`[data-add-selection][data-product-id="${CSS.escape(entry.product.id)}"]`);
  if (productButton) setSelectionState(productButton, entry.product);
  renderSelection();
  showToast(`${entry.product.name} removed from your selection`);
  renderIcons();
});

selectionList?.addEventListener('change', (event) => {
  const colorSelect = event.target.closest('[data-selection-color]');
  if (!colorSelect) return;
  const entry = selection.get(colorSelect.dataset.selectionId);
  if (!entry || !getProductColors(entry.product).includes(colorSelect.value)) return;
  entry.color = colorSelect.value;
  const productSelect = productGrid?.querySelector(`[data-product-color][data-product-id="${CSS.escape(entry.product.id)}"]`);
  if (productSelect) productSelect.value = entry.color;
  showToast(`${entry.product.name} color set to ${entry.color}`);
});

productGrid?.addEventListener('change', (event) => {
  const colorSelect = event.target.closest('[data-product-color]');
  if (!colorSelect) return;
  const product = products.find((item) => item.id === colorSelect.dataset.productId);
  if (!product || !getProductColors(product).includes(colorSelect.value)) return;
  const entry = selection.get(product.id);
  if (entry) {
    entry.color = colorSelect.value;
    renderSelection();
  }
  showToast(`${product.name} color set to ${colorSelect.value}`);
});

const savedTheme = localStorage.getItem('northstar-theme');
if (savedTheme === 'dark' || savedTheme === 'light') setTheme(savedTheme);
renderSelection();
renderIcons();
loadCatalog();
