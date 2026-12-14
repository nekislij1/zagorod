'use strict';

const defaultFilters = { mode: 'village', district: '', price: [0, 0], area: [0, 0] };
const format = (value) => value.toLocaleString('ru-RU', { maximumFractionDigits: 6 });

function inRange(value, [min, max]) {
  return value >= min && (!max || value <= max);
}

function parseRange(values) {
  const clean = values.map((value) => value.trim().replace(',', '.'));
  const pair = clean.map(Number);
  if (clean.some((value) => value && !/^\d+(?:\.\d{1,6})?$/.test(value)) || (clean[1] && !pair[1])) {
    return { error: 'Введите число больше нуля или оставьте поле пустым' };
  }
  if (pair[1] && pair[0] > pair[1]) return { error: 'Проверьте границы диапазона' };
  return { pair };
}

function listing(item, plots, land) {
  const sizes = plots.map((plot) => plot.area);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  const price = Math.min(...plots.map((plot) => plot.price));
  const size = (min === max ? min : min + '–' + max) + ' сот.';
  return {
    item,
    land,
    price,
    size,
    hash: land ? '#plot/' + plots[0].id : '#village/' + item.id,
    title: land ? 'Участок ' + size : item.name,
    priceLabel: (land ? '' : 'Участки от ') + format(price) + ' ₽',
    cover: land ? item.photos[1] : item.photos[0],
  };
}

function findListings(villages, filters = defaultFilters, order = 'default') {
  const matches = [];
  for (const item of villages) {
    if (filters.district && item.district !== filters.district) continue;
    // Оба ограничения должны выполняться для одного и того же участка.
    const plots = item.plots.filter(
      ({ area, price }) => inRange(area, filters.area) && inRange(price / 1e6, filters.price),
    );
    if (filters.mode === 'land') {
      for (const plot of plots) if (plot.listed) matches.push(listing(item, [plot], true));
    } else if (plots.length) {
      matches.push(listing(item, plots, false));
    }
  }
  if (order !== 'default') matches.sort((a, b) => (a.price - b.price) * (order === 'asc' ? 1 : -1));
  return matches;
}
