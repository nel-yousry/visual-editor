/* Pinaxel core: utilities, state, tree, history, persistence, assets, code generation */
(function(){
'use strict';
const A = window.A = {};
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
A.$ = $; A.$$ = $$;
A.uid = () => 'n' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
A.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
A.round = (v, d=2) => { const p = Math.pow(10, d); return Math.round(v * p) / p; };
A.esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
A.escAttr = s => A.esc(s).replace(/"/g,'&quot;');
A.clone = o => JSON.parse(JSON.stringify(o));
A.icon = (n, cls='') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

/* ---------- constants ---------- */
A.FONTS = [
  ['Inter, system-ui, sans-serif','Sans (system)'],['Arial, Helvetica, sans-serif','Arial'],['"Helvetica Neue", Helvetica, Arial, sans-serif','Helvetica'],
  ['Verdana, Geneva, sans-serif','Verdana'],['"Trebuchet MS", sans-serif','Trebuchet'],['Georgia, serif','Georgia'],
  ['"Times New Roman", Times, serif','Times'],['"Palatino Linotype", Palatino, serif','Palatino'],
  ['"Courier New", Courier, monospace','Courier'],['ui-monospace, Menlo, Consolas, monospace','Monospace'],['Impact, Haettenschweiler, sans-serif','Impact'],['"Comic Sans MS", cursive','Comic Sans'],
  ['Poppins, system-ui, sans-serif','Poppins (web)'],['Roboto, Arial, sans-serif','Roboto (web)'],['"Open Sans", Arial, sans-serif','Open Sans (web)'],
  ['Montserrat, Arial, sans-serif','Montserrat (web)'],['Lato, Arial, sans-serif','Lato (web)'],['"Playfair Display", Georgia, serif','Playfair Display (web)'],
  ['Merriweather, Georgia, serif','Merriweather (web)'],['Cairo, Tahoma, sans-serif','Cairo (web, Arabic)'],['Tajawal, Tahoma, sans-serif','Tajawal (web, Arabic)']
];
A.WEBFONTS = {Poppins:'Poppins:wght@300;400;500;600;700;800',Roboto:'Roboto:wght@300;400;500;700;900','Open Sans':'Open+Sans:wght@300;400;600;700;800',Montserrat:'Montserrat:wght@300;400;500;600;700;800',Lato:'Lato:wght@300;400;700;900','Playfair Display':'Playfair+Display:wght@400;500;600;700;800',Merriweather:'Merriweather:wght@300;400;700;900',Cairo:'Cairo:wght@300;400;600;700;800',Tajawal:'Tajawal:wght@300;400;500;700;800'};
A.TSTYLES = {heading:{fs:48,fw:'700',lh:1.1,ls:-1}, subheading:{fs:28,fw:'600',lh:1.25,ls:-0.3}, paragraph:{fs:16,fw:'400',lh:1.55,ls:0}, body:{fs:16,fw:'400',lh:1.4,ls:0}, small:{fs:13,fw:'400',lh:1.4,ls:0}, caption:{fs:12,fw:'500',lh:1.3,ls:0.3}};
A.fontUrl = function(){
  const used = new Set(); A.walk(A.state.root, n => { if(n.children || !A.TYPES[n.type].textual) return; const f = String(n.ff||'').split(',')[0].replace(/["']/g,'').trim(); if(A.WEBFONTS[f]) used.add(f); });
  if(!used.size) return '';
  return 'https://fonts.googleapis.com/css2?' + [...used].sort().map(f => 'family=' + A.WEBFONTS[f]).join('&') + '&display=swap';
};
/* ---- uploaded fonts: stored in the project (state.fonts = [{family, ext, src}]), so old projects simply have none ---- */
A.FONT_EXT = {woff2:'woff2', woff:'woff', ttf:'truetype', otf:'opentype'};
A.FONT_MAX = 1048576; A.FONT_TOTAL = 4194304; A.FONT_COUNT = 12;
A.cleanFonts = function(list){
  if(!Array.isArray(list)) return [];
  const out = [], seen = new Set(); let total = 0;
  for(const f of list){
    if(out.length >= A.FONT_COUNT) break;
    if(!f || typeof f !== 'object') continue;
    const ext = String(f.ext || ''), fam = String(f.family || ''), src = String(f.src || '');
    if(!A.FONT_EXT[ext] || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$/.test(fam) || seen.has(fam.toLowerCase())) continue;
    if(src.indexOf('data:font/' + ext + ';base64,') !== 0 || !/^[A-Za-z0-9+\/=]+$/.test(src.slice(src.indexOf(',') + 1))) continue;
    if(src.length > A.FONT_MAX * 1.4 || total + src.length > A.FONT_TOTAL * 1.4) continue;
    seen.add(fam.toLowerCase()); total += src.length; out.push({family:fam, ext, src});
  }
  return out;
};
A.fontFileName = f => f.family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + f.ext;
A.fontFamilyOf = ff => { const m = /^\s*"([^"]+)"/.exec(String(ff || '')); return m ? m[1] : ''; };
A.fontList = () => A.FONTS.concat(A.cleanFonts(A.state && A.state.fonts).map(f => ['"' + f.family + '", sans-serif', f.family + ' (uploaded)']));
/* @font-face rules for the export: files are referenced as fonts/<file>, embedded as data URIs wherever the output must be self-contained */
A.fontFaceCss = function(){
  const fs = A.cleanFonts(A.state && A.state.fonts); if(!fs.length) return '';
  return fs.map(f => '@font-face {\n  font-family: "' + f.family + '";\n  src: url(fonts/' + A.fontFileName(f) + ') format("' + A.FONT_EXT[f.ext] + '");\n  font-display: swap;\n}').join('\n\n') + '\n\n';
};
A.embedFonts = function(text){
  const fs = A.cleanFonts(A.state && A.state.fonts); if(!fs.length) return text;
  return text.replace(/url\(fonts\/([^)]+)\)/g, (m, file) => { const f = fs.find(x => A.fontFileName(x) === file); return f ? 'url(' + f.src + ')' : m; });
};
A.addFont = async function(file){
  const m = /\.(woff2|woff|ttf|otf)$/i.exec(file.name || ''); if(!m) throw new Error('Use a WOFF2, WOFF, TTF or OTF file');
  const ext = m[1].toLowerCase();
  if(!file.size) throw new Error('The font file is empty');
  if(file.size > A.FONT_MAX) throw new Error('The font is larger than 1 MB (' + (file.size / 1048576).toFixed(1) + ' MB). Use a WOFF2 version.');
  const cur = A.cleanFonts(A.state.fonts);
  if(cur.length >= A.FONT_COUNT) throw new Error('At most ' + A.FONT_COUNT + ' fonts per project');
  const buf = new Uint8Array(await file.arrayBuffer()); const tag = String.fromCharCode(...buf.slice(0, 4));
  const okMagic = tag === 'wOF2' ? ext === 'woff2' : tag === 'wOFF' ? ext === 'woff' : (tag === '\u0000\u0001\u0000\u0000' || tag === 'true') ? ext === 'ttf' : tag === 'OTTO' ? ext === 'otf' : false;
  if(!okMagic) throw new Error('That file is not a valid ' + ext.toUpperCase() + ' font');
  if(cur.reduce((n, f) => n + f.src.length, 0) / 1.4 + file.size > A.FONT_TOTAL) throw new Error('Fonts in this project would exceed 4 MB in total');
  let fam = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9 _-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 36) || 'Custom font';
  if(!/^[A-Za-z0-9]/.test(fam)) fam = 'F ' + fam; const taken = new Set([...cur.map(f => f.family.toLowerCase()), ...A.FONTS.map(f => f[1].toLowerCase())]);
  let nm = fam, i = 2; while(taken.has(nm.toLowerCase())) nm = fam.slice(0, 36) + ' ' + (i++);
  let b64 = ''; for(let k = 0; k < buf.length; k += 0x8000) b64 += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000));
  const rec = {family:nm, ext, src:'data:font/' + ext + ';base64,' + btoa(b64)};
  A.state.fonts = cur.concat([rec]); A.commit(); A.ensureFonts(); return rec;
};
A.removeFont = function(family){
  const cur = A.cleanFonts(A.state.fonts); const next = cur.filter(f => f.family !== family); if(next.length === cur.length) return false;
  if(next.length) A.state.fonts = next; else delete A.state.fonts; A.commit(); A.ensureFonts(); return true;
};
A.ensureFonts = function(){
  { let st = document.getElementById('uf-style'); const css = A.embedFonts(A.fontFaceCss()).replace(/<\/style/gi, '');
    if(!css){ if(st) st.remove(); } else { if(!st){ st = document.createElement('style'); st.id = 'uf-style'; document.head.appendChild(st); } if(st.textContent !== css) st.textContent = css; }
    if(A.syncFontOptions) A.syncFontOptions(); }
  const u = A.fontUrl(); let l = document.getElementById('gf-link');
  if(!u){ if(l) l.remove(); return; }
  if(!l){ l = document.createElement('link'); l.id = 'gf-link'; l.rel = 'stylesheet'; document.head.appendChild(l); }
  if(l.getAttribute('href') !== u) l.setAttribute('href', u);
};
A.safeHref = function(h){ h = String(h||'').trim(); if(!h) return ''; if(/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(h)) return h; if(/^[a-z][a-z0-9+.-]*:/i.test(h)) return null; return h; };
A.polyClip = function(n){ n = Math.max(3, Math.min(24, Math.round(n)||5)); const pts = []; for(let i=0;i<n;i++){ const a = 2*Math.PI*i/n; pts.push((Math.round((50+50*Math.sin(a))*10)/10)+'% '+(Math.round((50-50*Math.cos(a))*10)/10)+'%'); } return 'polygon(' + pts.join(', ') + ')'; };
A.tagOf = function(n){
  if(n.type === 'button') return n.href ? 'a' : 'button';
  if(n.type === 'heading') return n.ts === 'subheading' ? 'h3' : 'h2';
  if(n.type === 'text') return n.ts === 'heading' ? 'h2' : n.ts === 'subheading' ? 'h3' : n.ts === 'paragraph' ? 'p' : 'div';
  if(n.type === 'paragraph') return n.ts === 'heading' ? 'h2' : n.ts === 'subheading' ? 'h3' : 'p';
  return A.TYPES[n.type].tag;
};
A.PALETTE = ['#111111','#444444','#888888','#cccccc','#ffffff','#ef4444','#f97316','#f2b84b','#4fd18b','#14b8a6','#3b82f6','#7b8bff','#8b5cf6','#ec4899','#fef3c7','#e0e7ff'];
A.recent = (()=>{ try{ return JSON.parse(localStorage.getItem('atelier.recent')||'[]').slice(0,10); }catch(e){ return []; } })();
A.pushRecent = function(c){ c = String(c||'').trim(); if(!c || c === 'transparent') return; A.recent = [c, ...A.recent.filter(x => x.toLowerCase() !== c.toLowerCase())].slice(0, 10); try{ localStorage.setItem('atelier.recent', JSON.stringify(A.recent)); }catch(e){} };
A.SHAPES = {
  none:'', triangle:'polygon(50% 0%, 0% 100%, 100% 100%)', diamond:'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  hexagon:'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  star:'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  arrow:'polygon(0% 35%, 60% 35%, 60% 10%, 100% 50%, 60% 90%, 60% 65%, 0% 65%)'
};
A.TYPES = {
  text:{label:'Text',icon:'text',tag:'div',textual:true},
  heading:{label:'Heading',icon:'heading',tag:'h2',textual:true},
  paragraph:{label:'Paragraph',icon:'paragraph',tag:'p',textual:true},
  image:{label:'Image',icon:'image',tag:'img'},
  rect:{label:'Rectangle',icon:'rect',tag:'div'},
  circle:{label:'Circle',icon:'circle',tag:'div'},
  ellipse:{label:'Ellipse',icon:'circle',tag:'div'},
  polygon:{label:'Polygon',icon:'shape',tag:'div'},
  line:{label:'Line',icon:'line',tag:'div'},
  shape:{label:'Shape',icon:'shape',tag:'div'},
  button:{label:'Button',icon:'button',tag:'button',textual:true},
  frame:{label:'Frame',icon:'frame',tag:'div'},
  container:{label:'Container',icon:'container',tag:'div'},
  html:{label:'Custom HTML',icon:'html',tag:'div'},
  group:{label:'Group',icon:'group'}
};

/* ---------- node factory ---------- */
A.newNode = function(type, o={}){
  const n = {id:A.uid(), type, name:A.TYPES[type].label, visible:true, locked:false, x:0,y:0,w:160,h:100,rot:0,
    fill:'', opacity:1, bc:'#000000', bw:0, bs:'solid', br:0, sh:{x:0,y:0,b:0,c:'rgba(0,0,0,0.35)'}, blur:0, clip:'', ar:false};
  const textual = A.TYPES[type].textual;
  if(textual){ Object.assign(n,{text:'',ff:A.FONTS[0][0],fs:16,fw:'400',lh:1.4,ls:0,ta:'left',color:'#111111',td:'none',italic:false,tt:'none',va:'top',wrap:true,ts:'custom'}); }
  switch(type){
    case 'text': Object.assign(n,{w:220,h:34,text:'Text',ts:'body'}); break;
    case 'heading': Object.assign(n,{w:420,h:64,text:'Heading',ts:'heading',fs:48,fw:'700',lh:1.1,ls:-1}); break;
    case 'paragraph': Object.assign(n,{ts:'paragraph',w:360,h:96,text:'Write a paragraph. Double-click to edit the text directly on the canvas.',fs:16,color:'#444444',lh:1.55}); break;
    case 'button': Object.assign(n,{w:160,h:46,text:'Button',fill:'#111111',color:'#ffffff',fw:'600',fs:15,br:10,ta:'center',lh:1.2,va:'center',href:'',pad:12,hfill:'',hcolor:''}); break;
    case 'rect': Object.assign(n,{w:200,h:140,fill:'#7b8bff',br:0}); break;
    case 'circle': Object.assign(n,{w:160,h:160,fill:'#f2b84b'}); break;
    case 'ellipse': Object.assign(n,{w:220,h:140,fill:'#ff8a65'}); break;
    case 'polygon': Object.assign(n,{w:160,h:150,fill:'#a78bfa',sides:5}); break;
    case 'line': Object.assign(n,{w:240,h:3,fill:'#111111',br:2}); break;
    case 'shape': Object.assign(n,{w:160,h:150,fill:'#4fd18b',clip:A.SHAPES.triangle}); break;
    case 'frame': Object.assign(n,{kids:[],pad:0,ov:'visible',w:360,h:240,fill:'#f4f4f5',bc:'#d4d4d8',bw:1,br:12}); break;
    case 'container': Object.assign(n,{kids:[],pad:0,ov:'visible',w:320,h:200,fill:'rgba(123,139,255,0.08)',bc:'#7b8bff',bw:1,br:8}); break;
    case 'image': Object.assign(n,{w:320,h:220,src:'',fit:'cover',px:50,py:50,alt:'',ar:true}); break;
    case 'html': Object.assign(n,{w:260,h:120,html:'<div style="padding:16px;font-family:sans-serif">Custom <b>HTML</b> block</div>'}); break;
  }
  return Object.assign(n, o);
};
A.newGroup = (children, name) => ({id:A.uid(), type:'group', name:name||'Group', visible:true, locked:false, children});

/* ---------- state ---------- */
A.state = {name:'Untitled project', artboard:{w:1280,h:800,bg:'#ffffff',name:'Artboard'}, canvasBg:'', root:[]};
A.sel = [];
A.settings = {theme:'dark', grid:false, snap:false, guides:true, gridSize:8, lp:true, rp:true, railExp:false};
A.assets = [];   // {id,name,file,src,type,w,h}
A.tool = 'select';

/* ---------- tree helpers ---------- */
A.walk = function(nodes, fn, parent=null, path=[]){
  for(let i=0;i<nodes.length;i++){
    const n = nodes[i];
    if(fn(n, nodes, i, parent, path) === false) return false;
    const kk = n.children || n.kids; if(kk && A.walk(kk, fn, n, path.concat(n)) === false) return false;
  }
};
A.find = function(id){
  let r = null;
  A.walk(A.state.root, (n, arr, i, parent, path) => { if(n.id === id){ r = {node:n, arr, i, parent, path}; return false; } });
  return r;
};
/* Frames and containers own their children in n.kids (groups use n.children). Coordinates of every node stay in artboard space;
   canvas DOM and export nest kids inside the frame and convert to frame-relative CSS at render time. */
A.isCont = n => !!n && (n.type === 'frame' || n.type === 'container');
A.kidArr = n => n.children || n.kids || null;
A.canUngroup = n => !!n.children || (A.isCont(n) && !!n.kids && n.kids.length > 0);
A.subtree = function(n, out=[]){ if(n.children) n.children.forEach(c => A.subtree(c, out)); else { out.push(n); if(n.kids) n.kids.forEach(c => A.subtree(c, out)); } return out; };
A.hasKidsIn = tops => tops.some(t => A.subtree(t).some(x => x.kids && x.kids.length));
A.parentBox = path => { for(let i = path.length - 1; i >= 0; i--) if(A.isCont(path[i])) return path[i]; return null; };
A.originOf = P => P ? {x:P.x + (P.bw > 0 && P.bs !== 'none' ? P.bw : 0), y:P.y + (P.bw > 0 && P.bs !== 'none' ? P.bw : 0)} : {x:0, y:0};
A.dropTarget = function(cx, cy, excl){
  let hit = null;
  A.walk(A.state.root, (n, arr, i, parent, path) => {
    if(excl && (excl.has(n.id) || path.some(p => excl.has(p.id)))) return;
    if(!A.isCont(n) || n.visible === false || n.rot || path.some(p => p.visible === false || p.locked) || n.locked) return;
    if(cx >= n.x && cx <= n.x + n.w && cy >= n.y && cy <= n.y + n.h) hit = n;
  });
  return hit;
};
A.reparentMoved = function(tops){
  let changed = false;
  tops.forEach(t => {
    const f = A.find(t.id); if(!f || A.effLocked(f)) return;
    if(f.parent && !A.isCont(f.parent)) return; /* inside a group: keep */
    const ex = new Set(A.subtree(t).map(x => x.id)); ex.add(t.id);
    const bb = A.bbox([t]); if(!bb) return; const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
    const target = A.dropTarget(cx, cy, ex); const cur = f.parent && A.isCont(f.parent) ? f.parent : null;
    if((target || null) === cur) return;
    f.arr.splice(f.i, 1);
    if(target){ target.kids.push(t); } else { const pf = A.find(cur.id); pf.arr.splice(pf.i + 1, 0, t); }
    changed = true;
  });
  return changed;
};
A.leaves = function(n, out=[]){ if(n.children) n.children.forEach(c => A.leaves(c, out)); else out.push(n); return out; };
A.allLeaves = () => A.leaves({children:A.state.root});
A.countNodes = () => { let c = 0; A.walk(A.state.root, () => { c++; }); return c; };
/* top-level selection: drop ids whose ancestor is also selected */
A.topSel = function(){
  const set = new Set(A.sel); const out = [];
  A.sel.forEach(id => { const f = A.find(id); if(!f) return; if(!f.path.some(p => set.has(p.id))) out.push(f.node); });
  return out;
};
A.selLeaves = () => { const o = []; A.topSel().forEach(n => A.leaves(n, o)); return o; };
A.rotBounds = function(n){
  if(!n.rot) return {x:n.x, y:n.y, w:n.w, h:n.h};
  const r = n.rot * Math.PI/180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  const w = n.w*c + n.h*s, h = n.w*s + n.h*c, cx = n.x + n.w/2, cy = n.y + n.h/2;
  return {x:cx - w/2, y:cy - h/2, w, h};
};
A.bbox = function(nodes){
  let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity, any=false;
  nodes.forEach(nd => A.leaves(nd).forEach(l => { const b = A.rotBounds(l); any = true;
    x1=Math.min(x1,b.x); y1=Math.min(y1,b.y); x2=Math.max(x2,b.x+b.w); y2=Math.max(y2,b.y+b.h); }));
  return any ? {x:x1,y:y1,w:x2-x1,h:y2-y1} : null;
};
A.effVisible = f => f.node.visible !== false && !f.path.some(p => p.visible === false);
A.effLocked = f => f.node.locked || f.path.some(p => p.locked);
A.cloneNode = function(n, fresh=true){
  const c = A.clone(n);
  if(fresh) A.walk([c], x => { x.id = A.uid(); });
  return c;
};
A.translate = function(n, dx, dy){ A.subtree(n).forEach(l => { l.x += dx; l.y += dy; }); };
A.uniqueName = function(base){
  const names = new Set(); A.walk(A.state.root, n => names.add(n.name));
  if(!names.has(base)) return base;
  let i = 2; while(names.has(base + ' ' + i)) i++;
  return base + ' ' + i;
};

/* ---------- assets ---------- */
A.assetById = id => A.assets.find(a => a.id === id);
/* Canvas-only sanitising of custom HTML elements. The editor page holds the user's projects, so untrusted markup (imported JSON, pasted code) must never run here. Export keeps the author's HTML unchanged. */
A.canvasSafeHtml = function(html){
  let doc; try{ doc = new DOMParser().parseFromString('<!doctype html><body>' + html, 'text/html'); }catch(e){ return ''; }
  const bad = new Set(['SCRIPT','IFRAME','FRAME','FRAMESET','OBJECT','EMBED','APPLET','LINK','META','BASE','TEMPLATE','NOSCRIPT']);
  const urlAttrs = new Set(['href','src','action','formaction','xlink:href','data','poster','background','srcset','ping']);
  const walk = el => {
    Array.from(el.children).forEach(c => {
      if(bad.has(c.tagName.toUpperCase())){ c.remove(); return; }
      Array.from(c.attributes).forEach(at => {
        const nm = at.name.toLowerCase(), v = at.value.replace(/[\u0000-\u0020\u00a0]+/g, '').toLowerCase();
        if(nm.startsWith('on') || nm === 'srcdoc'){ c.removeAttribute(at.name); return; }
        if(urlAttrs.has(nm) && /^(javascript|vbscript|data:text\/html|data:application)/.test(v)) c.removeAttribute(at.name);
        else if(['values','to','from','by'].includes(nm) && /(^|;)(javascript|vbscript|data:text\/html)/.test(v)) c.removeAttribute(at.name); /* SVG animate/set targeting href */
      });
      walk(c);
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
};
A.safeImgSrc = function(u){ u = String(u||'').trim(); if(!u) return ''; if(/^(https?:|blob:|data:image\/|\/|\.\/|\.\.\/|assets\/)/i.test(u)) return u; if(/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; return u; };
A.resolveSrc = function(src){
  if(!src) return '';
  if(src.startsWith('asset:')){ const a = A.assetById(src.slice(6)); return a ? A.safeImgSrc(a.src) : ''; }
  return A.safeImgSrc(src);
};
A.usageMap = function(){
  const m = new Map(); const htmls = [];
  A.walk(A.state.root, n => { if(n.children) return; if(n.src && n.src.startsWith('asset:')){ const id = n.src.slice(6); m.set(id, (m.get(id)||0) + 1); } else if(n.type === 'html' && n.html) htmls.push(n.html); });
  if(htmls.length) A.assets.forEach(a => { const f = A.assetFile(a); htmls.forEach(h => { if(h.includes('assets/' + f)) m.set(a.id, (m.get(a.id)||0) + 1); }); });
  if(A.extRefs) A.extRefs.forEach((c, id) => m.set(id, (m.get(id) || 0) + c));
  return m;
};
A.assetUses = id => A.usageMap().get(id) || 0;
A.assetUsed = id => A.assetUses(id) > 0;
A.assetTrash = new Map();
A.assetUI = {q:'', type:'all', show:'all', sort:'added', view:'grid', folder:'all', sel:null, limit:120};
A.folders = (() => { try{ const f = JSON.parse(localStorage.getItem('atelier.assetfolders') || '[]'); return Array.isArray(f) ? f.filter(x => typeof x === 'string') : []; }catch(e){ return []; } })();
A.saveFolders = () => { try{ localStorage.setItem('atelier.assetfolders', JSON.stringify(A.folders)); }catch(e){} };
A.visibleAssets = () => A.assets.filter(a => !a.hidden);
A.assetExt = function(a){
  const t = String(a.type||'').toLowerCase(); if(t.includes('png')) return 'png'; if(t.includes('jpeg') || t.includes('jpg')) return 'jpg'; if(t.includes('svg')) return 'svg'; if(t.includes('webp')) return 'webp'; if(t.includes('gif')) return 'gif';
  const m = /^data:image\/([a-z+]+)/.exec(a.src||''); if(m) return m[1].replace('jpeg','jpg').replace('svg+xml','svg');
  const e = (/\.(png|jpe?g|svg|webp|gif)(\?|$)/i.exec(a.name||'') || [])[1]; return e ? e.toLowerCase().replace('jpeg','jpg') : 'img';
};
A.markUsed = id => { const a = A.assetById(id); if(a){ a.used = Date.now(); A.idb.put(a); } };
A.numName = function(base){ const names = new Set(); A.walk(A.state.root, n => names.add(n.name)); let i = 1; while(names.has(base + ' ' + i)) i++; return base + ' ' + i; };
A.uniqueAssetName = function(name){
  const names = new Set(A.assets.map(a => a.name.toLowerCase())); if(!names.has(name.toLowerCase())) return name;
  const m = /^(.*?)(\.[a-z0-9]+)?$/i.exec(name); let i = 2; while(names.has((m[1] + ' (' + i + ')' + (m[2]||'')).toLowerCase())) i++; return m[1] + ' (' + i + ')' + (m[2]||'');
};
A.sanitizeSvgText = function(txt){
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
  if(doc.querySelector('parsererror') || !doc.documentElement || doc.documentElement.localName.toLowerCase() !== 'svg') return null;
  const walk = el => { Array.from(el.children).forEach(c => { if(/^(script|foreignobject|iframe|object|embed|audio|video)$/i.test(c.localName)){ c.remove(); return; } walk(c); });
    Array.from(el.attributes).forEach(at => { const n = at.name.toLowerCase(), v = at.value.trim().toLowerCase(); if(n.startsWith('on') || ((n === 'href' || n === 'xlink:href' || n === 'src') && /^(javascript:|data:text\/html)/.test(v))) el.removeAttribute(at.name); }); };
  walk(doc.documentElement); return new XMLSerializer().serializeToString(doc.documentElement);
};
A.hashStr = async s => { try{ const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''); }catch(e){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16) + ':' + s.length; } };
A.makeThumb = (src, sz) => new Promise(res => {
  if(!/^data:image\/(png|jpeg|webp|gif)/.test(src) || (sz.w <= 200 && sz.h <= 200)) return res('');
  const i = new Image(); i.onload = () => { try{ const k = 200 / Math.max(i.naturalWidth, i.naturalHeight); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL(/^data:image\/jpeg/.test(src) ? 'image/jpeg' : 'image/png', 0.82)); }catch(e){ res(''); } };
  i.onerror = () => res(''); i.src = src;
});
A.srcThumb = function(src){ if(src && src.startsWith('asset:')){ const a = A.assetById(src.slice(6)); return a ? (a.thumb || a.src) : ''; } return src || ''; };
A.imgSizeStrict = src => new Promise(res => { const i = new Image(); i.onload = () => res({w:i.naturalWidth || 300, h:i.naturalHeight || 200}); i.onerror = () => res(null); i.src = src; });
A.MAXBYTES = 10 * 1024 * 1024;
A.insertAsset = function(a, at){
  const c = at || A.insertCenter(); const base = a.name.replace(/\.[^.]+$/, ''); const ab = A.state.artboard;
  const host = A.dropTarget(c.x, c.y, null); /* a frame under the insert point becomes the parent */
  let k = Math.min(1, 420 / a.w, 420 / a.h); const big = Math.max(a.w, a.h) * k; if(big < 64) k *= 64 / big; /* never insert a speck, never a giant */
  if(host) k = Math.min(k, host.w * 0.9 / a.w, host.h * 0.9 / a.h);
  const w = Math.max(8, Math.round(a.w * k)), h = Math.max(8, Math.round(a.h * k));
  let x = Math.round(c.x - w/2), y = Math.round(c.y - h/2);
  if(!at){ const b = host || {x:0, y:0, w:ab.w, h:ab.h}; x = Math.round(A.clamp(x, b.x, Math.max(b.x, b.x + b.w - w))); y = Math.round(A.clamp(y, b.y, Math.max(b.y, b.y + b.h - h))); } /* keep it inside the artboard / frame when placed by button or double-click */
  const n = A.addNode('image', x, y, w, h, {src:'asset:' + a.id, name:base, ar:true});
  A.markUsed(a.id); A.commit(); return n;
};
A.deleteAssets = async function(ids){
  for(const id of ids){ const a = A.assetById(id); if(!a) continue;
    if(A.assetUsed(id) || (A.revRefs && A.revRefs.has(id))){ a.hidden = true; await A.idb.put(a); }
    else { A.assets = A.assets.filter(x => x.id !== id); A.assetTrash.set(id, a); await A.idb.del(id); }
    if(A.assetUI.sel === id) A.assetUI.sel = null;
  }
  A.ui.renderAssets();
};
A.gcAssets = async function(){
  const use = A.usageMap();
  for(const a of A.assets.slice()) if(a.hidden && !use.get(a.id) && !(A.revRefs && A.revRefs.has(a.id))){ A.assets = A.assets.filter(x => x.id !== a.id); await A.idb.del(a.id); }
};
A.safeFile = function(name, id){
  let base = name.replace(/\.[a-z0-9]+$/i,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'image';
  let ext = (/\.(png|jpe?g|svg|webp)$/i.exec(name) || [])[1];
  return {base, ext: (ext||'png').toLowerCase().replace('jpeg','jpg')};
};
A.assetFile = function(a){
  if(a.file) return a.file;
  const {base, ext} = A.safeFile(a.name); let f = base + '.' + ext, i = 2;
  while(A.assets.some(o => o !== a && o.file === f)) f = base + '-' + (i++) + '.' + ext;
  return (a.file = f);
};
/* Asset records can come from an imported project file or from storage written by an older version. Keep only known fields with the right types. */
A.cleanAsset = function(a){
  if(!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1e10) ? v : undefined;
  if(typeof a.id !== 'string' || !/^[\w.-]{1,64}$/.test(a.id)) return null;
  const src = typeof a.src === 'string' ? A.safeImgSrc(a.src) : ''; if(!src) return null;
  const o = {id:a.id, name:str(a.name, 120) || 'image', src, type:/^[a-z]{1,12}$/.test(str(a.type, 12)) ? a.type : 'image', w:num(a.w) || 300, h:num(a.h) || 200};
  ['bytes', 'added', 'used'].forEach(k => { const v = num(a[k]); if(v !== undefined) o[k] = v; });
  if(typeof a.thumb === 'string'){ const t = A.safeImgSrc(a.thumb); if(t) o.thumb = t; }
  ['fav', 'hidden', 'volatile'].forEach(k => { if(a[k] === true) o[k] = true; });
  ['folder', 'tags'].forEach(k => { if(typeof a[k] === 'string' && a[k]) o[k] = a[k].slice(0, 120); });
  return o;
};
A.addAsset = async function(a){
  if(!a.added) a.added = Date.now();
  A.assets.push(a); A.assetFile(a); const r = await A.idb.put(a);
  if(r === null){ a.volatile = true; A.toast('Storage is full or unavailable. "' + a.name + '" is kept for this session only. Export the project JSON to keep it.', true); }
  return a;
};
A.removeAsset = async function(id){ A.assets = A.assets.filter(a => a.id !== id); await A.idb.del(id); };
A.readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
A.imgSize = src => new Promise(res => { const i = new Image(); i.onload = () => res({w:i.naturalWidth||300, h:i.naturalHeight||200}); i.onerror = () => res({w:300,h:200}); i.src = src; });
A.OKTYPES = ['image/png','image/jpeg','image/svg+xml','image/webp','image/gif'];
A.importFiles = async function(files){
  const out = [], errs = [], dups = []; let i = 0; const tick = () => new Promise(r => setTimeout(r, 0));
  for(const f of files){
    i++; A.ui && A.ui.assetProgress && A.ui.assetProgress(i, files.length, f.name); await tick();
    const ext = (/\.(png|jpe?g|svg|webp|gif)$/i.exec(f.name) || [])[1];
    if(!A.OKTYPES.includes(f.type) && !ext){ errs.push(f.name + ': unsupported type (use PNG, JPG, SVG, WebP or GIF)'); continue; }
    if(f.size === 0){ errs.push(f.name + ': the file is empty'); continue; }
    if(f.size > A.MAXBYTES){ errs.push(f.name + ': larger than 10 MB (' + (f.size/1048576).toFixed(1) + ' MB)'); continue; }
    try{
      const mime = A.OKTYPES.includes(f.type) ? f.type : ({png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', svg:'image/svg+xml', webp:'image/webp', gif:'image/gif'})[ext.toLowerCase()];
      let src;
      if(mime === 'image/svg+xml'){ const clean = A.sanitizeSvgText(await f.text()); if(!clean){ errs.push(f.name + ': not a valid SVG file'); continue; } src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(clean))); }
      else { src = await A.readFile(f); src = 'data:' + mime + ';base64' + src.slice(src.indexOf(',')); }
      const sz = await A.imgSizeStrict(src); if(!sz){ errs.push(f.name + ': the image is corrupted or cannot be decoded'); continue; }
      const hash = await A.hashStr(src); const dup = A.assets.find(a => a.hash === hash);
      if(dup){ if(dup.hidden){ dup.hidden = false; A.idb.put(dup); } dups.push(f.name); out.push(dup); continue; }
      const fo = A.assetUI.folder; const thumb = await A.makeThumb(src, sz);
      out.push(await A.addAsset({id:A.uid(), name:A.uniqueAssetName(f.name), src, type:mime, w:sz.w, h:sz.h, bytes:f.size, added:Date.now(), hash, thumb, folder: fo && fo !== 'all' ? fo : ''}));
    }catch(e){ errs.push(f.name + ': could not be read'); }
  }
  A.ui && A.ui.assetProgress && A.ui.assetProgress(0, 0);
  if(errs.length) A.toast(errs.slice(0, 3).join('. ') + (errs.length > 3 ? ' (+' + (errs.length - 3) + ' more)' : ''), true);
  if(dups.length) A.toast(dups.length === 1 ? dups[0] + ' is already in the library, reusing it' : dups.length + ' files were already in the library, reusing them');
  if(out.length) A.ui && A.ui.renderAssets();
  return out;
};

/* IndexedDB for assets */
A.idb = (function(){
  let db = null, ok = true; const mem = new Map();
  const open = () => new Promise(res => {
    if(db) return res(db);
    try{
      const rq = indexedDB.open('atelier-editor', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('assets', {keyPath:'id'});
      rq.onsuccess = () => { db = rq.result; res(db); };
      rq.onerror = rq.onblocked = () => { ok = false; res(null); };
    }catch(e){ ok = false; res(null); }
  });
  const tx = async (mode, fn) => { const d = await open(); if(!d) return null;
    return new Promise(res => { try{ const t = d.transaction('assets', mode); const r = fn(t.objectStore('assets')); t.oncomplete = () => res(r && r.result !== undefined ? r.result : true); t.onerror = t.onabort = () => res(null); }catch(e){ res(null); } }); };
  return {
    put: async a => { mem.set(a.id, a); return tx('readwrite', s => s.put(a)); },
    del: async id => { mem.delete(id); return tx('readwrite', s => s.delete(id)); },
    all: async () => { const r = await tx('readonly', s => s.getAll()); return Array.isArray(r) ? r : Array.from(mem.values()); },
    clear: async () => { mem.clear(); return tx('readwrite', s => s.clear()); },
    get ok(){ return ok; }
  };
})();

/* ---------- history ---------- */
A.hist = {stack:[], idx:-1, limit:120};
A.snapshot = () => JSON.stringify(A.state);
A.histReset = function(){ A.hist.stack = [A.snapshot()]; A.hist.idx = 0; };
A.commit = function(){
  const s = A.snapshot();
  if(s === A.hist.stack[A.hist.idx]){ A.refresh(); return; }
  A.hist.stack = A.hist.stack.slice(0, A.hist.idx + 1); A.hist.stack.push(s);
  if(A.hist.stack.length > A.hist.limit) A.hist.stack.shift();
  A.hist.idx = A.hist.stack.length - 1;
  A.dirty(); A.refresh();
};
A.undo = function(){ if(A.hist.idx > 0){ A.hist.idx--; A.loadSnap(); } };
A.redo = function(){ if(A.hist.idx < A.hist.stack.length - 1){ A.hist.idx++; A.loadSnap(); } };
A.loadSnap = function(){
  A.state = JSON.parse(A.hist.stack[A.hist.idx]); let restored = false;
  A.walk(A.state.root, n => { if(n.src && n.src.startsWith('asset:')){ const id = n.src.slice(6); if(!A.assetById(id) && A.assetTrash.has(id)){ const t = A.assetTrash.get(id); A.assetTrash.delete(id); A.assets.push(t); A.idb.put(t); restored = true; } } });
  if(restored && A.ui) A.ui.renderAssets();
  A.sel = A.sel.filter(id => A.find(id));
  A.dirty(); A.refresh(true);
};
A.canUndo = () => A.hist.idx > 0;
A.canRedo = () => A.hist.idx < A.hist.stack.length - 1;

/* ---------- persistence ---------- */
const KEY_S = 'atelier.settings.v1';
A.saveSettings = () => { try{ localStorage.setItem(KEY_S, JSON.stringify(A.settings)); }catch(e){} };
A.loadSettings = function(){ try{ const v = JSON.parse(localStorage.getItem(KEY_S) || 'null'); if(v) Object.assign(A.settings, v); }catch(e){} };
/* project storage, auto-save and recovery live in the "Phase 5" section further down */
A.dirty = function(){};
A.normalizeState = function(p){
  const base = {name:'Untitled project', artboard:{w:1280,h:800,bg:'#ffffff',name:'Artboard'}, canvasBg:'', root:[]};
  const st = Object.assign(base, p); st.artboard = Object.assign(base.artboard, p.artboard || {});
  const seenIds = new Set();
  const fix = nodes => nodes.forEach(n => {
    if(!n.id || seenIds.has(n.id)) n.id = A.uid(); seenIds.add(n.id);
    if(n.children){ fix(n.children); n.name = n.name||'Group'; n.visible = n.visible!==false; n.locked = !!n.locked; if(!n.id) n.id = A.uid(); return; }
    const d = A.newNode(A.TYPES[n.type] ? n.type : 'rect');
    Object.keys(d).forEach(k => { if(n[k] === undefined) n[k] = d[k]; });
    n.sh = Object.assign({x:0,y:0,b:0,c:'rgba(0,0,0,0.35)'}, n.sh||{});
    if(A.isCont(n)){ n.kids = Array.isArray(n.kids) ? n.kids : []; fix(n.kids); }
  });
  fix(st.root); return st;
};

/* Gradient fill: optional node.grad = {k:'linear'|'radial', a:angle 0-360, c1, c2}. Missing or invalid means the plain fill is used. */
A.gradOk = g => !!g && typeof g === 'object' && (g.k === 'linear' || g.k === 'radial') && typeof g.a === 'number' && isFinite(g.a) && typeof g.c1 === 'string' && typeof g.c2 === 'string' && /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+\s*(,\s*[\d.]+\s*){2,3}\)|transparent)$/i.test(g.c1.trim()) && /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+\s*(,\s*[\d.]+\s*){2,3}\)|transparent)$/i.test(g.c2.trim());
A.gradCss = g => !A.gradOk(g) ? '' : (g.k === 'radial' ? `radial-gradient(circle, ${g.c1.trim()}, ${g.c2.trim()})` : `linear-gradient(${A.round(((g.a % 360) + 360) % 360)}deg, ${g.c1.trim()}, ${g.c2.trim()})`);
/* Image filters: optional node.flt = {br, ct, sa, gs, sp, hu}: brightness, contrast, saturation (0-300 %), grayscale, sepia (0-100 %), hue rotate (-180..180 deg). Only values that differ from neutral are saved. The existing blur field is kept as is. */
A.FLT = {br:['brightness', '%', 0, 300, 100], ct:['contrast', '%', 0, 300, 100], sa:['saturate', '%', 0, 300, 100], gs:['grayscale', '%', 0, 100, 0], sp:['sepia', '%', 0, 100, 0], hu:['hue-rotate', 'deg', -180, 180, 0]};
A.cleanFlt = f => { if(!f || typeof f !== 'object' || Array.isArray(f)) return null; const o = {}; Object.keys(A.FLT).forEach(k => { const v = f[k], d = A.FLT[k]; if(typeof v === 'number' && isFinite(v)){ const c = Math.min(d[3], Math.max(d[2], v)); if(c !== d[4]) o[k] = Math.round(c * 10) / 10; } }); return Object.keys(o).length ? o : null; };
A.filterCss = n => { const parts = []; if(n.blur > 0) parts.push('blur(' + n.blur + 'px)'); const f = A.cleanFlt(n.flt); if(f) Object.keys(A.FLT).forEach(k => { if(f[k] !== undefined) parts.push(A.FLT[k][0] + '(' + f[k] + A.FLT[k][1] + ')'); }); return parts.join(' '); };
/* One shadow as CSS. Optional spread (e.s, px) and inset (e.i === true); without them the text is exactly what older versions wrote. */
A.shadowStr = e => (e.i === true ? 'inset ' : '') + `${e.x}px ${e.y}px ${e.b}px ` + ((typeof e.s === 'number' && isFinite(e.s) && e.s) ? e.s + 'px ' : '') + e.c;
/* Rich text spans: optional node.rt = [{s, e, b?, i?, u?, c?}] = character ranges over node.text (sorted, no overlap): bold, italic, underline, colour. No rt means plain text, exactly as before. */
A.cleanRt = (rt, len) => { if(!Array.isArray(rt)) return null; const out = []; let last = 0;
  rt.slice(0, 500).filter(r => r && typeof r === 'object').map(r => ({s:r.s, e:r.e, b:r.b, i:r.i, u:r.u, c:r.c})).filter(r => Number.isInteger(r.s) && Number.isInteger(r.e)).sort((a, b) => a.s - b.s).forEach(r => {
    const s0 = Math.max(r.s, last), e0 = Math.min(r.e, len); if(e0 <= s0) return; const o = {s:s0, e:e0};
    if(r.b === true) o.b = true; if(r.i === true) o.i = true; if(r.u === true) o.u = true; if(typeof r.c === 'string' && r.c && A.okColor(r.c)) o.c = r.c;
    if(Object.keys(o).length > 2){ out.push(o); last = e0; } });
  return out.length ? out : null; };
A.richHtml = n => { const t = String(n.text || ''), rt = A.cleanRt(n.rt, t.length); if(!rt) return A.esc(t); let o = '', p = 0;
  rt.forEach(r => { o += A.esc(t.slice(p, r.s)); const st = (r.b ? 'font-weight:700;' : '') + (r.i ? 'font-style:italic;' : '') + (r.u ? 'text-decoration:underline;' : '') + (r.c ? 'color:' + r.c + ';' : ''); o += '<span style="' + A.escAttr(st) + '">' + A.esc(t.slice(r.s, r.e)) + '</span>'; p = r.e; });
  return o + A.esc(t.slice(p)); };
/* After the text of a node changed from oldT to newT, move its ranges: keep what is before the edit, shift what is after, stretch what contains it. */
A.shiftRt = (n, oldT, newT) => { if(!Array.isArray(n.rt)) return; oldT = String(oldT || ''); newT = String(newT || ''); if(oldT === newT) return;
  let p = 0; const ml = Math.min(oldT.length, newT.length); while(p < ml && oldT[p] === newT[p]) p++;
  let q = 0; while(q < ml - p && oldT[oldT.length - 1 - q] === newT[newT.length - 1 - q]) q++;
  const oldEnd = oldT.length - q, d = newT.length - oldT.length, newEnd = newT.length - q;
  const ms = x => x <= p ? x : x >= oldEnd ? x + d : p, me = x => x <= p ? x : x >= oldEnd ? x + d : newEnd;
  const r2 = n.rt.map(r => Object.assign({}, r, {s:ms(r.s), e:me(r.e)})).filter(r => r.e > r.s); const c = A.cleanRt(r2, newT.length); if(c) n.rt = c; else delete n.rt; };
/* ---------- CSS generation (single source for canvas + export) ---------- */
/* Auto layout (stage 2): optional frame/container field lay = {m:'flex', dir:'row'|'column', gap, ai, jc}. Without it nothing changes. With it the frame is a real CSS flex
   container (canvas and export use the same CSS) and its children are laid out by the browser: they lose left/top and keep their own width/height. */
A.cleanLay = l => { if(!l || typeof l !== 'object' || Array.isArray(l) || l.m !== 'flex') return null; const g = +l.gap;
  return {m:'flex', dir:l.dir === 'column' ? 'column' : 'row', gap:isFinite(g) ? Math.min(400, Math.max(0, Math.round(g))) : 0,
    ai:['start', 'center', 'end', 'stretch'].includes(l.ai) ? l.ai : 'start', jc:['start', 'center', 'end', 'between'].includes(l.jc) ? l.jc : 'start'}; };
A.layOf = n => (A.isCont(n) ? A.cleanLay(n.lay) : null);
A.layCss = (n, par, p) => { const l = A.layOf(n);
  if(l){ p['display'] = 'flex'; p['flex-direction'] = l.dir; if(l.gap) p['gap'] = l.gap + 'px'; p['align-items'] = l.ai === 'start' ? 'flex-start' : l.ai === 'end' ? 'flex-end' : l.ai; p['justify-content'] = l.jc === 'start' ? 'flex-start' : l.jc === 'end' ? 'flex-end' : l.jc === 'between' ? 'space-between' : 'center'; }
  if(par && A.layOf(par)){ delete p['left']; delete p['top']; p['position'] = 'relative'; p['flex'] = 'none'; }
  return p; };
A.cssProps = function(n, par){
  const p = {}; const og = A.originOf(par);
  p['position'] = 'absolute'; p['left'] = A.round(n.x - og.x) + 'px'; p['top'] = A.round(n.y - og.y) + 'px';
  p['width'] = A.round(n.w) + 'px'; p['height'] = A.round(n.h) + 'px';
  if(n.rot) p['transform'] = 'rotate(' + A.round(n.rot) + 'deg)';
  if(n.fill) p['background'] = n.fill;
  { const g = A.gradCss(n.grad); if(g) p['background'] = g; }
  if(n.opacity !== 1) p['opacity'] = n.opacity;
  if(n.bw > 0 && n.type !== 'line' && n.bs !== 'none') p['border'] = n.bw + 'px ' + (['dashed','dotted','double'].includes(n.bs) ? n.bs : 'solid') + ' ' + n.bc; else p['border'] = '0';
  if(n.type === 'line' && (n.bs === 'dashed' || n.bs === 'dotted') && n.fill){ const d = n.bs === 'dashed' ? 10 : 4, g = n.bs === 'dashed' ? 6 : 6; p['background'] = `repeating-linear-gradient(90deg, ${n.fill} 0 ${d}px, transparent ${d}px ${d+g}px)`; }
  if(n.type === 'circle' || n.type === 'ellipse') p['border-radius'] = '50%'; else if(n.br > 0) p['border-radius'] = n.br + 'px';
  const s = n.sh, shl = []; if(s && (s.b || s.x || s.y || (s.s && isFinite(s.s)))) shl.push(A.shadowStr(s));
  if(Array.isArray(n.shx)) n.shx.forEach(e => { if(e && (e.b || e.x || e.y || (e.s && isFinite(e.s)))) shl.push(A.shadowStr(e)); });
  if(shl.length) p['box-shadow'] = shl.join(', ');
  { const f = A.filterCss(n); if(f) p['filter'] = f; }
  if(n.type === 'polygon') p['clip-path'] = A.polyClip(n.sides); else if(n.clip) p['clip-path'] = n.clip;
  if(A.TYPES[n.type].textual){
    p['font-family'] = n.ff; p['font-size'] = n.fs + 'px'; p['font-weight'] = n.fw; p['line-height'] = String(n.lh);
    p['letter-spacing'] = n.ls + 'px'; p['text-align'] = n.ta; p['color'] = n.color;
    p['text-decoration'] = n.td || 'none'; if(n.italic) p['font-style'] = 'italic';
    p['white-space'] = n.wrap === false ? 'pre' : 'pre-wrap'; p['word-break'] = n.wrap === false ? 'normal' : 'break-word';
    if(n.tt && n.tt !== 'none') p['text-transform'] = n.tt;
    if(n.type !== 'button' && n.va && n.va !== 'top'){ p['display'] = 'flex'; p['flex-direction'] = 'column'; p['justify-content'] = n.va === 'bottom' ? 'flex-end' : 'center'; }
    if(n.type === 'button'){ p['display'] = 'flex'; p['align-items'] = n.va === 'top' ? 'flex-start' : n.va === 'bottom' ? 'flex-end' : 'center'; p['text-decoration'] = n.td || 'none'; p['box-sizing'] = 'border-box';
      p['justify-content'] = n.ta === 'left' ? 'flex-start' : n.ta === 'right' ? 'flex-end' : 'center';
      p['cursor'] = 'pointer'; p['padding'] = '0 ' + (n.pad ?? 12) + 'px'; p['overflow'] = 'hidden'; }
  }
  if(n.type === 'image'){ p['object-fit'] = n.fit || 'cover'; p['object-position'] = `${n.px ?? 50}% ${n.py ?? 50}%`; p['display'] = 'block'; }
  if(n.type === 'html'){ p['overflow'] = 'hidden'; }
  if(n.type === 'frame' || n.type === 'container'){ if(n.pad) p['padding'] = n.pad + 'px'; if(n.ov === 'hidden') p['overflow'] = 'hidden'; }
  return p;
};
A.cssText = (props, ind='  ') => Object.keys(props).map(k => `${ind}${k}: ${props[k]};`).join('\n');
A.classOf = n => 'e-' + n.id;

A.exportParts = function(opts={}){
  const st = A.state, ab = st.artboard;
  let html = '', css = '';
  const lines = [];
  const stack = [];
  A.walk(st.root, (n, arr, i, parent, path) => {
    if(n.children) return;
    const pids = new Set(path.map(p => p.id)); while(stack.length && !pids.has(stack[stack.length - 1].id)){ lines.push('    </' + stack.pop().tag + '>'); }
    const T = A.TYPES[n.type], cls = 'el ' + A.classOf(n);
    const groups = path.filter(g => g.children).map(g => g.id + ':' + encodeURIComponent(g.name)).join('|');
    let attrs = ` class="${cls}" data-type="${n.type}" data-id="${n.id}" data-name="${A.escAttr(n.name)}"`;
    if(n.locked || path.some(p => p.locked)) attrs += ' data-locked="true"';
    if(groups) attrs += ` data-groups="${A.escAttr(groups)}"`;
    /* data-grs: each ancestor group's own per-breakpoint shift/hide ("gid~tablet.dx=30;mobile.hid=1|gid2~..."), so a code round trip can
       give the group its override back instead of baking it into every child. Old files without it import exactly as before. */
    { const grs = path.filter(g => g.children && g.rs).map(g => { const parts = []; ['tablet', 'mobile'].forEach(bp => { const o = g.rs[bp]; if(!o) return; ['dx', 'dy'].forEach(k => { if(typeof o[k] === 'number' && isFinite(o[k])) parts.push(bp + '.' + k + '=' + o[k]); }); if(typeof o.hid === 'boolean') parts.push(bp + '.hid=' + (o.hid ? 1 : 0)); }); return parts.length ? g.id + '~' + parts.join(';') : ''; }).filter(Boolean).join('|');
      if(grs) attrs += ` data-grs="${A.escAttr(grs)}"`; }
    if(n.visible === false || path.some(p => p.visible === false)) attrs += ' hidden';
    let tag = A.tagOf(n), inner = '';
    if(n.type === 'image'){
      let src = n.src || '';
      if(src.startsWith('asset:')){ const a = A.assetById(src.slice(6)); src = a ? (a.src.startsWith('data:') ? 'assets/' + A.assetFile(a) : a.src) : ''; }
      src = A.safeImgSrc(src);
      lines.push(`    <img${attrs} src="${A.escAttr(src)}" alt="${A.escAttr(n.alt || n.name)}">`); return;
    }
    if(T.textual) inner = A.richHtml(n);
    else if(n.type === 'html') inner = n.html || '';
    if(n.type === 'button'){ if(n.href){ const h = A.safeHref(n.href); attrs += ` href="${A.escAttr(h || '#')}"`; if(/^https?:/i.test(h||'')) attrs += ' rel="noopener"'; } else attrs += ' type="button"'; if(n.hfill) attrs += ` data-hfill="${A.escAttr(n.hfill)}"`; if(n.hcolor) attrs += ` data-hcolor="${A.escAttr(n.hcolor)}"`; }
    if(n.type === 'polygon') attrs += ` data-sides="${n.sides}"`;
    if(T.textual && n.ts && n.ts !== 'custom') attrs += ` data-ts="${n.ts}"`;
    if(A.isCont(n)){ lines.push(`    <${tag}${attrs}>`); stack.push({id:n.id, tag}); return; }
    lines.push(`    <${tag}${attrs}>${inner}</${tag}>`);
  });
  while(stack.length) lines.push('    </' + stack.pop().tag + '>');
  html = `  <div class="artboard" id="artboard" data-name="${A.escAttr(ab.name||'Artboard')}">\n${lines.join('\n')}\n  </div>`;
  const rules = [];
  A.walk(st.root, (n, arr, i, parent, path) => { if(n.children) return; rules.push(`.${A.classOf(n)} {\n${A.cssText(A.cssProps(n, A.parentBox(path)))}\n}`);
    if(n.type === 'button' && (n.hfill || n.hcolor)){ const hp = {}; if(n.hfill) hp.background = n.hfill; if(n.hcolor) hp.color = n.hcolor; rules.push(`.${A.classOf(n)}:hover {\n${A.cssText(hp)}\n}`); } });
  css = A.fontFaceCss() + `*, *::before, *::after { box-sizing: border-box; }\n\nbody {\n  margin: 0;\n  min-height: 100vh;\n  background: ${ab.bg};\n}\n\n.artboard {\n  position: relative;\n  margin: 0 auto;\n  flex: none;\n  width: ${ab.w}px;\n  height: ${ab.h}px;\n  background: ${ab.bg};\n  overflow: hidden;\n}\n\n.el {\n  margin: 0;\n}\n\n.el[hidden] {\n  display: none !important;\n}\n\n` + rules.join('\n\n') + '\n';
  return {html, css};
};
A.fullDoc = function(body, css, mode){
  const fu = A.fontUrl();
  const head = `<meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${A.esc(A.state.name)}</title>\n` + (fu ? `  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link rel="stylesheet" href="${fu}">\n` : '');
  if(mode === 'linked') return `<!doctype html>\n<html lang="en">\n<head>\n  ${head}  <link rel="stylesheet" href="styles.css">\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
  const indented = css.split('\n').map(l => l ? '    ' + l : l).join('\n');
  return `<!doctype html>\n<html lang="en">\n<head>\n  ${head}  <style>\n${indented}  </style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
};
A.embedAssets = function(html){
  html = A.embedFonts(html);
  return html.replace(/src="assets\/([^"]+)"/g, (m, f) => { const a = A.assets.find(x => A.assetFile(x) === f); return a ? `src="${a.src}"` : m; });
};
A.standaloneHTML = function(){ const p = A.exportParts(); return A.embedAssets(A.fullDoc(p.html, p.css, 'inline')); };
/* ---- HTML snippet for pasting into a page builder (WordPress "Custom HTML" block and similar) ----
   One block, no <html>/<body>. Every CSS selector is prefixed with a wrapper class so nothing leaks into the host theme, and the exporter's
   page-level rules (body, html) are left out. Fonts keep their <link>. The normal exports are unchanged. */
A.scopeCss = function(css, scope){
  let out = '', i = 0, segStart = 0; const stack = [];
  const prefix = head => head.split(',').map(x => x.trim()).filter(Boolean).map(x => {
    if(x === 'html' || x === 'body' || x === ':root') return null;
    return scope + ' ' + x; }).filter(Boolean).join(', ');
  const skipDepth = []; /* depth markers of dropped rules */
  while(i < css.length){
    const c = css[i];
    if(c === '/' && css[i + 1] === '*'){ const e = css.indexOf('*/', i + 2); const end = e < 0 ? css.length : e + 2; if(!skipDepth.length) out += css.slice(segStart, i) + css.slice(i, end); segStart = end; i = end; continue; }
    if(c === '{'){
      const head = css.slice(segStart, i).trim(); const lead = css.slice(segStart, i).match(/^\s*/)[0];
      if(/^@(media|supports)/i.test(head)){ if(!skipDepth.length) out += lead + head + ' {'; stack.push('m'); }
      else if(head.startsWith('@')){ if(!skipDepth.length) out += lead + head + ' {'; stack.push('a'); }
      else { const p = prefix(head); if(p){ if(!skipDepth.length) out += lead + p + ' {'; stack.push('r'); } else { skipDepth.push(stack.length); stack.push('x'); } }
      i++; segStart = i; continue; }
    if(c === '}'){ const k = stack.pop(); if(k === 'x'){ skipDepth.pop(); out += ''; } else out += css.slice(segStart, i) + '}'; i++; segStart = i; continue; }
    i++;
  }
  return out.replace(/\n{3,}/g, '\n\n');
};
A.wpSnippet = function(){
  const p = A.exportParts(); const scope = '.pnx-' + (A.slug().slice(0, 24).replace(/^-+|-+$/g, '') || 'design');
  const fu = A.fontUrl();
  /* the wrapper resets inherited theme styles (font, colour, line-height) so the design looks as it does standalone; padding:0 on .el undoes theme rules like div { padding } and comes before the per-element rules so those still win */
  const css = scope + ' {\n  all: initial;\n  display: block;\n  max-width: 100%;\n  overflow-x: auto;\n}\n\n' + scope + ' .el {\n  padding: 0;\n}\n\n' + A.scopeCss(p.css, scope);
  const body = p.html.replace(/ id="artboard"/, '');
  const html = '<!-- ' + A.esc(A.state.name).replace(/--/g, '- -') + ': made with Pinaxel -->\n' + (fu ? '<link rel="stylesheet" href="' + A.escAttr(fu) + '">\n' : '') + '<style>\n' + css.replace(/^\s+/, '') + '</style>\n<div class="' + scope.slice(1) + '">\n' + body + '\n</div>\n';
  return A.embedAssets(html);
};

A.download = function(name, data, mime){
  const blob = data instanceof Blob ? data : new Blob([data], {type: mime || 'text/plain'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
A.slug = () => (A.state.name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';

/* store-only ZIP writer */
A.makeZip = function(files){
  const enc = new TextEncoder(); const crcT = (() => { const t = []; for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320 ^ (c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
  const crc = b => { let c = ~0; for(let i=0;i<b.length;i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const parts = [], central = []; let off = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = f.data, c = crc(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(8,0,true);
    h.setUint32(14,c,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,name.length,true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true);
    ch.setUint32(16,c,true); ch.setUint32(20,data.length,true); ch.setUint32(24,data.length,true); ch.setUint16(28,name.length,true); ch.setUint32(42,off,true);
    central.push(new Uint8Array(ch.buffer), name); off += 30 + name.length + data.length;
  });
  const csize = central.reduce((s,x) => s + x.length, 0);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true);
  end.setUint32(12,csize,true); end.setUint32(16,off,true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {type:'application/zip'});
};
A.dataUrlBytes = function(src){
  const i = src.indexOf(','), meta = src.slice(0,i), body = src.slice(i+1);
  if(/;base64/.test(meta)){ const bin = atob(body); const u = new Uint8Array(bin.length); for(let k=0;k<bin.length;k++) u[k]=bin.charCodeAt(k); return u; }
  return new TextEncoder().encode(decodeURIComponent(body));
};
})();
/* Pinaxel canvas: rendering, selection overlay, pointer interactions, element operations */
(function(){
'use strict';
const A = window.A, $ = A.$;
const viewport = $('#viewport'), world = $('#world'), artboard = $('#artboard'), overlay = $('#overlay');
A.view = {zoom:1, x:0, y:0};
const domMap = new Map();

/* ---------- view ---------- */
A.applyView = function(){
  const v = A.view;
  world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.zoom})`;
  world.style.setProperty('--z', 1 / v.zoom);
  $('#btn-zoom').textContent = Math.round(v.zoom * 100) + '%';
};
A.setZoom = function(z, cx, cy){
  const r = viewport.getBoundingClientRect();
  if(cx === undefined){ cx = r.width / 2; cy = r.height / 2; }
  z = A.clamp(z, 0.1, 4); const v = A.view;
  const wx = (cx - v.x) / v.zoom, wy = (cy - v.y) / v.zoom;
  v.zoom = z; v.x = cx - wx * z; v.y = cy - wy * z; A.applyView();
};
A.fit = function(){
  const r = viewport.getBoundingClientRect(), ab = A.state.artboard, pad = r.width < 600 ? 24 : 70;
  const z = A.clamp(Math.min((r.width - pad*2) / ab.w, (r.height - pad*2 - 40) / ab.h), 0.1, 2);
  A.view.zoom = z; A.view.x = (r.width - ab.w * z) / 2; A.view.y = (r.height - ab.h * z) / 2 - 10; A.applyView();
};
A.zoomRect = function(r, maxZ){
  const vr = viewport.getBoundingClientRect(), pad = vr.width < 600 ? 24 : 70;
  const z = A.clamp(Math.min((vr.width - pad*2) / Math.max(r.w, 1), (vr.height - pad*2 - 40) / Math.max(r.h, 1)), 0.1, maxZ || 4);
  A.view.zoom = z; A.view.x = (vr.width - r.w * z) / 2 - r.x * z; A.view.y = (vr.height - r.h * z) / 2 - r.y * z; A.applyView();
};
A.fitScreen = function(){
  const ab = A.state.artboard, c = A.bbox(A.state.root); let r = {x:0, y:0, w:ab.w, h:ab.h};
  if(c){ const x1 = Math.min(0, c.x), y1 = Math.min(0, c.y), x2 = Math.max(ab.w, c.x + c.w), y2 = Math.max(ab.h, c.y + c.h); r = {x:x1, y:y1, w:x2 - x1, h:y2 - y1}; }
  A.zoomRect(r, 2);
};
A.zoomToSel = function(){
  const t = A.topSel(); const bb = t.length ? A.bbox(t) : null;
  if(!bb){ A.ui.toast('Select something to zoom to'); return; }
  A.zoomRect(bb, 4);
};
A.toWorld = function(cx, cy){
  const r = viewport.getBoundingClientRect(), v = A.view;
  return {x: (cx - r.left - v.x) / v.zoom, y: (cy - r.top - v.y) / v.zoom};
};

/* ---------- element rendering ---------- */
function makeDom(n){
  const T = A.TYPES[n.type];
  const tag = n.type === 'button' ? 'div' : T.tag;
  const d = document.createElement(tag);
  d.dataset.id = n.id; d.className = 'el ' + A.classOf(n);
  if(n.type === 'image'){ d.draggable = false; d.addEventListener('error', () => { d.classList.add('broken'); }); d.addEventListener('load', () => d.classList.remove('broken')); }
  if(n.type === 'button') d.setAttribute('role', 'button');
  return d;
}
function applyDom(d, n, f){
  const props = A.cssProps(n, A.parentBox(f.path));
  if(n.type === 'button'){ /* canvas uses div; keep button look */ }
  let css = A.cssText(props, '');
  css = Object.keys(props).map(k => k + ':' + props[k]).join(';');
  if(A.effLocked(f)) d.classList.add('el-lock'); else d.classList.remove('el-lock');
  d.style.cssText = css + (A.effVisible(f) ? '' : ';display:none');
  d.setAttribute('aria-label', n.name);
  if(n.type === 'image'){
    const s = A.resolveSrc(n.src);
    if(!s){ d.classList.add('broken'); d.removeAttribute('src'); }
    else if(d.getAttribute('src') !== s){ d.setAttribute('src', s); }
  } else if(A.TYPES[n.type].textual){
    if(d.contentEditable !== 'true'){ const rk = A.cleanRt(n.rt, String(n.text || '').length) ? n.text + '\u0001' + JSON.stringify(n.rt) : '';
      if(rk){ if(d._rk !== rk){ d.innerHTML = A.richHtml(n); d._rk = rk; } } else { if(d._rk){ d.textContent = n.text; d._rk = ''; } else if(d.textContent !== n.text) d.textContent = n.text; } }
  } else if(n.type === 'html'){
    if(d._html !== n.html){ d.innerHTML = A.canvasSafeHtml(n.html || ''); d._html = n.html; }
  }
}
A.renderCanvas = function(){ A.ensureFonts();
  const ab = A.state.artboard;
  artboard.style.width = ab.w + 'px'; artboard.style.height = ab.h + 'px'; artboard.style.background = ab.bg;
  $('#artboard-label').textContent = (ab.name || 'Artboard') + ' · ' + ab.w + ' × ' + ab.h;
  $('#stage').style.background = A.state.canvasBg || '';
  const gs = A.settings.gridSize;
  const g = $('#grid-overlay'); g.classList.toggle('on', A.settings.grid); g.style.backgroundSize = gs + 'px ' + gs + 'px';
  const seen = new Set();
  const level = (nodes, path, parentDom, start) => { let idx = start;
    nodes.forEach(n => {
      if(n.children){ idx = level(n.children, path.concat(n), parentDom, idx); return; }
      seen.add(n.id);
      let d = domMap.get(n.id);
      if(!d){ d = makeDom(n); domMap.set(n.id, d); }
      if(d.dataset.type !== n.type){ const nd = makeDom(n); while(d.firstChild) nd.appendChild(d.firstChild); d.replaceWith(nd); d = nd; domMap.set(n.id, d); }
      d.dataset.type = n.type;
      applyDom(d, n, {node:n, path});
      const ref = parentDom.children[idx];
      if(ref !== d) parentDom.insertBefore(d, ref || null);
      idx++;
      if(n.kids) level(n.kids, path.concat(n), d, 0);
    });
    return idx; };
  level(A.state.root, [], artboard, 1); /* artboard child 0 is the grid overlay */
  domMap.forEach((d, id) => { if(!seen.has(id)){ d.remove(); domMap.delete(id); } });
  $('#empty-hint').classList.toggle('on', seen.size === 0);
};
A.domOf = id => domMap.get(id);

/* ---------- overlay ---------- */
const HANDLES = [['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]];
function box(x, y, w, h, rot, cls){
  const b = document.createElement('div'); b.className = 'sel-box ' + (cls || '');
  b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;` + (rot ? `transform:rotate(${rot}deg)` : '');
  overlay.appendChild(b); return b;
}
A.renderOverlay = function(){
  overlay.innerHTML = '';
  if(A.drawGhost){ const g = A.drawGhost; box(g.x, g.y, g.w, g.h, 0, 'ghost'); }
  if(A.guides){
    A.guides.lines.forEach(l => { const d = document.createElement('div'); d.className = 'guide ' + l.axis;
      d.style.cssText = l.axis === 'v' ? `left:${l.pos}px;top:${l.a}px;height:${l.b - l.a}px` : `top:${l.pos}px;left:${l.a}px;width:${l.b - l.a}px`; overlay.appendChild(d); });
    A.guides.gaps.forEach(g => { const d = document.createElement('div'); d.className = 'gap ' + g.axis;
      d.style.cssText = g.axis === 'h' ? `left:${g.x}px;top:${g.y}px;width:${g.len}px` : `left:${g.x}px;top:${g.y}px;height:${g.len}px`;
      const t = document.createElement('span'); t.textContent = Math.round(g.len); d.appendChild(t); overlay.appendChild(d); });
  }
  const tops = A.topSel(); if(!tops.length || A.editing) return;
  const leaves = A.selLeaves();
  const locked = tops.every(n => { const f = A.find(n.id); return A.effLocked(f); });
  const single = leaves.length === 1 && tops.length === 1 && !tops[0].children;
  let b;
  if(single){
    const n = leaves[0]; b = box(n.x, n.y, n.w, n.h, n.rot, locked ? 'lockedbox' : '');
  } else {
    leaves.forEach(l => box(l.x, l.y, l.w, l.h, l.rot, 'thin'));
    const bb = A.bbox(tops); if(!bb) return; b = box(bb.x, bb.y, bb.w, bb.h, 0, locked ? 'lockedbox' : '');
  }
  const tag = document.createElement('div'); tag.className = 'size-tag';
  const sz = single ? leaves[0] : A.bbox(tops); tag.textContent = A.rotTag != null ? Math.round(A.rotTag) + '°' : Math.round(sz.w) + ' × ' + Math.round(sz.h);
  b.appendChild(tag);
  if(locked) return;
  HANDLES.forEach(([k, fx, fy]) => { const h = document.createElement('div'); h.className = 'hnd'; h.dataset.h = k; h.style.left = fx*100 + '%'; h.style.top = fy*100 + '%'; b.appendChild(h); });
  {
    const l = document.createElement('div'); l.className = 'rot-line'; l.style.cssText = 'top:calc(var(--z)*-26px);height:calc(var(--z)*26px)'; b.appendChild(l);
    const h = document.createElement('div'); h.className = 'hnd rot'; h.dataset.h = 'rot'; h.style.left = '50%'; h.style.top = 'calc(var(--z)*-26px)'; b.appendChild(h);
  }
};

/* ---------- refresh ---------- */
let liveRaf = 0;
A.live = function(){ if(liveRaf) return; liveRaf = requestAnimationFrame(() => { liveRaf = 0; A.renderCanvas(); A.renderOverlay(); A.ui.renderInspector(); A.ui.renderFloat(); }); };
{ const rc0 = A.renderCanvas; A.renderCanvas = function(){ const r = rc0.apply(this, arguments);
    /* children of a layout frame: read the browser's real positions back into x/y so selection boxes, alignment and snapping see where they are drawn */
    A.walk(A.state.root, (n, arr, i, parent, path) => { if(!A.layOf(n) || !n.kids) return; const og = A.originOf(n); n.kids.forEach(k => { const d = domMap.get(k.id); if(!d || k.rot || !d.offsetParent) return; const x = A.round(og.x + d.offsetLeft), y = A.round(og.y + d.offsetTop); if(k.x !== x) k.x = x; if(k.y !== y) k.y = y; }); });
    return r; }; }
A.refresh = function(full){
  A.renderCanvas(); A.renderOverlay(); A.ui.renderLayers(); A.ui.renderInspector(); A.ui.renderToolbar(); A.ui.renderFloat(); A.ui.scheduleAssets();
  if(A.code) A.code.onStateChanged();
};
A.setSaveStatus = function(){};

/* ---------- selection ---------- */
A.select = function(ids, additive){
  ids = ids.filter(Boolean);
  if(additive){ const s = new Set(A.sel); ids.forEach(id => s.has(id) ? s.delete(id) : s.add(id)); A.sel = [...s]; }
  else A.sel = ids;
  A.renderOverlay(); A.ui.renderLayers(); A.ui.renderInspector(); A.ui.renderToolbar(); A.ui.renderFloat();
};
A.outerGroup = function(id){ const f = A.find(id); if(!f) return id; let top = id; for(let i = f.path.length - 1; i >= 0; i--){ if(f.path[i].children) top = f.path[i].id; else break; } return top; };

/* ---------- tools ---------- */
const CREATE = ['text','heading','paragraph','image','shape','rect','circle','ellipse','polygon','line','button','frame','container','html'];
A.setTool = function(t){
  A.tool = t; viewport.classList.toggle('hand', t === 'hand'); viewport.classList.toggle('draw', CREATE.includes(t));
  A.ui.renderTools();
};
A.isCreate = t => CREATE.includes(t);

function snapv(v){ return A.settings.snap ? Math.round(v / A.settings.gridSize) * A.settings.gridSize : v; }

A.addNode = function(type, x, y, w, h, extra){
  const n = A.newNode(type, extra || {});
  if(w && h){ n.w = Math.max(4, w); n.h = Math.max(4, h); if(type === 'line') n.h = n.h < 8 ? Math.max(n.h, 3) : 3; }
  n.x = x; n.y = y; n.name = extra && extra.name ? A.uniqueName(n.name) : A.numName(n.name);
  const host = A.dropTarget(n.x + n.w / 2, n.y + n.h / 2, null); (host ? host.kids : A.state.root).push(n); A.sel = [n.id]; return n;
};
A.createAt = async function(type, x, y, w, h){
  if(type === 'image'){ A.ui.pickImage(async src => { const sz = await sizeOfSrc(src); const k = Math.min(1, 420 / sz.w); const n = A.addNode('image', x, y, w || sz.w*k, h || sz.h*k, {src}); if(w && h) n.ar = false; A.setTool('select'); A.commit(); }); A.setTool('select'); return; }
  const n = A.addNode(type, snapv(x), snapv(y), w, h);
  A.setTool('select'); A.commit();
  if(['text','heading','paragraph','button'].includes(type)) setTimeout(() => A.editText(n.id), 30);
};
async function sizeOfSrc(src){ const s = A.resolveSrc(src); return s ? await A.imgSize(s) : {w:320, h:220}; }
A.sizeOfSrc = sizeOfSrc;
A.insertCenter = function(){ const s = A.topSel(); if(s.length === 1 && A.isCont(s[0]) && s[0].visible !== false && !s[0].locked && !s[0].rot) return {x:s[0].x + s[0].w / 2, y:s[0].y + s[0].h / 2}; return A.centerOfView(); };
A.centerOfView = function(){ const r = viewport.getBoundingClientRect(); return A.toWorld(r.left + r.width/2, r.top + r.height/2); };

/* ---------- smart guides and snapping ---------- */
A.guides = null; A.rotTag = null;
const isLockedNode = n => { const f = A.find(n.id); return !f || A.effLocked(f); };
function snapTargets(excl){
  const ab = A.state.artboard, abb = {x:0, y:0, w:ab.w, h:ab.h};
  const xs = [{v:0, b:abb}, {v:ab.w/2, b:abb}, {v:ab.w, b:abb}], ys = [{v:0, b:abb}, {v:ab.h/2, b:abb}, {v:ab.h, b:abb}], boxes = [];
  A.walk(A.state.root, n => {
    if(n.children || excl.has(n.id)) return; const f = A.find(n.id); if(!f || !A.effVisible(f)) return;
    const b = A.rotBounds(n); boxes.push(b);
    xs.push({v:b.x, b}, {v:b.x + b.w/2, b}, {v:b.x + b.w, b}); ys.push({v:b.y, b}, {v:b.y + b.h/2, b}, {v:b.y + b.h, b});
  });
  return {xs, ys, boxes};
}
function snapAxis(vals, tg, thr){
  let best = null;
  vals.forEach(v => tg.forEach(t => { const d = t.v - v; if(Math.abs(d) <= thr && (best === null || Math.abs(d) < Math.abs(best) - 1e-6)) best = d; }));
  return best;
}
const guidesOn = e => A.settings.guides && !e.altKey;
function makeGuides(mb, tg){
  const lines = [], gaps = [], eps = 0.6;
  [mb.x, mb.x + mb.w/2, mb.x + mb.w].forEach(v => tg.xs.forEach(t => { if(Math.abs(t.v - v) < eps){
    lines.push({axis:'v', pos:t.v, a:Math.min(mb.y, t.b.y), b:Math.max(mb.y + mb.h, t.b.y + t.b.h)}); } }));
  [mb.y, mb.y + mb.h/2, mb.y + mb.h].forEach(v => tg.ys.forEach(t => { if(Math.abs(t.v - v) < eps){
    lines.push({axis:'h', pos:t.v, a:Math.min(mb.x, t.b.x), b:Math.max(mb.x + mb.w, t.b.x + t.b.w)}); } }));
  const best = {};
  tg.boxes.forEach(b => {
    const oy = Math.min(mb.y + mb.h, b.y + b.h) - Math.max(mb.y, b.y), ox = Math.min(mb.x + mb.w, b.x + b.w) - Math.max(mb.x, b.x);
    if(oy > 0){ const my = Math.max(mb.y, b.y) + oy/2;
      if(b.x >= mb.x + mb.w){ const gp = b.x - (mb.x + mb.w); if(!best.r || gp < best.r.len) best.r = {axis:'h', x:mb.x + mb.w, y:my, len:gp}; }
      if(b.x + b.w <= mb.x){ const gp = mb.x - (b.x + b.w); if(!best.l || gp < best.l.len) best.l = {axis:'h', x:b.x + b.w, y:my, len:gp}; } }
    if(ox > 0){ const mx = Math.max(mb.x, b.x) + ox/2;
      if(b.y >= mb.y + mb.h){ const gp = b.y - (mb.y + mb.h); if(!best.b || gp < best.b.len) best.b = {axis:'v', x:mx, y:mb.y + mb.h, len:gp}; }
      if(b.y + b.h <= mb.y){ const gp = mb.y - (b.y + b.h); if(!best.t || gp < best.t.len) best.t = {axis:'v', x:mx, y:b.y + b.h, len:gp}; } }
  });
  Object.values(best).forEach(g => { if(g.len > 0.5) gaps.push(g); });
  return (lines.length || gaps.length) ? {lines, gaps} : null;
}

/* ---------- pointer interactions ---------- */
const ptrs = new Map(); let gesture = null, spaceDown = false;
A.spaceDown = () => spaceDown;

viewport.addEventListener('pointerdown', e => {
  viewport.focus({preventScroll:true});
  if(A.editing && e.target.closest('[contenteditable="true"]')) return;
  if(A.editing) A.endEdit();
  ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if(ptrs.size === 2){ startPinch(); return; }
  if(ptrs.size > 2) return;
  if(e.button === 2) return;
  const wantPan = e.button === 1 || A.tool === 'hand' || spaceDown;
  if(wantPan){ gesture = {kind:'pan', sx:e.clientX, sy:e.clientY, vx:A.view.x, vy:A.view.y}; viewport.classList.add('panning'); capture(e); e.preventDefault(); return; }
  const p = A.toWorld(e.clientX, e.clientY);
  if(A.isCreate(A.tool)){
    gesture = {kind:'draw', start:p, type:A.tool, moved:false}; capture(e); e.preventDefault(); return;
  }
  const hnd = e.target.closest('.hnd');
  if(hnd){ startHandle(e, hnd.dataset.h); return; }
  const dom = e.target.closest('.el');
  if(dom){
    const id = dom.dataset.id; const target = (e.ctrlKey || e.metaKey) ? id : A.outerGroup(id);
    if(e.shiftKey || e.ctrlKey || e.metaKey){ A.select([target], true); }
    else if(!A.sel.includes(target) && !A.sel.some(s => { const f = A.find(id); return f && f.path.some(pp => pp.id === s); }) && A.sel.indexOf(id) < 0) A.select([target]);
    startMove(e); return;
  }
  // empty space: marquee
  if(!e.shiftKey) A.select([]);
  gesture = {kind:'marquee', start:{x:e.clientX, y:e.clientY}, base: e.shiftKey ? A.sel.slice() : []}; capture(e);
});
function capture(e){ try{ viewport.setPointerCapture(e.pointerId); }catch(_){} }

function startMove(e){
  const tops = A.topSel(); if(!tops.length) return;
  const p = A.toWorld(e.clientX, e.clientY);
  const orig = new Map(); tops.forEach(t => A.subtree(t).forEach(l => { if(!isLockedNode(l)) orig.set(l.id, {x:l.x, y:l.y, l}); }));
  if(!orig.size) return;
  const mv = tops.filter(t => A.subtree(t).some(l => orig.has(l.id)));
  gesture = {kind:'move', start:p, orig, bb:A.bbox(mv), tg:snapTargets(new Set(orig.keys())), moved:false, cx:e.clientX, cy:e.clientY}; capture(e);
}
function startHandle(e, h){
  const tops = A.topSel(); const leaves = A.selLeaves(); if(!tops.length) return;
  const p = A.toWorld(e.clientX, e.clientY);
  const single = leaves.length === 1 && tops.length === 1 && !tops[0].children;
  const free = leaves.filter(l => !isLockedNode(l)); if(!free.length) return;
  const sub = []; tops.forEach(t => A.subtree(t).forEach(x => { if(!isLockedNode(x)) sub.push(x); }));
  if(h === 'rot' && A.hasKidsIn(tops)){ A.ui.toast('Frames that contain layers cannot be rotated yet'); e.preventDefault(); return; }
  if(h === 'rot'){
    if(single){ const n = leaves[0]; gesture = {kind:'rot', n, cx:n.x + n.w/2, cy:n.y + n.h/2, moved:false}; }
    else {
      const bb = A.bbox(tops), cx = bb.x + bb.w/2, cy = bb.y + bb.h/2; const orig = new Map();
      free.forEach(l => orig.set(l.id, {cx:l.x + l.w/2, cy:l.y + l.h/2, rot:l.rot || 0, l}));
      gesture = {kind:'rotN', cx, cy, a0:Math.atan2(p.y - cy, p.x - cx), orig, moved:false};
    }
    capture(e); e.preventDefault(); return;
  }
  if(single){
    const n = leaves[0];
    gesture = {kind:'resize1', h, n, start:p, o:{x:n.x,y:n.y,w:n.w,h:n.h}, tg:snapTargets(new Set([n.id].concat(A.subtree(n).map(x => x.id)))), moved:false, kids:A.subtree(n).slice(1).map(l => ({l, x:l.x, y:l.y}))};
  } else {
    const bb = A.bbox(tops); const orig = new Map(); sub.forEach(l => orig.set(l.id, {x:l.x,y:l.y,w:l.w,h:l.h,l}));
    gesture = {kind:'resizeN', h, bb, start:p, orig, tg:snapTargets(new Set(orig.keys())), moved:false};
  }
  capture(e); e.preventDefault();
}
function startPinch(){
  const pts = [...ptrs.values()];
  if(gesture && gesture.kind === 'move' && gesture.moved) { /* keep */ }
  gesture = {kind:'pinch', d0:Math.hypot(pts[0].x-pts[1].x, pts[0].y-pts[1].y), z0:A.view.zoom, mx:(pts[0].x+pts[1].x)/2, my:(pts[0].y+pts[1].y)/2, vx:A.view.x, vy:A.view.y};
  A.drawGhost = null; A.renderOverlay();
}

viewport.addEventListener('pointermove', e => {
  if(ptrs.has(e.pointerId)) ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
  const g = gesture; if(!g) return;
  const shift = e.shiftKey;
  if(g.kind === 'pinch'){
    if(ptrs.size < 2) return; const pts = [...ptrs.values()];
    const d = Math.hypot(pts[0].x-pts[1].x, pts[0].y-pts[1].y), mx = (pts[0].x+pts[1].x)/2, my = (pts[0].y+pts[1].y)/2;
    const r = viewport.getBoundingClientRect(); const z = A.clamp(g.z0 * d / g.d0, 0.1, 4);
    const wx = (g.mx - r.left - g.vx) / g.z0, wy = (g.my - r.top - g.vy) / g.z0;
    A.view.zoom = z; A.view.x = mx - r.left - wx * z; A.view.y = my - r.top - wy * z; A.applyView(); return;
  }
  if(g.kind === 'pan'){ A.view.x = g.vx + e.clientX - g.sx; A.view.y = g.vy + e.clientY - g.sy; A.applyView(); return; }
  if(g.kind === 'marquee'){
    const r = viewport.getBoundingClientRect(), m = $('#marquee');
    const x1 = Math.min(g.start.x, e.clientX) - r.left, y1 = Math.min(g.start.y, e.clientY) - r.top;
    const w = Math.abs(e.clientX - g.start.x), h = Math.abs(e.clientY - g.start.y);
    if(w + h > 3){ m.hidden = false; m.style.cssText = `left:${x1}px;top:${y1}px;width:${w}px;height:${h}px`; g.moved = true; }
    if(g.moved){
      const a = A.toWorld(Math.min(g.start.x, e.clientX), Math.min(g.start.y, e.clientY)), b = A.toWorld(Math.max(g.start.x, e.clientX), Math.max(g.start.y, e.clientY));
      const hit = new Set(g.base);
      A.state.root.forEach(top => { const f = A.find(top.id); if(A.effLocked(f) || !A.effVisible(f)) return;
        const bb = A.bbox([top]); if(!bb) return; const ok = e.altKey ? (bb.x >= a.x && bb.y >= a.y && bb.x + bb.w <= b.x && bb.y + bb.h <= b.y) : (bb.x < b.x && bb.x + bb.w > a.x && bb.y < b.y && bb.y + bb.h > a.y); if(ok) hit.add(top.id); });
      A.sel = [...hit]; A.renderOverlay(); A.ui.renderLayers(); A.ui.renderInspector();
    }
    return;
  }
  if(g.kind === 'draw'){
    const p = A.toWorld(e.clientX, e.clientY);
    let x = Math.min(g.start.x, p.x), y = Math.min(g.start.y, p.y), w = Math.abs(p.x - g.start.x), h = Math.abs(p.y - g.start.y);
    if(shift && g.type !== 'line'){ const m = Math.max(w, h); w = h = m; }
    if(w + h > 4 / A.view.zoom){ g.moved = true; }
    if(g.moved){ x = snapv(x); y = snapv(y); w = snapv(w); h = snapv(h); if(g.type === 'line'){ h = 3; } A.drawGhost = {x, y, w, h}; g.rect = {x, y, w, h}; A.renderOverlay(); }
    return;
  }
  const p = A.toWorld(e.clientX, e.clientY);
  if(g.kind === 'move'){
    let dx = p.x - g.start.x, dy = p.y - g.start.y;
    if(!g.moved && Math.hypot(e.clientX - g.cx, e.clientY - g.cy) < 3) return;
    g.moved = true;
    if(shift && g.axisLock !== false){ if(Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    const bb = g.bb, thr = 6 / A.view.zoom, gOn = guidesOn(e); let gx = null, gy = null;
    if(gOn){
      gx = snapAxis([bb.x + dx, bb.x + dx + bb.w/2, bb.x + dx + bb.w], g.tg.xs, thr);
      gy = snapAxis([bb.y + dy, bb.y + dy + bb.h/2, bb.y + dy + bb.h], g.tg.ys, thr);
    }
    if(gx !== null) dx += gx; else if(A.settings.snap && !e.altKey) dx = snapv(bb.x + dx) - bb.x;
    if(gy !== null) dy += gy; else if(A.settings.snap && !e.altKey) dy = snapv(bb.y + dy) - bb.y;
    g.orig.forEach(o => { o.l.x = A.round(o.x + dx); o.l.y = A.round(o.y + dy); });
    A.guides = gOn ? makeGuides({x:bb.x + dx, y:bb.y + dy, w:bb.w, h:bb.h}, g.tg) : null;
    A.live(); return;
  }
  if(g.kind === 'rot'){
    let a = Math.atan2(p.y - g.cy, p.x - g.cx) * 180 / Math.PI + 90;
    if(shift) a = Math.round(a / 15) * 15; a = ((a % 360) + 540) % 360 - 180;
    g.n.rot = A.round(a, 1); A.rotTag = g.n.rot; g.moved = true; A.live(); return;
  }
  if(g.kind === 'rotN'){
    let d = (Math.atan2(p.y - g.cy, p.x - g.cx) - g.a0) * 180 / Math.PI; d = ((d % 360) + 540) % 360 - 180;
    if(shift) d = Math.round(d / 15) * 15;
    const rd = d * Math.PI / 180, c = Math.cos(rd), s = Math.sin(rd);
    g.orig.forEach(o => { const vx = o.cx - g.cx, vy = o.cy - g.cy, nx = g.cx + vx * c - vy * s, ny = g.cy + vx * s + vy * c;
      o.l.x = A.round(nx - o.l.w/2); o.l.y = A.round(ny - o.l.h/2); o.l.rot = A.round(((o.rot + d) % 360 + 540) % 360 - 180, 1); });
    A.rotTag = d; g.moved = true; A.live(); return;
  }
  if(g.kind === 'resize1'){
    const n = g.n, o = g.o, th = n.rot * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    const dx = p.x - g.start.x, dy = p.y - g.start.y;
    let lx = dx * c + dy * s, ly = -dx * s + dy * c; // delta in local axes
    const hx = g.h.includes('e') ? 1 : g.h.includes('w') ? -1 : 0, hy = g.h.includes('s') ? 1 : g.h.includes('n') ? -1 : 0;
    const gOn = guidesOn(e), edgeSnap = gOn && !n.rot && !shift && !n.ar, thr = 6 / A.view.zoom;
    if(edgeSnap){
      if(hx){ const d = snapAxis([hx === 1 ? o.x + o.w + lx : o.x + lx], g.tg.xs, thr); if(d !== null) lx += d; }
      if(hy){ const d = snapAxis([hy === 1 ? o.y + o.h + ly : o.y + ly], g.tg.ys, thr); if(d !== null) ly += d; }
    }
    let w = o.w + hx * lx, h = o.h + hy * ly;
    const lock = (n.ar || shift) && hx && hy;
    if(lock){ const r = o.w / o.h; if(Math.abs(w / o.w) > Math.abs(h / o.h)) h = w / r; else w = h * r; }
    else if(n.ar && (hx || hy)){ const r = o.w / o.h; if(hx) h = w / r; else w = h * r; }
    const sg = edgeSnap && (hx || hy) ? false : A.settings.snap && !e.altKey;
    w = Math.max(4, sg ? snapv(w) : w); h = Math.max(n.type === 'line' ? 1 : 4, sg ? snapv(h) : h);
    if(lock || (n.ar && (hx || hy))){ /* keep ratio after snapping */ }
    const dw = w - o.w, dh = h - o.h;
    const lcx = hx * dw / 2, lcy = hy * dh / 2;
    const ocx = o.x + o.w / 2, ocy = o.y + o.h / 2;
    const ncx = ocx + lcx * c - lcy * s, ncy = ocy + lcx * s + lcy * c;
    n.w = A.round(w); n.h = A.round(h); n.x = A.round(ncx - w / 2); n.y = A.round(ncy - h / 2);
    if(g.kids && g.kids.length){ const kx = n.x - o.x, ky = n.y - o.y; g.kids.forEach(k => { k.l.x = A.round(k.x + kx); k.l.y = A.round(k.y + ky); }); }
    A.guides = gOn && !n.rot ? makeGuides({x:n.x, y:n.y, w:n.w, h:n.h}, g.tg) : null;
    g.moved = true; A.live(); return;
  }
  if(g.kind === 'resizeN'){
    const bb = g.bb; let dx = p.x - g.start.x, dy = p.y - g.start.y;
    const hx = g.h.includes('e') ? 1 : g.h.includes('w') ? -1 : 0, hy = g.h.includes('s') ? 1 : g.h.includes('n') ? -1 : 0;
    const gOn = guidesOn(e), thr = 6 / A.view.zoom;
    if(gOn && !shift){
      if(hx){ const d = snapAxis([hx === 1 ? bb.x + bb.w + dx : bb.x + dx], g.tg.xs, thr); if(d !== null) dx += d; }
      if(hy){ const d = snapAxis([hy === 1 ? bb.y + bb.h + dy : bb.y + dy], g.tg.ys, thr); if(d !== null) dy += d; }
    }
    let w = Math.max(8, bb.w + hx * dx), h = Math.max(8, bb.h + hy * dy);
    if(shift && hx && hy){ const r = bb.w / bb.h; if(w / bb.w > h / bb.h) h = w / r; else w = h * r; }
    const sx = hx ? w / bb.w : 1, sy = hy ? h / bb.h : 1;
    const ax = hx === 1 ? bb.x : hx === -1 ? bb.x + bb.w : bb.x, ay = hy === 1 ? bb.y : hy === -1 ? bb.y + bb.h : bb.y;
    g.orig.forEach(o => {
      const l = o.l; l.x = A.round(ax + (o.x - ax) * sx); l.y = A.round(ay + (o.y - ay) * sy);
      l.w = A.round(Math.max(1, o.w * sx)); l.h = A.round(Math.max(1, o.h * sy));
    });
    A.guides = gOn ? makeGuides({x:hx === -1 ? bb.x + bb.w - w : bb.x, y:hy === -1 ? bb.y + bb.h - h : bb.y, w, h}, g.tg) : null;
    g.moved = true; A.live(); return;
  }
});
function endGesture(e){
  ptrs.delete(e.pointerId);
  const g = gesture; if(!g) return;
  if(g.kind === 'pinch'){ if(ptrs.size < 2){ gesture = null; } return; }
  gesture = null; viewport.classList.remove('panning'); A.guides = null; A.rotTag = null;
  if(g.kind === 'move' || g.kind === 'rot' || g.kind === 'rotN' || g.kind === 'resize1' || g.kind === 'resizeN'){ if(g.moved){ if(g.kind === 'move') A.reparentMoved(A.topSel()); A.commit(); } else A.renderOverlay(); return; }
  if(g.kind === 'marquee'){ $('#marquee').hidden = true; A.renderOverlay(); return; }
  if(g.kind === 'draw'){
    const r = g.rect; A.drawGhost = null;
    if(g.moved && r && r.w > 4 && r.h > 0){ A.createAt(g.type, r.x, r.y, r.w, Math.max(r.h, 1)); }
    else {
      const p = g.start; const def = A.newNode(g.type);
      A.createAt(g.type, p.x - (g.type === 'image' ? 0 : 0), p.y);
    }
    A.renderOverlay();
  }
}
viewport.addEventListener('pointerup', endGesture);
viewport.addEventListener('pointercancel', endGesture);
window.addEventListener('blur', () => { if(gesture && gesture.kind !== 'pinch'){ ptrs.clear(); endGesture({pointerId:-1}); } });
viewport.addEventListener('mousedown', e => { if(e.button === 1) e.preventDefault(); });
viewport.addEventListener('auxclick', e => { if(e.button === 1) e.preventDefault(); });
function cancelGesture(){
  const g = gesture; if(!g) return false;
  if(['move','rot','rotN','resize1','resizeN'].includes(g.kind)){ gesture = null; A.guides = null; A.rotTag = null; A.loadSnap(); return true; }
  if(g.kind === 'marquee'){ gesture = null; $('#marquee').hidden = true; A.sel = g.base; A.renderOverlay(); A.ui.renderLayers(); A.ui.renderInspector(); return true; }
  if(g.kind === 'draw'){ gesture = null; A.drawGhost = null; A.renderOverlay(); return true; }
  if(g.kind === 'pan'){ gesture = null; viewport.classList.remove('panning'); return true; }
  return false;
}

viewport.addEventListener('wheel', e => {
  e.preventDefault();
  if(e.ctrlKey || e.metaKey){ const r = viewport.getBoundingClientRect(); A.setZoom(A.view.zoom * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top); }
  else { A.view.x -= e.deltaX; A.view.y -= e.deltaY; A.applyView(); }
}, {passive:false});

viewport.addEventListener('dblclick', e => {
  /* pointer capture retargets dblclick to the viewport, so hit-test by position */
  const hit = e.target.closest('.el') ? e.target : document.elementFromPoint(e.clientX, e.clientY);
  const dom = hit && hit.closest ? hit.closest('.el') : null; if(!dom) return;
  const f = A.find(dom.dataset.id); if(!f) return;
  if(A.TYPES[f.node.type].textual && !A.effLocked(f)){ A.select([f.node.id]); A.editText(f.node.id); }
  else if(f.path.length){ A.select([f.node.id]); }
  else if(f.node.type === 'image'){ A.ui.pickImage(src => { f.node.src = src; A.commit(); }); }
  else if(f.node.type === 'html'){ A.select([f.node.id]); A.ui.editHtmlDialog(f.node); }
});

/* inline text editing */
A.editing = null;
/* Apply a style to characters [s,e) of a node: prop is b/i/u (toggle: set when any of the range is off, else clear) or c (colour, '' clears). */
A.applyRt = (n, s, e, prop, val) => { const len = String(n.text || '').length; s = Math.max(0, s); e = Math.min(len, e); if(!(e > s)) return false;
  const cur = A.cleanRt(n.rt, len) || [], cuts = new Set([0, len, s, e]); cur.forEach(r => { cuts.add(r.s); cuts.add(r.e); }); const pts = [...cuts].sort((x, y) => x - y), segs = [];
  for(let k = 0; k + 1 < pts.length; k++){ const a0 = pts[k], b0 = pts[k + 1], o = Object.assign({}, cur.find(r => r.s <= a0 && r.e >= b0) || {}, {s:a0, e:b0}); segs.push(o); }
  const inR = o => o.s >= s && o.e <= e; if(prop !== 'c') val = !segs.filter(inR).every(o => o[prop] === true);
  segs.forEach(o => { if(!inR(o)) return; if(prop === 'c'){ if(val) o.c = val; else delete o.c; } else if(val) o[prop] = true; else delete o[prop]; });
  const m = []; segs.forEach(o => { const l = m[m.length - 1]; if(l && l.e === o.s && ['b', 'i', 'u', 'c'].every(k => l[k] === o[k])) l.e = o.e; else m.push(o); });
  const c = A.cleanRt(m, len); if(c) n.rt = c; else delete n.rt; return true; };
A.rtToolbar = (id, d) => { const f = A.find(id); if(!f) return null;
  const offs = () => { const sel = getSelection(); if(!sel.rangeCount || !d.contains(sel.anchorNode) || d.innerText.replace(/\n$/, '') !== d.textContent) return null; const r = sel.getRangeAt(0); const p = document.createRange(); p.selectNodeContents(d); p.setEnd(r.startContainer, r.startOffset); const s0 = p.toString().length; return {s:s0, e:s0 + r.toString().length}; };
  const apply = (prop, val) => { const o = offs(); if(!o || o.e <= o.s) return; const n = f.node; n.text = d.textContent; if(!A.applyRt(n, o.s, o.e, prop, val)) return; d.innerHTML = A.richHtml(n);
    const pos = (node, k) => { const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let t, acc = 0; while((t = w.nextNode())){ if(acc + t.length >= k) return [t, k - acc]; acc += t.length; } return [d, d.childNodes.length]; };
    const rg = document.createRange(), a1 = pos(d, o.s), b1 = pos(d, o.e); rg.setStart(a1[0], a1[1]); rg.setEnd(b1[0], b1[1]); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg); A.ui.renderInspector(); };
  const tb = document.createElement('div'); tb.id = 'rt-bar'; tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', 'Text style'); tb.style.cssText = 'position:fixed;z-index:9999;display:flex;gap:2px;padding:3px;background:#1b1d27;border:1px solid #3a3f55;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.4)';
  [['b', 'B', 'Bold (Ctrl+B)', 'font-weight:700'], ['i', 'I', 'Italic (Ctrl+I)', 'font-style:italic'], ['u', 'U', 'Underline (Ctrl+U)', 'text-decoration:underline']].forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.dataset.rt = x[0]; b.textContent = x[1]; b.title = x[2]; b.setAttribute('aria-label', x[2]); b.style.cssText = 'width:26px;height:26px;border:0;border-radius:4px;background:#2a2e40;color:#fff;cursor:pointer;' + x[3]; b.addEventListener('click', () => apply(x[0])); tb.appendChild(b); });
  const ci = document.createElement('input'); ci.type = 'color'; ci.value = '#ff0000'; ci.title = 'Text colour'; ci.setAttribute('aria-label', 'Text colour'); ci.dataset.rt = 'c'; ci.style.cssText = 'width:26px;height:26px;padding:0;border:0;background:none;cursor:pointer'; ci.addEventListener('input', () => apply('c', ci.value)); tb.appendChild(ci);
  const x = document.createElement('button'); x.type = 'button'; x.dataset.rt = 'x'; x.textContent = '\u00d7'; x.title = 'Clear colour'; x.setAttribute('aria-label', 'Clear colour'); x.style.cssText = 'width:26px;height:26px;border:0;border-radius:4px;background:#2a2e40;color:#fff;cursor:pointer'; x.addEventListener('click', () => apply('c', '')); tb.appendChild(x);
  tb.addEventListener('mousedown', ev => { ev.preventDefault(); });
  const r = d.getBoundingClientRect(); tb.style.left = Math.max(4, r.left) + 'px'; tb.style.top = Math.max(4, r.top - 40) + 'px'; document.body.appendChild(tb); tb._apply = apply; return tb; };
A.editText = function(id){
  const f = A.find(id), d = domMap.get(id); if(!f || !d || !A.TYPES[f.node.type].textual) return;
  A.editing = id; d.contentEditable = 'true'; d.spellcheck = false; d.style.textTransform = 'none'; /* innerText would otherwise return the transformed (e.g. UPPERCASE) text */ A.renderOverlay();
  d.focus(); const rg = document.createRange(); rg.selectNodeContents(d); const s = getSelection(); s.removeAllRanges(); s.addRange(rg);
  const tb = A.rtToolbar(id, d); d.addEventListener('blur', ev => { if(tb) tb.remove(); }, {once:true});
  d.addEventListener('blur', A.endEdit, {once:true});
  d.addEventListener('input', () => { { const o = f.node.text, nt = d.innerText.replace(/\n$/, ''); A.shiftRt(f.node, o, nt); f.node.text = nt; } A.ui.renderInspector(); });
  d.addEventListener('keydown', ev => { if(ev.key === 'Escape'){ ev.preventDefault(); d.blur(); } else if((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && 'biu'.includes(ev.key.toLowerCase()) && ev.key.length === 1 && tb){ ev.preventDefault(); tb._apply(ev.key.toLowerCase()); } ev.stopPropagation(); });
};
A.endEdit = function(){
  const id = A.editing; if(!id) return; A.editing = null;
  const d = domMap.get(id), f = A.find(id);
  if(d){ d.contentEditable = 'false'; if(f){ const o = f.node.text, nt = d.innerText.replace(/\n$/, ''); A.shiftRt(f.node, o, nt); f.node.text = nt; } d._rk = ''; }
  getSelection().removeAllRanges(); A.commit();
};

/* ---------- context menu ---------- */
viewport.addEventListener('contextmenu', e => {
  e.preventDefault();
  const dom = e.target.closest('.el');
  if(dom){ const t = A.outerGroup(dom.dataset.id); if(!A.sel.includes(t)) A.select([t]); }
  A.ui.contextMenu(e.clientX, e.clientY, !!dom);
});

/* ---------- operations ---------- */
let clip = [], pasteN = 0;
A.copy = function(){ const t = A.topSel(); if(!t.length) return false; clip = t.map(n => A.clone(n)); pasteN = 0; A.ui.toast('Copied ' + t.length + (t.length > 1 ? ' items' : ' item')); return true; };
A.hasClip = () => clip.length > 0;
A.paste = function(){
  if(!clip.length) return; pasteN++; const off = 16 * pasteN; const ids = [];
  clip.forEach(c => { const n = A.cloneNode(c); A.translate(n, off, off); A.state.root.push(n); ids.push(n.id); });
  A.sel = ids; A.commit();
};
A.duplicate = function(){
  const tops = A.topSel(); if(!tops.length) return; const ids = [];
  tops.forEach(t => { const f = A.find(t.id); const c = A.cloneNode(t); A.translate(c, 16, 16); c.name = t.name + ' copy'; f.arr.splice(f.i + 1, 0, c); ids.push(c.id); });
  A.sel = ids; A.commit();
};
A.deleteSel = function(){
  const all = A.topSel(); if(!all.length) return;
  const tops = all.filter(t => !isLockedNode(t));
  if(!tops.length){ A.ui.toast('Locked layers cannot be deleted. Unlock them first.', true); return; }
  if(tops.length < all.length) A.ui.toast('Skipped ' + (all.length - tops.length) + ' locked layer(s)');
  const inside = tops.reduce((c, t) => c + A.subtree(t).filter(x => x !== t && x.type !== 'group').length, 0), hadCont = tops.some(t => A.subtree(t).some(x => A.isCont(x) && x.kids.length));
  tops.forEach(t => { const f = A.find(t.id); if(f) f.arr.splice(f.i, 1); });
  A.sel = A.sel.filter(id => A.find(id)); A.commit();
  if(hadCont) A.ui.toast('Deleted a frame together with ' + inside + ' layer' + (inside === 1 ? '' : 's') + ' inside it. Undo (Ctrl+Z) restores them; Ungroup releases a frame\'s contents instead.');
};
A.selectAll = function(){ A.select(A.state.root.map(n => n.id)); };
A.group = function(){
  const tops = A.topSel(); if(tops.length < 2){ A.ui.toast('Select two or more layers to group'); return; }
  const f0 = A.find(tops[0].id); let max = -1;
  const arr = f0.arr; const inSame = tops.filter(t => A.find(t.id).arr === arr);
  const members = inSame.length >= 2 ? inSame : tops;
  const parentArr = members === inSame ? arr : A.state.root;
  const idxs = members.map(m => parentArr.indexOf(m)).filter(i => i >= 0);
  const at = idxs.length ? Math.max(...idxs) : parentArr.length;
  const ordered = members.slice().sort((a, b) => { const fa = A.find(a.id), fb = A.find(b.id); return flatIndex(a) - flatIndex(b); });
  const gname = A.numName('Group'); /* before members leave the tree, so a nested group never reuses its child's name */
  ordered.forEach(m => { const f = A.find(m.id); f.arr.splice(f.i, 1); });
  const g = A.newGroup(ordered, gname);
  const pos = Math.min(at - (members.length - 1), parentArr.length); parentArr.splice(Math.max(0, pos), 0, g);
  A.sel = [g.id]; A.commit();
};
function flatIndex(n){ let k = 0, r = 0; A.walk(A.state.root, x => { if(x.id === n.id) r = k; k++; }); return r; }
A.ungroup = function(){
  const tops = A.topSel().filter(A.canUngroup); if(!tops.length){ A.ui.toast('Select a group or a frame with layers to ungroup'); return; }
  const ids = [];
  tops.forEach(g => { const f = A.find(g.id); const ks = A.kidArr(g); f.arr.splice(f.i, 1, ...ks); ks.forEach(c => ids.push(c.id)); });
  A.sel = ids; A.commit();
};
A.order = function(mode){
  const tops = A.topSel(); if(!tops.length) return;
  const byArr = new Map();
  tops.forEach(t => { const f = A.find(t.id); if(!byArr.has(f.arr)) byArr.set(f.arr, []); byArr.get(f.arr).push(t); });
  byArr.forEach((items, arr) => {
    const set = new Set(items);
    if(mode === 'front'){ const keep = arr.filter(n => !set.has(n)); const mv = arr.filter(n => set.has(n)); arr.splice(0, arr.length, ...keep, ...mv); }
    else if(mode === 'back'){ const keep = arr.filter(n => !set.has(n)); const mv = arr.filter(n => set.has(n)); arr.splice(0, arr.length, ...mv, ...keep); }
    else if(mode === 'fwd'){ for(let i = arr.length - 2; i >= 0; i--) if(set.has(arr[i]) && !set.has(arr[i+1])){ [arr[i], arr[i+1]] = [arr[i+1], arr[i]]; } }
    else if(mode === 'bwd'){ for(let i = 1; i < arr.length; i++) if(set.has(arr[i]) && !set.has(arr[i-1])){ [arr[i], arr[i-1]] = [arr[i-1], arr[i]]; } }
  });
  A.commit();
};
A.moveNodes = function(ids, targetId, pos){
  const t0 = A.find(targetId); if(!t0) return;
  let nodes = ids.map(id => A.find(id)).filter(f => f && f.node.id !== targetId && !A.effLocked(f) && !t0.path.some(p => p.id === f.node.id)).map(f => f.node);
  const set = new Set(nodes.map(n => n.id)); nodes = nodes.filter(n => !A.find(n.id).path.some(p => set.has(p.id)));
  if(!nodes.length) return; nodes.sort((a, b) => flatIndex(a) - flatIndex(b));
  nodes.forEach(n => { const f = A.find(n.id); f.arr.splice(f.i, 1); });
  const t = A.find(targetId);
  if(pos === 'inside' && A.kidArr(t.node)) A.kidArr(t.node).push(...nodes);
  else if(pos === 'above') t.arr.splice(t.i + 1, 0, ...nodes);
  else t.arr.splice(t.i, 0, ...nodes);
  A.commit();
};
A.setAllVisible = function(v){ let any = false; A.walk(A.state.root, n => { if((n.visible !== false) !== v){ n.visible = v; any = true; } }); if(any) A.commit(); };
A.toggleLock = function(){ const t = A.topSel(); if(!t.length) return; const v = !t.every(n => n.locked); t.forEach(n => n.locked = v); A.commit(); };
A.toggleHide = function(){ const t = A.topSel(); if(!t.length) return; const v = !t.every(n => n.visible === false); t.forEach(n => n.visible = v ? false : true); A.commit(); };
A.nudge = function(dx, dy){
  const t = A.topSel().filter(n => !A.effLocked(A.find(n.id))); if(!t.length) return; t.forEach(n => A.translate(n, dx, dy)); A.live(); A.dirtyNudge();
};
let nudgeT = null; A.dirtyNudge = () => { clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = null; A.commit(); }, 350); };
A.flushNudge = () => { if(nudgeT){ clearTimeout(nudgeT); nudgeT = null; A.commit(); } };

A.align = function(mode){
  const tops = A.topSel().filter(n => !A.effLocked(A.find(n.id))); if(!tops.length) return;
  const ab = A.state.artboard;
  const ref = tops.length > 1 ? A.bbox(tops) : {x:0, y:0, w:ab.w, h:ab.h};
  tops.forEach(n => { const b = A.bbox([n]); let dx = 0, dy = 0;
    if(mode === 'l') dx = ref.x - b.x; if(mode === 'c') dx = ref.x + ref.w/2 - (b.x + b.w/2); if(mode === 'r') dx = ref.x + ref.w - (b.x + b.w);
    if(mode === 't') dy = ref.y - b.y; if(mode === 'm') dy = ref.y + ref.h/2 - (b.y + b.h/2); if(mode === 'b') dy = ref.y + ref.h - (b.y + b.h);
    A.translate(n, A.round(dx), A.round(dy)); });
  A.commit();
};
A.distribute = function(axis){
  const tops = A.topSel().filter(n => !A.effLocked(A.find(n.id))); if(tops.length < 3){ A.ui.toast('Select three or more layers to distribute'); return; }
  const items = tops.map(n => ({n, b:A.bbox([n])})); const h = axis === 'h';
  items.sort((a, b) => h ? a.b.x - b.b.x : a.b.y - b.b.y);
  const first = items[0].b, last = items[items.length - 1].b;
  const total = items.reduce((s, i) => s + (h ? i.b.w : i.b.h), 0);
  const span = h ? (last.x + last.w - first.x) : (last.y + last.h - first.y);
  const gap = (span - total) / (items.length - 1); let pos = h ? first.x : first.y;
  items.forEach(i => { const d = pos - (h ? i.b.x : i.b.y); if(h) A.translate(i.n, A.round(d), 0); else A.translate(i.n, 0, A.round(d)); pos += (h ? i.b.w : i.b.h) + gap; });
  A.commit();
};
A.moveNode = function(id, targetId, pos){
  const f = A.find(id), t = A.find(targetId); if(!f || !t || id === targetId) return;
  if(A.find(targetId).path.some(p => p.id === id)) return;
  f.arr.splice(f.i, 1);
  const t2 = A.find(targetId);
  if(pos === 'inside' && A.kidArr(t2.node)){ A.kidArr(t2.node).push(f.node); }
  else if(pos === 'above'){ t2.arr.splice(t2.i + 1, 0, f.node); }
  else { t2.arr.splice(t2.i, 0, f.node); }
  A.commit();
};

/* ---------- keyboard ---------- */
window.addEventListener('keydown', e => {
  if(e.code === 'Space' && !isTyping(e)){ if(!spaceDown){ spaceDown = true; viewport.classList.add('hand'); } e.preventDefault(); return; }
  if(isTyping(e) || A.editing) return;
  if(document.querySelector('.dlg-back')) return;
  if(e.key === 'Escape' && cancelGesture()){ e.preventDefault(); return; }
  if(!$('#preview-layer').hidden) { if(e.key === 'Escape') A.ui.closePreview(); return; }
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  const codeMode = A.mode === 'code';
  if(mod && k === 's'){ e.preventDefault(); A.saveNow().then(ok => ok ? A.ui.toast('Project saved in this browser') : A.ui.toast((A.saveError || 'Save failed') + '. Your changes are still open.', true)); return; }
  if(mod && k === 'p'){ e.preventDefault(); A.ui.openPreview(); return; }
  if(codeMode) return;
  if(mod && k === 'z'){ e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); return; }
  if(mod && k === 'y'){ e.preventDefault(); A.redo(); return; }
  if(mod && k === 'c'){ if(A.copy()) e.preventDefault(); return; }
  if(mod && k === 'x'){ if(A.copy()){ e.preventDefault(); A.deleteSel(); } return; }
  if(mod && k === 'v'){ return; } /* handled by the paste event so images on the clipboard work */
  if(mod && k === 'd'){ e.preventDefault(); A.duplicate(); return; }
  if(mod && k === 'a'){ e.preventDefault(); A.selectAll(); return; }
  if(mod && k === 'g'){ e.preventDefault(); e.shiftKey ? A.ungroup() : A.group(); return; }
  if(mod && (k === '=' || k === '+')){ e.preventDefault(); A.setZoom(A.view.zoom * 1.2); return; }
  if(mod && k === '-'){ e.preventDefault(); A.setZoom(A.view.zoom / 1.2); return; }
  if(mod && k === '0'){ e.preventDefault(); A.setZoom(1); return; }
  if(mod && k === "'"){ e.preventDefault(); A.ui.toggleGrid(); return; }
  if(mod && k === ';'){ e.preventDefault(); A.ui.toggleSnap(); return; }
  if(mod && (k === ']' || k === '}')){ e.preventDefault(); A.order(e.shiftKey ? 'front' : 'fwd'); return; }
  if(mod && (k === '[' || k === '{')){ e.preventDefault(); A.order(e.shiftKey ? 'back' : 'bwd'); return; }
  if(mod && e.shiftKey && k === 'h'){ e.preventDefault(); A.toggleHide(); return; }
  if(mod && e.shiftKey && k === 'l'){ e.preventDefault(); A.toggleLock(); return; }
  if(mod) return;
  if(e.key === 'Delete' || e.key === 'Backspace'){ if(A.sel.length){ e.preventDefault(); A.deleteSel(); } return; }
  if(e.key.startsWith('Arrow')){ if(!A.sel.length) return; e.preventDefault(); const st = e.shiftKey ? 10 : 1;
    A.nudge(e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0); return; }
  if(e.key === 'Enter'){ const t = A.topSel(); if(t.length === 1 && A.TYPES[t[0].type].textual){ e.preventDefault(); A.editText(t[0].id); } return; }
  if(e.key === 'Escape'){ if(A.tool !== 'select') A.setTool('select'); else A.select([]); return; }
  if(e.key === '?' ){ A.ui.shortcutsDialog(); return; }
  if(e.shiftKey && e.code === 'Digit1'){ A.fit(); return; }
  if(e.shiftKey && e.code === 'Digit2'){ A.zoomToSel(); return; }
  if(e.shiftKey && e.code === 'Digit3'){ A.fitScreen(); return; }
  if(e.shiftKey && k === 'f'){ A.ui.toggleFullscreen(); return; }
  const map = {v:'select', h:'hand', t:'text', i:'image', s:'shape', r:'rect', o:'circle', l:'line', b:'button', f:'frame'};
  if(map[k] && !e.shiftKey && !e.altKey){ A.setTool(map[k]); }
});
window.addEventListener('keyup', e => { if(e.code === 'Space'){ spaceDown = false; if(A.tool !== 'hand') viewport.classList.remove('hand'); } });
function isTyping(e){ const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }

/* drag & drop onto canvas (from insert panel, assets, OS files) */
viewport.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
document.addEventListener('paste', async e => {
  if(A.mode === 'code') return; const t = e.target; if(t && (t.closest && t.closest('input,textarea,select,[contenteditable=true],.cm-editor'))) return;
  const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type));
  e.preventDefault();
  if(files.length){
    const added = await A.importFiles(files); const c = A.centerOfView(); let off = 0; const ids = [];
    for(const a of added){ const k = Math.min(1, 420 / a.w); const n = A.addNode('image', Math.round(c.x - a.w*k/2 + off), Math.round(c.y - a.h*k/2 + off), a.w * k, a.h * k, {src:'asset:' + a.id, name:'Pasted image'}); ids.push(n.id); off += 24; }
    if(added.length){ A.sel = ids; A.commit(); } return;
  }
  A.paste();
});
viewport.addEventListener('drop', async e => {
  e.preventDefault(); const p = A.toWorld(e.clientX, e.clientY);
  const files = [...(e.dataTransfer.files || [])];
  if(files.length){
    const added = await A.importFiles(files); let off = 0;
    const ids = []; for(const a of added){ const k = Math.min(1, 420 / a.w, 420 / a.h); const n = A.addNode('image', snapv(p.x + off), snapv(p.y + off), a.w * k, a.h * k, {src:'asset:' + a.id, name:a.name.replace(/\.[^.]+$/, ''), ar:true}); A.markUsed(a.id); ids.push(n.id); off += 24; }
    if(added.length){ A.sel = ids; A.commit(); } return;
  }
  const asset = e.dataTransfer.getData('application/x-atelier-asset');
  if(asset){ const a = A.assetById(asset); if(a) A.insertAsset(a, p); return; }
  const type = e.dataTransfer.getData('application/x-atelier-type');
  if(type && A.TYPES[type]){ if(type === 'image'){ A.createAt('image', snapv(p.x), snapv(p.y)); } else { const n = A.addNode(type, snapv(p.x), snapv(p.y)); A.commit(); } }
});
new ResizeObserver(() => { A.applyView(); }).observe(viewport);
})();
/* Pinaxel UI: tools rail, layers, assets, inspector, menus, dialogs */
(function(){
'use strict';
const A = window.A, $ = A.$, $$ = A.$$, ic = A.icon;
const ui = A.ui = {};

/* ---------- toast ---------- */
ui.toast = A.toast = function(msg, err){
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(() => t.remove(), 260); }, err ? 3800 : 2000);
};

/* ---------- tooltips ---------- */
(function(){
  const tip = $('#tooltip'); let timer = null, cur = null;
  const show = el => { const t = el.getAttribute('data-tip'); if(!t) return; tip.textContent = t; tip.hidden = false;
    const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let x = r.left + r.width/2 - tr.width/2, y = r.bottom + 8; if(y + tr.height > innerHeight - 4) y = r.top - tr.height - 8;
    tip.style.left = A.clamp(x, 6, innerWidth - tr.width - 6) + 'px'; tip.style.top = Math.max(4, y) + 'px'; };
  const hide = () => { clearTimeout(timer); tip.hidden = true; cur = null; };
  document.addEventListener('pointerover', e => { if(e.pointerType === 'touch') return; const el = e.target.closest && e.target.closest('[data-tip]'); if(el === cur) return; hide(); if(el){ cur = el; timer = setTimeout(() => show(el), 380); } });
  document.addEventListener('pointerdown', hide); document.addEventListener('scroll', hide, true);
})();

/* ---------- menu ---------- */
const menuEl = $('#menu');
ui.closeMenu = () => { menuEl.hidden = true; menuEl.innerHTML = ''; };
ui.menu = function(items, x, y, anchor){
  menuEl.innerHTML = '';
  items.forEach(it => {
    if(it.sep){ const s = document.createElement('div'); s.className = 'msep'; menuEl.appendChild(s); return; }
    if(it.header){ const h = document.createElement('div'); h.className = 'mh'; h.textContent = it.header; menuEl.appendChild(h); return; }
    const b = document.createElement('button'); b.className = 'mi' + (it.danger ? ' danger' : ''); b.setAttribute('role', 'menuitem');
    b.innerHTML = (it.checked !== undefined ? (it.checked ? ic('check', 'chk') : '<span class="chk"></span>') : (it.icon ? ic(it.icon) : '<span class="ic"></span>')) + `<span>${A.esc(it.label)}</span>` + (it.kbd ? `<span class="mk">${A.esc(it.kbd)}</span>` : '');
    if(it.disabled) b.disabled = true;
    b.addEventListener('click', () => { ui.closeMenu(); setTimeout(() => it.run && it.run(), 0); });
    menuEl.appendChild(b);
  });
  menuEl.hidden = false;
  const r = {width:menuEl.offsetWidth, height:menuEl.offsetHeight};
  if(anchor){ const a = anchor.getBoundingClientRect(); x = Math.min(a.left, innerWidth - r.width - 8); y = a.bottom + 6; if(a.left + r.width > innerWidth - 8) x = a.right - r.width; }
  x = A.clamp(x, 8, innerWidth - r.width - 8); y = A.clamp(y, 8, innerHeight - r.height - 8);
  menuEl.style.left = x + 'px'; menuEl.style.top = y + 'px';
  const first = menuEl.querySelector('.mi:not([disabled])'); if(first && !anchor) first.blur();
};
document.addEventListener('pointerdown', e => { if(!menuEl.hidden && !menuEl.contains(e.target) && !e.target.closest('[aria-haspopup="menu"]')) ui.closeMenu(); }, true);
window.addEventListener('keydown', e => { if(e.key === 'Escape' && !menuEl.hidden){ ui.closeMenu(); e.stopPropagation(); } }, true);
window.addEventListener('blur', ui.closeMenu);
window.addEventListener('resize', ui.closeMenu);

ui.contextMenu = function(x, y, onEl, opts){
  const sel = A.topSel(), has = sel.length > 0;
  const one = sel.length === 1 ? sel[0] : null;
  const isLocked = n => { const f = A.find(n.id); return !f || A.effLocked(f); };
  const anyLocked = sel.some(n => n.locked), anyHidden = sel.some(n => n.visible === false);
  const items = [];
  if(opts && opts.layer){ const ln = opts.layer; items.push({label:'Rename', icon:'pencil', kbd:'F2', run:() => { const row = document.querySelector('#layers .layer[data-id="' + ln.id + '"]'); if(row) startRename(row, ln); }}); items.push({label:'Select', icon:'select', run:() => A.select([ln.id])}); items.push({sep:true}); }
  if(has){
    items.push({label: one && A.TYPES[one.type].textual ? 'Edit text' : one && one.type === 'image' ? 'Replace image…' : one && one.type === 'html' ? 'Edit HTML…' : 'Edit properties', icon:'pencil', kbd:'Enter', run: () => {
      if(one && A.TYPES[one.type].textual) A.editText(one.id);
      else if(one && one.type === 'image') ui.pickImage(src => { one.src = src; A.commit(); });
      else if(one && one.type === 'html') ui.editHtmlDialog(one);
      else { document.body.classList.add('rp-open'); A.renderInspector && 0; ui.layout(); } }});
    items.push({label:'Duplicate', icon:'duplicate', kbd:'Ctrl+D', run:A.duplicate});
    items.push({label:'Copy', icon:'copy', kbd:'Ctrl+C', run:A.copy});
  }
  items.push({label:'Paste', icon:'paste', kbd:'Ctrl+V', disabled:!A.hasClip(), run:A.paste});
  if(has){
    items.push({sep:true});
    items.push({label:'Group', icon:'group', kbd:'Ctrl+G', disabled:sel.length < 2, run:A.group});
    items.push({label:'Ungroup', icon:'ungroup', kbd:'Ctrl+Shift+G', disabled:!sel.some(A.canUngroup), run:A.ungroup});
    items.push({sep:true});
    items.push({label:'Bring forward', icon:'front', kbd:'Ctrl+]', run:() => A.order('fwd')});
    items.push({label:'Send backward', icon:'back', kbd:'Ctrl+[', run:() => A.order('bwd')});
    items.push({label:'Bring to front', icon:'front', kbd:'Ctrl+Shift+]', run:() => A.order('front')});
    items.push({label:'Send to back', icon:'back', kbd:'Ctrl+Shift+[', run:() => A.order('back')});
    items.push({sep:true});
    items.push({label: anyLocked ? 'Unlock' : 'Lock', icon: anyLocked ? 'unlock' : 'lock', kbd:'Ctrl+Shift+L', run:A.toggleLock});
    items.push({label: anyHidden ? 'Show' : 'Hide', icon: anyHidden ? 'eye' : 'eye-off', kbd:'Ctrl+Shift+H', run:A.toggleHide});
    items.push({label:'Delete', icon:'trash', kbd:'Del', danger:true, disabled:sel.every(n => isLocked(n)), run:A.deleteSel});
  } else { items.push({sep:true}); items.push({label:'Select all', icon:'select', kbd:'Ctrl+A', run:A.selectAll}); }
  ui.menu(items, x, y);
};

/* keyboard: keep Tab inside a modal dialog (wraps first<->last) */
A.trapTab = function(e, box){
  if(e.key !== 'Tab' || !box) return;
  const f = [...box.querySelectorAll('button,[href],input,select,textarea,[tabindex]')].filter(x => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && !x.closest('[hidden]'));
  if(!f.length){ e.preventDefault(); return; }
  const first = f[0], last = f[f.length - 1], cur = document.activeElement;
  if(!box.contains(cur)){ e.preventDefault(); first.focus(); }
  else if(e.shiftKey && cur === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && cur === last){ e.preventDefault(); first.focus(); }
};
/* ---------- dialogs ---------- */
ui.dialog = function({title, body, actions, wide, onOpen}){
  const root = $('#dialog-root'); const back = document.createElement('div'); back.className = 'dlg-back';
  const d = document.createElement('div'); d.className = 'dlg' + (wide ? ' wide' : ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
  d.innerHTML = `<header><h3>${A.esc(title)}</h3><button class="btn icon" aria-label="Close dialog">${ic('close')}</button></header><div class="dbody"></div><footer></footer>`;
  const bd = d.querySelector('.dbody'); if(typeof body === 'string') bd.innerHTML = body; else bd.appendChild(body);
  const opener = document.activeElement;
  const close = () => { if(!back.isConnected) return; back.remove(); try{ if(opener && opener.isConnected && opener !== document.body) opener.focus(); }catch(x){} };
  d.querySelector('header .btn').onclick = close;
  const ft = d.querySelector('footer');
  (actions || [{label:'Close'}]).forEach(a => { const b = document.createElement('button'); b.className = 'btn ' + (a.primary ? 'primary' : 'outline') + (a.danger ? ' danger' : ''); b.textContent = a.label;
    b.onclick = () => { const r = a.run ? a.run(d) : undefined; if(r !== false) close(); }; ft.appendChild(b); });
  back.appendChild(d); root.appendChild(back);
  back.addEventListener('pointerdown', e => { if(e.target === back) close(); });
  d.addEventListener('keydown', e => { A.trapTab(e, d); if(e.key === 'Escape'){ e.stopPropagation(); close(); } if(e.key === 'Enter' && e.target.tagName === 'INPUT'){ const p = ft.querySelector('.primary'); if(p) p.click(); } });
  const f = d.querySelector('input,textarea') || ft.querySelector('.primary') || ft.querySelector('button'); if(f) setTimeout(() => f.focus(), 30);
  if(onOpen) onOpen(d, close);
  return {close, el:d};
};
ui.promptText = function(title, value, cb, label){
  const b = document.createElement('div'); b.innerHTML = `<input class="in" aria-label="${A.escAttr(label || title)}" value="${A.escAttr(value || '')}">`;
  ui.dialog({title, body:b, actions:[{label:'Cancel'},{label:'Save', primary:true, run:() => { const v = b.querySelector('input').value.trim(); if(!v){ ui.toast('The name cannot be empty', true); return false; } cb(v); }}]});
  const i = b.querySelector('input'); setTimeout(() => i.select(), 40);
};
ui.confirm = function(title, text, okLabel, cb, danger){
  ui.dialog({title, body:`<p>${A.esc(text)}</p>`, actions:[{label:'Cancel'},{label:okLabel, primary:true, danger, run:() => { cb(); }}]});
};
ui.editHtmlDialog = function(n){
  const b = document.createElement('div'); b.innerHTML = `<p>HTML rendered inside this block. Scripts do not run on the canvas.</p><textarea class="ta mono" rows="9" spellcheck="false" aria-label="Custom HTML"></textarea>`;
  b.querySelector('textarea').value = n.html || '';
  ui.dialog({title:'Edit custom HTML', wide:true, body:b, actions:[{label:'Cancel'},{label:'Apply', primary:true, run:() => { n.html = b.querySelector('textarea').value; A.commit(); }}]});
};
ui.pickImage = function(cb0, title){
  const cb = s => { if(s && s.startsWith('asset:')) A.markUsed(s.slice(6)); cb0(s); };
  const b = document.createElement('div');
  b.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn outline" data-a="up">${ic('upload')}Upload from device</button></div>
   <div style="display:flex;gap:8px;margin-top:10px"><input class="in" placeholder="https://example.com/image.png" aria-label="Image URL"><button class="btn primary" data-a="url">Use URL</button></div>
   <div class="pick-grid"></div>`;
  const grid = b.querySelector('.pick-grid');
  let dlg;
  A.assets.forEach(a => { const c = document.createElement('button'); c.className = 'asset'; c.style.padding = '0'; c.title = a.name; c.setAttribute('aria-label', 'Use ' + a.name); c.innerHTML = `<img alt="" src="${A.escAttr(a.src)}"><span class="an">${A.esc(a.name)}</span>`; c.onclick = () => { dlg.close(); cb('asset:' + a.id); }; grid.appendChild(c); });
  if(!A.assets.length) grid.innerHTML = '<p class="hint" style="grid-column:1/-1;margin:0">No uploaded assets yet.</p>';
  dlg = ui.dialog({title:title || 'Choose image', wide:true, body:b, actions:[{label:'Cancel'}]});
  b.querySelector('[data-a=up]').onclick = () => { ui.pickFiles(async files => { const added = await A.importFiles(files); if(added.length){ dlg.close(); cb('asset:' + added[0].id); } }, false); };
  b.querySelector('[data-a=url]').onclick = () => { const u = b.querySelector('input').value.trim(); if(!/^https?:\/\//i.test(u) && !/^data:image\//i.test(u)){ ui.toast('Enter a full http(s) image URL', true); return; } dlg.close(); cb(u); };
};
ui.pickFiles = function(cb, multi){
  const fi = $('#file-input'); fi.multiple = multi !== false; fi.value = '';
  fi.onchange = () => { const f = [...fi.files]; if(f.length) cb(f); };
  fi.click();
};
ui.shortcutsDialog = function(){
  const rows = [['Tools',''],['Select / Hand / Text','V · H · T'],['Image / Shape / Rectangle','I · S · R'],['Circle / Line / Button / Frame','O · L · B · F'],['Pan','Space + drag'],
   ['Edit',''],['Copy / Paste / Duplicate','Ctrl+C · V · D'],['Undo / Redo','Ctrl+Z · Ctrl+Shift+Z'],['Select all','Ctrl+A'],['Delete','Del / Backspace'],['Nudge / Nudge 10','Arrows · Shift+Arrows'],
   ['Group / Ungroup','Ctrl+G · Ctrl+Shift+G'],['Forward / Backward','Ctrl+] · Ctrl+['],['To front / To back','Ctrl+Shift+] · [ '],['Edit text','Enter / double-click'],
   ['View',''],['Zoom in / out / 100%','Ctrl+= · Ctrl+- · Ctrl+0'],['Fit artboard / Zoom to selection / Fit to screen','Shift+1 · 2 · 3'],['Hold Alt while dragging','No snapping'],['Cancel drag / resize / rotate','Esc'],['Marquee: fully inside only','Alt + drag'],['Grid / Snap','Ctrl+\' · Ctrl+;'],['Preview','Ctrl+P'],['Save now','Ctrl+S'],['Fullscreen','Shift+F']];
  const b = document.createElement('div'); b.className = 'kbd-table';
  rows.forEach(r => { if(!r[1]){ b.innerHTML += `<div class="kbd-h">${A.esc(r[0])}</div>`; } else b.innerHTML += `<span>${A.esc(r[0])}</span><span>${A.esc(r[1])}</span>`; });
  ui.dialog({title:'Keyboard shortcuts', body:b, actions:[{label:'Done', primary:true}]});
};

/* ---------- tool rail ---------- */
const TOOLS = [
  ['select','select','Select','V'],['hand','hand','Hand (pan)','H'],null,
  ['text','text','Text','T'],['image','image','Image','I'],['shape','shape','Shape','S'],['rect','rect','Rectangle','R'],['circle','circle','Circle','O'],['line','line','Line','L'],['button','button','Button','B'],['frame','frame','Frame','F'],null,
  ['upload','upload','Upload asset',''],['assets','assets','Asset library','']
];
ui.renderTools = function(){
  const rail = $('#rail'); rail.innerHTML = '';
  TOOLS.forEach(t => {
    if(!t){ rail.insertAdjacentHTML('beforeend', '<div class="rail-sep"></div>'); return; }
    const b = document.createElement('button'); b.className = 'tool' + (A.tool === t[0] ? ' active' : '');
    b.dataset.tool = t[0]; b.setAttribute('data-tip', t[2] + (t[3] ? ` (${t[3]})` : '')); b.setAttribute('aria-label', t[2]);
    if(['select','hand','text','image','shape','rect','circle','line','button','frame'].includes(t[0])) b.setAttribute('aria-pressed', A.tool === t[0]);
    b.innerHTML = ic(t[1]) + `<span class="tl">${t[2].replace(' (pan)','')}</span><span class="tk">${t[3]}</span>`;
    b.onclick = () => {
      if(t[0] === 'upload'){ ui.pickFiles(async f => { const a = await A.importFiles(f); if(a.length){ ui.toast(a.length + ' asset' + (a.length > 1 ? 's' : '') + ' added'); ui.showTab('assets'); } }); }
      else if(t[0] === 'assets'){ ui.showTab('assets'); document.body.classList.add('lp-open'); ui.layout(); }
      else A.setTool(A.tool === t[0] && t[0] !== 'select' ? 'select' : t[0]);
    };
    rail.appendChild(b);
  });
  rail.insertAdjacentHTML('beforeend', '<div class="rail-spacer"></div>');
  const tg = document.createElement('button'); tg.className = 'tool'; tg.setAttribute('data-tip', A.settings.railExp ? 'Collapse toolbar' : 'Expand toolbar'); tg.setAttribute('aria-label', 'Collapse or expand toolbar'); tg.innerHTML = ic(A.settings.railExp ? 'panel-left' : 'sidebar') + '<span class="tl">Collapse</span>';
  tg.onclick = () => { A.settings.railExp = !A.settings.railExp; A.saveSettings(); ui.renderTools(); }; rail.appendChild(tg);
  rail.classList.toggle('expanded', !!A.settings.railExp);
};

/* ---------- left panel ---------- */
ui.showTab = function(name){
  $$('.tab').forEach(t => { const on = t.dataset.tab === name; t.classList.toggle('active', on); t.setAttribute('aria-selected', on); });
  $$('.tabpane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + name));
  if(name === 'assets') ui.renderAssets();
};
ui.renderInsert = function(){
  const g = $('#insert-grid'); g.innerHTML = '';
  ['text','heading','paragraph','image','rect','circle','ellipse','polygon','line','shape','button','frame','container','html'].forEach(t => {
    const b = document.createElement('button'); b.className = 'ins'; b.draggable = true; b.dataset.type = t; b.setAttribute('aria-label', 'Add ' + A.TYPES[t].label);
    b.innerHTML = ic(A.TYPES[t].icon) + A.TYPES[t].label;
    b.addEventListener('dragstart', e => { e.dataTransfer.setData('application/x-atelier-type', t); e.dataTransfer.effectAllowed = 'copy'; });
    b.onclick = () => { const c = A.insertCenter(); if(t === 'image'){ A.createAt('image', c.x - 160, c.y - 110); return; }
      const n = A.newNode(t); const ab = A.state.artboard; const cx = A.clamp(c.x, 0, ab.w), cy = A.clamp(c.y, 0, ab.h);
      A.addNode(t, Math.round(cx - n.w/2), Math.round(cy - n.h/2)); A.commit();
      if(A.TYPES[t].textual) setTimeout(() => A.editText(A.sel[0]), 30); };
    g.appendChild(b);
  });
  const ph = document.createElement('div'); ph.className = 'ins-head'; ph.textContent = 'Presets'; g.appendChild(ph);
  A.PRESETS.forEach((p, i) => {
    const b = document.createElement('button'); b.className = 'ins preset'; b.dataset.preset = p.id; b.setAttribute('aria-label', 'Add preset ' + p.label);
    b.innerHTML = ic(A.TYPES[p.type].icon) + p.label;
    b.onclick = () => { const c = A.insertCenter(); const n = A.addNode(p.type, 0, 0, null, null, JSON.parse(JSON.stringify(p.o)));
      const ab = A.state.artboard; n.x = Math.round(A.clamp(c.x - n.w/2, 0, Math.max(0, ab.w - n.w))); n.y = Math.round(A.clamp(c.y - n.h/2, 0, Math.max(0, ab.h - n.h))); n.name = A.uniqueName(p.label); A.sel = [n.id]; A.commit(); };
    g.appendChild(b);
  });
  const ih = document.createElement('div'); ih.className = 'ins-head'; ih.textContent = 'Icons'; g.appendChild(ih);
  const ig = document.createElement('div'); ig.id = 'icon-grid'; ig.style.cssText = 'grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px'; g.appendChild(ig);
  A.ICONS.forEach(ico => {
    const b = document.createElement('button'); b.className = 'ins icon-btn'; b.dataset.icon = ico[0]; b.title = ico[1]; b.setAttribute('aria-label', 'Add icon ' + ico[1]); b.style.cssText = 'padding:8px;display:flex;align-items:center;justify-content:center';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ico[2] + '</svg>';
    b.onclick = () => { const c = A.insertCenter(); const n = A.addNode('html', 0, 0, null, null, {w:48, h:48, html:A.iconSvg(ico[0])}); const ab = A.state.artboard;
      n.x = Math.round(A.clamp(c.x - 24, 0, Math.max(0, ab.w - 48))); n.y = Math.round(A.clamp(c.y - 24, 0, Math.max(0, ab.h - 48))); n.name = A.uniqueName(ico[1] + ' icon'); A.sel = [n.id]; A.commit(); };
    ig.appendChild(b);
  });
};
/* Icon library: simple 24x24 line icons (stroke, no fill). An icon is inserted as a normal Custom HTML block holding inline SVG, so it exports as plain SVG and needs no new saved field. Colour: change `color:` in the block's style. */
A.ICONS = [
  ['check', 'Check', '<path d="M20 6 9 17l-5-5"/>'],
  ['x', 'Close', '<path d="M18 6 6 18M6 6l12 12"/>'],
  ['plus', 'Plus', '<path d="M12 5v14M5 12h14"/>'],
  ['minus', 'Minus', '<path d="M5 12h14"/>'],
  ['arrow-right', 'Arrow right', '<path d="M5 12h14M13 6l6 6-6 6"/>'],
  ['arrow-left', 'Arrow left', '<path d="M19 12H5M11 6l-6 6 6 6"/>'],
  ['arrow-up', 'Arrow up', '<path d="M12 19V5M6 11l6-6 6 6"/>'],
  ['arrow-down', 'Arrow down', '<path d="M12 5v14M6 13l6 6 6-6"/>'],
  ['chevron-right', 'Chevron right', '<path d="m9 6 6 6-6 6"/>'],
  ['chevron-down', 'Chevron down', '<path d="m6 9 6 6 6-6"/>'],
  ['menu', 'Menu', '<path d="M4 6h16M4 12h16M4 18h16"/>'],
  ['search', 'Search', '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'],
  ['home', 'Home', '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>'],
  ['user', 'User', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'],
  ['mail', 'Mail', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
  ['phone', 'Phone', '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'],
  ['heart', 'Heart', '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>'],
  ['star', 'Star', '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],
  ['calendar', 'Calendar', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  ['clock', 'Clock', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  ['link', 'Link', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  ['download', 'Download', '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'],
  ['upload', 'Upload', '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'],
  ['globe', 'Globe', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'],
  ['code', 'Code', '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'],
  ['play', 'Play', '<path d="M7 4v16l13-8z"/>'],
  ['lock', 'Lock', '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'],
  ['bell', 'Bell', '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'],
  ['shield', 'Shield', '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>'],
  ['cart', 'Cart', '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>'],
  ['image', 'Picture', '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>']
];
A.iconSvg = (name, size) => { const i = A.ICONS.find(x => x[0] === name); if(!i) return ''; const z = size ? ' width="' + size + '" height="' + size + '"' : ' width="100%" height="100%"'; return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"' + z + ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;color:#111111">' + i[2] + '</svg>'; };
A.PRESETS = [
  {id:'title', label:'Large title', type:'heading', o:{text:'Large title', ts:'heading', fs:64, fw:'800', w:560, h:80, lh:1.1, ls:-1.5}},
  {id:'section', label:'Section heading', type:'heading', o:{text:'Section heading', ts:'heading', fs:36, fw:'700', w:420, h:50, lh:1.2, ls:-0.5}},
  {id:'subtitle', label:'Subtitle', type:'heading', o:{text:'Subtitle goes here', ts:'subheading', fs:24, fw:'500', color:'#555555', w:420, h:36, lh:1.3, ls:0}},
  {id:'body', label:'Body text', type:'paragraph', o:{text:'Body text. Double-click to edit it.', ts:'paragraph', w:360, h:72}},
  {id:'caption', label:'Caption', type:'text', o:{text:'Caption text', ts:'caption', fs:12, fw:'500', color:'#6b7280', ls:0.3, w:200, h:20}},
  {id:'btn1', label:'Primary button', type:'button', o:{text:'Get started', fill:'#111111', color:'#ffffff', hfill:'#333333'}},
  {id:'btn2', label:'Secondary button', type:'button', o:{text:'Learn more', fill:'', color:'#111111', bw:2, bc:'#111111', hfill:'#f0f0f0'}},
  {id:'card1', label:'Rounded card', type:'rect', o:{w:280, h:180, fill:'#ffffff', br:20, bw:1, bc:'#e4e4e7', sh:{x:0,y:8,b:24,c:'rgba(0,0,0,0.12)'}}},
  {id:'card2', label:'Square card', type:'rect', o:{w:280, h:180, fill:'#ffffff', br:0, bw:1, bc:'#d4d4d8', sh:{x:0,y:4,b:12,c:'rgba(0,0,0,0.10)'}}},
  {id:'circle', label:'Circle', type:'circle', o:{w:120, h:120, fill:'#7b8bff'}},
  {id:'divider', label:'Divider', type:'line', o:{w:360, h:2, fill:'#d4d4d8', br:1}}
];

let assetTimer = null;
ui.scheduleAssets = function(){ if(!document.querySelector('#pane-assets.active')) return; clearTimeout(assetTimer); assetTimer = setTimeout(ui.renderAssets, 120); };
ui.assetProgress = function(i, n, name){ const s = $('#asset-status'); if(!s) return; if(!n){ s.hidden = true; s.innerHTML = ''; return; } s.hidden = false; s.innerHTML = `<div class="bar"><i style="width:${Math.round(i / n * 100)}%"></i></div><span>Uploading ${i} of ${n}: ${A.esc(name)}</span>`; };
const fmtBytes = b => !b ? '' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
function assetBytes(a){ if(a.bytes) return a.bytes; const m = /^data:[^,]*;base64,(.*)$/.exec(a.src || ''); return m ? Math.round(m[1].length * 0.75) : 0; }
function filteredAssets(use){
  const u = A.assetUI; let list = A.visibleAssets();
  if(u.folder === '') list = list.filter(a => !a.folder); else if(u.folder !== 'all') list = list.filter(a => a.folder === u.folder);
  if(u.type !== 'all') list = list.filter(a => A.assetExt(a) === u.type);
  if(u.show === 'fav') list = list.filter(a => a.fav);
  if(u.show === 'recent') list = list.filter(a => a.used);
  if(u.show === 'unused') list = list.filter(a => !use.get(a.id));
  if(u.q){ const q = u.q.toLowerCase(); list = list.filter(a => a.name.toLowerCase().includes(q) || (a.tags || '').toLowerCase().includes(q)); }
  const by = {added:(a, b) => (b.added || 0) - (a.added || 0), oldest:(a, b) => (a.added || 0) - (b.added || 0), name:(a, b) => a.name.localeCompare(b.name, undefined, {numeric:true}), nameDesc:(a, b) => b.name.localeCompare(a.name, undefined, {numeric:true}), size:(a, b) => assetBytes(b) - assetBytes(a), used:(a, b) => (b.used || 0) - (a.used || 0)};
  list.sort(u.show === 'recent' && u.sort === 'added' ? by.used : by[u.sort] || by.added); return list;
}
const thumbQueue = []; let thumbRun = false;
async function runThumbs(){ if(thumbRun) return; thumbRun = true;
  while(thumbQueue.length){ const a = thumbQueue.shift(); if(a.thumb !== undefined) continue; const sz = {w:a.w, h:a.h}; a.thumb = await A.makeThumb(a.src, sz); A.idb.put(a); document.querySelectorAll('.asset[data-id="' + a.id + '"] img.th').forEach(im => { if(a.thumb) im.src = a.thumb; }); await new Promise(r => setTimeout(r, 0)); }
  thumbRun = false; }
function renderFolders(){
  const u = A.assetUI, host = $('#asset-folders'); if(!host) return; const names = new Set(A.folders); A.assets.forEach(a => { if(a.folder) names.add(a.folder); }); A.folders = [...names]; 
  const chip = (f, label) => `<button class="chip${u.folder === f ? ' on' : ''}" data-f="${A.escAttr(f)}" aria-pressed="${u.folder === f}">${A.esc(label)}</button>`;
  host.innerHTML = chip('all', 'All') + chip('', 'Unfiled') + A.folders.map(f => chip(f, f)).join('') + `<button class="chip add" id="folder-new" aria-label="New folder" data-tip="New folder">${ic('plus')}</button>` + (u.folder !== 'all' && u.folder !== '' ? `<button class="chip add" id="folder-ren" aria-label="Rename folder" data-tip="Rename folder">${ic('pencil')}</button><button class="chip add" id="folder-del" aria-label="Delete folder" data-tip="Delete folder">${ic('trash')}</button>` : '');
}
function folderNameOk(v, except){ v = (v || '').replace(/\s+/g, ' ').trim().slice(0, 40); if(!v){ ui.toast('Folder name cannot be empty', true); return null; } if(A.folders.some(f => f.toLowerCase() === v.toLowerCase() && f !== except)){ ui.toast('A folder with that name already exists', true); return null; } return v; }
ui.renderAssets = function(){
  const u = A.assetUI, g = $('#asset-grid'); if(!g) return; clearTimeout(assetTimer);
  const q = $('#asset-q'); if(q && document.activeElement !== q) q.value = u.q;
  ['asset-filter:type', 'asset-show:show', 'asset-sort:sort'].forEach(x => { const [id, k] = x.split(':'); const e = $('#' + id); if(e) e.value = u[k]; });
  const vt = $('#asset-view'); if(vt){ vt.setAttribute('aria-pressed', u.view === 'list'); vt.setAttribute('data-tip', u.view === 'list' ? 'Grid view' : 'List view'); }
  renderFolders();
  const use = A.usageMap(), all = A.visibleAssets(), list = filteredAssets(use);
  const cnt = $('#asset-count'); if(cnt) cnt.textContent = list.length === all.length ? all.length + ' asset' + (all.length === 1 ? '' : 's') : list.length + ' of ' + all.length;
  g.className = 'asset-grid' + (u.view === 'list' ? ' list' : ''); g.innerHTML = '';
  if(!list.length){ g.innerHTML = '<div class="empty" style="grid-column:1/-1">' + (all.length ? 'No assets match these filters.' : 'No assets yet. Upload images, drop files here, or add one from a URL.') + '</div>'; renderPreview(use); return; }
  list.slice(0, u.limit).forEach(a => {
    const n = use.get(a.id) || 0; const d = document.createElement('div'); d.className = 'asset' + (u.sel === a.id ? ' sel' : ''); d.dataset.id = a.id; d.draggable = true; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-label', 'Asset ' + a.name + (n ? ', in use' : '')); d.setAttribute('aria-pressed', u.sel === a.id);
    const th = a.thumb || (a.thumb === undefined && a.src.startsWith('data:') && (a.w > 200 || a.h > 200) ? '' : a.src);
    if(a.thumb === undefined && a.src.startsWith('data:image/') && !/svg/.test(a.src.slice(0, 20)) && (a.w > 200 || a.h > 200)){ thumbQueue.push(a); }
    d.innerHTML = `<img class="th" alt="" loading="lazy" decoding="async" ${th ? `src="${A.escAttr(th)}"` : `src="${A.escAttr(a.src)}"`}>${n ? '<span class="used">In use</span>' : ''}<button class="af${a.fav ? ' on' : ''}" aria-label="${a.fav ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${!!a.fav}" data-tip="Favorite">${ic('check')}</button><span class="an">${A.esc(a.name)}</span><span class="am">${A.assetExt(a).toUpperCase()} · ${a.w}×${a.h}${assetBytes(a) ? ' · ' + fmtBytes(assetBytes(a)) : ''}</span><button class="ad" aria-label="Delete ${A.escAttr(a.name)}" data-tip="Delete asset">${ic('trash')}</button>`;
    d.addEventListener('dragstart', e => { e.dataTransfer.setData('application/x-atelier-asset', a.id); e.dataTransfer.effectAllowed = 'copy'; });
    d.addEventListener('click', e => { if(e.target.closest('.ad')){ e.stopPropagation(); ui.askDeleteAssets([a.id]); return; } if(e.target.closest('.af')){ e.stopPropagation(); a.fav = !a.fav; A.idb.put(a); ui.renderAssets(); return; } u.sel = a.id; g.querySelectorAll('.asset.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }); d.classList.add('sel'); d.setAttribute('aria-pressed', 'true'); renderPreview(use); });
    d.addEventListener('dblclick', e => { if(e.target.closest('button')) return; A.insertAsset(a); });
    d.addEventListener('keydown', e => { if(e.key === 'Enter'){ A.insertAsset(a); } if(e.key === ' '){ e.preventDefault(); d.click(); } if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); ui.askDeleteAssets([a.id]); } });
    g.appendChild(d);
  });
  if(list.length > u.limit){ const m = document.createElement('button'); m.className = 'btn outline'; m.style.gridColumn = '1/-1'; m.textContent = 'Show more (' + (list.length - u.limit) + ')'; m.onclick = () => { u.limit += 120; ui.renderAssets(); }; g.appendChild(m); }
  renderPreview(use); runThumbs();
};
function renderPreview(use){
  const u = A.assetUI, host = $('#asset-preview'); if(!host) return; const a = u.sel && A.assetById(u.sel);
  if(!a || a.hidden){
    if(!A.visibleAssets().length){ host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false; host.innerHTML = '<div class="pv-meta"><b>No asset selected</b><span>Click an asset to select it. Double-click it, or press Insert, to add it to the canvas. Nothing is added by a single click.</span></div><div class="pv-act"><button class="btn primary sm" data-p="ins" disabled aria-disabled="true" data-tip="Select an asset first">Insert</button></div>'; return;
  }
  const n = (use || A.usageMap()).get(a.id) || 0; const t = A.selLeaves(); const one = t.length === 1 && t[0].type === 'image' && !A.effLocked(A.find(t[0].id)) ? t[0] : null;
  host.hidden = false;
  host.innerHTML = `<div class="pv-img"><img alt="" src="${A.escAttr(a.src)}"></div><div class="pv-meta"><b title="${A.escAttr(a.name)}">${A.esc(a.name)}</b><span>${A.assetExt(a).toUpperCase()} · ${a.w}×${a.h}${assetBytes(a) ? ' · ' + fmtBytes(assetBytes(a)) : ''}</span><span>${n ? 'Used ' + n + (n === 1 ? ' time' : ' times') + ' on the canvas' : 'Not used on the canvas'}${a.volatile ? ' · session only' : ''}</span></div>
   <div class="pv-act"><button class="btn primary sm" data-p="ins">Insert</button><button class="btn outline sm" data-p="rep" ${one ? '' : 'disabled'} data-tip="${one ? 'Swap the selected image for this asset' : 'Select one image element first'}">Replace selected</button><button class="btn outline sm" data-p="ren">Rename</button><button class="btn outline sm danger" data-p="del">Delete</button></div>
   <label class="fld"><select aria-label="Move to folder"><option value="">Unfiled</option>${A.folders.map(f => `<option value="${A.escAttr(f)}">${A.esc(f)}</option>`).join('')}</select></label>
   <label class="fld"><input type="text" placeholder="Tags, comma separated" aria-label="Asset tags" value="${A.escAttr(a.tags || '')}"></label>`;
  host.querySelector('select').value = a.folder || '';
  host.querySelector('select').onchange = e => { a.folder = e.target.value; A.idb.put(a); ui.renderAssets(); };
  host.querySelector('input').onchange = e => { a.tags = e.target.value.slice(0, 120); A.idb.put(a); };
  host.querySelector('input').onkeydown = e => e.stopPropagation();
  host.querySelector('[data-p=ins]').onclick = () => A.insertAsset(a);
  host.querySelector('[data-p=rep]').onclick = () => { const tt = A.selLeaves(); if(tt.length !== 1 || tt[0].type !== 'image'){ ui.toast('Select one image element on the canvas first', true); return; } tt[0].src = 'asset:' + a.id; A.markUsed(a.id); A.commit(); ui.toast('Image replaced'); };
  host.querySelector('[data-p=ren]').onclick = () => ui.promptText('Rename asset', a.name, v => { v = (v || '').replace(/\s+/g, ' ').trim().slice(0, 80); if(!v){ ui.toast('Asset name cannot be empty', true); return; } if(A.assets.some(o => o !== a && o.name.toLowerCase() === v.toLowerCase())){ ui.toast('Another asset already has that name', true); return; } a.name = v; A.idb.put(a); ui.renderAssets(); }, 'Asset name');
  host.querySelector('[data-p=del]').onclick = () => ui.askDeleteAssets([a.id]);
}
ui.askDeleteAssets = function(ids){
  const use = A.usageMap(); const inUse = ids.filter(id => use.get(id)); const names = ids.map(id => (A.assetById(id) || {}).name).filter(Boolean);
  const txt = (ids.length === 1 ? '"' + names[0] + '" will be removed from the library.' : ids.length + ' assets will be removed from the library.') + (inUse.length ? ' ' + inUse.length + ' of them ' + (inUse.length === 1 ? 'is' : 'are') + ' used on the canvas. Those elements keep their image and stay intact.' : ' Nothing on the canvas uses them.');
  ui.confirm('Delete ' + (ids.length === 1 ? 'asset' : ids.length + ' assets'), txt, 'Delete', async () => { await A.deleteAssets(ids); ui.toast(ids.length === 1 ? 'Asset deleted' : ids.length + ' assets deleted'); }, true);
};
ui.cleanUnused = function(){
  const use = A.usageMap(); const unused = A.visibleAssets().filter(a => !use.get(a.id)); if(!unused.length){ ui.toast('No unused assets'); return; }
  ui.askDeleteAssets(unused.map(a => a.id));
};
function bindAssetTools(){
  const u = A.assetUI; let qt = null;
  $('#asset-q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { u.q = e.target.value.trim(); u.limit = 120; ui.renderAssets(); }, 120); });
  $('#asset-filter').onchange = e => { u.type = e.target.value; u.limit = 120; ui.renderAssets(); };
  $('#asset-show').onchange = e => { u.show = e.target.value; u.limit = 120; ui.renderAssets(); };
  $('#asset-sort').onchange = e => { u.sort = e.target.value; ui.renderAssets(); };
  $('#asset-view').onclick = () => { u.view = u.view === 'list' ? 'grid' : 'list'; try{ localStorage.setItem('atelier.assetview', u.view); }catch(e){} ui.renderAssets(); };
  try{ u.view = localStorage.getItem('atelier.assetview') === 'list' ? 'list' : 'grid'; }catch(e){}
  $('#asset-folders').addEventListener('click', e => { const b = e.target.closest('button'); if(!b) return;
    if(b.id === 'folder-new'){ ui.promptText('New folder', '', v => { v = folderNameOk(v); if(!v) return; A.folders.push(v); A.saveFolders(); u.folder = v; ui.renderAssets(); }, 'Folder name'); return; }
    if(b.id === 'folder-ren'){ const old = u.folder; ui.promptText('Rename folder', old, v => { v = folderNameOk(v, old); if(!v) return; A.folders = A.folders.map(f => f === old ? v : f); A.assets.forEach(a => { if(a.folder === old){ a.folder = v; A.idb.put(a); } }); A.saveFolders(); u.folder = v; ui.renderAssets(); }, 'Folder name'); return; }
    if(b.id === 'folder-del'){ const old = u.folder; ui.confirm('Delete folder', 'The folder "' + old + '" is removed. Its assets move to Unfiled and are not deleted.', 'Delete folder', () => { A.assets.forEach(a => { if(a.folder === old){ a.folder = ''; A.idb.put(a); } }); A.folders = A.folders.filter(f => f !== old); A.saveFolders(); u.folder = 'all'; ui.renderAssets(); ui.toast('Folder deleted'); }, true); return; }
    if(b.dataset.f !== undefined){ u.folder = b.dataset.f; u.limit = 120; ui.renderAssets(); } });
  const pane = $('#pane-assets');
  ['dragenter', 'dragover'].forEach(ev => pane.addEventListener(ev, e => { if([...(e.dataTransfer.types || [])].includes('Files')){ e.preventDefault(); pane.classList.add('dropping'); } }));
  pane.addEventListener('dragleave', e => { if(!pane.contains(e.relatedTarget)) pane.classList.remove('dropping'); });
  pane.addEventListener('drop', async e => { const files = [...(e.dataTransfer.files || [])]; pane.classList.remove('dropping'); if(!files.length) return; e.preventDefault(); const added = await A.importFiles(files); if(added.length) ui.toast(added.length + ' asset' + (added.length > 1 ? 's' : '') + ' added'); });
}

ui.bindAssetTools = bindAssetTools;

/* layers */
let dragId = null, expanded = new Set();
ui.renderLayerActions = function(){
  const bar = $('#layer-actions'); const sel = A.topSel();
  const defs = [['group','Group','group',A.group,sel.length < 2],['ungroup','Ungroup','ungroup',A.ungroup,!sel.some(A.canUngroup)],['duplicate','Duplicate','duplicate',A.duplicate,!sel.length],['trash','Delete','trash',A.deleteSel,!sel.length],
    ['lock','Lock / unlock selected','lock',A.toggleLock,!sel.length,1],['eye-off','Hide / show selected','eye-off',A.toggleHide,!sel.length,1],['eye','Show all layers','eye',() => A.setAllVisible(true),!A.state.root.length,1],['grid','Hide all layers','eye-off',() => A.setAllVisible(false),!A.state.root.length,1]];
  bar.innerHTML = ''; defs.forEach(d => { const b = document.createElement('button'); b.className = 'btn sm' + (d[0] === 'trash' ? ' danger' : '') + (d[5] ? ' icon-only' : ''); b.setAttribute('data-tip', d[1]); b.setAttribute('aria-label', d[1]); b.dataset.act = d[1]; b.innerHTML = ic(d[2]) + (d[5] ? (d[1] === 'Hide all layers' ? '<span class="mini">all</span>' : d[1] === 'Show all layers' ? '<span class="mini">all</span>' : '') : d[1]); b.disabled = d[4]; b.onclick = d[3]; bar.appendChild(b); });
};
ui.renderLayers = function(){
  ui.renderLayerActions();
  const host = $('#layers'); if(host.contains(document.activeElement) && document.activeElement.tagName === 'INPUT'){ ui.__layerSig = null; return; }
  const sigRefs = [], sigParts = [A.sel.join(','), A.state.root.length ? 1 : 0];
  (function sw(nodes, d){ for(let i = nodes.length - 1; i >= 0; i--){ const n = nodes[i]; sigRefs.push(n); const ka = A.kidArr(n);
    sigParts.push(d + ':' + n.id + ':' + n.name + ':' + n.type + ':' + (n.visible === false ? 'h' : '') + (n.locked ? 'l' : '') + (n.hid ? 'x' : '') + ':' + (n.type === 'image' ? A.srcThumb(n.src) : '') + ':' + (ka ? (expanded.has(n.id) ? 'o' : 'c') + ka.length : ''));
    if(ka && expanded.has(n.id)) sw(ka, d + 1); } })(A.state.root, 0);
  const sig = sigParts.join('|');
  const lr = ui.__layerSig;
  if(lr && lr.sig === sig && lr.host === host && host.firstChild && dragId === null && !host.querySelector('input') && lr.refs.length === sigRefs.length && lr.refs.every((r, i) => r === sigRefs[i])) return;
  ui.__layerSig = {sig, host, refs: sigRefs};
  const frag = document.createDocumentFragment();
  host.innerHTML = '';
  if(!A.state.root.length){ host.innerHTML = '<div class="empty">No layers yet.<br>Add elements from the toolbar.</div>'; return; }
  const selSet = new Set(A.sel);
  const draw = (nodes, depth) => {
    for(let i = nodes.length - 1; i >= 0; i--){
      const n = nodes[i]; const row = document.createElement('div');
      const kidsA = A.kidArr(n), isG = !!kidsA && (!!n.children || kidsA.length > 0), canIn = !!kidsA, open = expanded.has(n.id);
      row.className = 'layer' + (selSet.has(n.id) ? ' selected' : '') + (n.visible === false ? ' hidden-l' : '');
      row.style.paddingLeft = (depth * 14 + 2) + 'px'; row.dataset.id = n.id; row.draggable = true; row.setAttribute('role', 'treeitem'); row.setAttribute('aria-selected', selSet.has(n.id)); row.setAttribute('aria-label', n.name);
      row.tabIndex = 0;
      row.innerHTML = `<span class="grip">${ic('grip')}</span><button class="twist ${isG ? (open ? 'open' : '') : 'none'}" aria-label="${open ? 'Collapse' : 'Expand'} ${n.children ? 'group' : 'frame'}" tabindex="-1">${ic('chevron')}</button>${n.type === 'image' && A.srcThumb(n.src) ? `<img class="ti thumb" alt="" loading="lazy" decoding="async" src="${A.escAttr(A.srcThumb(n.src))}">` : ic(A.TYPES[n.type].icon, 'ti')}<span class="nm">${A.esc(n.name)}</span>
       <button class="la act" data-a="dup" data-tip="Duplicate" aria-label="Duplicate layer">${ic('duplicate')}</button><button class="la act" data-a="del" data-tip="Delete" aria-label="Delete layer">${ic('trash')}</button>
       <button class="la ${n.locked ? 'on' : 'act'}" data-a="lock" data-tip="${n.locked ? 'Unlock' : 'Lock'}" aria-label="${n.locked ? 'Unlock' : 'Lock'} layer" aria-pressed="${!!n.locked}">${ic(n.locked ? 'lock' : 'unlock')}</button>
       <button class="la ${n.visible === false ? 'on' : ''}" data-a="vis" data-tip="${n.visible === false ? 'Show' : 'Hide'}" aria-label="${n.visible === false ? 'Show' : 'Hide'} layer" aria-pressed="${n.visible === false}">${ic(n.visible === false ? 'eye-off' : 'eye')}</button>`;
      row.addEventListener('click', e => {
        const b = e.target.closest('button'); const id = n.id;
        if(b && b.classList.contains('twist')){ if(isG){ open ? expanded.delete(id) : expanded.add(id); ui.renderLayers(); } return; }
        if(b && b.dataset.a){ const a = b.dataset.a;
          if(a === 'vis'){ n.visible = n.visible === false; A.commit(); }
          else if(a === 'lock'){ n.locked = !n.locked; A.commit(); }
          else if(a === 'dup'){ A.sel = [id]; A.duplicate(); }
          else if(a === 'del'){ A.sel = [id]; A.deleteSel(); } return; }
        if(e.detail >= 2 && !e.shiftKey && !e.ctrlKey && !e.metaKey){ /* the row is rebuilt on every selection change, so a native dblclick can land on a detached node: use the click count instead */
          if(!A.sel.includes(id)) A.select([id]); const live = host.querySelector('.layer[data-id="' + id + '"]'); if(live && live.querySelector('.nm')) startRename(live, n); return; }
        if(e.shiftKey || e.ctrlKey || e.metaKey) A.select([id], true); else A.select([id]);
      });
      row.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if(!A.sel.includes(n.id)) A.select([n.id]); ui.contextMenu(e.clientX, e.clientY, true, {layer:n}); });
      row.addEventListener('keydown', e => { if(e.target === row && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End')){ const rs = [...host.querySelectorAll('.layer')]; const i = rs.indexOf(row); const j = e.key === 'Home' ? 0 : e.key === 'End' ? rs.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1); if(rs[j]){ e.preventDefault(); rs[j].focus(); } return; } if(e.key === 'Enter' && e.target === row){ A.select([n.id]); } if(e.key === 'F2'){ startRename(row, n); } if(e.key === ' ' && e.target === row){ e.preventDefault(); A.select([n.id]); } });
      row.addEventListener('dragstart', e => { dragId = n.id; row.classList.add('dragging'); e.dataTransfer.setData('text/plain', n.id); e.dataTransfer.effectAllowed = 'move'; });
      row.addEventListener('dragend', () => { dragId = null; $$('.layer').forEach(r => r.classList.remove('dragging', 'drop-above', 'drop-below', 'drop-inside')); });
      row.addEventListener('dragover', e => { if(!dragId || dragId === n.id) return; const f = A.find(n.id); if(f && f.path.some(p => p.id === dragId)) return; e.preventDefault();
        const r = row.getBoundingClientRect(), y = (e.clientY - r.top) / r.height; const z = canIn && y > .28 && y < .72 ? 'inside' : y < .5 ? 'above' : 'below';
        row.classList.remove('drop-above', 'drop-below', 'drop-inside'); row.classList.add('drop-' + z); row.dataset.z = z; });
      row.addEventListener('dragleave', () => row.classList.remove('drop-above', 'drop-below', 'drop-inside'));
      row.addEventListener('drop', e => { e.preventDefault(); const z = row.dataset.z; row.classList.remove('drop-above', 'drop-below', 'drop-inside'); if(dragId && z){ if(z === 'inside') expanded.add(n.id); const ids = A.sel.includes(dragId) && A.sel.length > 1 ? A.sel.slice() : [dragId]; A.moveNodes(ids, n.id, z); } });
      frag.appendChild(row);
      if(isG && open) draw(kidsA, depth + 1);
    }
  };
  // auto-expand ancestors of selected nodes
  A.sel.forEach(id => { const f = A.find(id); if(f) f.path.forEach(p => expanded.add(p.id)); });
  draw(A.state.root, 0); host.appendChild(frag);
  const se = host.querySelector('.layer.selected'); if(se && se.scrollIntoView) se.scrollIntoView({block:'nearest'});
};
function startRename(row, n){
  const nm = row.querySelector('.nm'); const inp = document.createElement('input'); inp.className = 'nm-input'; inp.maxLength = 60; inp.value = n.name; inp.setAttribute('aria-label', 'Layer name');
  nm.replaceWith(inp); inp.focus(); inp.select();
  const done = ok => { if(inp._d) return; inp._d = true; try{ inp.blur(); }catch(e){} const v = inp.value.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); if(ok && v){ if(v !== n.name){ n.name = v; A.commit(); } else ui.renderLayers(); } else { if(ok) ui.toast('A layer name cannot be empty', true); ui.renderLayers(); } };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter') done(true); if(e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true)); inp.addEventListener('pointerdown', e => e.stopPropagation()); inp.addEventListener('dblclick', e => e.stopPropagation());
}

/* ---------- floating bar + toolbar ---------- */
ui.renderFloat = function(){
  $('#fb-grid').setAttribute('aria-pressed', A.settings.grid); $('#fb-snap').setAttribute('aria-pressed', A.settings.snap);
  const has = A.sel.length > 0; ['#fb-front', '#fb-fwd', '#fb-bwd', '#fb-back'].forEach(s => { $(s).disabled = !has; $(s).classList.toggle('disabled', !has); });
};
ui.renderToolbar = function(){
  $('#btn-undo').disabled = !A.canUndo(); $('#btn-redo').disabled = !A.canRedo();
  $('#btn-undo').classList.toggle('disabled', !A.canUndo()); $('#btn-redo').classList.toggle('disabled', !A.canRedo());
  $('#project-name').textContent = A.state.name; document.title = A.state.name + ' \u00b7 Pinaxel';
};
ui.toggleGrid = () => { A.settings.grid = !A.settings.grid; A.saveSettings(); A.renderCanvas(); ui.renderFloat(); };
ui.toggleSnap = () => { A.settings.snap = !A.settings.snap; A.saveSettings(); ui.renderFloat(); ui.toast('Snap to grid ' + (A.settings.snap ? 'on' : 'off')); };
ui.toggleFullscreen = () => { if(document.fullscreenElement) document.exitFullscreen(); else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => ui.toast('Fullscreen is not available here', true)); else ui.toast('Fullscreen is not supported', true); };
ui.setTheme = t => { A.settings.theme = t; document.body.dataset.theme = t; A.saveSettings(); document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#101113' : '#ffffff'; };
ui.layout = function(){
  /* on small screens only one drawer is open at a time */
  const small = innerWidth <= 980;
  if(small && document.body.classList.contains('lp-open') && document.body.classList.contains('rp-open')){ if(ui._last === 'l') document.body.classList.remove('rp-open'); else document.body.classList.remove('lp-open'); }
  A.settings.lp = document.body.classList.contains('lp-open'); A.settings.rp = document.body.classList.contains('rp-open');
  if(!small) A.saveSettings();
  setTimeout(() => { if(A.mode !== 'code') A.applyView(); }, 230);
};

/* ---------- inspector ---------- */
const INS = {built:false, fields:{}}; ui.INS = INS;
const get = (n, p) => p.split('.').reduce((o, k) => o == null ? o : o[k], n);
const setp = (n, p, v) => { const ks = p.split('.'); let o = n; while(ks.length > 1) o = o[ks.shift()]; o[ks[0]] = v; };
function toHex(c){
  if(!c) return '#000000'; if(/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if(/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map(x => x + x).join('').toLowerCase();
  const m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(c); if(m) return '#' + [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join('');
  return '#000000';
}
function targets(){ return A.selLeaves(); }
function applyProp(prop, val, commit){
  const ts = targets(); if(!ts.length) return;
  if(prop === 'href'){ const h = A.safeHref(val); if(h === null){ ui.toast('That link type is not allowed. Use http(s), mailto, tel, # or a relative path.', true); return; } }
  ts.forEach(n => { if(prop.startsWith('sh.') || get(n, prop) !== undefined || ['text','html','src','clip'].includes(prop) || A.TYPES[n.type].textual && /^(ff|fs|fw|lh|ls|ta|color|td|italic|tt|va|wrap|ts)$/.test(prop)){
    if(prop === 'text') A.shiftRt(n, n.text, val);
    setp(n, prop, val);
    if(prop === 'ts' && A.TSTYLES[val] && A.TYPES[n.type].textual) Object.assign(n, A.TSTYLES[val]);
    else if(A.TYPES[n.type].textual && /^(fs|fw|lh|ls)$/.test(prop) && n.ts !== 'custom') n.ts = 'custom';
    if(prop === 'sides') n.sides = A.clamp(Math.round(val) || 5, 3, 24);
  } });
  if(commit && /^(fill|bc|color|sh\.c|hfill|hcolor)$/.test(prop) && typeof val === 'string' && val) A.pushRecent(val);
  if(commit) A.commit(); else A.live();
}
function transformProp(prop, val, commit){
  const tops = A.topSel(); if(!tops.length) return; const leaves = targets();
  if(prop === 'rot' && A.hasKidsIn(tops)){ A.ui.toast('Frames that contain layers cannot be rotated yet'); A.ui.renderInspector(); return; }
  if(leaves.length === 1 && tops.length === 1 && !tops[0].children){
    const n = leaves[0];
    if(prop === 'w' || prop === 'h'){ val = Math.max(1, val); const r = n.w / n.h; if(n.ar){ if(prop === 'w'){ n.h = A.round(val / r); } else { n.w = A.round(val * r); } } }
    if((prop === 'x' || prop === 'y') && n.kids){ const d = val - n[prop]; n.kids.forEach(k => A.translate(k, prop === 'x' ? d : 0, prop === 'y' ? d : 0)); }
    n[prop] = val;
  } else {
    const bb = A.bbox(tops);
    if(prop === 'x' || prop === 'y'){ const d = val - bb[prop]; tops.forEach(t => A.translate(t, prop === 'x' ? d : 0, prop === 'y' ? d : 0)); }
    else if(prop === 'rot'){ leaves.forEach(l => l.rot = val); }
    else { let sx = prop === 'w' ? Math.max(1, val) / bb.w : 1, sy = prop === 'h' ? Math.max(1, val) / bb.h : 1;
      const sub = []; tops.forEach(t => A.subtree(t).forEach(x => sub.push(x)));
      sub.forEach(l => { if(prop === 'w'){ l.x = A.round(bb.x + (l.x - bb.x) * sx); l.w = A.round(l.w * sx); } else { l.y = A.round(bb.y + (l.y - bb.y) * sy); l.h = A.round(l.h * sy); } }); }
  }
  if(commit) A.commit(); else A.live();
}
function numField(label, prop, o={}){
  const f = document.createElement('label'); f.className = 'fld'; f.innerHTML = `<label>${label}</label><input type="number" step="${o.step || 1}" ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.max !== undefined ? `max="${o.max}"` : ''} aria-label="${A.escAttr(o.aria || label)}">${o.unit ? `<span class="u">${o.unit}</span>` : ''}`;
  const i = f.querySelector('input'); INS.fields[prop + (o.key || '')] = {el:i, get: () => o.get ? o.get() : null, prop, type:'num', o};
  const fn = c => { const v = parseFloat(i.value); if(isNaN(v)) return; const vv = o.scale ? v / o.scale : v; (o.tr ? transformProp : applyProp)(prop, o.min !== undefined ? Math.max(o.min, vv) : vv, c); };
  i.addEventListener('input', () => fn(false)); i.addEventListener('change', () => fn(true));
  // scrub on label drag
  const lb = f.querySelector('label'); let sx = null, sv = 0;
  lb.addEventListener('pointerdown', e => { sx = e.clientX; sv = parseFloat(i.value) || 0; lb.setPointerCapture(e.pointerId); e.preventDefault(); });
  lb.addEventListener('pointermove', e => { if(sx === null) return; const v = sv + Math.round((e.clientX - sx) / 2) * (o.step || 1); i.value = A.round(v); fn(false); });
  lb.addEventListener('pointerup', () => { if(sx !== null){ sx = null; fn(true); } });
  return f;
}
function colorField(prop, o={}){
  const w = document.createElement('div'); w.className = 'color-fld';
  w.innerHTML = `<span class="swatch"><i></i><input type="color" aria-label="${A.escAttr(o.aria || prop)} picker"></span><input type="text" spellcheck="false" aria-label="${A.escAttr(o.aria || prop)} value" placeholder="none">${o.clear ? `<button class="clr" aria-label="Clear" data-tip="No fill">${ic('close')}</button>` : ''}${o.noPop ? '' : `<button class="cpb" aria-label="${A.escAttr(o.aria || prop)} palette" data-tip="Palette, recent, RGB">${ic('chevron-down')}</button>`}`;
  const pick = w.querySelector('input[type=color]'), txt = w.querySelector('input[type=text]'), sw = w.querySelector('.swatch i');
  INS.fields[prop] = {el:txt, pick, sw, type:'color', prop};
  pick.addEventListener('input', () => { txt.value = pick.value; sw.style.background = pick.value; applyProp(prop, pick.value, false); });
  pick.addEventListener('change', () => applyProp(prop, pick.value, true));
  txt.addEventListener('change', () => { let v = txt.value.trim(); if(/^(none|transparent|)$/i.test(v)) v = o.clear ? '' : '#000000'; applyProp(prop, v, true); });
  txt.addEventListener('input', () => { const v = txt.value.trim(); if(/^#[0-9a-f]{6}$/i.test(v)) applyProp(prop, v, false); });
  const c = w.querySelector('.clr'); if(c) c.onclick = () => applyProp(prop, '', true);
  const cb = w.querySelector('.cpb'); if(cb) cb.onclick = e => { e.stopPropagation(); ui.colorPop(cb, {get: () => txt.value || pick.value, set: (v, cm) => { txt.value = v; sw.style.background = v; applyProp(prop, v, cm); }}); };
  return w;
}
ui.colorPop = function(anchor, o){
  let pop = document.getElementById('cpop'); if(pop){ const same = pop._anchor === anchor; pop.remove(); document.removeEventListener('pointerdown', pop._off, true); if(same) return; }
  pop = document.createElement('div'); pop.id = 'cpop'; pop.className = 'cpop'; pop._anchor = anchor; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Color palette');
  const cur = toHex(o.get());
  const mk = c => `<button class="csw" data-c="${A.escAttr(c)}" style="background:${A.escAttr(c)}" aria-label="${A.escAttr(c)}" data-tip="${A.escAttr(c)}"></button>`;
  const rgb = [parseInt(cur.slice(1,3),16), parseInt(cur.slice(3,5),16), parseInt(cur.slice(5,7),16)];
  pop.innerHTML = `<div class="cp-t">Palette</div><div class="cp-g">${A.PALETTE.map(mk).join('')}</div>
   <div class="cp-t">Recent</div><div class="cp-g" id="cp-recent">${A.recent.length ? A.recent.map(mk).join('') : '<span class="hint">None yet</span>'}</div>
   <div class="cp-t">RGB</div><div class="cp-rgb"><input type="number" min="0" max="255" value="${rgb[0]}" aria-label="Red"><input type="number" min="0" max="255" value="${rgb[1]}" aria-label="Green"><input type="number" min="0" max="255" value="${rgb[2]}" aria-label="Blue"></div>
   ${window.EyeDropper ? '<button class="btn outline cp-eye">Pick from screen</button>' : ''}`;
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(); const pw = pop.offsetWidth, ph = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.right - pw)) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - ph - 8, r.bottom + 6)) + 'px';
  pop.addEventListener('click', e => { const b = e.target.closest('.csw'); if(b){ o.set(b.dataset.c, true); A.pushRecent(b.dataset.c); close(); } });
  const ins = pop.querySelectorAll('.cp-rgb input');
  const fromRgb = cm => { const v = [...ins].map(i => A.clamp(parseInt(i.value) || 0, 0, 255)); const hex = '#' + v.map(x => x.toString(16).padStart(2, '0')).join(''); o.set(hex, cm); if(cm) A.pushRecent(hex); };
  ins.forEach(i => { i.addEventListener('input', () => fromRgb(false)); i.addEventListener('change', () => fromRgb(true)); });
  const eye = pop.querySelector('.cp-eye'); if(eye) eye.onclick = async () => { try{ const res = await new window.EyeDropper().open(); o.set(res.sRGBHex, true); A.pushRecent(res.sRGBHex); }catch(e){} close(); };
  function close(){ pop.remove(); document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', esc, true); }
  const off = e => { if(!pop.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) close(); }; pop._off = off;
  const esc = e => { if(e.key === 'Escape'){ e.stopPropagation(); close(); } };
  document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', esc, true);
};
function textField(prop, ph, aria){
  const f = document.createElement('label'); f.className = 'fld'; f.innerHTML = `<input type="text" spellcheck="false" placeholder="${A.escAttr(ph)}" aria-label="${A.escAttr(aria)}">`;
  const i = f.querySelector('input'); INS.fields[prop] = {el:i, type:'text', prop};
  i.addEventListener('input', () => { if(prop !== 'href' || A.safeHref(i.value) !== null) applyProp(prop, i.value, false); }); i.addEventListener('change', () => applyProp(prop, i.value, true)); return f;
}
function row(label, ...els){ const r = document.createElement('div'); r.className = 'row'; if(label){ const l = document.createElement('span'); l.className = 'lbl2'; l.textContent = label; r.appendChild(l); } els.forEach(e => r.appendChild(e)); return r; }
function slider(prop, o){
  const w = document.createElement('div'); w.className = 'slider';
  w.innerHTML = `<input type="range" min="${o.min}" max="${o.max}" step="${o.step || 1}" aria-label="${A.escAttr(o.aria)}"><label class="fld"><input type="number" step="${o.step || 1}" aria-label="${A.escAttr(o.aria)} value"><span class="u">${o.unit || ''}</span></label>`;
  const r = w.querySelector('input[type=range]'), n = w.querySelector('input[type=number]');
  INS.fields[prop] = {el:n, range:r, type:'slider', prop, o};
  const fn = (v, c) => { v = parseFloat(v); if(isNaN(v)) return; const vv = o.scale ? v / o.scale : v; applyProp(prop, vv, c); };
  r.addEventListener('input', () => { n.value = r.value; fn(r.value, false); }); r.addEventListener('change', () => fn(r.value, true));
  n.addEventListener('input', () => { r.value = n.value; fn(n.value, false); }); n.addEventListener('change', () => fn(n.value, true));
  return w;
}
function selectField(prop, opts, aria){
  const f = document.createElement('label'); f.className = 'fld'; f.innerHTML = `<select aria-label="${A.escAttr(aria)}">${opts.map(o => `<option value="${A.escAttr(o[0])}">${A.esc(o[1])}</option>`).join('')}</select>`;
  const s = f.querySelector('select'); INS.fields[prop] = {el:s, type:'select', prop};
  s.addEventListener('change', () => applyProp(prop, s.value, true)); return f;
}
function toggle(prop, ico, tip, onVal, offVal, key){
  const b = document.createElement('button'); b.className = 'tgl'; b.setAttribute('data-tip', tip); b.setAttribute('aria-label', tip); b.setAttribute('aria-pressed', 'false'); b.innerHTML = ic(ico);
  INS.fields[prop + ':' + String(onVal)] = {el:b, type:'toggle', prop, onVal};
  b.onclick = () => { const cur = get(targets()[0], prop); applyProp(prop, cur === onVal ? offVal : onVal, true); }; return b;
}
function section(id, title){ const s = document.createElement('div'); s.className = 'sec'; s.id = 'sec-' + id; s.innerHTML = `<h4>${title}</h4>`; INS.secs[id] = s; return s; }

function buildInspector(){
  INS.secs = {}; INS.fields = {}; const host = $('#inspector'); host.innerHTML = '';
  const title = document.createElement('div'); title.className = 'sel-title'; title.id = 'insp-title'; host.appendChild(title);
  const empty = document.createElement('div'); empty.className = 'insp-empty'; empty.id = 'insp-empty'; empty.innerHTML = '<b>Nothing selected</b>Select a layer or element to edit its properties. Artboard settings are below.'; host.appendChild(empty);

  // align
  let s = section('align', 'Align'); const ab = document.createElement('div'); ab.className = 'align-bar';
  [['align-left','Align left','l'],['align-hcenter','Align horizontal centers','c'],['align-right','Align right','r'],['align-top','Align top','t'],['align-vcenter','Align vertical centers','m'],['align-bottom','Align bottom','b']].forEach(a => { const b = document.createElement('button'); b.className = 'btn icon'; b.setAttribute('data-tip', a[1]); b.setAttribute('aria-label', a[1]); b.innerHTML = ic(a[0]); b.onclick = () => A.align(a[2]); ab.appendChild(b); });
  [['dist-h','Distribute horizontally','h'],['dist-v','Distribute vertically','v']].forEach(a => { const b = document.createElement('button'); b.className = 'btn icon'; b.setAttribute('data-tip', a[1]); b.setAttribute('aria-label', a[1]); b.innerHTML = ic(a[0]); b.onclick = () => A.distribute(a[2]); ab.appendChild(b); });
  s.appendChild(ab); host.appendChild(s);

  // transform
  s = section('transform', 'Transform'); const g = document.createElement('div'); g.className = 'grid2';
  g.append(numField('X', 'x', {tr:1, aria:'X position'}), numField('Y', 'y', {tr:1, aria:'Y position'}), numField('W', 'w', {tr:1, min:1, aria:'Width'}), numField('H', 'h', {tr:1, min:1, aria:'Height'}));
  s.appendChild(g);
  const r2 = document.createElement('div'); r2.className = 'row'; const rf = numField('∠', 'rot', {tr:1, step:1, unit:'°', aria:'Rotation'}); rf.style.flex = '1';
  const lk = document.createElement('button'); lk.className = 'tgl'; lk.id = 'ar-lock'; lk.setAttribute('data-tip', 'Lock aspect ratio'); lk.setAttribute('aria-label', 'Lock aspect ratio'); lk.innerHTML = ic('ratio');
  lk.onclick = () => { const ts = targets(); const v = !ts.every(n => n.ar); ts.forEach(n => n.ar = v); A.commit(); };
  r2.append(rf, lk); s.appendChild(r2); host.appendChild(s);

  // appearance
  s = section('appearance', 'Appearance');
  s.appendChild(row('Fill', colorField('fill', {clear:true, aria:'Fill color'})));
  { const g = document.createElement('div'); g.id = 'grad-box'; g.className = 'row';
    g.innerHTML = '<span class="lbl2">Gradient</span><select id="grad-k" aria-label="Gradient type"><option value="">None</option><option value="linear">Linear</option><option value="radial">Radial</option></select><input id="grad-a" type="number" min="0" max="360" step="5" aria-label="Gradient angle" style="width:60px"><input id="grad-c1" type="color" aria-label="Gradient start color"><input id="grad-c2" type="color" aria-label="Gradient end color">';
    const upd = commit => { const n = targets()[0]; if(!n) return; const k = $('#grad-k').value; if(!k){ if(n.grad === undefined) return; delete n.grad; } else n.grad = {k, a:A.clamp(parseFloat($('#grad-a').value) || 0, 0, 360), c1:$('#grad-c1').value, c2:$('#grad-c2').value}; commit ? A.commit() : A.live(); };
    g.querySelectorAll('select').forEach(e => e.addEventListener('change', () => upd(true)));
    g.querySelectorAll('input').forEach(e => { e.addEventListener('input', () => upd(false)); e.addEventListener('change', () => upd(true)); });
    s.appendChild(g); }
  s.appendChild(row('Opacity', slider('opacity', {min:0, max:100, aria:'Opacity', unit:'%', scale:100})));
  s.appendChild(row('Border', colorField('bc', {aria:'Border color'}), (() => { const f = numField('', 'bw', {min:0, aria:'Border width', unit:'px'}); f.style.width = '70px'; f.style.flex = 'none'; f.querySelector('label').style.display = 'none'; return f; })()));
  s.appendChild(row('Stroke', selectField('bs', [['solid','Solid'],['dashed','Dashed'],['dotted','Dotted'],['double','Double'],['none','None']], 'Stroke style')));
  s.appendChild(row('Radius', slider('br', {min:0, max:200, aria:'Border radius', unit:'px'})));
  s.appendChild(row('Blur', slider('blur', {min:0, max:40, aria:'Blur', unit:'px'})));
  { const g = document.createElement('div'); g.id = 'flt-box'; g.className = 'row'; g.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:end';
    g.innerHTML = '<span class="lbl2" style="grid-column:1/-1">Filters</span>' + Object.keys(A.FLT).map(k => `<label class="fld" style="display:flex;flex-direction:column;align-items:stretch;gap:2px;min-width:0"><span style="font-size:10px;opacity:.7">${A.FLT[k][0]}</span><input class="flt-in" data-k="${k}" type="number" min="${A.FLT[k][2]}" max="${A.FLT[k][3]}" step="${k === 'hu' ? 5 : 10}" aria-label="Filter ${A.FLT[k][0]}"></label>`).join('');
    const upd = commit => { const ts = targets(); if(!ts.length) return; const f = {}; g.querySelectorAll('.flt-in').forEach(i => { const v = parseFloat(i.value); if(isFinite(v)) f[i.dataset.k] = v; }); const c = A.cleanFlt(f); ts.forEach(n => { if(c) n.flt = Object.assign({}, c); else delete n.flt; }); commit ? A.commit() : A.live(); };
    g.querySelectorAll('input').forEach(e => { e.addEventListener('input', () => upd(false)); e.addEventListener('change', () => upd(true)); });
    s.appendChild(g); }
  const shh = document.createElement('div'); shh.className = 'grid3'; shh.style.marginTop = '8px';
  shh.append(numField('X', 'sh.x', {aria:'Shadow X'}), numField('Y', 'sh.y', {aria:'Shadow Y'}), numField('B', 'sh.b', {min:0, aria:'Shadow blur'}));
  s.appendChild(row('Shadow', colorField('sh.c', {aria:'Shadow color'}))); s.appendChild(shh);
  { const sp = document.createElement('div'); sp.className = 'row'; sp.id = 'sh-spread-row'; const sf = numField('Spread', 'sh.s', {aria:'Shadow spread'}); sf.style.flex = '1';
    const il = document.createElement('label'); il.className = 'fld'; il.style.cssText = 'display:flex;align-items:center;gap:6px;flex:none'; il.innerHTML = '<input type="checkbox" id="sh-inset" aria-label="Inset shadow"><span>Inset</span>';
    il.querySelector('input').addEventListener('change', e => { const ts = targets(); ts.forEach(n => { if(!n.sh) return; if(e.target.checked) n.sh.i = true; else delete n.sh.i; }); A.commit(); });
    sp.append(sf, il); s.appendChild(sp); }
  host.appendChild(s);

  // more shadows (Step 2 stabilization): extra box shadows after the first one, up to 6 more (7 in total)
  s = section('shadows2', 'More shadows'); { const lst = document.createElement('div'); lst.id = 'sh2-list'; s.appendChild(lst);
    const add = document.createElement('button'); add.className = 'btn outline'; add.id = 'sh2-add'; add.textContent = 'Add shadow';
    add.onclick = () => { const n = targets()[0]; if(!n) return; const a = Array.isArray(n.shx) ? n.shx : (n.shx = []); if(a.length >= 6) return; a.push({x:0, y:8, b:24, c:'rgba(0,0,0,0.25)'}); A.commit(); };
    s.appendChild(add); const hn = document.createElement('p'); hn.className = 'hint'; hn.textContent = 'Shadows stack in order, the first one on top. S = spread in px.'; s.appendChild(hn); }
  host.appendChild(s);

  // shape
  s = section('shape', 'Shape'); const shs = selectField('clip', [['', 'Rectangle'], ...Object.entries(A.SHAPES).filter(e => e[1]).map(e => [e[1], e[0][0].toUpperCase() + e[0].slice(1)])], 'Shape type'); s.appendChild(row('Type', shs)); host.appendChild(s);

  // polygon
  s = section('polygon', 'Polygon'); { const sf = numField('Sides', 'sides', {min:3, max:24, aria:'Polygon sides'}); s.appendChild(row('', sf)); } host.appendChild(s);
  // button
  s = section('button', 'Button');
  s.appendChild(row('Link', textField('href', 'https://example.com', 'Button link URL')));
  s.appendChild(row('Padding', numField('', 'pad', {min:0, aria:'Button horizontal padding', unit:'px'})));
  s.appendChild(row('Hover fill', colorField('hfill', {clear:true, aria:'Hover fill'})));
  s.appendChild(row('Hover text', colorField('hcolor', {clear:true, aria:'Hover text color'})));
  { const h = document.createElement('p'); h.className = 'hint'; h.textContent = 'Buttons are not clickable on the canvas. The link and hover style apply in the exported HTML.'; s.appendChild(h); } host.appendChild(s);
  // frame / container
  s = section('frame', 'Frame');
  s.appendChild(row('Overflow', selectField('ov', [['visible','Show'],['hidden','Clip']], 'Overflow')));
  s.appendChild(row('Padding', numField('', 'pad', {min:0, aria:'Frame padding', unit:'px', key:'f'})));
  { const g = document.createElement('div'); g.id = 'lay-box'; g.className = 'row'; g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:end';
    const sel = (k, lab, opts) => `<label class="fld" style="display:flex;flex-direction:column;font-size:11px;gap:2px">${lab}<select data-lay="${k}" aria-label="${lab}">${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></label>`;
    g.innerHTML = '<span class="lbl2" style="grid-column:1/-1">Auto layout</span>' + sel('m', 'Layout', [['off', 'Off (free)'], ['row', 'Row'], ['column', 'Column']]) +
      '<label class="fld" style="display:flex;flex-direction:column;font-size:11px;gap:2px">Gap (px)<input type="number" min="0" max="400" step="1" data-lay="gap" aria-label="Layout gap"></label>' +
      sel('ai', 'Align', [['start', 'Start'], ['center', 'Center'], ['end', 'End'], ['stretch', 'Stretch']]) + sel('jc', 'Distribute', [['start', 'Start'], ['center', 'Center'], ['end', 'End'], ['between', 'Space between']]);
    const q = k => g.querySelector('[data-lay=' + k + ']');
    g.addEventListener('change', () => { const ts = targets().filter(t => A.isCont(t)); if(!ts.length) return; const m = q('m').value;
      ts.forEach(t => { if(m === 'off'){ delete t.lay; return; } const o = A.cleanLay(t.lay) || {m:'flex', dir:'row', gap:0, ai:'start', jc:'start'}, gv = parseFloat(q('gap').value);
        t.lay = A.cleanLay({m:'flex', dir:m, gap:isNaN(gv) ? o.gap : gv, ai:q('ai').value, jc:q('jc').value}); }); A.commit(); });
    s.appendChild(g); }
  host.appendChild(s);

  // image
  s = section('image', 'Image');
  s.appendChild(row('Fit', selectField('fit', [['cover', 'Fill (crop)'], ['contain', 'Fit inside'], ['fill', 'Stretch'], ['none', 'Original size'], ['scale-down', 'Shrink only']], 'Image fit')));
  s.appendChild(row('Crop X', slider('px', {min:0, max:100, aria:'Crop position X', unit:'%'}))); s.appendChild(row('Crop Y', slider('py', {min:0, max:100, aria:'Crop position Y', unit:'%'})));
  const rb = document.createElement('button'); rb.className = 'btn outline'; rb.innerHTML = ic('image') + 'Replace image…'; rb.onclick = () => { const n = targets()[0]; ui.pickImage(src => { n.src = src; A.commit(); }, 'Replace image'); };
  const rr = row('', rb); s.appendChild(rr);
  const alt = document.createElement('label'); alt.className = 'fld'; alt.innerHTML = '<input type="text" placeholder="Alt text" aria-label="Alt text">'; INS.fields.alt = {el:alt.querySelector('input'), type:'text', prop:'alt'};
  alt.querySelector('input').addEventListener('input', e => applyProp('alt', e.target.value, false)); alt.querySelector('input').addEventListener('change', e => applyProp('alt', e.target.value, true));
  s.appendChild(row('Alt', alt)); host.appendChild(s);

  // html
  s = section('html', 'Custom HTML'); const eh = document.createElement('button'); eh.className = 'btn outline'; eh.innerHTML = ic('html') + 'Edit HTML…'; eh.onclick = () => ui.editHtmlDialog(targets()[0]); s.appendChild(eh); host.appendChild(s);

  // text content
  s = section('content', 'Content'); const ta = document.createElement('textarea'); ta.className = 'ta'; ta.setAttribute('aria-label', 'Text content'); INS.fields.text = {el:ta, type:'text', prop:'text'};
  ta.addEventListener('input', () => applyProp('text', ta.value, false)); ta.addEventListener('change', () => applyProp('text', ta.value, true)); s.appendChild(ta); host.appendChild(s);

  // typography
  s = section('type', 'Typography');
  s.appendChild(row('Style', selectField('ts', [['heading','Heading'],['subheading','Subheading'],['paragraph','Paragraph'],['body','Body'],['small','Small'],['caption','Caption'],['custom','Custom']], 'Text type')));
  s.appendChild(row('', selectField('ff', A.fontList(), 'Font family')));
  { const ub = document.createElement('button'); ub.className = 'btn outline'; ub.style.marginTop = '6px'; ub.textContent = 'Upload font…'; ub.setAttribute('aria-label', 'Upload a font file (WOFF2, WOFF, TTF or OTF)');
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.woff2,.woff,.ttf,.otf'; fi.hidden = true; fi.id = 'font-input';
    ub.onclick = () => fi.click();
    fi.onchange = async () => { const f = fi.files[0]; fi.value = ''; if(!f) return; try{ const r = await A.addFont(f); const sel = A.sel.map(id => A.find(id)).filter(x => x && x.node && !x.node.children && A.TYPES[x.node.type].textual); if(sel.length){ applyProp('ff', '"' + r.family + '", sans-serif', true); } A.toast('Font "' + r.family + '" added to this project'); }catch(e){ A.toast(e.message || 'Could not add the font', true); } };
    const rb = document.createElement('button'); rb.className = 'btn outline danger'; rb.id = 'font-remove'; rb.style.marginTop = '6px'; rb.hidden = true; rb.textContent = 'Remove this font';
    rb.onclick = () => { const fam = rb.dataset.family; if(!fam) return; let uses = 0; A.walk(A.state.root, n => { if(A.fontFamilyOf(n.ff) === fam) uses++; });
      ui.confirm('Remove font', 'Remove the uploaded font "' + fam + '" from this project?' + (uses ? ' ' + uses + ' text layer' + (uses > 1 ? 's use' : ' uses') + ' it and will fall back to a default sans-serif font.' : '') + ' You can undo this.', 'Remove font', () => { A.removeFont(fam); A.toast('Font "' + fam + '" removed'); }, true); };
    s.appendChild(ub); s.appendChild(rb); s.appendChild(fi);
    let sig = ''; A.syncFontOptions = () => { const el = INS.fields.ff && INS.fields.ff.el; if(!el) return; const l = A.fontList(); const g = J(l); if(g === sig) return; sig = g; const v = el.value; el.innerHTML = l.map(o => '<option value="' + A.escAttr(o[0]) + '">' + A.esc(o[1]) + '</option>').join(''); el.value = v; };
    function J(x){ return JSON.stringify(x); } }
  const t1 = document.createElement('div'); t1.className = 'grid2'; t1.style.marginTop = '8px';
  t1.append(numField('Sz', 'fs', {min:1, unit:'px', aria:'Font size'}), selectField('fw', [['100', 'Thin'], ['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['800', 'Extra bold'], ['900', 'Black']], 'Font weight'),
    numField('LH', 'lh', {step:.05, min:.5, aria:'Line height'}), numField('LS', 'ls', {step:.1, aria:'Letter spacing', unit:'px'}));
  s.appendChild(t1);
  s.appendChild(row('Color', colorField('color', {aria:'Text color'})));
  const bt = document.createElement('div'); bt.className = 'btn-row'; bt.style.marginTop = '8px';
  [['ta-left','Align left','ta','left','left'],['ta-center','Align center','ta','center','center'],['ta-right','Align right','ta','right','right'],['ta-justify','Justify','ta','justify','justify']].forEach(a => bt.appendChild(toggle(a[2], a[0], a[1], a[3], a[4])));
  const sp = document.createElement('span'); sp.className = 'tb-sep'; bt.appendChild(sp);
  bt.appendChild(toggle('fw', 'bold', 'Bold', '700', '400')); bt.appendChild(toggle('td', 'underline', 'Underline', 'underline', 'none')); bt.appendChild(toggle('td', 'strike', 'Strikethrough', 'line-through', 'none')); bt.appendChild(toggle('italic', 'italic', 'Italic', true, false));
  s.appendChild(bt);
  s.appendChild(row('Case', selectField('tt', [['none','Normal'],['uppercase','UPPERCASE'],['lowercase','lowercase'],['capitalize','Capitalize']], 'Text transform')));
  s.appendChild(row('Align V', selectField('va', [['top','Top'],['center','Middle'],['bottom','Bottom']], 'Vertical alignment')));
  { const wr = document.createElement('div'); wr.className = 'btn-row'; wr.appendChild(toggle('wrap', 'paragraph', 'Wrap text', true, false)); const l = document.createElement('span'); l.className = 'hint'; l.textContent = 'Wrap text'; l.style.alignSelf = 'center'; wr.appendChild(l); s.appendChild(wr); }
  host.appendChild(s);

  // artboard
  s = section('artboard', 'Artboard'); const ga = document.createElement('div'); ga.className = 'grid2';
  const mk = (label, key) => { const f = document.createElement('label'); f.className = 'fld'; f.innerHTML = `<label>${label}</label><input type="number" min="100" max="8000" aria-label="Artboard ${label === 'W' ? 'width' : 'height'}"><span class="u">px</span>`; const i = f.querySelector('input'); INS.fields['ab.' + key] = {el:i, type:'ab', key};
    i.addEventListener('change', () => { const v = A.clamp(parseInt(i.value) || 100, 100, 8000); A.state.artboard[key] = v; A.commit(); }); return f; };
  ga.append(mk('W', 'w'), mk('H', 'h')); s.appendChild(ga);
  const abg = colorField('__abbg', {aria:'Artboard background', noPop:true}); const f1 = INS.fields.__abbg; 
  s.appendChild(row('Background', abg));
  const cbg = colorField('__cbg', {aria:'Canvas background', clear:true, noPop:true}); s.appendChild(row('Canvas', cbg));
  const grid = document.createElement('label'); grid.className = 'fld'; grid.innerHTML = '<label>Grid</label><input type="number" min="2" max="200" aria-label="Grid size"><span class="u">px</span>'; INS.fields.gs = {el:grid.querySelector('input'), type:'gs'};
  grid.querySelector('input').addEventListener('change', e => { A.settings.gridSize = A.clamp(parseInt(e.target.value) || 8, 2, 200); A.saveSettings(); A.renderCanvas(); });
  s.appendChild(row('', grid));
  host.appendChild(s);
  // re-bind artboard colour fields (they use custom state, not nodes)
  const bind = (key, set) => { const f = INS.fields[key]; const clone = f.el.cloneNode(true); f.el.replaceWith(clone); f.el = clone;
    const pick = f.pick.cloneNode(true); f.pick.replaceWith(pick); f.pick = pick;
    pick.addEventListener('input', () => { clone.value = pick.value; f.sw.style.background = pick.value; set(pick.value, false); }); pick.addEventListener('change', () => set(pick.value, true));
    clone.addEventListener('change', () => { let v = clone.value.trim(); set(/^(none|transparent|)$/i.test(v) ? '' : v, true); });
    const c = clone.closest('.color-fld').querySelector('.clr'); if(c) c.onclick = () => set('', true); };
  bind('__abbg', (v, c) => { if(!v) return; A.state.artboard.bg = v; c ? A.commit() : A.live(); });
  bind('__cbg', (v, c) => { A.state.canvasBg = v; c ? A.commit() : A.live(); });
  INS.built = true;
}
function fmt(v){ return typeof v === 'number' ? String(A.round(v, 2)) : v; }
function renderShadows2(n){
  const lst = $('#sh2-list'), arr = Array.isArray(n.shx) ? n.shx : [], key = n.id + JSON.stringify(arr);
  const add = $('#sh2-add'); add.disabled = arr.length >= 6; add.textContent = arr.length >= 6 ? 'Shadow limit reached (7)' : 'Add shadow';
  if(lst.dataset.key === key) return; lst.dataset.key = key; lst.innerHTML = '';
  arr.forEach((e, i) => {
    const r = document.createElement('div'); r.className = 'sh2-row'; r.dataset.i = i;
    const mk = (k, label, min) => { const l = document.createElement('label'); l.className = 'fld'; l.innerHTML = `<label>${label}</label><input type="number" ${min !== undefined ? 'min="' + min + '"' : ''} aria-label="Shadow ${i + 2} ${label}">`; const inp = l.querySelector('input'); inp.value = fmt(e[k]);
      const set = c => { const v = parseFloat(inp.value); if(isNaN(v)) return; e[k] = min !== undefined ? Math.max(min, v) : v; lst.dataset.key = n.id + JSON.stringify(n.shx); c ? A.commit() : A.live(); };
      inp.addEventListener('input', () => set(false)); inp.addEventListener('change', () => set(true)); return l; };
    const cp = document.createElement('input'); cp.type = 'color'; cp.className = 'sh2-c'; cp.setAttribute('aria-label', 'Shadow ' + (i + 2) + ' color'); cp.value = toHex(e.c);
    const alpha = document.createElement('input'); alpha.type = 'number'; alpha.min = 0; alpha.max = 100; alpha.step = 5; alpha.className = 'sh2-a'; alpha.setAttribute('aria-label', 'Shadow ' + (i + 2) + ' opacity percent');
    const am = /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(e.c); alpha.value = am ? Math.round(parseFloat(am[1]) * 100) : 100;
    const setC = c => { const h = cp.value, a = A.clamp((parseFloat(alpha.value) || 0) / 100, 0, 1); e.c = a >= 1 ? h : `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${A.round(a, 2)})`; lst.dataset.key = n.id + JSON.stringify(n.shx); c ? A.commit() : A.live(); };
    cp.addEventListener('input', () => setC(false)); cp.addEventListener('change', () => setC(true)); alpha.addEventListener('input', () => setC(false)); alpha.addEventListener('change', () => setC(true));
    const del = document.createElement('button'); del.className = 'tgl'; del.setAttribute('aria-label', 'Remove shadow ' + (i + 2)); del.setAttribute('data-tip', 'Remove shadow'); del.textContent = '✕';
    del.onclick = () => { n.shx.splice(i, 1); if(!n.shx.length) delete n.shx; A.commit(); };
    const g = document.createElement('div'); g.className = 'grid3'; g.append(mk('x', 'X'), mk('y', 'Y'), mk('b', 'B', 0), mk('s', 'S'));
    const g2 = document.createElement('div'); g2.className = 'sh2-tools'; const al = document.createElement('span'); al.className = 'u'; al.textContent = '%'; const aw = document.createElement('label'); aw.className = 'fld'; aw.style.width = '76px'; aw.appendChild(alpha); alpha.style.width = '100%'; const ins = document.createElement('label'); ins.className = 'fld'; ins.style.cssText = 'display:flex;align-items:center;gap:4px;flex:none'; ins.innerHTML = '<input type="checkbox" class="sh2-inset" aria-label="Shadow ' + (i + 2) + ' inset"><span>Inset</span>'; const ic2 = ins.querySelector('input'); ic2.checked = e.i === true; ic2.addEventListener('change', () => { if(ic2.checked) e.i = true; else delete e.i; lst.dataset.key = n.id + JSON.stringify(n.shx); A.commit(); });
const mv = (dir, label, txt) => { const b = document.createElement('button'); b.className = 'btn sm icon-o sh2-mv'; b.dataset.dir = dir; b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', 'Move shadow ' + (i + 2) + ' ' + label); b.disabled = dir === 'down' && i >= n.shx.length - 1;
      b.onclick = () => { const x = n.shx; if(dir === 'up'){ if(i === 0){ const t = n.sh; n.sh = x[0]; x[0] = t; } else { const t = x[i - 1]; x[i - 1] = x[i]; x[i] = t; } } else { const t = x[i + 1]; x[i + 1] = x[i]; x[i] = t; } A.commit(); }; return b; };
    g2.append(cp, aw, al, ins, mv('up', 'up', '↑'), mv('down', 'down', '↓'), del);
    r.append(g, g2); lst.appendChild(r);
  });
}
ui.renderInspector = function(){
  if(!INS.built) buildInspector();
  const leaves = targets(), tops = A.topSel(), has = leaves.length > 0, S = INS.secs;
  const first = leaves[0], types = new Set(leaves.map(l => l.type));
  const allText = has && leaves.every(l => A.TYPES[l.type].textual), anyText = leaves.some(l => A.TYPES[l.type].textual);
  const single = leaves.length === 1;
  $('#insp-empty').hidden = has;
  const title = $('#insp-title'); title.hidden = !has;
  if(has){ const t = tops.length === 1 ? tops[0] : null; title.innerHTML = ic(t ? A.TYPES[t.type].icon : 'layers') + `<b>${A.esc(t ? t.name : tops.length + ' layers selected')}</b><small>${t ? A.TYPES[t.type].label : ''}</small>`; }
  S.align.hidden = !has; S.transform.hidden = !has; S.appearance.hidden = !has; S.artboard.hidden = has;
  S.shape.hidden = !(single && first.type === 'shape'); S.polygon.hidden = !(single && first.type === 'polygon'); S.button.hidden = !(has && types.has('button')); S.frame.hidden = !(has && (types.has('frame') || types.has('container'))); S.image.hidden = !(single && first.type === 'image');
  S.html.hidden = !(single && first.type === 'html'); S.content.hidden = !(single && A.TYPES[first.type].textual);
  S.type.hidden = !anyText;
  { const rb = $('#font-remove'); if(rb){ const fam = (has && first && A.TYPES[first.type].textual) ? A.fontFamilyOf(first.ff) : ''; const own = fam && A.cleanFonts(A.state.fonts).some(f => f.family === fam); rb.hidden = !own; rb.dataset.family = own ? fam : ''; } }
  S.shadows2.hidden = !(single && !first.children && first.type !== 'line'); if(!S.shadows2.hidden) renderShadows2(first);
  { const ic = $('#sh-inset'); if(ic) ic.checked = !!(has && first.sh && first.sh.i === true); }
  { const lb = $('#lay-box'); if(lb){ const cs = leaves.filter(l => A.isCont(l)); lb.hidden = !has || !cs.length; const l = cs.length ? A.cleanLay(cs[0].lay) : null; const q = k => lb.querySelector('[data-lay=' + k + ']');
      if(document.activeElement !== q('m')) q('m').value = l ? l.dir : 'off'; if(document.activeElement !== q('gap')) q('gap').value = l ? l.gap : 0; if(document.activeElement !== q('ai')) q('ai').value = l ? l.ai : 'start'; if(document.activeElement !== q('jc')) q('jc').value = l ? l.jc : 'start';
      ['gap', 'ai', 'jc'].forEach(k => { q(k).disabled = !l; }); } }
  { const fb = $('#flt-box'); if(fb){ fb.hidden = !has || leaves.some(l => l.type === 'line'); const f = (has && A.cleanFlt(first.flt)) || {}; fb.querySelectorAll('.flt-in').forEach(i => { if(document.activeElement !== i) i.value = f[i.dataset.k] !== undefined ? f[i.dataset.k] : A.FLT[i.dataset.k][4]; }); } }
  { const gb = $('#grad-box'); if(gb){ gb.hidden = !(single && !first.children && first.type !== 'line'); const g = (single && A.gradOk(first.grad)) ? first.grad : null; const set = (id, v) => { const e = $(id); if(e && document.activeElement !== e) e.value = v; }; set('#grad-k', g ? g.k : ''); set('#grad-a', g ? g.a : 90); set('#grad-c1', g ? toHex(g.c1) : '#7b8bff'); set('#grad-c2', g ? toHex(g.c2) : '#ffffff'); } }
  if(has){
    const bb = tops.length === 1 && !tops[0].children ? first : A.bbox(tops);
    const setv = (k, v, dflt) => { const f = INS.fields[k]; if(f && document.activeElement !== f.el) f.el.value = v; };
    setv('x', fmt(A.round(bb.x))); setv('y', fmt(A.round(bb.y))); setv('w', fmt(A.round(bb.w))); setv('h', fmt(A.round(bb.h)));
    setv('rot', single ? fmt(first.rot) : (leaves.every(l => l.rot === first.rot) ? fmt(first.rot) : '')); INS.fields.rot.el.disabled = false;
    $('#ar-lock').setAttribute('aria-pressed', leaves.every(n => n.ar));
    Object.values(INS.fields).forEach(f => {
      if(!f.prop || ['x','y','w','h','rot'].includes(f.prop) || f.type === 'ab' || f.type === 'gs' || f.prop.startsWith('__')) return;
      const src = (f.type === 'slider' || f.type === 'num') ? first : first; let v = get(src, f.prop);
      if(f.type === 'toggle'){ f.el.setAttribute('aria-pressed', String(v === f.onVal)); return; }
      if(v === undefined) return;
      if(f.type === 'color'){ if(document.activeElement !== f.el){ f.el.value = v; } f.pick.value = toHex(v); f.sw.style.background = v || 'transparent'; return; }
      if(f.type === 'slider'){ const o = f.o; const dv = o.scale ? Math.round(v * o.scale) : v; if(document.activeElement !== f.el) f.el.value = dv; f.range.value = dv; return; }
      if(f.type === 'select'){ if(![...f.el.options].some(o => o.value === String(v))){ const op = document.createElement('option'); op.value = String(v); op.textContent = f.prop === 'clip' ? 'Custom' : String(v); f.el.appendChild(op); } f.el.value = String(v); return; }
      if(document.activeElement !== f.el) f.el.value = (f.type === 'num') ? fmt(v) : v;
    });
  } else {
    const ab = A.state.artboard; const set = (k, v) => { const f = INS.fields[k]; if(f && document.activeElement !== f.el) f.el.value = v; };
    set('ab.w', ab.w); set('ab.h', ab.h); set('gs', A.settings.gridSize);
    const f1 = INS.fields.__abbg; f1.el.value = ab.bg; f1.pick.value = toHex(ab.bg); f1.sw.style.background = ab.bg;
    const f2 = INS.fields.__cbg; const cb = A.state.canvasBg; f2.el.value = cb; f2.pick.value = toHex(cb || '#0e0f11'); f2.sw.style.background = cb || getComputedStyle(document.body).getPropertyValue('--canvas');
  }
};
})();
/* Pinaxel code mode: highlighted editors, formatter, live preview, code -> canvas sync */
(function(){
'use strict';
const A = window.A, $ = A.$, $$ = A.$$, esc = A.esc;
const code = A.code = {};
A.mode = 'visual';

/* ---------- highlighters ---------- */
const span = (c, s) => `<span class="tk-${c}">${esc(s)}</span>`;
function hlHTML(src){
  let out = '', last = 0; const re = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[A-Za-z][^>]*>/gi; let m;
  while((m = re.exec(src))){
    out += esc(src.slice(last, m.index)); last = m.index + m[0].length; const t = m[0];
    if(t.startsWith('<!--') ) { out += span('c', t); continue; }
    if(/^<!doctype/i.test(t)){ out += span('b', t); continue; }
    const mm = /^(<\/?)([A-Za-z][\w:-]*)([\s\S]*?)(\/?>)$/.exec(t); if(!mm){ out += esc(t); continue; }
    out += span('b', mm[1]) + span('t', mm[2]);
    const ar = /([^\s=\/>"']+)(\s*=\s*)?("[^"]*"|'[^']*'|[^\s"'>]+)?|\s+/g; let am, al = 0, attrs = mm[3];
    while((am = ar.exec(attrs))){ if(am[0].trim() === ''){ out += am[0]; continue; }
      out += span('a', am[1]) + (am[2] ? span('b', am[2]) : '') + (am[3] ? span('s', am[3]) : ''); }
    out += span('b', mm[4]);
  }
  out += esc(src.slice(last)); return out;
}
function hlCSS(src){
  const re = /\/\*[\s\S]*?\*\/|[^{};]+(?=\{)|[{}]|[^{};]+:[^;{}]*;?|;|\s+|[\s\S]/g; let out = '', m;
  while((m = re.exec(src))){
    const t = m[0];
    if(t.startsWith('/*')) out += span('c', t);
    else if(t === '{' || t === '}' || t === ';') out += span('b', t);
    else if(/^\s+$/.test(t)) out += t;
    else if(src[m.index + t.length] === '{') out += span('sel', t);
    else { const i = t.indexOf(':'); if(i > 0){ const val = t.slice(i + 1).replace(/;$/, ''); out += span('p', t.slice(0, i)) + span('b', ':') + span('v', val) + (t.endsWith(';') ? span('b', ';') : ''); } else out += esc(t); }
  }
  return out;
}

/* ---------- formatters ---------- */
function fmtHTML(src){
  const voids = new Set(['img','br','hr','input','meta','link','area','base','col','embed','source','track','wbr']);
  const toks = src.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map(s => s.trim()).filter(Boolean);
  let out = [], d = 0; const pad = () => '  '.repeat(Math.max(d, 0));
  for(let i = 0; i < toks.length; i++){
    const t = toks[i];
    if(/^<\/[^>]+>$/.test(t)){ d--; out.push(pad() + t); continue; }
    if(/^<!--/.test(t) || /^<!doctype/i.test(t) || /\/>$/.test(t)){ out.push(pad() + t); continue; }
    if(/^<[A-Za-z]/.test(t)){
      const name = /^<([A-Za-z][\w:-]*)/.exec(t)[1].toLowerCase();
      if(voids.has(name)){ out.push(pad() + t); continue; }
      const n1 = toks[i + 1], n2 = toks[i + 2];
      if(n1 !== undefined && !n1.startsWith('<') && n2 && new RegExp('^</' + name + '\\s*>$', 'i').test(n2)){ out.push(pad() + t + n1 + n2); i += 2; continue; }
      if(n1 && new RegExp('^</' + name + '\\s*>$', 'i').test(n1)){ out.push(pad() + t + n1); i += 1; continue; }
      out.push(pad() + t); d++; continue;
    }
    out.push(pad() + t);
  }
  return out.join('\n') + '\n';
}
function fmtCSS(src){
  const toks = src.match(/\/\*[\s\S]*?\*\/|[{};]|[^{};]+/g) || []; let out = '', d = 0; const pad = () => '  '.repeat(d);
  for(let i = 0; i < toks.length; i++){
    const t = toks[i].trim(); if(!t) continue;
    if(t === '{'){ continue; }
    if(t === '}'){ d = Math.max(0, d - 1); out += pad() + '}\n' + (d === 0 ? '\n' : ''); continue; }
    if(t === ';') continue;
    if(t.startsWith('/*')){ out += pad() + t + '\n'; continue; }
    let nxt = i + 1; while(toks[nxt] !== undefined && !toks[nxt].trim()) nxt++;
    if(toks[nxt] === '{'){ out += pad() + t.replace(/\s+/g, ' ') + ' {\n'; d++; continue; }
    const ci = t.indexOf(':'); out += pad() + (ci > 0 ? t.slice(0, ci).trim() + ': ' + t.slice(ci + 1).trim().replace(/\s+/g, ' ') : t) + ';\n';
  }
  return out.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/* ---------- editor component (Phase 6: code studio) ---------- */
const VOID_TAGS = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
function lineOf(v, pos){ let n = 1; for(let i = 0; i < pos && i < v.length; i++) if(v.charCodeAt(i) === 10) n++; return n; }
/* very small, dependency free linters: they only REPORT, they never change the code */
function lintHTML(src){
  const out = []; const stack = []; let i = 0; const L = p => lineOf(src, p);
  const re = /<!--|<\/?([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>?|<[^a-zA-Z\/!]/g; let m;
  while((m = re.exec(src))){
    if(m[0] === '<!--'){ const e = src.indexOf('-->', m.index + 4); if(e < 0){ out.push({line:L(m.index), msg:'Comment is not closed (missing -->)'}); break; } re.lastIndex = e + 3; continue; }
    if(!m[1]) continue;
    const name = m[1].toLowerCase(), closing = m[0][1] === '/';
    if(m[0][m[0].length - 1] !== '>'){ out.push({line:L(m.index), msg:'Tag <' + name + '> is missing its closing ">"'}); continue; }
    if((name === 'script' || name === 'style') && !closing){ const e = src.toLowerCase().indexOf('</' + name, re.lastIndex); if(e < 0){ out.push({line:L(m.index), msg:'<' + name + '> is not closed'}); break; } re.lastIndex = e; continue; }
    if(closing){
      const k = stack.map(s => s.name).lastIndexOf(name);
      if(k < 0) out.push({line:L(m.index), msg:'Closing </' + name + '> has no matching opening tag'});
      else { while(stack.length - 1 > k){ const s = stack.pop(); out.push({line:s.line, msg:'<' + s.name + '> is not closed'}); } stack.pop(); }
    } else if(!VOID_TAGS.has(name) && !/\/\s*>$/.test(m[0])) stack.push({name, line:L(m.index)});
  }
  stack.forEach(s => out.push({line:s.line, msg:'<' + s.name + '> is not closed'}));
  return out.sort((a, b) => a.line - b.line);
}
function lintCSS(src){
  const out = []; const open = []; let i = 0; const n = src.length; let line = 1;
  while(i < n){
    const c = src[i];
    if(c === '\n'){ line++; i++; continue; }
    if(c === '/' && src[i + 1] === '*'){ const e = src.indexOf('*/', i + 2); if(e < 0){ out.push({line, msg:'Comment is not closed (missing */)'}); break; } line += (src.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue; }
    if(c === '"' || c === "'"){ let j = i + 1; while(j < n && src[j] !== c && src[j] !== '\n'){ if(src[j] === '\\') j++; j++; } if(src[j] !== c){ out.push({line, msg:'String is not closed'}); } i = j + 1; continue; }
    if(c === '{') open.push(line); else if(c === '}'){ if(!open.length) out.push({line, msg:'Unexpected "}" with no matching "{"'}); else open.pop(); }
    i++;
  }
  open.forEach(l => out.push({line:l, msg:'Block is not closed (missing "}")'}));
  return out.sort((a, b) => a.line - b.line);
}
function makeEditor(host, lang, onInput, hooks){
  hooks = hooks || {};
  host.innerHTML = '<div class="ce"><div class="ce-gutter" aria-hidden="true"></div><div class="ce-wrap"><div class="ce-line" aria-hidden="true"></div><div class="ce-mline" aria-hidden="true" hidden></div><pre class="ce-hl" aria-hidden="true"></pre><textarea class="ce-ta" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="' + lang.toUpperCase() + ' code editor" wrap="off"></textarea></div></div>';
  const ce = host.querySelector('.ce'), ta = host.querySelector('textarea'), pre = host.querySelector('pre'), gut = host.querySelector('.ce-gutter');
  const curL = host.querySelector('.ce-line'), matchL = host.querySelector('.ce-mline');
  const hl = lang === 'html' ? hlHTML : hlCSS;
  const lh = () => parseFloat(getComputedStyle(ta).lineHeight) || 20;
  const MAXHL = 6000;   /* lines: above this, highlighting is skipped so very long files keep typing smooth */
  let nLines = 1;
  const placeLine = () => {
    const v = ta.value, p = ta.selectionStart; const ln = lineOf(v, p); const h = lh();
    curL.style.top = (12 + (ln - 1) * h) + 'px'; curL.style.height = h + 'px';
    const ls = v.lastIndexOf('\n', p - 1) + 1; hooks.cursor && hooks.cursor(ln, p - ls + 1, nLines);
  };
  const paint = () => {
    const v = ta.value; nLines = v.split('\n').length;
    pre.innerHTML = (nLines > MAXHL ? A.esc(v) : hl(v)) + '\n';
    let g = ''; for(let i = 1; i <= nLines; i++) g += i + '\n'; gut.textContent = g;
    ta.style.height = pre.offsetHeight + 'px'; placeLine();
  };
  const ins = txt => { ta.focus(); if(!(document.execCommand && document.execCommand('insertText', false, txt))){ ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input', {bubbles:true})); } };
  const pairs = {'{':'}', '(':')', '[':']', '"':'"', "'":"'"};
  const lineStart = p => ta.value.lastIndexOf('\n', p - 1) + 1;
  const indentOf = p => /^[ \t]*/.exec(ta.value.slice(lineStart(p), p))[0];
  ta.addEventListener('input', () => { paint(); onInput && onInput(); });
  ['keyup', 'mouseup', 'focus'].forEach(ev => ta.addEventListener(ev, placeLine));
  document.addEventListener('selectionchange', () => { if(document.activeElement === ta) placeLine(); });
  ta.addEventListener('keydown', e => {
    e.stopPropagation();
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd, mod = e.ctrlKey || e.metaKey;
    if(hooks.shortcut && hooks.shortcut(e)) return;
    if(e.isComposing) return;
    if(e.key === 'Tab'){
      e.preventDefault();
      const multi = v.slice(s, en).includes('\n');
      if(multi || e.shiftKey){
        const a = lineStart(s); let b = en; if(b > a && v[b - 1] === '\n') b--; const eol = v.indexOf('\n', b); const end = eol < 0 ? v.length : eol;
        const block = v.slice(a, end).split('\n'); const out = block.map(l => e.shiftKey ? l.replace(/^( {1,2}|\t)/, '') : '  ' + l).join('\n');
        ta.setSelectionRange(a, end); ins(out); ta.setSelectionRange(a, a + out.length);
      } else ins('  ');
      return;
    }
    if(e.key === 'Enter' && !mod && !e.shiftKey && !e.altKey){
      const before = v[s - 1], after = v[en];
      const ind = indentOf(s); const lb = v.slice(lineStart(s), s);
      let extra = '', sandwich = false;
      if(before === '{'){ extra = '  '; sandwich = after === '}'; }
      else if(lang === 'html' && before === '>'){
        const m = /<([a-zA-Z][\w:-]*)(?:"[^"]*"|'[^']*'|[^'">])*>$/.exec(lb);
        if(m && !VOID_TAGS.has(m[1].toLowerCase()) && !/\/>$/.test(lb)){ extra = '  '; sandwich = new RegExp('^</' + m[1] + '\\s*>', 'i').test(v.slice(en)); }
      }
      e.preventDefault();
      if(sandwich){ ins('\n' + ind + extra + '\n' + ind); const p = s + 1 + ind.length + extra.length; ta.setSelectionRange(p, p); }
      else ins('\n' + ind + extra);
      return;
    }
    if(e.key === 'Backspace' && s === en && s > 0 && pairs[v[s - 1]] && v[s] === pairs[v[s - 1]] && !mod){ e.preventDefault(); ta.setSelectionRange(s - 1, s + 1); ins(''); return; }
    if(!mod && !e.altKey && e.key.length === 1){
      const k = e.key;
      if(s !== en && pairs[k] && k !== "'"){ e.preventDefault(); const sel = v.slice(s, en); ins(k + sel + pairs[k]); ta.setSelectionRange(s + 1, s + 1 + sel.length); return; }
      if(s === en && v[s] === k && (k === '}' || k === ')' || k === ']' || k === '"' || k === "'")){ e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); return; }
      if(s === en && pairs[k]){
        const prev = v[s - 1] || '', next = v[s] || '';
        const quote = k === '"' || k === "'";
        if((!next || /[\s)\]}>;,]/.test(next)) && !(quote && /[\w]/.test(prev))){ e.preventDefault(); ins(k + pairs[k]); ta.setSelectionRange(s + 1, s + 1); return; }
      }
      if(k === '>' && lang === 'html' && s === en){
        const lb = v.slice(lineStart(s), s); const m = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)$/.exec(lb);
        if(m && !VOID_TAGS.has(m[1].toLowerCase()) && !/\/$/.test(m[2])){ e.preventDefault(); ins('></' + m[1] + '>'); const p = s + 1; ta.setSelectionRange(p, p); return; }
      }
    }
  });
  const scrollToLine = ln => { const h = lh(); const top = 12 + (ln - 1) * h; if(top < ce.scrollTop + h || top > ce.scrollTop + ce.clientHeight - h * 3) ce.scrollTop = Math.max(0, top - ce.clientHeight / 3); };
  return {
    el:ta, get: () => ta.value, set: v => { ta.value = v; paint(); }, paint, focus: () => ta.focus(),
    insert: ins,
    select(a, b, focus){ if(focus) ta.focus(); ta.setSelectionRange(a, b); const ln = lineOf(ta.value, a); scrollToLine(ln); placeLine(); const h = lh(); matchL.hidden = false; matchL.style.top = (12 + (ln - 1) * h) + 'px'; matchL.style.height = h + 'px'; },
    clearMatch(){ matchL.hidden = true; },
    goto(ln){ const lines = ta.value.split('\n'); let p = 0; for(let i = 0; i < Math.min(ln - 1, lines.length); i++) p += lines[i].length + 1; this.select(p, p, true); },
    replaceRange(a, b, txt){ ta.focus(); ta.setSelectionRange(a, b); ins(txt); },
    replaceAll(txt){ ta.focus(); ta.setSelectionRange(0, ta.value.length); ins(txt); ta.setSelectionRange(0, 0); },
    lint: () => lang === 'html' ? lintHTML(ta.value) : lintCSS(ta.value),
    get selection(){ return ta.value.slice(ta.selectionStart, ta.selectionEnd); }, get lines(){ return nLines; }
  };
}

let syncedSig = '', ed = {}, tab = 'html', dirtyCode = false, applyTimer = null, previewTimer = null, lintTimer = null, editVer = 0, lastGen = {html:'', css:''}, inited = false;
const FSK = 'pinaxel.code.fs', SPK = 'pinaxel.code.split';
const PROBLEMS = {html:[], css:[]};
function init(){
  if(inited) return; inited = true;
  const hooks = lg => ({cursor:(l, c, n) => { if(tab === lg) setFoot(l, c, n); }, shortcut:codeShortcut});
  ed.html = makeEditor($('#cp-html'), 'html', onEdit, hooks('html')); ed.css = makeEditor($('#cp-css'), 'css', onEdit, hooks('css'));
  buildChrome();
  try{ $('#code-preview-frame').setAttribute('sandbox', ''); $('#code-preview-frame').setAttribute('referrerpolicy', 'no-referrer'); }catch(e){}
}
/* ---- chrome: find/replace bar, font size, footer, split view (built here so index.html stays as is) ---- */
let findBar = null, fq, fr, fcs = false;
function buildChrome(){
  const cv = $('#codeview'), acts = $('.code-actions', cv);
  const mk = (id, cls, html, tip, label) => { const b = document.createElement('button'); b.className = 'btn sm ' + cls; b.id = id; b.innerHTML = html; if(tip) b.setAttribute('data-tip', tip); b.setAttribute('aria-label', label || tip); return b; };
  const bFind = mk('code-find-btn', '', '<span aria-hidden="true">&#8981;</span><span class="lbl">Find</span>', 'Find and replace (Ctrl+F)', 'Find and replace');
  const bSm = mk('code-fs-dn', 'icon', '<span aria-hidden="true">A−</span>', 'Smaller text', 'Smaller code text');
  const bLg = mk('code-fs-up', 'icon', '<span aria-hidden="true">A+</span>', 'Larger text', 'Larger code text');
  acts.prepend(bLg); acts.prepend(bSm); acts.prepend(bFind);
  bFind.onclick = () => openFind(false); bSm.onclick = () => setFont(fontSize() - 1); bLg.onclick = () => setFont(fontSize() + 1);
  findBar = document.createElement('div'); findBar.className = 'code-find'; findBar.hidden = true; findBar.setAttribute('role', 'search'); findBar.setAttribute('aria-label', 'Find and replace');
  findBar.innerHTML = '<div class="cf-row"><input class="in cf-q" id="cf-q" placeholder="Find" aria-label="Find in the current code" autocomplete="off" spellcheck="false"><span class="cf-n" id="cf-n" role="status" aria-live="polite"></span>' +
    '<button class="btn sm icon" id="cf-cs" aria-pressed="false" data-tip="Match case" aria-label="Match case">Aa</button><button class="btn sm icon" id="cf-prev" data-tip="Previous match (Shift+Enter)" aria-label="Previous match">' + '<span aria-hidden="true">&#9650;</span>' + '</button><button class="btn sm icon" id="cf-next" data-tip="Next match (Enter)" aria-label="Next match">' + '<span aria-hidden="true">&#9660;</span>' + '</button></div>' +
    '<div class="cf-row"><input class="in cf-r" id="cf-r" placeholder="Replace with" aria-label="Replace with" autocomplete="off" spellcheck="false"><button class="btn sm" id="cf-rep">Replace</button><button class="btn sm" id="cf-all">Replace all</button><button class="btn sm icon" id="cf-x" data-tip="Close (Esc)" aria-label="Close find">' + A.icon('close') + '</button></div>';
  $('.code-head', cv).after(findBar);
  fq = $('#cf-q', findBar); fr = $('#cf-r', findBar);
  const stop = e => { e.stopPropagation(); if(e.key === 'Escape'){ e.preventDefault(); closeFind(); } }; [fq, fr].forEach(i => i.addEventListener('keydown', stop));
  fq.addEventListener('input', () => { cfReset(); updateCount(); });
  fq.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); findStep(e.shiftKey ? -1 : 1); } });
  fr.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); replaceOne(); } });
  findBar.addEventListener('keydown', e => { if(e.key === 'Escape'){ e.preventDefault(); closeFind(); } });
  $('#cf-cs', findBar).onclick = e => { fcs = !fcs; e.currentTarget.setAttribute('aria-pressed', fcs); e.currentTarget.classList.toggle('active', fcs); cfReset(); updateCount(); };
  $('#cf-prev', findBar).onclick = () => findStep(-1); $('#cf-next', findBar).onclick = () => findStep(1);
  $('#cf-rep', findBar).onclick = replaceOne; $('#cf-all', findBar).onclick = replaceAll; $('#cf-x', findBar).onclick = closeFind;
  const foot = document.createElement('div'); foot.className = 'code-foot'; foot.id = 'code-foot';
  foot.innerHTML = '<span class="cfo-lang" id="cfo-lang">HTML</span><span class="cfo-pos" id="cfo-pos">Ln 1, Col 1</span><span class="cfo-n" id="cfo-n"></span><button class="cfo-prob" id="cfo-prob" hidden></button>';
  $('.code-body', cv).after(foot);
  $('#cfo-prob').onclick = () => { const p = PROBLEMS[tab] && PROBLEMS[tab][0]; if(p && ed[tab]) ed[tab].goto(p.line); };
  /* split view: editor | splitter | preview (wide screens only; narrow screens keep the Code / Preview tabs) */
  const body = $('.code-body', cv), sp = document.createElement('div'); sp.id = 'cs-split'; sp.setAttribute('role', 'separator'); sp.setAttribute('aria-orientation', 'vertical'); sp.setAttribute('aria-label', 'Resize code and preview panels'); sp.tabIndex = 0;
  body.insertBefore(sp, $('#cp-preview'));
  const setW = (w, save) => { const tot = body.clientWidth; w = Math.max(240, Math.min(tot - 320, w)); body.style.setProperty('--cs-w', w + 'px'); sp.setAttribute('aria-valuenow', Math.round(w / Math.max(1, tot) * 100)); sp.setAttribute('aria-valuemin', 20); sp.setAttribute('aria-valuemax', 80); if(save){ try{ localStorage.setItem(SPK, String(Math.round(w / tot * 1000) / 1000)); }catch(e){} } return w; };
  let saved = 0.45; try{ saved = parseFloat(localStorage.getItem(SPK)) || 0.45; }catch(e){}
  code.setSplitWidth = setW; code.applySplitSaved = () => setW(body.clientWidth * saved);
  sp.addEventListener('pointerdown', e => { e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('drag'); document.body.classList.add('cs-dragging'); });
  sp.addEventListener('pointermove', e => { if(!sp.classList.contains('drag')) return; const r = body.getBoundingClientRect(); setW(r.right - e.clientX); });
  const endDrag = e => { if(sp.classList.contains('drag')){ sp.classList.remove('drag'); document.body.classList.remove('cs-dragging'); setW(parseFloat(body.style.getPropertyValue('--cs-w')) || 400, true); } };
  sp.addEventListener('pointerup', endDrag); sp.addEventListener('pointercancel', endDrag);
  sp.addEventListener('keydown', e => { const cur = parseFloat(body.style.getPropertyValue('--cs-w')) || body.clientWidth * saved; if(e.key === 'ArrowLeft'){ e.preventDefault(); setW(cur + 32, true); } else if(e.key === 'ArrowRight'){ e.preventDefault(); setW(cur - 32, true); } e.stopPropagation(); });
  const mq = window.matchMedia('(min-width:1000px)');
  const sync = () => { cv.classList.toggle('split', mq.matches); if(mq.matches){ if(tab === 'preview') code.showTab('html'); code.applySplitSaved(); } else body.style.removeProperty('--cs-w'); };
  mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync); window.addEventListener('resize', () => { if(mq.matches) code.applySplitSaved(); });
  code.syncSplit = sync; setFont(fontSize()); sync();
  cv.addEventListener('keydown', e => { if(e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3'].includes(e.key)){ e.preventDefault(); code.showTab(['html', 'css', 'preview'][+e.key - 1]); } });
}
function fontSize(){ let v = 13; try{ v = parseInt(localStorage.getItem(FSK)) || 13; }catch(e){} return Math.max(10, Math.min(24, v)); }
function setFont(v){
  v = Math.max(10, Math.min(24, Math.round(v))); const cv = $('#codeview'); cv.style.setProperty('--ce-fs', v + 'px'); cv.style.setProperty('--ce-lh', Math.round(v * 1.6) + 'px');
  try{ localStorage.setItem(FSK, String(v)); }catch(e){} const d = $('#code-fs-dn'), u = $('#code-fs-up'); if(d) d.disabled = v <= 10; if(u) u.disabled = v >= 24;
  if(inited){ ed.html.paint(); ed.css.paint(); } code.fontSize = v;
}
function setFoot(l, c, n){ const p = $('#cfo-pos'); if(p) p.textContent = 'Ln ' + l + ', Col ' + c; const q = $('#cfo-n'); if(q) q.textContent = n + (n === 1 ? ' line' : ' lines'); }
function runLint(){
  ['html', 'css'].forEach(k => { PROBLEMS[k] = ed[k].lint(); });
  const p = PROBLEMS[tab] || [], b = $('#cfo-prob'); if(!b) return;
  if(!p.length){ b.hidden = true; b.textContent = ''; $('#cfo-n').classList.remove('warn'); } else { b.hidden = false; b.textContent = '⚠ ' + p.length + (p.length === 1 ? ' problem' : ' problems') + ': line ' + p[0].line + ', ' + p[0].msg; b.title = 'Go to line ' + p[0].line; }
  code.problems = {html:PROBLEMS.html.slice(), css:PROBLEMS.css.slice()};
}
function codeShortcut(e){
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if(mod && !e.altKey && k === 'f' && !e.shiftKey){ e.preventDefault(); openFind(false); return true; }
  if(mod && !e.altKey && k === 'h'){ e.preventDefault(); openFind(true); return true; }
  if(mod && e.shiftKey && k === 'f'){ e.preventDefault(); $('#code-format').click(); return true; }
  if(mod && k === 's'){ e.preventDefault(); code.apply(false); return true; }
  if(k === 'escape' && findBar && !findBar.hidden){ e.preventDefault(); closeFind(); return true; }
  if(k === 'g' && mod){ e.preventDefault(); findStep(e.shiftKey ? -1 : 1); return true; }
  if(e.key === 'F3'){ e.preventDefault(); findStep(e.shiftKey ? -1 : 1); return true; }
  return false;
}
/* ---- find / replace (acts on the language tab you are editing) ---- */
function curEd(){ return tab === 'preview' ? null : ed[tab]; }
function matches(){
  const e = curEd(), q = fq && fq.value; if(!e || !q) return []; const v = e.get(); const h = fcs ? v : v.toLowerCase(), n = fcs ? q : q.toLowerCase(); const out = []; let i = 0;
  while(out.length < 20000 && (i = h.indexOf(n, i)) >= 0){ out.push(i); i += Math.max(1, n.length); } return out;
}
let cfIdx = -1;
function cfReset(){ cfIdx = -1; const e = curEd(); e && e.clearMatch(); }
function updateCount(){
  const el = $('#cf-n'); if(!el) return; const m = matches(); const q = fq.value;
  el.textContent = !q ? '' : !m.length ? 'No results' : (cfIdx >= 0 && cfIdx < m.length ? (cfIdx + 1) + ' of ' + m.length : m.length + (m.length === 1 ? ' result' : ' results')); el.classList.toggle('none', !!q && !m.length);
  fq.classList.toggle('bad', !!q && !m.length);
}
function openFind(replace){
  if(tab === 'preview'){ code.showTab('html'); }
  findBar.hidden = false; const e = curEd(); const sel = e && e.selection;
  if(sel && !sel.includes('\n') && sel.length < 200) fq.value = sel;
  (replace ? fr : fq).focus(); (replace ? fr : fq).select(); cfReset(); updateCount();
  if(fq.value && !replace) findStep(1);
}
function closeFind(){ findBar.hidden = true; const e = curEd(); if(e){ e.clearMatch(); e.focus(); } cfIdx = -1; }
function findStep(dir){
  const e = curEd(); if(!e || !fq.value){ updateCount(); return false; } const m = matches(); if(!m.length){ updateCount(); return false; }
  const len = fq.value.length, ta = e.el; let from = dir > 0 ? ta.selectionEnd : ta.selectionStart; let idx;
  if(dir > 0){ idx = m.findIndex(p => p >= from); if(idx < 0) idx = 0; } else { idx = -1; for(let i = m.length - 1; i >= 0; i--) if(m[i] < from) { idx = i; break; } if(idx < 0) idx = m.length - 1; }
  cfIdx = idx; e.select(m[idx], m[idx] + len, false); updateCount(); return true;
}
function selectedIsMatch(){ const e = curEd(); if(!e || !fq.value) return false; const s = e.selection; return !!s && (fcs ? s === fq.value : s.toLowerCase() === fq.value.toLowerCase()); }
function replaceOne(){
  const e = curEd(); if(!e || !fq.value) return; if(!selectedIsMatch()){ findStep(1); return; }
  const a = e.el.selectionStart; e.replaceRange(a, e.el.selectionEnd, fr.value); e.el.setSelectionRange(a + fr.value.length, a + fr.value.length); fr.focus(); cfIdx = -1; findStep(1); updateCount();
}
function replaceAll(){
  const e = curEd(); if(!e || !fq.value) return; const m = matches(); if(!m.length){ updateCount(); A.toast('No matches to replace'); return; }
  const v = e.get(), len = fq.value.length; let out = '', last = 0; m.forEach(p => { out += v.slice(last, p) + fr.value; last = p + len; }); out += v.slice(last);
  e.replaceAll(out); fr.focus(); cfIdx = -1; updateCount(); A.toast('Replaced ' + m.length + (m.length === 1 ? ' match' : ' matches') + ' in ' + tab.toUpperCase());
}
function onEdit(){
  dirtyCode = true; editVer++; setStatus('Editing… changes sync to the canvas automatically', '');
  if(A.pid && !A.conflict && A.saveStatus === 'saved') A.setSaveStatus('unsaved');
  clearTimeout(previewTimer); previewTimer = setTimeout(updatePreview, 250);
  clearTimeout(lintTimer); lintTimer = setTimeout(runLint, 350);
  clearTimeout(applyTimer); applyTimer = setTimeout(() => code.apply(true), 800);
  if(findBar && !findBar.hidden){ cfIdx = -1; updateCount(); }
}
function setStatus(t, cls){ const s = $('#code-status'); s.textContent = t; s.className = 'code-status ' + (cls || ''); const f = $('#cfo-n'); }
/* ---------- keep hand-written comments when the canvas regenerates the code ----------
   A comment is anchored to the thing right after it: the next element's data-id (HTML) or the next rule header with its @media context (CSS).
   After a regeneration it is put back in front of the same element / rule. If that anchor is gone the comment is appended at the end, never dropped. */
function cssScan(src){
  /* walk the CSS once: returns comments [{start,end,text,ctx}] and rule headers [{start,key}] (key = media context + selector) */
  const cm = [], hd = [], stack = []; let i = 0, segStart = 0;
  const ctx = () => stack.join(' > ');
  while(i < src.length){
    const c = src[i];
    if(c === '/' && src[i + 1] === '*'){ const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; cm.push({start:i, end, text:src.slice(i, end), ctx:ctx()}); i = end; segStart = i; continue; }
    if(c === '"' || c === "'"){ let j = i + 1; while(j < src.length && src[j] !== c){ if(src[j] === '\\') j++; j++; } i = j + 1; continue; }
    if(c === '{'){ const raw = src.slice(segStart, i); const head = raw.replace(/\s+/g, ' ').trim(); const lead = raw.length - raw.trimStart().length; hd.push({start:segStart + lead, key:ctx() + '|' + head}); if(/^@media/i.test(head)) stack.push(head); else stack.push('{'); i++; segStart = i; continue; }
    if(c === '}'){ stack.pop(); i++; segStart = i; continue; }
    if(c === ';'){ i++; segStart = i; continue; }
    i++;
  }
  return {cm, hd};
}
function carryCssComments(oldSrc, newSrc){
  if(!oldSrc || oldSrc.indexOf('/*') < 0) return {text:newSrc, n:0};
  const o = cssScan(oldSrc), nw = cssScan(newSrc); const have = new Set(nw.cm.map(c => c.text));
  const at = new Map(); const tail = []; let n = 0;
  o.cm.forEach(c => {
    if(have.has(c.text)) return;
    const nxt = o.hd.find(h => h.start >= c.end && h.key.split('|')[0] === c.ctx);
    const between = nxt ? oldSrc.slice(c.end, nxt.start) : '';
    const target = nxt && !/[{};]/.test(between.replace(/\/\*[\s\S]*?\*\//g, '')) ? nw.hd.find(h => h.key === nxt.key) : null;
    if(target){ if(!at.has(target.start)) at.set(target.start, []); at.get(target.start).push(c.text); } else tail.push(c.text);
    n++;
  });
  let out = newSrc; Array.from(at.keys()).sort((a, b) => b - a).forEach(p => { const ls = out.lastIndexOf('\n', p - 1) + 1; const ind = /^\s*/.exec(out.slice(ls, p))[0]; const pad = out.slice(ls, p).trim() ? '' : ind; out = out.slice(0, p) + at.get(p).join('\n' + pad) + '\n' + pad + out.slice(p); });
  if(tail.length) out = out.replace(/\s*$/, '') + '\n' + tail.join('\n') + '\n';
  return {text:out, n};
}
function carryHtmlComments(oldSrc, newSrc){
  if(!oldSrc || oldSrc.indexOf('<!--') < 0) return {text:newSrc, n:0};
  const cms = []; const re = /<!--[\s\S]*?(?:-->|$)/g; let m; while((m = re.exec(oldSrc))){ cms.push({start:m.index, end:m.index + m[0].length, text:m[0]}); }
  const have = new Set(); const rn = /<!--[\s\S]*?-->/g; while((m = rn.exec(newSrc))) have.add(m[0]);
  const at = new Map(), tail = []; let n = 0;
  cms.forEach(c => {
    if(have.has(c.text)) return;
    /* anchor: the next start tag after the comment, if it carries a data-id */
    const rest = oldSrc.slice(c.end); const t = /<([a-zA-Z][^\s>\/]*)([^>]*)>/.exec(rest); const idm = t && /data-id="([^"]+)"/.exec(t[2]);
    let p = -1; if(idm){ const k = newSrc.indexOf('data-id="' + idm[1] + '"'); if(k >= 0) p = newSrc.lastIndexOf('<', k); }
    if(p >= 0){ if(!at.has(p)) at.set(p, []); at.get(p).push(c.text); } else tail.push(c.text);
    n++;
  });
  let out = newSrc; Array.from(at.keys()).sort((a, b) => b - a).forEach(p => { const ls = out.lastIndexOf('\n', p - 1) + 1; const pre = out.slice(ls, p); const ind = pre.trim() ? '' : pre; out = out.slice(0, p) + at.get(p).join('\n' + ind) + '\n' + ind + out.slice(p); });
  if(tail.length) out = out.replace(/\s*$/, '') + '\n' + tail.join('\n') + '\n';
  return {text:out, n};
}
code.carryComments = (oh, oc, nh, nc) => { const h = carryHtmlComments(oh, nh), c = carryCssComments(oc, nc); return {html:h.text, css:c.text, n:h.n + c.n}; };
function generate(){
  const p = A.exportParts(); lastGen = {html:p.html, css:p.css};
  let hh = p.html + '\n', cc = p.css, kept = 0;
  if(inited){ try{ const r = code.carryComments(ed.html.get(), ed.css.get(), hh, cc); hh = r.html; cc = r.css; kept = r.n; }catch(e){ kept = 0; } }
  ed.html.set(hh); ed.css.set(cc); dirtyCode = false; syncedSig = A.sig(A.snapshot());
  A.codeStore = kept ? {base:syncedSig, html:hh, css:cc} : null;
  setStatus(kept ? 'Synced with canvas, ' + kept + (kept === 1 ? ' comment' : ' comments') + ' kept' : 'Synced with canvas', 'ok'); updatePreview(); runLint();
}
function loadStored(){ const c = A.codeStore; syncedSig = c.base; ed.html.set(c.html); ed.css.set(c.css); dirtyCode = false; setStatus('Your code is kept exactly as you wrote it', 'ok'); updatePreview(); runLint(); }
function currentDoc(){
  const html = ed.html.get(), css = ed.css.get();
  return A.embedAssets(A.fullDoc(html, css, 'inline'));
}
function updatePreview(){ clearTimeout(previewTimer); try{ const f = $('#code-preview-frame'); f.srcdoc = currentDoc(); }catch(e){ setStatus('Preview could not be built: ' + (e.message || 'error'), 'err'); } }
code.updatePreview = updatePreview;
code.showTab = function(t){
  if(t === 'preview' && $('#codeview').classList.contains('split')) t = tab === 'preview' ? 'html' : tab;
  tab = t; $$('[data-ctab]').forEach(b => { const on = b.dataset.ctab === t; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  $$('.code-pane').forEach(p => p.classList.toggle('active', p.id === 'cp-' + t));
  $('#code-format').disabled = t === 'preview'; $('#code-copy').disabled = t === 'preview'; $('#code-dl').disabled = false;
  const fb = $('#code-find-btn'); if(fb) fb.disabled = t === 'preview';
  const lg = $('#cfo-lang'); if(lg) lg.textContent = t === 'preview' ? 'Live preview' : t.toUpperCase();
  if(t === 'preview') updatePreview(); else { ed[t].paint(); const el = ed[t].el; setFoot(...(() => { const v = el.value, p = el.selectionStart; const ls = v.lastIndexOf('\n', p - 1) + 1; return [lineOf(v, p), p - ls + 1, ed[t].lines]; })()); runLint(); if(findBar && !findBar.hidden){ cfReset(); updateCount(); } }
};
code.enter = function(){
  init();
  const cs = A.codeStore;
  if(cs && cs.base === A.sig(A.snapshot())) loadStored(); else generate();
  code.syncSplit && code.syncSplit(); code.showTab(tab);
};
let applying = false;
code.reset = function(){ clearTimeout(applyTimer); dirtyCode = false; if(inited && A.mode === 'code') code.enter(); };
code.onStateChanged = function(){ if(A.mode === 'code' && inited && !dirtyCode && !applying && syncedSig !== A.sig(A.snapshot())) generate(); };

/* ---------- parse code back into the canvas ---------- */
let res_unsupported = [];
async function parse(html, css){
  const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-same-origin'); fr.style.cssText = 'position:fixed;left:-9999px;top:0;width:1600px;height:1200px;visibility:hidden;pointer-events:none';
  fr.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>' + css.replace(/<\/style/gi, '<\\/style') + '</style></head><body>' + html + '</body></html>';
  document.body.appendChild(fr); await new Promise(r => { fr.onload = r; });
  try{
    const d = fr.contentDocument, w = fr.contentWindow; const abEl = d.querySelector('.artboard') || d.body;
    const abcs = w.getComputedStyle(abEl); const ab = {name: abEl.dataset.name || 'Artboard', w: Math.round(parseFloat(abcs.width)) || A.state.artboard.w, h: Math.round(parseFloat(abcs.height)) || A.state.artboard.h, bg: colorOf(abcs.backgroundColor) || A.state.artboard.bg};
    if(abEl === d.body){ ab.w = A.state.artboard.w; ab.h = A.state.artboard.h; }
    const abr = abEl.getBoundingClientRect(); const byId = new Map(); const root = []; const groupMap = new Map(); const used = new Set(); const notes = [];
    const num = v => { const f = parseFloat(v); return isNaN(f) ? 0 : f; };
    const proc = (el, root, par) => {
      const cs = w.getComputedStyle(el), tag = el.tagName.toLowerCase();
      let type = el.dataset.type; if(!A.TYPES[type] || type === 'group') type = tag === 'img' ? 'image' : tag === 'button' ? 'button' : /^h[1-6]$/.test(tag) ? 'heading' : tag === 'p' ? 'paragraph' : 'html';
      const r = el.getBoundingClientRect(); const abs = cs.position === 'absolute';
      const n = A.newNode(type); if(el.dataset.id && !used.has(el.dataset.id)){ n.id = el.dataset.id; } used.add(n.id);
      n.name = el.dataset.name || A.TYPES[type].label;
      const og = A.originOf(par); byId.set(n.id, {n, og});
      if(abs){ n.x = num(cs.left) + og.x; n.y = num(cs.top) + og.y; n.w = num(cs.width); n.h = num(cs.height); } else { n.x = r.left - abr.left; n.y = r.top - abr.top; n.w = r.width; n.h = r.height; }
      n.x = A.round(n.x); n.y = A.round(n.y); n.w = A.round(Math.max(1, n.w)); n.h = A.round(Math.max(1, n.h));
      const tf = cs.transform; if(tf && tf !== 'none'){ const mt = /matrix\(([^)]+)\)/.exec(tf); if(mt){ const v = mt[1].split(',').map(parseFloat); n.rot = A.round(Math.atan2(v[1], v[0]) * 180 / Math.PI, 1); } }
      n.visible = !el.hasAttribute('hidden'); if(cs.display === 'none' && !el.hasAttribute('hidden')) n.hid = true; n.locked = el.dataset.locked === 'true';
      n.fill = colorOf(cs.backgroundColor); n.opacity = A.clamp(num(cs.opacity), 0, 1);
      { const bi = String(cs.backgroundImage || ''), C = '(rgba?\\([^)]*\\)|#[0-9a-f]{3,8}|transparent)', m = bi.match(new RegExp('^(linear|radial)-gradient\\(\\s*(?:([\\d.]+)deg|circle(?: at 50% 50%)?)?\\s*,?\\s*' + C + '\\s*,\\s*' + C + '\\s*\\)$', 'i'));
        if(m && type !== 'line'){ const g = {k:m[1].toLowerCase(), a:m[2] !== undefined ? parseFloat(m[2]) : 180, c1:m[3], c2:m[4]}; if(A.gradOk(g)) n.grad = g; } }
      const bw = num(cs.borderTopWidth); n.bw = cs.borderTopStyle === 'none' ? 0 : bw; n.bc = colorOf(cs.borderTopColor) || '#000000';
      const rad = cs.borderTopLeftRadius;
      if(rad.includes('%')){ const pct = num(rad); if(type !== 'circle' && pct >= 50) n.br = 9999; else if(type !== 'circle' && pct > 0){ n.br = A.round(Math.min(n.w, n.h) * pct / 100); notes.push('border-radius ' + rad.trim() + ' imported as ' + n.br + 'px'); } }
      else n.br = A.round(num(rad));
      { const L = A.parseShadows(cs.boxShadow); if(L.length){ n.sh = L[0]; if(L.length > 1) n.shx = L.slice(1, 7); } }
      const fl = /blur\(([\d.]+)px\)/.exec(cs.filter || ''); n.blur = fl ? parseFloat(fl[1]) : 0;
      { const ff = {}, fs = cs.filter || ''; Object.keys(A.FLT).forEach(k => { const m = new RegExp(A.FLT[k][0] + '\\((-?[\\d.]+)(%|deg)?\\)').exec(fs); if(m){ let v = parseFloat(m[1]); if(A.FLT[k][1] === '%' && !m[2] && v <= 3) v *= 100; ff[k] = v; } }); const cf = A.cleanFlt(ff); if(cf) n.flt = cf; }
      if(cs.clipPath && cs.clipPath !== 'none') n.clip = cs.clipPath;
      if(A.TYPES[type].textual){
        n.text = el.textContent; { const rt = []; let pos = 0; el.childNodes.forEach(c => { const L = c.textContent.length; if(c.nodeType === 1 && c.tagName === 'SPAN' && L){ const sy = c.style, o = {s:pos, e:pos + L}; if(parseInt(sy.fontWeight, 10) >= 600 || sy.fontWeight === 'bold') o.b = true; if(sy.fontStyle === 'italic') o.i = true; if((sy.textDecorationLine || sy.textDecoration || '').includes('underline')) o.u = true; const cc = sy.color && colorOf(c.ownerDocument.defaultView.getComputedStyle(c).color); if(cc) o.c = cc; if(Object.keys(o).length > 2) rt.push(o); } pos += L; }); const cl = A.cleanRt(rt, n.text.length); if(cl) n.rt = cl; }
        n.ff = cs.fontFamily; n.fs = num(cs.fontSize); n.fw = String(cs.fontWeight); const lh = cs.lineHeight; n.lh = lh === 'normal' ? 1.2 : A.round(num(lh) / (n.fs || 16), 2);
        n.ls = cs.letterSpacing === 'normal' ? 0 : A.round(num(cs.letterSpacing), 2); n.ta = ['left','center','right','justify'].includes(cs.textAlign) ? cs.textAlign : (cs.textAlign === 'start' ? 'left' : cs.textAlign === 'end' ? 'right' : 'left');
        n.tt = ['uppercase','lowercase','capitalize'].includes(cs.textTransform) ? cs.textTransform : 'none'; n.wrap = !/^pre$|nowrap/.test(cs.whiteSpace); n.ts = el.dataset.ts || 'custom';
        n.va = type === 'button' ? (cs.alignItems === 'flex-start' ? 'top' : cs.alignItems === 'flex-end' ? 'bottom' : 'center') : (cs.display === 'flex' && cs.flexDirection === 'column' ? (cs.justifyContent === 'flex-end' ? 'bottom' : cs.justifyContent === 'center' ? 'center' : 'top') : 'top');
        if(type === 'button'){ n.href = el.getAttribute('href') || ''; n.pad = num(cs.paddingLeft); n.hfill = el.dataset.hfill || ''; n.hcolor = el.dataset.hcolor || ''; }
        n.color = colorOf(cs.color) || '#000000'; const td = cs.textDecorationLine || cs.textDecoration || 'none'; n.td = td.includes('underline') ? 'underline' : td.includes('line-through') ? 'line-through' : 'none'; n.italic = cs.fontStyle === 'italic';
      } else if(type === 'image'){
        let src = el.getAttribute('src') || ''; const m = /^assets\/(.+)$/.exec(src);
        if(m){ const a = A.assets.find(x => A.assetFile(x) === m[1]); n.src = a ? 'asset:' + a.id : ''; }
        else if(src.startsWith('data:')){ let a = A.assets.find(x => x.src === src); if(!a){ a = {id:A.uid(), name:'pasted-image.png', src, type:'image', w:n.w, h:n.h}; A.assets.push(a); A.assetFile(a); A.idb.put(a); } n.src = 'asset:' + a.id; }
        else n.src = src;
        n.fit = ['fill','contain','none','scale-down'].includes(cs.objectFit) ? cs.objectFit : 'cover'; const op = (cs.objectPosition || '50% 50%').split(' ').map(parseFloat); n.px = isNaN(op[0]) ? 50 : op[0]; n.py = isNaN(op[1]) ? 50 : op[1]; n.alt = el.getAttribute('alt') || ''; n.ar = false;
      } else if(type === 'html'){
        n.html = el.dataset.type === 'html' ? el.innerHTML : el.outerHTML;
        if(el.dataset.type !== 'html'){ n.fill = ''; n.bw = 0; n.opacity = 1; n.rot = 0; n.sh = {x:0,y:0,b:0,c:'rgba(0,0,0,0.35)'}; }
      }
      if(type === 'circle' || type === 'ellipse') n.br = 0;
      if(type === 'polygon'){ n.sides = parseInt(el.dataset.sides) || 5; n.clip = ''; }
      n.bs = ['dashed','dotted','double'].includes(cs.borderTopStyle) ? cs.borderTopStyle : 'solid';
      if(type === 'frame' || type === 'container'){ n.pad = num(cs.paddingTop); n.ov = cs.overflow === 'hidden' ? 'hidden' : 'visible'; }
      if((type === 'frame' || type === 'container') && cs.display === 'flex' && /^(row|column)$/.test(cs.flexDirection) && Array.from(el.children).some(c => { const pc = w.getComputedStyle(c).position; return pc !== 'absolute' && pc !== 'fixed'; })){
        const gp = parseFloat(cs.columnGap || cs.gap), ai = cs.alignItems, jc = cs.justifyContent;
        const lay = A.cleanLay({m:'flex', dir:cs.flexDirection, gap:isNaN(gp) ? 0 : gp, ai:ai === 'flex-start' || ai === 'normal' ? 'start' : ai === 'flex-end' ? 'end' : ai, jc:jc === 'flex-end' ? 'end' : jc === 'space-between' ? 'between' : jc === 'center' ? 'center' : 'start'}); if(lay) n.lay = lay; }
      // groups
      const gp = el.dataset.groups ? el.dataset.groups.split('|').filter(Boolean).map(s => { const i = s.indexOf(':'); return {id:s.slice(0, i), name:decodeURIComponent(s.slice(i + 1))}; }) : [];
      const gchain = [];
      let arr = root; gp.forEach(g => { let grp = arr[arr.length - 1]; if(!(grp && grp.children && grp.id === g.id)){ grp = {id:g.id, type:'group', name:g.name, visible:true, locked:false, children:[]}; arr.push(grp); } gchain.push(grp); arr = grp.children; });
      arr.push(n); byId.get(n.id).gs = gchain;
      /* restore each group's own responsive shift/hide from data-grs (validated: known breakpoints, finite numbers, booleans only) */
      if(el.dataset.grs){ el.dataset.grs.split('|').forEach(ent => { const t = ent.indexOf('~'); if(t < 1) return; const grp = gchain.find(x => x.id === ent.slice(0, t)); if(!grp) return;
        ent.slice(t + 1).split(';').forEach(kv => { const m = /^(tablet|mobile)\.(dx|dy|hid)=(-?[\d.]+(?:e[-+]?\d+)?)$/i.exec(kv); if(!m) return; const val = m[2] === 'hid' ? (m[3] === '1') : parseFloat(m[3]); if(m[2] !== 'hid' && !isFinite(val)) return;
          grp.rs = grp.rs || {}; grp.rs[m[1]] = grp.rs[m[1]] || {}; grp.rs[m[1]][m[2]] = val; }); }); }
      if(A.isCont(n)){ n.kids = []; Array.from(el.children).forEach(ch => { if(ch.dataset && ch.dataset.type) proc(ch, n.kids, n); }); }
    };
    Array.from(abEl.children).forEach(el => proc(el, root, null));
    /* responsive overrides: @media (max-width: <breakpoint>px) rules on .e-<id> selectors */
    try{
      const B = A.resp.bps(); const unsupported = [];
      const pxv = v => { const f = parseFloat(v); return isNaN(f) ? undefined : f; }; const TA_IMPORT = ['left', 'center', 'right', 'justify'];
      const visit = rules => Array.from(rules).forEach(r => {
        if(r.type === 1){
          /* a top-level rule is only reported when it is not one of the selectors the exporter itself writes */
          const KNOWN = /^(\*|\*::before|\*::after|::before|::after|body|html|\.artboard|\.el|\.el\[hidden\]|\.e-[\w-]+|\.e-[\w-]+:hover)$/;
          const parts = (r.selectorText || '').split(',').map(x => x.trim()).filter(Boolean);
          const odd = parts.filter(x => !KNOWN.test(x)); if(odd.length) unsupported.push(...odd.map(x => x + ' (top-level rule)'));
          return;
        }
        if(r.type !== 4){ return; }
        const m = /^\(\s*max-width:\s*([\d.]+)px\s*\)$/.exec(r.conditionText.trim()); const bp = m ? (+m[1] === B.tablet ? 'tablet' : +m[1] === B.mobile ? 'mobile' : '') : '';
        if(!bp){ unsupported.push(r.conditionText); return; }
        Array.from(r.cssRules).forEach(sr => {
          const mm = sr.selectorText && /^\.e-([\w-]+)$/.exec(sr.selectorText.trim()); const e = mm && byId.get(mm[1]);
          if(!e){ unsupported.push(sr.selectorText || sr.cssText.slice(0, 30)); return; }
          const st = sr.style, o = {}, n = e.n;
          let v;
          if((v = pxv(st.left)) !== undefined) o.x = A.round(v + e.og.x); if((v = pxv(st.top)) !== undefined) o.y = A.round(v + e.og.y);
          if((v = pxv(st.width)) !== undefined) o.w = A.round(v); if((v = pxv(st.height)) !== undefined) o.h = A.round(v);
          if((v = pxv(st.fontSize)) !== undefined && A.TYPES[n.type].textual) o.fs = v;
          if(st.padding){ const parts = st.padding.split(/\s+/); v = pxv(parts[parts.length === 1 ? 0 : 1]); if(v !== undefined) o.pad = v; }
          if(st.opacity !== '' && !isNaN(parseFloat(st.opacity))) o.opacity = A.clamp(parseFloat(st.opacity), 0, 1);
          if(st.display) o.hid = st.display === 'none';
          { const c = k => colorOf(k); const col = v => { v = c(v); return A.okColor(v) ? v : undefined; };
            if(st.color && A.TYPES[n.type].textual){ const x = col(st.color); if(x) o.color = x; }
            if(st.background && st.background !== 'none'){ const x = col(st.backgroundColor); if(x !== undefined) o.fill = x; } else if(st.background === 'none') o.fill = '';
            if(st.borderTopColor){ const x = col(st.borderTopColor); if(x) o.bc = x; }
            if(st.borderTopWidth !== ''){ const x = pxv(st.borderTopWidth); if(x !== undefined) o.bw = x; }
            if(st.borderTopStyle){ if(['solid', 'dashed', 'dotted', 'double'].includes(st.borderTopStyle)) o.bs = st.borderTopStyle; }
            if(st.borderTopLeftRadius){ if(/%/.test(st.borderTopLeftRadius)){ const pct = pxv(st.borderTopLeftRadius); if(pct !== undefined && n.type !== 'circle'){ if(pct >= 50){ o.br = 9999; } else if(pct > 0){ const ew = o.w !== undefined ? o.w : n.w, eh = o.h !== undefined ? o.h : n.h; o.br = A.round(Math.min(ew, eh) * pct / 100); } if(o.br !== undefined) notes.push('border-radius ' + st.borderTopLeftRadius.trim() + ' imported as ' + (o.br === 9999 ? 'pill' : o.br + 'px')); } } else { const x = pxv(st.borderTopLeftRadius); if(x !== undefined) o.br = x; } }
            if(st.transform){ if(st.transform === 'none') o.rot = 0; else { const mt = /rotate\(\s*(-?[\d.]+)deg\s*\)/.exec(st.transform); if(mt) o.rot = A.round(parseFloat(mt[1]), 1); } }
            if(st.lineHeight){ if(/^[\d.]+$/.test(st.lineHeight)) o.lh = parseFloat(st.lineHeight); else if(st.lineHeight === 'normal') o.lh = 1.2; else { const mpx = /^([\d.]+)px$/.exec(st.lineHeight.trim()); if(mpx){ const efs = o.fs !== undefined ? o.fs : n.fs || 16; o.lh = A.round(parseFloat(mpx[1]) / efs, 2); notes.push('line-height ' + mpx[1] + 'px imported as a ratio of ' + o.lh); } } }
            if(st.textAlign && TA_IMPORT.includes(st.textAlign)) o.ta = st.textAlign;
            if(st.objectFit && ['cover', 'contain', 'fill', 'none', 'scale-down'].includes(st.objectFit)) o.fit = st.objectFit;
            if(st.objectPosition){ const op = st.objectPosition.split(' ').map(parseFloat); if(op.length === 2 && isFinite(op[0]) && isFinite(op[1])){ o.px = op[0]; o.py = op[1]; } }
            if(st.boxShadow){ const L = A.parseShadows(st.boxShadow); if(st.boxShadow === 'none'){ o.sh = {x:0, y:0, b:0, c:'rgba(0,0,0,0.35)'}; o.shx = []; } else if(L.length){ o.sh = L[0]; o.shx = L.slice(1, 7); } } }
          /* the leaf's CSS holds the shifted position: take the group's own shift (data-grs) back out so it is not baked into the child */
          if(e.gs && e.gs.length && A.resp.groupAcc){ const acc = A.resp.groupAcc(e.gs, bp); const upr = bp === 'mobile' ? (n.rs && n.rs.tablet) : null;
            if(acc.dx && o.x !== undefined){ o.x = A.round(o.x - acc.dx); if(o.x === (upr && upr.x !== undefined ? upr.x : n.x)) delete o.x; }
            if(acc.dy && o.y !== undefined){ o.y = A.round(o.y - acc.dy); if(o.y === (upr && upr.y !== undefined ? upr.y : n.y)) delete o.y; }
            if(acc.hid && o.hid === true) delete o.hid; }
          if(Object.keys(o).length){ n.rs = n.rs || {}; n.rs[bp] = Object.assign(n.rs[bp] || {}, o); }
        });
      });
      Array.from(d.styleSheets).forEach(ss => { try{ visit(ss.cssRules); }catch(e){} });
      res_unsupported = unsupported;
    }catch(e){}
    return {ab, root, unsupported: res_unsupported, notes};
  } finally { fr.remove(); }
}
/* box-shadow list -> [{x,y,b,c,s?,i?}] (s = spread px, i = inset) */
A.parseShadows = function(v){
  if(!v || v === 'none') return []; const parts = []; let d = 0, cur = '';
  for(const ch of v){ if(ch === '(') d++; if(ch === ')') d--; if(ch === ',' && d === 0){ parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur);
  return parts.map(sp => { const inset = /\binset\b/.test(sp); const cm = /(rgba?\([^)]*\)|#[0-9a-f]{3,8}\b)/i.exec(sp); const nums = (sp.replace(/rgba?\([^)]*\)/, '').match(/-?\d+(\.\d+)?px/g) || []).map(parseFloat);
    const o = {x:nums[0] || 0, y:nums[1] || 0, b:Math.max(0, nums[2] || 0), c: cm ? colorOf(cm[1]) || 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.35)'}; if(nums[3]) o.s = Math.max(-500, Math.min(500, nums[3])); if(inset) o.i = true; return o; }).filter(Boolean);
};
function colorOf(c){ if(!c || c === 'transparent' || /^rgba\(\s*0,\s*0,\s*0,\s*0\s*\)$/.test(c)) return ''; const m = /^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/.exec(c); if(m) return '#' + [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join(''); return c; }

code.parse = parse;
code.apply = async function(silent){
  clearTimeout(applyTimer);
  if(!inited || !dirtyCode){ if(!silent) setStatus('Nothing to apply', ''); return; }
  if(applying) { applyTimer = setTimeout(() => code.apply(silent), 200); return; }
  const html = ed.html.get(), css = ed.css.get(), ver = editVer; applying = true;
  try{
    const res = await parse(html, css);
    A.state.artboard = Object.assign({}, A.state.artboard, res.ab); A.state.root = res.root;
    A.sel = A.sel.filter(id => A.find(id));
    try{ A.commit(); } catch(e){ throw e; }
    A.codeStore = {html, css, base:A.sig(A.snapshot())}; syncedSig = A.codeStore.base;
    if(ver === editVer){ dirtyCode = false; setStatus((res.unsupported && res.unsupported.length ? 'Kept in code, not synced to canvas: ' + [...new Set(res.unsupported)].slice(0, 3).join(', ') + '. ' : '') + (res.notes && res.notes.length ? 'Adjusted on import: ' + [...new Set(res.notes)].slice(0, 3).join('; ') + '. ' : '') + 'Applied to canvas ' + new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', second:'2-digit'}), 'ok'); }
    else { applyTimer = setTimeout(() => code.apply(true), 50); }   /* typed while parsing: apply again, never drop it */
    A.dirty();
    if(!silent) A.ui.toast('Code applied to the canvas');
  }catch(e){ setStatus('Could not apply: ' + (e.message || 'parse error') + '. Your code is untouched.', 'err'); if(!silent) A.ui.toast('Could not apply the code. Your code is untouched.', true); }
  finally{ applying = false; }
};
A.codePending = () => inited && dirtyCode;

/* ---------- toolbar actions ---------- */
function curEditor(){ return ed[tab]; }
$('#code-format').addEventListener('click', () => {
  if(tab === 'preview') return; const e = ed[tab]; const src = e.get();
  if(!src.trim()){ A.ui.toast('Nothing to format: ' + tab.toUpperCase() + ' is empty'); return; }
  const probs = e.lint();
  if(probs.length){ const p = probs[0]; A.ui.toast('Not formatted: ' + tab.toUpperCase() + ' has a problem on line ' + p.line + ' (' + p.msg + '). Your code is unchanged.', true); setStatus('Not formatted: line ' + p.line + ', ' + p.msg, 'err'); e.goto(p.line); return; }
  let out; try{ out = tab === 'html' ? fmtHTML(src) : fmtCSS(src); }catch(err){ A.ui.toast('Could not format ' + tab.toUpperCase() + '. Your code is unchanged.', true); return; }
  if(out === src){ A.ui.toast(tab.toUpperCase() + ' is already formatted'); return; }
  e.replaceAll(out); A.ui.toast('Formatted ' + tab.toUpperCase());
});
$('#code-copy').addEventListener('click', async () => {
  if(tab === 'preview') return; const txt = ed[tab].get();
  try{ await navigator.clipboard.writeText(txt); }catch(e){ const t = ed[tab].el; t.select(); document.execCommand && document.execCommand('copy'); }
  A.ui.toast(tab.toUpperCase() + ' copied to clipboard');
});
$('#code-dl').addEventListener('click', () => {
  if(tab === 'css') A.download('styles.css', ed.css.get(), 'text/css');
  else if(tab === 'html') A.download('index.html', A.fullDoc(ed.html.get(), '', 'linked'), 'text/html');
  else A.download(A.slug() + '.html', currentDoc(), 'text/html');
  A.ui.toast('Download started');
});
$('#code-apply').addEventListener('click', () => { if(!dirtyCode){ A.ui.toast('Canvas already matches the code'); return; } code.apply(false); });
$$('[data-ctab]').forEach(b => b.addEventListener('click', () => code.showTab(b.dataset.ctab)));

code.leave = async function(){ if(dirtyCode){ clearTimeout(applyTimer); await code.apply(true); } };
})();
/* Pinaxel responsive engine (Phase 7): viewport presets, breakpoint overrides, @media export.
   Model: the canvas is absolutely positioned, so there is no reflow. Each node keeps BASE values (desktop) and sparse
   per-breakpoint overrides in node.rs = {tablet:{x,y,w,h,fs,pad,opacity,hid}, mobile:{...}}. Cascade is desktop-first like
   CSS max-width queries: mobile inherits tablet, tablet inherits base. While a breakpoint viewport is active the node
   fields hold the EFFECTIVE values (so every existing tool keeps working); every commit/snapshot moves edits into the
   active breakpoint's overrides and keeps the base untouched. */
(function(){
'use strict';
const A = window.A, $ = A.$, $$ = A.$$;
const RP = ['x', 'y', 'w', 'h', 'fs', 'pad', 'opacity'];
/* Step 2: more per-viewport properties. color = text color, fill = background, bc/bw/bs = border, br = radius, rot = rotation,
   lh = line height, ta = text align, fit/px/py = image fit and crop, sh = first shadow, shx = extra shadows (up to 6). */
const RP2 = ['rot', 'color', 'fill', 'bc', 'bw', 'bs', 'br', 'lh', 'ta', 'fit', 'px', 'py', 'sh', 'shx'];
const RPALL = RP.concat(RP2);
const BS_OK = ['solid', 'dashed', 'dotted', 'double', 'none'], TA_OK = ['left', 'center', 'right', 'justify'], FIT_OK = ['cover', 'contain', 'fill', 'none', 'scale-down'];
/* a colour is only kept when it is plain colour syntax: no url(), no semicolons, no var(), no expressions */
const okColor = c => typeof c === 'string' && c.length <= 64 && (c === '' || /^#[0-9a-f]{3,8}$/i.test(c) || /^(rgb|hsl)a?\(\s*[\d.]+%?(\s*[, ]\s*[\d.]+%?){2}(\s*[,\/]\s*[\d.]+%?)?\s*\)$/i.test(c) || /^[a-z]{3,24}$/i.test(c));
A.okColor = okColor;
const fin = v => typeof v === 'number' && isFinite(v);
const cleanSh = e => (e && typeof e === 'object' && fin(e.x) && fin(e.y) && fin(e.b) && e.b >= 0 && okColor(e.c) && e.c !== '') ? Object.assign({x:e.x, y:e.y, b:e.b, c:e.c}, (typeof e.s === 'number' && isFinite(e.s) && e.s !== 0) ? {s:Math.max(-500, Math.min(500, e.s))} : null, e.i === true ? {i:true} : null) : null;
const cleanShx = a => Array.isArray(a) ? a.map(cleanSh).filter(Boolean).slice(0, 6) : [];
A.cleanShx = cleanShx;
const cl = v => (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
const eq = (a, b) => (a && typeof a === 'object') || (b && typeof b === 'object') ? JSON.stringify(a) === JSON.stringify(b) : a === b;
const PRESETS = {desktop:{label:'Desktop', w:null, h:null}, laptop:{label:'Laptop', w:1366, h:768}, tablet:{label:'Tablet', w:768, h:1024}, mobile:{label:'Mobile', w:390, h:844}, custom:{label:'Custom'}};
const DEF_BP = {tablet:1024, mobile:640};
/* Step 3: editable breakpoints. Safe limits keep the values inside the viewport width range (200..4000) and ordered
   (tablet strictly above mobile) so the max-width cascade can never invert. */
const BP_MIN = 200, BP_MAX = 4000;
const cleanBps = (t, m) => {
  t = Math.round(+t); m = Math.round(+m);
  if(!isFinite(t) && !isFinite(m)) return null;
  const cur = bps(); if(!isFinite(t)) t = cur.tablet; if(!isFinite(m)) m = cur.mobile;
  m = A.clamp(m, BP_MIN, BP_MAX - 1); t = A.clamp(t, m + 1, BP_MAX);
  return {tablet:t, mobile:m};
};
const R = A.resp = {ctx:'base', preset:'desktop', zoomMode:'fit'};
let proj = null;   /* Map id -> {P:{prop:effective}, B:{prop:base}} while a breakpoint is projected */
let baseAb = null;
/* untrusted project data: keep only known responsive keys with plain finite numbers (strings would reach CSS output and the inspector) */
const RS_KEYS = {x:1, y:1, w:1, h:1, fs:1, pad:1, opacity:1, hid:1, rot:1, color:1, fill:1, bc:1, bw:1, bs:1, br:1, lh:1, ta:1, fit:1, px:1, py:1, sh:1, shx:1};
const RS_COLOR = {color:1, fill:1, bc:1}, RS_NUM = {rot:1, bw:1, br:1, lh:1, px:1, py:1};
A.cleanRs = function(rs){
  if(!rs || typeof rs !== 'object' || Array.isArray(rs)) return undefined; const out = {};
  ['tablet', 'mobile'].forEach(bp => { const r = rs[bp]; if(!r || typeof r !== 'object') return; const c = {};
    Object.keys(RS_KEYS).forEach(k => { const v = r[k]; if(v === undefined) return; if(k === 'hid'){ if(typeof v === 'boolean') c.hid = v; }
      else if(RS_COLOR[k]){ if(okColor(v)) c[k] = v; }
      else if(k === 'bs'){ if(BS_OK.includes(v)) c.bs = v; } else if(k === 'ta'){ if(TA_OK.includes(v)) c.ta = v; } else if(k === 'fit'){ if(FIT_OK.includes(v)) c.fit = v; }
      else if(k === 'sh'){ const e = cleanSh(v); if(e) c.sh = e; } else if(k === 'shx'){ if(Array.isArray(v)) c.shx = cleanShx(v); }
      else if(typeof v === 'number' && isFinite(v) && (!RS_NUM[k] || (k !== 'bw' && k !== 'br' || v >= 0))) c[k] = v; });
    if(Object.keys(c).length) out[bp] = c; });
  return Object.keys(out).length ? out : undefined;
};
/* group overrides (Step 4): only dx/dy shifts and hid, clamped; anything else is dropped as untrusted */
const cleanRsGroup = rs => {
  if(!rs || typeof rs !== 'object' || Array.isArray(rs)) return undefined; const out = {};
  ['tablet', 'mobile'].forEach(bp => { const r = rs[bp]; if(!r || typeof r !== 'object') return; const c = {};
    if(typeof r.hid === 'boolean') c.hid = r.hid;
    ['dx', 'dy'].forEach(k => { const v = r[k]; if(typeof v === 'number' && isFinite(v)) c[k] = A.clamp(v, -20000, 20000); });
    if(Object.keys(c).length) out[bp] = c; });
  return Object.keys(out).length ? out : undefined;
};
const normState0 = A.normalizeState;
A.normalizeState = function(p){
  const st = normState0.apply(this, arguments);
  if(st.fonts !== undefined){ const f = A.cleanFonts(st.fonts); if(f.length) st.fonts = f; else delete st.fonts; }
  A.walk(st.root, n => { if(n.rs !== undefined){ const c = n.children ? cleanRsGroup(n.rs) : A.cleanRs(n.rs); if(c) n.rs = c; else delete n.rs; }
    if(n.shx !== undefined){ const x = cleanShx(n.shx); if(x.length) n.shx = x; else delete n.shx; }
    if(n.sh !== undefined && n.type !== 'group'){ const c = cleanSh(n.sh); n.sh = c || {x:0, y:0, b:0, c:'rgba(0,0,0,0.35)'}; }
    if(n.lay !== undefined){ const c = A.isCont(n) ? A.cleanLay(n.lay) : null; if(c) n.lay = c; else delete n.lay; }
    if(n.rt !== undefined){ const c = (typeof n.text === 'string') ? A.cleanRt(n.rt, n.text.length) : null; if(c) n.rt = c; else delete n.rt; }
    if(n.flt !== undefined){ const f = A.cleanFlt(n.flt); if(f) n.flt = f; else delete n.flt; }
    if(n.grad !== undefined){ if(A.gradOk(n.grad)) n.grad = {k:n.grad.k, a:A.clamp(n.grad.a, 0, 360), c1:n.grad.c1.trim(), c2:n.grad.c2.trim()}; else delete n.grad; } });
  if(st.vp && typeof st.vp === 'object'){ const v = st.vp, ok = k => typeof v[k] === 'number' && isFinite(v[k]) && v[k] >= 1 && v[k] <= 20000; if(!['desktop', 'laptop', 'tablet', 'mobile', 'custom'].includes(v.preset)) v.preset = 'desktop'; ['w', 'h', 'dw', 'dh'].forEach(k => { if(!ok(k)) delete v[k]; }); } else if(st.vp !== undefined) delete st.vp;
  if(st.bps !== undefined){ const b = st.bps; const t = b && +b.tablet, m = b && +b.mobile;
    if(!b || typeof b !== 'object' || Array.isArray(b) || !isFinite(t) || !isFinite(m) || m < 200 || t > 4000 || m >= t) delete st.bps;
    else st.bps = {tablet:Math.round(t), mobile:Math.round(m)}; }
  return st;
};
const bps = () => { const b = (A.state && A.state.bps) || {}; const t = +b.tablet || DEF_BP.tablet, m = +b.mobile || DEF_BP.mobile; return {tablet:Math.max(t, m + 1), mobile:Math.min(m, t - 1)}; };
R.bps = bps; R.DEF_BP = DEF_BP; R.BP_MIN = BP_MIN; R.BP_MAX = BP_MAX;
const chain = ctx => ctx === 'mobile' ? ['tablet', 'mobile'] : ctx === 'tablet' ? ['tablet'] : [];
const leaves = (nodes, fn) => nodes.forEach(n => { if(n.children) leaves(n.children, fn); else { fn(n); if(n.kids) leaves(n.kids, fn); } });
const leavesP = (nodes, path, fn) => nodes.forEach(n => { if(n.children) leavesP(n.children, path.concat(n), fn); else { fn(n, path); if(n.kids) leavesP(n.kids, path.concat(n), fn); } });
/* Step 4: responsive groups. A group node may carry rs = {tablet:{dx,dy,hid}, mobile:{...}}: dx/dy shift every descendant
   leaf (nested groups accumulate), hid hides the whole subtree. Same desktop-first cascade as leaves (mobile inherits
   tablet unless it overrides). A leaf's final position = its own effective value + the sum of ancestor group shifts. */
const gEff = (g, ctx, p) => { let v; chain(ctx).forEach(l => { const o = g.rs && g.rs[l]; if(o && o[p] !== undefined) v = o[p]; }); return v; };
const gAcc = (path, ctx) => { const a = {dx:0, dy:0, hid:false}; (path || []).forEach(g => { if(!g.children) return; const x = gEff(g, ctx, 'dx'), y = gEff(g, ctx, 'dy'); if(typeof x === 'number') a.dx += x; if(typeof y === 'number') a.dy += y; if(gEff(g, ctx, 'hid') === true) a.hid = true; }); return a; };
R.groupAcc = gAcc;
const hasProp = (n, p) => p === 'shx' || n[p] !== undefined;
const ctxFor = w => { const b = bps(); return w <= b.mobile ? 'mobile' : w <= b.tablet ? 'tablet' : 'base'; };
R.ctxForWidth = ctxFor;

function eff(n, ctx, p){ let v = n[p]; if(p === 'hid') v = !!n.hid; if(p === 'shx' && v === undefined) v = []; chain(ctx).forEach(l => { const o = n.rs && n.rs[l]; if(o && o[p] !== undefined) v = o[p]; }); return v; }
/* Put effective values for ctx into the live nodes (state must be canonical when called). */
function project(ctx){
  proj = new Map(); R.ctx = ctx;
  const ab = A.state.artboard; baseAb = {w:ab.w, h:ab.h};
  leavesP(A.state.root, [], (n, path) => {
    const acc = gAcc(path, ctx);
    const P = {}, B = {};
    RPALL.concat('hid').forEach(p => { if(p !== 'hid' && !hasProp(n, p)) return; B[p] = p === 'hid' ? !!n.hid : (p === 'shx' ? cl(n.shx || []) : cl(n[p]));
      let v = cl(eff(n, ctx, p));
      if(p === 'x') v += acc.dx; else if(p === 'y') v += acc.dy; else if(p === 'hid') v = !!(v || acc.hid);
      P[p] = v; n[p] = cl(v); });
    proj.set(n.id, {P, B, acc});
  });
  const vp = A.state.vp || {}; if(vp.w) ab.w = vp.w; if(vp.h) ab.h = vp.h;
}
/* Move edits made while projected into overrides and restore base values. In place. */
function settle(st){
  if(!proj) return st;
  const ctx = R.ctx;
  leavesP(st.root, [], (n) => {
    const e = proj.get(n.id); if(!e) return;
    RPALL.concat('hid').forEach(p => {
      if(!(p in e.B)) return;
      let cur = n[p]; if(p === 'hid') cur = !!cur; if(p === 'shx' && cur === undefined) cur = [];
      if(!eq(cur, e.P[p]) && !(typeof cur === 'number' && isNaN(cur))){
        n.rs = n.rs || {}; n.rs[ctx] = n.rs[ctx] || {};
        const lower = chain(ctx).slice(0, -1); let inh = e.B[p]; lower.forEach(l => { const o = n.rs && n.rs[l]; if(o && o[p] !== undefined) inh = o[p]; });
        /* a leaf override never bakes in an ancestor group shift: store the value without the shift */
        if(p === 'x' || p === 'y'){ const store = p === 'x' ? cur - (e.acc ? e.acc.dx : 0) : cur - (e.acc ? e.acc.dy : 0);
          if(eq(store, inh)) delete n.rs[ctx][p]; else n.rs[ctx][p] = cl(store); }
        else if(eq(cur, inh)) delete n.rs[ctx][p]; else n.rs[ctx][p] = cl(cur);
      }
      if(p === 'hid'){ if(e.B.hid) n.hid = true; else delete n.hid; }
      else if(p === 'shx'){ if(e.B.shx && e.B.shx.length) n.shx = cl(e.B.shx); else delete n.shx; }
      else n[p] = cl(e.B[p]);
    });
    if(n.rs){ Object.keys(n.rs).forEach(k => { if(!Object.keys(n.rs[k]).length) delete n.rs[k]; }); if(!Object.keys(n.rs).length) delete n.rs; }
  });
  const ab = st.artboard; st.vp = Object.assign({}, st.vp || {}, {w:ab.w, h:ab.h}); ab.w = baseAb.w; ab.h = baseAb.h;
  return st;
}
const origSnap = A.snapshot;
A.snapshot = function(){
  if(!proj) return origSnap();
  const c = JSON.parse(JSON.stringify(A.state)); settle(c); return JSON.stringify(c);
};
/* in-place canonicalize + reproject (used after each commit) */
function resync(){
  if(!proj) return; const ctx = R.ctx; const saveSel = A.sel;
  settle(A.state); const vp = A.state.vp; project(ctx); if(vp && vp.w){ A.state.artboard.w = vp.w; A.state.artboard.h = vp.h; }
}
const origCommit = A.commit;
A.commit = function(){ if(proj){ resync(); } return origCommit.apply(this, arguments); };
const origLoad = A.loadSnap;
A.loadSnap = function(){
  /* Undo/redo restores the DESIGN, not the viewport: the viewport the user is looking at stays (an old snapshot carries the viewport it was taken in) */
  const keep = A.state && A.state.vp ? cl(A.state.vp) : undefined;
  proj = null; R.ctx = 'base'; origLoad.apply(this, arguments);
  /* The viewport (size + preset) stays; the editing context follows the restored state's breakpoints, which an undo
     of a breakpoint change may have moved. With unchanged breakpoints this is the same context as before. */
  const cur = keep && keep.w ? ctxFor(keep.w) : (R.want || 'base');
  if(keep) A.state.vp = keep; else delete A.state.vp;
  if(cur === 'base' && keep && keep.w && keep.dw && keep.w !== keep.dw){ A.state.artboard.w = keep.w; A.state.artboard.h = keep.h; }
  if(cur !== 'base'){ R.want = cur; project(cur); A.refresh(true); } else { R.want = 'base'; }
  updateBar();
};
R.reset = function(){ proj = null; R.ctx = 'base'; R.want = 'base'; R.preset = (A.state && A.state.vp && A.state.vp.preset) || 'desktop'; R.want = 'base'; };
/* canonical (base + overrides) copy of the state, for export, JSON and code generation */
/* Laptop / Custom (above the tablet breakpoint) only change the preview area: output always uses the design artboard size (vp.dw x vp.dh). */
function designSized(){ const v = A.state && A.state.vp, ab = A.state && A.state.artboard; return !proj && v && v.dw && v.dh && ab && (ab.w !== v.dw || ab.h !== v.dh); }
function canonCopy(){ if(proj) return JSON.parse(A.snapshot()); const c = JSON.parse(JSON.stringify(A.state)); if(designSized()){ c.artboard.w = A.state.vp.dw; c.artboard.h = A.state.vp.dh; } return c; }
A.canonState = () => (proj || designSized()) ? canonCopy() : A.state;
function withCanon(fn){ if(!proj && !designSized()) return fn(); const live = A.state; A.state = canonCopy(); try{ return fn(); } finally { A.state = live; } }
const origExport = A.exportParts;
A.exportParts = function(){
  const o = arguments;
  A.__exporting = true; let parts; try{ parts = withCanon(() => { const p = origExport.apply(A, o); p.css += mediaCSS(A.state); return p; }); } finally { A.__exporting = false; }
  return parts;
};
/* ---- @media generation ---- */
/* Step 2 properties: the CSS for a breakpoint is the difference between the element's generated CSS at that breakpoint and at the one above it
   (base for tablet, tablet for mobile), limited to the properties Step 2 adds. A property that disappears gets its CSS default. */
const origProps = A.cssProps;
A.cssProps = function(n, par){ const p = A.layCss(n, par, origProps.apply(this, arguments)); if(n.hid){ if(!A.__exporting) p.opacity = 0.18; else p.display = 'none'; } return p; };
const NEWCSS = ['transform', 'color', 'background', 'border', 'border-radius', 'line-height', 'text-align', 'object-fit', 'object-position', 'box-shadow'];
const CSS_OFF = {'transform':'none', 'border-radius':'0', 'box-shadow':'none', 'background':'none'};
function nodeAt(n, ctx){
  const c = Object.assign({}, n); c.hid = false; c.sh = cl(n.sh);
  chain(ctx).forEach(l => { const o = n.rs && n.rs[l]; if(o) RP2.forEach(k => { if(o[k] !== undefined) c[k] = cl(o[k]); }); });
  if(c.shx !== undefined) c.shx = cl(c.shx); return c;
}
function newPropCSS(n, bp, par){
  const up = bp === 'mobile' ? 'tablet' : 'base';
  const cur = origProps.call(A, nodeAt(n, bp), par), prev = origProps.call(A, up === 'base' ? nodeAt(n, 'base') : nodeAt(n, 'tablet'), par), out = {};
  NEWCSS.forEach(k => { if(cur[k] !== prev[k]) out[k] = cur[k] !== undefined ? cur[k] : (CSS_OFF[k] || prev[k] && 'revert'); });
  return out;
}
const MAP = {x:'left', y:'top', w:'width', h:'height', fs:'font-size', pad:'padding', opacity:'opacity'};
function mediaCSS(st){
  const b = bps(); const out = []; const perBp = {};
  ['tablet', 'mobile'].forEach(bp => {
    const rules = [];
    const walk = (nodes, path) => nodes.forEach(n => {
      if(n.children){ walk(n.children, path.concat(n)); return; }
      const o = n.rs && n.rs[bp]; const o2 = n.rs && (n.rs.tablet || n.rs.mobile) && RP2.some(k => (n.rs.tablet && n.rs.tablet[k] !== undefined) || (n.rs.mobile && n.rs.mobile[k] !== undefined));
      /* x/y/hid are emitted as a DIFF against the breakpoint above (base for tablet, tablet for mobile), including any
         ancestor group shift/hide at each level. Unchanged values are inherited from the wider media query (CSS cascade). */
      const up = bp === 'mobile' ? 'tablet' : 'base';
      const acc = gAcc(path, bp), accUp = up === 'base' ? {dx:0, dy:0, hid:false} : gAcc(path, up);
      const effX = (o && o.x !== undefined ? o.x : (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.x !== undefined ? n.rs.tablet.x : n.x)) + acc.dx;
      const effY = (o && o.y !== undefined ? o.y : (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.y !== undefined ? n.rs.tablet.y : n.y)) + acc.dy;
      const upX = (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.x !== undefined ? n.rs.tablet.x : n.x) + accUp.dx;
      const upY = (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.y !== undefined ? n.rs.tablet.y : n.y) + accUp.dy;
      const hidE = acc.hid || (o && o.hid !== undefined ? o.hid : (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.hid !== undefined ? n.rs.tablet.hid : !!n.hid));
      const hidUp = accUp.hid || (up === 'mobile' && n.rs && n.rs.tablet && n.rs.tablet.hid !== undefined ? n.rs.tablet.hid : !!n.hid);
      if(o || acc.dx || acc.dy || acc.hid || effX !== upX || effY !== upY || hidE !== hidUp){
        const par = A.parentBox(path); const og = A.originOf(par); const p = {};
        if(o2) Object.assign(p, newPropCSS(n, bp, par));
        const inLay = !!(par && A.layOf(par));
        if(effX !== upX && !inLay) p.left = A.round(effX - og.x) + 'px';
        if(effY !== upY && !inLay) p.top = A.round(effY - og.y) + 'px';
        if(o){
          if(o.w !== undefined) p.width = A.round(o.w) + 'px'; if(o.h !== undefined) p.height = A.round(o.h) + 'px';
          if(o.fs !== undefined && A.TYPES[n.type].textual) p['font-size'] = o.fs + 'px';
          if(o.pad !== undefined){ p.padding = n.type === 'button' ? '0 ' + o.pad + 'px' : o.pad + 'px'; }
          if(o.opacity !== undefined) p.opacity = o.opacity;
        }
        if(hidE && !hidUp) p.display = 'none'; else if(!hidE && hidUp) p.display = A.cssProps(n, par).display || 'block';
        if(Object.keys(p).length) rules.push(`  .${A.classOf(n)} {\n${A.cssText(p, '    ')}\n  }`);
      }
      if(n.kids) walk(n.kids, path.concat(n));
    });
    walk(st.root, []);
    perBp[bp] = rules;
  });
  /* Responsive canvas: when a project uses breakpoint overrides, the exported artboard takes the editor's
     preset size at each breakpoint (tablet 768x1024, mobile 390x844), matching what the canvas showed while
     editing at that size. Desktop keeps the base artboard size. Projects without overrides export as before. */
  const responsive = perBp.tablet.length > 0 || perBp.mobile.length > 0;
  if(responsive) ['tablet', 'mobile'].forEach(bp => {
    const ab = PRESETS[bp];
    perBp[bp].unshift(`  .artboard {\n    width: ${ab.w}px;\n    height: ${ab.h}px;\n  }`);
  });
  ['tablet', 'mobile'].forEach(bp => {
    const rules = perBp[bp];
    /* base-level hide (all sizes) is plain display:none rule */
    if(rules.length) out.push(`/* Pinaxel ${bp}: max-width ${b[bp]}px */\n@media (max-width: ${b[bp]}px) {\n${rules.join('\n')}\n}`);
  });
  return out.length ? '\n' + out.join('\n\n') + '\n' : '';
}
R.mediaCSS = mediaCSS;
/* base hide: emit display:none for nodes hidden on desktop (n.hid) */


/* ---- viewport control ---- */
R.setViewport = function(preset, w, h){
  if(A.mode === 'code' && A.code && A.code.leave) return false;
  const cur = A.state.vp || {}; const base0 = proj ? baseAb : A.state.artboard;
  const dw = cur.dw || base0.w, dh = cur.dh || base0.h;
  let nw, nh;
  if(preset === 'desktop'){ nw = dw; nh = dh; }
  else if(preset === 'custom'){ nw = Math.round(A.clamp(+w || 390, 200, 4000)); nh = Math.round(A.clamp(+h || 800, 200, 6000)); }
  else { nw = PRESETS[preset].w; nh = PRESETS[preset].h; }
  const ctx = ctxFor(nw);
  if(proj){ settle(A.state); proj = null; }
  A.state.vp = {preset, w:nw, h:nh, dw, dh};
  R.preset = preset; R.want = ctx;
  if(ctx === 'base'){ R.ctx = 'base'; A.state.artboard.w = nw; A.state.artboard.h = nh; baseAb = null; }
  else { A.state.artboard.w = dw; A.state.artboard.h = dh; project(ctx); A.state.artboard.w = nw; A.state.artboard.h = nh; }
  A.sel = A.sel.filter(id => A.find(id));
  A.refresh(true); A.fit(); updateBar(); if(!R.loading) A.dirty(); return true;
};
/* Step 3: change the tablet/mobile breakpoint widths. Overrides are keyed by name (tablet/mobile), not by width, so they
   survive a change; only the widths where they apply move. Defaults are stored by absence, keeping old projects clean. */
R.setBreakpoints = function(t, m){
  if(A.mode === 'code' && A.code && A.code.leave) return false;
  const c = cleanBps(t, m); if(!c) return false;
  const cur = bps(); if(c.tablet === cur.tablet && c.mobile === cur.mobile) return true;
  const vp = A.state.vp || {}; const base0 = proj ? baseAb : A.state.artboard;
  const dw = vp.dw || base0.w, dh = vp.dh || base0.h;
  const nw = vp.w || base0.w, nh = vp.h || base0.h;
  if(proj){ settle(A.state); proj = null; }
  if(c.tablet === DEF_BP.tablet && c.mobile === DEF_BP.mobile) delete A.state.bps; else A.state.bps = {tablet:c.tablet, mobile:c.mobile};
  const ctx = ctxFor(nw);
  A.state.vp = Object.assign({}, vp, {preset:vp.preset || R.preset || 'desktop', w:nw, h:nh, dw, dh});
  R.want = ctx;
  if(ctx === 'base'){ R.ctx = 'base'; A.state.artboard.w = nw; A.state.artboard.h = nh; baseAb = null; }
  else { A.state.artboard.w = dw; A.state.artboard.h = dh; project(ctx); A.state.artboard.w = nw; A.state.artboard.h = nh; }
  A.refresh(true); updateBar(); A.commit();
  return true;
};
R.resetBreakpoints = function(){ return R.setBreakpoints(DEF_BP.tablet, DEF_BP.mobile); };
R.onLoad = function(){ R.loading = true; try{ R.onLoad0(); } finally { R.loading = false; } };
R.onLoad0 = function(){ proj = null; R.ctx = 'base'; const v = A.state.vp; if(v && v.preset && v.preset !== 'desktop' && v.w){ R.setViewport(v.preset, v.w, v.h); } else { R.preset = 'desktop'; updateBar(); } };
R.zoomPct = () => Math.round(A.view.zoom * 100);
/* ---- toolbar ---- */
let bar;
function buildBar(){
  const stage = $('#stage'); if(!stage || $('#vp-bar')) return;
  bar = document.createElement('div'); bar.id = 'vp-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Viewport and breakpoint');
  bar.innerHTML = '<div class="vp-seg" role="group" aria-label="Viewport preset">' +
    ['desktop', 'laptop', 'tablet', 'mobile', 'custom'].map(k => `<button class="vp-b" data-vp="${k}" aria-pressed="false" data-tip="${PRESETS[k].label}">${PRESETS[k].label}</button>`).join('') + '</div>' +
    '<label class="vp-f">W <input id="vp-w" type="number" min="200" max="4000" aria-label="Viewport width in CSS pixels"></label><span class="vp-x">×</span><label class="vp-f">H <input id="vp-h" type="number" min="200" max="6000" aria-label="Viewport height in CSS pixels"></label>' +
    '<button class="vp-b" id="vp-reset" data-tip="Reset to the preset size" aria-label="Reset viewport to preset">Reset</button>' +
    '<button class="vp-b" id="vp-bps" data-tip="Edit the tablet and mobile breakpoint widths" aria-label="Edit breakpoints" aria-expanded="false">Breakpoints</button>' +
    '<span class="vp-info" id="vp-info" role="status"></span>' +
    '<div id="bp-panel" hidden>' +
    '<div class="bp-title">Responsive breakpoints<button id="bp-close" aria-label="Close breakpoint editor">\u00d7</button></div>' +
    '<label class="bp-f">Tablet max-width <input id="bp-tablet" type="number" min="200" max="4000" step="1" aria-label="Tablet breakpoint max-width in pixels"> px</label>' +
    '<label class="bp-f">Mobile max-width <input id="bp-mobile" type="number" min="200" max="3999" step="1" aria-label="Mobile breakpoint max-width in pixels"> px</label>' +
    '<div class="bp-actions"><button class="vp-b" id="bp-apply">Apply</button><button class="vp-b" id="bp-reset">Reset defaults (1024 / 640)</button></div>' +
    '<div class="bp-note">Saved in the project; older projects keep the defaults. Overrides are not lost: only the widths where they apply change. Tablet must stay above mobile (200\u20134000 px).</div>' +
    '</div>';
  stage.insertBefore(bar, stage.firstChild);
  bar.addEventListener('click', e => { const b = e.target.closest('[data-vp]'); if(b){ R.setViewport(b.dataset.vp, +$('#vp-w').value, +$('#vp-h').value); } });
  $('#vp-reset').onclick = () => { const p = R.preset === 'custom' ? 'desktop' : R.preset; R.setViewport(p); };
  const bpPanel = $('#bp-panel'), bpBtn = $('#vp-bps');
  const bpFill = () => { const b = bps(); const t = $('#bp-tablet'), m = $('#bp-mobile'); if(document.activeElement !== t) t.value = b.tablet; if(document.activeElement !== m) m.value = b.mobile; };
  bpBtn.onclick = () => { const open = bpPanel.hidden; bpPanel.hidden = !open; bpBtn.setAttribute('aria-expanded', open); if(open) bpFill(); };
  $('#bp-close').onclick = () => { bpPanel.hidden = true; bpBtn.setAttribute('aria-expanded', 'false'); };
  $('#bp-apply').onclick = () => { if(R.setBreakpoints(+$('#bp-tablet').value, +$('#bp-mobile').value)) bpFill(); };
  $('#bp-reset').onclick = () => { if(R.resetBreakpoints()) bpFill(); };
  ['#bp-tablet', '#bp-mobile'].forEach(s => $(s).addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter') $('#bp-apply').click(); }));
  ['#vp-w', '#vp-h'].forEach(s => $(s).addEventListener('change', () => R.setViewport('custom', +$('#vp-w').value, +$('#vp-h').value)));
  ['#vp-w', '#vp-h'].forEach(s => $(s).addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter') e.currentTarget.blur(); }));
  updateBar();
}
function updateBar(){
  if(!bar) return; const ab = A.state.artboard; const vp = A.state.vp;
  const pre = proj ? R.preset : (R.preset === 'custom' || R.preset === 'laptop' ? R.preset : 'desktop');
  $$('[data-vp]', bar).forEach(b => b.setAttribute('aria-pressed', b.dataset.vp === pre));
  const f = $('#vp-w'), g = $('#vp-h'); if(document.activeElement !== f) f.value = ab.w; if(document.activeElement !== g) g.value = ab.h;
  const b = bps(); const label = R.ctx === 'base' ? 'Editing base (desktop) styles' : R.ctx === 'tablet' ? 'Editing tablet overrides (max-width ' + b.tablet + 'px)' : 'Editing mobile overrides (max-width ' + b.mobile + 'px, inherits tablet)';
  $('#vp-info').textContent = 'Preview size ' + ab.w + ' × ' + ab.h + ' px · zoom ' + R.zoomPct() + '% · ' + label;
  bar.dataset.ctx = R.ctx;
  const bpBtn = $('#vp-bps');
  if(bpBtn){ const custom = !!(A.state && A.state.bps); bpBtn.dataset.custom = custom; bpBtn.textContent = custom ? 'Breakpoints ' + b.tablet + '/' + b.mobile : 'Breakpoints';
    const p = $('#bp-panel');
    if(p && !p.hidden){ const t = $('#bp-tablet'), m = $('#bp-mobile'); if(document.activeElement !== t) t.value = b.tablet; if(document.activeElement !== m) m.value = b.mobile; } }
}
R.updateBar = updateBar;
const origApply = A.applyView; A.applyView = function(){ origApply.apply(this, arguments); updateBar(); };
const origRefresh = A.refresh; A.refresh = function(){ origRefresh.apply(this, arguments); updateBar(); };
/* ---- inspector strip: shows overrides of the selection and resets them ---- */
R.overridesOf = n => { const o = []; ['tablet', 'mobile'].forEach(bp => { const r = n.rs && n.rs[bp]; if(r) Object.keys(r).forEach(k => o.push({bp, prop:k, value:r[k]})); }); return o; };
R.resetOverride = function(id, bp, prop){
  const f = A.find(id); if(!f) return; const n = f.node; if(proj){ settle(A.state); const l = ctxKeep(); proj = null; project(l); }
  const g = A.find(id).node; if(g.rs && g.rs[bp]){ if(prop) delete g.rs[bp][prop]; else delete g.rs[bp]; if(!Object.keys(g.rs[bp] || {}).length) delete g.rs[bp]; if(!Object.keys(g.rs).length) delete g.rs; }
  if(proj){ const l = R.ctx; settle(A.state); proj = null; R.want = l; project(l); }
  A.commit();
};
function ctxKeep(){ return R.ctx; }
R.setHide = function(id, level, on){
  /* level: base | tablet | mobile ; writes straight to canonical data via the active projection rules */
  const f = A.find(id); if(!f) return; const n = f.node; const ctx = R.ctx;
  if(level === 'base'){ if(proj){ const e = proj.get(id); if(e){ e.B.hid = !!on; if(ctx === 'base' || !(n.rs && ((n.rs.tablet && 'hid' in n.rs.tablet) || (n.rs.mobile && 'hid' in n.rs.mobile)))){ e.P.hid = !!on; n.hid = !!on; } } } else { if(on) n.hid = true; else delete n.hid; } }
  else {
    const live = proj ? (settle(A.state), true) : false; const keep = R.ctx; if(live){ proj = null; }
    const g = A.find(id).node; g.rs = g.rs || {}; g.rs[level] = g.rs[level] || {}; if(on) g.rs[level].hid = true; else delete g.rs[level].hid;
    if(!Object.keys(g.rs[level]).length) delete g.rs[level]; if(!Object.keys(g.rs).length) delete g.rs;
    if(live){ project(keep); }
  }
  A.commit();
};

/* ---- inspector strip ---- */
R.hideState = n => { const e = proj && proj.get(n.id); const rs = n.rs || {}; return {base: e ? !!e.B.hid : !!n.hid, tablet: !!(rs.tablet && rs.tablet.hid), mobile: !!(rs.mobile && rs.mobile.hid)}; };
const LBL = {x:'X', y:'Y', w:'Width', h:'Height', fs:'Font size', pad:'Padding', opacity:'Opacity', hid:'Hidden', rot:'Rotation', color:'Text color', fill:'Background', bc:'Border color', bw:'Border width', bs:'Border style', br:'Radius', lh:'Line height', ta:'Text align', fit:'Image fit', px:'Crop X', py:'Crop Y', sh:'Shadow', shx:'More shadows', dx:'Shift X', dy:'Shift Y'};
/* Step 4: set a group's shift at the ACTIVE breakpoint. Stores an explicit value (0 cancels an inherited shift);
   deleting happens only when the value matches the inherited one. */
R.setGroupShift = function(id, dx, dy){
  const f0 = A.find(id); if(!f0 || !f0.node.children) return false;
  const ctx = R.ctx; if(ctx === 'base') return false;
  const live = proj ? (settle(A.state), true) : false; if(live) proj = null;
  const g = A.find(id).node; g.rs = g.rs || {}; g.rs[ctx] = g.rs[ctx] || {};
  const put = (k, v) => { v = Math.round(+v); if(!isFinite(v)) v = 0; v = A.clamp(v, -20000, 20000);
    let inh; chain(ctx).slice(0, -1).forEach(l => { const o = g.rs && g.rs[l]; if(o && o[k] !== undefined) inh = o[k]; });
    if(inh === undefined ? v === 0 : v === inh) delete g.rs[ctx][k]; else g.rs[ctx][k] = v; };
  put('dx', dx); put('dy', dy);
  if(!Object.keys(g.rs[ctx]).length) delete g.rs[ctx]; if(!Object.keys(g.rs).length) delete g.rs;
  if(live){ project(ctx); }
  A.refresh(true); A.commit();
  return true;
};
const showV = v => Array.isArray(v) ? v.length + ' extra' : (v && typeof v === 'object') ? [v.x, v.y, v.b, v.c].join(' ') : (v === '' ? 'none' : String(v));
/* inspector control(s) of each property, so the controls with an override at the active size can be marked */
const FKEYS = {x:['x'], y:['y'], w:['w'], h:['h'], fs:['fs'], pad:['pad', 'padf'], opacity:['opacity'], rot:['rot'], color:['color'], fill:['fill'], bc:['bc'], bw:['bw'], bs:['bs'], br:['br'], lh:['lh'],
  ta:['ta:left', 'ta:center', 'ta:right', 'ta:justify'], fit:['fit'], px:['px'], py:['py'], sh:['sh.x', 'sh.y', 'sh.b', 'sh.c', 'sh.s', 'sh.i']};
function markOverrides(n){
  const F = A.ui.INS && A.ui.INS.fields; if(!F) return; $$('.rs-ov').forEach(e => e.classList.remove('rs-ov'));
  const sec = $('#sec-shadows2'); if(sec) sec.classList.remove('rs-ov');
  if(!n || R.ctx === 'base' || n.children) return; const o = n.rs && n.rs[R.ctx]; if(!o) return;
  Object.keys(o).forEach(k => { if(k === 'shx'){ if(sec) sec.classList.add('rs-ov'); return; }
    (FKEYS[k] || []).forEach(key => { const f = F[key]; if(f && f.el) { const w = f.el.closest('.fld, .slider, .tgl, .color-fld') || f.el; w.classList.add('rs-ov'); } }); });
}
function renderStrip(){
  const host = $('#inspector'); if(!host) return; const old = $('#resp-strip'); if(old) old.remove();
  const ids = A.sel; const ctxL = {base:'Base (desktop)', tablet:'Tablet', mobile:'Mobile'}[R.ctx];
  const d = document.createElement('div'); d.id = 'resp-strip'; d.className = 'resp-strip'; d.dataset.ctx = R.ctx;
  let h = '<div class="rs-h"><b>Responsive</b><span class="rs-ctx">Editing: ' + ctxL + '</span></div>';
  h += '<div class="rs-note">' + (R.ctx === 'base' ? 'Edits change the base styles. Pick Tablet or Mobile in the viewport bar to edit overrides for that size.' : 'Edits are saved only for ' + ctxL.toLowerCase() + (R.ctx === 'mobile' ? ' (and are inherited by nothing smaller)' : ' and inherited by mobile unless mobile overrides them') + '. Base values are untouched.') + '</div>';
  const f = ids.length === 1 ? A.find(ids[0]) : null;
  if(f && !f.node.children){
    const n = f.node, hs = R.hideState(n);
    h += '<div class="rs-row"><span>Hide on</span>' + ['base', 'tablet', 'mobile'].map(k => `<button class="rs-hide" data-lv="${k}" aria-pressed="${hs[k]}">${k === 'base' ? 'Desktop' : k[0].toUpperCase() + k.slice(1)}</button>`).join('') + '</div>';
    const ov = R.overridesOf(n);
    if(ov.length){ h += '<div class="rs-ov">' + ov.map(o => `<button class="rs-chip" data-bp="${A.escAttr(o.bp)}" data-p="${A.escAttr(o.prop)}" aria-label="Reset ${A.escAttr(o.bp)} ${A.escAttr(LBL[o.prop] || o.prop)} to inherited value" data-tip="Reset to inherited value">${A.esc(o.bp)} · ${A.esc(LBL[o.prop] || o.prop)}: ${A.esc(showV(o.value))} ✕</button>`).join('') + '<button class="rs-chip all" data-all="1">Reset all overrides</button></div>'; }
    else h += '<div class="rs-note">No breakpoint overrides on this element.</div>';
    d.innerHTML = h; host.prepend(d); markOverrides(n);
    $$('.rs-hide', d).forEach(b => b.onclick = () => R.setHide(n.id, b.dataset.lv, b.getAttribute('aria-pressed') !== 'true'));
    $$('.rs-chip', d).forEach(b => b.onclick = () => { if(b.dataset.all){ ['tablet', 'mobile'].forEach(bp => R.resetOverride(n.id, bp)); } else R.resetOverride(n.id, b.dataset.bp, b.dataset.p); });
  } else if(f && f.node.children){
    /* Step 4: group selected. Hide the whole subtree per size, shift it per size, reset its own overrides.
       Hiding at every size is the layers-panel eye (visible flag), so only tablet/mobile get buttons here. */
    const g = f.node;
    h += '<div class="rs-row"><span>Hide group on</span>' + ['tablet', 'mobile'].map(k => { const on = !!(g.rs && g.rs[k] && g.rs[k].hid === true); return `<button class="rs-hide" data-lv="${k}" aria-pressed="${on}">${k === 'tablet' ? 'Tablet' : 'Mobile'}</button>`; }).join('') + '</div>';
    if(R.ctx !== 'base'){
      const dx = gEff(g, R.ctx, 'dx'), dy = gEff(g, R.ctx, 'dy');
      h += '<div class="rs-row"><span>Shift group on ' + R.ctx + '</span><label class="rs-f">X <input id="rs-gdx" type="number" step="1" value="' + (dx || 0) + '" aria-label="Group shift X on ' + R.ctx + '"></label><label class="rs-f">Y <input id="rs-gdy" type="number" step="1" value="' + (dy || 0) + '" aria-label="Group shift Y on ' + R.ctx + '"></label></div>';
    } else h += '<div class="rs-note">Pick Tablet or Mobile to shift or hide this group for that size. The layers eye hides it at every size.</div>';
    const ov = R.overridesOf(g);
    if(ov.length){ h += '<div class="rs-ov">' + ov.map(o => `<button class="rs-chip" data-bp="${A.escAttr(o.bp)}" data-p="${A.escAttr(o.prop)}" aria-label="Reset ${A.escAttr(o.bp)} ${A.escAttr(LBL[o.prop] || o.prop)} to inherited value" data-tip="Reset to inherited value">${A.esc(o.bp)} · ${A.esc(LBL[o.prop] || o.prop)}: ${A.esc(showV(o.value))} ✕</button>`).join('') + '<button class="rs-chip all" data-all="1">Reset all overrides</button></div>'; }
    else h += '<div class="rs-note">No breakpoint overrides on this group.</div>';
    d.innerHTML = h; host.prepend(d); markOverrides(null);
    $$('.rs-hide', d).forEach(b => b.onclick = () => R.setHide(g.id, b.dataset.lv, b.getAttribute('aria-pressed') !== 'true'));
    $$('.rs-chip', d).forEach(b => b.onclick = () => { if(b.dataset.all){ ['tablet', 'mobile'].forEach(bp => R.resetOverride(g.id, bp)); } else R.resetOverride(g.id, b.dataset.bp, b.dataset.p); });
    const gx = $('#rs-gdx'), gy = $('#rs-gdy');
    if(gx && gy){ const apply = () => R.setGroupShift(g.id, +gx.value, +gy.value); gx.addEventListener('change', apply); gy.addEventListener('change', apply);
      [gx, gy].forEach(i => i.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Enter') i.blur(); })); }
  } else { d.innerHTML = h; host.prepend(d); markOverrides(null); }
}
R.renderStrip = renderStrip;
(function(){ const o = A.ui.renderInspector; A.ui.renderInspector = function(){ const r = o.apply(this, arguments); try{ renderStrip(); }catch(e){} return r; }; })();
window.addEventListener('DOMContentLoaded', buildBar); if(document.readyState !== 'loading') buildBar();
})();

/* Pinaxel main: wiring, export/import, example project, boot */
(function(){
'use strict';
const A = window.A, $ = A.$, $$ = A.$$, ui = A.ui;

/* ---------- example project ---------- */
function sampleSvg(){
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="720" viewBox="0 0 640 720"><rect width="640" height="720" fill="#e9e7ff"/><circle cx="470" cy="190" r="120" fill="#7b8bff"/><circle cx="170" cy="470" r="150" fill="#f2b84b"/><path d="M0 720V520c120-70 220-30 320 20s220 60 320-20v200z" fill="#17181b"/><rect x="250" y="250" width="140" height="190" rx="22" fill="#fff" opacity=".9"/><path d="M280 300h80M280 340h80M280 380h50" stroke="#7b8bff" stroke-width="10" stroke-linecap="round"/></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}
async function buildExample(){
  const src = sampleSvg(); const a = {id:'sample-art', name:'sample-art.svg', src, type:'image/svg+xml', w:640, h:720};
  if(!A.assets.some(x => x.id === a.id)) await A.addAsset(a);
  const N = (t, o) => A.newNode(t, o);
  const root = [
    N('rect', {name:'Page background', x:0, y:0, w:1280, h:800, fill:'#f6f5f1'}),
    N('rect', {name:'Hero card', x:660, y:90, w:480, h:560, fill:'#e9e7ff', br:28, sh:{x:0, y:24, b:60, c:'rgba(23,24,27,0.18)'}}),
    N('image', {name:'Hero illustration', x:660, y:90, w:480, h:560, src:'asset:sample-art', br:28, fit:'cover', ar:false}),
    N('circle', {name:'Accent dot', x:1080, y:56, w:84, h:84, fill:'#f2b84b', sh:{x:0, y:10, b:24, c:'rgba(0,0,0,0.2)'}}),
    N('text', {name:'Brand', x:80, y:60, w:220, h:30, text:'PINAXEL STUDIO', fs:15, fw:'700', ls:3, color:'#17181b'}),
    N('heading', {name:'Headline', x:80, y:190, w:560, h:200, text:'Design it visually.\nShip it as HTML.', fs:58, fw:'800', lh:1.05, ls:-2, color:'#17181b'}),
    N('paragraph', {name:'Subtitle', x:80, y:420, w:470, h:96, text:'Drag, resize and style elements on the canvas. Everything you build exports as clean, standalone HTML and CSS.', fs:19, color:'#55575e', lh:1.55}),
    N('button', {name:'Primary button', x:80, y:552, w:190, h:56, text:'Get started', fill:'#17181b', color:'#ffffff', br:28, fs:17, fw:'600'}),
    N('button', {name:'Secondary button', x:288, y:552, w:170, h:56, text:'See how', fill:'', color:'#17181b', bc:'#17181b', bw:2, br:28, fs:17, fw:'600'}),
    N('line', {name:'Divider', x:80, y:660, w:520, h:2, fill:'#d4d2cb'}),
    N('text', {name:'Footnote', x:80, y:684, w:520, h:24, text:'No backend. No build step. Works offline.', fs:14, color:'#80828a'})
  ];
  return {name:'Example: landing hero', artboard:{w:1280, h:800, bg:'#f6f5f1', name:'Landing page'}, canvasBg:'', root};
}
A.loadExample = async function(){ return A.createProject('Example: landing hero', await buildExample()); };
A.newBlank = function(){ return A.createProject('Untitled project'); };
A.resetWorkspace = async function(){
  try{ await A.store.clearAll(); }catch(e){ ui.toast('Could not clear browser storage. Nothing was deleted.', true); return; }
  await A.idb.clear(); A.assets = []; A.metas = []; A.pid = null; A.clearRecovery(); try{ localStorage.removeItem('atelier.project.v1'); localStorage.removeItem('pinaxel.legacy.migrated.v1'); localStorage.removeItem('pinaxel.current.v1'); }catch(e){}
  await A.loadExample(); await A.refreshRefs(); ui.toast('Workspace reset');
};

/* ---------- export / import ---------- */
function exportHTML(){ if(!A.state.root.length){ ui.toast('The canvas is empty. Add something first.'); return; } A.download(A.slug() + '.html', A.standaloneHTML(), 'text/html'); ui.toast('Exported ' + A.slug() + '.html'); }
async function copySnippet(){
  if(!A.state.root.length){ ui.toast('The canvas is empty. Add something first.'); return; }
  const t = A.wpSnippet();
  try{ await navigator.clipboard.writeText(t); ui.toast('HTML snippet copied. Paste it into a Custom HTML block.'); }
  catch(e){ A.download(A.slug() + '-snippet.html', t, 'text/html'); ui.toast('Could not copy, so the snippet was downloaded as ' + A.slug() + '-snippet.html'); }
}
function exportCSS(){ A.download('styles.css', A.exportParts().css, 'text/css'); ui.toast('Exported styles.css'); }
/* ---------- image export (no libraries) ----------
   The self-contained document is wrapped in an SVG <foreignObject>, which the browser can rasterise straight onto a
   canvas. Assets are embedded first, so nothing external is needed and the canvas is never tainted. */
A.exportSVGText = function(scale){
  const p = A.exportParts(); const ab = A.state.artboard; const k = scale || 1;
  const w = Math.round(ab.w * k), h = Math.round(ab.h * k);
  const body = A.embedAssets(p.html);
  const css = A.embedFonts(p.css).replace(/<\/style/gi, '<\\/style');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + ab.w + ' ' + ab.h + '">'
    + '<foreignObject x="0" y="0" width="100%" height="100%">'
    + '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + ab.w + 'px;height:' + ab.h + 'px">'
    + '<style>' + css + '</style>' + body + '</div></foreignObject></svg>';
};
A.rasterBlob = function(type, scale){
  const ab = A.state.artboard; const k = scale || 1;
  const svg = A.exportSVGText(1);
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(ab.w * k)); c.height = Math.max(1, Math.round(ab.h * k));
      const x = c.getContext('2d');
      if(type === 'image/jpeg'){ x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? res(b) : rej(new Error('The browser could not produce the image')), type, type === 'image/jpeg' ? 0.92 : undefined);
    };
    img.onerror = () => rej(new Error('The browser could not render the export'));
    img.src = url;
  });
};
async function exportImage(type, ext, label){
  if(!A.state.root.length){ ui.toast('The canvas is empty. Add something first.'); return; }
  try{
    const blob = await A.rasterBlob(type, 2);
    A.download(A.slug() + '.' + ext, blob, type);
    ui.toast('Exported ' + A.slug() + '.' + ext + ' (' + label + ', 2x)');
  }catch(e){ ui.toast('Could not export ' + label + ': ' + (e.message || 'unknown error') + '. Nothing was downloaded.', true); }
}
function exportSVG(){
  if(!A.state.root.length){ ui.toast('The canvas is empty. Add something first.'); return; }
  A.download(A.slug() + '.svg', A.exportSVGText(1), 'image/svg+xml');
  ui.toast('Exported ' + A.slug() + '.svg');
}
function exportJSON(){
  const data = {format:'atelier-project', version:1, project:A.canonState(), assets:A.assets};
  A.download(A.slug() + '.json', JSON.stringify(data), 'application/json'); ui.toast('Project JSON exported');
}
function exportAssets(){
  const files = A.assets.filter(a => a.src.startsWith('data:')).map(a => ({name:'assets/' + A.assetFile(a), data:A.dataUrlBytes(a.src)}));
  if(!files.length){ ui.toast('No uploaded assets to download'); return; }
  A.download(A.slug() + '-assets.zip', A.makeZip(files), 'application/zip'); ui.toast('Downloaded ' + files.length + ' asset' + (files.length > 1 ? 's' : ''));
}
function exportBundle(){
  const p = A.exportParts(); const enc = new TextEncoder();
  const files = [{name:'index.html', data:enc.encode(A.fullDoc(p.html, '', 'linked'))}, {name:'styles.css', data:enc.encode(p.css)}];
  A.assets.filter(a => a.src.startsWith('data:')).forEach(a => files.push({name:'assets/' + A.assetFile(a), data:A.dataUrlBytes(a.src)}));
  A.cleanFonts(A.state.fonts).forEach(f => files.push({name:'fonts/' + A.fontFileName(f), data:A.dataUrlBytes(f.src)}));
  A.download(A.slug() + '-site.zip', A.makeZip(files), 'application/zip'); ui.toast('Site bundle downloaded');
}
async function importJSON(file){ return A.startImport(file); }
$('#json-input').addEventListener('change', e => { const f = e.target.files[0]; if(f) importJSON(f); e.target.value = ''; });

/* ---------- mode ---------- */
A.setMode = async function(m){
  if(m === A.mode) return;
  if(m === 'code' && A.resp && A.resp.ctx !== 'base') A.resp.setViewport('desktop');
  if(m === 'code'){
    A.endEdit(); A.mode = 'code'; $('#stage').hidden = true; $('#codeview').hidden = false; A.code.enter();
  } else { await A.code.leave(); A.mode = 'visual'; $('#codeview').hidden = true; $('#stage').hidden = false; A.refresh(true); setTimeout(() => A.applyView(), 0); }
  $('#mode-visual').classList.toggle('active', m === 'visual'); $('#mode-code').classList.toggle('active', m === 'code');
  $('#mode-visual').setAttribute('aria-selected', m === 'visual'); $('#mode-code').setAttribute('aria-selected', m === 'code');
  $('#btn-mode-toggle').innerHTML = A.icon(m === 'code' ? 'layout' : 'code');
  document.body.classList.toggle('code-mode', m === 'code');
  ['#btn-undo', '#btn-redo'].forEach(s => $(s).style.visibility = '');
};
$('#mode-visual').onclick = () => A.setMode('visual'); $('#mode-code').onclick = () => A.setMode('code');
$('#btn-mode-toggle').onclick = () => A.setMode(A.mode === 'code' ? 'visual' : 'code');

/* ---------- preview ---------- */
ui.openPreview = async function(){
  if(A.mode === 'code') await A.code.leave(); A.endEdit();
  const f = $('#pv-frame'); f.srcdoc = A.standaloneHTML(); $('#preview-layer').hidden = false; $('#pv-close').focus();
};
ui.closePreview = () => { $('#preview-layer').hidden = true; $('#pv-frame').srcdoc = ''; };
$('#btn-preview').onclick = ui.openPreview; $('#pv-close').onclick = ui.closePreview;
$$('[data-pw]').forEach(b => b.onclick = () => { $$('[data-pw]').forEach(x => x.classList.toggle('active', x === b)); $('#pv-frame').style.width = b.dataset.pw; });
window.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('#preview-layer').hidden) ui.closePreview(); });

/* ---------- top bar ---------- */
$('#btn-undo').onclick = () => { if(A.editing) A.endEdit(); A.undo(); };
$('#btn-redo').onclick = () => A.redo();
$('#btn-zoom-in').onclick = () => A.setZoom(A.view.zoom * 1.2);
$('#btn-zoom-out').onclick = () => A.setZoom(A.view.zoom / 1.2);
$('#btn-fit').onclick = () => A.fit();
$('#btn-zoom').onclick = e => ui.menu([{label:'Zoom in', icon:'plus', kbd:'Ctrl +', run:() => A.setZoom(A.view.zoom * 1.2)}, {label:'Zoom out', icon:'minus', kbd:'Ctrl -', run:() => A.setZoom(A.view.zoom / 1.2)}, {sep:true},
  ...[0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 4].map(z => ({label:Math.round(z * 100) + '%', checked:Math.abs(A.view.zoom - z) < 0.01, run:() => A.setZoom(z)})), {sep:true}, {label:'Fit artboard', icon:'fit', kbd:'Shift 1', run:() => A.fit()}, {label:'Fit to screen (all content)', icon:'fit', kbd:'Shift 3', run:() => A.fitScreen()}, {label:'Zoom to selection', icon:'fit', kbd:'Shift 2', disabled:!A.sel.length, run:() => A.zoomToSel()}], 0, 0, e.currentTarget);
$('#project-name').onclick = () => {
  const btn = $('#project-name'); if(btn.dataset.editing) return;
  const i = document.createElement('input'); i.className = 'project-name-input'; i.value = A.state.name; i.setAttribute('aria-label', 'Project name');
  btn.dataset.editing = '1'; btn.hidden = true; btn.after(i); i.focus(); i.select();
  const done = ok => { if(i._d) return; i._d = true; if(ok && i.value.trim() && i.value.trim() !== A.state.name){ A.renameProject(A.pid, i.value); } i.remove(); btn.hidden = false; delete btn.dataset.editing; ui.renderToolbar(); };
  i.onkeydown = e => { e.stopPropagation(); if(e.key === 'Enter') done(true); if(e.key === 'Escape') done(false); }; i.onblur = () => done(true);
};
ui.renameProject = () => { if(innerWidth <= 560){ ui.promptText('Rename project', A.state.name, v => { A.renameProject(A.pid, v); }); } else $('#project-name').click(); };

$('#btn-export').onclick = e => ui.menu([
  {header:'Export'},
  {label:'Complete HTML (self-contained)', icon:'file', run:exportHTML},
  {label:'CSS file', icon:'code', run:exportCSS},
  {label:'HTML snippet (WordPress / page builder)', icon:'code', run:copySnippet},
  {label:'PNG image (2x)', icon:'image', run:() => exportImage('image/png', 'png', 'PNG')},
  {label:'JPG image (2x)', icon:'image', run:() => exportImage('image/jpeg', 'jpg', 'JPG')},
  {label:'SVG image', icon:'image', run:exportSVG},
  {label:'Project JSON', icon:'download', run:exportJSON},
  {label:'Assets (.zip)', icon:'assets', run:exportAssets},
  {label:'Site bundle (.zip)', icon:'download', run:exportBundle},
  {sep:true}, {header:'Project'},
  {label:'Import project JSON…', icon:'upload', run:() => $('#json-input').click()},
  {label:'Save now', icon:'check', kbd:'Ctrl+S', run:() => { A.saveNow().then(ok => ok ? ui.toast('Project saved in this browser') : ui.toast((A.saveError || 'Save failed') + '. Your changes are still open.', true)); }}
], 0, 0, e.currentTarget);

$('#btn-settings').onclick = e => ui.menu([
  {label:'Projects…', icon:'layout', run:() => A.pm.open()},
  {label:'New project…', icon:'plus', run:() => A.pm.newProject()},
  {label:'Rename project…', icon:'pencil', run:ui.renameProject},
  {label:'Duplicate project', icon:'duplicate', run:async () => { const id = await A.duplicateProject(A.pid); if(id) ui.toast('Duplicated as "' + (A.metas.find(x => x.id === id) || {}).name + '"'); }},
  {label:'Version history…', icon:'reset', run:() => A.historyDialog()},
  {label:'Save checkpoint…', icon:'check', run:() => A.checkpointPrompt()},
  {label:'Light theme', icon: A.settings.theme === 'dark' ? 'sun' : 'moon', run:() => ui.setTheme(A.settings.theme === 'dark' ? 'light' : 'dark')},
  {label:'Show grid', checked:A.settings.grid, kbd:"Ctrl+'", run:ui.toggleGrid},
  {label:'Snap to grid', checked:A.settings.snap, kbd:'Ctrl+;', run:ui.toggleSnap},
  {label:'Smart guides and snapping', checked:A.settings.guides, run:() => { A.settings.guides = !A.settings.guides; A.saveSettings(); ui.toast('Smart guides ' + (A.settings.guides ? 'on' : 'off')); }},
  {label:'Fullscreen', icon:'fullscreen', kbd:'Shift+F', run:ui.toggleFullscreen},
  {sep:true},
  {label:'Create example project', icon:'layout', run:() => A.loadExample().then(id => id && ui.toast('Created the example project'))},
  {label:'Reset workspace…', icon:'reset', danger:true, run:() => ui.confirm('Reset workspace', 'Deletes EVERY project, all version history and every uploaded asset in this browser, then creates one example project. This cannot be undone.', 'Reset everything', A.resetWorkspace, true)},
  {sep:true},
  {label:'Keyboard shortcuts', icon:'keyboard', kbd:'?', run:ui.shortcutsDialog}
], 0, 0, e.currentTarget);

$('#btn-toggle-left').onclick = () => { ui._last = 'l'; document.body.classList.toggle('lp-open'); ui.layout(); };
$('#btn-toggle-right').onclick = () => { ui._last = 'r'; document.body.classList.toggle('rp-open'); ui.layout(); };
$('#scrim').onclick = () => { document.body.classList.remove('lp-open', 'rp-open'); ui.layout(); };

$('#fb-grid').onclick = ui.toggleGrid; $('#fb-snap').onclick = ui.toggleSnap;
$('#fb-front').onclick = () => A.order('front'); $('#fb-fwd').onclick = () => A.order('fwd'); $('#fb-bwd').onclick = () => A.order('bwd'); $('#fb-back').onclick = () => A.order('back');
$$('.tab').forEach(t => t.onclick = () => ui.showTab(t.dataset.tab));
ui.bindAssetTools();
$('#asset-upload').onclick = () => ui.pickFiles(async f => { const a = await A.importFiles(f); if(a.length) ui.toast(a.length + ' asset' + (a.length > 1 ? 's' : '') + ' added'); });
$('#asset-url').onclick = () => ui.promptText('Add image from URL', '', async u => {
  if(!/^https?:\/\//i.test(u)){ ui.toast('Enter a full http(s) URL', true); return; }
  if(A.assets.some(a => a.src === u && !a.hidden)){ ui.toast('That URL is already in the library'); return; }
  const sz = await A.imgSizeStrict(u); if(!sz){ ui.toast('That URL could not be loaded as an image (it may be blocked or not an image)', true); return; }
  await A.addAsset({id:A.uid(), name:A.uniqueAssetName(u.split('/').pop().split('?')[0] || 'remote-image'), src:u, type:'image', w:sz.w, h:sz.h, added:Date.now(), folder:(A.assetUI.folder && A.assetUI.folder !== 'all') ? A.assetUI.folder : ''}); ui.renderAssets(); ui.toast('Image added to library');
}, 'Image URL');
$('#asset-clean').onclick = () => ui.cleanUnused();
document.addEventListener('fullscreenchange', () => setTimeout(() => A.fit(), 120));

/* ======================================================================
   Phase 5: projects, browser-local storage, auto-save, recovery, history
   Everything here is stored in THIS browser only (IndexedDB + a small
   localStorage recovery slot). There is no backend and no cloud sync.
   ====================================================================== */
const SCHEMA = 2, RK = 'pinaxel.recovery.v1', SESP = 'pinaxel.sess.', REVK = 'pinaxel.rev.', SESSION_STALE = 150000, CURK = 'pinaxel.current.v1', SORTK = 'pinaxel.pmsort.v1';
A.SCHEMA = SCHEMA; A.SAVE_DELAY = 600; A.REV_AUTO_MS = 10 * 60 * 1000; A.REV_MAX = 40;

/* ---- storage layer (single place to swap for a backend later) ---- */
A.store = (function(){
  let db = null, tried = null; const api = {ok:true, fail:null, failOnce:false, err:''};
  const open = () => tried || (tried = new Promise(res => {
    try{
      const rq = indexedDB.open('pinaxel-projects', 1);
      rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore('meta', {keyPath:'id'}); d.createObjectStore('proj', {keyPath:'id'}); d.createObjectStore('revs', {keyPath:'rid'}).createIndex('pid', 'pid'); };
      rq.onsuccess = () => { db = rq.result; db.onversionchange = () => { db.close(); db = null; tried = null; }; res(db); };
      rq.onerror = rq.onblocked = () => { api.ok = false; api.err = 'IndexedDB is blocked'; res(null); };
    }catch(e){ api.ok = false; api.err = String((e && e.message) || e); res(null); }
  }));
  const run = async (stores, mode, fn) => {
    const d = await open();
    if(!d) throw Object.assign(new Error('Browser storage is unavailable or blocked'), {code:'unavailable'});
    if(mode === 'readwrite' && api.fail){ const f = api.fail; if(api.failOnce) api.fail = null; throw (f === 'quota' ? new DOMException('Simulated quota failure', 'QuotaExceededError') : new Error('Simulated storage failure')); }
    return new Promise((res, rej) => {
      let out, t; try{ t = d.transaction(stores, mode); out = fn(t); }catch(e){ rej(e); return; }
      t.oncomplete = () => res(out && typeof out === 'object' && 'result' in out ? out.result : out);
      const conflict = () => Object.assign(new Error('This project changed in another tab'), {code:'conflict', deleted:!!(t._c && t._c.deleted), stored:t._c && t._c.stored});
      t.onerror = () => rej(t._c ? conflict() : (t.error || new Error('Storage error'))); t.onabort = () => rej(t._c ? conflict() : (t.error || new Error('Storage transaction aborted')));
    });
  };
  const S = (t, n) => t.objectStore(n);
  api.available = async () => !!(await open());
  api.listMeta = () => run(['meta'], 'readonly', t => S(t, 'meta').getAll());
  api.getMeta = id => run(['meta'], 'readonly', t => S(t, 'meta').get(id));
  api.getProj = id => run(['proj'], 'readonly', t => S(t, 'proj').get(id));
  /* meta and content are written in ONE transaction: both land or neither does */
  /* optimistic concurrency: with `expect` the write only happens if the stored revision number equals it, checked INSIDE the same transaction */
  api.put = (meta, rec, expect) => {
    if(expect === undefined) return run(['meta', 'proj'], 'readwrite', t => { S(t, 'proj').put(rec); return S(t, 'meta').put(meta); });
    return run(['meta', 'proj'], 'readwrite', t => {
      const g = S(t, 'meta').get(meta.id);
      g.onsuccess = () => {
        const cur = g.result, have = cur ? (cur.rev || 0) : null;
        if((have === null && expect > 0) || (have !== null && have !== expect)){ t._c = {deleted:have === null, stored:cur}; t.abort(); return; }
        meta.rev = rec.rev = expect + 1; S(t, 'proj').put(rec); S(t, 'meta').put(meta);
      };
      return {get result(){ return meta.rev; }};
    });
  };
  api.del = id => run(['meta', 'proj', 'revs'], 'readwrite', t => {
    S(t, 'meta').delete(id); S(t, 'proj').delete(id);
    const c = S(t, 'revs').index('pid').openKeyCursor(IDBKeyRange.only(id));
    c.onsuccess = () => { const cur = c.result; if(cur){ S(t, 'revs').delete(cur.primaryKey); cur.continue(); } };
    return true;
  });
  api.clearAll = () => run(['meta', 'proj', 'revs'], 'readwrite', t => { S(t, 'meta').clear(); S(t, 'proj').clear(); S(t, 'revs').clear(); return true; });
  api.addRev = rec => run(['revs'], 'readwrite', t => S(t, 'revs').put(rec));
  api.delRev = rid => run(['revs'], 'readwrite', t => S(t, 'revs').delete(rid));
  api.getRev = rid => run(['revs'], 'readonly', t => S(t, 'revs').get(rid));
  api.listRevs = pid => run(['revs'], 'readonly', t => S(t, 'revs').index('pid').getAll(IDBKeyRange.only(pid))).then(a => a.map(r => ({rid:r.rid, pid:r.pid, ts:r.ts, label:r.label, kind:r.kind, n:r.n, assets:r.assets || [], sig:r.sig})));
  api.allRevAssets = () => run(['revs'], 'readonly', t => S(t, 'revs').getAll()).then(a => a.flatMap(r => r.assets || []));
  api.rawProj = rec => run(['proj'], 'readwrite', t => S(t, 'proj').put(rec)); /* test hook: write damaged data */
  return api;
})();

/* ---- schema, validation, helpers ---- */
A.sig = s => { let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + (h >>> 0).toString(36); };
A.countOf = st => { let n = 0; A.walk(st.root, () => { n++; }); return n; };
A.stateAssets = st => {
  const ids = new Set(), htmls = [];
  A.walk(st.root, n => { if(typeof n.src === 'string' && n.src.startsWith('asset:')) ids.add(n.src.slice(6)); else if(n.type === 'html' && n.html) htmls.push(n.html); });
  if(htmls.length) A.assets.forEach(a => { const f = A.assetFile(a); if(htmls.some(h => h.includes('assets/' + f))) ids.add(a.id); });
  return [...ids];
};
A.metaOf = (id, st, created, modified) => ({id, name:st.name, created, modified, w:st.artboard.w, h:st.artboard.h, n:A.countOf(st), assets:A.stateAssets(st), schema:SCHEMA});
A.validateRec = rec => {
  if(!rec || typeof rec !== 'object') return 'The saved data is empty';
  const st = rec.schema == null && Array.isArray(rec.root) ? rec : rec.state;
  if(!st || typeof st !== 'object' || !Array.isArray(st.root)) return 'The saved project has no layer list';
  if(rec.schema > SCHEMA) return 'It was saved by a newer version of Pinaxel (schema ' + rec.schema + ')';
  return '';
};
/* migrations: add a step per schema bump. v1 = bare editor state (old single-project save), v2 = envelope {id, schema, state, view} */
A.migrate = rec => {
  if(rec.schema == null && Array.isArray(rec.root)) rec = {schema:1, state:rec};
  let s = rec.schema || 1;
  if(s < 2){ s = 2; }
  return Object.assign({}, rec, {schema:s});
};
A.blankState = name => ({name, artboard:{w:1280, h:800, bg:'#ffffff', name:'Artboard'}, canvasBg:'', root:[]});
A.cleanName = (v, fallback) => { v = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); return v || fallback || ''; };
A.metas = [];
A.uniqueProjectName = (base, exceptId) => {
  base = A.cleanName(base, 'Untitled project'); const taken = new Set(A.metas.filter(m => m.id !== exceptId).map(m => m.name.toLowerCase()));
  if(!taken.has(base.toLowerCase())) return base;
  const root = base.replace(/\s*\(\d+\)$/, ''); let i = 2, c; do { c = (root + ' (' + i++ + ')').slice(0, 80); } while(taken.has(c.toLowerCase()));
  return c;
};
const setMeta = m => { const i = A.metas.findIndex(x => x.id === m.id); if(i >= 0) A.metas[i] = m; else A.metas.push(m); };
A.refreshRefs = async () => {
  try{ A.metas = await A.store.listMeta(); }catch(e){}
  A.extRefs = new Map(); A.metas.forEach(m => { if(m.id !== A.pid) (m.assets || []).forEach(id => A.extRefs.set(id, (A.extRefs.get(id) || 0) + 1)); });
  try{ A.revRefs = new Set(await A.store.allRevAssets()); }catch(e){ A.revRefs = A.revRefs || new Set(); }
};
A.extRefs = new Map(); A.revRefs = new Set();

/* ---- save status + auto-save ---- */
A.pid = null; A.created = 0; A.modified = 0; A.lastSaved = ''; A.saveStatus = 'saved'; A.saveError = ''; A.rev = 0; A.conflict = null; A.newerRev = 0;
A.sid = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const SAVE_TEXT = {saved:'Saved', saving:'Saving…', unsaved:'Unsaved changes', error:'Save failed', conflict:'Not saved: conflict'};
A.setSaveStatus = function(s){
  A.saveStatus = s; const el = $('#save-status'); if(!el) return;
  ['saving', 'unsaved', 'error', 'conflict'].forEach(c => el.classList.toggle(c, s === c));
  $('#save-text').textContent = SAVE_TEXT[s] || 'Saved';
  const tip = s === 'saved' ? 'All changes are saved in this browser' : s === 'conflict' ? 'Not saved: this project was changed in another tab after you opened it. Your edits are still here and the other tab\'s version was not overwritten. Choose an option in the bar above.' : s === 'error' ? (A.saveError || 'Could not save') + '. Your changes are still open here. Export the project JSON to keep a copy.' : s === 'saving' ? 'Writing to browser storage…' : 'Changes will be saved in a moment';
  el.title = tip; el.setAttribute('aria-label', SAVE_TEXT[s] + '. ' + tip);
};
let saveTimer = 0, retryTimer = 0, saveChain = Promise.resolve(), errToasted = false, saveCount = 0;
A.codeStore = null; A.lastSavedCode = '';
A.codeKey = () => { const c = A.codeStore; return c ? A.sig(c.html + '\u0000' + c.css + '\u0000' + c.base) : ''; };
A.isDirty = () => !!A.pid && (A.snapshot() !== A.lastSaved || A.codeKey() !== A.lastSavedCode || !!(A.codePending && A.codePending()));
A.dirty = function(){
  if(!A.pid || A.conflict) return; clearTimeout(saveTimer);
  if(!A.isDirty()){ if(A.saveStatus !== 'saved'){ A.setSaveStatus('saved'); A.clearRecovery(A.pid); } return; }
  A.setSaveStatus('unsaved'); saveTimer = setTimeout(() => A.saveNow(), A.SAVE_DELAY);
};
/* saves are chained, so two writes never overlap and the newest state always lands last */
A.saveNow = function(){ clearTimeout(saveTimer); const p = saveChain.then(doSave); saveChain = p.catch(() => {}); return p; };
async function doSave(){
  const pid = A.pid; if(!pid) return true;
  if(A.conflict){ A.saveError = 'This project changed in another tab'; return false; }
  const expect = A.rev;
  if(A.codePending && A.codePending()){ try{ await A.code.apply(true); }catch(e){} }
  const snap = A.snapshot(); const snap2 = snap; if(A.codeStore && A.codeStore.base !== A.sig(snap)) A.codeStore = null;
  const ckey = A.codeKey(); const cs = A.codeStore;
  if(snap2 === A.lastSaved && ckey === A.lastSavedCode){ if(A.saveStatus !== 'saved' && !(A.codePending && A.codePending())) A.setSaveStatus('saved'); return true; }
  A.setSaveStatus('saving');
  const now = Date.now();
  try{
    const st = JSON.parse(snap);
    const meta = A.metaOf(pid, st, A.created, now); const prevM = A.metas.find(m => m.id === pid); if(prevM && prevM.legacySig) meta.legacySig = prevM.legacySig;
    const newRev = await A.store.put(meta, {id:pid, schema:SCHEMA, app:'pinaxel', state:st, view:{zoom:A.view.zoom, x:A.view.x, y:A.view.y}, code:cs ? {html:cs.html, css:cs.css, base:cs.base} : undefined}, expect);
    if(A.pid !== pid) return true;
    A.rev = newRev; meta.rev = newRev; A.newerRev = 0; announceSaved(pid, newRev);
    A.lastSaved = snap; A.lastSavedCode = ckey; A.modified = now; setMeta(meta); A.clearRecovery(pid); errToasted = false; clearTimeout(retryTimer); A.saveError = '';
    if(now - (A.lastRevAt || 0) >= A.REV_AUTO_MS){ A.lastRevAt = now; A.addRevision(pid, st, 'Autosave checkpoint', 'auto').catch(() => {}); }
    if(++saveCount % 25 === 0) A.checkQuota();
    if(A.snapshot() !== snap || A.codeKey() !== A.lastSavedCode || (A.codePending && A.codePending())){ A.setSaveStatus('unsaved'); clearTimeout(saveTimer); saveTimer = setTimeout(() => A.saveNow(), A.SAVE_DELAY); }
    else A.setSaveStatus('saved');
    return true;
  }catch(e){ if(e && e.code === 'conflict') A.markConflict(e); else A.saveFail(e); return false; }
}
A.saveFail = function(e){
  const q = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message)));
  A.saveError = q ? 'Browser storage is full' : (e && e.code === 'unavailable') ? 'Browser storage is unavailable or blocked' : 'Could not write to browser storage';
  A.setSaveStatus('error'); A.writeRecovery();
  if(!errToasted){ errToasted = true; A.toast(A.saveError + '. Your changes are kept in this tab and I will keep retrying. Export the project JSON to be safe.', true); }
  clearTimeout(retryTimer); retryTimer = setTimeout(() => { if(A.isDirty()) A.saveNow(); }, 8000);
};
A.checkQuota = async () => { try{ const e = await navigator.storage.estimate(); if(e.quota && e.usage / e.quota > 0.8) A.toast('Browser storage is ' + Math.round(e.usage / e.quota * 100) + '% full. Delete unused projects or assets, or export JSON backups.', true); return e; }catch(x){ return null; } };

/* ---- recovery (localStorage slot, written only when changes are not safely stored) ---- */
const RKP = 'pinaxel.rec.', recKey = pid => RKP + A.sid + '.' + pid;
A.writeRecovery = () => { if(!A.pid) return false; try{ localStorage.setItem(recKey(A.pid), JSON.stringify({pid:A.pid, sid:A.sid, ts:Date.now(), name:A.state.name, base:A.modified, baseRev:A.rev, state:A.canonState()})); return true; }catch(e){ return false; } };
A.listRecovery = () => { const out = []; try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(!k || !(k.startsWith(RKP) || k === RK)) continue; try{ const r = JSON.parse(localStorage.getItem(k)); if(r && r.pid && r.state && Array.isArray(r.state.root)){ r.key = k; r.sid = r.sid || 'legacy'; out.push(r); } }catch(e){} } }catch(e){} return out.sort((a, b) => a.ts - b.ts); };
A.readRecovery = () => A.listRecovery().find(r => r.sid === A.sid) || null;
A.removeRecovery = key => { try{ localStorage.removeItem(key); }catch(e){} };
/* clears only THIS tab's recovery data (another tab's draft is never touched) */
A.clearRecovery = pid => { try{ if(pid) localStorage.removeItem(recKey(pid)); else A.listRecovery().forEach(r => { if(r.sid === A.sid) localStorage.removeItem(r.key); }); }catch(e){} };
const lastChance = () => { if(A.pid && A.isDirty() && !A.switching){ A.writeRecovery(); A.saveNow(); } };
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') lastChance(); });
window.addEventListener('pagehide', lastChance); window.addEventListener('beforeunload', lastChance);

/* ---- revisions (persistent history) ---- */
A.addRevision = async function(pid, st, label, kind){
  const snap = typeof st === 'string' ? st : JSON.stringify(st), sig = A.sig(snap), parsed = JSON.parse(snap);
  const list = await A.store.listRevs(pid); const last = list.slice().sort((a, b) => b.ts - a.ts)[0];
  if(last && last.sig === sig){ if(kind !== 'manual') return null; return Object.assign({same:true}, last); }
  const rec = {rid:'r' + A.uid(), pid, ts:Date.now(), label, kind, n:A.countOf(parsed), assets:A.stateAssets(parsed), sig, state:parsed};
  await A.store.addRev(rec);
  list.push(rec);
  if(list.length > A.REV_MAX){
    const byAge = list.slice().sort((a, b) => a.ts - b.ts); const drop = [...byAge.filter(r => r.kind === 'auto'), ...byAge.filter(r => r.kind !== 'auto')].filter(r => r.rid !== rec.rid).slice(0, list.length - A.REV_MAX);
    for(const r of drop) await A.store.delRev(r.rid).catch(() => {});
  }
  A.refreshRefs();
  return rec;
};

/* ---- opening, creating, switching ---- */
A.damaged = new Set(); A.switching = false; A.dismissed = new Set(); A.newerDismissed = 0;
A.readProject = async function(id){
  const [meta, rec] = await Promise.all([A.store.getMeta(id), A.store.getProj(id)]);
  const fail = (m, raw) => Object.assign(new Error(m), {raw:raw || rec, id});
  if(!meta && !rec) throw fail('That project no longer exists');
  const bad = A.validateRec(rec); if(bad) throw fail(bad);
  const m = A.migrate(rec); let state;
  try{ state = A.normalizeState(m.state); }catch(e){ throw fail('The project data could not be read'); }
  return {meta:meta || A.metaOf(id, state, Date.now(), Date.now()), rec:m, state};
};
const histKeep = new Map();
function applyProject(id, meta, state, view, codeRec){
  if(A.resp) A.resp.reset();
  if(A.pid && A.pid !== id){ histKeep.set(A.pid, {stack:A.hist.stack, idx:A.hist.idx}); if(histKeep.size > 5) histKeep.delete(histKeep.keys().next().value); }
  A.pid = id; A.state = state; A.created = meta.created; A.modified = meta.modified; A.sel = []; A.lastRevAt = 0; A.rev = meta.rev || 0; A.conflict = null; A.newerRev = 0; A.dismissed.delete(id); A.newerDismissed = 0;
  A.histReset(); const keep = histKeep.get(id); if(keep && keep.stack[keep.idx] === A.snapshot()){ A.hist.stack = keep.stack; A.hist.idx = keep.idx; }
  A.lastSaved = A.snapshot(); A.codeStore = null; A.lastSavedCode = '';
  if(codeRec && typeof codeRec.html === 'string' && typeof codeRec.css === 'string' && codeRec.html.length + codeRec.css.length < 3e6 && codeRec.base === A.sig(A.lastSaved)){ A.codeStore = {html:codeRec.html, css:codeRec.css, base:codeRec.base}; A.lastSavedCode = A.codeKey(); }
  if(A.resp && A.resp.onLoad) A.resp.onLoad();
  if(A.code && A.code.reset) A.code.reset();
  A.saveError = ''; errToasted = false; clearTimeout(saveTimer); clearTimeout(retryTimer);
  setMeta(meta); try{ localStorage.setItem(CURK, id); }catch(e){}
  A.setSaveStatus('saved'); A.ui.renderAssets(); A.refresh(true);
  if(view && isFinite(view.zoom) && isFinite(view.x) && isFinite(view.y)){ A.view.zoom = A.clamp(+view.zoom, 0.05, 8); A.view.x = +view.x; A.view.y = +view.y; A.applyView(); } else A.fit();
  document.title = state.name + ' · Pinaxel';
  A.refreshRefs(); A.beat(); A.updateBanner();
  A.store.listRevs(id).then(l => { const last = l.sort((a, b) => b.ts - a.ts)[0]; A.lastRevAt = last ? last.ts : 0; if(!last || last.sig !== A.sig(A.lastSaved) && Date.now() - last.ts > A.REV_AUTO_MS){ A.lastRevAt = Date.now(); A.addRevision(id, A.lastSaved, 'Opened project', 'auto').catch(() => {}); } }).catch(() => {});
}
function ask(title, text, okLabel, danger){
  return new Promise(res => { let done = false; const fin = v => { if(!done){ done = true; res(v); } };
    const d = A.ui.dialog({title, body:'<p>' + A.esc(text) + '</p>', actions:[{label:'Cancel', run:() => { fin(false); }}, {label:okLabel, primary:true, danger, run:() => { fin(true); }}]});
    const back = d.el.parentNode; new MutationObserver(() => { if(!back.isConnected) fin(false); }).observe(back.parentNode, {childList:true}); });
}
A.flush = async function(){
  if(A.mode === 'code') await A.setMode('visual');
  if(A.editing) A.endEdit();
  A.flushNudge();
  clearTimeout(saveTimer);
  return A.saveNow();
};
A.showDamaged = function(e){
  const b = document.createElement('div');
  b.innerHTML = '<p>This project could not be opened: ' + A.esc(e.message) + '.</p><p>Nothing was changed or deleted. Your other projects are fine. You can download the raw saved data to inspect or repair it.</p>';
  A.ui.dialog({title:'Project could not be opened', body:b, actions:[{label:'Close'}, {label:'Download raw data', primary:true, run:() => { try{ A.download('damaged-project-' + (e.id || 'data') + '.json', JSON.stringify(e.raw == null ? null : e.raw), 'application/json'); }catch(x){} return false; }}]});
};
A.openProject = async function(id, o){
  o = o || {}; if(A.switching) return false; A.switching = true;
  try{
    if(id === A.pid && !o.force) return true;
    if(A.pid && !o.skipFlush){
      const ok = await A.flush();
      if(!ok && !(await ask('Current project is not saved', 'The last changes could not be saved (' + A.saveError + '). An emergency copy is kept and offered for recovery the next time Pinaxel opens. Switch projects anyway?', 'Switch anyway', true))) return false;
    }
    let r; try{ r = await A.readProject(id); }catch(e){ A.damaged.add(id); A.showDamaged(e); return false; }
    A.damaged.delete(id);
    applyProject(id, r.meta, r.state, r.rec.view, r.rec.code);
    return true;
  }finally{ A.switching = false; }
};
A.createProject = async function(name, state, o){
  o = o || {};
  if(A.pid && !o.skipFlush){ const ok = await A.flush(); if(!ok && !(await ask('Current project is not saved', 'The last changes could not be saved (' + A.saveError + '). Create the new project anyway? An emergency copy of the current one is kept for recovery.', 'Continue', true))) return null; }
  const id = 'p' + A.uid() + Math.random().toString(36).slice(2, 5), now = Date.now();
  const st = state || A.blankState(''); st.name = A.uniqueProjectName(name || st.name || 'Untitled project');
  const s = A.normalizeState(st); const meta = A.metaOf(id, s, now, now);
  if(o.legacySig) meta.legacySig = o.legacySig;
  try{ await A.store.put(meta, {id, schema:SCHEMA, app:'pinaxel', state:s}, 0); }catch(e){ A.toast('Could not create the project: ' + (e && e.name === 'QuotaExceededError' ? 'browser storage is full' : 'browser storage failed') + '. Nothing was changed.', true); return null; }
  setMeta(meta);
  if(o.open === false) return id;
  return (await A.openProject(id, {skipFlush:true})) ? id : null;
};
A.duplicateProject = async function(id){
  if(id === A.pid){ const ok = await A.flush(); if(!ok){ A.toast('Save failed, so the copy would be out of date. Nothing was duplicated.', true); return null; } }
  let r; try{ r = await A.readProject(id); }catch(e){ A.showDamaged(e); return null; }
  const nid = 'p' + A.uid() + Math.random().toString(36).slice(2, 5), now = Date.now();
  const st = JSON.parse(JSON.stringify(r.state)); st.name = A.uniqueProjectName(r.state.name + ' Copy');
  const meta = A.metaOf(nid, st, now, now);
  try{ await A.store.put(meta, {id:nid, schema:SCHEMA, app:'pinaxel', state:st, view:r.rec.view}, 0); }catch(e){ A.toast('Could not duplicate the project (browser storage ' + (e && e.name === 'QuotaExceededError' ? 'is full' : 'failed') + ').', true); return null; }
  setMeta(meta); A.refreshRefs(); return nid;
};
A.renameProject = async function(id, name){
  const nm = A.cleanName(name); if(!nm){ A.toast('A project name cannot be empty', true); return false; }
  const uniq = A.uniqueProjectName(nm, id); if(uniq !== nm) A.toast('That name is taken, so it is now "' + uniq + '"');
  if(id === A.pid){ if(uniq !== A.state.name){ A.state.name = uniq; A.commit(); } document.title = uniq + ' · Pinaxel'; return true; }
  try{
    const r = await A.readProject(id); r.rec.state.name = uniq; r.state.name = uniq; const meta = Object.assign({}, r.meta, {name:uniq, modified:Date.now()});
    const nr = await A.store.put(meta, Object.assign({}, r.rec, {id, state:r.state}), r.meta.rev || 0); meta.rev = nr; setMeta(meta); return true;
  }catch(e){ A.toast(e && e.code === 'conflict' ? 'That project changed in another tab. Nothing was renamed, try again.' : 'Could not rename the project. Nothing was changed.', true); return false; }
};
A.deleteProject = async function(id){
  let meta; try{ meta = await A.store.getMeta(id); }catch(e){ A.toast('Browser storage is unavailable. Nothing was deleted.', true); return false; }
  if(!meta){ A.toast('That project is already gone'); await A.refreshRefs(); return true; }
  try{ await A.store.del(id); }catch(e){ A.toast('Could not delete "' + meta.name + '". It is still saved.', true); return false; }
  A.metas = A.metas.filter(m => m.id !== id); A.damaged.delete(id); A.clearRecovery(id); try{ localStorage.removeItem(REVK + id); }catch(e){}
  if(id === A.pid){
    A.pid = null; clearTimeout(saveTimer);
    const next = A.metas.slice().sort((a, b) => b.modified - a.modified)[0];
    let ok = false; if(next) ok = await A.openProject(next.id, {skipFlush:true});
    if(!ok) await A.createProject('Untitled project', null, {skipFlush:true});
  }
  await A.refreshRefs(); A.gcAssets(); A.toast('Deleted "' + meta.name + '"'); return true;
};
A.importProjectData = async function(data){
  if(!data || !data.project || !Array.isArray(data.project.root)) throw new Error('bad');
  for(const raw of (Array.isArray(data.assets) ? data.assets : [])){ const a = A.cleanAsset(raw); if(a && !A.assetById(a.id)) await A.addAsset(a); }
  const st = A.normalizeState(data.project); return A.createProject(st.name + ' (imported)', st);
};

/* ---- boot: migrate old single-project save, choose project, offer recovery ---- */
A.bootProjects = async function(buildExample){
  let metas = [], okStore = true;
  try{ if(!(await A.store.available())) throw new Error('x'); metas = await A.store.listMeta(); }catch(e){ okStore = false; }
  if(!okStore){
    A.pid = 'p' + A.uid(); A.created = Date.now(); A.state = await buildExample(); A.histReset(); A.lastSaved = ''; A.saveError = 'Browser storage is unavailable or blocked';
    A.setSaveStatus('error'); A.toast('Browser storage is unavailable. You can edit, but nothing is saved. Export the project JSON to keep your work.', true); return;
  }
  A.metas = metas;
  const leg = A.legacyResult = await A.migrateLegacy({}); metas = A.metas;
  if(leg.status === 'failed') A.toast('Your previous project could not be migrated (' + leg.why + '). It was left untouched and will be retried next time.', true);
  if(!metas.length){
    const st = await buildExample();
    const id = await A.createProject(st.name || 'My first project', st, {skipFlush:true, open:false}); metas = A.metas;
    if(!id) { A.state = st; A.pid = 'p' + A.uid(); A.histReset(); A.saveNow(); return; }
  }
  let want = null; try{ want = localStorage.getItem(CURK); }catch(e){}
  const cands = A.recoveryCandidates();
  const order = [...metas].sort((a, b) => b.modified - a.modified);
  if(leg.status === 'migrated') want = leg.pid; else if(cands.length && metas.some(m => m.id === cands[0].pid)) want = cands[0].pid;
  if(want){ const i = order.findIndex(m => m.id === want); if(i > 0) order.unshift(order.splice(i, 1)[0]); }
  let opened = false;
  for(const m of order){ if(await A.openProject(m.id, {skipFlush:true, force:true})){ opened = true; break; } }
  if(!opened){ A.toast('No saved project could be opened. The damaged data was left untouched.', true); await A.createProject('Untitled project', null, {skipFlush:true}); }
  await A.checkRecovery();
};

/* ---- legacy (pre-Phase-5, single project) migration: idempotent, verified, never destructive ---- */
const LEGK = 'atelier.project.v1', LEGM = 'pinaxel.legacy.migrated.v1';
A.legacyRaw = () => { try{ return localStorage.getItem(LEGK); }catch(e){ return null; } };
A.legacyMarker = () => { try{ return JSON.parse(localStorage.getItem(LEGM) || 'null'); }catch(e){ return null; } };
A.legacyPending = () => !!A.legacyRaw() && !A.legacyMarker();
const setLegMarker = (pid, sig, via) => { try{ localStorage.setItem(LEGM, JSON.stringify({pid, sig, via, ts:Date.now()})); }catch(e){} };
A.migrateLegacy = async function(o){
  o = o || {}; const raw = A.legacyRaw(); if(!raw) return {status:'none'};
  const mk = A.legacyMarker(); if(mk) return {status:'already', pid:mk.pid};
  const lsig = A.sig(raw); let st;
  try{ const p = JSON.parse(raw); if(!p || !Array.isArray(p.root)) return {status:'failed', why:'the old save has no layer list'}; st = A.normalizeState(p); }catch(e){ return {status:'failed', why:'the old save could not be read'}; }
  const want = JSON.stringify(st);
  /* already migrated? decide by stable evidence (our own meta marker, or a checkpoint holding this exact content), never by name */
  for(const m of A.metas) if(m.legacySig === lsig){ setLegMarker(m.id, lsig, 'meta'); return {status:'already', pid:m.id}; }
  if(!o.force) for(const m of A.metas){ let revs = []; try{ revs = await A.store.listRevs(m.id); }catch(e){} if(revs.some(r => r.sig === A.sig(want))){ setLegMarker(m.id, lsig, 'checkpoint match'); return {status:'already', pid:m.id, via:'checkpoint match'}; } }
  if(A.metas.length && !o.force) return {status:'pending'};
  const layers = A.countOf(st), refs = A.stateAssets(st), nm = st.name || 'My first project';
  const id = await A.createProject(nm, JSON.parse(want), {skipFlush:true, open:false, legacySig:lsig});
  if(!id) return {status:'failed', why:'it could not be written to browser storage'};
  let ok = false, back = null;
  try{ back = await A.readProject(id); const a = JSON.parse(want); a.name = back.state.name; ok = JSON.stringify(a) === JSON.stringify(back.state) && A.countOf(back.state) === layers; }catch(e){}
  if(!ok){ try{ await A.store.del(id); }catch(e){} A.metas = A.metas.filter(m => m.id !== id); return {status:'failed', why:'the copy did not match the original, so it was discarded'}; }
  const missing = refs.filter(r => !A.assetById(r));
  setLegMarker(id, lsig, 'migrated');
  return {status:'migrated', pid:id, layers, assets:refs.length, missingAssets:missing.length};
};

/* ---- recovery candidates / prompt (per-session records, live tabs' drafts are never offered) ---- */
A.recoveryCandidates = () => A.listRecovery().filter(r => (r.sid === A.sid || !A.sessionLive(r.sid)) && A.metas.some(m => m.id === r.pid));
let recOpen = false;
A.checkRecovery = async function(){
  if(recOpen) return; recOpen = true;
  try{
    for(;;){
      const rec = A.listRecovery().find(r => (r.sid === A.sid || !A.sessionLive(r.sid))); if(!rec) break;
      const meta = A.metas.find(m => m.id === rec.pid); if(!meta){ A.removeRecovery(rec.key); continue; }
      let stored = null, storedMeta = null; try{ const r = await A.readProject(rec.pid); stored = r.state; storedMeta = r.meta; }catch(e){}
      let rs; try{ rs = A.normalizeState(JSON.parse(JSON.stringify(rec.state))); }catch(e){ A.removeRecovery(rec.key); continue; }
      if(stored && JSON.stringify(stored) === JSON.stringify(rs)){ A.removeRecovery(rec.key); continue; }
      await recoveryDialog(rec, meta, stored, rs);
    }
  }finally{ recOpen = false; }
};
function recoveryDialog(rec, meta, stored, rs){
  const fmt = t => new Date(t).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  return new Promise(res => {
    const back = document.createElement('div'); back.className = 'dlg-back'; back.id = 'recovery-dialog';
    back.innerHTML = '<div class="dlg" role="alertdialog" aria-modal="true" aria-label="Recover unsaved changes"><header><h3>Recover unsaved changes?</h3></header><div class="dbody"></div><footer></footer></div>';
    const bd = back.querySelector('.dbody');
    bd.innerHTML = '<p>Pinaxel found changes to <b></b> that were not saved before the page closed (kept ' + A.esc(fmt(rec.ts)) + ').</p><p>The last saved version is from ' + A.esc(fmt(meta.modified)) + '. Recovering opens the unsaved version and keeps the saved one in Version history. Discarding keeps the saved version and puts the unsaved one in Version history, so nothing is lost either way.</p>';
    bd.querySelector('b').textContent = '“' + meta.name + '”';
    const ft = back.querySelector('footer');
    const mk = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = async () => { b.disabled = true; ft.querySelectorAll('button').forEach(x => x.disabled = true); await fn(); back.remove(); res(); }; ft.appendChild(b); return b; };
    mk('Discard recovery', 'outline', async () => { try{ await A.addRevision(rec.pid, rs, 'Discarded unsaved changes', 'recovery'); }catch(e){} A.removeRecovery(rec.key); A.toast('Recovery discarded. The last saved version is open, and the discarded edits are kept in Version history.'); });
    const rb = mk('Recover changes', 'primary', async () => {
      if(A.pid !== rec.pid){ const ok = await A.openProject(rec.pid, {skipFlush:true}); if(!ok){ return; } }
      try{ if(stored) await A.addRevision(rec.pid, stored, 'Before recovering unsaved changes', 'recovery'); }catch(e){}
      A.state = rs; A.sel = []; A.commit(); A.fit(); A.removeRecovery(rec.key); A.saveNow(); A.toast('Recovered unsaved changes');
    });
    $('#dialog-root').appendChild(back); setTimeout(() => rb.focus(), 30);
  });
}

/* ---- undo history: also bounded by memory ---- */
A.hist.budget = 60e6;
const origCommit = A.commit;
A.commit = function(){
  origCommit.apply(this, arguments);
  let tot = 0; for(const s of A.hist.stack) tot += s.length;
  while(tot > A.hist.budget && A.hist.stack.length > 2){ tot -= A.hist.stack.shift().length; A.hist.idx = Math.max(0, A.hist.idx - 1); }
};
const origDelete = A.deleteSel;
A.deleteSel = function(){
  const before = A.hist.stack[A.hist.idx], n0 = A.countOf(A.state);
  origDelete.apply(this, arguments);
  const gone = n0 - A.countOf(A.state);
  if(gone >= 5 && A.pid && before) A.addRevision(A.pid, before, 'Before deleting ' + gone + ' layers', 'auto').catch(() => {});
};

/* ---- multi-tab protection: session registry, notices, conflict handling ----
   Notifications use localStorage 'storage' events (fire in OTHER tabs only), plus a small
   heartbeat. No continuous IndexedDB polling: the stored revision is read on focus/visibility
   and every 30 s while visible. The authoritative guard is the revision check inside the save. */
const sessKey = sid => SESP + sid;
A.sessionLive = sid => { if(sid === A.sid) return true; try{ const v = JSON.parse(localStorage.getItem(sessKey(sid)) || 'null'); return !!v && Date.now() - v.ts < SESSION_STALE; }catch(e){ return false; } };
A.beat = () => { try{ localStorage.setItem(sessKey(A.sid), JSON.stringify({pid:A.pid, ts:Date.now()})); }catch(e){} };
A.peersOn = pid => { const out = []; try{ const now = Date.now(); for(let i = localStorage.length - 1; i >= 0; i--){ const k = localStorage.key(i); if(!k || !k.startsWith(SESP)) continue; const sid = k.slice(SESP.length); let v = null; try{ v = JSON.parse(localStorage.getItem(k)); }catch(e){} if(!v || now - v.ts >= SESSION_STALE){ if(sid !== A.sid) localStorage.removeItem(k); continue; } if(sid !== A.sid && v.pid === pid) out.push(sid); } }catch(e){} return out; };
A.endSession = () => { try{ localStorage.removeItem(sessKey(A.sid)); }catch(e){} };
function announceSaved(pid, rev){ try{ localStorage.setItem(REVK + pid, JSON.stringify({rev, sid:A.sid, ts:Date.now()})); }catch(e){} A.beat(); }
A.checkNewer = async function(){
  if(!A.pid || A.switching) return;
  try{ const m = await A.store.getMeta(A.pid); if(m && (m.rev || 0) > A.rev) A.newerRev = m.rev; else if(m && !A.conflict) A.newerRev = 0; }catch(e){}
  A.updateBanner();
};
window.addEventListener('storage', e => {
  if(!e.key) return;
  if(e.key.startsWith(SESP)) A.updateBanner();
  else if(e.key === REVK + A.pid && e.newValue){ try{ const v = JSON.parse(e.newValue); if(v.sid !== A.sid && v.rev > A.rev){ A.newerRev = v.rev; A.updateBanner(); } }catch(x){} }
  else if(e.key.startsWith(RKP) || e.key === RK){ /* another tab's recovery data: never touched here */ }
});
setInterval(() => { A.beat(); A.updateBanner(); }, 5000);
setInterval(() => { if(document.visibilityState === 'visible') A.checkNewer(); }, 30000);
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible'){ A.beat(); A.checkNewer(); } });
window.addEventListener('focus', () => A.checkNewer());
window.addEventListener('pagehide', A.endSession);
window.addEventListener('pageshow', e => { if(e.persisted){ A.beat(); A.checkNewer(); } });

A.markConflict = function(e){
  A.conflict = {deleted:!!(e && e.deleted), rev:e && e.stored ? e.stored.rev : 0, at:Date.now()};
  clearTimeout(saveTimer); clearTimeout(retryTimer); A.saveError = A.conflict.deleted ? 'This project was deleted in another tab' : 'This project changed in another tab';
  A.setSaveStatus('conflict'); A.writeRecovery(); A.updateBanner();
  A.toast(A.conflict.deleted ? 'This project was deleted in another tab. Your edits are kept in this tab but are not saved. Save them as a copy to keep them.' : 'Your latest edits were not saved: another tab saved a newer version first. Your edits are kept in this tab and nothing was overwritten.', true);
};
const banner = document.createElement('div'); banner.id = 'tab-banner'; banner.setAttribute('role', 'alert'); banner.hidden = true;
$('#topbar').after(banner);
A.updateBanner = function(){
  if(!A.pid){ banner.hidden = true; return; }
  const others = A.peersOn(A.pid).length;
  const mode = A.conflict ? 'conflict' : (A.newerRev > A.rev && A.newerRev !== A.newerDismissed) ? 'newer' : (others && !A.dismissed.has(A.pid)) ? 'others' : '';
  banner.dataset.mode = mode; banner.hidden = !mode; document.body.classList.toggle('has-banner', !!mode);
  if(!mode){ banner.innerHTML = ''; return; }
  const msg = mode === 'conflict'
    ? (A.conflict.deleted ? 'This project was deleted in another tab, so your edits here cannot be saved to it. They are still in this tab. Save them as a copy to keep them.' : 'Your edits are not saved. Another tab saved a newer version of this project after you opened it, and saving yours would have erased that work. The newer version is untouched and your edits are still here. Choose what to do:')
    : mode === 'newer' ? 'Another tab saved a newer version of this project. Load it to see the latest changes, or keep editing here (your next save will be blocked rather than overwrite it).'
    : 'This project is also open in another tab. Editing it in both tabs can cause conflicting changes, so edit in one tab at a time. Nothing is wrong yet.';
  const btns = [];
  if(mode === 'conflict'){ btns.push(['copy', 'Save my work as a copy', 'primary']); if(!A.conflict.deleted){ btns.push(['reload', 'Load latest saved version', 'outline']); btns.push(['overwrite', 'Overwrite with mine…', 'outline danger']); } btns.push(['projects', 'Projects', 'outline']); }
  else if(mode === 'newer'){ btns.push(['reload', 'Load latest', 'primary']); btns.push(['keep', 'Keep editing', 'outline']); btns.push(['projects', 'Projects', 'outline']); }
  else { btns.push(['keep', 'Continue editing', 'primary']); btns.push(['reload', 'Load latest saved', 'outline']); btns.push(['projects', 'Projects', 'outline']); }
  banner.innerHTML = '<span class="tb-msg"></span><span class="tb-btns"></span>'; banner.querySelector('.tb-msg').textContent = msg;
  const hb = banner.querySelector('.tb-btns');
  btns.forEach(([k, label, cls]) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.dataset.act = k; b.onclick = () => A.bannerAction(k); hb.appendChild(b); });
};
A.bannerAction = async function(k){
  if(k === 'projects') return A.pm.open();
  if(k === 'keep'){ if(banner.dataset.mode === 'newer') A.newerDismissed = A.newerRev; else A.dismissed.add(A.pid); return A.updateBanner(); }
  if(k === 'copy') return A.conflictCopy();
  if(k === 'reload') return A.reloadLatest();
  if(k === 'overwrite') return A.conflictOverwrite();
};
/* keep the current work as a NEW project; the other tab's version of the original stays untouched */
A.conflictCopy = async function(){
  const oldPid = A.pid, st = JSON.parse(A.snapshot()), keep = A.conflict; st.name = A.cleanName(st.name + ' (conflicted copy)'); A.conflict = null;
  const id = await A.createProject(st.name, st, {skipFlush:true});
  if(!id){ A.conflict = keep; A.updateBanner(); return false; }
  A.clearRecovery(oldPid); A.toast('Your edits are saved as a new project, "' + A.state.name + '". The original project keeps the other tab\'s version.'); return id;
};
A.reloadLatest = async function(){
  const dirty = A.isDirty() || !!A.conflict;
  if(dirty && !(await ask('Load the latest saved version?', 'This replaces what you see here with the version saved in the other tab. Your unsaved edits from this tab are first kept in Version history (as "Unsaved changes from this tab"), so you can restore them later.', 'Load latest', true))) return false;
  const pid = A.pid;
  if(dirty){ try{ await A.addRevision(pid, A.snapshot(), 'Unsaved changes from this tab (before loading latest)', 'recovery'); }catch(e){ A.toast('Could not keep a safety copy of your unsaved edits, so nothing was reloaded and your edits are still here.', true); return false; } }
  clearTimeout(saveTimer); A.conflict = null; A.clearRecovery(pid);
  const ok = await A.openProject(pid, {force:true, skipFlush:true}); if(ok) A.toast('Loaded the latest saved version'); return ok;
};
A.conflictOverwrite = async function(){
  if(!(await ask('Overwrite the newer version?', 'This replaces the version saved in the other tab with the one in this tab, and the other tab\'s latest changes will no longer be the current version. Before that, the other version is kept in Version history ("Saved in another tab (before overwrite)") so you can restore it.', 'Overwrite', true))) return false;
  try{
    const cur = await A.readProject(A.pid); await A.addRevision(A.pid, cur.state, 'Saved in another tab (before overwrite)', 'restore');
    A.rev = cur.meta.rev || 0; A.conflict = null; A.newerRev = 0; A.updateBanner(); A.setSaveStatus('unsaved'); const ok = await A.saveNow(); if(ok) A.toast('Saved. The other tab\'s version is kept in Version history if you need it back.'); return ok;
  }catch(e){ A.toast('Could not overwrite safely. Nothing was changed.', true); A.markConflict({}); return false; }
};

/* ---- Project Manager UI ---- */
const pm = A.pm = {sort:'modified'};
try{ const s = localStorage.getItem(SORTK); if(['modified', 'created', 'name'].includes(s)) pm.sort = s; }catch(e){}
const fmtDate = t => { try{ return new Date(t).toLocaleString([], {year:'numeric', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}); }catch(e){ return ''; } };
const fmtBytes = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
pm.build = function(){
  if(pm.el) return;
  const el = pm.el = document.createElement('div'); el.id = 'pm-layer'; el.className = 'pm-layer'; el.hidden = true;
  el.innerHTML = `<div class="pm" role="dialog" aria-modal="true" aria-label="Projects">
    <header class="pm-head"><div><h2>Projects</h2><p class="pm-note">Saved in this browser only. No account, no cloud sync.</p></div>
      <button class="btn icon" id="pm-close" aria-label="Close projects">${A.icon('close')}</button></header>
    <div class="pm-tools"><button class="btn primary" id="pm-new">${A.icon('plus')}<span>New project</span></button>
      <button class="btn outline" id="pm-import">${A.icon('upload')}<span>Import JSON</span></button>
      <button class="btn outline" id="pm-legacy" hidden>${A.icon('download')}<span>Import previous project</span></button>
      <label class="pm-sort">Sort <select id="pm-sort" aria-label="Sort projects"><option value="modified">Recently modified</option><option value="created">Newest created</option><option value="name">Alphabetical</option></select></label></div>
    <div class="pm-list" id="pm-list" role="list"></div>
    <footer class="pm-foot" id="pm-foot"></footer></div>`;
  document.body.appendChild(el);
  el.querySelector('#pm-close').onclick = pm.close;
  el.addEventListener('pointerdown', e => { if(e.target === el) pm.close(); });
  el.addEventListener('keydown', e => { if(!document.querySelector('#dialog-root .dlg-back')) A.trapTab(e, el.querySelector('.pm')); if(e.key === 'Escape' && !document.querySelector('#dialog-root .dlg-back')){ e.stopPropagation(); pm.close(); } });
  el.querySelector('#pm-sort').value = pm.sort;
  el.querySelector('#pm-sort').onchange = e => { pm.sort = e.target.value; try{ localStorage.setItem(SORTK, pm.sort); }catch(x){} pm.render(); };
  el.querySelector('#pm-new').onclick = () => pm.newProject();
  el.querySelector('#pm-import').onclick = () => $('#json-input').click();
  el.querySelector('#pm-legacy').onclick = async () => { const r = await A.migrateLegacy({force:true}); if(r.status === 'migrated'){ A.toast('Imported your previous project' + (r.missingAssets ? ' (' + r.missingAssets + ' image(s) were missing from the asset library)' : '')); await A.openProject(r.pid); pm.close(); } else if(r.status === 'failed') A.toast('Could not import it (' + r.why + '). The old save was left untouched.', true); else A.toast('Nothing to import'); pm.render(); };
};
pm.open = async function(){
  pm.build(); if(!pm.isOpen()) pm.opener = document.activeElement; await A.flush(); await A.refreshRefs(); pm.el.hidden = false; document.body.classList.add('pm-open'); pm.render(); setTimeout(() => { const f = pm.el.querySelector('.pm-card.active .open, #pm-new'); if(f) f.focus(); }, 30);
};
pm.close = () => { if(pm.el){ const was = !pm.el.hidden; pm.el.hidden = true; document.body.classList.remove('pm-open'); if(was && pm.opener && pm.opener.isConnected && pm.opener !== document.body){ try{ pm.opener.focus(); }catch(x){} } pm.opener = null; } };
pm.isOpen = () => !!pm.el && !pm.el.hidden;
pm.renderList = function(metas){
  const list = pm.el.querySelector('#pm-list'); list.innerHTML = '';
  if(!metas.length){ list.innerHTML = '<div class="pm-empty"><b>No saved projects yet</b><span>Create a project to start. It is saved automatically in this browser.</span></div>'; return; }
  metas = metas.map(m => m.id === A.pid ? Object.assign({}, m, {name:A.state.name, w:A.state.artboard.w, h:A.state.artboard.h, n:A.countOf(A.state)}) : m);
  const s = pm.sort; const arr = [...metas].sort((a, b) => s === 'name' ? a.name.localeCompare(b.name, undefined, {sensitivity:'base'}) : s === 'created' ? b.created - a.created : b.modified - a.modified);
  arr.forEach(m => {
    const act = m.id === A.pid, bad = A.damaged.has(m.id);
    const c = document.createElement('article'); c.className = 'pm-card' + (act ? ' active' : '') + (bad ? ' bad' : ''); c.dataset.id = m.id; c.setAttribute('role', 'listitem');
    c.innerHTML = `<div class="pm-main"><div class="pm-title"><span class="pm-name"></span>${act ? '<span class="pm-badge">Open now</span>' : ''}${bad ? '<span class="pm-badge warn">Damaged</span>' : ''}</div>
      <div class="pm-meta"><span>Modified ${A.esc(fmtDate(m.modified))}</span><span>Created ${A.esc(fmtDate(m.created))}</span><span>${m.w} × ${m.h}</span><span>${m.n} layer${m.n === 1 ? '' : 's'}</span></div></div>
      <div class="pm-actions"><button class="btn ${act ? 'outline' : 'primary'} open">${act ? 'Continue' : 'Open'}</button><button class="btn outline ren">Rename</button><button class="btn outline dup">Duplicate</button><button class="btn outline danger del">Delete</button></div>`;
    c.querySelector('.pm-name').textContent = m.name; c.querySelector('.pm-name').title = m.name;
    c.querySelector('.open').onclick = async () => { if(await A.openProject(m.id)) pm.close(); else pm.render(); };
    c.querySelector('.ren').onclick = () => A.ui.promptText('Rename project', m.name, async v => { if(await A.renameProject(m.id, v)) pm.render(); }, 'Project name');
    c.querySelector('.dup').onclick = async () => { const id = await A.duplicateProject(m.id); if(id){ A.toast('Duplicated as "' + (A.metas.find(x => x.id === id) || {}).name + '"'); pm.render(); } };
    c.querySelector('.del').onclick = () => A.ui.dialog({title:'Delete project?', body:'<p>Delete <b></b> permanently, with its version history? Images in the shared asset library stay. This cannot be undone.</p>', actions:[{label:'Cancel'}, {label:'Delete project', primary:true, danger:true, run:async () => { await A.deleteProject(m.id); pm.render(); }}], onOpen:d => { d.querySelector('b').textContent = '“' + m.name + '”'; }});
    list.appendChild(c);
  });
};
pm.render = async function(){
  if(!pm.el) return; let metas = A.metas; try{ metas = await A.store.listMeta(); A.metas = metas; }catch(e){ metas = A.metas; }
  pm.renderList(metas); pm.el.querySelector('#pm-legacy').hidden = !A.legacyPending();
  const foot = pm.el.querySelector('#pm-foot'); let t = metas.length + ' project' + (metas.length === 1 ? '' : 's') + ' in this browser';
  try{ const e = await navigator.storage.estimate(); if(e.quota) t += ' · ' + fmtBytes(e.usage) + ' used of about ' + fmtBytes(e.quota) + ' (browser estimate)'; }catch(e){}
  foot.textContent = t;
};
pm.newProject = function(){
  A.ui.promptText('New project', A.uniqueProjectName('Untitled project'), async v => { const id = await A.createProject(v); if(id){ pm.close(); A.toast('Created "' + A.state.name + '"'); } }, 'Project name');
};

/* ---- Version history UI ---- */
const KIND = {manual:'Checkpoint', auto:'Automatic', recovery:'Recovery', restore:'Before restore'};
A.historyDialog = async function(){
  if(!A.pid) return; await A.flush();
  const body = document.createElement('div'); body.className = 'hist';
  const dlg = A.ui.dialog({title:'Version history', wide:true, body, actions:[{label:'Close'}, {label:'Save checkpoint', primary:true, run:() => { A.checkpointPrompt(() => draw()); return false; }}]});
  const draw = async () => {
    let list = []; try{ list = (await A.store.listRevs(A.pid)).sort((a, b) => b.ts - a.ts); }catch(e){ body.innerHTML = '<p>Version history could not be read from browser storage.</p>'; return; }
    body.innerHTML = '<p class="hist-note">Checkpoints of “<span class="hn"></span>”, kept in this browser only. Restoring never deletes your current version: it is saved as a checkpoint first.</p><div class="hist-cur"><b>Current version</b><span>' + (A.saveStatus === 'saved' ? 'saved ' + A.esc(fmtDate(A.modified)) : A.esc(SAVE_TEXT[A.saveStatus])) + ' · ' + A.countNodes(A.state) + ' layers</span></div><div class="hist-list"></div>';
    body.querySelector('.hn').textContent = A.state.name;
    const hl = body.querySelector('.hist-list');
    if(!list.length) hl.innerHTML = '<div class="pm-empty"><b>No checkpoints yet</b><span>Press Save checkpoint to keep a version you can return to. Automatic ones appear as you work.</span></div>';
    list.forEach(r => {
      const row = document.createElement('div'); row.className = 'hist-row'; row.dataset.rid = r.rid;
      row.innerHTML = '<div class="hist-info"><span class="hist-label"></span><span class="hist-sub">' + A.esc(fmtDate(r.ts)) + ' · ' + r.n + ' layers · ' + (KIND[r.kind] || 'Checkpoint') + '</span></div><div class="hist-act"><button class="btn outline rs">Restore</button><button class="btn outline danger rm" aria-label="Delete this checkpoint">Delete</button></div>';
      row.querySelector('.hist-label').textContent = r.label;
      row.querySelector('.rs').onclick = () => A.restoreRevision(r.rid).then(ok => { if(ok){ dlg.close(); } });
      row.querySelector('.rm').onclick = async () => { try{ await A.store.delRev(r.rid); await A.refreshRefs(); draw(); }catch(e){ A.toast('Could not delete the checkpoint', true); } };
      hl.appendChild(row);
    });
  };
  draw();
};
A.checkpointPrompt = function(done){
  const def = 'Checkpoint ' + new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
  A.ui.promptText('Save checkpoint', def, async v => { const r = await A.saveCheckpoint(v); if(done) done(r); }, 'Checkpoint name');
};
A.saveCheckpoint = async function(label){
  if(!A.pid) return null; const ok = await A.flush(); if(!ok){ A.toast('Save failed, so no checkpoint was created. Nothing was changed.', true); return null; }
  try{ const r = await A.addRevision(A.pid, A.lastSaved, A.cleanName(label, 'Checkpoint'), 'manual'); A.lastRevAt = Date.now(); A.toast(r && r.same ? 'This exact version is already a checkpoint ("' + r.label + '")' : 'Checkpoint saved'); return r; }
  catch(e){ A.toast('Could not save the checkpoint (browser storage ' + (e && e.name === 'QuotaExceededError' ? 'is full' : 'failed') + ').', true); return null; }
};
A.restoreRevision = async function(rid){
  let rev; try{ rev = await A.store.getRev(rid); }catch(e){} if(!rev || rev.pid !== A.pid){ A.toast('That checkpoint could not be read', true); return false; }
  const go = await ask('Restore this version?', 'Restore “' + rev.label + '” from ' + fmtDate(rev.ts) + '? Your current version is saved as a checkpoint first, and you can also press Undo.', 'Restore', false); if(!go) return false;
  if(!(await A.flush())){ A.toast('Save failed, so nothing was restored.', true); return false; }
  let st; try{ st = A.normalizeState(JSON.parse(JSON.stringify(rev.state))); }catch(e){ A.toast('That checkpoint is damaged and was not restored', true); return false; }
  try{ await A.addRevision(A.pid, A.lastSaved, 'Before restoring “' + rev.label + '”', 'restore'); }catch(e){ A.toast('Could not protect the current version, so nothing was restored.', true); return false; }
  const keepName = A.state.name; st.name = st.name || keepName; A.state = st; A.sel = []; A.commit(); A.fit(); A.toast('Restored “' + rev.label + '”'); return true;
};

/* ---- wiring: topbar button, menus, keyboard ---- */
(function(){
  const b = document.createElement('button'); b.className = 'btn icon'; b.id = 'btn-projects'; b.setAttribute('data-tip', 'Projects'); b.setAttribute('aria-label', 'Projects'); b.innerHTML = A.icon('layout');
  const pn = $('#project-name'); pn.parentNode.insertBefore(b, pn); b.onclick = () => pm.open();
})();
A.startImport = async function(file){
  try{ const data = JSON.parse(await file.text()); const id = await A.importProjectData(data); if(id){ pm.close(); A.toast('Imported as "' + A.state.name + '"'); } }
  catch(e){ A.toast('That file is not a valid Pinaxel project JSON. Nothing was changed.', true); }
};


/* ---------- boot ---------- */
(async function boot(){
  A.loadSettings();
  document.body.dataset.theme = A.settings.theme;
  const small = innerWidth <= 980;
  document.body.classList.toggle('lp-open', small ? false : A.settings.lp !== false);
  document.body.classList.toggle('rp-open', small ? false : A.settings.rp !== false);
  A.assets = (await A.idb.all()).map(A.cleanAsset).filter(Boolean); A.assets.forEach(a => A.assetFile(a));
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
  ui.renderTools(); ui.renderInsert();
  await A.bootProjects(buildExample);
  await A.refreshRefs(); A.gcAssets(); ui.renderAssets();
  A.refresh(true); A.applyView();
  const readyFit = () => A.fit(); setTimeout(readyFit, 60);
  if(!A.idb.ok) ui.toast('IndexedDB is unavailable. Uploaded assets will not persist after refresh.', true);
  window.__atelierReady = true;
})();
})();
