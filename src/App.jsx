import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const EMOJIS = ['🌱','💪','📚','🧘','🏃','💧','✍️','🎨','🧹','💰','😴','🥗'];
const COLORS = {
  green:  { label:'Green',  dot:'bg-emerald-500', light:'bg-emerald-100', text:'text-emerald-700', ring:'ring-emerald-500', bar:'bg-emerald-500', border:'border-emerald-500' },
  coral:  { label:'Coral',  dot:'bg-orange-500',  light:'bg-orange-100',  text:'text-orange-700',  ring:'ring-orange-500',  bar:'bg-orange-500',  border:'border-orange-500' },
  amber:  { label:'Amber',  dot:'bg-amber-500',   light:'bg-amber-100',   text:'text-amber-700',   ring:'ring-amber-500',   bar:'bg-amber-500',   border:'border-amber-500' },
  sky:    { label:'Sky',    dot:'bg-sky-500',     light:'bg-sky-100',     text:'text-sky-700',     ring:'ring-sky-500',     bar:'bg-sky-500',     border:'border-sky-500' },
  violet: { label:'Violet', dot:'bg-violet-500',  light:'bg-violet-100',  text:'text-violet-700',  ring:'ring-violet-500',  bar:'bg-violet-500',  border:'border-violet-500' },
  rose:   { label:'Rose',   dot:'bg-rose-500',    light:'bg-rose-100',    text:'text-rose-700',    ring:'ring-rose-500',    bar:'bg-rose-500',    border:'border-rose-500' },
};
const COLOR_KEYS = Object.keys(COLORS);

function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function lsSet(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
function pad(n){ return String(n).padStart(2,'0'); }
function toISO(d){ const x=new Date(d); x.setHours(0,0,0,0); return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate()); }
function addDays(d,n){ const x=new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()+n); return x; }
function mondayOf(d){ const x=new Date(d); x.setHours(0,0,0,0); const day=x.getDay(); const diff= day===0 ? -6 : 1-day; x.setDate(x.getDate()+diff); return x; }
function fmtDate(d){ try { return new Date(d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}); } catch(e){ return ''; } }
function colorOf(h){ return COLORS[h.color] || COLORS.green; }
function targetOf(h){ return h.frequency==='weekly' ? Math.min(7,Math.max(1,Number(h.weeklyTarget)||5)) : 7; }

function dailyStreak(set){
  let s=0; let cur=new Date(); cur.setHours(0,0,0,0);
  if(!set.has(toISO(cur))) cur=addDays(cur,-1);
  while(set.has(toISO(cur))){ s++; cur=addDays(cur,-1); if(s>365) break; }
  return s;
}
function weeklyStreak(dates,target){
  const counts={};
  dates.forEach(ds=>{ const wk=toISO(mondayOf(new Date(ds+'T12:00:00'))); counts[wk]=(counts[wk]||0)+1; });
  let weekStart=mondayOf(new Date()); let streak=0; let first=true; let guard=0;
  while(guard<60){
    guard++;
    const c=counts[toISO(weekStart)]||0;
    if(first){
      first=false;
      if(c>=target){ streak++; weekStart=addDays(weekStart,-7); continue; }
      weekStart=addDays(weekStart,-7); continue;
    }
    if(c>=target){ streak++; weekStart=addDays(weekStart,-7); } else break;
  }
  return streak;
}
function derive(habit, checkins){
  const mine=checkins.filter(c=>c.habitId===habit.id);
  const dates=mine.map(c=>c.date).filter(Boolean);
  const set=new Set(dates);
  const streak = habit.frequency==='weekly' ? weeklyStreak(dates,targetOf(habit)) : dailyStreak(set);
  const mon=mondayOf(new Date()); const sun=addDays(mon,6);
  const thisWeek=dates.filter(ds=>{ const d=new Date(ds+'T12:00:00'); return d>=mon && d<=sun; }).length;
  const last7=[]; for(let i=6;i>=0;i--){ const d=addDays(new Date(),-i); const iso=toISO(d); last7.push({iso, done:set.has(iso), isToday:i===0, label:d.toLocaleDateString(undefined,{weekday:'narrow'})}); }
  return { streak, thisWeek, target:targetOf(habit), last7, total:dates.length, doneToday:set.has(toISO(new Date())) };
}

async function waitForGlobal(name, ms){
  const start=Date.now();
  while(Date.now()-start < (ms||3000)){
    if(window[name]) return window[name];
    await new Promise(r=>setTimeout(r,80));
  }
  return window[name] || null;
}

