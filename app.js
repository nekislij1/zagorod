'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const heroSizes = '(max-width: 700px) 100vw, 59vw';
const cardSizes = '(max-width: 700px) 90vw, (max-width: 1050px) 45vw, (max-width: 1920px) 29vw, 560px';
const gallerySizes = '(max-width: 700px) 100vw, (max-width: 1150px) 52vw, 594px';

function setImage(image, photo, sizes) {
  const { key, alt, width, height, variants = [] } = photo;
  const source = `assets/${key}.webp`;
  const sources = variants.map((w) => `assets/responsive/${key}-${w}.webp ${w}w`);
  sources.push(`${source} ${width}w`);
  image.width = width;
  image.height = height;
  image.alt = alt;
  image.sizes = sizes;
  image.srcset = sources.join(', ');
  image.src = source;
}

const plurals = new Intl.PluralRules('ru');
const countLabel = (n) => n + ' ' + { one: 'объект', few: 'объекта', many: 'объектов' }[plurals.select(n)];
const modes = { village: 'Посёлки', land: 'Участки' };
const districtOptions = Object.fromEntries(
  [...new Set(catalog.villages.map((item) => item.district))].map((d) => [d, d + ' район']),
);
const fieldDefinitions = {
  mode: { title: 'Тип объекта', options: modes },
  district: { title: 'Расположение', options: { '': 'Все районы', ...districtOptions } },
  price: {
    title: 'Стоимость',
    unit: 'млн ₽',
    placeholder: 'Любая цена',
    presets: [
      [0, 1.5],
      [1.5, 3],
      [3, 0],
    ],
  },
  area: {
    title: 'Площадь участка',
    unit: 'сот.',
    placeholder: 'Любая площадь',
    presets: [
      [0, 8],
      [8, 12],
      [12, 0],
    ],
  },
};

let filters = { ...defaultFilters };
let draft = { ...filters };
let rows = [];
const filterForm = $('#filters');
const mobile = matchMedia('(max-width: 700px)');
const filterDialog = $('#filter-dialog');
const detail = $('#detail');
const request = $('#request');
const lead = $('#lead');
const sort = $('.sorting select');
const viewButton = $('#switch-view');
const markers = $('#markers');
let mapOpen = false;

function rangeLabel(key, [min, max]) {
  const { unit, placeholder } = fieldDefinitions[key];
  if (!min && !max) return placeholder;
  return (
    (min && max ? format(min) + '–' + format(max) : min ? 'от ' + format(min) : 'до ' + format(max)) +
    ' ' +
    unit
  );
}

function filterLabel(key, state) {
  const field = fieldDefinitions[key];
  return field.options ? field.options[state[key]] : rangeLabel(key, state[key]);
}

function locationLabel(item) {
  return `${item.district} район · ${item.km} км от Самары`;
}

function fillSpec(root, row, secondary) {
  $('.spec strong', root).textContent = row.priceLabel;
  $('.spec span', root).textContent = secondary;
}

function createCard(row, index) {
  const { item, land, title, size, cover } = row;
  const card = $('#card-template').content.firstElementChild.cloneNode(true);
  setImage($('img', card), cover, cardSizes);
  $('h3', card).textContent = title;
  $('p span', card).textContent = land ? `${item.name} · ${item.km} км от Самары` : locationLabel(item);
  fillSpec(card, row, land ? item.district + ' район' : size);
  const button = $('button', card);
  button.dataset.card = index;
  button.setAttribute('aria-label', 'Подробнее · ' + (land ? title + ' · ' : '') + item.name);
  return card;
}

