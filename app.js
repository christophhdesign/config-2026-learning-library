const data = window.CONFIG_LEARNING_DATA;
const deepDives = window.CONFIG_DEEP_DIVES ?? {};

const state = {
  view: 'home',
  category: 'all',
  query: '',
  sort: 'id',
  selectedId: data.talks[0]?.id,
  dive: null
};

let pendingIntensive = false;

const homeView = document.querySelector('#homeView');
const libraryView = document.querySelector('#libraryView');
const diveView = document.querySelector('#diveView');
const homeStats = document.querySelector('#homeStats');
const homeCategoryGrid = document.querySelector('#homeCategoryGrid');
const homeStartHere = document.querySelector('#homeStartHere');
const homeSearchInput = document.querySelector('#homeSearchInput');
const homeSearchResults = document.querySelector('#homeSearchResults');
const homeOpenIntensive = document.querySelector('#homeOpenIntensive');

const categoryNav = document.querySelector('#categoryNav');
const talkGrid = document.querySelector('#talkGrid');
const detailPanel = document.querySelector('#detailPanel');
const searchInput = document.querySelector('#searchInput');
const sortSelect = document.querySelector('#sortSelect');
const currentCategory = document.querySelector('#currentCategory');
const metrics = document.querySelector('#metrics');
const designSystemsPanel = document.querySelector('#designSystemsPanel');
const openDesignSystems = document.querySelector('#openDesignSystems');

const categoryTone = {
  'design-systems': 'design'
};

const categoryBlurbs = {
  keynote: 'Main-stage announcements and big-picture arguments from Figma leadership and invited voices.',
  'figma-deep-dive': 'Hands-on walkthroughs of the new Figma capabilities: Make, code layers, Weave, Motion, and the agent.',
  'design-systems': 'Tokens, governance, migration, and character — how systems teams prepared for the agent era.',
  process: 'How teams actually work now: research, AI workflows, collaboration, and shipping practices.',
  craft: 'Typography, motion, visual detail, and the discipline of making things feel considered.',
  strategy: 'Careers, org design, and the business case for design leading from the front.'
};

const startHerePicks = [
  { youtubeId: '2ZCc4k_IV5w', why: 'The 72-minute overview of everything announced this year.' },
  { youtubeId: 'TQaYwH6f4DA', why: 'The most-cited talk of the conference: making a system AI can read.' },
  { youtubeId: 'TThJrINckys', why: 'The full token-to-production workflow, with business results.' },
  { youtubeId: 'bLSLN96Gn-w', why: 'The opening keynote on explanation as a design act.' }
];

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function summarize(text = '', max = 180) {
  return text.length > max ? `${text.slice(0, max).trim()}...` : text;
}

