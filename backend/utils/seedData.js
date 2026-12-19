function daysAgoIso(days, hour = 18) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function monthsAgoIso(months, day = 14) {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - months, day);
  d.setUTCHours(19, 30, 0, 0);
  return d.toISOString();
}

export function buildSeedDataset() {
  const books = [
    {
      _id: '67a100000000000000000101',
      title: 'The Secret History',
      author: 'Donna Tartt',
      description:
        'Under the influence of their charismatic classics professor, a group of clever, eccentric misfits at an elite New England college discover a way of thinking and living that is a world away from the humdrum existence of their contemporaries.',
      isbn: '9781400031702',
      genre: 'Dark Academia',
      publisher: 'Alfred A. Knopf',
      publicationYear: 1992,
      totalPages: 559,
      currentPage: 394,
      coverImage: '/src/assets/images/cover_secret_history_1797576640640.jpg',
      rating: 5,
      status: 'Currently Reading',
      startedAt: daysAgoIso(12),
      completedAt: null,
      createdAt: daysAgoIso(14),
      updatedAt: daysAgoIso(0),
    },
    {
      _id: '67a100000000000000000102',
      title: 'Babel, or the Necessity of Violence',
      author: 'R. F. Kuang',
      description:
        'An arcane history of the Oxford Translators’ Revolution: silver-working, empire, etymology, and the price of betraying the institutions that shaped you.',
      isbn: '9780063021426',
      genre: 'Dark Academia',
      publisher: 'Harper Voyager',
      publicationYear: 2022,
      totalPages: 545,
      currentPage: 218,
      coverImage: '/src/assets/images/cover_babel_1797576638773.jpg',
      rating: 4.5,
      status: 'Currently Reading',
      startedAt: daysAgoIso(6),
      completedAt: null,
      createdAt: daysAgoIso(7),
      updatedAt: daysAgoIso(1),
    },
    {
      _id: '67a100000000000000000103',
      title: 'Piranesi',
      author: 'Susanna Clarke',
      description:
        'Piranesi lives in the House—perhaps he always has. In his notebooks, day after day, he makes a clear and careful record of its endless halls, its thousand statues, and the tides that climb its marble staircases.',
      isbn: '9781635575637',
      genre: 'Speculative Fiction',
      publisher: 'Bloomsbury Publishing',
      publicationYear: 2020,
      totalPages: 245,
      currentPage: 245,
      coverImage: '/src/assets/images/cover_piranesi_1797576640933.jpg',
      rating: 5,
      status: 'Completed',
      startedAt: monthsAgoIso(1, 3),
      completedAt: monthsAgoIso(1, 11),
      createdAt: monthsAgoIso(1, 2),
      updatedAt: monthsAgoIso(1, 11),
    },
    {
      _id: '67a100000000000000000104',
      title: 'The Shadow of the Wind',
      author: 'Carlos Ruiz Zafón',
      description:
        'In postwar Barcelona, a boy is taken by his antiquarian bookseller father to the secret Cemetery of Forgotten Books, where he chooses one cursed volume that draws him into a labyrinth of secrets.',
      isbn: '9780143034902',
      genre: 'Literary Fiction',
      publisher: 'Penguin Books',
      publicationYear: 2001,
      totalPages: 487,
      currentPage: 487,
      coverImage: '/src/assets/images/cover_shadow_wind_1797576640890.jpg',
      rating: 5,
      status: 'Completed',
      startedAt: monthsAgoIso(2, 5),
      completedAt: monthsAgoIso(2, 20),
      createdAt: monthsAgoIso(2, 4),
      updatedAt: monthsAgoIso(2, 20),
    },
    {
      _id: '67a100000000000000000105',
      title: 'The Name of the Rose',
      author: 'Umberto Eco',
      description:
        'In 1327, Franciscan friar William of Baskerville arrives at a wealthy Italian abbey to investigate a series of mysterious deaths centered around its labyrinthine library.',
      isbn: '9780544176560',
      genre: 'Historical Mystery',
      publisher: 'Mariner Books',
      publicationYear: 1980,
      totalPages: 536,
      currentPage: 536,
      coverImage: '/src/assets/images/cover_name_rose_1797576642206.jpg',
      rating: 4.5,
      status: 'Completed',
      startedAt: monthsAgoIso(3, 6),
      completedAt: monthsAgoIso(3, 24),
      createdAt: monthsAgoIso(3, 5),
      updatedAt: monthsAgoIso(3, 24),
    },
    {
      _id: '67a100000000000000000106',
      title: 'Invisible Cities',
      author: 'Italo Calvino',
      description:
        'In a garden of the imperial palace, Marco Polo conjures fifty-five imagined cities for an aging Kublai Khan—meditations on memory, desire, signs, and human architecture.',
      isbn: '9780156453806',
      genre: 'Classics',
      publisher: 'Harcourt Brace',
      publicationYear: 1972,
      totalPages: 165,
      currentPage: 165,
      coverImage: '/src/assets/images/cover_invisible_cities_1797576640739.jpg',
      rating: 5,
      status: 'Completed',
      startedAt: daysAgoIso(18),
      completedAt: daysAgoIso(2),
      createdAt: daysAgoIso(19),
      updatedAt: daysAgoIso(2),
    },
    {
      _id: '67a100000000000000000107',
      title: 'If on a winter’s night a traveler',
      author: 'Italo Calvino',
      description:
        'You are about to begin reading Italo Calvino’s new novel—an intricate metafictional chase across ten interrupted opening chapters and two readers drawn together by missing pages.',
      isbn: '9780156439619',
      genre: 'Classics',
      publisher: 'Everyman’s Library',
      publicationYear: 1979,
      totalPages: 260,
      currentPage: 0,
      coverImage: '',
      rating: 0,
      status: 'Want to Read',
      startedAt: null,
      completedAt: null,
      createdAt: daysAgoIso(4),
      updatedAt: daysAgoIso(4),
    },
    {
      _id: '67a100000000000000000108',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      description:
        'Private notebooks composed during military campaigns along the Danube—quiet reflections on duty, impermanence, stillness, and inner governance.',
      isbn: '9780812968255',
      genre: 'Philosophy',
      publisher: 'Modern Library',
      publicationYear: 1994,
      totalPages: 254,
      currentPage: 96,
      coverImage: '',
      rating: 4,
      status: 'Paused',
      startedAt: monthsAgoIso(1, 16),
      completedAt: null,
      createdAt: monthsAgoIso(1, 15),
      updatedAt: daysAgoIso(3),
    },
  ];

  const journalEntries = [
    {
      _id: '67a200000000000000000201',
      bookId: '67a100000000000000000101',
      type: 'Quote',
      content:
        'Beauty is terror. Whatever we call beautiful, we quiver before it.',
      pageNumber: 42,
      createdAt: daysAgoIso(3),
      updatedAt: daysAgoIso(3),
    },
    {
      _id: '67a200000000000000000202',
      bookId: '67a100000000000000000103',
      type: 'Quote',
      content:
        'The Beauty of the House is immeasurable; its Kindness infinite.',
      pageNumber: 19,
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(2),
    },
    {
      _id: '67a200000000000000000203',
      bookId: '67a100000000000000000104',
      type: 'Quote',
      content:
        'Every book, every volume you see here, has a soul. The soul of the person who wrote it and of those who read it and lived and dreamed with it.',
      pageNumber: 5,
      createdAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
    },
    {
      _id: '67a200000000000000000204',
      bookId: '67a100000000000000000106',
      type: 'Quote',
      content:
        'The city, however, does not tell its past, but contains it like the lines of a hand, written in the corners of the streets.',
      pageNumber: 11,
      createdAt: daysAgoIso(0),
      updatedAt: daysAgoIso(0),
    },
    {
      _id: '67a200000000000000000205',
      bookId: '67a100000000000000000101',
      type: 'Note',
      content:
        'Notice how Tartt uses winter weather in Vermont as a barometer for Richard’s isolation and complicity—the cold sharpens as the moral boundaries dissolve.',
      pageNumber: 288,
      createdAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
    },
    {
      _id: '67a200000000000000000206',
      bookId: '67a100000000000000000103',
      type: 'Review',
      content:
        'A luminous chamber piece disguised as a labyrinth mystery. Clarke builds an entire cosmology out of patience, notebooks, and salt water without wasting a single sentence.',
      pageNumber: 245,
      createdAt: monthsAgoIso(1, 11),
      updatedAt: monthsAgoIso(1, 11),
    },
    {
      _id: '67a200000000000000000207',
      bookId: '67a100000000000000000102',
      type: 'Note',
      content:
        'The footnotes on etymological drift between Mandarin, Latin, and English are doing double duty: world-building the silver bars while exposing imperial erasure.',
      pageNumber: 164,
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(2),
    },
  ];

  const currentYear = new Date().getFullYear();
  const readingGoals = [
    {
      _id: '67a300000000000000000301',
      year: currentYear,
      targetBooks: 18,
      createdAt: monthsAgoIso(4, 1),
      updatedAt: daysAgoIso(0),
    },
  ];

  return { books, journalEntries, readingGoals };
}
