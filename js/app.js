import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,collection,setDoc,updateDoc,addDoc,onSnapshot,query,where,orderBy,limit,getDocs,getDoc,increment,writeBatch,Timestamp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {firebaseConfig,APP_VERSION} from './firebase-config.js?v=11';
import {autoPhoto,GALLERY} from './photos.js?v=2';

/* ================= helpers ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rs=n=>'Rs '+Math.round(n||0).toLocaleString('en-US');
const nf=n=>Math.round(n||0).toLocaleString('en-US');
const rk=n=>n>=1e5?(n/1e5).toFixed(n>=1e6?0:1)+'L':n>=1e3?Math.round(n/1e3)+'k':String(Math.round(n));
const pad=n=>String(n).padStart(2,'0');
const dk=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const tm=t=>{const d=new Date(t);let h=d.getHours();const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+pad(d.getMinutes())+' '+ap};
const hr=h=>(h%12||12)+(h<12?' AM':' PM');
const dl=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const day0=(t,n=0)=>{const d=new Date(t);return +new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)};
const parseDay=s=>+new Date(s+'T00:00');
// Shop day: late-night sales count in the previous date until the "day ends at" hour (default 5 AM).
// Business date: set in settings/app.bizDate. It moves to the next day only when the cashier closes the shift; the owner can change it.
const curDay=()=>(typeof S!=='undefined'&&S.set&&/^\d{4}-\d\d-\d\d$/.test(S.set.bizDate||''))?S.set.bizDate:dk(Date.now());
const bNow=()=>parseDay(curDay())+(Date.now()-day0(Date.now()));
const VER=+new URL(import.meta.url).searchParams.get('v')||0; // the ?v= number in index.html
const nextDay=k=>dk(day0(parseDay(k),1));
const ROLE={owner:'Owner / Manager',cashier:'Cashier (billing + cash)',dev:'Developer (hidden)'};
const WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PAL=['#0e7c86','#ff6b4a','#f2b632','#3d8bd4','#8aa3a5','#c45a9a'];
const STARTER=[['BBQ','Chicken Tikka (Leg)',420],['BBQ','Chicken Tikka (Chest)',450],['BBQ','Chicken Boti (plate)',850],['BBQ','Malai Boti (plate)',1050],['BBQ','Achari Boti (plate)',950],['BBQ','Reshmi Kabab (plate)',900],['BBQ','Chicken Seekh Kabab (4 pc)',650],['BBQ','Beef Seekh Kabab (4 pc)',800],['BBQ','Beef Behari Boti (plate)',1200],['BBQ','Gola Kabab (plate)',900],['BBQ','Mutton Chops (4 pc)',2400],['BBQ','Fish Tikka (plate)',1400],['Rolls','Chicken Paratha Roll',380],['Rolls','Malai Boti Roll',450],['Rolls','Seekh Kabab Roll',420],['Naan','Plain Naan',40],['Naan','Roghni Naan',80],['Naan','Garlic Naan',120],['Naan','Paratha',80],['Sides','Raita',100],['Sides','Salad',100],['Sides','Imli / Podina Chutney',50],['Drinks','Soft Drink (345 ml)',120],['Drinks','Soft Drink (1.5 L)',260],['Drinks','Mineral Water (1.5 L)',120],['Drinks','Meethi Lassi',250]];
const IC={bill:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',avg:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',bag:'<path d="M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0"/>',tag:'<path d="M3 12l9-9h8v8l-9 9zM15 8h.01"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',cash:'<path d="M2 7h20v10H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>'};
const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const flame=`<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M17 3c2 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 5 3 5-1-5 0-10 2-14z" fill="#ff6b4a"/><path d="M17 15c1 3 5 5 5 9a5 5 0 0 1-10 0c0-3 3-5 5-9z" fill="#f2b632"/></svg>`;
const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,3000)};
let mode=null,payId=null,mId=null;
const modal=h=>{$('#mbox').innerHTML=h;$('#modal').hidden=false;const f=$('#mbox').querySelector('input,select');if(f&&!f.dataset.nf)f.focus()};
const closeM=()=>{$('#modal').hidden=true;payId=null;mode=null};
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ================= firebase ================= */
const configured=!String(firebaseConfig.apiKey||'').startsWith('PASTE');
let fb=null,db=null,auth=null;
if(configured){
  fb=initializeApp(firebaseConfig);auth=getAuth(fb);
  try{db=initializeFirestore(fb,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(e){db=initializeFirestore(fb,{})}
}
const DEF_XC=['Charcoal','Vegetables / salad','Yogurt','Gas refill','Packing bags','Owner withdrawal','Staff advance / salary','Other'];
const expCats=()=>{const l=(S.set&&S.set.expCats)||[];return l.length?l:DEF_XC};
const xcRow=v=>`<div class="xcrow"><input class="xci" value="${esc(v)}" placeholder="Expense name, e.g. Rent" maxlength="40"><button class="btn sm" data-a="xcdel" aria-label="Remove row" title="Remove">✕</button></div>`;
function xcAddAfter(row){const t=document.createElement('div');t.innerHTML=xcRow('');const n=t.firstElementChild;if(row)row.after(n);else $('#xcl').append(n);n.querySelector('input').focus()}
/* ---------- developer-only tools (open the link with ?dev) ---------- */
const DEV=/[?&]dev\b/.test(location.search);
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
let devOk=false;
const WIPE=['bills','exps','shifts','days','reqs','errors','rlog'];
async function devPanel(){const s=await getDoc(D('settings','dev'));const h=s.exists()&&s.data().h;
  if(!h)return modal(`<h3>Set developer code</h3><p class="muted">Only you will use this code. It is not shown to the owner or cashier.</p><label for="dv1">New developer code (6+ characters)</label><input id="dv1" type="password"><label for="dv2">Type it again</label><input id="dv2" type="password"><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="devset">Save code</button></div>`);
  if(!devOk)return modal(`<h3>Developer tools</h3><label for="dv1">Developer code</label><input id="dv1" type="password"><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="devin">Open</button></div>`);
  modal(`<h3>Developer tools</h3><p class="muted">Only you can open this, with your developer code. The owner and cashier never see this screen or this login.</p><div class="acts" style="flex-direction:column;align-items:stretch;gap:10px"><button class="btn p" data-a="devview">Open the shop and watch (Developer)</button><button class="btn" data-a="devwipeopen">Clear test data</button><button class="btn" data-a="close">Close</button></div>`)}
async function devWipeModal(){const n=await Promise.all(WIPE.map(c=>getDocs(C(c)).then(x=>x.size).catch(()=>0)));
  modal(`<h3>Clear test data</h3><p class="muted">This permanently deletes all bills, expenses, shifts, daily totals, void requests, error logs and rate-change history. Shop name, menu and rates, users and PINs, and settings are kept. The business date is reset to today.</p><div class="sum">${WIPE.map((c,i)=>`<div><span>${c}</span><b>${n[i]}</b></div>`).join('')}</div><label for="dv3">Type DELETE to confirm</label><input id="dv3" autocomplete="off"><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn dn" data-a="devwipe" style="background:#c0392b;color:#fff">Delete all test data</button></div>`)}
async function devWipe(){toast('Deleting test data...');
  await setDoc(D('settings','dev'),{wipeUntil:Timestamp.fromMillis(Date.now()+10*60e3)},{merge:true});
  let total=0;for(const c of WIPE){const snap=await getDocs(C(c));for(let i=0;i<snap.docs.length;i+=400){const b=writeBatch(db);snap.docs.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit();total+=Math.min(400,snap.docs.length-i)}}
  await updateDoc(D('settings','app'),{bizDate:dk(Date.now()),bizLog:null});
  await setDoc(D('settings','dev'),{wipeUntil:Timestamp.fromMillis(0),lastWipe:Date.now(),lastWipeCount:total},{merge:true});
  try{localStorage.removeItem(BQ)}catch(e){}
  S.bills={};S.days={};S.dayLoaded={};closeM();toast(`Done. ${total} test records deleted.`);setTimeout(()=>location.replace(location.pathname),1500)}
/* ---------- keyboard shortcuts (cashier) ---------- */
let lastId=null;
const KEYS=[['F2','Search item'],['Enter','Add item / Take payment'],['Ctrl+Enter','Save, pay later'],['+ / −','Quantity'],['F3 F4 F6','Dine-in / Takeaway / Delivery'],['Alt+1…9','Table'],['Del','Clear order'],['P','Print bill'],['Esc','Close'],['?','All keys']];
const keysH=()=>(S.set&&S.set.showKeys===false)?'':`<div class="keys" aria-label="Keyboard shortcuts">${KEYS.map(([k,v])=>`<span><kbd>${k}</kbd> ${v}</span>`).join('')}</div>`;
const KEYS_ALL=[['F2 or /','Go to item search'],['Type name + Enter','Add the first matching item'],['+ / −','Increase / decrease the last item'],['F3 / F4 / F6','Dine-in / Takeaway / Delivery'],['Alt + 1…9','Pick table number'],['Enter (search empty)','Confirm & take payment'],['Ctrl + Enter','Save bill, pay later'],['Enter (payment window)','Exact cash and receive payment'],['P (after payment)','Print the bill'],['Enter / Esc (after payment)','Close and start the next bill'],['Delete','Clear the order'],['Alt + O / B / C / L','New order / Pending bills / Cash / Paid bills'],['Paid bills tab: bill no. + Enter','Reprint a lost bill'],['?','Show this list']];
const keysModal=()=>{mode='view';modal(`<h3>Keyboard shortcuts</h3><table><tbody>${KEYS_ALL.map(([k,v])=>`<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</tbody></table><div class="acts"><button class="btn p" data-a="close">Close</button></div>`)};
const goSearch=()=>{if(tab!=='order'){tab='order';render()}const q=$('#q');if(q){q.focus();q.select()}};
const firstMatch=()=>{const q=oq.trim().toLowerCase();if(!q)return null;const l=actMenu().filter(m=>(oc==='All'||m.cat===oc)&&m.name.toLowerCase().includes(q));return l.find(m=>m.name.toLowerCase().startsWith(q))||l[0]||null};
function cashierKeys(e){
  if(!me||mode==='pin'||!TABS.cashier.some(t=>t[0]===tab))return false;
  if(e.key==='Enter'&&e.target&&e.target.id==='rpn'){e.preventDefault();A.rpfind();return true}
  const k=e.key,t=e.target,inText=t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'),modalOpen=!$('#modal').hidden;
  if(modalOpen){
    if(mode==='pay'&&k==='Enter'){e.preventDefault();const pm=$('#pm'),pr=$('#pr');if(pm&&pm.value==='Cash'&&pr&&!(+pr.value>0))A.recv({v:'x'});A.dopay();return true}
    if(mode==='view'&&(k==='p'||k==='P')&&!inText){const b=$('#mbox [data-a=print]');if(b){e.preventDefault();b.click();return true}}
    if(mode==='view'&&k==='Enter'&&!inText){e.preventDefault();closeM();render();goSearch();return true}
    return false}
  if(e.altKey&&!e.ctrlKey){const m={o:'order',b:'counter',c:'cash',l:'paid'}[k.toLowerCase()];if(m){e.preventDefault();tab=m;closeM();render();if(m==='order')goSearch();return true}
    if(/^[1-9]$/.test(k)&&tab==='order'&&ot==='Dine-in'){e.preventDefault();if(+k<=nTables()){otab=k;refreshOrder()}return true}}
  if(k==='F2'||(k==='/'&&!inText)){e.preventDefault();goSearch();return true}
  if(k==='?'&&!inText){e.preventDefault();keysModal();return true}
  if(tab!=='order')return false;
  if(k==='F3'||k==='F4'||k==='F6'){e.preventDefault();ot={F3:'Dine-in',F4:'Takeaway',F6:'Delivery'}[k];refreshOrder();return true}
  const qEmpty=!oq.trim(),inQ=t&&t.id==='q';
  if(k==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(Object.keys(cart).length)A.send({v:'later'});return true}
  if(k==='Enter'&&inQ&&!qEmpty){e.preventDefault();const m=firstMatch();if(m){A.add({id:m.id});oq='';t.value='';$('#grid').innerHTML=gridH()}else toast('No item matches');return true}
  if(k==='Enter'&&(inQ||!inText)&&Object.keys(cart).length){e.preventDefault();A.send({v:'pay'});return true}
  if(k==='Enter'&&t&&['cn','cp','ca'].includes(t.id)){e.preventDefault();goSearch();return true}
  if((k==='+'||k==='-'||k==='−')&&(!inText||(inQ&&qEmpty))&&lastId&&cart[lastId]){e.preventDefault();if(k==='+')A.add({id:lastId});else{if(--cart[lastId]<=0)delete cart[lastId];refreshOrder()}return true}
  if(k==='Delete'&&(!inText||(inQ&&qEmpty))&&Object.keys(cart).length){e.preventDefault();A.clear();return true}
  return false}
const nTables=()=>Math.max(1,Math.min(200,+((S.set&&S.set.tables)||12)));
const C=n=>collection(db,n),D=(n,id)=>doc(db,n,id);
// Firestore cannot store nested arrays: bill lines are saved as objects and turned back into [id,name,rate,qty] when read.
const linesOut=l=>l.map(x=>({id:x[0],n:x[1],p:x[2],q:x[3]}));
const billIn=d=>{const v=d.data();return{id:d.id,...v,lines:(v.lines||[]).map(o=>Array.isArray(o)?o:[o.id,o.n,o.p,o.q])}};
const w=(p,quiet)=>{p.catch(e=>{logErr(e,'write');if(!quiet)toast('Not saved: '+(e.code||e.message))});return p};

/* error log for the developer */
let lastErr=0;
function logErr(e,where){try{console.error(e);if(!db||!auth||!auth.currentUser)return;const now=Date.now();if(now-lastErr<3000)return;lastErr=now;
  addDoc(C('errors'),{t:now,where:where||'',msg:String(e&&(e.message||e.reason||e)).slice(0,500),stack:String(e&&e.stack||'').slice(0,1500),user:me?me.name:'',v:APP_VERSION,ua:navigator.userAgent.slice(0,200)}).catch(()=>{})}catch(x){}}
addEventListener('error',e=>logErr(e.error||e.message,'window'));
addEventListener('unhandledrejection',e=>logErr(e.reason,'promise'));

/* ================= state ================= */
const S={set:null,users:[],menu:[],bills:{},shifts:[],exps:[],reqs:[],rlog:[],days:{},dayLoaded:{}};
let me=null,tab=null,loginU=null,pin='',today=curDay();
let cart={},oc='All',oq='',ot='Dine-in',otab='',ocu={n:'',p:'',a:''},editId=null;
let rp='today',rf=dk(day0(bNow(),-6)),rt=curDay(),isort='q';
let bd=curDay(),bs='all',dayBills=null,dayBillsKey='';
const unsub=[];
const paper=()=>(S.set&&S.set.paper)||'80';
const shop=()=>Object.assign({name:'My Shop',tag:'',addr:'',wa:''},(S.set&&S.set.shop)||{});
const bills=()=>Object.values(S.bills);
const bill=id=>S.bills[id]||(dayBills||[]).find(b=>b.id===id);
const openShift=()=>S.shifts.find(s=>!s.closeAt);
const shStats=sh=>({open:sh.open||0,cash:sh.cash||0,online:sh.online||0,exp:sh.exp||0,expected:(sh.open||0)+(sh.cash||0)-(sh.exp||0),bills:sh.bills||0});
const chip=s=>s==='paid'?'<span class="chip ok">Paid</span>':s==='pending'?'<span class="chip warn">Pending</span>':s==='void'?'<span class="chip">Void</span>':'<span class="chip x">Cancelled</span>';
const retQ=b=>{const m={};(b.rets||[]).forEach(r=>r.items.forEach(x=>m[x.id]=(m[x.id]||0)+x.q));return m};
const netBill=b=>{if(!b.retTotal)return b;const m=retQ(b);const lines=b.lines.map(l=>[l[0],l[1],l[2],l[3]-(m[l[0]]||0)]).filter(l=>l[3]>0);return{...b,lines,sub:lines.reduce((a,l)=>a+l[2]*l[3],0),total:b.total-b.retTotal}};
const retList=l=>l.filter(b=>b.retTotal).flatMap(b=>(b.rets||[]).map(r=>({...r,no:b.no,method:b.method}))).sort((a,b)=>b.t-a.t);
const retCard=l=>{const r=retList(l||[]);return r.length?`<div class="card" style="margin-top:16px"><h3>Returns (${r.length}) · ${rs(r.reduce((a,x)=>a+x.amt,0))}</h3><table class="stack"><thead><tr><th>Time</th><th>Bill</th><th>Items returned</th><th>Reason</th><th>By</th><th class="n">Refund</th></tr></thead><tbody>${r.map(x=>`<tr><td data-label="Time">${tm(x.t)}</td><td data-label="Bill">#${x.no}</td><td data-label="Items">${x.items.map(i=>esc(i.n)+' × '+i.q).join(', ')}</td><td data-label="Reason">${esc(x.why)}</td><td data-label="By">${esc(x.by)}</td><td class="n" data-label="Refund">${rs(x.amt)} <small class="muted">${esc(x.method||'')}</small></td></tr>`).join('')}</tbody></table></div>`:''};
const retTag=b=>b.retTotal?`<br><small class="muted">returned −${rs(b.retTotal)}</small>`:'';
const sumT=l=>l.reduce((a,b)=>a+(b.total||0),0);
const pendInfo=()=>{const l=bills().filter(b=>b.status==='pending').sort((a,b)=>a.t-b.t),d=l.filter(b=>b.type==='Delivery');return{n:l.length,tot:sumT(l),dn:d.length,dt:sumT(d),list:l}};
const pendWarn=p=>p.n?`<div class="pwarn"><b>⚠ ${p.n} bill${p.n>1?'s':''} still pending · ${rs(p.tot)}</b><div>${p.dn} delivery (${rs(p.dt)}) · ${p.n-p.dn} other. Payment not received yet. They stay pending after closing and the owner gets them in the closing report.</div><ul>${p.list.map(b=>`<li><span>#${b.no} · ${where_(b)}${b.cust&&b.cust.p?' · '+esc(b.cust.p):''}</span><b>${rs(b.total)}</b></li>`).join('')}</ul></div>`:'';
function closeReport(sh,up){const day=up.closeDay,bl=bills().filter(b=>b.day===day),paid=bl.filter(b=>b.status==='paid').map(netBill),rl=retList(bl),vd=bl.filter(b=>b.status==='void'||b.status==='cancel');
  const it={},ty={'Dine-in':{amt:0,c:0},Takeaway:{amt:0,c:0},Delivery:{amt:0,c:0}},hr={};let cash=0,online=0,disc=0,discN=0;
  paid.forEach(b=>{b.lines.forEach(l=>{const o=it[l[1]]=it[l[1]]||{n:l[1],q:0,amt:0};o.q+=l[3];o.amt+=l[2]*l[3]});const t=ty[b.type]=ty[b.type]||{amt:0,c:0};t.amt+=b.total;t.c++;
    if(b.method==='Cash')cash+=b.total;else online+=b.total;if(b.sub>b.total){disc+=b.sub-b.total;discN++}const h=new Date(b.t).getHours();hr[h]=(hr[h]||0)+b.total});
  const ex=S.exps.filter(e=>(e.day||dk(e.t))===day).sort((a,b)=>a.t-b.t),pk=Object.entries(hr).sort((a,b)=>b[1]-a[1])[0],hl=h=>{h=+h;return(h%12||12)+(h<12?' AM':' PM')};
  const ret={n:rl.length,amt:rl.reduce((a,x)=>a+x.amt,0),list:rl.reverse().map(x=>({no:x.no,items:x.items.map(i=>i.n+' × '+i.q).join(', '),amt:x.amt,why:x.why,by:x.by,time:tm(x.t),method:x.method||''}))};
  const ts=paid.map(b=>b.t).sort((a,b)=>a-b),p=pendInfo();
  return{shop:shop().name,date:day,dateLabel:new Date(parseDay(day)).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),opened:tm(sh.openAt),closed:tm(up.closeAt),cashier:me.name,
    sales:sumT(paid),prevSales:null,bills:paid.length,cash,online,exp:ex.reduce((a,e)=>a+(e.amt||0),0),disc,discN,voidN:vd.length,voidAmt:sumT(vd),ret,
    drawer:{open:sh.open||0,cash:sh.cash||0,exp:sh.exp||0,expected:up.expected,counted:up.counted},
    pending:{n:p.n,tot:p.tot,dn:p.dn,dt:p.dt,list:p.list.map(b=>({no:b.no,where:b.type+(b.table?' · Table '+b.table:'')+(b.cust&&b.cust.n?' · '+b.cust.n:''),time:(b.day!==day?dl(b.t)+' ':'')+tm(b.t),ph:(b.cust&&b.cust.p)||'',total:b.total}))},
    items:Object.values(it).sort((a,b)=>b.amt-a.amt),types:Object.entries(ty).map(([n,v])=>({n,...v})),expList:ex.map(e=>({h:e.note||'',d:e.det||'',a:e.amt||0})),
    peak:pk?`${hl(pk[0])} – ${hl(+pk[0]+1)} (${rs(pk[1])})`:'',first:ts.length?tm(ts[0]):'',last:ts.length?tm(ts[ts.length-1]):''}}
const where_=b=>esc(b.type)+(b.table?' · Table '+b.table:'')+(b.cust&&b.cust.n?' · '+esc(b.cust.n):'');
const stat=(l,v,c='')=>`<div class="stat ${c}"><span>${l}</span><b>${typeof v==='number'?rs(v):v}</b></div>`;

function startListeners(){
  stopListeners();
  unsub.push(onSnapshot(D('settings','app'),s=>{S.set=s.exists()?s.data():null;if(S.set&&!S.set.bizDate&&auth&&auth.currentUser)w(updateDoc(D('settings','app'),{bizDate:dk(Date.now())}),true);if(S.set&&curDay()!==today){listenToday();bd=today;rt=today;xt='';}rerender()},e=>logErr(e,'settings')));
  unsub.push(onSnapshot(C('users'),s=>{S.users=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.role==='owner'?0:1)-(b.role==='owner'?0:1));if(me&&me.role!=='dev')me=S.users.find(u=>u.id===me.id)||null;rerender()}));
  unsub.push(onSnapshot(C('menu'),s=>{S.menu=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.o??999)-(b.o??999)||a.name.localeCompare(b.name));rerender()}));
  unsub.push(onSnapshot(query(C('shifts'),orderBy('openAt','desc'),limit(40)),s=>{S.shifts=s.docs.map(d=>({id:d.id,...d.data()}));rerender()}));
  unsub.push(onSnapshot(query(C('exps'),orderBy('t','desc'),limit(60)),s=>{S.exps=s.docs.map(d=>({id:d.id,...d.data()}));rerender()}));
  unsub.push(onSnapshot(query(C('reqs'),where('st','==','pending')),s=>{S.reqs=s.docs.map(d=>({id:d.id,...d.data()}));rerender()}));
  unsub.push(onSnapshot(query(C('bills'),where('status','==','pending')),s=>{s.docChanges().forEach(c=>{if(c.type==='removed'){if(S.bills[c.doc.id]&&S.bills[c.doc.id].status==='pending'&&S.bills[c.doc.id].day!==today)delete S.bills[c.doc.id]}else S.bills[c.doc.id]=billIn(c.doc)});rerender()}));
  listenToday();
}
let todayUnsub=null,dayDocUnsub=null;
function listenToday(){
  if(todayUnsub)todayUnsub();if(dayDocUnsub)dayDocUnsub();
  today=curDay();
  for(const id in S.bills)if(S.bills[id].day!==today&&S.bills[id].status!=='pending')delete S.bills[id];
  todayUnsub=onSnapshot(query(C('bills'),where('day','==',today)),s=>{s.docChanges().forEach(c=>{S.bills[c.doc.id]=billIn(c.doc)});rerender()});
  dayDocUnsub=onSnapshot(D('days',today),s=>{S.days[today]=s.exists()?s.data():null;S.dayLoaded[today]=true;if(tab==='rep')rerender()});
}
function stopListeners(){while(unsub.length)unsub.pop()();if(todayUnsub)todayUnsub();if(dayDocUnsub)dayDocUnsub();todayUnsub=dayDocUnsub=null}
setInterval(()=>{if(db&&auth&&auth.currentUser&&curDay()!==today){listenToday();rerender()}},60000);

let rrq=false;
function rerender(){if(rrq)return;rrq=true;requestAnimationFrame(()=>{rrq=false;
  const a=document.activeElement;if($('#modal').hidden===false&&mode)return; // don't disturb open dialogs
  if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.closest('#view'))return;
  render()})}

/* ================= bill math ================= */
const nextNo=()=>1+bills().filter(b=>b.day===today).reduce((m,b)=>Math.max(m,b.no||0),0);
function aggOf(b,s){const it={},ct={},q=b.lines.reduce((a,l)=>a+l[3],0);
  b.lines.forEach(([id,nm,p,qq])=>{it[id]={nm,q:increment(s*qq),v:increment(s*Math.round(p*qq*(100-(b.disc||0))/100))};const c=(S.menu.find(m=>m.id===id)||{}).cat||'Other';ct[c]=increment(s*p*qq)});
  const h=String(new Date(b.t).getHours());
  return {d:b.day,tot:increment(s*b.total),n:increment(s),qty:increment(s*q),disc:increment(s*(b.sub-b.total)),h:{[h]:increment(s*b.total)},it,ty:{[b.type]:increment(s*b.total)},py:{[b.method==='Cash'?'Cash':'Online']:increment(s*b.total)},ct};
}

/* ================= backup to Google Sheets ================= */
const BQ='pos-backup-queue';
function bkRow(type,r){
  if(type==='bill')return{type,id:r.id,data:{no:r.no,date:r.day,time:tm(r.t),type:r.type,table:r.table||'',customer:(r.cust&&r.cust.n)||'',phone:(r.cust&&r.cust.p)||'',address:(r.cust&&r.cust.a)||'',items:r.lines.map(l=>`${l[1]} x${l[3]} @${l[2]}`).join('; '),subtotal:r.sub,discount_pct:r.disc||0,total:r.total,method:r.method||'',received:r.recv||'',status:r.status,cashier:r.cashier||r.maker||'',void_reason:r.voidReason||'',returned:r.retTotal||0,net_total:r.total-(r.retTotal||0),returns:(r.rets||[]).map(x=>`${tm(x.t)} ${x.items.map(i=>i.n+' x'+i.q).join(', ')} -${x.amt} (${x.why}, ${x.by})`).join('; '),lines:linesOut(r.lines)}};
  if(type==='exp')return{type,id:r.id,data:{date:r.day||dk(r.t),time:tm(r.t),amount:r.amt,for:r.note,details:r.det||'',user:r.user}};
  if(type==='shift')return{type,id:r.id,data:{date:r.day||dk(r.openAt),closed_date:r.closeDay||'',opened:tm(r.openAt),closed:r.closeAt?tm(r.closeAt):'',cashier:r.user,opening:r.open||0,cash_sales:r.cash||0,online:r.online||0,expenses:r.exp||0,expected:r.expected??'',counted:r.counted??'',difference:r.counted!=null?(r.counted-(r.expected||0)):'',pending_bills:r.pendN??'',pending_amount:r.pendTot??'',...(r.report?{report:r.report}:{})}};
}
const bkUrls=()=>((S.set&&S.set.backup&&S.set.backup.urls)||[]).filter(u=>/^https:\/\/script\.google\.com\//.test(u||''));
function backup(type,r){const urls=bkUrls();if(!urls.length)return;const q=ls.get(BQ,[]);const row=bkRow(type,r);urls.forEach(u=>q.push({u,row}));ls.set(BQ,q.slice(-5000));flushBackup()}
let flushing=false;
async function flushBackup(){if(flushing||!navigator.onLine)return;let q=ls.get(BQ,[]);if(!q.length)return;flushing=true;
  try{const key=(S.set&&S.set.backup&&S.set.backup.key)||'';
    const byUrl={};q.forEach(x=>(byUrl[x.u]=byUrl[x.u]||[]).push(x.row));
    let err=null;for(const u in byUrl){try{const rows=byUrl[u];for(let i=0;i<rows.length;i+=200){const part=rows.slice(i,i+200);
      const r=await fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key,rows:part})});
      const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error('Backup rejected: '+(j.error||r.status));
      const ids=new Set(part.map(p=>p.type+p.id));q=ls.get(BQ,[]).filter(x=>!(x.u===u&&ids.has(x.row.type+x.row.id)));ls.set(BQ,q)}}catch(e){err=e}}
    if(err)throw err;S.lastBackup=Date.now();S.backupErr='';
    if(ls.get(BQ,[]).length)setTimeout(flushBackup,300); // records added while sending
  }catch(e){S.backupErr=String(e.message||e);logErr(e,'backup')}finally{flushing=false}}
setInterval(flushBackup,60000);addEventListener('online',flushBackup);

/* ================= render ================= */
// The owner has every screen: the cashier's four tabs plus the owner-only ones.
const TABS={owner:[['rep','Sales dashboard'],['order','New order'],['counter','Pending bills'],['cash','Open / close shift'],['paid','Paid bills'],['menu','Menu & rates'],['bills','All bills'],['shifts','Shift history'],['exps','Expenses'],['set','Settings']],cashier:[['order','New order'],['counter','Pending bills'],['cash','Cash & shift'],['paid','Paid bills']]};
TABS.dev=TABS.owner; // the hidden developer sees the same screens as the owner
const shiftTab=()=>TABS[me.role].find(t=>t[0]==='cash')[1];
const isOwner=()=>!!me&&(me.role==='owner'||me.role==='dev');
const V={};
function render(){
  const app=$('#app');document.title=(S.set?shop().name:'Shop')+' POS';
  if(!configured){app.innerHTML=`<div class="wrap auth"><div class="card"><h2 style="margin-top:0">Setup needed</h2><p>Paste the Firebase web config into <b>public/js/firebase-config.js</b> and deploy again.</p></div></div>`;return}
  if(!auth.currentUser){app.innerHTML=deviceLoginV();return}
  if(S.set===null&&!S.setChecked){app.innerHTML='<p class="wrap loading">Loading shop data...</p>';return}
  if(!S.set){app.innerHTML=setupV();return}
  if(!me){app.innerHTML=loginV();return}
  const tabs=TABS[me.role]||[];if(!tabs.some(t=>t[0]===tab))tab=tabs[0][0];
  const pend=bills().filter(b=>b.status==='pending').length,req=S.reqs.length;
  const badge=t=>(t==='counter'&&pend)?`<span class="n">${pend}</span>`:(t==='bills'&&req)?`<span class="n">${req}</span>`:'';
  app.innerHTML=`<header class="bar"><div class="wrap top"><div class="brand">${flame}<div><b>${esc(shop().name)}</b><small>${esc(ROLE[me.role])} · <span class="bdchip${today!==dk(Date.now())?' late':''}" title="Business date">Date: ${dl(parseDay(today))}</span></small></div></div><div class="who"><span>${esc(me.name)}</span><button class="btn g sm" data-a="logout">Switch user</button></div></div><nav class="wrap tabs${tabs.length>6?' many':''}">${tabs.map(t=>`<button class="tab${t[0]===tab?' on':''}" data-a="tab" data-t="${t[0]}">${t[1]}${badge(t[0])}</button>`).join('')}</nav></header><main class="wrap" id="view">${V[tab]()}<p class="foot">v${APP_VERSION}</p></main>`;
  countUp();
  const nv=$('nav.tabs'),on=nv.querySelector('.on');if(on&&nv.scrollWidth>nv.clientWidth)nv.scrollLeft=on.offsetLeft-nv.offsetLeft-nv.clientWidth/2+on.offsetWidth/2;
  document.querySelectorAll('.periods').forEach(r=>{const o=r.querySelector('.on');if(o&&r.scrollWidth>r.clientWidth)r.scrollLeft=o.offsetLeft-r.clientWidth/2+o.offsetWidth/2});
}
function countUp(){const els=document.querySelectorAll('[data-n]');if(!els.length||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const t0=performance.now();
  const step=t=>{const k=Math.min(1,(t-t0)/900),e=1-Math.pow(1-k,3);els.forEach(el=>{const v=+el.dataset.n;el.textContent=el.dataset.f==='rs'?rs(v*e):nf(v*e)});if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)}

/* ---------- install app ---------- */
let instEvt=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEvt=e;rerender()});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const installH=()=>standalone()?'':instEvt?`<div class="inst"><span>Install this app on this device for one-tap opening and offline billing.</span><button class="btn p" data-a="install">Install app</button></div>`:isIOS?`<div class="inst"><span>To install on iPhone: tap the Share button in Safari, then "Add to Home Screen".</span></div>`:`<div class="inst"><span>To install: open the browser menu (⋮) and choose "Install app" or "Add to Home screen".</span></div>`;

/* ---------- device login / setup ---------- */
const deviceLoginV=()=>`<div class="wrap auth"><div class="card"><div class="brand" style="color:var(--pri)">${flame}<h2 style="margin:0">Shop sign-in</h2></div><p class="muted">Sign in once on this device with the shop account. After that, staff log in with their PIN.</p><label for="de">Shop username or email</label><input id="de" type="text" autocomplete="username" autocapitalize="none" placeholder="e.g. admin"><label for="dp">Password</label><input id="dp" type="password" autocomplete="current-password"><div class="acts"><button class="btn p big w" data-a="devlogin">Sign in</button></div></div>${installH()}</div>`;
const setupV=()=>`<div class="wrap auth" style="max-width:640px"><div class="card"><h2 style="margin-top:0">First-time setup</h2><p class="muted">Enter the shop details and the two users. You can change all of this later in Settings.</p>
  <div class="grid2"><div><label for="su_n">Shop name</label><input id="su_n" placeholder="e.g. Hasnain Tikka & BBQ"></div><div><label for="su_t">Tagline on bill (optional)</label><input id="su_t" placeholder="e.g. Tikka · Boti · Kabab"></div>
  <div><label for="su_on">Owner name</label><input id="su_on"></div><div><label for="su_op">Owner PIN (4 digits)</label><input id="su_op" inputmode="numeric" maxlength="4"></div>
  <div><label for="su_cn">Cashier name</label><input id="su_cn"></div><div><label for="su_cp">Cashier PIN (4 digits)</label><input id="su_cp" inputmode="numeric" maxlength="4"></div></div>
  <label style="display:flex;gap:10px;align-items:center;color:var(--ink)"><input id="su_m" type="checkbox" checked style="width:24px;min-height:24px">Add the starter tikka & BBQ menu with photos (rates can be changed later)</label>
  <div class="acts"><button class="btn p big" data-a="setup">Create shop</button></div></div></div>`;

/* ---------- PIN login ---------- */
function loginV(){
  const info={owner:['Full access: billing, opening cash and shift closing','Only role that can change menu, rates and discounts','Daily, weekly, monthly, yearly sales','Item-wise report, cash and shifts','Void approvals, backups and settings'],cashier:['Makes bills: tap item, rate fills in','Takes payment now, or keeps dine-in bills pending','Cash in drawer, expenses, shift closing','Cannot change rates or give discounts']};
  return `<div class="lgbg"><section class="hero"><div class="wrap" style="grid-template-columns:minmax(0,1fr);padding-bottom:28px"><div><h1>${esc(shop().name)}</h1><p style="margin-bottom:0">Who is logging in?</p></div></div></section>
  <main class="wrap"><div class="roles" style="margin-top:20px">${S.users.map(u=>`<button class="role" data-a="pick" data-u="${u.id}"><span class="k">${esc(ROLE[u.role]||u.role)}</span><b>${esc(u.name)}</b><ul>${(info[u.role]||[]).map(x=>`<li>${x}</li>`).join('')}</ul></button>`).join('')}</div>${installH()}${DEV?'<div class="inst" style="margin-top:12px"><span>Developer tools</span><button class="btn" data-a="devopen">Open</button></div>':''}<div class="inst" style="margin-top:12px;font-size:14px"><span>App version ${VER}</span></div></main></div>`;
}
function pinV(){const u=S.users.find(x=>x.id===loginU);return `<h3>${esc(u.name)} · ${esc(ROLE[u.role])}</h3><p class="muted">Enter your 4-digit PIN.</p><div class="dots">${[0,1,2,3].map(i=>`<i class="${i<pin.length?'f':''}"></i>`).join('')}</div><div class="pinpad">${['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(k=>`<button data-a="key" data-k="${k}" aria-label="${k==='⌫'?'Delete':k==='C'?'Clear':k}">${k}</button>`).join('')}</div><div class="acts"><button class="btn" data-a="close">Cancel</button></div>`}

/* ---------- ORDER ---------- */
const actMenu=()=>S.menu.filter(m=>m.on!==false);
const photo=m=>{const u=m.img||autoPhoto(m.name,m.cat);return u&&!/^(https?:|data:)/.test(u)?new URL(u,location.href).href:u};
const cats=()=>['All',...new Set(actMenu().map(m=>m.cat))].map(c=>`<button class="${c===oc?'on':''}" data-a="cat" data-c="${esc(c)}">${esc(c)}</button>`).join('');
const gridH=()=>{const q=oq.trim().toLowerCase();const l=actMenu().filter(m=>(oc==='All'||m.cat===oc)&&(!q||m.name.toLowerCase().includes(q)));return l.length?l.map(m=>{const ph=photo(m);return `<button class="item${cart[m.id]?' in':''}${ph?' ph':''}"${ph?` style="--ph:url('${esc(ph)}')"`:''} data-a="add" data-id="${m.id}"><span>${esc(m.name)}</span><b>${rs(m.price)}</b>${cart[m.id]?`<span class="q">${cart[m.id]}</span>`:''}</button>`}).join(''):'<p class="muted">No item found.</p>'};
const cartTotal=()=>Object.entries(cart).reduce((a,[id,q])=>{const m=S.menu.find(x=>x.id===id);return a+(m?m.price*q:0)},0);
const cartCount=()=>Object.values(cart).reduce((a,b)=>a+b,0);
function cartH(){const ids=Object.keys(cart).filter(id=>S.menu.some(m=>m.id===id));
  const eb=editId&&bill(editId);
  return `<div class="card">${eb?`<div class="note" style="margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span>Editing pending bill <b>#${eb.no}</b></span><button class="btn sm" data-a="editcancel">Cancel edit</button></div>`:''}<h3>${eb?'Edit order':'New order'}</h3><div class="seg">${['Dine-in','Takeaway','Delivery'].map(t=>`<button class="${ot===t?'on':''}" data-a="ot" data-v="${t}">${t}</button>`).join('')}</div>
  ${ot==='Dine-in'?`<label>Table number</label><div class="tables">${Array.from({length:nTables()},(_,i)=>`<button class="${+otab===i+1?'on':''}" data-a="tbl" data-v="${i+1}">${i+1}</button>`).join('')}</div>`:''}
  ${ot!=='Dine-in'?`<div class="stack2" style="margin-top:10px"><input id="cn" placeholder="Customer name${ot==='Takeaway'?' (optional)':''}" value="${esc(ocu.n)}">${ot==='Delivery'?`<input id="cp" placeholder="Phone number" inputmode="tel" value="${esc(ocu.p)}"><input id="ca" placeholder="Address" value="${esc(ocu.a)}">`:''}</div>`:''}
  <div class="lines">${ids.length?ids.map(id=>{const m=S.menu.find(x=>x.id===id);return `<div class="ln"><div class="nm">${esc(m.name)}<small>${rs(m.price)} × ${cart[id]} = <b>${rs(m.price*cart[id])}</b></small></div><div class="qty"><button data-a="dec" data-id="${id}" aria-label="Decrease">−</button><span>${cart[id]}</span><button data-a="add" data-id="${id}" aria-label="Increase">+</button></div></div>`}).join(''):'<p class="muted">Tap an item from the menu. The rate fills in automatically.</p>'}</div>
  <div class="tot"><span>Total (${cartCount()} items)</span><b>${rs(cartTotal())}</b></div>
  <button class="btn ok big w" data-a="send" data-v="pay"${ids.length?'':' disabled'}>${editId?'Update & take payment':'Confirm & take payment'}</button>
  <button class="btn p w" data-a="send" data-v="later" style="margin-top:8px"${ids.length?'':' disabled'}>${editId?'Update bill, pay later':'Save bill, pay later'}</button>
  <div class="acts" style="justify-content:space-between"><small class="muted">${isOwner()?'':'Only the owner can change rates.'}</small><button class="btn sm" data-a="clear"${ids.length?'':' disabled'}>Clear</button></div>${keysH()}</div>`}
const mbarH=()=>cartCount()?`<span>${cartCount()} items</span><b>${rs(cartTotal())}</b><button class="btn p" data-a="tocart">View order</button>`:'<span>Tap an item to add it</span>';
V.order=()=>`<div class="order"><section><div class="tools"><div class="chips" id="cats">${cats()}</div>${isOwner()?'<button class="btn sm" data-a="medit" data-id="">+ New item</button>':''}<input id="q" type="search" placeholder="Search items" value="${esc(oq)}" aria-label="Search items"></div><div class="grid" id="grid">${gridH()}</div></section><aside class="cart" id="cart">${cartH()}</aside></div><div class="mbar" id="mbar">${mbarH()}</div>`;
const refreshOrder=()=>{if(!$('#grid'))return render();$('#cats').innerHTML=cats();$('#grid').innerHTML=gridH();$('#cart').innerHTML=cartH();$('#mbar').innerHTML=mbarH()};

/* ---------- CASHIER ---------- */
const limitsH=()=>isOwner()?'':`<div class="card"><h3>Cashier limits</h3><ul class="limits"><li>Can make bills and take payment, but cannot change rates or the menu.</li><li>Cannot give any discount. A discount is applied only with the owner's PIN.</li><li>Cannot edit or delete a paid bill. Can only send a void request to the owner.</li><li>Maximum ${rs(S.set.exp)} per expense entry. More needs the owner's PIN.</li><li>Sees only the current shift, not the full reports.</li></ul></div>`;
const startH=()=>`<div class="two" style="margin-top:18px"><div class="card"><h3>Shift is closed</h3><p class="muted">Count the cash in the drawer and enter it as opening cash to start.</p><label for="oc">Opening cash (Rs)</label><input id="oc" type="number" inputmode="numeric" value="${(S.shifts.find(s=>s.closeAt)||{}).counted??0}"><div class="acts"><button class="btn p big" data-a="startshift">Start shift</button></div></div>${limitsH()}</div>`;
const shiftStrip=sh=>{const s=shStats(sh);return `<div class="stats">${stat('Opening cash',s.open)}${stat('Cash sales',s.cash)}${stat('Online (JazzCash / card)',s.online)}${stat('Expenses',s.exp)}${stat('Cash in drawer',s.expected,'hi')}</div>`};
V.counter=()=>{const sh=openShift();const l=bills().filter(b=>b.status==='pending').sort((a,b)=>a.t-b.t);
  return `${sh?shiftStrip(sh):'<div class="note">Shift is closed. Start the shift in the '+shiftTab()+' tab before taking payments.</div>'}<h2>Pending bills (${l.length})</h2>${l.length?`<div class="pend">${l.map(b=>`<div class="pbw"><button class="pb" data-a="pay" data-id="${b.id}"><span class="h"><span>#${b.no}</span><span class="muted">${b.day!==today?dl(b.t)+' ':''}${tm(b.t)}</span></span><span>${where_(b)}</span><b>${rs(b.total)}</b><small class="muted">${b.lines.length} items${b.edits?` · edited ${b.edits}×`:''}</small></button><div class="pbact"><button class="btn sm" data-a="editbill" data-id="${b.id}">Edit</button><button class="btn sm" data-a="view" data-id="${b.id}" data-k="kot">KOT</button><button class="btn sm p" data-a="pay" data-id="${b.id}">Take payment</button></div></div>`).join('')}</div>`:'<p class="muted">No pending bills. Bills saved with "pay later" appear here.</p>'}`};
V.cash=()=>{const sh=openShift();if(!sh)return startH();const s=shStats(sh);const ex=S.exps.filter(e=>e.shift===sh.id).sort((a,b)=>b.t-a.t);
  return `${shiftStrip(sh)}<div class="two" style="margin-top:18px"><div class="card"><h3>Expense (cash out)</h3><label for="ea">Amount (Rs)</label><input id="ea" type="number" inputmode="numeric" placeholder="e.g. 1200"><label for="en">For</label><select id="en">${expCats().map(x=>`<option>${esc(x)}</option>`).join('')}</select><label for="edt">Details / name (optional)</label><input id="edt" placeholder="e.g. Given to Ali, 2 bags charcoal">${isOwner()?'':`<label for="ep">Owner PIN (only above ${rs(S.set.exp)})</label><input id="ep" type="password" inputmode="numeric" placeholder="If required">`}<div class="acts"><button class="btn p" data-a="addexp">Save expense</button></div>
  ${ex.length?`<table style="margin-top:12px"><tbody>${ex.map(e=>`<tr><td>${tm(e.t)}</td><td>${esc(e.note)}${e.det?`<br><small class="muted">${esc(e.det)}</small>`:''}</td><td class="n">${rs(e.amt)}</td></tr>`).join('')}</tbody></table>`:''}</div>
  <div class="card"><h3>Close shift</h3>${pendWarn(pendInfo())}<p class="muted">Shift running since ${tm(sh.openAt)}, ${s.bills} bills paid. Count the drawer and enter the amount.</p><div class="sum"><div><span>Opening cash</span><b>${rs(s.open)}</b></div><div><span>+ Cash sales</span><b>${rs(s.cash)}</b></div><div><span>− Expenses</span><b>${rs(s.exp)}</b></div><div class="big"><span>= Expected</span><b>${rs(s.expected)}</b></div></div><label for="cc">Actual cash in drawer (Rs)</label><input id="cc" type="number" inputmode="numeric" placeholder="Count and enter"><div id="cdiff" class="sum" hidden></div><div class="acts"><button class="btn p big" data-a="closeshift">Close shift</button></div></div></div>${limitsH()}`};
V.paid=()=>{const l=bills().filter(b=>b.day===today&&(b.status==='paid'||b.status==='void')).sort((a,b)=>(b.paidAt||b.t)-(a.paidAt||a.t));const rq=new Set(S.reqs.map(r=>r.billId));
  return `<div class="rowh"><h2>Today's paid bills (${l.length})</h2><div class="custom" style="margin:0;align-items:flex-end"><label>Reprint bill no.<input id="rpn" type="number" inputmode="numeric" placeholder="e.g. 12" style="width:120px"></label><button class="btn" data-a="rpfind">Reprint</button></div></div><p class="muted">A paid bill cannot be edited. If an item was added by mistake, use Return item and give the money back. Use Reprint if a printed bill is lost.</p><div class="card">${l.length?`<table class="stack"><thead><tr><th>Bill</th><th>Time</th><th>Order</th><th>Payment</th><th class="n">Total</th><th>Status</th><th></th></tr></thead><tbody>${l.map(b=>`<tr><td><b>#${b.no}</b></td><td>${tm(b.paidAt||b.t)}</td><td>${where_(b)}</td><td>${esc(b.method||'')}${b.disc?` · ${b.disc}% off`:''}</td><td class="n">${rs(b.total)}${retTag(b)}</td><td>${chip(b.status)}</td><td><button class="btn sm" data-a="view" data-id="${b.id}" data-k="bill">Reprint</button> ${b.status==='paid'?`<button class="btn sm" data-a="retopen" data-id="${b.id}">Return item</button> `:''}${b.status==='paid'?isOwner()?`<button class="btn sm" data-a="ovoid" data-id="${b.id}">Void</button>`:(rq.has(b.id)?'<span class="chip warn">Request sent</span>':`<button class="btn sm" data-a="vreq" data-id="${b.id}">Void request</button>`):''}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No paid bills yet today.</p>'}</div>${retCard(l)}`};

/* ---------- OWNER DASHBOARD (from daily summary docs) ---------- */
function range(){const n=bNow(),t0=day0(n);let a,b=day0(n,1);
  if(rp==='today')a=t0;else if(rp==='yest'){a=day0(n,-1);b=t0}else if(rp==='week')a=day0(n,-((new Date(n).getDay()+6)%7));else if(rp==='month'){const d=new Date(n);a=+new Date(d.getFullYear(),d.getMonth(),1)}else if(rp==='year')a=+new Date(new Date(n).getFullYear(),0,1);else{a=parseDay(rf);b=day0(parseDay(rt),1);if(!(b>a))b=day0(a,1)}
  return[a,b]}
const daysIn=(a,b)=>{const o=[];for(let d=a;d<b;d=day0(d,1))o.push(dk(d));return o};
let loadingDays=false;
async function ensureDays(a,b){const need=daysIn(a,b).filter(k=>!S.dayLoaded[k]);if(!need.length||loadingDays)return !need.length;loadingDays=true;
  try{const s=await getDocs(query(C('days'),where('d','>=',need[0]),where('d','<=',need[need.length-1])));need.forEach(k=>{S.dayLoaded[k]=true;if(k!==today)S.days[k]=null});s.docs.forEach(d=>{if(d.id!==today)S.days[d.id]=d.data()})}
  catch(e){logErr(e,'days');toast('Could not load report: '+(e.code||e.message))}finally{loadingDays=false}rerender();return false}
function aggRange(a,b,upToHour){const o={tot:0,n:0,qty:0,disc:0,vn:0,vt:0,h:Array(24).fill(0),it:{},ty:{},py:{},ct:{},per:[],wh:Array.from({length:7},()=>Array(24).fill(0))};
  daysIn(a,b).forEach(k=>{const d=S.days[k];const dt=parseDay(k);let dayTot=0;if(d){
    const hs=Object.entries(d.h||{});
    if(upToHour!=null){hs.forEach(([h,v])=>{if(+h<upToHour){o.tot+=v;o.h[+h]+=v;dayTot+=v}});return void o.per.push({d:dt,v:dayTot})}
    o.tot+=d.tot||0;o.n+=d.n||0;o.qty+=d.qty||0;o.disc+=d.disc||0;o.vn+=d.vn||0;o.vt+=d.vt||0;dayTot=d.tot||0;
    hs.forEach(([h,v])=>{o.h[+h]+=v;o.wh[(new Date(dt).getDay()+6)%7][+h]+=v});
    Object.entries(d.it||{}).forEach(([id,x])=>{const k2=o.it[id]||(o.it[id]={id,nm:x.nm,q:0,v:0});k2.q+=x.q||0;k2.v+=x.v||0;k2.nm=x.nm||k2.nm});
    ['ty','py','ct'].forEach(f=>Object.entries(d[f]||{}).forEach(([k3,v])=>{if(v)o[f][k3]=(o[f][k3]||0)+v}))}
    o.per.push({d:dt,v:dayTot})});
  o.avg=o.n?o.tot/o.n:0;return o}
function buckets(o,a,b){const span=(b-a)/864e5,out=[];
  if(span<=1.01){let s=o.h.findIndex(v=>v>0),e=23-[...o.h].reverse().findIndex(v=>v>0);if(s<0){s=12;e=23}s=Math.min(s,13);for(let i=s;i<=e;i++)out.push({l:hr(i),s:(i%12||12)+(i<12?'a':'p'),v:o.h[i]})}
  else if(span<=62)o.per.forEach(p=>out.push({l:new Date(p.d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),s:span<=8?new Date(p.d).toLocaleDateString('en-GB',{weekday:'short'}):String(new Date(p.d).getDate()),v:p.v}));
  else{const m={};o.per.forEach(p=>{const d=new Date(p.d),k=d.getFullYear()*12+d.getMonth();(m[k]=m[k]||{d,v:0}).v+=p.v});Object.values(m).forEach(x=>out.push({l:x.d.toLocaleDateString('en-GB',{month:'long',year:'numeric'}),s:x.d.toLocaleDateString('en-GB',{month:'short'}),v:x.v}));while(out.length>1&&!out[0].v)out.shift()}
  return out}
function bars(bk){const mx=Math.max(1,...bk.map(b=>b.v));const step=Math.ceil(bk.length/14);const pk=bk.findIndex(b=>b.v===mx);
  return `<div class="chart">${bk.map((b,i)=>`<div class="col"><div class="tip">${esc(b.l)}<br><b>${rs(b.v)}</b></div><div class="bw"><i class="${i===pk?'pk':''}" style="height:${(b.v/mx*100).toFixed(1)}%;--i:${i}">${i===pk&&b.v?`<em>${rk(b.v)}</em>`:''}</i></div><span>${i%step===0?esc(b.s):''}</span></div>`).join('')}</div>`}
function spark(cur,prev){const n=Math.max(cur.length,2);const mx=Math.max(1,...cur,...prev);const pt=(v,i)=>`${(i/(n-1)*600).toFixed(1)},${(112-v/mx*100).toFixed(1)}`;
  const c=cur.length>1?cur:[cur[0]||0,cur[0]||0];const line=c.map(pt).join(' L');const pl=prev.length>1?prev.slice(0,n).map(pt).join(' L'):'';
  return `<svg class="spark" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2b632" stop-opacity=".45"/><stop offset="1" stop-color="#f2b632" stop-opacity="0"/></linearGradient></defs>${pl?`<path class="pv" d="M${pl}"/>`:''}<path class="ar" d="M0,120 L${line} L${((c.length-1)/(n-1)*600).toFixed(1)},120Z"/><path class="ln2" pathLength="1" d="M${line}"/></svg>`}
function donut(title,obj){const e=Object.entries(obj).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);const tot=e.reduce((a,x)=>a+x[1],0);let off=25;
  const segs=e.map(([k,v],i)=>{const p=v/tot*100;const s=`<circle class="s" cx="21" cy="21" r="15.915" stroke="${PAL[i%PAL.length]}" stroke-dasharray="${Math.max(0,p-.6).toFixed(2)} ${(100-p+.6).toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/>`;off-=p;return s}).join('');
  return `<div class="card"><h3>${title}</h3>${tot?`<div class="donut"><svg viewBox="0 0 42 42" role="img" aria-label="${title}"><circle cx="21" cy="21" r="15.915" fill="none" stroke="var(--line)" stroke-width="6"/>${segs}<text x="21" y="21" text-anchor="middle" font-size="5.5" font-weight="700" fill="currentColor" font-family="Outfit,sans-serif">${rk(tot)}</text><text x="21" y="26.5" text-anchor="middle" font-size="3.2" fill="currentColor" opacity=".6">total Rs</text></svg><div class="lg">${e.map(([k,v],i)=>`<div><i style="background:${PAL[i%PAL.length]}"></i><span>${esc(k)}</span><b>${Math.round(v/tot*100)}%</b></div>`).join('')}</div></div>`:'<p class="muted">No sales in this period.</p>'}</div>`}
function heat(o){const g=o.wh;const hrs=[];for(let h=0;h<24;h++)if(g.some(r=>r[h]))hrs.push(h);if(!hrs.length)return '';const H=[];for(let h=hrs[0];h<=hrs[hrs.length-1];h++)H.push(h);const mx=Math.max(1,...g.flat());let i=0;
  return `<div class="card"><h3>Busy hours</h3><p class="muted" style="margin:-4px 0 12px">Darker = more sales. Plan staff and grill prep around the dark blocks.</p><div class="scroll"><div class="heat" style="grid-template-columns:40px repeat(${H.length},minmax(18px,1fr));min-width:${40+H.length*20}px"><span></span>${H.map(h=>`<span class="hh">${h%12||12}${h<12?'a':'p'}</span>`).join('')}${g.map((r,d)=>`<span class="h">${WD[d]}</span>${H.map(h=>`<div title="${WD[d]} ${hr(h)}: ${rs(r[h])}" style="--i:${i++};background:${r[h]?`rgba(var(--pri-rgb),${(.12+r[h]/mx*.88).toFixed(2)})`:'var(--bg)'}"></div>`).join('')}`).join('')}</div></div></div>`}
const delta=(c,p,inv)=>{if(!p)return c?'<span class="pill nt">new</span>':'<span class="pill nt">0%</span>';const d=Math.round((c-p)/p*100);const good=inv?d<=0:d>=0;return `<span class="pill ${d===0?'nt':good?'up':'dn'}">${d>0?'▲':d<0?'▼':''} ${Math.abs(d)}%</span>`};
const kpi=(i,ic,l,v,f,p,inv,hi)=>`<div class="kpi${hi?' hi':''}" style="--i:${i}"><div class="t"><span class="ic">${icon(ic)}</span>${l}</div><b data-n="${v}" data-f="${f}">${f==='rs'?rs(v):nf(v)}</b>${p===null?'<small>Right now, current shift</small>':p===undefined?'':`<div>${delta(v,p,inv)} <small class="muted">vs ${f==='rs'?rs(p):nf(p)}</small></div>`}</div>`;
const PN={today:'Today',yest:'Yesterday',week:'This week',month:'This month',year:'This year',custom:'Custom dates'};
const PV={today:'yesterday',yest:'the day before',week:'last week',month:'last month',year:'last year',custom:'the previous period'};
V.rep=()=>{const[a,b]=range();const len=b-a,multi=len>864e5*1.01,pa=a-len;
  const ok1=daysIn(a,b).every(k=>S.dayLoaded[k]),ok2=daysIn(pa,a).every(k=>S.dayLoaded[k]);
  const head=`<section class="rhero"><div class="periods">${Object.keys(PN).map(k=>`<button class="${rp===k?'on':''}" data-a="rp" data-v="${k}">${PN[k]}</button>`).join('')}</div>${rp==='custom'?`<div class="custom"><label>From<input type="date" id="rf" value="${rf}"></label><label>To<input type="date" id="rt" value="${rt}"></label><button class="btn" data-a="rgo">Show</button></div>`:''}`;
  if(!ok1||!ok2){ensureDays(Math.min(pa,a),b);return head+'<p class="loading">Loading report...</p></section>'}
  const C1=aggRange(a,b);const isNow=bNow()<b&&bNow()>=a;const P=isNow&&!multi?aggRange(pa,a,new Date().getHours()+1):aggRange(pa,isNow?pa+(day0(bNow(),1)-a):a);
  const bk=buckets(C1,a,b),pbk=buckets(aggRange(pa,a),pa,a);
  const il=Object.values(C1.it).filter(i=>i.q>0).sort((x,y)=>isort==='q'?y.q-x.q:y.v-x.v);const mx=Math.max(1,...il.map(i=>isort==='q'?i.q:i.v));
  const sh=openShift(),ss=sh?shStats(sh):null;const req=S.reqs.length;
  const ph=C1.h.indexOf(Math.max(...C1.h));const best=bk.reduce((m,x)=>x.v>m.v?x:m,{v:0});
  const mains=Object.values(C1.it).filter(i=>{const c=(S.menu.find(m=>m.id===i.id)||{}).cat;return c==='BBQ'||c==='Rolls'}).sort((x,y)=>y.q-x.q);
  const topT=Object.entries(C1.ty).sort((x,y)=>y[1]-x[1])[0];const top5=Object.values(C1.it).sort((x,y)=>y.v-x.v).slice(0,5),t5max=Math.max(1,...top5.map(t=>t.v));
  const dTot=P.tot?Math.round((C1.tot-P.tot)/P.tot*100):null;
  const ins=[['Peak hour',C1.tot?hr(ph):'—',C1.tot?rs(C1.h[ph])+' in sales':''],multi?['Best '+(len<=62*864e5?'day':'month'),best.v?best.l:'—',best.v?rs(best.v):'']:['Top order type',topT?topT[0]:'—',topT?rs(topT[1]):''],['Top BBQ item',mains[0]?mains[0].nm:'—',mains[0]?nf(mains[0].q)+' sold':''],['Bills',nf(C1.n),C1.n?'Average '+rs(C1.avg):'']];
  return `${head}<div class="rtop"><div><div class="lbl">${PN[rp]} · ${dl(a)}${multi?' – '+dl(b-1):''} · ${C1.n} bills</div><h1 class="headline" data-n="${C1.tot}" data-f="rs">${rs(C1.tot)}</h1><div>${dTot===null?'':`<span class="pill ${dTot>=0?'up':'dn'}">${dTot>=0?'▲':'▼'} ${Math.abs(dTot)}%</span> <span style="opacity:.8">vs ${PV[rp]} up to the same time (${rs(P.tot)})</span>`}</div></div>
  <div>${spark(bk.map(x=>x.v),pbk.map(x=>x.v))}<div class="legend"><span><i></i>${PN[rp]}</span><span><i class="d"></i>${PV[rp][0].toUpperCase()+PV[rp].slice(1)}</span></div></div></div></section>
  ${req?`<div class="note"><span>${req} void request${req>1?'s are':' is'} waiting for your approval.</span><button class="btn sm" data-a="tab" data-t="bills">Review</button></div>`:''}
  <div class="kpis">${kpi(0,'bill','Bills',C1.n,'n',isNow&&!multi?undefined:P.n)}${kpi(1,'avg','Average bill',C1.avg,'rs',isNow&&!multi?undefined:P.avg)}${kpi(2,'bag','Items sold',C1.qty,'n',isNow&&!multi?undefined:P.qty)}${kpi(3,'tag','Discount given',C1.disc,'rs',isNow&&!multi?undefined:P.disc,true)}${kpi(4,'x','Voided bills',C1.vn,'n',isNow&&!multi?undefined:P.vn,true)}${ss?kpi(5,'cash','Cash in drawer',ss.expected,'rs',null,false,true):''}</div>
  <div class="insights">${ins.map((x,i)=>`<div class="ins" style="--i:${i}"><span>${x[0]}</span><b>${esc(x[1])}</b><br><small>${esc(x[2])}</small></div>`).join('')}</div>
  <div class="card" style="margin-top:16px"><h3>${!multi?'Sales by hour':len<=62*864e5?'Sales by day':'Sales by month'}</h3>${bars(bk)}</div>
  <div class="rowh"><h2>Top 5 sellers</h2><small class="muted">By sales amount</small></div>
  <div class="tops">${top5.length?top5.map((t,i)=>`<div class="top" style="--i:${i}"><span class="rk">${i+1}</span><div class="nm">${esc(t.nm)}</div><b>${rs(t.v)}</b><small class="muted">${nf(t.q)} sold · ${C1.tot?Math.round(t.v/C1.tot*100):0}% of sales</small><div class="track"><i style="width:${(t.v/t5max*100).toFixed(1)}%;background:${i?PAL[i%PAL.length]:'#f2b632'}"></i></div></div>`).join(''):'<p class="muted">No sales in this period.</p>'}</div>
  <div class="three" style="margin-top:16px">${donut('Order type',C1.ty)}${donut('Payment method',C1.py)}${donut('Category',C1.ct)}</div>
  ${multi?`<div style="margin-top:16px">${heat(C1)}</div>`:''}
  <div class="rowh"><h2>Item-wise sales</h2><div class="periods"><button class="${isort==='q'?'on':''}" data-a="isort" data-v="q">By quantity</button><button class="${isort==='v'?'on':''}" data-a="isort" data-v="v">By amount</button></div></div>
  <div class="card"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Sales</th><th style="width:28%">Share</th></tr></thead><tbody>${il.length?il.map(i=>`<tr><td>${esc(i.nm)}</td><td class="n"><b>${nf(i.q)}</b></td><td class="n">${rs(i.v)}</td><td><div class="share"><i style="width:${((isort==='q'?i.q:i.v)/mx*100).toFixed(1)}%"></i></div></td></tr>`).join(''):'<tr><td colspan="4" class="muted">No sales in this period.</td></tr>'}</tbody></table></div>`};

/* ---------- OWNER: MENU ---------- */
let rlogUnsub=null;
V.menu=()=>{if(!rlogUnsub)rlogUnsub=onSnapshot(query(C('rlog'),orderBy('t','desc'),limit(30)),s=>{S.rlog=s.docs.map(d=>d.data());if(tab==='menu')rerender()});
  const cs=[...new Set(S.menu.map(m=>m.cat))];
  return `<div class="rowh"><h2>Menu & rate list</h2><button class="btn p" data-a="medit" data-id="">+ New item</button></div><p class="muted">A rate changed here shows up on the order screen immediately. Old bills keep the rate they were billed at.</p>
  ${cs.map(c=>`<div class="card" style="margin-top:12px"><h3>${esc(c)}</h3><table class="stack"><thead><tr><th>Item</th><th class="n">Rate</th><th>Status</th><th></th></tr></thead><tbody>${S.menu.filter(m=>m.cat===c).map(m=>`<tr><td>${esc(m.name)}</td><td class="n"><b>${rs(m.price)}</b></td><td>${m.on!==false?'<span class="chip ok">Available</span>':'<span class="chip x">Hidden</span>'}</td><td><button class="btn sm" data-a="medit" data-id="${m.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`).join('')}
  <h2>Rate change history</h2><div class="card">${S.rlog.length?`<table class="stack"><thead><tr><th>Date</th><th>Item</th><th class="n">Old</th><th class="n">New</th><th>Changed by</th></tr></thead><tbody>${S.rlog.map(r=>`<tr><td>${dl(r.t)} ${tm(r.t)}</td><td>${esc(r.name)}</td><td class="n">${rs(r.from)}</td><td class="n"><b>${rs(r.to)}</b></td><td>${esc(r.by)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No rate changes yet.</p>'}</div>`};
// Item photo in the edit form. mImg: '' = automatic from the name, otherwise a gallery path or an uploaded picture (small data: URL).
let mImg='';
const mPhoto=()=>photo({img:mImg,name:$('#mn').value.trim(),cat:$('#mc').value==='__new'?$('#mc2').value:$('#mc').value});
function mphUpd(){const u=mPhoto(),b=$('#mph');b.style.backgroundImage=u?`url('${u}')`:'';b.textContent=u?'':'No photo';$('#mphn').textContent=mImg?(mImg.startsWith('data:')?'Your own photo':'Chosen photo'):'Automatic, from the item name';document.querySelectorAll('#mgal button').forEach(x=>x.classList.toggle('on',x.dataset.u===mImg))}
async function readPhoto(f){const url=URL.createObjectURL(f);try{const im=new Image();im.src=url;await im.decode();const c=document.createElement('canvas');c.width=360;c.height=270;const k=Math.max(360/im.naturalWidth,270/im.naturalHeight),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,360,270);x.imageSmoothingQuality='high';x.drawImage(im,(360-im.naturalWidth*k)/2,(270-im.naturalHeight*k)/2,im.naturalWidth*k,im.naturalHeight*k);return c.toDataURL('image/jpeg',.82)}finally{URL.revokeObjectURL(url)}}
function meditV(id){const m=S.menu.find(x=>x.id===id)||{name:'',cat:(S.menu[0]||{}).cat||'BBQ',price:'',on:true};const cs=[...new Set(S.menu.map(x=>x.cat))];if(!cs.length)cs.push('BBQ');
  return `<h3>${id?'Edit item':'New item'}</h3><label for="mn">Item name</label><input id="mn" value="${esc(m.name)}"><label for="mc">Category</label><select id="mc">${cs.map(c=>`<option${c===m.cat?' selected':''}>${esc(c)}</option>`).join('')}<option value="__new">+ New category</option></select><input id="mc2" placeholder="New category name" hidden style="margin-top:8px"><label for="mp">Rate (Rs)</label><input id="mp" type="number" inputmode="numeric" value="${esc(m.price)}"><label style="display:flex;gap:10px;align-items:center;color:var(--ink)"><input id="mo" type="checkbox" ${m.on!==false?'checked':''} style="width:24px;min-height:24px">Available (show on menu)</label>
  <div class="mphr"><div id="mph" class="mph"></div><div><b>Photo</b><small id="mphn" class="muted"></small><div class="mphb"><button class="btn sm" data-a="mpgal">Choose photo</button><button class="btn sm" data-a="mpup">Upload</button><button class="btn sm" data-a="mpauto">Automatic</button></div></div></div><input id="mpf" type="file" accept="image/*" hidden><div id="mgal" class="mgal" hidden>${GALLERY.map(u=>`<button data-a="mppick" data-u="${u}" style="background-image:url('${u}')" aria-label="${u.slice(4,-5).replace(/-/g,' ')}"></button>`).join('')}</div>
  <div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="msave">Save</button></div>`}

/* ---------- OWNER: BILLS ---------- */
async function loadDayBills(){const k=bd;dayBillsKey=k;dayBills=null;rerender();try{const s=await getDocs(query(C('bills'),where('day','==',k)));if(dayBillsKey===k){dayBills=s.docs.map(billIn);rerender()}}catch(e){logErr(e,'daybills');toast('Could not load bills')}}
V.bills=()=>{const rq=S.reqs;let l;if(bd===today)l=bills().filter(b=>b.day===today);else{if(dayBillsKey!==bd)loadDayBills();l=dayBills}
  const reqH=rq.length?`<h2>Void requests (${rq.length})</h2>${rq.map(r=>{const x=bill(r.billId)||{};return `<div class="card req" style="margin-bottom:10px"><div class="rowh" style="margin:0"><div><b>Bill #${esc(r.no)} · ${rs(r.total)}</b><br><span class="muted">Sent by ${esc(r.by)} at ${tm(r.t)}: "${esc(r.reason)}"</span></div><div class="acts" style="margin:0">${x.id?`<button class="btn sm" data-a="view" data-id="${r.billId}" data-k="bill">View bill</button>`:''}<button class="btn sm" data-a="rqno" data-id="${r.id}">Reject</button><button class="btn sm p" data-a="rqok" data-id="${r.id}">Approve void</button></div></div></div>`}).join('')}`:'';
  const filt=l?(bs==='all'?l:l.filter(x=>x.status===bs)).sort((x,y)=>y.t-x.t):null;
  return `${reqH}<div class="rowh"><h2>Bills</h2><div class="custom" style="margin:0"><label>Date<input type="date" id="bd" value="${bd}"></label><label>Status<select id="bs">${[['all','All'],['paid','Paid'],['pending','Pending'],['void','Void'],['cancel','Cancelled']].map(([k,v])=>`<option value="${k}"${bs===k?' selected':''}>${v}</option>`).join('')}</select></label><button class="btn" data-a="xlsx">Download Excel</button></div></div>
  <div class="card">${!filt?'<p class="loading">Loading...</p>':filt.length?`<table class="stack"><thead><tr><th>Bill</th><th>Time</th><th>Order</th><th>Cashier</th><th class="n">Total</th><th>Status</th><th></th></tr></thead><tbody>${filt.map(x=>`<tr><td><b>#${x.no}</b></td><td>${tm(x.t)}</td><td>${where_(x)}</td><td>${esc(x.cashier||x.maker||'')}${x.method?' · '+esc(x.method):''}</td><td class="n">${rs(x.total)}${x.disc?`<br><small class="muted">${x.disc}% off</small>`:''}${retTag(x)}</td><td>${chip(x.status)}${x.voidReason?`<br><small class="muted">${esc(x.voidReason)}</small>`:''}</td><td><button class="btn sm" data-a="view" data-id="${x.id}" data-k="bill">Bill</button> ${x.status==='paid'?`<button class="btn sm" data-a="ovoid" data-id="${x.id}">Void</button>`:x.status==='pending'?`<button class="btn sm" data-a="ovoid" data-id="${x.id}">Cancel</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No bills on this date.</p>'}</div>${retCard(filt)}`};

/* ---------- OWNER: SHIFTS ---------- */
V.shifts=()=>{const sh=openShift();const l=S.shifts.filter(s=>s.closeAt);
  return `<h2>Current shift</h2>${sh?`<p class="muted">${esc(sh.user)} · running since ${dl(sh.openAt)} ${tm(sh.openAt)}</p>${shiftStrip(sh)}`:'<p class="muted">No shift is open right now.</p>'}
  <h2>Past shifts (cash reconciliation)</h2><div class="card">${l.length?`<table class="stack"><thead><tr><th>Date</th><th>Cashier</th><th class="n">Opening</th><th class="n">Cash sales</th><th class="n">Expenses</th><th class="n">Expected</th><th class="n">Counted</th><th class="n">Difference</th></tr></thead><tbody>${l.map(s=>{const st=shStats(s);const d=(s.counted||0)-st.expected;return `<tr><td>${dl(s.openAt)}</td><td>${esc(s.user)}</td><td class="n">${rs(st.open)}</td><td class="n">${rs(st.cash)}</td><td class="n">${rs(st.exp)}</td><td class="n">${rs(st.expected)}</td><td class="n">${rs(s.counted)}</td><td class="n"><b class="${d===0?'diff-ok':'diff-bad'}">${d===0?'Matched':(d>0?'Over ':'Short ')+rs(Math.abs(d))}</b></td></tr>`}).join('')}</tbody></table>`:'<p class="muted">No closed shifts yet.</p>'}</div>`};

/* ---------- OWNER: EXPENSE LEDGER ---------- */
let xf='',xt='',xh='all',xl=null,xkey='';
const xDefault=()=>{const d=new Date(bNow());if(!xf)xf=dk(+new Date(d.getFullYear(),d.getMonth(),1));if(!xt)xt=curDay()};
async function loadExps(){xDefault();const k=xf+'|'+xt;xkey=k;xl=null;rerender();
  try{const s=await getDocs(query(C('exps'),where('day','>=',xf),where('day','<=',xt),orderBy('day','desc')));if(xkey===k){xl=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.day===b.day?b.t-a.t:(a.day<b.day?1:-1));rerender()}}
  catch(e){logErr(e,'ledger');toast('Could not load expenses')}}
V.exps=()=>{xDefault();if(xkey!==xf+'|'+xt)loadExps();
  const all=xl||[],l=xh==='all'?all:all.filter(e=>e.note===xh),tot=l.reduce((a,e)=>a+(e.amt||0),0);
  const by={};all.forEach(e=>{by[e.note]=(by[e.note]||0)+(e.amt||0)});const heads=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  const opts=['all',...new Set([...expCats(),...Object.keys(by)])];
  return `<div class="rowh"><h2>Expense ledger</h2><div class="custom" style="margin:0"><label>From<input type="date" id="xf" value="${xf}"></label><label>To<input type="date" id="xt" value="${xt}"></label><label>Head<select id="xh">${opts.map(o=>`<option value="${esc(o)}"${xh===o?' selected':''}>${o==='all'?'All heads':esc(o)}</option>`).join('')}</select></label><button class="btn" data-a="xxlsx">Download Excel</button></div></div>
  ${!xl?'<div class="card"><p class="loading">Loading...</p></div>':`<div class="stats">${stat(xh==='all'?'Total expenses':esc(xh),tot,'hi')}${stat('Entries',String(l.length))}</div>
  ${heads.length?`<div class="card" style="margin-top:16px"><h3>By head</h3><table><tbody>${heads.map(([h,v])=>`<tr><td>${esc(h)}</td><td class="n">${rs(v)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td class="n"><b>${rs(all.reduce((a,e)=>a+(e.amt||0),0))}</b></td></tr></tbody></table></div>`:''}
  <div class="card" style="margin-top:16px">${l.length?`<table class="stack"><thead><tr><th>Date</th><th>Time</th><th>Head</th><th>Details</th><th>Entered by</th><th class="n">Amount</th></tr></thead><tbody>${l.map(e=>`<tr><td data-label="Date">${dl(parseDay(e.day||dk(e.t)))}</td><td data-label="Time">${tm(e.t)}</td><td data-label="Head">${esc(e.note)}</td><td data-label="Details">${esc(e.det||'')}</td><td data-label="By">${esc(e.user||'')}</td><td class="n" data-label="Amount">${rs(e.amt)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">No expenses in these dates.</p>'}</div>`}`};

/* ---------- OWNER: SETTINGS ---------- */
V.set=()=>{const sp=shop(),bk=(S.set.backup||{}),urls=bk.urls||['',''],q=ls.get(BQ,[]).length;
  return `<h2>Settings</h2><div class="card" style="margin-bottom:16px"><h3>Shop details</h3><p class="muted">The shop name appears on the login screen, the top bar and every printed bill. Address and WhatsApp number are optional and print on the bill.</p><div class="two" style="gap:12px"><div><label for="shn">Shop name</label><input id="shn" value="${esc(sp.name)}"></div><div><label for="sht">Tagline on bill (optional)</label><input id="sht" value="${esc(sp.tag)}"></div><div><label for="sha">Address (optional)</label><input id="sha" value="${esc(sp.addr)}"></div><div><label for="shw">WhatsApp number (optional)</label><input id="shw" value="${esc(sp.wa)}" inputmode="tel"></div><div><label for="shp">Bill printer paper</label><select id="shp">${[['80','80 mm (3 inch)'],['58','58 mm (2 inch)']].map(([k,v])=>`<option value="${k}"${paper()===k?' selected':''}>${v}</option>`).join('')}</select><small class="muted">If the right side of the bill is cut, choose 58 mm.</small></div></div><div class="acts"><button class="btn p" data-a="shsave">Save shop details</button></div></div>
  <div class="card" style="margin-bottom:16px"><h3>Google Sheet backup</h3><p class="muted">Every paid bill, void, expense and closed shift is copied to these Google Sheets. Put one Sheet on the shop owner's Gmail and one on the developer's Gmail. When the cashier closes the shift, each Gmail also gets the daily closing report by email. To change an email, set up the backup script on the new Gmail and paste its link here.</p>
  <label for="bk1">Backup link 1 (owner's Gmail)</label><input id="bk1" value="${esc(urls[0]||'')}" placeholder="https://script.google.com/macros/s/.../exec">
  <label for="bk2">Backup link 2 (developer's Gmail)</label><input id="bk2" value="${esc(urls[1]||'')}" placeholder="https://script.google.com/macros/s/.../exec">
  <p class="muted" style="margin-top:10px">Backup key (paste this into the backup script): <b>${esc(bk.key||'')}</b></p>
  <p>${q?`<span class="chip warn">${q} records waiting to upload</span>`:'<span class="ok-line">All records backed up from this device</span>'}${S.backupErr?` <small class="muted">Last error: ${esc(S.backupErr)}</small>`:''}</p>
  <div class="acts"><button class="btn" data-a="bktest">Send test</button><button class="btn" data-a="bkfull">Full backup now</button><button class="btn p" data-a="bksave">Save backup links</button></div></div>
  <div class="card" style="margin-bottom:16px"><h3>Business date</h3><p class="muted">All bills, expenses and reports use this date. It moves to the next day automatically when the cashier closes the shift. If it changed by mistake, set the correct date here.</p><div class="custom" style="margin:0;align-items:flex-end"><label>Current business date<input type="date" id="sbd" value="${today}"></label><button class="btn p" data-a="bdset">Set date</button></div>${S.set.bizLog?`<p class="muted" style="margin-top:8px">Last change: ${dl(parseDay(S.set.bizLog.from))} → ${dl(parseDay(S.set.bizLog.to))} by ${esc(S.set.bizLog.by||'')} (${esc(S.set.bizLog.why||'')}), ${dl(S.set.bizLog.t)} ${tm(S.set.bizLog.t)}</p>`:''}</div>
  <div class="card" style="margin-bottom:16px"><h3>Expense heads</h3><p class="muted">These names show in the cashier's "For" list. Type a name in each row. Press Enter to add a new row, or ✕ to remove one.</p><div id="xcl" class="xcl">${expCats().map(xcRow).join('')}</div><div class="acts" style="justify-content:space-between"><button class="btn" data-a="xcadd">+ Add row</button><button class="btn p" data-a="xcsave">Save expense heads</button></div></div>
  <div class="two"><div class="card"><h3>Cashier limits and tables</h3><p class="muted">The cashier cannot give discounts. Any discount needs your PIN at the time of payment.</p><label for="se">Maximum per expense entry (Rs)</label><input id="se" type="number" inputmode="numeric" value="${S.set.exp}"><label style="display:flex;gap:10px;align-items:center;color:var(--ink)"><input id="skh" type="checkbox"${S.set.showKeys===false?'':' checked'} style="width:22px;min-height:22px">Show keyboard shortcut hints on the cashier screen</label><label for="stb">Number of dine-in tables</label><input id="stb" type="number" inputmode="numeric" min="1" max="200" value="${nTables()}"><div class="acts"><button class="btn p" data-a="ssave">Save</button></div></div>
  <div class="card"><h3>Users and PINs</h3><table><tbody>${S.users.map(u=>`<tr><td><input data-un="${u.id}" value="${esc(u.name)}" aria-label="Name"><small class="muted">${esc(ROLE[u.role])}</small></td><td style="width:35%"><input data-pin="${u.id}" value="${esc(u.pin)}" inputmode="numeric" maxlength="4" aria-label="PIN"></td></tr>`).join('')}</tbody></table><div class="acts"><button class="btn p" data-a="psave">Save users</button></div></div></div>
  <div class="card" style="margin-top:16px"><h3>This device</h3><p class="muted">Signed in as ${esc(auth.currentUser.email)}. Sign out only if this device will no longer be used for the shop.</p>${installH()}<div class="acts"><button class="btn" data-a="devout">Sign out this device</button></div></div>`};

/* ---------- RECEIPTS ---------- */
function rcpt(b,k){const d=new Date(b.t),sp=shop();const head=`<h4>${esc(sp.name.toUpperCase())}</h4>`;
  if(k==='kot')return `<div class="rcpt kot">${head}<p class="c">KITCHEN ORDER (KOT)</p><hr><div class="r"><span>Bill #${b.no}</span><span>${tm(b.t)}</span></div><div>${where_(b)}</div><hr>${b.lines.map(l=>`<div class="r"><span>${esc(l[1])}</span><span>× ${l[3]}</span></div>`).join('')}<hr><p class="c">--- kitchen copy ---</p></div>`;
  return `<div class="rcpt">${head}${sp.tag?`<p class="c">${esc(sp.tag)}</p>`:''}${sp.addr?`<p class="c">${esc(sp.addr)}</p>`:''}${sp.wa?`<p class="c">WhatsApp: ${esc(sp.wa)}</p>`:''}<hr><div class="r"><span>Bill #${b.no}</span><span>${d.toLocaleDateString('en-GB')} ${tm(b.t)}</span></div><div>${where_(b)}</div>${b.cust&&b.cust.p?`<div>Ph: ${esc(b.cust.p)}</div>`:''}<div>Cashier: ${esc(b.cashier||b.maker||'')}</div><hr>${b.lines.map(l=>`<div>${esc(l[1])}</div><div class="r"><span>&nbsp;${l[3]} × ${l[2]}</span><span>${nf(l[2]*l[3])}</span></div>`).join('')}<hr><div class="r"><span>Subtotal</span><span>${nf(b.sub)}</span></div>${b.disc?`<div class="r"><span>Discount ${b.disc}%</span><span>-${nf(b.sub-b.total)}</span></div>`:''}<div class="r t"><span>TOTAL</span><span>Rs ${nf(b.total)}</span></div>${b.status==='paid'?`<div class="r"><span>${esc(b.method)} received</span><span>${nf(b.recv||b.total)}</span></div>${b.method==='Cash'&&b.recv>b.total?`<div class="r"><span>Change</span><span>${nf(b.recv-b.total)}</span></div>`:''}${b.retTotal?`<hr>${b.rets.map(r=>`<div>Returned ${tm(r.t)}: ${r.items.map(x=>esc(x.n)+' × '+x.q).join(', ')}</div><div class="r"><span>Refund</span><span>-${nf(r.amt)}</span></div>`).join('')}<div class="r t"><span>NET PAID</span><span>Rs ${nf(b.total-b.retTotal)}</span></div>`:''}<p class="c">*** PAID ***</p>`:b.status==='pending'?'<p class="c">*** UNPAID ***</p>':`<p class="c">*** ${b.status==='void'?'VOID':'CANCELLED'} ***</p>`}<hr><p class="c">Thank you! Please visit again</p></div>`}
const viewV=(id,k)=>`<div class="rtabs"><button class="btn sm${k==='bill'?' p':''}" data-a="view" data-id="${id}" data-k="bill">Customer bill</button><button class="btn sm${k==='kot'?' p':''}" data-a="view" data-id="${id}" data-k="kot">Kitchen ticket (KOT)</button></div><div id="printarea">${bill(id).status==='paid'||bill(id).status==='void'?'<div style="text-align:center;font-weight:700;letter-spacing:1px;margin-bottom:4px">*** REPRINT / DUPLICATE ***</div>':''}${rcpt(bill(id),k)}</div><div class="acts"><button class="btn" data-a="close">Close</button><button class="btn p" data-a="print">Print</button></div>`;
function printReceipt(){const html=$('#printarea').innerHTML;const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(f);
  const P=paper()==='58',W=P?'46mm':'66mm',F=P?'11.5px':'13px';
  const css=`*{box-sizing:border-box}html,body{margin:0;padding:0}body{width:${W};margin:0 0 0 1mm;font:700 ${F}/1.35 Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}.rcpt{border:0;padding:0;margin:0;width:100%;max-width:none;color:#000;font:inherit}.rcpt *{color:#000!important}.rcpt h4{margin:0;text-align:center;font-size:${P?'14px':'16px'};font-weight:900}.c{text-align:center;margin:2px 0;overflow-wrap:anywhere}div{overflow-wrap:anywhere}hr{border:0;border-top:1.5px dashed #000;margin:5px 0}.r{display:flex;justify-content:space-between;gap:4px}.r>span:first-child{min-width:0;overflow-wrap:anywhere}.r>span:last-child{white-space:nowrap;flex:none;text-align:right}.t{font-size:${P?'14px':'16px'};font-weight:900}.kot{font-size:${P?'14px':'16px'}}.kot .r{font-weight:900}@page{size:${P?'58mm':'80mm'} auto;margin:0}`;
  f.contentDocument.open();f.contentDocument.write(`<html><head><style>${css}</style></head><body>${html}</body></html>`);f.contentDocument.close();
  setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){toast('Printing is not available here')}setTimeout(()=>f.remove(),2000)},200)}

/* ---------- PAYMENT ---------- */
function payV(id){const b=bill(id);return `<h3>Bill #${b.no} · ${where_(b)}</h3><div class="lines">${b.lines.map(l=>`<div class="ln"><div class="nm">${esc(l[1])}<small>${l[3]} × ${rs(l[2])}</small></div><b>${rs(l[2]*l[3])}</b></div>`).join('')}</div>
  <div class="two" style="gap:10px"><div><label for="pd">Discount % (owner only)</label><input id="pd" type="number" inputmode="numeric" min="0" max="100" value="0" data-nf="1"></div><div><label for="pm">Payment method</label><select id="pm"><option>Cash</option><option>Online</option></select></div></div>
  <div id="pinrow" hidden><label for="pp">Owner PIN (required for any discount)</label><input id="pp" type="password" inputmode="numeric"></div>
  <div id="recvrow"><label for="pr">Cash received (Rs)</label><input id="pr" type="number" inputmode="numeric" data-nf="1"><div class="quick"><button class="btn sm" data-a="recv" data-v="x">Exact</button>${[500,1000,2000,5000].map(v=>`<button class="btn sm" data-a="recv" data-v="${v}">${v}</button>`).join('')}</div></div>
  <div class="sum" id="psum"></div><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn ok big" data-a="dopay">Receive payment</button></div>`}
function payCalc(){const b=bill(payId);const d=Math.max(0,Math.min(100,+$('#pd').value||0));const total=Math.round(b.sub*(100-d)/100);const m=$('#pm').value;const r=m==='Cash'?(+$('#pr').value||0):total;return{b,d,total,m,r}}
function updPay(){const{b,d,total,m,r}=payCalc();$('#pinrow').hidden=d<=0||isOwner();$('#recvrow').hidden=m!=='Cash';
  $('#psum').innerHTML=`<div><span>Subtotal</span><b>${rs(b.sub)}</b></div>${d?`<div><span>Discount ${d}%</span><b>−${rs(b.sub-total)}</b></div>`:''}<div class="big"><span>Total</span><b>${rs(total)}</b></div>${m==='Cash'?`<div class="big"><span>Change to return</span><b class="${r>=total?'diff-ok':'diff-bad'}">${r?(r>=total?rs(r-total):'Amount is short'):'—'}</b></div>`:''}`}
const ownerPin=()=>(S.users.find(u=>u.role==='owner')||{}).pin;

/* ---------- ACTIONS ---------- */
const A={
  devlogin:async()=>{const e0=$('#de').value.trim(),e=e0.includes('@')?e0:e0.toLowerCase().replace(/\s+/g,'')+'@tikka-pos.app',p=$('#dp').value;if(!e||!p)return toast('Enter email and password');try{await signInWithEmailAndPassword(auth,e,p)}catch(x){toast('Sign-in failed: '+(x.code||x.message))}},
  devout:()=>modal(`<h3>Sign out this device?</h3><p class="muted">Staff will not be able to use this device until the shop account signs in again.</p><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="devoutok">Sign out</button></div>`),
  devoutok:async()=>{closeM();me=null;stopListeners();await signOut(auth);render()},
  setup:async()=>{const v=id=>$('#'+id).value.trim();const n=v('su_n'),on=v('su_on'),op=v('su_op'),cn=v('su_cn'),cp=v('su_cp');
    if(!n||!on||!cn)return toast('Enter shop name and both user names');if(!/^\d{4}$/.test(op)||!/^\d{4}$/.test(cp))return toast('Each PIN must be 4 digits');if(op===cp)return toast('Owner and cashier PINs must be different');
    const b=writeBatch(db);const key=Array.from(crypto.getRandomValues(new Uint8Array(9)),x=>x.toString(16).padStart(2,'0')).join('');
    b.set(D('settings','app'),{shop:{name:n,tag:v('su_t'),addr:'',wa:''},exp:2000,backup:{urls:['',''],key},created:Date.now()});
    b.set(D('users','owner'),{name:on,role:'owner',pin:op});b.set(D('users','cashier'),{name:cn,role:'cashier',pin:cp});
    if($('#su_m').checked)STARTER.forEach(([cat,name,price],i)=>b.set(doc(C('menu')),{cat,name,price,on:true,o:i}));
    try{await b.commit();toast('Shop created')}catch(x){toast('Setup failed: '+(x.code||x.message))}},
  pick:d=>{loginU=d.u;pin='';modal(pinV());mode='pin'},
  key:d=>{if(d.k==='C')pin='';else if(d.k==='⌫')pin=pin.slice(0,-1);else if(pin.length<4)pin+=d.k;
    if(pin.length===4){const u=S.users.find(x=>x.id===loginU);if(u&&u.pin===pin){me=u;tab=null;closeM();render();scrollTo(0,0);toast('Welcome, '+u.name);flushBackup();return}pin='';$('#mbox').innerHTML=pinV();toast('Wrong PIN');return}
    $('#mbox').innerHTML=pinV()},
  logout:()=>{me=null;cart={};render();scrollTo(0,0)},
  tab:d=>{tab=d.t;closeM();render();scrollTo(0,0)},
  close:closeM,
  install:async()=>{if(!instEvt)return;instEvt.prompt();await instEvt.userChoice.catch(()=>{});instEvt=null;render()},
  cat:d=>{oc=d.c;refreshOrder()},
  add:d=>{cart[d.id]=(cart[d.id]||0)+1;lastId=d.id;refreshOrder()},
  dec:d=>{if(--cart[d.id]<=0)delete cart[d.id];refreshOrder()},
  ot:d=>{ot=d.v;refreshOrder()},tbl:d=>{otab=d.v;refreshOrder()},clear:()=>{cart={};refreshOrder()},
  tocart:()=>$('#cart').scrollIntoView({behavior:'smooth'}),
  send:d=>{if(d.v==='pay'&&!openShift())return toast(`Start the shift first (${shiftTab()} tab)`);if(ot==='Dine-in'&&!otab)return toast('Select a table number first');if(ot==='Delivery'&&!ocu.p.trim())return toast('Enter a phone number for delivery');
    const lines=Object.entries(cart).map(([id,q])=>{const m=S.menu.find(x=>x.id===id);return m?[id,m.name,m.price,q]:null}).filter(Boolean);if(!lines.length)return;const sub=lines.reduce((a,l)=>a+l[2]*l[3],0);
    if(editId){const ob=bill(editId);if(!ob||ob.status!=='pending'){editId=null;return toast('This bill is no longer pending, it cannot be edited')}
      const up={type:ot,table:ot==='Dine-in'?+otab:'',cust:ot==='Dine-in'?null:{n:ocu.n.trim(),p:ocu.p.trim(),a:ocu.a.trim()},sub,total:sub,editedAt:Date.now(),editedBy:me.name,edits:(ob.edits||0)+1};
      Object.assign(ob,up,{lines});const id=editId;editId=null;w(updateDoc(D('bills',id),{...up,lines:linesOut(lines)}));cart={};otab='';ocu={n:'',p:'',a:''};refreshOrder();
      if(d.v==='pay'){payId=id;modal(payV(id));mode='pay';updPay();$('#pr').focus()}else{mode='view';modal(`<p class="note" style="margin:0 0 12px">Bill #${ob.no} updated. Updated kitchen ticket below.</p>`+viewV(id,'kot'))}return}
    const ref=doc(C('bills'));const now=Date.now();
    const b={no:nextNo(),t:now,day:today,type:ot,table:ot==='Dine-in'?+otab:'',cust:ot==='Dine-in'?null:{n:ocu.n.trim(),p:ocu.p.trim(),a:ocu.a.trim()},lines,sub,disc:0,total:sub,status:'pending',maker:me.name,method:null,recv:0,paidAt:null,cashier:null,shift:null};
    S.bills[ref.id]={id:ref.id,...b};w(setDoc(ref,{...b,lines:linesOut(b.lines)}));cart={};otab='';ocu={n:'',p:'',a:''};refreshOrder();
    if(d.v==='pay'){payId=ref.id;modal(payV(ref.id));mode='pay';updPay();$('#pr').focus()}else{mode='view';modal(`<p class="note" style="margin:0 0 12px">Bill #${b.no} saved as pending. Take payment from the Pending bills tab. Kitchen ticket below.</p>`+viewV(ref.id,'kot'))}},
  view:d=>{mode='view';modal(viewV(d.id,d.k))},
  editbill:d=>{const b=bill(d.id);if(!b||b.status!=='pending')return toast('Only unpaid (pay later) bills can be edited');cart={};b.lines.forEach(l=>{cart[l[0]]=(cart[l[0]]||0)+l[3]});const miss=b.lines.filter(l=>!S.menu.some(m=>m.id===l[0]));
    ot=b.type||'Dine-in';otab=b.table?String(b.table):'';ocu={n:(b.cust&&b.cust.n)||'',p:(b.cust&&b.cust.p)||'',a:(b.cust&&b.cust.a)||''};editId=b.id;lastId=b.lines.length?b.lines[b.lines.length-1][0]:null;tab='order';closeM();render();if(miss.length)toast('Some items are no longer on the menu and were removed');else toast(`Editing bill #${b.no}. Current menu rates apply.`)},
  editcancel:()=>{editId=null;cart={};otab='';ocu={n:'',p:'',a:''};refreshOrder();toast('Edit cancelled')},
  rpfind:()=>{const n=+($('#rpn')||{}).value;if(!n)return toast('Enter a bill number');const b=Object.values(S.bills).find(x=>x.no===n&&x.day===today);if(!b)return toast(`Bill #${n} not found today`);mode='view';modal(viewV(b.id,'bill'))},
  print:printReceipt,
  startshift:()=>{const v=+$('#oc').value;if(!(v>=0))return toast('Enter opening cash');if(openShift())return toast('A shift is already open');w(addDoc(C('shifts'),{user:me.name,day:today,openAt:Date.now(),open:v,cash:0,online:0,exp:0,bills:0,closeAt:null}));toast('Shift started')},
  pay:d=>{payId=d.id;mode='pay';modal(payV(d.id));updPay();$('#pr').focus()},
  recv:d=>{const{total}=payCalc();$('#pr').value=d.v==='x'?total:d.v;updPay()},
  dopay:()=>{const{b,d,total,m,r}=payCalc();if(d>0&&!isOwner()&&$('#pp').value!==ownerPin())return toast('Discount needs the correct owner PIN');if(m==='Cash'&&r<total)return toast('Cash received is less than the total');
    const sh=openShift();if(!sh)return toast('Start the shift first');
    const up={disc:d,total,method:m,recv:r,status:'paid',paidAt:Date.now(),cashier:me.name,shift:sh.id};Object.assign(b,up);
    w(updateDoc(D('bills',b.id),up));w(updateDoc(D('shifts',sh.id),{[m==='Cash'?'cash':'online']:increment(total),bills:increment(1)}));w(setDoc(D('days',b.day),aggOf(b,1),{merge:true}));backup('bill',b);
    payId=null;render();mode='view';modal(`<p class="note" style="margin:0 0 12px">Payment received.${m==='Cash'&&r>total?' Return '+rs(r-total)+' to the customer.':''}</p>`+viewV(b.id,'bill'))},
  addexp:()=>{const amt=+$('#ea').value;if(!(amt>0))return toast('Enter an amount');if(!isOwner()&&amt>S.set.exp&&$('#ep').value!==ownerPin())return toast(`Expenses above ${rs(S.set.exp)} need the owner PIN`);const sh=openShift();
    const ref=doc(C('exps'));const e={t:Date.now(),day:today,amt,note:$('#en').value,det:$('#edt').value.trim(),user:me.name,shift:sh.id};w(setDoc(ref,e));w(updateDoc(D('shifts',sh.id),{exp:increment(amt)}));backup('exp',{id:ref.id,...e});toast('Expense saved')},
  closeshift:()=>{const v=$('#cc').value;if(v==='')return toast('Enter the actual cash in the drawer');const s=shStats(openShift());const d=+v-s.expected;mode='confirm';
    modal(`<h3>Close the shift?</h3><div class="sum"><div><span>Expected</span><b>${rs(s.expected)}</b></div><div><span>Counted</span><b>${rs(+v)}</b></div><div class="big"><span>Difference</span><b class="${d===0?'diff-ok':'diff-bad'}">${d===0?'Matched':(d>0?'Over ':'Short ')+rs(Math.abs(d))}</b></div></div>${pendWarn(pendInfo())}<p class="muted">After closing, this summary goes to the owner by email and cannot be changed.</p><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="closeok" data-v="${+v}">Yes, close shift</button></div>`)},
  closeok:async d=>{const sh=openShift(),s=shStats(sh),p=pendInfo();const up={closeAt:Date.now(),closeDay:today,counted:+d.v,expected:s.expected,pendN:p.n,pendTot:p.tot,pendDel:p.dn,pendBills:p.list.map(b=>b.no)};w(updateDoc(D('shifts',sh.id),up));const rep=closeReport(sh,up);const nd=nextDay(today);w(updateDoc(D('settings','app'),{bizDate:nd,bizLog:{from:today,to:nd,by:me.name,t:Date.now(),why:'shift closed'}}));closeM();toast(`Shift closed. Business date is now ${dl(parseDay(nd))}`);
    try{const pv=await Promise.race([getDoc(D('days',dk(day0(parseDay(up.closeDay),-1)))),new Promise((_,r)=>setTimeout(()=>r(0),5000))]);rep.prevSales=pv.exists()?(pv.data().tot||0):null}catch(e){}
    backup('shift',{...sh,...up,report:rep})},
  vreq:d=>{mId=d.id;mode='vreq';modal(`<h3>Void request for bill #${bill(d.id).no}</h3><p class="muted">The bill is voided only if the owner approves.</p><label for="vr">Reason</label><textarea id="vr"></textarea><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="vsend">Send request</button></div>`)},
  vsend:()=>{const r=$('#vr').value.trim();if(!r)return toast('Enter a reason');const b=bill(mId);w(setDoc(D('reqs',b.id),{billId:b.id,no:b.no,total:b.total,by:me.name,reason:r,t:Date.now(),st:'pending'}));closeM();toast('Request sent to the owner')},
  rqok:async d=>{const r=S.reqs.find(x=>x.id===d.id);if(!r)return;let b=bill(r.billId);if(!b){const s=await getDoc(D('bills',r.billId));b=s.exists()?billIn(s):null}if(!b)return toast('Bill not found');
    voidBill(b,r.reason);w(updateDoc(D('reqs',r.id),{st:'ok',doneBy:me.name,doneAt:Date.now()}));toast('Bill #'+b.no+' voided')},
  rqno:d=>{w(updateDoc(D('reqs',d.id),{st:'no',doneBy:me.name,doneAt:Date.now()}));toast('Request rejected')},
  retopen:d=>{const b=bill(d.id);if(!b||b.status!=='paid')return;if(!openShift())return toast(`Start the shift first (${shiftTab()} tab)`);mId=d.id;mode='ret';const rq=retQ(b);
    modal(`<h3>Return items · bill #${b.no}</h3><p class="muted">Enter how many of each item the customer is returning. The refund comes out of ${b.method==='Cash'?'the cash drawer':esc(b.method)}.</p><table><tbody>${b.lines.map((l,i)=>{const left=l[3]-(rq[l[0]]||0);return `<tr><td>${esc(l[1])}<br><small class="muted">${rs(l[2])} · sold ${l[3]}${rq[l[0]]?' · already returned '+rq[l[0]]:''}</small></td><td style="width:110px"><input type="number" inputmode="numeric" data-rq="${i}" min="0" max="${left}" value="0"${left?'':' disabled'} aria-label="Return quantity"></td></tr>`}).join('')}</tbody></table><label for="rr">Reason</label><input id="rr" placeholder="e.g. 1 Tikka added by mistake"><div class="acts"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="retok">Return and refund</button></div>`)},
  retok:()=>{const b=bill(mId),sh=openShift();if(!b||!sh)return toast('Start the shift first');const rq=retQ(b),items=[];
    document.querySelectorAll('[data-rq]').forEach(el=>{const l=b.lines[+el.dataset.rq],left=l[3]-(rq[l[0]]||0),q=Math.min(left,Math.floor(+el.value||0));if(q>0)items.push({id:l[0],n:l[1],p:l[2],q})});
    if(!items.length)return toast('Enter how many to return');const why=$('#rr').value.trim();if(!why)return toast('Enter the reason');
    const sub=items.reduce((a,x)=>a+x.p*x.q,0),amt=Math.min(b.total-(b.retTotal||0),Math.round(sub*(b.sub?b.total/b.sub:1)));
    const r={t:Date.now(),by:me.name,shift:sh.id,why,amt,items},up={rets:[...(b.rets||[]),r],retTotal:(b.retTotal||0)+amt};
    w(updateDoc(D('bills',b.id),up));w(updateDoc(D('shifts',sh.id),{[b.method==='Cash'?'cash':'online']:increment(-amt),ret:increment(amt)}));
    w(setDoc(D('days',b.day),{...aggOf({...b,lines:items.map(x=>[x.id,x.n,x.p,x.q]),sub,total:amt},-1),n:increment(0),rn:increment(1),rt:increment(amt)},{merge:true}));
    Object.assign(b,up);backup('bill',b);closeM();toast(`Return saved. Give ${rs(amt)} back to the customer`);render()},
  ovoid:d=>{mId=d.id;const b=bill(d.id);mode='ovoid';modal(`<h3>${b.status==='paid'?'Void':'Cancel'} bill #${b.no}?</h3><label for="vr">Reason</label><textarea id="vr"></textarea><div class="acts"><button class="btn" data-a="close">Back</button><button class="btn p" data-a="ovok">Confirm</button></div>`)},
  ovok:()=>{const r=$('#vr').value.trim();if(!r)return toast('Enter a reason');const b=bill(mId);if(b.status==='paid')voidBill(b,r);else{const up={status:'cancel',voidReason:r,voidBy:me.name};Object.assign(b,up);w(updateDoc(D('bills',b.id),up))}closeM();render()},
  rp:d=>{rp=d.v;render()},rgo:()=>{rf=$('#rf').value||rf;rt=$('#rt').value||rt;render()},isort:d=>{isort=d.v;render()},
  medit:d=>{mId=d.id;mode='medit';mImg=(S.menu.find(x=>x.id===d.id)||{}).img||'';modal(meditV(d.id));mphUpd()},
  mpgal:()=>{$('#mgal').hidden=!$('#mgal').hidden},mppick:d=>{mImg=d.u;mphUpd()},mpauto:()=>{mImg='';mphUpd()},mpup:()=>$('#mpf').click(),
  msave:()=>{const n=$('#mn').value.trim(),p=Math.round(+$('#mp').value);let c=$('#mc').value;if(c==='__new')c=$('#mc2').value.trim();if(!n||!(p>0)||!c)return toast('Enter name, category and rate');
    const m=S.menu.find(x=>x.id===mId);const data={name:n,cat:c,price:p,on:$('#mo').checked,img:mImg};
    if(!m)w(addDoc(C('menu'),{...data,o:S.menu.length}));else{w(updateDoc(D('menu',m.id),data));if(m.price!==p)w(addDoc(C('rlog'),{t:Date.now(),name:n,from:m.price,to:p,by:me.name}))}
    closeM();toast('Menu updated')},
  shsave:()=>{const n=$('#shn').value.trim();if(!n)return toast('Enter the shop name');w(updateDoc(D('settings','app'),{shop:{name:n,tag:$('#sht').value.trim(),addr:$('#sha').value.trim(),wa:$('#shw').value.trim()},paper:$('#shp').value}));toast('Shop details saved')},
  bdset:()=>{const v=$('#sbd').value;if(!/^\d{4}-\d\d-\d\d$/.test(v))return toast('Pick a date');if(v===today)return toast('This is already the business date');w(updateDoc(D('settings','app'),{bizDate:v,bizLog:{from:today,to:v,by:me.name,t:Date.now(),why:'set by owner'}}));toast(`Business date set to ${dl(parseDay(v))}`)},
  devopen:()=>devPanel(),
  devset:async()=>{const a=$('#dv1').value,b=$('#dv2').value;if(a.length<6)return toast('Use at least 6 characters');if(a!==b)return toast('The two codes do not match');await setDoc(D('settings','dev'),{h:await sha('tikka-dev:'+a)},{merge:true});devOk=true;toast('Developer code saved');devPanel()},
  devin:async()=>{const s=await getDoc(D('settings','dev'));if(s.exists()&&s.data().h===await sha('tikka-dev:'+$('#dv1').value)){devOk=true;devPanel()}else toast('Wrong developer code')},
  devview:()=>{me={id:'__dev',name:'Developer',role:'dev'};tab=null;closeM();render();scrollTo(0,0);toast('Developer view. The shop staff cannot see this login.')},
  devwipeopen:()=>devWipeModal(),
  devwipe:async()=>{if(!devOk)return;if($('#dv3').value.trim()!=='DELETE')return toast('Type DELETE to confirm');try{await devWipe()}catch(e){logErr(e,'devwipe');toast('Could not delete: '+(e.code||e.message))}},
  xcadd:()=>xcAddAfter(null),
  xcdel:(d,el)=>{const r=el.closest('.xcrow');if(document.querySelectorAll('.xcrow').length>1)r.remove();else r.querySelector('input').value=''},
  xcsave:()=>{const l=[...new Set([...document.querySelectorAll('.xci')].map(x=>x.value.trim()).filter(Boolean))].slice(0,60);if(!l.length)return toast('Write at least one name');w(updateDoc(D('settings','app'),{expCats:l}));toast('Expense heads saved')},
  xxlsx:async()=>{try{const l=(xl||[]).filter(e=>xh==='all'||e.note===xh);if(!l.length)return toast('Nothing to download');toast('Preparing Excel...');const X=await ensureXLSX();const wb=X.utils.book_new();
    X.utils.book_append_sheet(wb,X.utils.json_to_sheet(l.map(e=>({date:e.day||dk(e.t),time:tm(e.t),head:e.note,details:e.det||'',entered_by:e.user||'',amount:e.amt}))),'Expenses');
    X.writeFile(wb,`${shop().name.replace(/[^\w]+/g,'-')}-expenses-${xf}-to-${xt}.xlsx`)}catch(e){logErr(e,'xxlsx');toast('Excel download failed')}},
  ssave:()=>{const e=+$('#se').value,tb=Math.round(+$('#stb').value);if(!(e>=0))return toast('Enter a valid value');if(!(tb>=1&&tb<=200))return toast('Tables must be between 1 and 200');w(updateDoc(D('settings','app'),{exp:e,tables:tb,showKeys:$('#skh').checked}));toast('Saved')},
  psave:()=>{const ps=[...document.querySelectorAll('[data-pin]')];if(ps.some(i=>!/^\d{4}$/.test(i.value)))return toast('Each PIN must be 4 digits');if(new Set(ps.map(i=>i.value)).size!==ps.length)return toast('PINs must be different');
    ps.forEach(i=>{const nm=document.querySelector(`[data-un="${i.dataset.pin}"]`).value.trim();w(updateDoc(D('users',i.dataset.pin),{pin:i.value,...(nm?{name:nm}:{})}))});toast('Users saved')},
  bksave:()=>{const u=[$('#bk1').value.trim(),$('#bk2').value.trim()];if(u.some(x=>x&&!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(x)))return toast('Paste the full web app link ending in /exec');w(updateDoc(D('settings','app'),{'backup.urls':u}));toast('Backup links saved')},
  bktest:async()=>{const urls=bkUrls();if(!urls.length)return toast('Save a backup link first');let ok=0;for(const u of urls){try{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:S.set.backup.key,rows:[],test:true})});const j=await r.json();if(j.ok)ok++;else toast('Link rejected: '+(j.error||''))}catch(e){toast('Could not reach: '+u.slice(0,40)+'...')}}toast(`${ok} of ${urls.length} backup links working`)},
  bkfull:async()=>{if(!bkUrls().length)return toast('Save a backup link first');toast('Collecting all records...');
    try{const[bs1,es,ss]=await Promise.all([getDocs(query(C('bills'),where('status','in',['paid','void']))),getDocs(C('exps')),getDocs(query(C('shifts'),where('closeAt','>',0)))]);
      bs1.docs.forEach(x=>backup('bill',billIn(x)));es.docs.forEach(x=>backup('exp',{id:x.id,...x.data()}));ss.docs.forEach(x=>backup('shift',{id:x.id,...x.data()}));
      toast(`Sending ${bs1.size} bills, ${es.size} expenses, ${ss.size} shifts`);await flushBackup();render()}catch(e){logErr(e,'bkfull');toast('Full backup failed: '+(e.code||e.message))}},
  xlsx:async()=>{try{toast('Preparing Excel...');const X=await ensureXLSX();
      const l=(bd===today?bills().filter(b=>b.day===today):dayBills)||[];
      const rows=l.map(b=>{const r=bkRow('bill',b).data;delete r.lines;return r});const wb=X.utils.book_new();X.utils.book_append_sheet(wb,X.utils.json_to_sheet(rows),'Bills');
      const items=[];l.forEach(b=>b.lines.forEach(([id,nm,p,q])=>items.push({bill:b.no,date:b.day,status:b.status,item:nm,qty:q,rate:p,amount:p*q})));X.utils.book_append_sheet(wb,X.utils.json_to_sheet(items),'Items');
      X.writeFile(wb,`${shop().name.replace(/[^\w]+/g,'-')}-bills-${bd}.xlsx`)}catch(e){logErr(e,'xlsx');toast('Excel download failed')}}
};
function voidBill(b,reason){const up={status:'void',voidReason:reason,voidBy:me.name,voidAt:Date.now()},nb=netBill(b);
  w(updateDoc(D('bills',b.id),up));if(b.shift)w(updateDoc(D('shifts',b.shift),{[b.method==='Cash'?'cash':'online']:increment(-nb.total),bills:increment(-1)}));
  w(setDoc(D('days',b.day),{...aggOf(nb,-1),vn:increment(1),vt:increment(nb.total)},{merge:true}));Object.assign(b,up);backup('bill',b)}
let xlsxP=null;
function ensureXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);if(xlsxP)return xlsxP;
  const srcs=['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js','https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'];
  xlsxP=new Promise((res,rej)=>{let i=0;const next=()=>{if(i>=srcs.length){xlsxP=null;return rej(new Error('XLSX not loaded'))}const s=document.createElement('script');s.src=srcs[i++];s.onload=()=>window.XLSX?res(window.XLSX):next();s.onerror=next;document.head.appendChild(s)};next()});return xlsxP}

document.addEventListener('click',e=>{if(e.target.id==='modal'){closeM();render();return}const el=e.target.closest('[data-a]');if(!el||el.disabled)return;const f=A[el.dataset.a];if(f){try{const r=f(el.dataset,el);if(r&&r.catch)r.catch(x=>logErr(x,'action:'+el.dataset.a))}catch(x){logErr(x,'action:'+el.dataset.a);toast('Something went wrong. It has been reported.')}}});
document.addEventListener('input',e=>{const id=e.target.id;
  if(id==='mn'||id==='mc2')mphUpd();
  else if(id==='q'){oq=e.target.value;$('#grid').innerHTML=gridH()}
  else if(id==='cn'||id==='cp'||id==='ca')ocu[{cn:'n',cp:'p',ca:'a'}[id]]=e.target.value;
  else if(payId&&(id==='pd'||id==='pr'||id==='pm'))updPay();
  else if(id==='cc'){const s=shStats(openShift()),v=e.target.value,box=$('#cdiff');if(v===''){box.hidden=true;return}const d=+v-s.expected;box.hidden=false;box.innerHTML=`<div class="big"><span>Difference</span><b class="${d===0?'diff-ok':'diff-bad'}">${d===0?'Matched':(d>0?'Over ':'Short ')+rs(Math.abs(d))}</b></div>`}});
document.addEventListener('change',e=>{const id=e.target.id;
  if(id==='pm'&&payId)updPay();else if(id==='bd'){bd=e.target.value||bd;dayBillsKey='';render()}else if(id==='bs'){bs=e.target.value;render()}else if(id==='xf'||id==='xt'){if(id==='xf')xf=e.target.value||xf;else xt=e.target.value||xt;if(xf>xt){const t=xf;xf=xt;xt=t}render()}else if(id==='xh'){xh=e.target.value;render()}else if(id==='mc'){$('#mc2').hidden=e.target.value!=='__new';mphUpd()}else if(id==='mpf'){const f=e.target.files[0];e.target.value='';if(f)readPhoto(f).then(u=>{if(mode!=='medit')return;mImg=u;mphUpd()}).catch(()=>toast('Could not read this picture. Try a JPG or PNG.'))}});
document.addEventListener('keydown',e=>{if(cashierKeys(e))return;if(e.key==='Enter'&&e.target.classList&&e.target.classList.contains('xci')){e.preventDefault();xcAddAfter(e.target.closest('.xcrow'));return}if(e.key==='Escape'&&!$('#modal').hidden){closeM();render()}if(mode==='pin'&&/^\d$/.test(e.key))A.key({k:e.key});if(mode==='pin'&&e.key==='Backspace')A.key({k:'⌫'})});
const net=()=>{$('#offline').hidden=navigator.onLine};addEventListener('online',net);addEventListener('offline',net);net();

/* ---------- boot ---------- */
// The shop PC keeps the app open for days, so it looks for a new version itself and reloads when nobody is in the middle of something.
let swReg=null,newVer=0,lastUse=Date.now();
for(const t of['pointerdown','keydown'])addEventListener(t,()=>{lastUse=Date.now()},true);
const typed=()=>[...document.querySelectorAll('#app input,#app textarea')].some(i=>i.type!=='checkbox'&&i.type!=='radio'&&i.value!==i.defaultValue);
const canReload=()=>$('#modal').hidden&&!Object.keys(cart).length&&!editId&&!typed()&&(!me||Date.now()-lastUse>5*60e3);
function reloadIfNew(){if(!newVer||!navigator.onLine||!canReload())return;
  try{if(sessionStorage.getItem('upd')===String(newVer))return;sessionStorage.setItem('upd',newVer)}catch(e){return} // once per version, never a reload loop
  location.reload()}
async function checkVersion(){if(!navigator.onLine)return;
  try{const r=await fetch('index.html',{cache:'no-store'});if(!r.ok)return;const v=+((await r.text()).match(/app\.js\?v=(\d+)/)||[])[1];
    if(v>VER){newVer=v;if(swReg)swReg.update().catch(()=>{});reloadIfNew()}}catch(e){}}
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{swReg=r}).catch(e=>console.warn(e));
setInterval(checkVersion,10*60e3);setInterval(reloadIfNew,30e3);
addEventListener('online',checkVersion);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
if(configured){onAuthStateChanged(auth,u=>{if(u){S.set=null;S.setChecked=false;startListeners();
  // mark settings checked after first snapshot
  const t=onSnapshot(D('settings','app'),s=>{S.setChecked=true;S.set=s.exists()?s.data():null;t();render()},e=>{logErr(e,'settings-first');toast('Could not read shop data: '+(e.code||''))});
  }else{stopListeners();me=null;render()}})}
render();