function categoryLabel(id) {
  if (id === 'all') return 'All Talks';
  return data.categories.find((category) => category.id === id)?.label ?? id;
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function matchesQuery(talk, query) {
  if (!query) return true;
  const haystack = [
    talk.title,
    talk.speakers,
    talk.tldr,
    ...(talk.tags ?? []),
    ...(talk.keyTakeaways ?? [])
  ].join(' ').toLowerCase();
  return haystack.includes(query);
}

function filteredTalks() {
  const query = state.query.trim().toLowerCase();
  let talks = data.talks.filter((talk) => {
    const matchesCategory = state.category === 'all' || talk.category === state.category;
    return matchesCategory && matchesQuery(talk, query);
  });

  talks = [...talks].sort((a, b) => {
    if (state.sort === 'title') return a.title.localeCompare(b.title);
    if (state.sort === 'duration') return (b.durationMin ?? 0) - (a.durationMin ?? 0);
    return a.id.localeCompare(b.id);
  });

  return talks;
}

/* ---------- Routing ---------- */

function navigate(hash) {
  if (location.hash === hash) {
    applyRoute();
  } else {
    location.hash = hash;
  }
}

function parseRoute() {
  const hash = location.hash;
  if (!hash || hash === '#' || hash === '#/') return { view: 'home' };
  if (!hash.startsWith('#/')) return null; // in-page anchor, not a route
  const parts = hash.slice(2).split('/').filter(Boolean);
  if (parts[0] === 'library') return { view: 'library', category: parts[1] ?? 'all' };
  if (parts[0] === 'talk' && parts[1]) return { view: 'talk', id: parts[1] };
  if (parts[0] === 'dive' && deepDives[parts[1]]) return { view: 'dive', slug: parts[1] };
  return { view: 'home' };
}

function applyRoute() {
  const route = parseRoute();
  if (!route) return;

  if (route.view === 'home') {
    state.view = 'home';
  } else if (route.view === 'library') {
    state.view = 'library';
    const category = data.categories.some((item) => item.id === route.category) ? route.category : 'all';
    if (category !== state.category) {
      state.category = category;
      state.selectedId = filteredTalks()[0]?.id ?? data.talks[0]?.id;
    }
  } else if (route.view === 'talk') {
    state.view = 'library';
    const talk = data.talks.find((item) => item.id === route.id);
    if (talk) {
      state.selectedId = talk.id;
      if (!filteredTalks().some((item) => item.id === talk.id)) {
        state.category = talk.category;
        state.query = '';
        searchInput.value = '';
      }
    }
  } else if (route.view === 'dive') {
    state.view = 'dive';
    state.dive = route.slug;
  }

  renderView();
}

function renderView() {
  document.body.dataset.view = state.view;
  homeView.hidden = state.view !== 'home';
  libraryView.hidden = state.view !== 'library';
  diveView.hidden = state.view !== 'dive';

  renderCategories();

  if (state.view === 'library') {
    renderTalks();
    renderDetail();
    if (pendingIntensive) {
      pendingIntensive = false;
      designSystemsPanel.hidden = false;
    }
  } else if (state.view === 'dive') {
    renderDive();
  } else {
    renderHome();
  }

  if (state.view === 'dive') {
    document.title = deepDives[state.dive]?.title ?? 'Config 2026 Learning Library';
  } else if (state.view === 'library') {
    document.title = `${categoryLabel(state.category)} — Config 2026 Learning Library`;
  } else {
    document.title = 'Config 2026 Learning Library';
  }

  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* ---------- Home view ---------- */

function renderHome() {
  homeSearchResults.hidden = true;

  const totalMinutes = data.talks.reduce((sum, talk) => sum + (talk.durationMin ?? 0), 0);

  homeStats.innerHTML = [
    [data.talks.length, 'talks summarized'],
    [data.categories.length, 'categories'],
    [`${Math.round(totalMinutes / 60)} hrs`, 'of talks distilled'],
    [Object.keys(deepDives).length, 'trend reports']
  ].map(([value, label]) => `
    <div class="metric"><strong>${value}</strong><span>${label}</span></div>
  `).join('');

  homeCategoryGrid.innerHTML = data.categories.map((category) => {
    const samples = data.talks
      .filter((talk) => talk.category === category.id)
      .slice(0, 2)
      .map((talk) => escapeHtml(summarize(talk.title, 64)));
    return `
      <a class="home-category-card" href="#/library/${category.id}">
        <h4><span>${escapeHtml(category.label)}</span><span class="badge ${categoryTone[category.id] ?? ''}">${category.count} talks</span></h4>
        <p>${escapeHtml(categoryBlurbs[category.id] ?? '')}</p>
        <p class="samples">e.g. ${samples.join(' · ')}</p>
      </a>
    `;
  }).join('');

  homeStartHere.innerHTML = startHerePicks
    .map((pick) => ({ pick, talk: data.talks.find((talk) => talk.youtubeId === pick.youtubeId) }))
    .filter(({ talk }) => talk)
    .map(({ pick, talk }) => `
      <a class="start-card" href="#/talk/${talk.id}">
        <img src="${talk.thumbnail}" alt="">
        <div class="start-body">
          <span class="badge ${categoryTone[talk.category] ?? ''}">${escapeHtml(talk.categoryLabel)} · ${talk.durationMin ?? '?'} min</span>
          <h4>${escapeHtml(talk.title)}</h4>
          <p class="why">${escapeHtml(pick.why)}</p>
        </div>
      </a>
    `).join('');
}

function renderHomeSearchResults() {
  const query = homeSearchInput.value.trim().toLowerCase();
  if (!query) {
    homeSearchResults.hidden = true;
    homeSearchResults.innerHTML = '';
    return;
  }

  const matches = data.talks.filter((talk) => matchesQuery(talk, query));
  const top = matches.slice(0, 7);

  homeSearchResults.innerHTML = `
    ${top.map((talk) => `
      <a class="home-result" href="#/talk/${talk.id}">
        <span class="badge ${categoryTone[talk.category] ?? ''}">${escapeHtml(talk.categoryLabel)}</span>
        <span class="home-result-text">
          <strong>${escapeHtml(talk.title)}</strong>
          <span>${escapeHtml(summarize(talk.speakers ?? '', 80))}</span>
        </span>
      </a>
    `).join('')}
    ${matches.length ? `
      <button class="home-result home-result-all" type="button" data-see-all>
        See all ${matches.length} result${matches.length === 1 ? '' : 's'} in the library →
      </button>
    ` : '<p class="home-result home-result-empty">No talks match. Try a broader term.</p>'}
  `;
  homeSearchResults.hidden = false;

  homeSearchResults.querySelector('[data-see-all]')?.addEventListener('click', openHomeSearchInLibrary);
}

function openHomeSearchInLibrary() {
  state.query = homeSearchInput.value;
  searchInput.value = homeSearchInput.value;
  state.category = 'all';
  state.selectedId = filteredTalks()[0]?.id;
  navigate('#/library');
}

/* ---------- Library view ---------- */

function renderMetrics() {
  const designSystemsCount = data.categories.find((category) => category.id === 'design-systems')?.count ?? 0;
  metrics.innerHTML = [
    ['Talks', data.talks.length],
    ['Categories', data.categories.length],
    ['Design Systems', designSystemsCount]
  ].map(([label, value]) => `
    <div class="metric">
      <strong>${value}</strong>
      <span>${label}</span>
    </div>
  `).join('');
}

function renderCategories() {
  const items = [{ id: 'all', label: 'All Talks', count: data.talks.length }, ...data.categories];
  categoryNav.innerHTML = items.map((category) => `
    <button class="category-button ${state.view === 'library' && state.category === category.id ? 'active' : ''}" type="button" data-category="${category.id}">
      <span>${escapeHtml(category.label)}</span>
      <strong>${category.count}</strong>
    </button>
  `).join('');

  categoryNav.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.category;
      state.selectedId = undefined;
      if (state.category === id && state.view === 'library') {
        state.selectedId = filteredTalks()[0]?.id;
        render();
        return;
      }
      navigate(id === 'all' ? '#/library' : `#/library/${id}`);
    });
  });
}