function render() {
  rows = findListings(catalog.villages, filters, sort.value);
  $('#total').textContent = rows.length;
  $('#total').setAttribute('aria-label', countLabel(rows.length));
  $('.sorting span').textContent = sort.selectedOptions[0].textContent;
  $$('.modes button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.mode === filters.mode),
  );
  $('#region span').textContent = filters.district || 'Самара';
  $$('[data-region]').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.region === filters.district),
  );
  const terms = [];
  if (filters.district) terms.push(filterLabel('district', filters));
  for (const key of ['price', 'area']) if (filters[key].some(Boolean)) terms.push(filterLabel(key, filters));
  $('#active').hidden = !terms.length;
  $('#active span').textContent = terms.join('  ·  ');
  $('.open-filters').innerHTML =
    icon('sliders') + (terms.length ? 'Параметры поиска (' + terms.length + ')' : 'Подобрать по параметрам');
  $('#empty').hidden = !!rows.length;
  renderView();
  syncFields();
}

function selectMarker(index) {
  const row = rows[index];
  const { item, size, priceLabel } = row;
  for (const marker of markers.children) {
    marker.setAttribute('aria-pressed', Number(marker.dataset.index) === index);
  }
  const info = $('#map-info');
  setImage($('img', info), row.cover, '(max-width: 700px) 24vw, 32vw');
  $('h3', info).textContent = item.name;
  $('p', info).textContent = locationLabel(item);
  $('strong', info).textContent = priceLabel;
  $('.map-size', info).textContent = size;
  $('button', info).onclick = () => openDetail(row);
}

function createMarker({ item, priceLabel }, index) {
  const [x, y] = item.position;
  const marker = document.createElement('button');
  marker.dataset.index = index;
  marker.style.left = x + '%';
  marker.style.top = y + '%';
  marker.setAttribute('aria-controls', 'map-info');
  marker.innerHTML = '<b><i></i></b> <span></span><small class="visually-hidden"></small>';
  $('i', marker).textContent = index + 1;
  $('span', marker).textContent = item.name;
  $('small', marker).textContent = ', ' + priceLabel;
  return marker;
}

function renderView() {
  $('#cards').hidden = mapOpen;
  $('#map-view').hidden = !mapOpen || !rows.length;
  if (!mapOpen) {
    $('#cards').replaceChildren(...rows.map(createCard));
  } else {
    markers.replaceChildren(...rows.map(createMarker));
    if (rows.length) selectMarker(0);
  }
}

markers.onclick = (event) => {
  const marker = event.target.closest('button');
  if (marker) selectMarker(Number(marker.dataset.index));
};
viewButton.onclick = () => {
  mapOpen = !mapOpen;
  viewButton.innerHTML = mapOpen ? icon('grid-icon') + 'Списком' : icon('map-icon') + 'На карте';
  renderView();
  if (mapOpen && $('#map-view').getBoundingClientRect().bottom > innerHeight) {
    $('#catalog').scrollIntoView({ block: 'start' });
  }
};

function closePops(except) {
  for (const el of $$('.pop:not([hidden])')) {
    if (el === except) continue;
    el.hidden = true;
    el.previousElementSibling.setAttribute('aria-expanded', 'false');
  }
}

function togglePop(button) {
  const panel = button.nextElementSibling;
  closePops(panel);
  panel.hidden = !panel.hidden;
  button.setAttribute('aria-expanded', !panel.hidden);
  if (!panel.hidden && panel.getBoundingClientRect().bottom > innerHeight - 12) {
    panel.scrollIntoView({ block: 'nearest' });
  }
}

function updateCount() {
  $('.search-btn span').textContent = mobile.matches
    ? 'Показать ' + countLabel(findListings(catalog.villages, draft).length)
    : 'Найти';
}

function syncFields(fields = $$('.field')) {
  for (const el of fields) {
    const key = el.dataset.field;
    $('.value', el).textContent = filterLabel(key, draft);
    $$('[data-option]', el).forEach((button) =>
      button.setAttribute('aria-pressed', button.dataset.option === draft[key]),
    );
    $$('input', el).forEach((input, i) => {
      input.value = draft[key][i] ? format(draft[key][i]).replace(/\s/g, '') : '';
    });
    const error = $('.error', el);
    if (error) error.textContent = '';
    for (const input of $$('input', el)) input.removeAttribute('aria-invalid');
  }
  updateCount();
}

