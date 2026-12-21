
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const q = (s, el=document) => el.querySelector(s);
  const qa = (s, el=document) => Array.from(el.querySelectorAll(s));
  const fmt = (n) => new Intl.NumberFormat('id-ID').format(n);
  const nowIso = () => new Date().toISOString();
  const todayStr = () => new Date().toISOString().slice(0,10);
  const uid = (p='id') => p + '_' + Math.random().toString(36).slice(2,9);

  const K = {
    users:'fb_users', session:'fb_session', mbg:'fb_mbg', panti:'fb_panti', tps:'fb_tps',
    surplus:'fb_surplus', logs:'fb_logs', notif:'fb_notif', alloc:'fb_alloc'
  };
  const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return def; } };
  let pushTimer;
  const save = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); schedulePush(); };
  const SYNC_KEYS = Object.values(K).filter(k => k !== K.session);

  function stateSnapshot(){
    const state = {};
    SYNC_KEYS.forEach(k => { state[k] = load(k, null); });
    return state;
  }
  async function pushServerState(){
    if (typeof fetch === 'undefined') return;
    try {
      await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: stateSnapshot(), updatedAt: nowIso() }),
      });
    } catch (_) {}
  }
  function schedulePush(){
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushServerState, 500);
  }
  async function pullServerState(){
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const state = data && data.state;
      if (!state) return;
      const serverAt = Date.parse(data.updatedAt || '') || 0;
      const localAt = Number(localStorage.getItem('fb_state_at') || 0);
      if (serverAt && serverAt < localAt) { pushServerState(); return; }
      SYNC_KEYS.forEach(k => { if (state[k] !== undefined) localStorage.setItem(k, JSON.stringify(state[k])); });
      localStorage.setItem('fb_state_at', String(serverAt || Date.now()));
    } catch (_) {}
  }

  const SEED = {
    mbg: [
      { id: 'mbg1', name: 'SPPG Cakung (demo)', lat: -6.1830, lon: 106.9485, area: 'Cakung, Jakarta Timur' },
      { id: 'mbg2', name: 'SPPG Rawamangun (demo)', lat: -6.1955, lon: 106.8865, area: 'Pulo Gadung / Rawamangun, Jakarta Timur' },
      { id: 'mbg3', name: 'SPPG Duren Sawit (demo)', lat: -6.2355, lon: 106.9145, area: 'Duren Sawit, Jakarta Timur' },
      { id: 'mbg4', name: 'SPPG Makasar (demo)', lat: -6.2645, lon: 106.8805, area: 'Makasar / Halim, Jakarta Timur' },
    ],
    panti: [
      { id: 'p1', name: 'Panti Istana Yatim YDKJT (Cakung)', lat: -6.176129, lon: 106.962438, capacity: 120, need: 60, area: 'Jl. Tambun Rengas, Cakung Timur (Jakarta Timur)' },
      { id: 'p2', name: 'Panti Yatim & Dhuafa Mizan Amanah (Pondok Bambu)', lat: -6.23770, lon: 106.90516, capacity: 80, need: 50, area: 'Pondok Bambu, Duren Sawit (Jakarta Timur)' },
      { id: 'p3', name: 'PYI Yatim & Zakat Cab. Kebon Pala Halim', lat: -6.26690, lon: 106.88282, capacity: 100, need: 80, area: 'Kebon Pala, Makasar (Jakarta Timur)' },
      { id: 'p4', name: 'Panti Yatim Indonesia Cab. Rawamangun', lat: -6.19289, lon: 106.88584, capacity: 60, need: 40, area: 'Rawamangun, Pulo Gadung (Jakarta Timur)' },
      { id: 'p5', name: 'Panti Yatim Indonesia Cab. Duren Sawit', lat: -6.23430, lon: 106.91630, capacity: 150, need: 70, area: 'Duren Sawit (Jakarta Timur)' },
    ],
    tps: [
      { id: 't1', name: 'TPS Cakung (contoh)',      lat: -6.1835, lon: 106.9475, area: 'Cakung, Jakarta Timur' },
      { id: 't2', name: 'TPS Matraman (contoh)',    lat: -6.2035, lon: 106.8645, area: 'Matraman, Jakarta Timur' },
      { id: 't3', name: 'TPS Duren Sawit (contoh)', lat: -6.2360, lon: 106.9190, area: 'Duren Sawit, Jakarta Timur' },
    ],
    users: [
      { id: 'u_admin', name: 'Administrator', username: 'admin', password: '123456', role: 'admin', status:'active' },
      { id: 'u_donor', name: 'Donor Demo', username: 'donor', password: 'donor123', role: 'donor', status:'active' },
      { id: 'u_penerima', name: 'Penerima Demo (Panti YDKJT)', username: 'penerima', password: 'penerima123', role: 'penerima', status:'active', penerimaId:'p1' },
      { id: 'u_kurir', name: 'Kurir Demo', username: 'kurir', password: 'kurir123', role: 'kurir', status:'active' },
    ],
  };

  function ensureSeed() {
    const mbg = load(K.mbg, null);
    if (!mbg || mbg.some(m => /Hotel|Restoran|Supermarket|Retail/i.test(m.name||''))) save(K.mbg, SEED.mbg);
    if (!localStorage.getItem(K.panti)) save(K.panti, SEED.panti);
    if (!localStorage.getItem(K.tps)) save(K.tps, SEED.tps);
    if (!localStorage.getItem(K.surplus)) save(K.surplus, []);
    if (!localStorage.getItem(K.logs)) save(K.logs, []);
    if (!localStorage.getItem(K.notif)) save(K.notif, []);
    if (!localStorage.getItem(K.alloc)) save(K.alloc, []);
    // merge seed users (keep existing but ensure demo accounts exist)
    const users = load(K.users, []);
    SEED.users.forEach(su => { if (!users.find(u=>u.username===su.username)) users.push(su); });
    if (!users.length) save(K.users, SEED.users); else save(K.users, users);
  }

  function toast(msg, kind='ok') {
    const t = $('toast'); if (!t) return;
    t.textContent = msg; t.className = 'toast ' + (kind==='err'?'toast-err':'toast-ok');
    t.classList.remove('hidden'); clearTimeout(t._timer); t._timer = setTimeout(()=>t.classList.add('hidden'), 2600);
  }
  function fmtTime(iso){ try { return new Date(iso).toLocaleString('id-ID'); } catch { return iso; } }
  function esc(s){ return String(s??'').replace(/[&<>"']/g, m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m])); }

  // ---------- AUTH ----------
  function getSession(){ return load(K.session, null); }
  function setSession(u){ save(K.session, {id:u.id,name:u.name,username:u.username,role:u.role,penerimaId:u.penerimaId||null}); }
  function clearSession(){ localStorage.removeItem(K.session); }

  function showAuth(){ $('authPage').classList.remove('hidden'); $('appPage').classList.add('hidden'); }
  function showApp(startPage){
    const s = getSession(); if(!s){ showAuth(); return; }
    $('authPage').classList.add('hidden'); $('appPage').classList.remove('hidden');
    $('userName').textContent = s.name;
    $('userRole').textContent = roleLabel(s.role);
    const av = (s.name||'U').trim().charAt(0).toUpperCase();
    $('userAvatar').textContent = av; const ta=$('topAvatar'); if(ta) ta.textContent=av;
    buildNav(s.role);
    setDefaultTimes();
    renderAll();
    renderNotifBadge();
    navigate(startPage || defaultPage(s.role));
    startClock();
  }

  function roleLabel(r){ return ({admin:'Admin', donor:'Donor', penerima:'Penerima', kurir:'Kurir'})[r] || r; }
  function defaultPage(role){ return ({admin:'beranda', donor:'donor', penerima:'penerima', kurir:'kurir'})[role] || 'beranda'; }

  const NAV = {
    admin: [
      ['beranda','Beranda','home'], ['gis','Peta GIS','map'], ['users','Pengguna','users'],
      ['matching','AI Matching','cpu'], ['panti','Penerima','home2'], ['tps','TPS','trash'],
      ['dashboard','Riwayat Log','log'], ['notif','Notifikasi','bell'], ['akun','Ganti Sandi','key']
    ],
    donor: [
      ['beranda','Beranda','home'], ['donor','Catat Surplus','plus'], ['donor-matches','Alokasi Saya','route'],
      ['gis','Peta GIS','map'], ['notif','Notifikasi','bell'], ['akun','Ganti Sandi','key']
    ],
    penerima: [
      ['beranda','Beranda','home'], ['penerima','Profil & OTP','user'], ['gis','Peta GIS','map'],
      ['notif','Notifikasi','bell'], ['akun','Ganti Sandi','key']
    ],
    kurir: [
      ['beranda','Beranda','home'], ['kurir','Tugas Kurir','truck'], ['gis','Peta GIS','map'],
      ['notif','Notifikasi','bell'], ['akun','Ganti Sandi','key']
    ],
  };
  const ICONS = {
    home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    map:'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    route:'<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h4a4 4 0 0 1 0 8H8a4 4 0 0 0 0 8h8"/>',
    cpu:'<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
    home2:'<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
    trash:'<path d="M4 7h16M9 7V5h6v2M7 7l1 12h8l1-12"/>',
    log:'<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"/>',
    bell:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7M13.7 21a2 2 0 0 1-3.4 0"/>',
    key:'<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 15a1 1 0 0 0 .2 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1 1 0 0 0-1.8.2 1 1 0 0 0-.2.6V21a2 2 0 0 1-4 0v-.1a1 1 0 0 0-1.8-.2 1 1 0 0 0-1.8-.2l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1 1 0 0 0-.2-1.8 1 1 0 0 0-.6-.2H3a2 2 0 0 1 0-4h.1a1 1 0 0 0 .2-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1 1 0 0 0 1.8-.2 1 1 0 0 0 .2-.6V3a2 2 0 0 1 4 0v.1a1 1 0 0 0 1.8.2 1 1 0 0 0 1.8.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1 1 0 0 0 .2 1.8 1 1 0 0 0 .6.2H21a2 2 0 0 1 0 4h-.1a1 1 0 0 0-.6.2Z"/>',
    users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    truck:'<path d="M3 7h11v8H3zM14 10h4l3 3v2h-7v-5z"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="17.5" cy="18" r="1.5"/>',
  };
  function icon(name){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${ICONS[name]||ICONS.home}</svg>`; }

  function buildNav(role){
    const items = NAV[role] || NAV.admin;
    const nav = $('mainNav'); nav.innerHTML = items.map(([id,label,ic]) =>
      `<button class="nav-item" data-page="${id}">${icon(ic)}<span>${label}</span>${id==='notif'?'<span class="nav-badge" id="notifBadge" style="display:none">0</span>':''}</button>`).join('');
    // bottom nav (max 5)
    const bottom = $('bottomnav');
    const pick = items.filter(([id])=>['beranda','gis','donor','matching','dashboard','kurir','penerima','notif'].includes(id)).slice(0,5);
    bottom.innerHTML = pick.map(([id,label,ic])=>`<button class="bottomnav-item" data-page="${id}">${icon(ic)}<span>${label.split(' ')[0]}</span></button>`).join('');
    bindNav();
  }

  // ---------- NAV ----------
  const TITLES = { beranda:'Beranda', gis:'Peta GIS', donor:'Catat Surplus Makanan', 'donor-matches':'Alokasi / Routing Saya', matching:'AI Matching', penerima:'Profil & Konfirmasi OTP', kurir:'Tugas Kurir', panti:'Data Penerima (Panti)', tps:'Data TPS', users:'Pengguna & Verifikasi', dashboard:'Riwayat & Log Distribusi', notif:'Notifikasi', akun:'Ganti Kata Sandi' };
  function openSidebar(){ document.body.classList.add('sb-open'); }
  function closeSidebar(){ document.body.classList.remove('sb-open'); }
  function navigate(page){
    qa('.page').forEach(p=>p.classList.toggle('hidden', p.id !== `page-${page}`));
    qa('.nav-item[data-page]').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
    qa('.bottomnav-item[data-page]').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
    $('pageTitle').textContent = TITLES[page] || page;
    closeSidebar();
    if(page==='gis') renderMap();
    if(page==='dashboard') { renderDashboard(); renderLogs(); }
    if(page==='donor') { renderMbgSelect(); renderSurplusTable(); }
    if(page==='donor-matches') renderMyAlloc();
    if(page==='matching') { renderMbgSelect(); refreshMatchSelect(); }
    if(page==='penerima') renderPenerimaPage();
    if(page==='kurir') renderKurir();
    if(page==='panti') renderPanti();
    if(page==='tps') renderTps();
    if(page==='users') renderUsers();
    if(page==='notif') renderNotif();
  }
  function bindNav(){
    qa('.nav-item[data-page]').forEach(btn=>btn.addEventListener('click', ()=>navigate(btn.dataset.page)));
    qa('.bottomnav-item[data-page]').forEach(btn=>btn.addEventListener('click', ()=>navigate(btn.dataset.page)));
    $('goDonor')?.addEventListener('click', ()=>navigate('donor'));
    $('goDash')?.addEventListener('click', ()=>navigate('dashboard'));
    qa('[data-goto]').forEach(b=>b.addEventListener('click', ()=>navigate(b.dataset.goto)));
    $('menuToggle')?.addEventListener('click', ()=>document.body.classList.contains('sb-open')?closeSidebar():openSidebar());
    $('sidebarOverlay')?.addEventListener('click', closeSidebar);
  }

  function bindAuth(){
    $('tabLogin').addEventListener('click', ()=>switchAuthTab('login'));
    $('tabRegister').addEventListener('click', ()=>switchAuthTab('register'));
    $('loginForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const username=$('loginUsername').value.trim();
      const password=$('loginPassword').value;
      const users=load(K.users,[]);
      const u=users.find(x=>x.username.toLowerCase()===username.toLowerCase() && x.password===password);
      const err=$('loginError');
      if(!u){ err.textContent='Username atau password salah.'; return; }
      if(u.status==='pending'){ err.textContent='Akun menunggu verifikasi admin.'; return; }
      err.textContent=''; setSession(u); showApp(); toast('Selamat datang, '+u.name+'!');
    });
    $('registerForm').addEventListener('submit', (e)=>{
      e.preventDefault();
      const name=$('regName').value.trim();
      const username=$('regUsername').value.trim();
      const password=$('regPassword').value;
      const role=$('regRole').value;
      const err=$('registerError'); const ok=$('registerSuccess'); err.textContent=''; ok.textContent='';
      if(/\s/.test(username)){ err.textContent='Username tidak boleh mengandung spasi.'; return; }
      if(password.length<6){ err.textContent='Password minimal 6 karakter.'; return; }
      const users=load(K.users,[]);
      if(users.find(x=>x.username.toLowerCase()===username.toLowerCase())){ err.textContent='Username sudah dipakai.'; return; }
      const nu={id:uid('u'), name, username, password, role, status: role==='admin'?'active':'pending'};
      // if penerima, create panti profile placeholder
      if(role==='penerima'){ const p={id:uid('p'), name, area:'Jakarta', capacity:50, need:30, lat:-6.2, lon:106.84}; const ps=load(K.panti,[]); ps.push(p); save(K.panti,ps); nu.penerimaId=p.id; }
      users.push(nu); save(K.users,users);
      ok.textContent = role==='admin' ? 'Akun admin dibuat. Silakan masuk.' : 'Pendaftaran berhasil. Menunggu verifikasi admin, lalu bisa masuk.';
      $('registerForm').reset();
      setTimeout(()=>{ switchAuthTab('login'); $('loginUsername').value=username; ok.textContent=''; }, 1200);
    });
    $('btnLogout')?.addEventListener('click', ()=>{ clearSession(); showAuth(); toast('Anda telah keluar.'); });
    $('btnLogoutIcon')?.addEventListener('click', ()=>{ clearSession(); showAuth(); toast('Anda telah keluar.'); });
  }
  function switchAuthTab(which){
    const isLogin = which==='login';
    $('tabLogin').classList.toggle('active', isLogin);
    $('tabRegister').classList.toggle('active', !isLogin);
    $('loginForm').classList.toggle('hidden', !isLogin);
    $('registerForm').classList.toggle('hidden', isLogin);
    $('loginError').textContent=''; $('registerError').textContent=''; $('registerSuccess').textContent='';
  }

  // ---------- DATA / HELPERS ----------
  function haversineKm(lat1,lon1,lat2,lon2){
    const R=6371; const toRad=x=>x*Math.PI/180;
    const dLat=toRad(lat2-lat1), dLon=toRad(lon2-lon1);
    const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
    return R*2*Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  }
  function nearestTps(lat,lon){
    const tps=load(K.tps,[]); if(!tps.length) return null;
    return tps.map(t=>({...t, dist:haversineKm(lat,lon,t.lat,t.lon)})).sort((a,b)=>a.dist-b.dist)[0];
  }
  function addLog(entry){ const logs=load(K.logs,[]); logs.unshift({id:uid('log'), time:nowIso(), ...entry}); save(K.logs,logs); }
  function pushNotif(text, tone='info', toRole=null, toUser=null){
    const list=load(K.notif,[]);
    list.unshift({id:uid('n'), time:nowIso(), text, tone, read:false, toRole, toUser});
    save(K.notif, list.slice(0,80)); renderNotifBadge();
  }
  function renderNotifBadge(){
    const s=getSession(); if(!s) return;
    const n=load(K.notif,[]).filter(x=>!x.read && (!x.toRole || x.toRole===s.role) && (!x.toUser || x.toUser===s.id)).length;
    const b=$('notifBadge'); if(b){ b.style.display=n?'':'none'; b.textContent=String(n); }
  }
  function renderNotif(){
    const s=getSession(); const list=load(K.notif,[]).filter(x=>!x || (!x.toRole || x.toRole===s.role) && (!x.toUser || x.toUser===s.id));
    const box=$('notifList'); if(!box) return;
    if(!list.length){ box.innerHTML='<div class="empty-row" style="padding:18px">Belum ada notifikasi.</div>'; return; }
    box.innerHTML=list.map(n=>`<div class="notif-item ${n.read?'is-read':''}"><div class="notif-dot ${n.tone==='ok'?'dot-green':n.tone==='err'?'dot-red':'dot-blue'}"></div><div class="notif-body"><div class="notif-text">${esc(n.text)}</div><div class="notif-time">${fmtTime(n.time)}</div></div></div>`).join('');
  }
  function fmtTime(iso){ try { return new Date(iso).toLocaleString('id-ID'); } catch { return iso; } }

  // ---------- SURPLUS / KELAYAKAN ----------
  function addSurplus(data){
    const mbg = load(K.mbg,[]).find(m=>m.id===data.mbgId);
    if(!mbg){ toast('Sumber donor tidak ditemukan.','err'); return; }
    const s = getSession();
    const expiryTs = new Date(data.expiry).getTime();
    const isExpired = !expiryTs || expiryTs <= Date.now();
    const layak = data.condition === 'LAYAK' && !isExpired;
    const item = {
      id: uid('s'), food:data.food, portions:Number(data.portions), jenis:data.jenis||'makanan_matang',
      produced:data.produced, expiry:data.expiry, condition:data.condition, note:data.note||'',
      donorId: s?.id || null, donorUser: s?.username||'', mbgId:mbg.id, mbgName:mbg.name, lat:mbg.lat, lon:mbg.lon,
      status: layak ? 'READY_TO_MATCH' : 'DISPOSED_TO_TPS', createdAt: nowIso()
    };
    const list=load(K.surplus,[]); list.unshift(item); save(K.surplus,list);

    if(!layak){
      const tps = nearestTps(mbg.lat, mbg.lon);
      const reason = isExpired ? 'Kedaluwarsa' : 'Tidak layak konsumsi';
      addLog({food:item.food, portions:item.portions, mbgName:mbg.name, destType:'TPS', destName:tps?tps.name:'TPS', distanceKm:tps?haversineKm(mbg.lat,mbg.lon,tps.lat,tps.lon):null, status:'DISPOSED_TO_TPS', reason, surplusId:item.id});
      pushNotif(`Surplus ${item.food} (${item.portions} porsi) tidak layak ? ${tps?tps.name:'TPS'} (DISPOSED_TO_TPS).`,'err');
      toast(`Tidak layak (${reason}). Dialihkan ke TPS terdekat.`,'warn');
    } else {
      pushNotif(`Surplus ${item.food} (${item.portions} porsi) layak (READY_TO_MATCH).`,'ok','admin');
      toast('Surplus layak disimpan (READY_TO_MATCH). Lanjutkan ke AI Matching.','ok');
    }
    renderAll();
  }

  // ---------- AI MATCHING + ALOKASI + OTP (EcoMatch-like) ----------
  function scoreRecipients(surplus){
    const panti=load(K.panti,[]);
    const now=Date.now();
    const expMs=new Date(surplus.expiry).getTime();
    const hoursLeft=Math.max(0,(expMs-now)/3600000);
    let expiryScore; if(hoursLeft<=1) expiryScore=100; else if(hoursLeft>=24) expiryScore=20; else expiryScore=100-((hoursLeft-1)/23)*80;
    const rows=panti.map(p=>{ const dist=haversineKm(surplus.lat,surplus.lon,p.lat,p.lon); return {p,dist}; });
    const maxDist=Math.max(...rows.map(r=>r.dist),1);
    return rows.map(r=>{ const p=r.p, dist=r.dist;
      const distScore=100*(1-(dist/(maxDist*1.2)));
      const needRatio=Math.min(1,surplus.portions/Math.max(1,p.need));
      const needScore=needRatio*100;
      const capRatio=Math.min(1,surplus.portions/Math.max(1,p.capacity));
      const capScore=p.capacity>=surplus.portions?(60+capRatio*40):(capRatio*50);
      const total=(expiryScore*0.35)+(distScore*0.30)+(needScore*0.20)+(capScore*0.15);
      return {pantiId:p.id,name:p.name,area:p.area,lat:p.lat,lon:p.lon,distanceKm:dist,expiryHours:hoursLeft,expiryScore:+expiryScore.toFixed(1),distScore:+distScore.toFixed(1),need:p.need,needScore:+needScore.toFixed(1),capacity:p.capacity,capScore:+capScore.toFixed(1),total:+total.toFixed(2)};
    }).sort((a,b)=>b.total-a.total);
  }

  function pickCourier(){ const users=load(K.users,[]); return users.find(u=>u.role==='kurir' && u.status==='active') || null; }

  function runMatching(surplusId){
    const list=load(K.surplus,[]); const item=list.find(s=>s.id===surplusId);
    if(!item){ toast('Data surplus tidak ditemukan.','err'); return null; }
    if(item.status!=='READY_TO_MATCH'){ toast('Surplus ini sudah diproses / tidak layak.','err'); return null; }
    if(new Date(item.expiry).getTime() <= Date.now()){
      item.status='DISPOSED_TO_TPS'; save(K.surplus,list);
      const tps=nearestTps(item.lat,item.lon);
      addLog({food:item.food, portions:item.portions, mbgName:item.mbgName, destType:'TPS', destName:tps?tps.name:'TPS', distanceKm:tps?haversineKm(item.lat,item.lon,tps.lat,tps.lon):null, status:'DISPOSED_TO_TPS', reason:'Kedaluwarsa saat diproses', surplusId:item.id});
      pushNotif(`Surplus ${item.food} kedaluwarsa ? TPS.`,'err'); renderAll(); toast('Surplus kedaluwarsa, dialihkan ke TPS.','err'); return null;
    }
    const ranked=scoreRecipients(item); if(!ranked.length){ toast('Belum ada data panti.','err'); return null; }
    const top3=ranked.slice(0,3); const best=top3[0];
    const courier = pickCourier();
    const otp = String(Math.floor(100000 + Math.random()*900000));
    const alloc = { id:uid('a'), surplusId:item.id, food:item.food, portions:item.portions, donorName:item.mbgName, donorLat:item.lat, donorLon:item.lon,
      pantiId:best.pantiId, pantiName:best.name, pantiLat:best.lat, pantiLon:best.lon, distanceKm:+best.distanceKm.toFixed(2), score:best.total,
      courierId:courier?.id||null, courierName:courier?.name||'-', status:'dialokasikan', otp, createdAt:nowIso() };
    const allocs=load(K.alloc,[]); allocs.unshift(alloc); save(K.alloc,allocs);

    item.status='MATCHED'; item.matchedTo=best.name; item.matchScore=best.total; item.allocId=alloc.id; save(K.surplus,list);
    addLog({food:item.food, portions:item.portions, mbgName:item.mbgName, destType:'PANTI', destName:best.name, distanceKm:best.distanceKm, status:'DELIVERED', reason:`AI match skor ${best.total} (kurir: ${alloc.courierName})`, surplusId:item.id});
    pushNotif(`AI Matching: ${item.food} ? ${best.name} (skor ${best.total}). Kurir: ${alloc.courierName}.`,'ok','admin');
    pushNotif(`Alokasi baru: ${item.food} untuk ${best.name}.`,'ok','penerima');
    if(courier) pushNotif(`Tugas baru: antar ${item.food} ke ${best.name}.`,'ok',null,courier.id);
    renderAll(); return {item, top3, best, alloc};
  }

  // ---------- RENDER ----------
  function renderStats(){
    const surplus=load(K.surplus,[]); const logs=load(K.logs,[]);
    const tersalur = logs.filter(l=>l.status==='DELIVERED').reduce((a,b)=>a+Number(b.portions||0),0);
    const keTps = logs.filter(l=>l.status==='DISPOSED_TO_TPS').reduce((a,b)=>a+Number(b.portions||0),0);
    const set=(id,val)=>{ const el=$(id); if(el) el.textContent=fmt(val); };
    set('statLayak', tersalur); set('statTps', keTps);
    set('statPanti', load(K.panti,[]).length); set('statTotal', surplus.length);
    // recent
    const recent = logs.slice(0,5);
    const rb=$('recentBody');
    if(rb) rb.innerHTML = recent.length ? recent.map(l=>`<tr><td>${fmtTime(l.time)}</td><td>${esc(l.food)}</td><td>${l.portions}</td><td>${esc(l.destName||'-')}</td><td><span class="badge ${l.status==='DELIVERED'?'badge-green':'badge-red'}">${esc(l.status)}</span></td></tr>`).join('') : '<tr><td colspan="5" class="empty-row">Belum ada aktivitas.</td></tr>';
    // aside
    const am=$('asideMbg'); if(am) am.textContent=load(K.mbg,[]).length;
    const ap=$('asidePanti'); if(ap) ap.textContent=load(K.panti,[]).length;
    const at=$('asideTps'); if(at) at.textContent=load(K.tps,[]).length;
  }
  function renderDashboard(){ renderStats(); }
  function renderLogs(){
    const logs=load(K.logs,[]); const b=$('logsBody'); if(!b) return;
    b.innerHTML = logs.length ? logs.map(l=>`<tr><td>${fmtTime(l.time)}</td><td>${esc(l.food)}</td><td>${l.portions}</td><td>${esc(l.mbgName||'-')}</td><td>${esc(l.destName||'-')}</td><td>${l.distanceKm?Number(l.distanceKm).toFixed(2)+' km':'-'}</td><td><span class="badge ${l.status==='DELIVERED'?'badge-green':'badge-red'}">${esc(l.status)}</span></td></tr>`).join('') : '<tr><td colspan="7" class="empty-row">Belum ada data.</td></tr>';
  }

  function renderMbgSelect(){
    const sel=$('fMbg'); if(!sel) return;
    const mbg=load(K.mbg,[]); sel.innerHTML = mbg.map(m=>`<option value="${m.id}">${esc(m.name)} ? ${esc(m.area||'')}</option>`).join('');
  }
  function renderSurplusTable(){
    const b=$('surplusBody'); if(!b) return;
    const list=load(K.surplus,[]);
    b.innerHTML = list.length ? list.map(s=>`<tr><td>${esc(s.food)}</td><td>${esc(s.mbgName)}</td><td>${s.portions}</td><td>${fmtTime(s.expiry)}</td><td><span class="badge ${s.status==='READY_TO_MATCH'?'badge-amber':s.status==='MATCHED'?'badge-green':'badge-red'}">${esc(s.status)}</span></td><td>${s.status==='READY_TO_MATCH'?`<button class="btn btn-ghost btn-sm" data-match="${s.id}">Proses</button>`:''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty-row">Belum ada data surplus.</td></tr>';
    qa('[data-match]').forEach(btn=>btn.addEventListener('click', ()=>{ navigate('matching'); setTimeout(()=>{ const sel=$('matchSurplus'); if(sel){ sel.value=btn.dataset.match; } },100); }));
  }

  function refreshMatchSelect(){
    const sel=$('matchSurplus'); if(!sel) return;
    const list=load(K.surplus,[]).filter(s=>s.status==='READY_TO_MATCH');
    sel.innerHTML = list.length ? list.map(s=>`<option value="${s.id}">${esc(s.food)} ? ${s.portions} porsi (${esc(s.mbgName)}) exp ${fmtTime(s.expiry)}</option>`).join('') : '<option value="">(Tidak ada surplus layak)</option>';
  }
  function runMatchingHandler(){
    const id=$('matchSurplus')?.value; if(!id){ toast('Pilih surplus layak dulu.','err'); return; }
    const res=runMatching(id); if(!res) return;
    const {best, top3, alloc} = res;
    $('matchResult').className='match-result';
    $('matchResult').innerHTML = `<div><strong>Keputusan:</strong> ${esc(res.item.food)} (${res.item.portions} porsi) &rarr; <strong>${esc(best.name)}</strong> (${best.distanceKm.toFixed(2)} km, skor ${best.total}).</div><div style="margin-top:6px;color:#587466">Kurir: <strong>${esc(alloc.courierName)}</strong> &middot; Status: dialokasikan &middot; OTP (untuk penerima): <strong>${alloc.otp}</strong></div>`;
    const body=$('matchTableBody');
    body.innerHTML = top3.map((r,i)=>`<tr class="${i===0?'row-best':''}"><td>${i+1}</td><td>${esc(r.name)}</td><td>${r.distanceKm.toFixed(2)} km</td><td>${r.expiryHours.toFixed(1)} jam</td><td>${r.need}</td><td>${r.capacity}</td><td><strong>${r.total}</strong></td></tr>`).join('');
    refreshMatchSelect(); renderAll(); toast('AI Matching selesai. Alokasi dibuat.','ok');
  }

  function renderMyAlloc(){
    const s=getSession(); const allocs=load(K.alloc,[]).filter(a=>{ const sur=load(K.surplus,[]).find(x=>x.id===a.surplusId); return sur && sur.donorId===s?.id; });
    const b=$('myAllocBody'); if(!b) return;
    b.innerHTML = allocs.length ? allocs.map(a=>`<tr><td>${fmtTime(a.createdAt)}</td><td>${esc(a.food)}</td><td>${a.portions}</td><td>${esc(a.pantiName)}</td><td>${esc(a.courierName||'-')}</td><td><span class="badge ${a.status==='selesai'?'badge-green':a.status==='dikirim'?'badge-amber':'badge-blue'}">${esc(a.status)}</span></td></tr>`).join('') : '<tr><td colspan="6" class="empty-row">Belum ada alokasi.</td></tr>';
  }

  // ---------- PENERIMA (profil + OTP) ----------
  function renderPenerimaPage(){
    const s=getSession(); const panti=load(K.panti,[]);
    const mine = panti.find(p=>p.id===s?.penerimaId) || panti[0];
    if(mine){
      $('pNama').value=mine.name||''; $('pJenis').value=mine.jenis||'panti_asuhan';
      $('pKap').value=mine.capacity||0; $('pNeed').value=mine.need||0;
      $('pLat').value=mine.lat; $('pLon').value=mine.lon;
    }
    const allocs=load(K.alloc,[]).filter(a=>a.pantiId===(mine?.id));
    const b=$('penerimaAllocBody');
    b.innerHTML = allocs.length ? allocs.map(a=>`<tr>
      <td>${esc(a.food)}</td><td>${a.portions}</td><td>${esc(a.donorName)}</td><td>${esc(a.courierName||'-')}</td>
      <td><span class="badge ${a.status==='selesai'?'badge-green':a.status==='dikirim'?'badge-amber':'badge-blue'}">${esc(a.status)}</span></td>
      <td>${a.status!=='selesai'?`<span class="muted">OTP: </span><strong>${a.otp}</strong>`:'-'}</td>
      <td>${a.status==='dikirim'?`<button class="btn btn-primary btn-sm" data-confirm-otp="${a.id}">Konfirmasi OTP</button>`: a.status==='selesai'?'Selesai':'Menunggu kurir'}</td>
    </tr>`).join('') : '<tr><td colspan="7" class="empty-row">Belum ada alokasi masuk.</td></tr>';
    qa('[data-confirm-otp]').forEach(btn=>btn.addEventListener('click', ()=>{
      const id=btn.dataset.confirmOtp; const code=prompt('Masukkan kode OTP dari kurir:');
      const allocs=load(K.alloc,[]); const a=allocs.find(x=>x.id===id); if(!a) return;
      if(code && code.trim()===String(a.otp)){
        a.status='selesai'; a.completedAt=nowIso(); save(K.alloc,allocs);
        addLog({food:a.food, portions:a.portions, mbgName:a.donorName, destType:'PANTI', destName:a.pantiName, distanceKm:a.distanceKm, status:'DELIVERED', reason:'Dikonfirmasi OTP oleh penerima', surplusId:a.surplusId});
        pushNotif(`Penerima ${a.pantiName} mengonfirmasi OTP. Penyaluran selesai.`,'ok','admin');
        pushNotif(`Terima kasih! Penyaluran ${a.food} telah dikonfirmasi (OTP).`,'ok','penerima');
        toast('OTP benar. Penyaluran selesai.','ok'); renderAll(); renderPenerimaPage();
      } else { toast('OTP salah.','err'); }
    }));
  }

  // ---------- KURIR ----------
  function renderKurir(){
    const s=getSession(); const allocs=load(K.alloc,[]).filter(a=>a.courierId===s?.id || !a.courierId);
    const b=$('kurirBody'); if(!b) return;
    b.innerHTML = allocs.length ? allocs.map(a=>{
      let aksi='';
      if(a.status==='dialokasikan') aksi=`<button class="btn btn-outline btn-sm" data-pick="${a.id}">Ambil / Jemput</button>`;
      else if(a.status==='dijemput') aksi=`<button class="btn btn-primary btn-sm" data-deliver="${a.id}">Tandai Dikirim</button>`;
      else if(a.status==='dikirim') aksi=`<span class="muted">Menunggu OTP penerima</span>`;
      else aksi='Selesai';
      return `<tr><td>${esc(a.food)}</td><td>${a.portions}</td><td>${esc(a.donorName)}</td><td>${esc(a.pantiName)}</td><td>${Number(a.distanceKm||0).toFixed(2)} km</td><td><span class="badge ${a.status==='selesai'?'badge-green':a.status==='dikirim'?'badge-amber':'badge-blue'}">${esc(a.status)}</span></td><td>${aksi}</td></tr>`;
    }).join('') : '<tr><td colspan="7" class="empty-row">Belum ada tugas kurir.</td></tr>';
    qa('[data-pick]').forEach(btn=>btn.addEventListener('click',()=>{ const allocs=load(K.alloc,[]); const a=allocs.find(x=>x.id===btn.dataset.pick); if(!a) return; a.status='dijemput'; a.courierId=getSession()?.id; a.courierName=getSession()?.name; save(K.alloc,allocs); pushNotif(`Kurir menjemput ${a.food} untuk ${a.pantiName}.`,'info','admin'); toast('Status: dijemput.','ok'); renderKurir(); }));
    qa('[data-deliver]').forEach(btn=>btn.addEventListener('click',()=>{ const allocs=load(K.alloc,[]); const a=allocs.find(x=>x.id===btn.dataset.deliver); if(!a) return; a.status='dikirim'; save(K.alloc,allocs); pushNotif(`Kurir mengantar ${a.food} ke ${a.pantiName}. Minta OTP penerima.`,'info','penerima'); toast('Status: dikirim. Minta penerima konfirmasi OTP.','ok'); renderKurir(); }));
  }

  // ---------- ADMIN: USERS, PANTI, TPS ----------
  function renderUsers(){
    const b=$('usersBody'); if(!b) return;
    const users=load(K.users,[]);
    b.innerHTML = users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${esc(roleLabel(u.role))}</td><td><span class="badge ${u.status==='active'?'badge-green':'badge-amber'}">${esc(u.status||'active')}</span></td><td>${u.status!=='active'?`<button class="btn btn-primary btn-sm" data-verify="${u.id}">Verifikasi</button>`:''}</td></tr>`).join('');
    qa('[data-verify]').forEach(btn=>btn.addEventListener('click',()=>{ const users=load(K.users,[]); const u=users.find(x=>x.id===btn.dataset.verify); if(!u) return; u.status='active'; save(K.users,users); pushNotif(`Akun ${u.name} (${roleLabel(u.role)}) diverifikasi admin.`,'ok'); toast('Pengguna diverifikasi.','ok'); renderUsers(); }));
  }

  function renderPanti(){
    const b=$('pantiBody'); if(!b) return;
    const list=load(K.panti,[]);
    b.innerHTML = list.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.area||'-')}</td><td>${p.capacity}</td><td>${p.need}</td><td>${p.lat}, ${p.lon}</td><td><button class="btn btn-ghost btn-sm" data-del-panti="${p.id}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty-row">Belum ada data.</td></tr>';
    qa('[data-del-panti]').forEach(btn=>btn.addEventListener('click',()=>{ save(K.panti, load(K.panti,[]).filter(x=>x.id!==btn.dataset.delPanti)); renderPanti(); renderStats(); }));
  }
  function renderTps(){
    const b=$('tpsBody'); if(!b) return;
    const list=load(K.tps,[]);
    b.innerHTML = list.map(t=>`<tr><td>${esc(t.name)}</td><td>${esc(t.area||'-')}</td><td>${t.lat}, ${t.lon}</td><td><button class="btn btn-ghost btn-sm" data-del-tps="${t.id}">Hapus</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty-row">Belum ada data.</td></tr>';
    qa('[data-del-tps]').forEach(btn=>btn.addEventListener('click',()=>{ save(K.tps, load(K.tps,[]).filter(x=>x.id!==btn.dataset.delTps)); renderTps(); renderStats(); }));
  }

  // ---------- MAP ----------
  let map, layerGroup;
  function initMap(){
    const el=$('map'); if(!el || typeof L==='undefined') return;
    if(map){ setTimeout(()=>map.invalidateSize(),100); return; }
    map = L.map(el).setView([-6.21,106.87], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; OpenStreetMap'}).addTo(map);
    layerGroup = L.layerGroup().addTo(map);
    renderMarkers();
  }
  function markerIcon(kind){
    const color = kind==='panti' ? '#20a86d' : kind==='tps' ? '#e05a47' : '#2f80ed';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="42" viewBox="0 0 30 42"><path d="M15 1C7.82 1 2 6.82 2 14c0 9.75 13 27 13 27s13-17.25 13-27C28 6.82 22.18 1 15 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14" r="5.5" fill="#fff"/></svg>`;
    return L.divIcon({className:'', html:svg, iconSize:[30,42], iconAnchor:[15,42], popupAnchor:[0,-36]});
  }
  function renderMarkers(){
    if(!map || !layerGroup) return; layerGroup.clearLayers();
    const bounds=[];
    load(K.mbg,[]).forEach(m=>{ const mk=L.marker([m.lat,m.lon],{icon:markerIcon('mbg')}).bindPopup(`<strong>Donor</strong><br>${esc(m.name)}<br><span style="color:#6b7f76">${esc(m.area||'')}</span>`); mk.addTo(layerGroup); bounds.push([m.lat,m.lon]); });
    load(K.panti,[]).forEach(p=>{ const mk=L.marker([p.lat,p.lon],{icon:markerIcon('panti')}).bindPopup(`<strong>Penerima</strong><br>${esc(p.name)}<br>Butuh: ${p.need} &middot; Kap: ${p.capacity}<br><span style="color:#6b7f76">${esc(p.area||'')}</span>`); mk.addTo(layerGroup); bounds.push([p.lat,p.lon]); });
    load(K.tps,[]).forEach(t=>{ const mk=L.marker([t.lat,t.lon],{icon:markerIcon('tps')}).bindPopup(`<strong>TPS</strong><br>${esc(t.name)}<br><span style="color:#6b7f76">${esc(t.area||'')}</span>`); mk.addTo(layerGroup); bounds.push([t.lat,t.lon]); });
    if(bounds.length) map.fitBounds(bounds,{padding:[30,30], maxZoom:13});
  }
  function renderMap(){ initMap(); renderMarkers(); setTimeout(()=>map&&map.invalidateSize(),120); }

  // ---------- FORMS / ACTIONS ----------
  function bindForms(){
    $('surplusForm')?.addEventListener('submit', (e)=>{
      e.preventDefault();
      addSurplus({
        mbgId:$('fMbg').value, food:$('fFood').value.trim(), portions:$('fPortions').value,
        jenis:$('fJenis').value, produced:$('fProduced').value, expiry:$('fExpiry').value,
        condition:$('fCondition').value, note:$('fNote').value.trim()
      });
      e.target.reset(); setDefaultTimes(); renderMbgSelect();
    });
    $('btnRunMatch')?.addEventListener('click', runMatchingHandler);

    $('penerimaForm')?.addEventListener('submit',(e)=>{
      e.preventDefault(); const s=getSession(); const list=load(K.panti,[]);
      let p=list.find(x=>x.id===s?.penerimaId); const data={name:$('pNama').value.trim(), jenis:$('pJenis').value, capacity:+$('pKap').value, need:+$('pNeed').value, lat:parseFloat($('pLat').value), lon:parseFloat($('pLon').value), area:'Jakarta'};
      if(p){ Object.assign(p,data); } else { p={id:uid('p'), ...data}; list.push(p); if(s){ const users=load(K.users,[]); const u=users.find(x=>x.id===s.id); if(u){u.penerimaId=p.id; save(K.users,users); const ss=getSession(); ss.penerimaId=p.id; save(K.session,ss);} } }
      save(K.panti,list); toast('Profil penerima disimpan.','ok'); renderAll(); renderPenerimaPage();
    });

    $('pantiForm')?.addEventListener('submit',(e)=>{
      e.preventDefault(); const list=load(K.panti,[]); list.push({id:uid('p'), name:$('pantiName').value.trim(), area:$('pantiArea').value.trim(), capacity:+$('pantiCap').value, need:+$('pantiNeed').value, lat:parseFloat($('pantiLat').value), lon:parseFloat($('pantiLon').value)}); save(K.panti,list); e.target.reset(); toast('Panti ditambahkan.','ok'); renderPanti(); renderStats(); renderMap();
    });
    $('tpsForm')?.addEventListener('submit',(e)=>{
      e.preventDefault(); const list=load(K.tps,[]); list.push({id:uid('t'), name:$('tpsName').value.trim(), area:$('tpsArea').value.trim(), lat:parseFloat($('tpsLat').value), lon:parseFloat($('tpsLon').value)}); save(K.tps,list); e.target.reset(); toast('TPS ditambahkan.','ok'); renderTps(); renderStats(); renderMap();
    });

    $('btnClearLogs')?.addEventListener('click', ()=>{ if(confirm('Bersihkan semua log?')){ save(K.logs,[]); renderLogs(); renderStats(); toast('Log dibersihkan.'); } });
    $('btnClearNotif')?.addEventListener('click', ()=>{ const s=getSession(); const list=load(K.notif,[]).map(n=>((!n.toRole||n.toRole===s?.role)&&(!n.toUser||n.toUser===s?.id)?{...n,read:true}:n)); save(K.notif,list); renderNotif(); renderNotifBadge(); });
    $('passForm')?.addEventListener('submit',(e)=>{
      e.preventDefault(); const s=getSession(); const users=load(K.users,[]); const u=users.find(x=>x.id===s?.id);
      const msg=$('passMsg'); msg.textContent=''; msg.className='form-error';
      if(!u){ msg.textContent='Sesi tidak valid.'; return; }
      if(u.password !== $('oldPass').value){ msg.textContent='Kata sandi lama salah.'; return; }
      if($('newPass').value.length<6){ msg.textContent='Kata sandi baru minimal 6 karakter.'; return; }
      if($('newPass').value !== $('newPass2').value){ msg.textContent='Konfirmasi kata sandi tidak cocok.'; return; }
      u.password=$('newPass').value; save(K.users,users); e.target.reset(); msg.textContent='Kata sandi berhasil diperbarui.'; msg.className='form-success'; toast('Kata sandi diperbarui.','ok');
    });
  }

  function setDefaultTimes(){
    const now=new Date(); const pad=n=>String(n).padStart(2,'0');
    const toLocal=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const p=$('fProduced'); const ex=$('fExpiry');
    if(p && !p.value) p.value = toLocal(new Date(now.getTime()-2*3600000));
    if(ex && !ex.value) ex.value = toLocal(new Date(now.getTime()+6*3600000));
  }

  function startClock(){
    const tick=()=>{ const el=$('liveClock'); if(el) el.textContent=new Date().toLocaleString('id-ID'); };
    tick(); clearInterval(window._fbClock); window._fbClock=setInterval(tick, 1000);
  }

  function renderAll(){ renderStats(); renderLogs(); renderSurplusTable(); refreshMatchSelect(); renderPanti(); renderTps(); renderUsers(); renderNotif(); renderNotifBadge(); renderMarkers(); }

  // ---------- INIT ----------
  async function boot(){
    ensureSeed();
    await pullServerState();
    ensureSeed();
    bindAuth();
    bindForms();
    const session = getSession();
    if(session) showApp(); else showAuth();
    pushServerState();
  }
  boot();
})();
