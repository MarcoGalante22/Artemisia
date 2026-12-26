const SHEET_ID = '1vBy4JT1ofIyHuTa0SyuqrBGiBavyuH8JcxU__6u8RBg';
const MENU_SHEET_NAME = 'Menú';
const REQUEST_TIMEOUT_MILLISECONDS = 10000;
const INTERFACE_TEXTS = {
  es: { title: 'Nuestro menú', retry: 'Reintentar', loading: 'Cargando el menú…', empty: 'Todavía no hay platos publicados.', error: 'No pudimos cargar el menú. Revisá tu conexión y volvé a intentar.' },
  en: { title: 'Our menu', retry: 'Try again', loading: 'Loading the menu…', empty: 'No dishes published yet.', error: 'We couldn’t load the menu. Check your connection and try again.' },
};

const statusElement = document.querySelector('.menu-status');
const retryButton = document.querySelector('.retry-button');
const tabsElement = document.querySelector('.category-tabs');
const listElement = document.querySelector('.menu-list');

let menuItems = [];
let selectedCategory = '';
let selectedLanguage = 'es';
let statusKey = 'loading';
let requestCounter = 0;

// Queries a sheet through JSONP; always removes the script and the callback afterwards.
function requestSheet(sheetName) {
  return new Promise((resolve, reject) => {
    const callbackName = `handleSheetResponse_${Date.now()}_${requestCounter++}`;
    const script = document.createElement('script');

    const finishRequest = (settle, value) => {
      clearTimeout(timeoutId);
      script.remove();
      delete window[callbackName];
      settle(value);
    };
    const timeoutId = setTimeout(() => finishRequest(reject, new Error('Timeout')), REQUEST_TIMEOUT_MILLISECONDS);

    window[callbackName] = (response) => {
      if (response.status === 'error') finishRequest(reject, new Error(response.errors?.[0]?.detailed_message));
      else finishRequest(resolve, response.table);
    };
    script.onerror = () => finishRequest(reject, new Error('Network error'));
    script.src = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?headers=1&sheet=${encodeURIComponent(sheetName)}&tqx=responseHandler:${callbackName}`;
    document.head.append(script);
  });
}

function normalizeColumnName(columnName) {
  return columnName.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
}

function parseTable(table) {
  const columnNames = table.cols.map((column) => normalizeColumnName(column.label));
  return table.rows.map((row) => Object.fromEntries(
    columnNames.map((columnName, columnIndex) => [columnName, row.c[columnIndex]?.v ?? ''])
  ));
}

// Also throws when the expected columns are missing, because GViz returns the first sheet if the name is wrong.
function toMenuItems(table) {
  const rows = parseTable(table);
  if (rows.length && !('nombre' in rows[0] && 'precio' in rows[0])) throw new Error('Unexpected columns');

  return rows.filter((row) => row.nombre).map((row) => ({
    name: row.nombre,
    descriptions: { es: row['descripcion (espanol)'], en: row['descripcion (ingles)'] },
    category: String(row.categoria || 'Otros').trim(),
    price: row.precio,
  }));
}

function formatPrice(price) {
  return typeof price === 'number' ? `$ ${price.toLocaleString('es-AR')}` : price;
}

function createElement(tagName, text, className = '') {
  const element = document.createElement(tagName);
  element.textContent = text;
  element.className = className;
  return element;
}

function createMenuItemElement(menuItem) {
  const article = createElement('article', '', 'menu-item');
  const heading = createElement('div', '', 'menu-item-heading');
  const description = menuItem.descriptions[selectedLanguage] || menuItem.descriptions.es || '';

  heading.append(createElement('h3', menuItem.name), createElement('span', formatPrice(menuItem.price)));
  article.append(heading, createElement('p', description));
  return article;
}

function createCategoryTab(category) {
  const tab = createElement('button', category);
  tab.setAttribute('aria-pressed', category === selectedCategory);
  tab.addEventListener('click', () => {
    selectedCategory = category;
    renderPage();
  });
  return tab;
}

function renderPage() {
  const texts = INTERFACE_TEXTS[selectedLanguage];
  const categories = [...new Set(menuItems.map((menuItem) => menuItem.category))];

  document.documentElement.lang = selectedLanguage;
  document.querySelectorAll('[data-text]').forEach((element) => { element.textContent = texts[element.dataset.text]; });
  statusElement.textContent = texts[statusKey] ?? '';
  retryButton.hidden = statusKey !== 'error';
  tabsElement.replaceChildren(...categories.map(createCategoryTab));
  listElement.replaceChildren(...menuItems.filter((menuItem) => menuItem.category === selectedCategory).map(createMenuItemElement));
}

async function loadMenu() {
  statusKey = 'loading';
  renderPage();
  try {
    menuItems = toMenuItems(await requestSheet(MENU_SHEET_NAME));
    selectedCategory = menuItems[0]?.category ?? '';
    statusKey = menuItems.length ? '' : 'empty';
  } catch (error) {
    console.error(error);
    statusKey = 'error';
  }
  renderPage();
}

document.querySelectorAll('[data-language]').forEach((languageButton) => {
  languageButton.addEventListener('click', () => {
    selectedLanguage = languageButton.dataset.language;
    document.querySelectorAll('[data-language]').forEach((button) => button.setAttribute('aria-pressed', button === languageButton));
    renderPage();
  });
});
retryButton.addEventListener('click', loadMenu);
loadMenu();