function renderTalks() {
  const talks = filteredTalks();
  currentCategory.textContent = categoryLabel(state.category);

  if (!talks.some((talk) => talk.id === state.selectedId)) {
    state.selectedId = talks[0]?.id;
  }

  talkGrid.innerHTML = talks.map((talk) => `
    <article class="talk-card ${talk.id === state.selectedId ? 'active' : ''}" data-id="${talk.id}" tabindex="0">
      <img class="thumb" src="${talk.thumbnail}" alt="">
      <div class="talk-body">
        <div class="talk-meta">
          <span class="badge ${categoryTone[talk.category] ?? ''}">${escapeHtml(talk.categoryLabel)}</span>
          <span class="badge">${talk.durationMin ?? '?'} min</span>
          <span class="badge">#${talk.id}</span>
        </div>
        <h3>${escapeHtml(talk.title)}</h3>
        <p>${escapeHtml(summarize(talk.tldr, 210))}</p>
      </div>
    </article>
  `).join('');

  talkGrid.querySelectorAll('.talk-card').forEach((card) => {
    const select = () => {
      state.selectedId = card.dataset.id;
      renderTalks();
      renderDetail();
      history.replaceState(null, '', `#/talk/${card.dataset.id}`);
    };
    card.addEventListener('click', select);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    });
  });
}

