'use strict';
const $=s=>document.querySelector(s), app=$('#app'), params=new URLSearchParams(location.search), cfg=window.CLASSROOM_CONFIG||{};
const configured=params.get('api')||cfg.apiUrl;
const API=configured||'/api/classroom';
const safeUrl=s=>{try{let u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return ''}};
const FORMS=safeUrl(params.get('forms')||cfg.formsUrl||'');
const mode=params.get('mode')==='forms'?'forms':'live';
const titles={pixels:'Pixels',freeguy:'Free Guy',tie:'It’s a tie!'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let id=storage.get('premiere-device')||crypto.randomUUID();storage.set('premiere-device',id);
let code='',timer,teacherKey='',active=null,waiting=false,stopCinema=null;
async function api(op,body={}){
  const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...body}),cache:'no-store',signal:AbortSignal.timeout(12000)});
  let data;try{data=await res.json()}catch{throw new Error('The API did not return JSON. Check the deployment or URL.')}
  if(!res.ok||data.ok===false)throw new Error(data.error||'Connection failed.');
  return data;
}
function baseLink(extra={}){const u=new URL(location.pathname,location.origin);if(configured)u.searchParams.set('api',configured);for(const [k,v] of Object.entries(extra))u.searchParams.set(k,v);return u.href;}
function error(msg){const e=$('#err');if(e)e.textContent=msg||''}
function setBusy(b){waiting=b;document.querySelectorAll('button[data-action]').forEach(x=>x.disabled=b)}
function home(){document.body.classList.remove('playing-cinema');clearInterval(timer);app.innerHTML='<section class="panel narrow"><span class="eyebrow">Student challenge</span><h1>Cinema Crossing.</h1><p>Cross to the theater twice to unlock the movie ballot.</p><form id="join"><label for="code">Class session code</label><input class="code" id="code" maxlength="6" autocomplete="off" placeholder="ABC123" value="'+esc(params.get('code')||'')+'" required><div class="error" id="err"></div><button data-action>Join classroom</button></form><p>Ask your teacher for the code on the board.</p></section>';
$('#join').onsubmit=async e=>{e.preventDefault();if(waiting)return;code=$('#code').value.trim().toUpperCase();setBusy(true);error('');try{const s=await api('join',{code,id});if(s.me?.vote)receipt(s.me.vote);else if(s.closed)closed(s);else if(s.me?.solved)choices();else puzzle();}catch(err){error(err.message)}finally{setBusy(false);}};
if(params.get('code'))$('#join').requestSubmit();}
function puzzle(){
 clearInterval(timer);
 if(stopCinema)stopCinema();
 document.body.classList.add('playing-cinema');
 stopCinema=window.startCinema(app,solveCrossing);
}
async function solveCrossing(crossings){
 document.body.classList.remove('playing-cinema');
 if(stopCinema){stopCinema();stopCinema=null;}
 if(mode==='forms'){choices();return;}
 app.innerHTML='<section class="panel narrow"><span class="eyebrow">Both movies unlocked</span><h1>Preparing your ballot…</h1><div id="err" class="error"></div><button id="retry" hidden data-action>Retry connection</button></section>';
 $('#retry').onclick=()=>solveCrossing(crossings);
 setBusy(true);
 try{await api('solve',{code,id,crossings});choices();}
 catch(e){error(e.message);$('#retry').hidden=false;}
 finally{setBusy(false);}
}
function choices(){
 document.body.classList.remove('playing-cinema');
 if(mode==='forms'){
   app.innerHTML='<section class="panel narrow"><span class="eyebrow">Both movies unlocked</span><h1>Unlock your ballot.</h1><p>Choose between Pixels (106 minutes) and Free Guy (115 minutes) in the Microsoft Forms ballot.</p>'+(FORMS?'<a class="button" href="'+esc(FORMS)+'">Open movie ballot</a>':'<p class="error">No ballot link was provided. Ask your teacher.</p>')+'</section>';return;
 }
 app.innerHTML='<section class="live-ballot"><span class="eyebrow">Both movies unlocked</span><h1>Choose your feature.</h1><div class="poster-choices"><button class="poster-vote pixels-frame" data-choice="pixels"><img src="assets/pixels.webp" alt="Pixels movie poster"><div class="poster-details"><strong>Pixels</strong><span>PG-13 · 106 min</span><b>VOTE FOR PIXELS</b></div></button><button class="poster-vote free-frame" data-choice="freeguy"><img src="assets/free-guy.webp" alt="Free Guy movie poster"><div class="poster-details"><strong>Free Guy</strong><span>PG-13 · 115 min</span><b>VOTE FOR FREE GUY</b></div></button></div><div class="error" id="err"></div></section>';
 document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>vote(b.dataset.choice));
}
async function vote(choice){if(waiting)return;if(mode==='forms'){if(!FORMS){error('The teacher has not provided a Forms link.');return;}location.href=FORMS;return;}if(!confirm('Submit your vote for '+titles[choice]+'?'))return;waiting=true;document.querySelectorAll('[data-choice]').forEach(b=>b.disabled=true);try{await api('vote',{code,id,choice});receipt(choice);}catch(e){error(e.message);document.querySelectorAll('[data-choice]').forEach(b=>b.disabled=false);}finally{waiting=false;}}
function receipt(choice){clearInterval(timer);app.innerHTML='<section class="panel narrow"><span class="eyebrow">Vote recorded</span><h1>You’re in!</h1><p>You voted for <strong>'+esc(titles[choice])+'</strong>. Watch the classroom screen for the results.</p><div id="studentResult"></div></section>';const poll=async()=>{try{const s=await api('status',{code});if(s.closed){clearInterval(timer);$('#studentResult').innerHTML='<h2 class="ok">'+esc(titles[s.winner])+'</h2>';}}catch{}};timer=setInterval(poll,2500);poll();}
function closed(s){app.innerHTML='<section class="panel narrow"><h1>Voting has closed.</h1><p>'+esc(titles[s.winner]||'Watch the classroom display.')+'</p></section>';}
function teacher(){clearInterval(timer);app.innerHTML='<section class="panel narrow"><span class="eyebrow">Teacher console</span><h1>Start a class vote.</h1><form id="teacherForm"><label for="key">Teacher key (from Azure settings)</label><input id="key" type="password" autocomplete="off" required><label for="period">Class period</label><select id="period"><option>1</option><option>2</option><option>4</option><option>5</option><option>6</option><option>Test</option></select><div class="error" id="err"></div><button data-action>Create session</button></form><hr style="border-color:#263753;margin:24px 0"><label for="resume">Or resume an existing session</label><div class="row"><input class="code" id="resume" maxlength="6" placeholder="ABC123"><button class="secondary" id="resumeBtn">Resume</button></div><details style="margin-top:22px"><summary>Microsoft Forms fallback</summary><label for="forms">Ballot URL</label><input id="forms" placeholder="https://forms.office.com/…"><button id="fallback" class="secondary" style="margin-top:10px">Create fallback student link</button><p id="fallbackLink"></p></details></section>';
$('#teacherForm').onsubmit=async e=>{e.preventDefault();teacherKey=$('#key').value;setBusy(true);try{active=await api('create',{key:teacherKey,period:$('#period').value});dashboard();}catch(e){error(e.message)}finally{setBusy(false)}};
$('#resumeBtn').onclick=async()=>{teacherKey=$('#key').value;try{active=await api('status',{code:$('#resume').value.trim().toUpperCase()});dashboard();}catch(e){error(e.message)}};
$('#fallback').onclick=()=>{const f=safeUrl($('#forms').value);if(!f){$('#fallbackLink').textContent='Enter a valid HTTPS Forms link.';return;}const link=baseLink({mode:'forms',forms:f});$('#fallbackLink').innerHTML='<a href="'+esc(link)+'" target="_blank" rel="noopener">Open fallback student puzzle</a><br><input readonly value="'+esc(link)+'">';};
}
function dashboard(){clearInterval(timer);const link=baseLink({code:active.code});app.innerHTML='<section class="panel stack"><div class="row" style="justify-content:space-between"><span class="eyebrow">Period '+esc(active.period)+' · Live classroom</span><button class="secondary" id="new">New session</button></div><div class="row" style="justify-content:space-between"><div><h2>Join with code</h2><div class="sessioncode">'+esc(active.code)+'</div></div><div><a class="button secondary" href="'+esc(link)+'" target="_blank" rel="noopener">Open student page</a><button class="secondary" id="copy">Copy student link</button></div></div><div class="stats"><div class="stat"><span>Joined</span><b id="joined">0</b></div><div class="stat"><span>Solved</span><b id="solved">0</b></div><div class="stat"><span>Voted</span><b id="voted">0</b></div></div><div class="track"><div class="bar" id="bar"></div></div><p id="statusText">Vote totals are hidden until you close voting.</p><div id="reveal"></div><div class="row"><button class="danger" id="close" data-action>Close voting &amp; reveal winner</button><div class="error" id="err"></div></div><details><summary>Optional PowerPoint links</summary><label>Pixels presentation link</label><input id="pixelsPpt" value="'+esc(storage.get('pixelsPpt')||'')+'"><label>Free Guy presentation link</label><input id="freeguyPpt" value="'+esc(storage.get('freeguyPpt')||'')+'"><button id="savePpt" class="secondary" style="margin-top:10px">Save links on this computer</button></details></section>';
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(link);$('#copy').textContent='Copied!';}catch{prompt('Copy student link:',link);}};
$('#new').onclick=()=>{if(active.closed||confirm('Leave this session open and go to the teacher console?'))teacher();};
$('#savePpt').onclick=()=>{for(const k of ['pixelsPpt','freeguyPpt'])storage.set(k,safeUrl($('#'+k).value));$('#savePpt').textContent='Saved';renderDashboard();};
$('#close').onclick=async()=>{if(!confirm('Close voting and reveal the winner for this period?'))return;setBusy(true);try{active=await api('close',{key:teacherKey,code:active.code});renderDashboard();}catch(e){error(e.message)}finally{setBusy(false);}};
renderDashboard();const poll=async()=>{try{const current=active.code; const next=await api('status',{code:current});if(active.code!==current||active.closed&&!next.closed)return;active=next;error('');renderDashboard()}catch(e){error('Refresh failed: '+e.message)}};if(!active.closed)timer=setInterval(poll,2000);}
function renderDashboard(){if(!$('#joined'))return;for(const k of ['joined','solved','voted'])$('#'+k).textContent=active[k];$('#bar').style.width=(active.joined?100*active.voted/active.joined:0)+'%';if(!active.closed)return;clearInterval(timer);$('#close').hidden=true;$('#statusText').textContent='Voting closed · '+active.voted+' votes';const link=active.winner==='tie'?'':safeUrl(storage.get(active.winner+'Ppt')||'');$('#reveal').innerHTML='<div class="winner"><span class="eyebrow">Tonight’s feature</span><h1>'+esc(titles[active.winner])+'</h1><h2>Pixels '+active.pixels+' &nbsp; · &nbsp; Free Guy '+active.freeguy+'</h2>'+(link?'<a class="button" href="'+esc(link)+'" target="_blank" rel="noopener">Launch presentation</a>':'<p>'+(active.winner==='tie'?'Use a teacher-selected tiebreaker.':'Switch to the winning movie’s introduction presentation.')+'</p>')+'</div>';}
function diagnostic(){app.innerHTML='<section class="panel narrow"><span class="eyebrow">District connectivity</span><h1>Connection test</h1><p>Test this on a managed Chromebook. A successful test writes and removes an anonymous diagnostic row.</p><ul class="tests"><li class="ok">✓ Frontend loaded</li><li id="net">○ Backend + storage</li><li id="write">○ Write and read test</li></ul><button id="test">Run tests</button><p class="muted">API: '+esc(API)+'</p><div id="err" class="error"></div></section>';$('#test').onclick=async()=>{error('');$('#net').textContent='… Testing backend';$('#write').textContent='○ Write and read test';$('#test').disabled=true;try{await api('health');$('#net').textContent='✓ Backend + storage reachable';$('#net').className='ok';const r=await api('diagnostic');if(!r.ok||!r.write||!r.read)throw new Error('Write/read failed');$('#write').textContent='✓ Test row written and retrieved';$('#write').className='ok';}catch(e){error(e.message);if(!$('#net').textContent.startsWith('✓')){$('#net').textContent='✕ Backend or storage unavailable';$('#net').className='error'}else{$('#write').textContent='✕ Write/read test failed';$('#write').className='error'}}finally{$('#test').disabled=false;}}}
if(params.get('view')==='teacher')teacher();else if(params.get('view')==='test')diagnostic();else if(mode==='forms')puzzle();else home();
