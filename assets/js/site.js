(function(){
  const DEFAULT_CONTENT_PATH = 'data/site-content.json';
  const cfg = window.COZUMEL_CONFIG || { APPS_SCRIPT_URL: '', USE_JSONP: true };
  let siteData = null;

  const $ = (sel, root=document) => root.querySelector(sel);
  const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
  const safe = (str='') => String(str).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const link = href => href || '#';
  const activeSlug = () => (location.hash || '#/home').replace(/^#\/?/, '') || 'home';

  function jsonp(url){
    return new Promise((resolve, reject) => {
      const cb = 'cozumelJsonp_' + Math.random().toString(36).slice(2);
      const script = document.createElement('script');
      window[cb] = data => {
        resolve(data);
        delete window[cb];
        script.remove();
      };
      script.onerror = () => { delete window[cb]; script.remove(); reject(new Error('JSONP failed')); };
      const sep = url.includes('?') ? '&' : '?';
      script.src = `${url}${sep}action=getContent&callback=${cb}&t=${Date.now()}`;
      document.head.appendChild(script);
    });
  }

  async function loadData(){
    const localDraft = localStorage.getItem('cozumelSiteDraft');
    const previewFlag = localStorage.getItem('cozumelPreviewDraft') === 'true';
    if (localDraft && previewFlag) {
      try { return JSON.parse(localDraft); } catch(e) {}
    }
    if (cfg.APPS_SCRIPT_URL) {
      try {
        if (cfg.USE_JSONP) return await jsonp(cfg.APPS_SCRIPT_URL);
        const res = await fetch(`${cfg.APPS_SCRIPT_URL}?action=getContent&t=${Date.now()}`);
        return await res.json();
      } catch(e) {
        console.warn('Apps Script load failed; using static JSON.', e);
      }
    }
    const res = await fetch(DEFAULT_CONTENT_PATH, {cache:'no-store'});
    return await res.json();
  }

  function applyTheme(){
    if(!siteData?.settings) return;
    const s = siteData.settings;
    document.documentElement.style.setProperty('--accent', s.accent || '#00a6b4');
    document.documentElement.style.setProperty('--dark', s.dark || '#06323a');
    document.documentElement.style.setProperty('--sand', s.sand || '#f6efd9');
    document.title = s.siteName || 'Visit Cozumel';
    const meta = document.querySelector('meta[name="description"]');
    if(meta) meta.setAttribute('content', s.tagline || 'Cozumel travel guide');
  }

  function renderAlerts(){
    const mount = $('#alerts');
    const alerts = siteData?.settings?.alerts || [];
    if(!alerts.length){ mount.innerHTML=''; return; }
    mount.innerHTML = `<div class="alert-strip"><div class="alert-inner">${alerts.map(a=>`<span>⚑ ${safe(a)}</span>`).join('')}</div></div>`;
  }

  function navPages(){
    return (siteData.pages || []).filter(p=>p.published && p.showInNav).sort((a,b)=>(a.navOrder||99)-(b.navOrder||99));
  }

  function renderHeader(){
    const nav = navPages();
    const s = siteData.settings || {};
    $('#header').innerHTML = `
      <div class="header-inner">
        <a class="brand" href="#/home" aria-label="${safe(s.siteName)} home"><span class="brand-mark"></span><span>${safe(s.siteName || 'Visit Cozumel')}</span></a>
        <nav class="main-nav" aria-label="Main navigation">
          ${nav.map(p=>`<a data-slug="${safe(p.slug)}" href="#/${safe(p.slug)}">${safe(p.navTitle || p.title)}</a>`).join('')}
        </nav>
        <div class="header-actions">
          <button class="icon-btn" id="searchBtn" title="Search" aria-label="Search">⌕</button>
          <a class="btn small" href="admin.html">Admin</a>
          <button class="icon-btn hamb" id="hambBtn" aria-label="Open menu">☰</button>
        </div>
      </div>
      <nav class="mobile-menu" id="mobileMenu" aria-label="Mobile navigation">
        ${nav.map(p=>`<a data-slug="${safe(p.slug)}" href="#/${safe(p.slug)}">${safe(p.navTitle || p.title)}</a>`).join('')}
        <a href="admin.html">Admin</a>
      </nav>`;
    $('#hambBtn')?.addEventListener('click',()=>$('#mobileMenu').classList.toggle('open'));
    $('#searchBtn')?.addEventListener('click',()=>{ location.hash = '#/home'; setTimeout(()=>$('#siteSearch')?.focus(),60); });
    updateActiveNav();
  }

  function updateActiveNav(){
    const slug = activeSlug();
    $$('[data-slug]').forEach(a => a.classList.toggle('active', a.dataset.slug === slug));
  }

  function pageBySlug(slug){
    return (siteData.pages || []).find(p => p.slug === slug && p.published) || null;
  }

  function renderHero(){
    const s = siteData.settings || {};
    const facts = siteData.quickFacts || [];
    const style = s.heroImage ? `style="background-image:linear-gradient(135deg,rgba(6,50,58,.62),rgba(0,166,180,.36)),url('${safe(s.heroImage)}');background-size:cover;background-position:center;"` : '';
    return `<section class="hero" ${style}>
      <div class="hero-inner">
        <div>
          <div class="eyebrow">${safe(s.heroEyebrow || 'Cozumel')}</div>
          <h1>${safe(s.heroTitle || s.siteName || 'Visit Cozumel')}</h1>
          <p>${safe(s.heroText || s.tagline || '')}</p>
          <div class="hero-actions">
            <a class="btn accent" href="${safe(s.primaryCtaHref || '#/itineraries')}">${safe(s.primaryCtaLabel || 'Start planning')}</a>
            <a class="btn secondary" href="${safe(s.secondaryCtaHref || '#/things-to-do')}">${safe(s.secondaryCtaLabel || 'Explore')}</a>
          </div>
        </div>
        <aside class="hero-card">
          <h3>Quick planner</h3>
          <ul>
            <li>Pick your trip style: cruise stop, dive trip, family beach day, or longer stay.</li>
            <li>Save reef and park rules before booking water activities.</li>
            <li>Build pages from the admin as photos, guides, and sponsors come in.</li>
          </ul>
        </aside>
      </div>
    </section>
    <section class="section" aria-label="Quick facts"><div class="quick-facts">${facts.map(f=>`<div class="fact"><strong>${safe(f.label)}</strong><span>${safe(f.value)}</span></div>`).join('')}</div></section>`;
  }

  function categoryName(id){ return (siteData.categories || []).find(c=>c.id===id)?.name || id || 'Guide'; }

  function renderFeatured(){
    const pages = (siteData.pages || []).filter(p=>p.published && p.featured).sort((a,b)=>(a.navOrder||99)-(b.navOrder||99));
    return `<section class="section">
      <div class="section-title"><div><h2>Featured Cozumel guides</h2><p class="muted">Start broad, then build each guide into a full page with photos, maps, listings, and booking links.</p></div></div>
      <div class="grid">${pages.map(p=>`<a class="card" href="#/${safe(p.slug)}"><span class="tag">${safe(categoryName(p.category))}</span><h3>${safe(p.title)}</h3><p>${safe(p.summary)}</p><div class="arrow">Read guide →</div></a>`).join('')}</div>
    </section>`;
  }

  function renderCategoryDirectory(){
    const cats = siteData.categories || [];
    return `<section class="section">
      <div class="section-title"><div><h2>Browse by category</h2><p class="muted">The structure is ready for a large destination site: guides, directory listings, itineraries, seasonal pages, and local business profiles.</p></div></div>
      <div class="grid">${cats.map(c=>`<div class="card"><span class="tag">Category</span><h3>${safe(c.name)}</h3><p>${safe(c.description)}</p></div>`).join('')}</div>
    </section>`;
  }

  function renderSearchPanel(){
    return `<section class="section"><div class="search-panel">
      <div><h2>Search the guide</h2><p>Find beaches, reefs, cruise tips, food, culture, transportation, and itineraries.</p></div>
      <form class="search-box" id="searchForm"><input id="siteSearch" placeholder="Try “snorkel”, “ferry”, “food”, “Punta Sur”" autocomplete="off"><button class="btn accent" type="submit">Search</button></form>
      <div class="search-results" id="searchResults"></div>
    </div></section>`;
  }

  function initSearch(){
    const form = $('#searchForm');
    const input = $('#siteSearch');
    const out = $('#searchResults');
    if(!form || !input || !out) return;
    const run = () => {
      const q = input.value.trim().toLowerCase();
      if(!q){ out.classList.remove('active'); out.innerHTML=''; return; }
      const hits = (siteData.pages || []).filter(p => p.published && JSON.stringify(p).toLowerCase().includes(q)).slice(0,6);
      out.classList.add('active');
      out.innerHTML = hits.length ? hits.map(p=>`<a class="result" href="#/${safe(p.slug)}"><strong>${safe(p.title)}</strong><span>${safe(p.summary || '')}</span></a>`).join('') : `<div class="result"><strong>No matches yet</strong><span>Add more content from the admin page.</span></div>`;
    };
    form.addEventListener('submit', e=>{e.preventDefault(); run();});
    input.addEventListener('input', run);
  }

  function renderSources(){
    const sources = siteData.sources || [];
    if(!sources.length) return '';
    return `<section class="section"><div class="source-list"><h2>Draft research sources</h2><p class="muted">Keep this section private or move it to an editorial page before launch. Use it to verify details before publishing pages.</p><ol>${sources.map(s=>`<li><a href="${safe(s.url)}" target="_blank" rel="noopener">${safe(s.label)}</a> — ${safe(s.note || '')}</li>`).join('')}</ol></div></section>`;
  }

  function renderHome(){
    const home = pageBySlug('home');
    return [renderHero(), renderSearchPanel(), renderFeatured(), renderCategoryDirectory(), home ? `<section class="section"><div class="content">${renderBlocks(home.blocks || [])}</div></section>` : '', renderSources()].join('');
  }

  function renderBlocks(blocks){
    return blocks.map((b, i) => {
      if(b.type === 'heading') return `<div class="block"><h${b.level || 2}>${safe(b.text)}</h${b.level || 2}></div>`;
      if(b.type === 'paragraph') return `<div class="block"><p>${safe(b.text)}</p></div>`;
      if(b.type === 'callout') return `<div class="block callout"><h3>${safe(b.title || 'Note')}</h3><p>${safe(b.text || '')}</p></div>`;
      if(b.type === 'cards') return `<div class="block"><h2>${safe(b.title || '')}</h2><div class="cards-block">${(b.cards||[]).map(card=>`<a class="mini-card" href="${safe(card.href || '#')}"><h3>${safe(card.title)}</h3><p>${safe(card.text)}</p></a>`).join('')}</div></div>`;
      if(b.type === 'checklist') return `<div class="block checklist"><h3>${safe(b.title || 'Checklist')}</h3><ul>${(b.items||[]).map(it=>`<li>${safe(it)}</li>`).join('')}</ul></div>`;
      if(b.type === 'faq') return `<div class="block"><h2>${safe(b.title || 'FAQ')}</h2>${(b.items||[]).map((it,idx)=>`<div class="faq-item"><button type="button" aria-expanded="false">${safe(it.q)} <span>+</span></button><div class="answer">${safe(it.a)}</div></div>`).join('')}</div>`;
      if(b.type === 'image') return `<div class="block image-block">${b.src ? `<img src="${safe(b.src)}" alt="${safe(b.alt || '')}">` : `<div class="placeholder">Image placeholder</div>`}${b.caption ? `<p class="muted">${safe(b.caption)}</p>` : ''}</div>`;
      if(b.type === 'gallery') return `<div class="block"><h2>${safe(b.title || 'Gallery')}</h2><div class="gallery">${(b.images||[]).map(img=>`<figure>${img.src ? `<img src="${safe(img.src)}" alt="${safe(img.alt || '')}">` : `<div class="placeholder">${safe(img.alt || 'Photo')}</div>`}${img.caption ? `<figcaption>${safe(img.caption)}</figcaption>`:''}</figure>`).join('')}</div></div>`;
      if(b.type === 'button') return `<div class="block"><a class="btn accent" href="${safe(b.href || '#')}">${safe(b.label || 'Learn more')}</a></div>`;
      if(b.type === 'embed') return `<div class="block"><div class="callout"><h3>${safe(b.title || 'Embed')}</h3><p>${safe(b.note || 'Paste embed code in the admin for maps, booking widgets, videos, or forms.')}</p>${b.html || ''}</div></div>`;
      if(b.type === 'quote') return `<blockquote class="block callout"><p>“${safe(b.text || '')}”</p>${b.source ? `<cite>${safe(b.source)}</cite>`:''}</blockquote>`;
      if(b.type === 'columns') return `<div class="block two-col"><div>${renderBlocks(b.left || [])}</div><div>${renderBlocks(b.right || [])}</div></div>`;
      return `<div class="block"><p>${safe(JSON.stringify(b))}</p></div>`;
    }).join('');
  }

  function initFaq(){
    $$('.faq-item button').forEach(btn => btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      item.classList.toggle('open');
      btn.setAttribute('aria-expanded', item.classList.contains('open') ? 'true' : 'false');
      btn.querySelector('span').textContent = item.classList.contains('open') ? '–' : '+';
    }));
  }

  function renderPage(slug){
    if(slug === 'home') return renderHome();
    const p = pageBySlug(slug);
    if(!p) return `<div class="not-found"><h1>Page not found</h1><p class="muted">This page is unpublished or does not exist yet.</p><a class="btn" href="#/home">Back home</a></div>`;
    document.title = `${p.seoTitle || p.title} | ${siteData.settings?.siteName || 'Visit Cozumel'}`;
    const meta = document.querySelector('meta[name="description"]');
    if(meta) meta.setAttribute('content', p.seoDescription || p.summary || 'Cozumel travel guide');
    const bg = p.heroImage ? `style="background-image:linear-gradient(135deg,rgba(255,253,246,.9),rgba(255,253,246,.68)),url('${safe(p.heroImage)}');background-size:cover;background-position:center;"` : '';
    return `<div class="page-shell"><div class="breadcrumbs"><a href="#/home">Home</a> / ${safe(categoryName(p.category))}</div><section class="page-hero" ${bg}><h1>${safe(p.title)}</h1><p>${safe(p.summary || '')}</p></section><article class="content">${renderBlocks(p.blocks || [])}</article></div>`;
  }

  function renderFooter(){
    const s = siteData.settings || {};
    const nav = navPages();
    $('#footer').innerHTML = `<div class="footer-inner">
      <div><h3>${safe(s.siteName || 'Visit Cozumel')}</h3><p>${safe(s.tagline || '')}</p><small>Independent draft destination guide. Verify hours, prices, rules, travel advisories, and business details before publishing.</small></div>
      <div><h3>Guides</h3>${nav.slice(0,8).map(p=>`<a href="#/${safe(p.slug)}">${safe(p.navTitle || p.title)}</a>`).join('')}</div>
      <div><h3>Contact</h3><a href="mailto:${safe(s.contactEmail || '')}">${safe(s.contactEmail || 'Add email')}</a>${(s.socialLinks||[]).map(x=>`<a href="${safe(x.href)}">${safe(x.label)}</a>`).join('')}<a class="admin-link" href="admin.html">Admin</a></div>
    </div>`;
  }

  async function boot(){
    $('#app').innerHTML = '<div class="loading">Loading Cozumel guide…</div>';
    siteData = await loadData();
    applyTheme(); renderAlerts(); renderHeader(); renderFooter();
    const route = () => { $('#app').innerHTML = renderPage(activeSlug()); updateActiveNav(); initSearch(); initFaq(); window.scrollTo({top:0, behavior:'instant'}); };
    window.addEventListener('hashchange', route);
    route();
  }
  boot().catch(err => { console.error(err); $('#app').innerHTML = '<div class="not-found"><h1>Could not load site data</h1><p>Check data/site-content.json or Apps Script settings.</p></div>'; });
})();
