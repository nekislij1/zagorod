'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const asset = key => `assets/${key}.webp`;
const money = value => value.toLocaleString('ru-RU') + ' ₽';
const format = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 6 });
const plural = n => n === 1 ? 'объект' : n >= 2 && n <= 4 ? 'объекта' : 'объектов';
const modes = { village: 'Посёлки', land: 'Участки' };
const districtOptions = Object.fromEntries([...new Set(SETTLEMENTS.map(item => item.district))].map(d => [d, d + ' район']));
const fieldDefinitions = {
  mode: { title: 'Тип объекта', options: modes },
  district: { title: 'Расположение', options: { '': 'Все районы', ...districtOptions } },
  price: { title: 'Стоимость', unit: 'млн ₽', placeholder: 'Любая цена', presets: [[0, 1.5], [1.5, 3], [3, 0]] },
  area: { title: 'Площадь участка', unit: 'сот.', placeholder: 'Любая площадь', presets: [[0, 8], [8, 12], [12, 0]] }
};
const defaults = { mode: 'village', district: '', price: [0, 0], area: [0, 0] };
let filters = { ...defaults };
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
  return (min && max ? format(min) + '–' + format(max) : min ? 'от ' + format(min) : 'до ' + format(max)) + ' ' + unit;
}

function filterLabel(key, state) {
  const field = fieldDefinitions[key];
  return field.options ? field.options[state[key]] : rangeLabel(key, state[key]);
}

function inRange(value, [min, max]) {
  return value >= min && (!max || value <= max);
}

function results(state) {
  const land = state.mode === 'land';
  const matches = [];
  for (const item of SETTLEMENTS) {
    if (state.district && item.district !== state.district) continue;
    // В разделе участков показываем один конкретный участок из каждого посёлка.
    const plots = (land ? item.plots.slice(0, 1) : item.plots)
      .filter(([area, price]) => inRange(area, state.area) && inRange(price / 1e6, state.price));
    if (!plots.length) continue;
    const sizes = plots.map(p => p[0]);
    const min = Math.min(...sizes), max = Math.max(...sizes);
    const price = Math.min(...plots.map(p => p[1]));
    matches.push({ item, land, price, priceLabel: (land ? '' : 'Участки от ') + money(price),
      size: (min === max ? min : min + '–' + max) + ' сот.',
      title: land ? `Участок ${item.plots[0][0]} сот.` : item.name });
  }
  if (sort.value !== 'default') matches.sort((a, b) => (a.price - b.price) * (sort.value === 'asc' ? 1 : -1));
  return matches;
}

function render() {
  rows = results(filters);
  $('#total').textContent = rows.length;
  $('#total').setAttribute('aria-label', rows.length + ' ' + plural(rows.length));
  $('.sorting span').textContent = sort.selectedOptions[0].textContent;
  $$('.modes button').forEach(button => button.setAttribute('aria-pressed', button.dataset.mode === filters.mode));
  $('#region span').textContent = filters.district || 'Самара';
  $$('[data-region]').forEach(button => button.setAttribute('aria-pressed', button.dataset.region === filters.district));
  const terms = [];
  if (filters.district) terms.push(filterLabel('district', filters));
  for (const key of ['price', 'area']) if (filters[key].some(Boolean)) terms.push(filterLabel(key, filters));
  $('#active').hidden = !terms.length;
  $('#active span').textContent = terms.join('  ·  ');
  $('.open-filters').innerHTML = icon('sliders') + (terms.length ? 'Параметры поиска (' + terms.length + ')' : 'Подобрать по параметрам');
  $('#empty').hidden = !!rows.length;
  $('#cards').innerHTML = rows.map(({ item, title, size, priceLabel, land }, index) => `
    <article>
      <div class="picture"><img src="${asset(item.id + (land ? '-land' : ''))}" alt="${land ? item.land : item.photo}" loading="${index < 3 ? 'eager' : 'lazy'}"></div>
      <h3>${title}</h3>
      <p>${icon('pin')}${land ? item.name : item.district + ' район'} · ${item.km} км от Самары</p>
      <div class="spec"><strong>${priceLabel}</strong>${land ? item.district + ' район' : size}</div>
      <button class="text-link" data-card="${index}" aria-label="Подробнее о посёлке ${item.name} и его участках">Подробнее ${icon('ne')}</button>
    </article>`).join('');
  renderView();
  syncFields();
}