for (const el of $$('.field')) {
  const key = el.dataset.field;
  const { title, options, unit, presets } = fieldDefinitions[key];
  el.innerHTML = `<button type="button" class="trigger" aria-expanded="false" aria-controls="pop-${key}"><span>${title}</span><span class="value"></span>${icon('down')}</button><div class="pop" hidden id="pop-${key}"></div>`;
  const panel = $('.pop', el);
  if (options) {
    for (const [value, text] of Object.entries(options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.option = value;
      button.textContent = text;
      panel.append(button);
    }
  } else {
    panel.innerHTML = `<strong>${title}, ${unit}</strong>
       <div class="bounds">${['От', 'До'].map((side) => `<input type="text" inputmode="decimal" maxlength="10" placeholder="${side}" aria-label="${title}, ${unit}, ${side}" aria-describedby="${key}-error">`).join('')}</div>
       <small role="alert" class="error" id="${key}-error"></small>
       ${presets.map((pair, i) => `<button type="button" data-preset="${i}">${rangeLabel(key, pair)}</button>`).join('')}
       <div class="actions"><button type="button" data-clear>Очистить</button><button type="button" class="primary" data-apply>Готово</button></div>`;
  }

  const trigger = $('.trigger', el);
  trigger.onclick = () => togglePop(trigger);
  el.addEventListener('input', () => {
    const { pair, error } = parseRange($$('input', el).map((input) => input.value));
    $('.error', el).textContent = error || '';
    for (const input of $$('input', el)) input.setAttribute('aria-invalid', Boolean(error));

    if (pair) {
      draft[key] = pair;
      $('.value', el).textContent = filterLabel(key, draft);
      updateCount();
    }
  });
  $('.pop', el).onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-option')) draft[key] = button.dataset.option;
    if (button.hasAttribute('data-preset')) draft[key] = presets[button.dataset.preset];
    if (button.hasAttribute('data-clear')) draft[key] = [0, 0];
    if (button.hasAttribute('data-apply') && $('.error', el).textContent) {
      $('input', el).focus();
      return;
    }
    syncFields([el]);
    closePops();
    trigger.focus({ preventScroll: true });
  };
}

function apply(state, scroll = false) {
  filters = { ...state };
  draft = { ...filters };
  closePops();
  if (filterDialog.open) filterDialog.close();
  render();
  if (scroll) {
    $('#catalog').focus({ preventScroll: true });
    $('#catalog').scrollIntoView({ block: 'start' });
  }
}

filterForm.onsubmit = (event) => {
  event.preventDefault();
  const invalid = $('.error:not(:empty)');
  if (invalid) {
    const panel = invalid.closest('.pop');
    if (panel.hidden) togglePop(panel.previousElementSibling);
    $('input', panel).focus();
    return;
  }
  history.replaceState(null, '', draft.mode === 'land' ? '#plots' : '#catalog');
  apply(draft, true);
};
sort.onchange = render;
$$('.reset').forEach(
  (button) =>
    (button.onclick = () => {
      const reset = { ...defaultFilters, mode: filters.mode };
      if (filterDialog.open) {
        draft = reset;
        closePops();
        syncFields();
      } else apply(reset);
    }),
);
$$('[data-mode]').forEach(
  (button) =>
    (button.onclick = (event) => {
      event.preventDefault();
      const hash = button.dataset.mode === 'land' ? '#plots' : '#catalog';
      history.replaceState(null, '', hash);
      apply({ ...filters, mode: button.dataset.mode }, button.tagName === 'A');
    }),
);
for (const [district, label] of Object.entries(fieldDefinitions.district.options)) {
  const button = document.createElement('button');
  button.dataset.region = district;
  button.textContent = district ? label : 'Самара и область';
  $('#regions').append(button);
}
$('#region').onclick = (event) => togglePop(event.currentTarget);
$$('[data-region]').forEach(
  (button) =>
    (button.onclick = () => {
      apply({ ...filters, district: button.dataset.region });
      $('#region').focus({ preventScroll: true });
    }),
);
function layoutFilters() {
  if (filterDialog.open) filterDialog.close();
  closePops();
  $(mobile.matches ? '#mobile-slot' : '#filter-slot').append(filterForm);
  updateCount();
}
mobile.addEventListener('change', layoutFilters);
$('.open-filters').onclick = () => {
  draft = { ...filters };
  syncFields();
  filterDialog.showModal();
};
filterDialog.onclose = () => {
  draft = { ...filters };
  syncFields();
};