function list(items = [], limit) {
  return (limit ? items.slice(0, limit) : items).map((item) => `<li>${escapeHtml(item)}</li>`).join('');
}

function renderReadingList(title, items = []) {
  if (!items.length) return '';
  return `
    <section class="reader-section" id="${title.toLowerCase().replaceAll(' ', '-')}">
      <h3>${escapeHtml(title)}</h3>
      <ul>${list(items)}</ul>
    </section>
  `;
}

function renderVisuals(talkId) {
  const visuals = window.CONFIG_TALK_VISUALS?.[talkId] ?? [];
  if (!visuals.length) return '';
  return `
    <section class="reader-section" id="visual-explainers">
      <h3>Visual Explainers</h3>
      ${visuals.map((visual) => `
        <figure class="visual-card">
          <figcaption>
            <strong>${escapeHtml(visual.title)}</strong>
            <span>${escapeHtml(visual.caption)}</span>
          </figcaption>
          <div class="visual-canvas">${visual.svg}</div>
        </figure>
      `).join('')}
    </section>
  `;
}

function renderDetail() {
  const talk = data.talks.find((item) => item.id === state.selectedId) ?? filteredTalks()[0];

  if (!talk) {
    detailPanel.innerHTML = '<div class="detail-content"><h2>No talks found</h2><p>Try a broader search or another category.</p></div>';
    return;
  }

  detailPanel.innerHTML = `
    <div class="reader-media">
      <img class="detail-hero" src="${talk.thumbnail}" alt="">
    </div>
    <div class="reader-shell">
      <aside class="reader-rail" aria-label="Reading actions">
        <div class="rail-card">
          <span class="badge ${categoryTone[talk.category] ?? ''}">${escapeHtml(talk.categoryLabel)}</span>
          <strong>#${talk.id}</strong>
          <span>${talk.durationMin ?? '?'} min</span>
        </div>
        <nav class="toc" aria-label="Talk sections">
          <a href="#summary">Summary</a>
          <a href="#key-takeaways">Takeaways</a>
          ${window.CONFIG_TALK_VISUALS?.[talk.id]?.length ? '<a href="#visual-explainers">Visuals</a>' : ''}
          <a href="#apply-this">Apply</a>
          ${talk.frameworks?.length ? '<a href="#frameworks">Frameworks</a>' : ''}
          ${talk.quotes?.length ? '<a href="#quotes">Quotes</a>' : ''}
        </nav>
        <div class="detail-actions">
          <a class="pill-action" href="${talk.url}" target="_blank" rel="noreferrer">Watch</a>
        </div>
      </aside>

      <div class="detail-content">
        <header class="reader-header">
          <p class="section-kicker">${escapeHtml(talk.categoryLabel)} · #${talk.id}</p>
          <h2>${escapeHtml(talk.title)}</h2>
          <p class="speakers">${escapeHtml(talk.speakers ?? '')}</p>
        </header>
        <section class="reader-summary" id="summary">
          <p>${escapeHtml(talk.tldr)}</p>
        </section>
        ${renderReadingList('Key Takeaways', talk.keyTakeaways ?? [])}
        ${renderVisuals(talk.id)}
        ${renderReadingList('Apply This', talk.applyThis ?? [])}
      ${talk.frameworks?.length ? `
        <section class="reader-section" id="frameworks">
          <h3>Frameworks</h3>
          <ul>${talk.frameworks.map((framework) => `<li><strong>${escapeHtml(framework.name)}</strong>: ${escapeHtml(framework.description)}</li>`).join('')}</ul>
        </section>
      ` : ''}
      ${talk.quotes?.length ? `
        <section class="reader-section" id="quotes">
          <h3>Quotes</h3>
          ${talk.quotes.slice(0, 4).map((quote) => `
            <blockquote class="quote-card">${escapeHtml(quote.text)} <span>(${escapeHtml(quote.time ?? '')})</span></blockquote>
          `).join('')}
        </section>
      ` : ''}
      </div>
    </div>
  `;
}