function selectMarker(index) {
  const { item, land, size, priceLabel } = rows[index];
  for (const marker of markers.children) {
    marker.setAttribute('aria-pressed', Number(marker.dataset.index) === index);
  }
  $('#map-info').innerHTML = `
    <img alt="${land ? item.land : item.photo}" src="${asset(item.id + (land ? '-land' : ''))}">
    <div>
      <h3>${item.name}</h3>
      <p>${item.district} район · ${item.km} км от Самары</p>
      <strong>${priceLabel}</strong> <span class="map-size">${size}</span>
      <button class="text-link">Подробнее ${icon('ne')}</button>
    </div>`;
  $('#map-info button').onclick = () => showDetail(rows[index]);
}

function renderView() {
  $('#cards').hidden = mapOpen;
  $('#map-view').hidden = !mapOpen || !rows.length;
  if ($('#map-view').hidden) return;
  markers.innerHTML = rows.map(({ item, priceLabel }, index) => {
    const [x, y] = item.position;
    return `<button data-index="${index}" style="left:${x}%;top:${y}%"
      aria-controls="map-info" aria-label="${item.name}, ${priceLabel}">
      <b><i>${index + 1}</i></b><span>${item.name}</span>
    </button>`;
  }).join('');
  selectMarker(0);
}

markers.onclick = event => {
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
  const count = results(draft).length;
  $('.search-btn span').textContent = mobile.matches ? 'Показать ' + count + ' ' + plural(count) : 'Найти';
}

function syncFields() {
  for (const el of $$('.field')) {
    const key = el.dataset.field;
    $('.value', el).textContent = filterLabel(key, draft);
    $$('[data-option]', el).forEach(button => button.setAttribute('aria-pressed', button.dataset.option === draft[key]));
    $$('input', el).forEach((input, i) => { input.value = draft[key][i] ? format(draft[key][i]).replace(/\s/g, '') : ''; });
    const error = $('.error', el);
    if (error) error.textContent = '';
  }
  updateCount();
}

for (const el of $$('.field')) {
  const key = el.dataset.field;
  const { title, options, unit, presets } = fieldDefinitions[key];
  const content = options
    ? Object.entries(options).map(([v, text]) => `<button type="button" data-option="${v}">${text}</button>`).join('')
    : `<strong>${title}, ${unit}</strong>
       <div class="bounds">${['От', 'До'].map(side => `<input type="text" inputmode="decimal" maxlength="10" placeholder="${side}" aria-label="${title}, ${unit}, ${side}">`).join('')}</div>
       <small role="alert" class="error"></small>
       ${presets.map((pair, i) => `<button type="button" data-preset="${i}">${rangeLabel(key, pair)}</button>`).join('')}
       <div class="actions"><button type="button" data-clear>Очистить</button><button type="button" class="primary" data-apply>Готово</button></div>`;
  el.innerHTML = `<button type="button" class="trigger" aria-expanded="false" aria-controls="pop-${key}"><span>${title}</span><span class="value"></span>${icon('down')}</button><div class="pop" hidden id="pop-${key}">${content}</div>`;
  const trigger = $('.trigger', el);
  trigger.onclick = () => togglePop(trigger);
  el.addEventListener('input', () => {
    const pair = $$('input', el).map(input => Number(input.value.trim().replace(',', '.')));
    const invalid = pair.some(v => !Number.isFinite(v) || v < 0);
    const reversed = pair[1] > 0 && pair[0] > pair[1];
    $('.error', el).textContent = invalid ? 'Введите положительные числа' : reversed ? 'Проверьте границы диапазона' : '';
    if (!invalid && !reversed) {
      draft[key] = pair;
      $('.value', el).textContent = filterLabel(key, draft);
      updateCount();
    }
  });
  $('.pop', el).onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-option')) draft[key] = button.dataset.option;
    if (button.hasAttribute('data-preset')) draft[key] = presets[button.dataset.preset];
    if (button.hasAttribute('data-clear')) draft[key] = [0, 0];
    if (button.hasAttribute('data-apply') && $('.error', el).textContent) return;
    syncFields();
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
  if (scroll) $('#catalog').scrollIntoView({ block: 'start' });
}

filterForm.onsubmit = event => {
  event.preventDefault();
  const invalid = $('.error:not(:empty)');
  if (invalid) {
    const panel = invalid.closest('.pop');
    if (panel.hidden) togglePop(panel.previousElementSibling);
    $('input', panel).focus();
    return;
  }
  apply(draft, true);
};
sort.onchange = render;
$$('.reset').forEach(button => button.onclick = () => {
  const reset = { ...defaults, mode: filters.mode };
  if (filterDialog.open) {
    draft = reset;
    closePops();
    syncFields();
  } else apply(reset);
});
$$('[data-mode]').forEach(button => button.onclick = event => {
  event.preventDefault();
  apply({ ...filters, mode: button.dataset.mode }, button.tagName === 'A');
});
$('#region').onclick = event => togglePop(event.currentTarget);
$$('[data-region]').forEach(button => button.onclick = () => {
  apply({ ...draft, district: button.dataset.region });
  $('#region').focus({ preventScroll: true });
});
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
filterDialog.onclose = () => { draft = { ...filters }; syncFields(); };

