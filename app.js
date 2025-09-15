// app.js
const API_BASE = '/api';
let token = null;

function todayISO(){ return new Date().toISOString().slice(0,10); }
function addMonthsToISO(iso, months){
  if(!iso) return '';
  const d = new Date(iso+'T00:00:00');
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
  const nd = new Date(y, m + Number(months), day);
  if(nd.getDate() !== day){
    const last = new Date(y, m + Number(months) + 1, 0);
    return last.toISOString().slice(0,10);
  }
  return nd.toISOString().slice(0,10);
}
function diffDaysISO(fromISO, toISO){
  const a = new Date(fromISO+'T00:00:00'), b = new Date(toISO+'T00:00:00');
  return Math.ceil((b - a) / (1000*60*60*24));
}

// UI helpers
function showLogin(){ document.getElementById('loginBox').style.display = 'block'; document.getElementById('appBox').style.display='none'; }
function showApp(){ document.getElementById('loginBox').style.display='none'; document.getElementById('appBox').style.display='block'; }

// auth
document.getElementById('loginBtn').addEventListener('click', async ()=>{
  const username = document.getElementById('login_user').value.trim();
  const password = document.getElementById('login_pass').value.trim();
  if(!username || !password){ document.getElementById('loginMsg').innerText = 'Ному корбар ва паролро ворид кунед.'; return; }
  const res = await fetch(API_BASE + '/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ username, password })});
  const data = await res.json();
  if(res.ok){
    token = data.token;
    localStorage.setItem('med_token', token);
    localStorage.setItem('med_user', JSON.stringify(data.user));
    document.getElementById('loginMsg').innerText = '';
    initAfterLogin();
  } else {
    document.getElementById('loginMsg').innerText = data.error || 'Хато дар воридшавӣ';
  }
});
document.getElementById('logoutBtn').addEventListener('click', ()=>{ localStorage.removeItem('med_token'); localStorage.removeItem('med_user'); token = null; showLogin(); });

// on load
(function(){
  token = localStorage.getItem('med_token');
  if(token) initAfterLogin(); else showLogin();
})();

function authHeaders(){
  return { 'Content-Type':'application/json', 'Authorization': 'Bearer ' + token };
}

// init after login
function initAfterLogin(){
  showApp();
  // tabs wiring
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', ()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    document.querySelectorAll('.view').forEach(v=>v.style.display='none');
    document.getElementById(t.dataset.tab).style.display='block';
    if(t.dataset.tab === 'expBooks' || t.dataset.tab === 'expConclusions') loadExpiryTables();
  }));

  // setup buttons
  document.getElementById('wb_add').addEventListener('click', addWorker);
  document.getElementById('cc_add').addEventListener('click', addConclusion);
  document.getElementById('exp_filter').addEventListener('click', ()=> loadExpiryTables(document.getElementById('exp_org_search').value.trim()));
  document.getElementById('exp_clear').addEventListener('click', ()=> { document.getElementById('exp_org_search').value=''; loadExpiryTables(); });

  // initial data load
  loadWorkers();
  loadConclusions();
  loadExpiryTables();
}

// API calls
async function loadWorkers(){
  const res = await fetch(API_BASE + '/workers', { headers: authHeaders() });
  if(!res.ok){ console.error('loadWorkers failed'); return; }
  const arr = await res.json();
  const tbody = document.querySelector('#wb_table tbody'); tbody.innerHTML = '';
  arr.forEach((w,i)=>{
    const end = addMonthsToISO(w.start_date, w.duration_months);
    const days = diffDaysISO(todayISO(), end);
    const tr = document.createElement('tr');
    if(days < 0) tr.classList.add('expired'); else if(days <= 10) tr.classList.add('soon');
    tr.innerHTML = `<td>${i+1}</td><td>${escapeHtml(w.name)}</td><td>${escapeHtml(w.role)}</td><td>${escapeHtml(w.org)}</td><td>${w.start_date}</td><td>${end}</td><td>${isFinite(days)? days + ' рӯз':''}</td>
      <td><button onclick="editWorker('${w.id}')">Таҳрир</button><button onclick="deleteWorker('${w.id}')">Ҳазф</button></td>`;
    tbody.appendChild(tr);
  });
}
async function addWorker(){
  const name = document.getElementById('wb_name').value.trim();
  const role = document.getElementById('wb_role').value.trim();
  const org = document.getElementById('wb_org').value.trim();
  const start = document.getElementById('wb_start').value;
  const durationMonths = Number(document.getElementById('wb_duration').value);
  if(!name || !org || !start){ alert('Ному насаб, муассиса ва санаи оғоз лозим аст'); return; }
  const res = await fetch(API_BASE + '/workers', { method:'POST', headers: authHeaders(), body: JSON.stringify({ name, role, org, start_date: start, duration_months: durationMonths })});
  if(res.ok){ document.getElementById('wb_name').value=''; document.getElementById('wb_role').value=''; document.getElementById('wb_org').value=''; document.getElementById('wb_start').value=''; loadWorkers(); }
  else { alert('Хато дар иловаи коргар'); }
}
async function editWorker(id){
  const name = prompt('Ному насаб:');
  if(!name) return;
  const role = prompt('Вазифа:');
  const org = prompt('Муассиса:');
  const start = prompt('Санаи оғоз (YYYY-MM-DD):');
  const duration = Number(prompt('Муҳлат (моҳ): 6 ё 12', '12'));
  await fetch(${API_BASE}/workers/${id}, { method:'PUT', headers: authHeaders(), body: JSON.stringify({ name, role, org, start_date: start, duration_months: duration })});
  loadWorkers();
}
async function deleteWorker(id){
  if(!confirm('Ҳақиқатан ҳазф кардан?')) return;
  await fetch(${API_BASE}/workers/${id}, { method:'DELETE', headers: authHeaders()});
  loadWorkers();
}