const menu = $('.burger');
function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  $('#nav').classList.toggle('open', open);
  if (open) $('#nav a').focus({ preventScroll: true });
}
matchMedia('(max-width: 1050px)').addEventListener('change', () => setMenu(false));
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', (event) => {
  if (!event.target.closest('.region, .field')) closePops();
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', (event) => {
  if (!event.target.closest('#nav, .burger')) setMenu(false);
  const parent = event.target.closest('.field, .region');
  closePops(parent && $('.pop', parent));
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const panel = $('.pop:not([hidden])');
  if (panel) {
    event.preventDefault();
    closePops();
    panel.previousElementSibling.focus();
  } else if ($('#nav').classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

function carousel(root, onSlide) {
  let slides = [],
    current = 0,
    touch;
  const controls = $('.controls', root);
  controls.innerHTML = `<span aria-live="polite"></span>
    <button aria-label="Предыдущее фото">${icon('arrow')}</button>
    <button aria-label="Следующее фото">${icon('arrow')}</button>`;
  const avif = $('source', root);
  const [prev, next] = $$('button', controls);
  function show(index) {
    if (!slides.length) return;
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    const image = $('img', root);
    setImage(image, slide, avif ? heroSizes : gallerySizes);
    if (avif) avif.media = slide.key === 'home' ? 'all' : 'not all';
    const count = $('span', controls);
    count.innerHTML =
      String(current + 1).padStart(2, '0') + ' <i></i> ' + String(slides.length).padStart(2, '0');
    count.setAttribute('aria-label', 'Фото ' + (current + 1) + ' из ' + slides.length);
    if (onSlide) onSlide(slide);
  }
  prev.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  root.closest('dialog, .showcase').addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') prev.click();
    if (event.key === 'ArrowRight') next.click();
  });
  root.addEventListener(
    'touchstart',
    (event) => {
      touch = event.touches[0];
    },
    { passive: true },
  );
  root.addEventListener('touchend', (event) => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(event.changedTouches[0].clientY - touch.clientY))
      show(current + (dx > 0 ? -1 : 1));
    touch = null;
  });
  return (items) => {
    slides = items;
    controls.hidden = slides.length < 2;
    if (slides.length) show(0);
  };
}

const villages = findListings(catalog.villages);
const routes = new Map(
  [...villages, ...findListings(catalog.villages, { ...defaultFilters, mode: 'land' })].map((row) => [
    row.hash,
    row,
  ]),
);
const gallery = carousel($('.gallery'));
const featured = carousel($('.showcase'), (slide) => {
  $('.caption span').textContent = slide.row.item.name;
  $('.caption').onclick = () => openDetail(slide.row);
});
featured(
  catalog.featured
    .map(({ village, image }) => {
      const row = villages.find((entry) => entry.item.id === village);
      const photo = row?.item.photos.find((photo) => photo.key === image);
      return photo && { ...photo, row };
    })
    .filter(Boolean),
);