const menu = $('.burger');
function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  $('#nav').classList.toggle('open', open);
  if (open) $('#nav a').focus({ preventScroll: true });
}
menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!event.target.closest('.region, .field')) closePops();
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) setMenu(false);
  const parent = event.target.closest('.field, .region');
  closePops(parent && $('.pop', parent));
});
document.addEventListener('keydown', event => {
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

// Управление галереями с клавиатуры, кнопками и свайпом.
function carousel(root, onSlide) {
  let slides = [], current = 0, touch;
  const controls = $('.controls', root);
  controls.innerHTML = `<span aria-live="polite"></span>
    <button aria-label="Предыдущее фото">${icon('arrow')}</button>
    <button aria-label="Следующее фото">${icon('arrow')}</button>`;
  const [prev, next] = $$('button', controls);
  function show(index) {
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    const image = $('img', root);
    image.src = asset(slide.key);
    image.alt = slide.alt;
    $('span', controls).innerHTML = `0${current + 1} <i></i> 0${slides.length}`;
    if (onSlide) onSlide(slide);
  }
  prev.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  root.closest('dialog, .showcase').addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') prev.click();
    if (event.key === 'ArrowRight') next.click();
  });
  root.addEventListener('touchstart', event => { touch = event.touches[0]; }, { passive: true });
  root.addEventListener('touchend', event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(event.changedTouches[0].clientY - touch.clientY)) show(current + (dx > 0 ? -1 : 1));
    touch = null;
  });
  return items => { slides = items; show(0); };
}

const mainSlide = { key: 'home', alt: 'Дом с террасой среди сосен', id: 'pine' };
const featured = carousel($('.showcase'), slide => {
  const row = results(defaults).find(row => row.item.id === slide.id);
  $('.caption span').textContent = row.item.name;
  $('.caption').onclick = () => showDetail(row);
});
featured([mainSlide, ...SETTLEMENTS.slice(1, 3).map(item => ({ key: item.id, id: item.id, alt: item.photo }))]);

const gallery = carousel($('.gallery'));
function showDetail({ item, land, title, priceLabel, size }) {
  const slides = [{ key: item.id, alt: item.photo }, { key: item.id + '-land', alt: item.land }];
  if (item.id === 'pine') slides.push(mainSlide);
  if (land) [slides[0], slides[1]] = [slides[1], slides[0]];
  gallery(slides);
  $('.info', detail).innerHTML = `
    <small>${land ? 'Участок · ' + item.name : 'Коттеджный посёлок'}</small>
    <h2 id="detail-title">${title}</h2>
    <p>${item.district} район · ${item.km} км от Самары</p>
    <div class="spec"><strong>${priceLabel}</strong>${size}</div>
    <p>${item.description}</p><h3>Коммуникации</h3><p>${item.utilities}</p>
    <button class="primary">Записаться на просмотр ${icon('ne')}</button>
    <small>Демообъект. Изображения созданы с помощью ИИ.</small>`;
  $('.primary', detail).onclick = () => openRequest(item.name + (land ? ' · ' + title : ''));
  detail.showModal();
  detail.scrollTop = 0;
}
$('#cards').onclick = event => {
  const button = event.target.closest('[data-card]');
  if (button) showDetail(rows[Number(button.dataset.card)]);
};

for (const modal of $$('dialog')) {
  $('.dismiss', modal).onclick = () => modal.close();
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
  });
}
function openRequest(subject = '') {
  $('#form-title').textContent = subject ? 'Запись на просмотр' : 'Подобрать участок';
  $('#subject').textContent = subject;
  lead.hidden = false;
  $('#done').hidden = true;
  request.showModal();
  request.scrollTop = 0;
}
$$('[data-request]').forEach(button => button.onclick = () => openRequest());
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
  lead.reset();
  for (const input of [person, phone, agree]) showError(input, '');
};
lead.onsubmit = event => {
  event.preventDefault();
  const digits = phone.value.replace(/\D/g, '');
  const validPhone = /^\+?[\d\s()\-]+$/.test(phone.value.trim()) && /^(?:7|8)?\d{10}$/.test(digits);
  showError(person, /^[\p{L}][\p{L} ’'-]*$/u.test(person.value.trim()) && (person.value.match(/\p{L}/gu) || []).length >= 2 ? '' : 'Введите имя, минимум две буквы');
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
