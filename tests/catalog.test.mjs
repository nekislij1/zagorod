import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const { catalog, findListings, defaultFilters, parseRange } = runInNewContext(
  read('data.js') + '\n' + read('catalog.js') + '\n;({catalog,findListings,defaultFilters,parseRange})',
);
const listings = (filters = {}, sort) =>
  findListings(catalog.villages, { ...defaultFilters, ...filters }, sort);

test('У посёлков и участков уникальные идентификаторы и корректные параметры', () => {
  const ids = new Set();
  for (const village of catalog.villages) {
    assert.ok(village.name && village.description && village.utilities && village.plots.length);
    assert.ok(
      village.position.length === 2 &&
        village.position.every((v) => Number.isFinite(v) && v >= 0 && v <= 100),
    );
    assert.equal(village.plots.filter((p) => p.listed).length, 1);
    for (const entry of [village, ...village.plots]) {
      assert.match(entry.id, /^[a-z0-9-]+$/);
      assert.ok(!ids.has(entry.id), entry.id);
      ids.add(entry.id);
    }
    for (const { area, price } of village.plots) {
      assert.ok(Number.isFinite(area) && area > 0 && Number.isSafeInteger(price) && price > 0);
    }
  }
});

test('Слайды и локальные файлы фотографий соответствуют данным', () => {
  for (const { village, image } of catalog.featured) {
    assert.ok(
      catalog.villages.find((item) => item.id === village)?.photos.some((photo) => photo.key === image),
    );
  }
  for (const item of catalog.villages) {
    assert.ok(item.photos.length >= 2);
    for (const { key, width, height, alt, variants = [] } of item.photos) {
      assert.ok(alt && width > 0 && height > 0);
      for (const path of [key, ...variants.map((w) => 'responsive/' + key + '-' + w)]) {
        assert.ok(existsSync(new URL('../assets/' + path + '.webp', import.meta.url)), path);
      }
    }
  }
});

test('Площадь и цена относятся к одному участку, границы включены', () => {
  const options = { district: 'Красноярский', area: [8, 8] };
  assert.equal(listings({ ...options, price: [2.4, 2.4] }).length, 0);
  const rows = listings({ ...options, price: [1.6, 1.6] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 1600000);
  assert.equal(rows[0].size, '8 сот.');
  assert.match(rows[0].priceLabel, /^Участки от/);
});

test('Выбор отдельного участка не зависит от порядка записей', () => {
  const village = catalog.villages[0];
  const [row] = findListings([{ ...village, plots: [...village.plots].reverse() }], {
    ...defaultFilters,
    mode: 'land',
  });
  const selected = village.plots.find((plot) => plot.listed);
  assert.equal(row.hash, '#plot/' + selected.id);
  assert.equal(row.price, selected.price);
  assert.doesNotMatch(row.priceLabel, /Участки от/);
});

test('Сортировка в обоих направлениях не меняет исходный порядок', () => {
  for (const mode of ['land', 'village']) {
    const initial = listings({ mode }).map((row) => row.hash);
    const asc = listings({ mode }, 'asc').map((row) => row.price);
    assert.ok(asc.every((n, i) => !i || asc[i - 1] <= n));
    assert.deepEqual(
      asc.reverse(),
      listings({ mode }, 'desc').map((row) => row.price),
    );
    assert.deepEqual(
      initial,
      listings({ mode }).map((row) => row.hash),
    );
  }
});

test('Диапазоны принимают запятую и открытые границы, отклоняют ошибочные значения', () => {
  for (const value of [
    ['3', '2'],
    ['-2', ''],
    ['abc', ''],
    ['1e9', ''],
    ['', '0'],
    ['', '0x10'],
  ]) {
    assert.ok(parseRange(value).error);
  }
  assert.deepEqual([...parseRange(['1,5', '']).pair], [1.5, 0]);
  assert.deepEqual([...parseRange(['', '2.3']).pair], [0, 2.3]);
});

test('У демо одна главная страница с noindex и публичной разметкой без предложений', () => {
  const html = read('index.html');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema['@type'], 'CollectionPage');
  assert.doesNotMatch(JSON.stringify(schema), /offers|aggregateRating|review|telephone|email/i);
});

test('Относительные ресурсы HTML и CSS существуют с точным регистром имён', () => {
  const sources = read('index.html') + '\n' + read('style.css');
  const assets = [...sources.matchAll(/\bassets\/[\w./-]+\.(?:webp|avif|woff2)\b/g)].map((match) => match[0]);
  const files = [...read('index.html').matchAll(/(?:src|href)="([\w.-]+\.(?:js|css))"/g)].map(
    (match) => match[1],
  );
  assert.ok(assets.length && files.length);
  for (const file of new Set([...assets, ...files])) {
    const url = new URL('../' + file, import.meta.url);
    assert.ok(existsSync(url) && readdirSync(new URL('.', url)).includes(file.split('/').pop()), file);
  }
});