function showDetail(row) {
  const { item, land, title, size, cover } = row;
  gallery([cover, ...item.photos.filter((photo) => photo !== cover)]);
  const info = $('.info', detail);
  $('small', info).textContent = land ? 'Участок · ' + item.name : 'Коттеджный посёлок';
  $('#detail-title').textContent = title;
  $('.location', info).textContent = locationLabel(item);
  fillSpec(info, row, size);
  $('.description', info).textContent = item.description;
  $('.utilities', info).textContent = item.utilities;
  $('.primary', info).onclick = () => openRequest(item.name + (land ? ' · ' + title : ''));
  detail.showModal();
  detail.scrollTop = 0;
}

// Фрагмент URL остаётся в браузере, поэтому Pages получает только запрос главной страницы.
function openDetail(row) {
  history.pushState({ fromCatalog: true }, '', row.hash);
  showDetail(row);
}

function restoreRoute() {
  const hash = location.hash;
  const row = rows.find((entry) => entry.hash === hash) || routes.get(hash);
  if (request.open) request.close();
  if (row) {
    showDetail(row);
    return;
  }
  if (detail.open) detail.close();
  if (hash === '#plots' || hash === '#catalog') {
    const mode = hash === '#plots' ? 'land' : 'village';
    if (filters.mode !== mode) apply({ ...filters, mode });
  }
}

window.addEventListener('hashchange', restoreRoute);
detail.addEventListener('close', () => {
  if (detail.open || !/^#(village|plot)\//.test(location.hash)) return;
  if (history.state?.fromCatalog) history.back();
  else history.replaceState(null, '', location.pathname + location.search);
});

$('#cards').onclick = (event) => {
  const button = event.target.closest('[data-card]');
  if (button) openDetail(rows[Number(button.dataset.card)]);
};

for (const modal of $$('dialog')) {
  $('.dismiss', modal).onclick = () => modal.close();
  modal.addEventListener('click', (event) => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      modal.close();
  });
}
function openRequest(subject = '') {
  $('#form-title').textContent = subject ? 'Запись на просмотр' : 'Подобрать участок';
  $('#subject').textContent = subject;
  lead.hidden = false;
  $('#done').hidden = true;
  if ($('#nav').classList.contains('open')) {
    setMenu(false);
    menu.focus({ preventScroll: true });
  }
  request.showModal();
  request.scrollTop = 0;
}
$$('[data-request]').forEach((button) => (button.onclick = () => openRequest()));
$('#done').onclick = () => request.close();
function showError(input, message) {
  const error = $('small', input.parentElement);
  error.textContent = message;
  error.id = input.name + '-error';
  input.setAttribute('aria-invalid', Boolean(message));
  input.setAttribute('aria-describedby', error.id);
}
const { person, phone, agree } = lead.elements;
for (const input of [person, phone, agree]) input.oninput = () => showError(input, '');
request.onclose = () => {
  if (request.open) return;
  lead.reset();
  for (const input of [person, phone, agree]) showError(input, '');
};
lead.onsubmit = (event) => {
  event.preventDefault();
  const validPhone = /^(?:\+7|7|8)?(?:\(\d{3}\)|\d{3})\d{7}$/.test(phone.value.replace(/[\s-]/g, ''));
  showError(
    person,
    /^[\p{L}][\p{L} ’'-]*$/u.test(person.value.trim()) && (person.value.match(/\p{L}/gu) || []).length >= 2
      ? ''
      : 'Введите имя, минимум две буквы',
  );
  showError(phone, validPhone ? '' : 'Введите номер с кодом города или оператора');
  showError(agree, agree.checked ? '' : 'Подтвердите согласие');
  const error = $('[aria-invalid="true"]', lead);
  if (error) return error.focus();
  lead.reset();
  lead.hidden = true;
  $('#form-title').textContent = 'Заявка заполнена';
  $('#subject').textContent = 'Все поля прошли проверку. Заявка не отправлена.';
  $('#done').hidden = false;
  $('#done').focus();
};
layoutFilters();
render();
$('#cards').removeAttribute('aria-busy');
restoreRoute();