function renderDesignSystemsPanel() {
  const intensive = data.designSystemsIntensive;
  const talkById = new Map(data.talks.map((talk) => [talk.id, talk]));

  designSystemsPanel.innerHTML = `
    <p class="eyebrow">Deep Study Track</p>
    <h2>${escapeHtml(intensive.title)}</h2>
    <p>${escapeHtml(intensive.premise)}</p>
    <div class="pattern-list">
      ${intensive.corePatterns.map((pattern) => `<span class="badge design">${escapeHtml(pattern)}</span>`).join('')}
    </div>
    <div class="intensive-grid">
      ${intensive.modules.map((module) => `
        <article class="module-card">
          <h3>${escapeHtml(module.title)}</h3>
          <p>${module.talks.map((id) => {
            const talk = talkById.get(id);
            return talk ? `<a href="#/talk/${id}">${escapeHtml(talk.title)}</a>` : '';
          }).filter(Boolean).join('<br>')}</p>
          <ul>${list(module.prompts)}</ul>
        </article>
      `).join('')}
    </div>
    <div class="detail-section">
      <h3>Practice Plan</h3>
      <ul>${list(intensive.practicePlan)}</ul>
    </div>
  `;
}

/* ---------- Deep dive view ---------- */

function renderDive() {
  const dive = deepDives[state.dive];
  if (!dive) return;

  diveView.innerHTML = `
    <nav class="deep-nav dive-toolbar" aria-label="Deep dive pages">
      <a href="#/">← Overview</a>
      <a href="#/library">Talk Library</a>
      <span class="dive-toolbar-spacer"></span>
      ${Object.entries(deepDives).map(([slug, item]) => `
        <a href="#/dive/${slug}" class="${slug === state.dive ? 'current' : ''}">${escapeHtml(item.label)}</a>
      `).join('')}
    </nav>
    <article class="deep-page ${dive.theme}">${dive.html}</article>
  `;

  diveView.querySelectorAll('a[href^="#"]:not([href^="#/"])').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const target = diveView.querySelector(anchor.getAttribute('href'));
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });
}

/* ---------- Wiring ---------- */

function render() {
  renderCategories();
  renderTalks();
  renderDetail();
}

searchInput.addEventListener('input', () => {
  state.query = searchInput.value;
  state.selectedId = filteredTalks()[0]?.id;
  if (state.view !== 'library') {
    navigate('#/library');
    return;
  }
  renderTalks();
  renderDetail();
});

sortSelect.addEventListener('change', () => {
  state.sort = sortSelect.value;
  renderTalks();
});

openDesignSystems.addEventListener('click', () => {
  if (state.view === 'library' && !designSystemsPanel.hidden) {
    designSystemsPanel.hidden = true;
    return;
  }
  pendingIntensive = true;
  state.query = '';
  searchInput.value = '';
  state.selectedId = undefined;
  navigate('#/library/design-systems');
});

homeOpenIntensive.addEventListener('click', () => {
  pendingIntensive = true;
});

homeSearchInput.addEventListener('input', renderHomeSearchResults);
homeSearchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && homeSearchInput.value.trim()) {
    event.preventDefault();
    openHomeSearchInLibrary();
  }
  if (event.key === 'Escape') {
    homeSearchResults.hidden = true;
  }
});

document.addEventListener('click', (event) => {
  if (!homeSearchResults.hidden && !event.target.closest('.home-search')) {
    homeSearchResults.hidden = true;
  }
});

window.addEventListener('hashchange', applyRoute);

renderMetrics();
renderDesignSystemsPanel();
applyRoute();