// Conclusions
async function loadConclusions(){
  const res = await fetch(API_BASE + '/conclusions', { headers: authHeaders() });
  const arr = await res.json();
  const tbody = document.querySelector('#cc_table tbody'); tbody.innerHTML = '';
  arr.forEach((c,i)=>{
    const end = addMonthsToISO(c.start_date, c.duration_months);
    const days = diffDaysISO(todayISO(), end);
    const tr = document.createElement('tr');
    if(days < 0) tr.classList.add('expired'); else if(days <= 10) tr.classList.add('soon');
    tr.innerHTML = `<td>${i+1}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.role)}</td><td>${escapeHtml(c.org)}</td><td>${c.start_date}</td><td>${end}</td><td>${isFinite(days)? days + ' рӯз':''}</td>
      <td><button onclick="editConclusion('${c.id}')">Таҳрир</button><button onclick="deleteConclusion('${c.id}')">Ҳазф</button></td>`;
    tbody.appendChild(tr);
  });
}
async function addConclusion(){
  const name = document.getElementById('cc_name').value.trim();
  const role = document.getElementById('cc_role').value.trim();
  const org = document.getElementById('cc_org').value.trim();
  const start = document.getElementById('cc_start').value;
  const durationMonths = Number(document.getElementById('cc_duration').value);
  if(!name || !org || !start){ alert('Ному насаб, муассиса ва санаи оғоз лозим аст'); return; }
  await fetch(API_BASE + '/conclusions', { method:'POST', headers: authHeaders(), body: JSON.stringify({ name, role, org, start_date: start, duration_months: durationMonths })});
  document.getElementById('cc_name').value=''; document.getElementById('cc_role').value=''; document.getElementById('cc_org').value=''; document.getElementById('cc_start').value=''; loadConclusions();
}
async function editConclusion(id){
  const org = prompt('Муассиса:'); if(!org) return;
  const start = prompt('Санаи оғоз (YYYY-MM-DD):'); if(!start) return;
  const duration = Number(prompt('Муҳлат (моҳ): 6 ё 12', '12'));
  await fetch(${API_BASE}/conclusions/${id}, { method:'PUT', headers: authHeaders(), body: JSON.stringify({ name:'', role:'', org, start_date: start, duration_months: duration })});
  loadConclusions();
}
async function deleteConclusion(id){
  if(!confirm('Ҳақиқатан ҳазф кардан?')) return;
  await fetch(${API_BASE}/conclusions/${id}, { method:'DELETE', headers: authHeaders()});
  loadConclusions();
}

// Expiry view
async function loadExpiryTables(filterOrg=''){
  const resW = await fetch(API_BASE + '/workers', { headers: authHeaders() });
  const workers = await resW.json();
  const tbodyW = document.querySelector('#exp_wb_table tbody'); tbodyW.innerHTML = '';
  let cnt=0;
  workers.forEach(w=>{
    if(filterOrg && !w.org.toLowerCase().includes(filterOrg.toLowerCase())) return;
    const end = addMonthsToISO(w.start_date, w.duration_months);
    const days = diffDaysISO(todayISO(), end);
    const tr = document.createElement('tr');
    if(days < 0) tr.classList.add('expired'); else if(days <= 10) tr.classList.add('soon');
    tr.innerHTML = <td>${++cnt}</td><td>${escapeHtml(w.name)}</td><td>${escapeHtml(w.role)}</td><td>${escapeHtml(w.org)}</td><td>${end}</td><td>${isFinite(days)? days + ' рӯз':''}</td>;
    tbodyW.appendChild(tr);
  });

  // conclusions expiry
  const resC = await fetch(API_BASE + '/conclusions', { headers: authHeaders() });
  const conclusions = await resC.json();
  const tbodyC = document.querySelector('#exp_cc_table tbody'); tbodyC.innerHTML = '';
  conclusions.forEach((c,i)=>{
    const end = addMonthsToISO(c.start_date, c.duration_months);
    const days = diffDaysISO(todayISO(), end);
    const tr = document.createElement('tr');
    if(days < 0) tr.classList.add('expired'); else if(days <= 10) tr.classList.add('soon');
    tr.innerHTML = <td>${i+1}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.org)}</td><td>${end}</td><td>${isFinite(days)?days+' рӯз':''}</td>;
    tbodyC.appendChild(tr);
  });
}

// small helpers
function escapeHtml(s){ if(!s) return ''; return (''+s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function todayISO(){ return new Date().toISOString().slice(0,10); }
function escapeJS(s){ return (s||'').replace(/'/g,"\\'"); }