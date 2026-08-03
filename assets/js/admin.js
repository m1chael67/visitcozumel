(function(){
  const DEFAULT_CONTENT_PATH = 'data/site-content.json';
  const cfg = window.COZUMEL_CONFIG || { APPS_SCRIPT_URL: '', USE_JSONP: true };
  let data = null;
  let selectedPageId = null;
  let activeTab = 'pages';

  const $ = (sel, root=document)=>root.querySelector(sel);
  const $$ = (sel, root=document)=>Array.from(root.querySelectorAll(sel));
  const safe = (str='') => String(str).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const slugify = str => String(str||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'new-page';
  const uid = prefix => prefix + '-' + Math.random().toString(36).slice(2,8);

  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(window.__toast); window.__toast=setTimeout(()=>t.classList.remove('show'),2600); }
  function setStatus(msg, cls=''){ const s=$('#status'); s.textContent=msg; s.className='status '+cls; }

  function jsonp(url){
    return new Promise((resolve, reject)=>{
      const cb='cozumelAdminJsonp_'+Math.random().toString(36).slice(2);
      const script=document.createElement('script');
      window[cb]=d=>{ resolve(d); delete window[cb]; script.remove(); };
      script.onerror=()=>{ delete window[cb]; script.remove(); reject(new Error('JSONP failed')); };
      const sep=url.includes('?')?'&':'?';
      script.src=`${url}${sep}action=getContent&callback=${cb}&t=${Date.now()}`;
      document.head.appendChild(script);
    });
  }

  async function loadData(){
    const local = localStorage.getItem('cozumelSiteDraft');
    if(local){ try { data = JSON.parse(local); setStatus('Loaded browser draft.', 'ok'); return; } catch(e){} }
    if(cfg.APPS_SCRIPT_URL){
      try { data = await jsonp(cfg.APPS_SCRIPT_URL); setStatus('Loaded from Google Apps Script.', 'ok'); return; } catch(e){ console.warn(e); }
    }
    const res = await fetch(DEFAULT_CONTENT_PATH, {cache:'no-store'});
    data = await res.json();
    setStatus('Loaded static starter content.', 'ok');
  }

  function persist(){
    data.updated = new Date().toISOString().slice(0,10);
    localStorage.setItem('cozumelSiteDraft', JSON.stringify(data));
    localStorage.setItem('cozumelPreviewDraft','true');
    setStatus('Saved to this browser. Export JSON or publish to Apps Script for live use.', 'ok');
  }

  function selectedPage(){ return (data.pages||[]).find(p=>p.id===selectedPageId) || data.pages?.[0]; }

  function render(){
    $('#tabs').innerHTML = ['pages','settings','media','preview','help'].map(t=>`<button class="tab ${activeTab===t?'active':''}" data-tab="${t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('');
    $$('#tabs .tab').forEach(b=>b.addEventListener('click',()=>{ activeTab=b.dataset.tab; render(); }));
    renderPageList();
    if(activeTab==='pages') renderPagesEditor();
    if(activeTab==='settings') renderSettingsEditor();
    if(activeTab==='media') renderMedia();
    if(activeTab==='preview') renderPreview();
    if(activeTab==='help') renderHelp();
  }

  function renderPageList(){
    if(!selectedPageId && data.pages?.length) selectedPageId = data.pages[0].id;
    const pages = [...(data.pages||[])].sort((a,b)=>(a.navOrder||99)-(b.navOrder||99));
    $('#pageList').innerHTML = pages.map(p=>`<button class="page-item ${p.id===selectedPageId?'active':''}" data-page="${safe(p.id)}"><strong>${safe(p.title)}</strong><span>${safe(p.slug)} · ${p.published?'Published':'Draft'}${p.showInNav?' · Nav':''}</span></button>`).join('');
    $$('#pageList .page-item').forEach(b=>b.addEventListener('click',()=>{ selectedPageId=b.dataset.page; activeTab='pages'; render(); }));
  }

  function renderPagesEditor(){
    const p = selectedPage();
    if(!p){ $('#editor').innerHTML='<div class="panel"><div class="panel-body">No pages yet.</div></div>'; return; }
    $('#editor').innerHTML = `<section class="panel"><div class="panel-head"><h2>Edit page</h2><div class="actions"><button class="btn secondary small" id="duplicatePage">Duplicate</button><button class="btn warn small" id="deletePage">Delete</button></div></div><div class="panel-body">
      <div class="grid2">
        <div class="field"><label>Title</label><input id="pTitle" value="${safe(p.title)}"></div>
        <div class="field"><label>Navigation title</label><input id="pNavTitle" value="${safe(p.navTitle || '')}"></div>
        <div class="field"><label>Slug</label><input id="pSlug" value="${safe(p.slug)}"></div>
        <div class="field"><label>Category</label><select id="pCategory">${(data.categories||[]).map(c=>`<option value="${safe(c.id)}" ${c.id===p.category?'selected':''}>${safe(c.name)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Summary</label><textarea id="pSummary">${safe(p.summary || '')}</textarea></div>
      <div class="grid3">
        <div class="field"><label>Published</label><select id="pPublished"><option value="true" ${p.published?'selected':''}>Yes</option><option value="false" ${!p.published?'selected':''}>No</option></select></div>
        <div class="field"><label>Featured</label><select id="pFeatured"><option value="true" ${p.featured?'selected':''}>Yes</option><option value="false" ${!p.featured?'selected':''}>No</option></select></div>
        <div class="field"><label>Show in nav</label><select id="pShowInNav"><option value="true" ${p.showInNav?'selected':''}>Yes</option><option value="false" ${!p.showInNav?'selected':''}>No</option></select></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Nav order</label><input id="pNavOrder" type="number" value="${Number(p.navOrder||99)}"></div>
        <div class="field"><label>Hero/background image URL</label><input id="pHeroImage" value="${safe(p.heroImage || '')}" placeholder="Paste image URL or uploaded Drive URL"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>SEO title</label><input id="pSeoTitle" value="${safe(p.seoTitle || '')}"></div>
        <div class="field"><label>SEO description</label><textarea id="pSeoDescription">${safe(p.seoDescription || '')}</textarea></div>
      </div>
      <div class="toolbar">
        <button class="btn ok" id="savePage">Save page fields</button>
        <a class="btn secondary" href="index.html#/${safe(p.slug)}" target="_blank">Open page</a>
      </div>
    </div></section>
    <section class="panel"><div class="panel-head"><h2>Content blocks</h2><div class="actions"><select id="addBlockType"><option value="heading">Heading</option><option value="paragraph">Paragraph</option><option value="cards">Cards</option><option value="image">Image</option><option value="gallery">Gallery</option><option value="callout">Callout</option><option value="checklist">Checklist</option><option value="faq">FAQ</option><option value="button">Button/link</option><option value="columns">Two columns</option><option value="quote">Quote</option><option value="embed">Embed</option></select><button class="btn small" id="addBlock">Add block</button></div></div><div class="panel-body" id="blocks"></div></section>`;
    $('#savePage').addEventListener('click', savePageFields);
    $('#duplicatePage').addEventListener('click', duplicatePage);
    $('#deletePage').addEventListener('click', deletePage);
    $('#addBlock').addEventListener('click', addBlock);
    renderBlocksEditor(p);
  }

  function savePageFields(){
    const p = selectedPage();
    const oldSlug=p.slug;
    p.title=$('#pTitle').value.trim() || 'Untitled page';
    p.navTitle=$('#pNavTitle').value.trim() || p.title;
    p.slug=slugify($('#pSlug').value || p.title);
    p.category=$('#pCategory').value;
    p.summary=$('#pSummary').value.trim();
    p.published=$('#pPublished').value==='true';
    p.featured=$('#pFeatured').value==='true';
    p.showInNav=$('#pShowInNav').value==='true';
    p.navOrder=Number($('#pNavOrder').value || 99);
    p.heroImage=$('#pHeroImage').value.trim();
    p.seoTitle=$('#pSeoTitle').value.trim();
    p.seoDescription=$('#pSeoDescription').value.trim();
    persist(); render(); toast(`Saved ${p.title}`);
    if(oldSlug !== p.slug) setStatus(`Slug changed from ${oldSlug} to ${p.slug}. Update any links pointing to the old slug.`, 'ok');
  }

  function duplicatePage(){
    const p=selectedPage();
    const clone=JSON.parse(JSON.stringify(p));
    clone.id=uid('page'); clone.title=p.title+' Copy'; clone.slug=slugify(clone.title); clone.published=false; clone.navOrder=(p.navOrder||99)+1;
    data.pages.push(clone); selectedPageId=clone.id; persist(); render(); toast('Page duplicated');
  }

  function deletePage(){
    const p=selectedPage();
    if(p.slug==='home'){ alert('Home page cannot be deleted.'); return; }
    if(!confirm(`Delete ${p.title}?`)) return;
    data.pages=data.pages.filter(x=>x.id!==p.id); selectedPageId=data.pages[0]?.id || null; persist(); render(); toast('Page deleted');
  }

  function addPage(){
    const title = prompt('New page title?', 'New Cozumel Guide');
    if(!title) return;
    const p={id:uid('page'),slug:slugify(title),title,navTitle:title,category:data.categories?.[0]?.id||'plan',summary:'Write a short summary.',published:false,featured:false,showInNav:false,navOrder:(data.pages||[]).length+1,heroImage:'',seoTitle:title,seoDescription:'',blocks:[{type:'heading',level:2,text:title},{type:'paragraph',text:'Start writing this page here.'}]};
    data.pages.push(p); selectedPageId=p.id; activeTab='pages'; persist(); render(); toast('New page created');
  }

  function blockTemplate(type){
    const templates = {
      heading:{type:'heading',level:2,text:'New heading'},
      paragraph:{type:'paragraph',text:'Write a paragraph here.'},
      cards:{type:'cards',title:'New card group',cards:[{title:'Card title',text:'Card text',href:'#'}]},
      image:{type:'image',src:'',alt:'Cozumel image',caption:''},
      gallery:{type:'gallery',title:'Photo gallery',images:[{src:'',alt:'Photo one',caption:''}]},
      callout:{type:'callout',title:'Important note',text:'Add a note here.'},
      checklist:{type:'checklist',title:'Checklist',items:['Item one','Item two']},
      faq:{type:'faq',title:'FAQ',items:[{q:'Question?',a:'Answer.'}]},
      button:{type:'button',label:'Learn more',href:'#'},
      columns:{type:'columns',left:[{type:'heading',level:3,text:'Left column'}],right:[{type:'paragraph',text:'Right column text.'}]},
      quote:{type:'quote',text:'Quote text',source:''},
      embed:{type:'embed',title:'Embed',note:'Paste map, video, booking, or form embed code.',html:''}
    };
    return JSON.parse(JSON.stringify(templates[type] || templates.paragraph));
  }

  function addBlock(){
    const p=selectedPage();
    p.blocks = p.blocks || [];
    p.blocks.push(blockTemplate($('#addBlockType').value));
    persist(); render(); toast('Block added');
  }

  function renderBlocksEditor(p){
    const mount=$('#blocks');
    mount.innerHTML = (p.blocks||[]).map((b,i)=>`<div class="block-card" data-block="${i}"><div class="block-top"><strong>${i+1}. ${safe(b.type || 'block')}</strong><div class="block-actions"><button class="btn secondary small" data-act="up">↑</button><button class="btn secondary small" data-act="down">↓</button><button class="btn secondary small" data-act="duplicate">Duplicate</button><button class="btn warn small" data-act="delete">Delete</button></div></div><div class="block-editor">${renderBlockFields(b,i)}<details><summary class="pill">Advanced JSON</summary><textarea class="json-area" data-json="${i}">${safe(JSON.stringify(b,null,2))}</textarea><button class="btn small" data-act="applyJson">Apply JSON</button></details></div></div>`).join('') || '<p class="muted">No blocks yet.</p>';
    mount.addEventListener('input', blockInputHandler);
    mount.addEventListener('click', blockClickHandler);
  }

  function renderBlockFields(b,i){
    if(b.type==='heading') return `<div class="grid2"><div class="field"><label>Level</label><select data-field="level"><option ${b.level==2?'selected':''}>2</option><option ${b.level==3?'selected':''}>3</option><option ${b.level==4?'selected':''}>4</option></select></div><div class="field"><label>Heading text</label><input data-field="text" value="${safe(b.text||'')}"></div></div>`;
    if(b.type==='paragraph') return `<div class="field"><label>Paragraph</label><textarea data-field="text">${safe(b.text||'')}</textarea></div>`;
    if(b.type==='callout') return `<div class="grid2"><div class="field"><label>Callout title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="field"><label>Callout text</label><textarea data-field="text">${safe(b.text||'')}</textarea></div></div>`;
    if(b.type==='image') return `<div class="grid2"><div class="field"><label>Image URL</label><input data-field="src" value="${safe(b.src||'')}" placeholder="Upload or paste image URL"></div><div class="field"><label>Alt text</label><input data-field="alt" value="${safe(b.alt||'')}"></div></div><div class="field"><label>Caption</label><input data-field="caption" value="${safe(b.caption||'')}"></div>`;
    if(b.type==='button') return `<div class="grid2"><div class="field"><label>Button label</label><input data-field="label" value="${safe(b.label||'')}"></div><div class="field"><label>Link URL / hash</label><input data-field="href" value="${safe(b.href||'')}"></div></div>`;
    if(b.type==='checklist') return `<div class="field"><label>Title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="field"><label>Items: one per line</label><textarea data-array="items">${safe((b.items||[]).join('\n'))}</textarea></div>`;
    if(b.type==='cards') return `<div class="field"><label>Group title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="notice">Cards are easiest to edit in Advanced JSON. Each card supports title, text, href, image, and tag.</div>`;
    if(b.type==='gallery') return `<div class="field"><label>Gallery title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="notice">Gallery images are easiest to edit in Advanced JSON. Each image supports src, alt, and caption.</div>`;
    if(b.type==='faq') return `<div class="field"><label>FAQ title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="notice">FAQ questions/answers are easiest to edit in Advanced JSON.</div>`;
    if(b.type==='embed') return `<div class="grid2"><div class="field"><label>Title</label><input data-field="title" value="${safe(b.title||'')}"></div><div class="field"><label>Note</label><input data-field="note" value="${safe(b.note||'')}"></div></div><div class="field"><label>Embed HTML</label><textarea data-field="html">${safe(b.html||'')}</textarea></div>`;
    if(b.type==='quote') return `<div class="grid2"><div class="field"><label>Quote</label><textarea data-field="text">${safe(b.text||'')}</textarea></div><div class="field"><label>Source</label><input data-field="source" value="${safe(b.source||'')}"></div></div>`;
    return `<div class="notice">This block type is best edited in Advanced JSON.</div>`;
  }

  function blockInputHandler(e){
    const card=e.target.closest('.block-card'); if(!card) return;
    const idx=Number(card.dataset.block); const b=selectedPage().blocks[idx];
    if(e.target.dataset.field){
      const k=e.target.dataset.field;
      b[k]= e.target.tagName==='SELECT' && !Number.isNaN(Number(e.target.value)) ? Number(e.target.value) : e.target.value;
      card.querySelector(`[data-json="${idx}"]`).value=JSON.stringify(b,null,2);
      persistQuiet();
    }
    if(e.target.dataset.array){
      b[e.target.dataset.array]=e.target.value.split('\n').map(x=>x.trim()).filter(Boolean);
      card.querySelector(`[data-json="${idx}"]`).value=JSON.stringify(b,null,2);
      persistQuiet();
    }
  }

  function blockClickHandler(e){
    const btn=e.target.closest('button'); if(!btn || !btn.dataset.act) return;
    const card=e.target.closest('.block-card'); if(!card) return;
    const idx=Number(card.dataset.block); const p=selectedPage();
    if(btn.dataset.act==='delete'){ p.blocks.splice(idx,1); persist(); render(); return; }
    if(btn.dataset.act==='duplicate'){ p.blocks.splice(idx+1,0,JSON.parse(JSON.stringify(p.blocks[idx]))); persist(); render(); return; }
    if(btn.dataset.act==='up' && idx>0){ [p.blocks[idx-1],p.blocks[idx]]=[p.blocks[idx],p.blocks[idx-1]]; persist(); render(); return; }
    if(btn.dataset.act==='down' && idx<p.blocks.length-1){ [p.blocks[idx+1],p.blocks[idx]]=[p.blocks[idx],p.blocks[idx+1]]; persist(); render(); return; }
    if(btn.dataset.act==='applyJson'){
      try{ p.blocks[idx]=JSON.parse(card.querySelector(`[data-json="${idx}"]`).value); persist(); render(); toast('JSON applied'); }
      catch(err){ alert('Invalid JSON: '+err.message); }
    }
  }

  function persistQuiet(){ data.updated=new Date().toISOString().slice(0,10); localStorage.setItem('cozumelSiteDraft', JSON.stringify(data)); localStorage.setItem('cozumelPreviewDraft','true'); setStatus('Autosaved to this browser.', 'ok'); }

  function renderSettingsEditor(){
    const s=data.settings || (data.settings={});
    $('#editor').innerHTML=`<section class="panel"><div class="panel-head"><h2>Site settings</h2></div><div class="panel-body">
      <div class="grid2"><div class="field"><label>Site name</label><input id="sSiteName" value="${safe(s.siteName||'')}"></div><div class="field"><label>Domain idea</label><input id="sDomainIdea" value="${safe(s.domainIdea||'')}"></div></div>
      <div class="field"><label>Tagline</label><textarea id="sTagline">${safe(s.tagline||'')}</textarea></div>
      <div class="grid2"><div class="field"><label>Hero eyebrow</label><input id="sHeroEyebrow" value="${safe(s.heroEyebrow||'')}"></div><div class="field"><label>Hero/background image URL</label><input id="sHeroImage" value="${safe(s.heroImage||'')}"></div></div>
      <div class="field"><label>Hero title</label><textarea id="sHeroTitle">${safe(s.heroTitle||'')}</textarea></div>
      <div class="field"><label>Hero text</label><textarea id="sHeroText">${safe(s.heroText||'')}</textarea></div>
      <div class="grid2"><div class="field"><label>Primary CTA label</label><input id="sPrimaryCtaLabel" value="${safe(s.primaryCtaLabel||'')}"></div><div class="field"><label>Primary CTA href</label><input id="sPrimaryCtaHref" value="${safe(s.primaryCtaHref||'')}"></div></div>
      <div class="grid2"><div class="field"><label>Secondary CTA label</label><input id="sSecondaryCtaLabel" value="${safe(s.secondaryCtaLabel||'')}"></div><div class="field"><label>Secondary CTA href</label><input id="sSecondaryCtaHref" value="${safe(s.secondaryCtaHref||'')}"></div></div>
      <div class="grid3"><div class="field"><label>Accent color</label><input id="sAccent" value="${safe(s.accent||'')}"></div><div class="field"><label>Dark color</label><input id="sDark" value="${safe(s.dark||'')}"></div><div class="field"><label>Sand color</label><input id="sSand" value="${safe(s.sand||'')}"></div></div>
      <div class="field"><label>Contact email</label><input id="sContactEmail" value="${safe(s.contactEmail||'')}"></div>
      <div class="field"><label>Alerts, one per line</label><textarea id="sAlerts">${safe((s.alerts||[]).join('\n'))}</textarea></div>
      <div class="field"><label>Quick facts JSON</label><textarea id="quickFacts" class="json-area">${safe(JSON.stringify(data.quickFacts||[],null,2))}</textarea></div>
      <div class="field"><label>Categories JSON</label><textarea id="categories" class="json-area">${safe(JSON.stringify(data.categories||[],null,2))}</textarea></div>
      <button class="btn ok" id="saveSettings">Save settings</button>
    </div></section>`;
    $('#saveSettings').addEventListener('click',()=>{
      Object.assign(s, {
        siteName:$('#sSiteName').value, domainIdea:$('#sDomainIdea').value, tagline:$('#sTagline').value,
        heroEyebrow:$('#sHeroEyebrow').value, heroImage:$('#sHeroImage').value, heroTitle:$('#sHeroTitle').value, heroText:$('#sHeroText').value,
        primaryCtaLabel:$('#sPrimaryCtaLabel').value, primaryCtaHref:$('#sPrimaryCtaHref').value, secondaryCtaLabel:$('#sSecondaryCtaLabel').value, secondaryCtaHref:$('#sSecondaryCtaHref').value,
        accent:$('#sAccent').value, dark:$('#sDark').value, sand:$('#sSand').value, contactEmail:$('#sContactEmail').value,
        alerts:$('#sAlerts').value.split('\n').map(x=>x.trim()).filter(Boolean)
      });
      try{ data.quickFacts=JSON.parse($('#quickFacts').value); data.categories=JSON.parse($('#categories').value); }catch(e){ alert('Quick facts or categories JSON is invalid: '+e.message); return; }
      persist(); render(); toast('Settings saved');
    });
  }

  function renderMedia(){
    data.media = data.media || [];
    $('#editor').innerHTML=`<section class="panel"><div class="panel-head"><h2>Media</h2></div><div class="panel-body">
      <div class="notice"><strong>GitHub mode:</strong> paste an image URL or upload files to your repo/assets/img. <strong>Apps Script mode:</strong> set APPS_SCRIPT_URL, Drive folder ID in Apps Script, then use upload.</div>
      <div class="grid2" style="margin-top:14px"><div class="field"><label>Image URL</label><input id="mediaUrl" placeholder="https://..."></div><div class="field"><label>Alt/name</label><input id="mediaAlt" placeholder="Beach sunset"></div></div>
      <button class="btn" id="addMediaUrl">Add URL to library</button>
      <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
      <div class="field"><label>Upload image to Drive via Apps Script</label><input id="mediaFile" type="file" accept="image/*"></div>
      <button class="btn secondary" id="uploadMedia">Upload to Google Drive</button>
      <div class="media-grid" style="margin-top:18px">${data.media.map((m,i)=>`<div class="media-card"><div>${m.url?`<img src="${safe(m.url)}" alt="${safe(m.alt||'')}">`:`<div class="media-thumb">Photo</div>`}</div><div><strong>${safe(m.alt||'Image')}</strong><br><button class="btn secondary small" data-copy="${safe(m.url||'')}">Copy URL</button> <button class="btn warn small" data-delmedia="${i}">Delete</button><br>${safe(m.url||'')}</div></div>`).join('')}</div>
    </div></section>`;
    $('#addMediaUrl').addEventListener('click',()=>{ const url=$('#mediaUrl').value.trim(); if(!url) return; data.media.push({url,alt:$('#mediaAlt').value.trim(),created:new Date().toISOString()}); persist(); render(); });
    $('#uploadMedia').addEventListener('click',uploadMedia);
    $('#editor').addEventListener('click',e=>{ const c=e.target.dataset.copy; if(c){ navigator.clipboard?.writeText(c); toast('URL copied'); } if(e.target.dataset.delmedia){ data.media.splice(Number(e.target.dataset.delmedia),1); persist(); render(); }});
  }

  function toBase64(file){ return new Promise((resolve,reject)=>{ const r=new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file); }); }

  async function uploadMedia(){
    const file=$('#mediaFile').files[0]; if(!file){ alert('Choose a file first.'); return; }
    if(!cfg.APPS_SCRIPT_URL){ alert('Set APPS_SCRIPT_URL in assets/js/config.js first.'); return; }
    const token = localStorage.getItem('cozumelAdminToken') || prompt('Admin token/password?'); if(!token) return;
    localStorage.setItem('cozumelAdminToken', token);
    const dataUrl=await toBase64(file);
    try{
      const res = await fetch(cfg.APPS_SCRIPT_URL, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({action:'uploadImage', token, filename:file.name, mimeType:file.type, dataUrl})});
      const json = await res.json();
      if(!json.ok) throw new Error(json.error || 'Upload failed');
      data.media.push({url:json.url,alt:file.name,created:new Date().toISOString()}); persist(); render(); toast('Uploaded');
    }catch(e){
      console.error(e);
      alert('Upload did not complete from this static page. Use the Apps Script-hosted admin or a same-origin server/proxy if your browser blocks cross-origin Apps Script POSTs.');
    }
  }

  function renderPreview(){
    $('#editor').innerHTML=`<section class="panel"><div class="panel-head"><h2>Preview</h2><a class="btn secondary small" href="index.html" target="_blank">Open in new tab</a></div><div class="panel-body"><iframe class="preview-frame" src="index.html"></iframe></div></section>`;
  }

  function renderHelp(){
    $('#editor').innerHTML=`<section class="panel"><div class="panel-head"><h2>Help / workflow</h2></div><div class="panel-body help">
      <div class="okbox"><strong>Best workflow right now:</strong> edit here, preview, export JSON, then commit <code>data/site-content.json</code> to GitHub. When you deploy the Apps Script CMS, use the publish button so the live site can read from Google Sheets.</div>
      <h3>What this admin can edit</h3><p>Pages, slugs, nav labels/order, publish state, featured state, summaries, SEO title/description, hero/background images, site-wide hero, alerts, quick facts, categories, photos, links, cards, paragraphs, headings, embeds, buttons, galleries, FAQs, checklists, and callouts.</p>
      <h3>Static GitHub limitation</h3><p>GitHub Pages is static. A browser-only admin cannot permanently change files for every visitor unless you either commit the exported JSON to GitHub or connect a backend such as Google Apps Script, Firebase, Supabase, or a real server.</p>
      <h3>Apps Script setup</h3><ol><li>Create a Google Sheet and a Drive folder for media.</li><li>Open Apps Script, paste the files from the <code>google-apps-script</code> folder.</li><li>Set script properties: <code>ADMIN_TOKEN</code>, <code>SHEET_ID</code>, <code>DRIVE_FOLDER_ID</code>.</li><li>Deploy as web app, access anyone with link.</li><li>Copy <code>assets/js/config.example.js</code> to <code>assets/js/config.js</code> and paste the web app URL.</li></ol>
      <h3>Block examples</h3><pre class="code">{"type":"paragraph","text":"Write text here."}
{"type":"image","src":"https://...","alt":"Cozumel beach","caption":"Optional caption"}
{"type":"button","label":"Book now","href":"https://..."}
{"type":"cards","title":"Beach clubs","cards":[{"title":"Example","text":"Description","href":"#/beaches-parks"}]}</pre>
    </div></section>`;
  }

  function exportJson(){
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='site-content.json'; a.click(); URL.revokeObjectURL(a.href); toast('Exported JSON');
  }

  function importJson(file){
    const r=new FileReader();
    r.onload=()=>{ try{ data=JSON.parse(r.result); selectedPageId=data.pages?.[0]?.id || null; persist(); render(); toast('Imported JSON'); }catch(e){ alert('Invalid JSON: '+e.message); } };
    r.readAsText(file);
  }

  async function publishToAppsScript(){
    if(!cfg.APPS_SCRIPT_URL){ alert('Set APPS_SCRIPT_URL in assets/js/config.js first.'); return; }
    const token = localStorage.getItem('cozumelAdminToken') || prompt('Admin token/password?'); if(!token) return;
    localStorage.setItem('cozumelAdminToken', token);
    try{
      const res = await fetch(cfg.APPS_SCRIPT_URL, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({action:'saveContent', token, content:data})});
      const json = await res.json();
      if(!json.ok) throw new Error(json.error || 'Save failed');
      setStatus('Published to Google Apps Script / Sheet.', 'ok'); toast('Published');
    }catch(e){
      console.error(e);
      setStatus('Publish blocked or failed. Use exported JSON or Apps Script-hosted admin if browser CORS blocks this request.', 'err');
      alert('Publish failed from static admin. Browser/App Script CORS can block direct POSTs. Use the Apps Script-hosted admin or export JSON and commit it.');
    }
  }

  function resetDraft(){
    if(!confirm('Clear browser draft and reload starter/static content?')) return;
    localStorage.removeItem('cozumelSiteDraft'); localStorage.removeItem('cozumelPreviewDraft'); location.reload();
  }

  function bindGlobal(){
    $('#newPage').addEventListener('click',addPage);
    $('#saveLocal').addEventListener('click',()=>{persist(); toast('Saved browser draft');});
    $('#exportJson').addEventListener('click',exportJson);
    $('#importFile').addEventListener('change',e=>{ if(e.target.files[0]) importJson(e.target.files[0]); e.target.value=''; });
    $('#publish').addEventListener('click',publishToAppsScript);
    $('#resetDraft').addEventListener('click',resetDraft);
  }

  async function boot(){ await loadData(); bindGlobal(); render(); }
  boot().catch(e=>{ console.error(e); document.body.innerHTML='<main style="padding:30px"><h1>Admin failed to load</h1><p>'+safe(e.message)+'</p></main>'; });
})();
