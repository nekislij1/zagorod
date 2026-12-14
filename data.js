// Площадь в сотках, цена в рублях. Координаты на демонстрационной схеме заданы в процентах.
/** @typedef {{slug: string, title: string, body: string, publishedAt: string, image?: string}} News */
/** @typedef {{slug: string, title: string, body: string, villageIds: string[], startsAt: string, endsAt: string}} Promotion */
const catalog = {
  villages: [
    {
      id: 'sosnovy-bor',
      position: [57, 19],
      name: 'Сосновый бор',
      district: 'Красноярский',
      km: 24,
      description:
        'Участки между взрослыми соснами у лесной тропы. Дома отступают от дороги, поэтому со стороны улицы остаётся место для палисадника.',
      utilities: 'Электричество 15 кВт, газ по границе участка, центральный водопровод и оптоволокно.',
      plots: [
        { id: 'sosnovy-bor-1', area: 12, price: 2400000, listed: true },
        { id: 'sosnovy-bor-2', area: 8, price: 1600000, listed: false },
        { id: 'sosnovy-bor-3', area: 16, price: 3200000, listed: false },
      ],
      photos: [
        {
          key: 'pine',
          alt: 'Тёмный дом с панорамными окнами среди сосен',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
        {
          key: 'pine-land',
          alt: 'Солнечная поляна в сосновом лесу',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
        {
          key: 'home',
          alt: 'Дом с террасой среди сосен',
          width: 1536,
          height: 1024,
          variants: [480, 768, 1024, 1280],
        },
      ],
    },
    {
      id: 'volzhskiy-bereg',
      position: [20, 73],
      name: 'Волжский берег',
      district: 'Волжский',
      km: 18,
      description:
        'Небольшой посёлок на высоком берегу Волги. Участки спускаются к реке по пологому склону. Вдоль берега проходит пешеходная дорожка.',
      utilities: 'Электричество 15 кВт, центральный водопровод, газ и локальная канализация.',
      plots: [
        { id: 'volzhskiy-bereg-1', area: 10, price: 3000000, listed: true },
        { id: 'volzhskiy-bereg-2', area: 9, price: 2700000, listed: false },
        { id: 'volzhskiy-bereg-3', area: 14, price: 4150000, listed: false },
      ],
      photos: [
        {
          key: 'bay',
          alt: 'Вид с воздуха на дома на берегу Волги',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
        {
          key: 'bay-land',
          alt: 'Луг с видом на Волгу',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
      ],
    },
    {
      id: 'berezovaya-roshcha',
      position: [80, 40],
      name: 'Берёзовая роща',
      district: 'Кинельский',
      km: 32,
      description:
        'Ровные участки на опушке берёзовой рощи. На солнечной стороне удобно разбить огород, а в тени деревьев поставить стол для летних завтраков.',
      utilities:
        'Электричество 15 кВт и оптоволокно. Вода из индивидуальной скважины, канализация автономная.',
      plots: [
        { id: 'berezovaya-roshcha-1', area: 8, price: 1200000, listed: true },
        { id: 'berezovaya-roshcha-2', area: 6, price: 900000, listed: false },
        { id: 'berezovaya-roshcha-3', area: 12, price: 1800000, listed: false },
      ],
      photos: [
        {
          key: 'birch',
          alt: 'Деревянный дом с террасой под берёзами',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
        {
          key: 'birch-land',
          alt: 'Цветущий луг на опушке берёзовой рощи',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
      ],
    },
    {
      id: 'svetlye-holmy',
      position: [52, 79],
      name: 'Светлые холмы',
      district: 'Волжский',
      km: 12,
      description:
        'С верхней улицы открывается вид на лес. Прямоугольные участки с широким фасадом подходят для одноэтажного дома с внутренним двором.',
      utilities: 'Газ, центральные водопровод и канализация, электричество 15 кВт, интернет.',
      plots: [
        { id: 'svetlye-holmy-1', area: 15, price: 3750000, listed: true },
        { id: 'svetlye-holmy-2', area: 10, price: 2500000, listed: false },
        { id: 'svetlye-holmy-3', area: 20, price: 4850000, listed: false },
      ],
      photos: [
        {
          key: 'hill',
          alt: 'Дом с фасадом из камня и дерева',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
        {
          key: 'hill-land',
          alt: 'Вид сверху на сеть улиц и участки',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
      ],
    },
    {
      id: 'dubravy',
      position: [81, 78],
      name: 'Дубравы',
      district: 'Кинельский',
      km: 37,
      description:
        'За последней улицей начинается дубовый лес. Участки вытянуты вдоль тихой дороги, в глубине двора достаточно места для сада или мастерской.',
      utilities: 'Электричество 15 кВт, скважина и индивидуальный септик. Газ проходит вдоль улицы.',
      plots: [
        { id: 'dubravy-1', area: 18, price: 2160000, listed: true },
        { id: 'dubravy-2', area: 10, price: 1200000, listed: false },
        { id: 'dubravy-3', area: 24, price: 2880000, listed: false },
      ],
      photos: [
        {
          key: 'grove',
          alt: 'Дома и участки вдоль извилистой улицы у дубового леса',
          width: 960,
          height: 640,
          variants: [448, 640],
        },
        {
          key: 'grove-land',
          alt: 'Участки вдоль просёлочной дороги у леса',
          width: 758,
          height: 502,
          variants: [448, 640],
        },
      ],
    },
    {
      id: 'tihaya-zavod',
      position: [33, 23],
      name: 'Тихая заводь',
      district: 'Красноярский',
      km: 29,
      description:
        'Дома стоят вдоль тихого залива. От участков к воде ведёт тропа между соснами. На берегу есть общая площадка для отдыха.',
      utilities: 'Электричество 15 кВт, газ по границе, поселковая скважина и автономная канализация.',
      plots: [
        { id: 'tihaya-zavod-1', area: 14, price: 2800000, listed: true },
        { id: 'tihaya-zavod-2', area: 7, price: 1400000, listed: false },
        { id: 'tihaya-zavod-3', area: 18, price: 3450000, listed: false },
      ],
      photos: [
        {
          key: 'lake',
          alt: 'Деревянная набережная с местами для отдыха',
          width: 960,
          height: 640,
          variants: [448, 640],
        },
        {
          key: 'lake-land',
          alt: 'Участок с выходом к заливу и небольшим причалом',
          width: 960,
          height: 640,
          variants: [448, 640],
        },
      ],
    },
  ],
  featured: [
    {
      village: 'sosnovy-bor',
      image: 'home',
    },
    {
      village: 'volzhskiy-bereg',
      image: 'bay',
    },
    {
      village: 'berezovaya-roshcha',
      image: 'birch',
    },
  ],
  /** @type {News[]} */
  news: [],
  /** @type {Promotion[]} */
  promotions: [],
};