function ModalShell({title, onClose, children, wide}){
  const ref=useRef(null);
  useEffect(()=>{
    const el=ref.current; if(el){ const f=el.querySelector('[data-autofocus]')||el.querySelector('input,button'); if(f) f.focus(); }
    function onKey(e){
      if(e.key==='Escape'){ e.preventDefault(); onClose(); }
      if(e.key==='Tab' && ref.current){
        const items=Array.from(ref.current.querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(x=>!x.disabled && x.offsetParent!==null);
        if(!items.length) return;
        const first=items[0], last=items[items.length-1];
        if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown',onKey);
    return ()=>document.removeEventListener('keydown',onKey);
  },[onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div ref={ref} className={"relative bg-white w-full "+(wide?'max-w-lg':'max-w-md')+" max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-xl p-5 sm:p-6"}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-stone-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="w-10 h-10 rounded-full bg-stone-100 text-stone-700 text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function HabitEditorModal({habit, defaultColor, onClose, onSave, onStatus, onDeleteRequest, saving}){
  const isEdit=!!habit;
  const [name,setName]=useState(habit?habit.name:'');
  const [emoji,setEmoji]=useState(habit?(habit.emoji||'🌱'):'🌱');
  const [frequency,setFrequency]=useState(habit?(habit.frequency||'daily'):'daily');
  const [weeklyTarget,setWeeklyTarget]=useState(habit?(Number(habit.weeklyTarget)||5):5);
  const [color,setColor]=useState(habit?(habit.color||'green'):defaultColor);
  const [err,setErr]=useState('');
  const reduced = typeof window!=='undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function submit(e){
    e.preventDefault();
    if(!name.trim()){ setErr('Give your habit a name.'); return; }
    lsSet('habits.ui.theme', color);
    onSave({ name:name.trim(), emoji, frequency, weeklyTarget:Math.min(7,Math.max(1,weeklyTarget)), color, status:habit?habit.status:'active', createdAt:habit?habit.createdAt:Date.now() });
  }
  const inputCls="w-full min-h-[44px] rounded-xl border border-stone-300 px-3 py-2 text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500";
  return (
    <ModalShell title={isEdit?'Edit habit':'Add habit'} onClose={onClose} wide={true}>
      <form onSubmit={submit} noValidate>
        <label htmlFor="habit-name" className="block text-sm font-semibold text-stone-800 mb-1">Habit name</label>
        <input id="habit-name" data-autofocus value={name} onChange={e=>{setName(e.target.value); setErr('');}} placeholder="e.g. Meditation" className={inputCls} />
        {err ? <p className="text-sm text-amber-700 mt-1" role="alert">{err}</p> : null}

        <p className="text-sm font-semibold text-stone-800 mt-5 mb-2" id="emoji-label">Emoji icon</p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="emoji-label">
          {EMOJIS.map(em=>(
            <button key={em} type="button" aria-label={"Choose emoji "+em} aria-pressed={emoji===em} onClick={()=>setEmoji(em)}
              className={"w-11 h-11 rounded-full text-xl bg-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 "+(emoji===em?'ring-2 ring-emerald-500 bg-emerald-50 scale-105':'')+(reduced?'':' transition-transform duration-150')}>{em}</button>
          ))}
        </div>

        <p className="text-sm font-semibold text-stone-800 mt-5 mb-2" id="freq-label">Frequency</p>
        <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="freq-label">
          <button type="button" aria-pressed={frequency==='daily'} onClick={()=>setFrequency('daily')} className={"min-h-[44px] rounded-xl border px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 "+(frequency==='daily'?'bg-emerald-600 text-white border-emerald-600':'bg-white text-stone-700 border-stone-300')}>Daily</button>
          <button type="button" aria-pressed={frequency==='weekly'} onClick={()=>setFrequency('weekly')} className={"min-h-[44px] rounded-xl border px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 "+(frequency==='weekly'?'bg-emerald-600 text-white border-emerald-600':'bg-white text-stone-700 border-stone-300')}>Weekly target</button>
        </div>

        {frequency==='weekly' ? (
          <div className="mt-4">
            <label htmlFor="weekly-target" className="block text-sm font-semibold text-stone-800 mb-1">Times per week</label>
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Decrease weekly target" onClick={()=>setWeeklyTarget(v=>Math.max(1,v-1))} className="w-11 h-11 rounded-full bg-stone-100 text-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">−</button>
              <span id="weekly-target" className="text-lg font-bold w-16 text-center" aria-live="polite">{weeklyTarget}× / week</span>
              <button type="button" aria-label="Increase weekly target" onClick={()=>setWeeklyTarget(v=>Math.min(7,v+1))} className="w-11 h-11 rounded-full bg-stone-100 text-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">+</button>
            </div>
          </div>
        ) : <p className="text-sm text-stone-500 mt-3">Every day counts. Your streak grows with consecutive days.</p>}

        <p className="text-sm font-semibold text-stone-800 mt-5 mb-2" id="color-label">Color accent</p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="color-label">
          {COLOR_KEYS.map(k=>(
            <button key={k} type="button" aria-label={"Choose color "+COLORS[k].label} aria-pressed={color===k} onClick={()=>setColor(k)}
              className={"w-11 h-11 rounded-full focus:outline-none focus:ring-2 focus:ring-stone-700 "+COLORS[k].dot+(color===k?' ring-2 ring-offset-2 ring-stone-800 scale-110':'')+(reduced?'':' transition-transform duration-150')} />
          ))}
        </div>
        <p className="text-sm text-stone-500 mt-1">{COLORS[color].label}</p>

        <button type="submit" disabled={saving} className="mt-6 w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2">
          {saving?'Saving…':(isEdit?'Save habit':'Add habit')}
        </button>

        {isEdit ? (
          <div className="mt-5 pt-4 border-t border-stone-200">
            <p className="text-xs font-bold tracking-wide text-stone-500 uppercase mb-2">Manage</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={()=>onStatus(habit.status==='paused'?'active':'paused')} className="min-h-[44px] px-4 rounded-xl bg-stone-100 text-stone-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500">{habit.status==='paused'?'Resume':'Pause'}</button>
              <button type="button" onClick={()=>onStatus('archived')} className="min-h-[44px] px-4 rounded-xl bg-stone-100 text-stone-800 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500">Archive</button>
              <button type="button" onClick={()=>onDeleteRequest(habit)} className="min-h-[44px] px-4 rounded-xl text-red-700 font-semibold focus:outline-none focus:ring-2 focus:ring-red-400">Delete</button>
            </div>
          </div>
        ) : null}
      </form>
    </ModalShell>
  );
}

export default function App(){
  const reduced = typeof window!=='undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trans = reduced ? '' : 'transition-all duration-200';

  const [authLoading,setAuthLoading]=useState(true);
  const [user,setUser]=useState(null);
  const [authMode,setAuthMode]=useState('signin'); // signin | register | forgot
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [displayName,setDisplayName]=useState('');
  const [authError,setAuthError]=useState('');
  const [fieldErr,setFieldErr]=useState({});
  const [touched,setTouched]=useState({});
  const [authBusy,setAuthBusy]=useState(false);
  const [forgotSent,setForgotSent]=useState(false);
  const [socialBusy,setSocialBusy]=useState('');

  const [view,setView]=useState('today');
  const [habits,setHabits]=useState([]);
  const [checkins,setCheckins]=useState([]);
  const [dataLoading,setDataLoading]=useState(false);
  const [dataError,setDataError]=useState('');
  const [pending,setPending]=useState({});
  const [quickName,setQuickName]=useState('');
  const [quickErr,setQuickErr]=useState('');
  const [editor,setEditor]=useState(null); // {habit:null|habit}
  const [savingHabit,setSavingHabit]=useState(false);
  const [deleteTarget,setDeleteTarget]=useState(null);
  const [deleteText,setDeleteText]=useState('');
  const [signOutOpen,setSignOutOpen]=useState(false);
  const [defaultColor,setDefaultColor]=useState(()=>lsGet('habits.ui.theme')||'green');

  const [adminUsers,setAdminUsers]=useState([]);
  const [resetRequests,setResetRequests]=useState([]);
  const [adminLoading,setAdminLoading]=useState(false);
  const [adminError,setAdminError]=useState('');
  const [resetEmail,setResetEmail]=useState('');
  const [resetPassword,setResetPassword]=useState('');
  const [resetMsg,setResetMsg]=useState('');
  const [deleteUserTarget,setDeleteUserTarget]=useState(null);
  const [adminBusy,setAdminBusy]=useState(false);

  const isOwner = !!(user && user.isOwner);

  // ---- Auth boot ----
  useEffect(()=>{
    let cancelled=false;
    (async()=>{
      const auth=await waitForGlobal('VPAuth',3500);
      if(!auth){ if(!cancelled) setAuthLoading(false); return; }
      try{
        if(auth.socialComplete){
          const sc=await auth.socialComplete();
          if(sc && sc.email){ if(!cancelled){ setUser(sc); } }
          else if(sc && sc.error){ if(!cancelled) setAuthError('Social sign-in did not finish. Please try again or use email.'); }
        }
      }catch(e){}
      try{
        const me = auth.me ? await auth.me() : (auth.user ? auth.user() : null);
        if(!cancelled && me) setUser(me);
      }catch(e){}
      if(!cancelled) setAuthLoading(false);
    })();
    return ()=>{ cancelled=true; };
  },[]);

  const loadData=useCallback(async()=>{
    setDataLoading(true); setDataError('');
    try{
      const vp=await waitForGlobal('VPData',3000);
      if(!vp || !vp.list) throw new Error('Data unavailable');
      const [h,c]=await Promise.all([ vp.list('habits',{mine:true}), vp.list('checkins',{mine:true}) ]);
      const hs=(h||[]).map(r=>({ id:r.id, ...(r.data||{}) }));
      const cs=(c||[]).map(r=>({ id:r.id, ...(r.data||{}) }));
      hs.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
      setHabits(hs); setCheckins(cs);
    }catch(e){
      setDataError("We couldn't load your habits. Something hiccuped on our side.");
    }finally{ setDataLoading(false); }
  },[]);

  useEffect(()=>{
    if(user){
      loadData();
      const last=lsGet('habits.ui.lastView');
      if(last==='archive') setView('archive');
      else if(last==='admin' && user.isOwner) setView('admin');
      else setView('today');
    }
  },[user,loadData]);

  function goView(v){ setView(v); lsSet('habits.ui.lastView',v); }

  const loadAdmin=useCallback(async()=>{
    if(!isOwner) return;
    setAdminLoading(true); setAdminError('');
    try{
      const auth=window.VPAuth; if(!auth) throw new Error('Admin unavailable');
      const [u,r]=await Promise.all([
        auth.adminListUsers ? auth.adminListUsers() : Promise.resolve([]),
        auth.adminListResetRequests ? auth.adminListResetRequests() : Promise.resolve([])
      ]);
      setAdminUsers(Array.isArray(u)?u:(u&&u.users)||[]);
      setResetRequests(Array.isArray(r)?r:(r&&r.requests)||[]);
    }catch(e){ setAdminError('We could not load admin data. Please try again.'); }
    finally{ setAdminLoading(false); }
  },[isOwner]);

  useEffect(()=>{ if(view==='admin' && isOwner) loadAdmin(); },[view,isOwner,loadAdmin]);

  // ---- Validation helpers ----
  function validateEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||'').trim()); }
  function liveFieldErr(field){
    if(!touched[field]) return '';
    if(field==='email' && email && !validateEmail(email)) return 'Enter a valid email';
    if(field==='email' && !email) return 'Enter a valid email';
    if(field==='password' && password && password.length<8) return 'Password needs at least 8 characters';
    return '';
  }

  async function handleAuthSubmit(e){
    e.preventDefault();
    setAuthError(''); setFieldErr({});
    const errs={};
    if(!validateEmail(email)) errs.email='Enter a valid email';
    if(authMode!=='forgot'){
      if(!password || password.length<8) errs.password='Password needs at least 8 characters';
    }
    if(authMode==='register' && !displayName.trim()) errs.name='Enter your display name';
    setFieldErr(errs); setTouched({email:true,password:true,name:true});
    if(Object.keys(errs).length) return;
    const auth=await waitForGlobal('VPAuth',2000);
    if(!auth){ setAuthError('Sign-in is unavailable right now. Please try again in a moment.'); return; }
    setAuthBusy(true);
    try{
      if(authMode==='forgot'){
        try{ if(auth.requestReset) await auth.requestReset(email.trim()); }catch(err){}
        setForgotSent(true);
      }else if(authMode==='register'){
        const res=await auth.register(email.trim(), password, displayName.trim());
        setUser(res && res.email ? res : (auth.me?await auth.me():res));
      }else{
        const res=await auth.login(email.trim(), password);
        setUser(res && res.email ? res : (auth.me?await auth.me():res));
      }
    }catch(err){
      if(authMode==='forgot'){ setForgotSent(true); }
      else setAuthError(authMode==='register' ? (err.message||'We could not create your account. Please try again.') : 'Wrong email or password');
    }finally{ setAuthBusy(false); }
  }

  async function handleSocial(provider){
    setAuthError(''); setSocialBusy(provider);
    try{
      const auth=await waitForGlobal('VPAuth',2000);
      if(!auth || !auth.socialUrl) throw new Error('Social sign-in unavailable');
      const url=await auth.socialUrl(provider);
      if(url) window.location.href=url;
    }catch(e){
      setAuthError('Social sign-in opens on the published link. In preview, please use email sign-in.');
    }finally{ setSocialBusy(''); }
  }

  async function handleSignOut(){
    try{ if(window.VPAuth && window.VPAuth.logout) await window.VPAuth.logout(); }catch(e){}
    setUser(null); setSignOutOpen(false); setView('today');
    setHabits([]); setCheckins([]); setPassword(''); setAuthMode('signin'); setAuthError('');
  }

  // ---- Data mutations ----
  async function createHabit(payload){
    const vp=window.VPData; if(!vp) throw new Error('unavailable');
    await vp.add('habits', payload);
    await loadData();
  }
  async function updateHabit(id, payload){
    const vp=window.VPData; if(!vp) throw new Error('unavailable');
    await vp.update('habits', id, payload);
    await loadData();
  }
  function habitPayload(h){
    return { name:h.name, emoji:h.emoji||'🌱', color:h.color||'green', frequency:h.frequency||'daily', weeklyTarget:Number(h.weeklyTarget)||5, status:h.status||'active', createdAt:h.createdAt||Date.now() };
  }

  async function handleQuickAdd(e){
    e.preventDefault();
    if(!quickName.trim()){ setQuickErr('Name your habit first — even a tiny one counts.'); return; }
    setQuickErr('');
    try{
      await createHabit({ name:quickName.trim(), emoji:'🌱', color:defaultColor, frequency:'daily', weeklyTarget:5, status:'active', createdAt:Date.now() });
      setQuickName('');
    }catch(err){ setQuickErr("We couldn't save that habit. Please try again."); }
  }

  async function toggleCheckin(habit){
    const today=toISO(new Date());
    const existing=checkins.find(c=>c.habitId===habit.id && c.date===today);
    const key=habit.id;
    setPending(p=>({...p,[key]:true}));
    // optimistic
    const prev=checkins;
    if(existing) setCheckins(cs=>cs.filter(c=>c.id!==existing.id));
    else setCheckins(cs=>[...cs,{id:'temp-'+Date.now(), habitId:habit.id, date:today, createdAt:Date.now()}]);
    try{
      const vp=await waitForGlobal('VPData',2000); if(!vp) throw new Error('unavailable');
      if(existing) await vp.remove('checkins', existing.id);
      else await vp.add('checkins', { habitId:habit.id, date:today, createdAt:Date.now() });
      await loadData();
    }catch(err){
      setCheckins(prev);
      setDataError("We couldn't save that check-in. Please try again.");
    }finally{ setPending(p=>({...p,[key]:false})); }
  }

  async function handleSaveHabit(payload){
    setSavingHabit(true);
    try{
      if(editor && editor.habit) await updateHabit(editor.habit.id, payload);
      else await createHabit(payload);
      setEditor(null);
    }catch(err){ setDataError("We couldn't save your habit. Please try again."); }
    finally{ setSavingHabit(false); }
  }

  async function handleStatus(habit, status){
    try{
      await updateHabit(habit.id, {...habitPayload(habit), status});
      setEditor(null);
    }catch(err){ setDataError("We couldn't update that habit. Please try again."); }
  }

  async function handleDeleteHabit(){
    if(!deleteTarget) return;
    setSavingHabit(true);
    try{
      const vp=window.VPData;
      const mine=checkins.filter(c=>c.habitId===deleteTarget.id);
      for(const c of mine){ try{ await vp.remove('checkins', c.id); }catch(e){} }
      await vp.remove('habits', deleteTarget.id);
      setDeleteTarget(null); setDeleteText(''); setEditor(null);
      await loadData();
    }catch(err){ setDataError("We couldn't delete that habit. Please try again."); }
    finally{ setSavingHabit(false); }
  }

  // ---- Admin actions ----
  async function handleAdminReset(e){
    e.preventDefault(); setResetMsg('');
    if(!validateEmail(resetEmail)){ setResetMsg('Enter a valid email'); return; }
    if(!resetPassword || resetPassword.length<8){ setResetMsg('Password needs at least 8 characters'); return; }
    setAdminBusy(true);
    try{
      const res=await window.VPAuth.adminResetPassword(resetEmail.trim(), resetPassword);
      setResetMsg(res && res.emailSent ? 'Password reset — email sent to the user.' : 'Password reset done. Email was not sent.');
      setResetPassword(''); loadAdmin();
    }catch(err){ setResetMsg('Could not reset that password. Please try again.'); }
    finally{ setAdminBusy(false); }
  }
  async function handleDeleteUser(){
    if(!deleteUserTarget) return;
    setAdminBusy(true);
    try{
      await window.VPAuth.adminDeleteUser(deleteUserTarget.email);
      setDeleteUserTarget(null); loadAdmin();
    }catch(err){ setAdminError('Could not delete that user. Please try again.'); }
    finally{ setAdminBusy(false); }
  }
  async function handleDismissReset(emailAddr){
    try{ await window.VPAuth.adminDeleteResetRequest(emailAddr); loadAdmin(); }
    catch(err){ setAdminError('Could not clear that request. Please try again.'); }
  }

  // ---- Derived ----
  const activeHabits=useMemo(()=>habits.filter(h=>h.status==='active'),[habits]);
  const pausedHabits=useMemo(()=>habits.filter(h=>h.status==='paused'),[habits]);
  const archivedHabits=useMemo(()=>habits.filter(h=>h.status==='archived'),[habits]);
  const doneTodayCount=useMemo(()=>activeHabits.filter(h=>derive(h,checkins).doneToday).length,[activeHabits,checkins]);
  const todayPct=activeHabits.length?Math.round(doneTodayCount/activeHabits.length*100):0;
  const displayNameUser=user?(user.name||user.email||'there'):'there';
  const todayLong=new Date().toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});

  // ---- Loading ----
  if(authLoading){
    return (
      <div className="min-h-screen bg-[#FBF7F0] flex flex-col items-center justify-center px-4">
        <div className="text-4xl mb-2" aria-hidden="true">🌱</div>
        <h1 className="text-2xl font-bold text-stone-900">Little Wins</h1>
        <p className="text-stone-500 mt-1">Small steps, every day.</p>
        <div className={"mt-6 w-8 h-8 rounded-full border-4 border-stone-200 border-t-emerald-600 "+(reduced?'':'animate-spin')} role="status" aria-label="Loading"></div>
      </div>
    );
  }

  // ---- Sign-in ----
  if(!user){
    const inputCls="w-full min-h-[48px] rounded-xl border border-stone-300 px-3 py-2 bg-white text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500";
    return (
      <div className="min-h-screen bg-[#FBF7F0] text-stone-900">
        <main className="max-w-md mx-auto px-4 py-10 sm:py-16 flex flex-col items-center">
          <div className="text-5xl mb-3" aria-hidden="true">🌱</div>
          <h1 className="text-3xl font-extrabold text-center">Little Wins</h1>
          <p className="text-stone-600 text-center mt-2 text-base">Small steps, every day — you've got this.</p>
          <p className="text-stone-500 text-center mt-1 text-sm">Track habits, keep your streak, and feel good doing it.</p>

          <section className="w-full bg-white rounded-3xl shadow-sm border border-stone-200 p-5 sm:p-6 mt-8" aria-label="Sign in">
            {authMode==='forgot' ? (
              forgotSent ? (
                <div>
                  <h2 className="text-xl font-bold mb-2">Forgot password</h2>
                  <p className="text-stone-700 bg-emerald-50 border border-emerald-100 rounded-xl p-3">Check your inbox — if an account exists, we sent a reset link.</p>
                  <button type="button" onClick={()=>{setForgotSent(false); setAuthMode('signin');}} className="mt-4 w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Back to sign in</button>
                </div>
              ) : (
                <form onSubmit={handleAuthSubmit} noValidate>
                  <h2 className="text-xl font-bold mb-1">Forgot password</h2>
                  <p className="text-sm text-stone-500 mb-4">Enter your email and we'll send a reset link.</p>
                  <label htmlFor="forgot-email" className="block text-sm font-semibold mb-1">Email</label>
                  <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} onBlur={()=>setTouched(t=>({...t,email:true}))} className={inputCls} />
                  {(fieldErr.email||liveFieldErr('email')) ? <p className="text-sm text-amber-700 mt-1">{fieldErr.email||liveFieldErr('email')}</p> : null}
                  {authError ? <p className="text-sm text-amber-700 mt-2" role="alert">{authError}</p> : null}
                  <button type="submit" disabled={authBusy} className="mt-4 w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500">{authBusy?'Sending…':'Send reset link'}</button>
                  <button type="button" onClick={()=>setAuthMode('signin')} className="mt-3 w-full min-h-[44px] text-emerald-700 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-xl">Back to sign in</button>
                </form>
              )
            ) : (
              <form onSubmit={handleAuthSubmit} noValidate>
                <h2 className="text-xl font-bold mb-4">{authMode==='register'?'Create account':'Sign in'}</h2>
                {authMode==='register' ? (
                  <div className="mb-3">
                    <label htmlFor="display-name" className="block text-sm font-semibold mb-1">Display name</label>
                    <input id="display-name" type="text" autoComplete="name" value={displayName} onChange={e=>setDisplayName(e.target.value)} onBlur={()=>setTouched(t=>({...t,name:true}))} className={inputCls} placeholder="Your name" />
                    {fieldErr.name ? <p className="text-sm text-amber-700 mt-1">{fieldErr.name}</p> : null}
                  </div>
                ) : null}
                <div className="mb-3">
                  <label htmlFor="email" className="block text-sm font-semibold mb-1">Email</label>
                  <input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} onBlur={()=>setTouched(t=>({...t,email:true}))} className={inputCls} placeholder="you@example.com" />
                  {(fieldErr.email||liveFieldErr('email')) ? <p className="text-sm text-amber-700 mt-1">{fieldErr.email||liveFieldErr('email')}</p> : null}
                </div>
                <div className="mb-2">
                  <label htmlFor="password" className="block text-sm font-semibold mb-1">Password</label>
                  <input id="password" type="password" autoComplete={authMode==='register'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} onBlur={()=>setTouched(t=>({...t,password:true}))} className={inputCls} placeholder="At least 8 characters" />
                  {(fieldErr.password||liveFieldErr('password')) ? <p className="text-sm text-amber-700 mt-1">{fieldErr.password||liveFieldErr('password')}</p> : null}
                </div>
                {authError ? <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3 mt-3" role="alert">{authError}</p> : null}
                <button type="submit" disabled={authBusy} className="mt-4 w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2">
                  {authBusy?'Please wait…':(authMode==='register'?'Create account':'Sign in')}
                </button>
                <div className="text-right mt-2">
                  <button type="button" onClick={()=>{setAuthMode('forgot'); setAuthError(''); setForgotSent(false);}} className="text-sm text-emerald-700 font-semibold underline focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Forgot password?</button>
                </div>

                <div className="flex items-center gap-3 my-5" aria-hidden="true"><span className="flex-1 border-t border-stone-200"></span><span className="text-xs text-stone-400 font-semibold">OR</span><span className="flex-1 border-t border-stone-200"></span></div>

                <div className="space-y-2">
                  <button type="button" onClick={()=>handleSocial('google')} disabled={!!socialBusy} className="w-full min-h-[48px] rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60">
                    {socialBusy==='google'?'Opening Google…':'Continue with Google'}
                  </button>
                  <button type="button" onClick={()=>handleSocial('github')} disabled={!!socialBusy} className="w-full min-h-[48px] rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60">
                    {socialBusy==='github'?'Opening GitHub…':'Continue with GitHub'}
                  </button>
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 text-center">
                  {authMode==='signin' ? (
                    <p className="text-sm text-stone-600">New here? <button type="button" onClick={()=>{setAuthMode('register'); setAuthError('');}} className="text-emerald-700 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Create account</button></p>
                  ) : (
                    <p className="text-sm text-stone-600">Already have an account? <button type="button" onClick={()=>{setAuthMode('signin'); setAuthError('');}} className="text-emerald-700 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded px-1">Sign in</button></p>
                  )}
                </div>
              </form>
            )}
          </section>
          <p className="text-xs text-stone-400 mt-6 text-center">Your habits are private — only you can see them.</p>
        </main>
      </div>
    );
  }

  // ---- Signed-in shell ----
  const navBtn=(v,label)=>(
    <button key={v} type="button" onClick={()=>goView(v)} aria-pressed={view===v}
      className={"min-h-[40px] px-3 rounded-full text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 "+(view===v?'bg-emerald-600 text-white':'bg-white text-stone-700 border border-stone-200')}>{label}</button>
  );

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-stone-900 font-sans">
      <div className="max-w-lg mx-auto px-4 pb-28">
        <header className="pt-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-emerald-700">🌱 Little Wins</p>
              <h1 className="text-2xl font-extrabold mt-1">Hello, {displayNameUser.split(' ')[0]}</h1>
              <p className="text-stone-500 text-sm">{todayLong}</p>
            </div>
            <button type="button" onClick={()=>setSignOutOpen(true)} aria-label="Sign out" className="min-h-[44px] px-3 rounded-xl bg-white border border-stone-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 shrink-0">Sign out</button>
          </div>
          <nav className="flex flex-wrap gap-2 mt-4" aria-label="Views">
            {navBtn('today','Today')}
            {navBtn('archive','Archive')}
            {isOwner ? navBtn('admin','Admin') : null}
          </nav>
        </header>

        {dataError ? (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3" role="alert">
            <p className="text-sm text-amber-900">{dataError}</p>
            <button type="button" onClick={loadData} className="min-h-[40px] px-3 rounded-lg bg-white border border-amber-300 font-semibold text-sm shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500">Try again</button>
          </div>
        ) : null}

        {view==='today' ? (
          <main>
            <section className="mt-5 bg-white rounded-3xl border border-stone-200 shadow-sm p-5" aria-label="Today summary">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold">Today</h2>
                <p className="text-sm font-semibold text-stone-600">{doneTodayCount} of {activeHabits.length} done</p>
              </div>
              <div className="h-3 rounded-full bg-stone-100 mt-3 overflow-hidden" role="progressbar" aria-valuenow={todayPct} aria-valuemin="0" aria-valuemax="100" aria-label="Today progress">
                <div className={"h-full bg-emerald-500 rounded-full "+trans} style={{width:todayPct+'%'}}></div>
              </div>
              <p className="text-sm text-stone-500 mt-2">{activeHabits.length===0?'Add a habit to get started.':(doneTodayCount===activeHabits.length?'All done for today 🎉 Nice work.':todayPct+'% of today complete — keep going.') }</p>
            </section>

            <form onSubmit={handleQuickAdd} className="mt-4 bg-white rounded-3xl border border-stone-200 shadow-sm p-4" noValidate>
              <label htmlFor="quick-add" className="block text-sm font-semibold mb-2">Quick add a habit</label>
              <div className="flex gap-2">
                <input id="quick-add" value={quickName} onChange={e=>{setQuickName(e.target.value); setQuickErr('');}} placeholder="e.g. Read 10 minutes" className="flex-1 min-w-0 min-h-[48px] rounded-xl border border-stone-300 px-3 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                <button type="submit" className="min-h-[48px] px-4 rounded-xl bg-emerald-600 text-white font-bold shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500">Add</button>
              </div>
              {quickErr ? <p className="text-sm text-amber-700 mt-2" role="alert">{quickErr}</p> : null}
              <p className="text-xs text-stone-400 mt-2">Press Enter to add. Tap a habit card to edit it.</p>
            </form>

            <h2 className="text-sm font-bold tracking-wide text-stone-500 uppercase mt-7 mb-3">Habits</h2>

            {dataLoading ? (
              <div className="space-y-3" aria-label="Loading habits">
                {[1,2,3].map(i=>(<div key={i} className={"h-28 rounded-3xl bg-stone-200 "+(reduced?'':'animate-pulse')}></div>))}
              </div>
            ) : activeHabits.length===0 && pausedHabits.length===0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-6 text-center">
                <div className="text-4xl mb-2" aria-hidden="true">🌱</div>
                <p className="font-semibold text-stone-800">Your first habit starts today. Add one — you've got this.</p>
                <button type="button" onClick={()=>setEditor({habit:null})} className="mt-4 min-h-[48px] px-5 rounded-xl bg-emerald-600 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Add habit</button>
              </div>
            ) : (
              <div className="space-y-3">
                {activeHabits.map(h=>{
                  const d=derive(h,checkins); const c=colorOf(h);
                  const weekPct=Math.min(100,Math.round(d.thisWeek/d.target*100));
                  const isPending=!!pending[h.id];
                  return (
                    <article key={h.id} className={"bg-white rounded-3xl border border-stone-200 shadow-sm p-4 hover:shadow-md "+(reduced?'':'transition-shadow duration-200')}>
                      <div className="flex items-start gap-3">
                        <button type="button" onClick={()=>toggleCheckin(h)} disabled={isPending}
                          aria-pressed={d.doneToday} aria-label={(d.doneToday?'Uncheck ':'Check in ')+h.name+' today'}
                          className={"w-12 h-12 rounded-full shrink-0 flex items-center justify-center text-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60 "+(d.doneToday?c.dot+' scale-105':'bg-white border-2 border-stone-300 text-transparent')+(reduced?'':' transition-all duration-200')}>
                          {d.doneToday?'✓':''}
                        </button>
                        <button type="button" onClick={()=>setEditor({habit:h})} aria-label={"Open habit "+h.name} className="flex-1 min-w-0 text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 p-1 -m-1">
                          <span className="flex items-center gap-2 flex-wrap">
                            <span className="text-2xl" aria-hidden="true">{h.emoji||'🌱'}</span>
                            <span className="font-bold text-stone-900">{h.name}</span>
                            <span className="text-sm font-bold" aria-label={"Current streak "+d.streak}>🔥 {d.streak}</span>
                          </span>
                          <span className="block text-sm text-stone-500 mt-1">{h.frequency==='weekly' ? (h.weeklyTarget+'×/week') : 'Daily'} · {d.thisWeek}/{d.target} this week</span>
                          <span className="block h-2 rounded-full bg-stone-100 mt-2 overflow-hidden"><span className={"block h-full rounded-full "+c.bar+(reduced?'':' transition-all duration-200')} style={{width:weekPct+'%'}}></span></span>
                          <span className="flex justify-between mt-3 px-1" aria-label="Last 7 days">
                            {d.last7.map(day=>(
                              <span key={day.iso} className="flex flex-col items-center gap-1">
                                <span className={"w-4 h-4 rounded-full "+(day.done?c.dot:'bg-stone-200')+(day.isToday?' ring-2 ring-offset-1 ring-stone-700':'')+(day.done&&!reduced?' scale-110':'')}></span>
                                <span className="text-[10px] text-stone-400 font-semibold">{day.label}</span>
                              </span>
                            ))}
                          </span>
                          <span className="sr-only">{d.doneToday?'Checked in today':'Not checked in today'}</span>
                        </button>
                      </div>
                      {isPending ? <p className="text-xs text-stone-400 mt-2">Saving…</p> : null}
                    </article>
                  );
                })}
              </div>
            )}

            {pausedHabits.length>0 ? (
              <section className="mt-7" aria-label="Paused habits">
                <h2 className="text-sm font-bold tracking-wide text-stone-500 uppercase mb-3">Paused</h2>
                <div className="space-y-3">
                  {pausedHabits.map(h=>{
                    const d=derive(h,checkins);
                    return (
                      <button key={h.id} type="button" onClick={()=>setEditor({habit:h})} className="w-full text-left bg-stone-100 rounded-3xl border border-stone-200 p-4 opacity-70 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                        <span className="flex items-center gap-2 flex-wrap"><span className="text-xl">{h.emoji||'🌱'}</span><span className="font-bold">{h.name}</span><span className="text-xs font-bold bg-stone-300 text-stone-700 rounded-full px-2 py-1">Paused</span><span className="text-sm">🔥 {d.streak}</span></span>
                        <span className="block text-sm text-stone-500 mt-1">Paused habits keep their history. Tap to resume.</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {activeHabits.length>0 && doneTodayCount===activeHabits.length ? (
              <p className="mt-5 text-center font-semibold text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-2xl p-4">All done for today 🎉 Nice work.</p>
            ) : null}
          </main>
        ) : null}

        {view==='archive' ? (
          <main className="mt-6">
            <h2 className="text-xl font-bold">Archive</h2>
            <p className="text-sm text-stone-500 mt-1">Archived habits don't count toward today or streaks.</p>
            {dataLoading ? (
              <div className="space-y-3 mt-4">{[1,2].map(i=>(<div key={i} className={"h-24 rounded-3xl bg-stone-200 "+(reduced?'':'animate-pulse')}></div>))}</div>
            ) : archivedHabits.length===0 ? (
              <div className="mt-4 bg-white rounded-3xl border border-stone-200 p-6 text-center">
                <p className="text-stone-600">Nothing archived. Pause or archive habits you want to set aside.</p>
                <button type="button" onClick={()=>goView('today')} className="mt-4 min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Back to Today</button>
              </div>
            ) : (
              <div className="space-y-3 mt-4">
                {archivedHabits.map(h=>{
                  const d=derive(h,checkins);
                  return (
                    <article key={h.id} className="bg-white rounded-3xl border border-stone-200 p-4 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold"><span aria-hidden="true">{h.emoji||'🌱'} </span>{h.name}</p>
                        <p className="text-sm text-stone-500 mt-1">{d.total} lifetime check-ins · 🔥 {d.streak} streak · Started {fmtDate(h.createdAt||Date.now())}</p>
                      </div>
                      <button type="button" onClick={()=>handleStatus(h,'active')} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white font-bold shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500">Restore</button>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        ) : null}

        {view==='admin' && isOwner ? (
          <main className="mt-6 space-y-6">
            <div>
              <h2 className="text-xl font-bold">Admin</h2>
              <p className="text-sm text-stone-500">Owner-only area. Manage accounts and password resets.</p>
            </div>
            {adminError ? <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3" role="alert">{adminError}</p> : null}

            <section className="bg-white rounded-3xl border border-stone-200 p-5" aria-label="Users">
              <h3 className="font-bold text-lg mb-3">Users</h3>
              {adminLoading ? <p className="text-stone-500 text-sm">Loading users…</p> : adminUsers.length===0 ? (
                <p className="text-stone-500 text-sm">No users found yet.</p>
              ) : (
                <div className="space-y-3">
                  {adminUsers.map(u=>{
                    const em=u.email||''; const joined=u.createdAt||u.signupDate||u.created_at||u.joinedAt;
                    const count=(u.recordCount!==undefined?u.recordCount:(u.count!==undefined?u.count:'—'));
                    return (
                      <div key={em||u.id} className="border border-stone-100 rounded-2xl p-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold truncate">{u.name||'Unnamed'} {u.isOwner?<span className="text-xs bg-emerald-100 text-emerald-800 rounded-full px-2 py-0.5 ml-1">Owner</span>:null}</p>
                          <p className="text-sm text-stone-600 truncate">{em}</p>
                          <p className="text-xs text-stone-400 mt-1">Joined {joined?fmtDate(joined):'—'} · {count} records</p>
                        </div>
                        {!u.isOwner ? (
                          <button type="button" onClick={()=>setDeleteUserTarget(u)} aria-label={"Delete user "+em} className="min-h-[40px] px-3 rounded-lg text-red-700 font-semibold text-sm shrink-0 focus:outline-none focus:ring-2 focus:ring-red-400">Delete</button>
                        ) : <span className="text-xs text-stone-400 shrink-0 pt-2">You</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white rounded-3xl border border-stone-200 p-5" aria-label="Password reset requests">
              <h3 className="font-bold text-lg mb-1">Password reset requests</h3>
              <p className="text-sm text-stone-500 mb-3">Pending requests from “Forgot password?”.</p>
              {adminLoading ? <p className="text-stone-500 text-sm">Loading requests…</p> : resetRequests.length===0 ? (
                <p className="text-stone-500 text-sm">No pending reset requests.</p>
              ) : (
                <div className="space-y-2 mb-4">
                  {resetRequests.map((r,idx)=>{
                    const em=typeof r==='string'?r:(r.email||r.userEmail||'');
                    return (
                      <div key={em||idx} className="flex items-center justify-between gap-3 border border-stone-100 rounded-2xl p-3">
                        <p className="text-sm font-semibold truncate">{em}</p>
                        <button type="button" onClick={()=>handleDismissReset(em)} aria-label={"Dismiss reset request for "+em} className="min-h-[40px] px-3 rounded-lg bg-stone-100 font-semibold text-sm shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500">Dismiss</button>
                      </div>
                    );
                  })}
                </div>
              )}
              <form onSubmit={handleAdminReset} className="border-t border-stone-100 pt-4" noValidate>
                <h4 className="font-bold mb-3">Reset a password</h4>
                <label htmlFor="admin-reset-email" className="block text-sm font-semibold mb-1">User email</label>
                <input id="admin-reset-email" type="email" value={resetEmail} onChange={e=>setResetEmail(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3 mb-3 focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="user@example.com" />
                <label htmlFor="admin-reset-password" className="block text-sm font-semibold mb-1">New password</label>
                <input id="admin-reset-password" type="password" value={resetPassword} onChange={e=>setResetPassword(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-stone-300 px-3 focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="At least 8 characters" />
                {resetMsg ? <p className="text-sm text-stone-700 bg-stone-50 border border-stone-200 rounded-xl p-3 mt-3" role="status">{resetMsg}</p> : null}
                <button type="submit" disabled={adminBusy} className="mt-3 w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500">{adminBusy?'Resetting…':'Reset password'}</button>
              </form>
            </section>
          </main>
        ) : null}
      </div>

      {view==='today' ? (
        <div className="fixed inset-x-0 bottom-5 flex justify-center pointer-events-none px-4">
          <button type="button" onClick={()=>setEditor({habit:null})} aria-label="Add habit" className="pointer-events-auto w-14 h-14 rounded-full bg-emerald-600 text-white text-3xl font-bold shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2">+</button>
        </div>
      ) : null}

      {editor ? (
        <HabitEditorModal habit={editor.habit} defaultColor={defaultColor} saving={savingHabit}
          onClose={()=>setEditor(null)} onSave={handleSaveHabit} onStatus={handleStatus}
          onDeleteRequest={(h)=>{ setDeleteTarget(h); setDeleteText(''); }} />
      ) : null}

      {deleteTarget ? (
        <ModalShell title="Delete habit" onClose={()=>setDeleteTarget(null)}>
          <p className="text-stone-700">This permanently removes all check-ins for '{deleteTarget.name}'.</p>
          <label htmlFor="delete-confirm" className="block text-sm font-semibold mt-4 mb-1">Type the habit name to confirm</label>
          <input id="delete-confirm" data-autofocus value={deleteText} onChange={e=>setDeleteText(e.target.value)} placeholder={deleteTarget.name} className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3 focus:outline-none focus:ring-2 focus:ring-red-400" />
          <div className="flex gap-2 mt-5">
            <button type="button" onClick={()=>setDeleteTarget(null)} className="flex-1 min-h-[48px] rounded-xl bg-stone-100 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Cancel</button>
            <button type="button" disabled={deleteText.trim()!==deleteTarget.name || savingHabit} onClick={handleDeleteHabit} className="flex-1 min-h-[48px] rounded-xl bg-red-600 text-white font-bold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-400">{savingHabit?'Deleting…':'Delete habit'}</button>
          </div>
        </ModalShell>
      ) : null}

      {signOutOpen ? (
        <ModalShell title="Sign out" onClose={()=>setSignOutOpen(false)}>
          <p className="text-stone-700">Sign out of Little Wins on this device? Your habits will be here when you return.</p>
          <div className="flex gap-2 mt-5">
            <button type="button" onClick={()=>setSignOutOpen(false)} className="flex-1 min-h-[48px] rounded-xl bg-stone-100 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Cancel</button>
            <button type="button" onClick={handleSignOut} className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Sign out</button>
          </div>
        </ModalShell>
      ) : null}

      {deleteUserTarget ? (
        <ModalShell title="Delete user" onClose={()=>setDeleteUserTarget(null)}>
          <p className="text-stone-700">Deleting <strong>{deleteUserTarget.email}</strong> is permanent. This cannot be undone.</p>
          <div className="flex gap-2 mt-5">
            <button type="button" onClick={()=>setDeleteUserTarget(null)} className="flex-1 min-h-[48px] rounded-xl bg-stone-100 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500">Cancel</button>
            <button type="button" disabled={adminBusy} onClick={handleDeleteUser} className="flex-1 min-h-[48px] rounded-xl bg-red-600 text-white font-bold disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-red-400">{adminBusy?'Deleting…':'Delete user'}</button>
          </div>
        </ModalShell>
      ) : null}
    </div>
  );
}
