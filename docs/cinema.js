// Cinema Crossing: standalone original arcade challenge, embedded in the classroom student page.
window.startCinema = function(root,onComplete) {
  root.innerHTML = "<section id=\"game\" class=\"cinema-game game-layout\">\n<div class=\"gamepanel\">\n<div class=\"hud\"><div><span>CROSSING</span><b id=\"zone\">1 / 2</b></div><div><span>COLLISIONS</span><b id=\"hits\">0 / 3</b></div><div><span>TIME</span><b id=\"clock\">0:00</b></div></div>\n<div class=\"board-wrap\"><canvas id=\"crossing\" width=\"600\" height=\"390\" aria-label=\"Cross busy streets to enter a movie theater\"></canvas><div id=\"overlay\" class=\"scrim\"><div><h2>CINEMA<br>CROSSING</h2><button id=\"start\">Start</button></div></div><div id=\"arrivalBanner\" class=\"arrival-banner hidden\" role=\"status\"><div id=\"arrivalTitle\"></div><p id=\"arrivalSub\"></p><button id=\"again\" class=\"hidden\">Try again</button></div></div>\n</div>\n<div class=\"game-controls\" aria-label=\"Game controls\"><div class=\"control-left\"><button class=\"secondary icon-control\" id=\"restart\" title=\"Restart challenge\">↻ Restart</button><button class=\"secondary icon-control\" id=\"pause\">Pause</button></div><div class=\"control-pads\"><button class=\"secondary\" data-dir=\"left\" aria-label=\"Left\">←</button><button class=\"secondary\" data-dir=\"up\" aria-label=\"Up\">↑</button><button class=\"secondary\" data-dir=\"down\" aria-label=\"Down\">↓</button><button class=\"secondary\" data-dir=\"right\" aria-label=\"Right\">→</button></div><div class=\"status\" id=\"status\" aria-live=\"polite\">Ready</div></div>\n<div class=\"hidden\" aria-hidden=\"true\"><b id=\"p1\"></b><b id=\"p2\"></b></div>\n</section>";
  const $=id=>root.querySelector('#'+id), canvas=$('crossing'), c=canvas.getContext('2d');
  c.imageSmoothingEnabled=false;
  let stopped=false,frame=0;
  function stop(){if(stopped)return;stopped=true;cancelAnimationFrame(frame);document.removeEventListener('keydown',keyHandler);}
const W=600,H=390,COLS=20,ROWS=10,T=30,TOP=90;
const lanes=[1,2,4,5,7,8];
const zoneNames=['SCREEN 1','SCREEN 2'];
const colors=['#ed7767','#59b9e7','#f1be59','#88d39a','#bb9ce8','#e887b9'];
let completion=[],stageMoves=0,stageElapsed=0,zone=0,hits=0,stageHits=0,player={x:Math.floor(COLS/2),y:9},running=false,paused=false,gameWon=false,screen='game',elapsed=0,cars=[],last=0,moveAt=-1000,flash=0,seed=1,unlocked=0,arrival=null;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function resetZone(){
 player={x:Math.floor(COLS/2),y:9}; stageHits=0;stageMoves=0;stageElapsed=0;$('hits').textContent='0 / 3';seed=1234+zone*171;cars=[];arrival=null;
 lanes.forEach((row,i)=>{
 const dir=i%2===0?1:-1;
 const speed=[51,72,62,84,56,73][i]*(1+zone*.28);
 const length=(i%3===1?63:47)+(zone===1&&i%2===0?10:0);
 const count=zone===1&&i%3===0?5:3,spacing=(W+length)/count;
 for(let j=0;j<count;j++)cars.push({row,dir,speed,len:length,x:-length+((j*spacing+random()*45+i*29)%(W+length)),color:colors[i]});
 });
 $('zone').textContent=(zone+1)+' / 2';
 for(let i=0;i<2;i++)$('p'+(i+1)).className=i<unlocked?'done':i===zone?'current':'';
}
function resetGame(){completion=[];zone=0;hits=0;stageHits=0;elapsed=0;unlocked=0;gameWon=false;paused=false;running=false;screen='game';$('hits').textContent='0 / 3';$('clock').textContent='0:00';$('status').textContent='Ready to cross.';$('pause').textContent='Pause';$('arrivalBanner').classList.add('hidden');$('overlay').classList.remove('hidden');resetZone();draw()}
function start(){if(gameWon)resetGame();running=true;paused=false;last=performance.now();$('overlay').classList.add('hidden');$('status').textContent=zoneNames[zone]+' — find a gap.';$('pause').textContent='Pause';canvas.focus()}
function switchScreen(next){if(next==='vote'){screen='vote';running=false;stop();onComplete(completion.map(x=>({...x})));}}
function move(dir){
 if(!running||paused||screen!=='game'||gameWon||arrival)return;
 const now=performance.now();if(now-moveAt<135)return;moveAt=now;
 const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[dir];
 const oldX=player.x,oldY=player.y;player.x=Math.max(0,Math.min(COLS-1,player.x+d[0]));player.y=Math.max(0,Math.min(ROWS-1,player.y+d[1]));if(player.x!==oldX||player.y!==oldY)stageMoves++;
 if(player.y===0){arrival={t:0,fromX:player.x*T+7,fromY:TOP+4,lit:false,shown:false,assisted:false};running=false;$('status').textContent='Entering the cinema…';return}crashCheck();
}
function crashCheck(){
 if(!lanes.includes(player.y))return;
 const left=player.x*T+7,right=left+16;
 if(cars.some(o=>o.row===player.y&&o.x<right&&o.x+o.len>left)){
 hits++;stageHits++;$('hits').textContent=stageHits+' / 3';flash=.32;
 if(stageHits>=3){
   arrival={t:0,fromX:player.x*T+7,fromY:TOP+player.y*T+4,lit:false,shown:false,assisted:true};running=false;
   $('status').textContent='Third collision — angel assist!';
 }else{player={x:Math.floor(COLS/2),y:9};$('status').textContent='Collision! Try this crossing again.'}
}
}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function text(x,y,label,color,size=10){c.fillStyle=color;c.font='bold '+size+'px monospace';c.textAlign='center';c.fillText(label,x,y);c.textAlign='left'}
function theater(){
 c.save();c.scale(W/360,1);
 // Art-deco marquee, two independent illuminated reader boards, and central doors.
 rect(0,0,360,TOP,'#17233b');rect(12,5,336,83,'#563c4b');rect(21,9,318,78,'#805357');
 for(let y=15;y<83;y+=9){rect(22,y,316,1,'#69434c');for(let x=28+(y%2)*9;x<337;x+=18)rect(x,y,1,7,'#69434c')}
 rect(32,3,296,32,'#301f31');rect(29,5,302,4,'#ffdf7e');rect(29,31,302,4,'#ec9b4d');rect(40,9,280,22,'#111a30');
 text(180,26,'★  C I N E M A  ★','#ffe17e',17);
 for(let x=35;x<330;x+=12){rect(x,5,4,4,'#fff6b1');rect(x,31,4,4,'#ffdd80')}
 const boards=[{x:27,label:'PIXELS',on:unlocked>=1,color:'#ffe27b',dark:'#695534'},{x:227,label:'FREE GUY',on:unlocked>=2,color:'#75f4f1',dark:'#35616d'}];
 boards.forEach((b,i)=>{
   rect(b.x-4,39,110,33,b.on?b.color:'#655369');rect(b.x,42,102,27,'#0c1427');
   if(b.on){rect(b.x+2,44,98,1,b.color);rect(b.x+2,66,98,1,b.color);text(b.x+51,60,b.label,b.color,14);
     for(let j=0;j<9;j++){rect(b.x+2+j*11,39,3,3,'#fff6bd');rect(b.x+2+j*11,69,3,3,b.color)}
   }else{text(b.x+51,58,'SCREEN '+(i+1),'#746b82',10);}
 });
 rect(142,35,76,6,'#f1c769');rect(148,42,64,45,'#171a2e');rect(151,44,58,42,'#ba784e');
 const open=arrival&&arrival.t>(arrival.assisted?1.25:.5)&&arrival.t<(arrival.assisted?2.0:1.4);
 if(open){rect(156,47,48,39,'#fbe29d');rect(164,51,32,35,'#24243b')}
 else{rect(155,47,24,37,'#35475c');rect(181,47,24,37,'#35475c');rect(157,50,19,11,'#ebbe76');rect(184,50,19,11,'#ebbe76');rect(174,65,2,6,'#ffdb79');rect(184,65,2,6,'#ffdb79')}
 rect(0,87,360,3,'#bea678');c.restore();
}
function courier(xx,yy){rect(xx+3,yy,10,4,'#57ead7');rect(xx+1,yy+3,14,3,'#57ead7');rect(xx+5,yy+6,7,5,'#f2c59d');rect(xx+12,yy+7,2,3,'#19283d');rect(xx+3,yy+11,11,9,'#ffe17e');rect(xx,yy+12,4,6,'#e9ae5a');rect(xx+13,yy+12,4,6,'#e9ae5a');rect(xx+4,yy+20,4,4,'#a0d4e5');rect(xx+10,yy+20,4,4,'#a0d4e5')}
function draw(){
 rect(0,0,W,H,'#17253c');
 for(let row=0;row<ROWS;row++){
 const yy=TOP+row*T;
 if(lanes.includes(row)){rect(0,yy,W,T,'#26334b');rect(0,yy,W,1,'#3e4e66');for(let i=0;i<W;i+=48)rect(i+12,yy+T-3,20,2,'#8492a044')}
 else{rect(0,yy,W,T,row===0?'#7d716b':'#234a41');for(let i=0;i<W;i+=30){rect(i+3,yy+4,2,2,'#a4a18a');rect(i+22,yy+21,3,2,'#3e6456')}if(row!==9){rect(0,yy,W,2,'#c7ac63');rect(0,yy+T-2,W,2,'#b4a568')}}
 }
 rect(W/2-31,TOP,62,27,'#b96b54');rect(W/2-31,TOP+26,62,2,'#ffdca7');text(W/2,TOP+17,'ENTRY','#fff0ce',8);
 theater();
 for(const o of cars){const x=Math.round(o.x),y=TOP+o.row*T+5,w=o.len;rect(x+4,y+15,w-8,5,'#0d1420');rect(x,y+4,w,12,o.color);rect(x+8,y,w-20,8,o.color);rect(x+11,y+2,w-26,5,'#192d45');rect(x+5,y+17,8,4,'#101723');rect(x+w-13,y+17,8,4,'#101723');rect(o.dir===1?x+w-5:x+2,y+7,3,4,'#fff2bf');rect(o.dir===1?x+2:x+w-5,y+7,3,4,'#ef5656')}
 if(arrival){
 if(arrival.assisted&&arrival.t<1.7){
   const p=Math.min(1,arrival.t/1.7),e=p*p*(3-2*p);
   const ax=arrival.fromX+(W/2-8-arrival.fromX)*e,ay=arrival.fromY+(57-arrival.fromY)*e-Math.sin(p*Math.PI)*19;
   // Original pixel wings, golden halo and a small sparkling flight trail.
   const flap=Math.sin(p*Math.PI*12)>0?2:0;
   rect(ax-15,ay+7-flap,15,6,'#ecf7ff');rect(ax-11,ay+13-flap,10,5,'#c3dded');rect(ax+17,ay+7-flap,15,6,'#ecf7ff');rect(ax+18,ay+13-flap,10,5,'#c3dded');
   rect(ax+3,ay-8,12,2,'#fff2a6');rect(ax+1,ay-6,2,2,'#fff2a6');rect(ax+15,ay-6,2,2,'#fff2a6');rect(ax+3,ay-4,12,2,'#fff2a6');
   for(let i=1;i<=5;i++){const t=Math.max(0,p-i*.07);const q=t*t*(3-2*t);const sx=arrival.fromX+(W/2-8-arrival.fromX)*q;const sy=arrival.fromY+(57-arrival.fromY)*q-Math.sin(t*Math.PI)*19;rect(sx-3,sy+18,3,3,i%2?'#ffe17e':'#bdefff');}
   courier(ax,ay);
 }else if(!arrival.assisted&&arrival.t<1.1){const k=Math.min(1,arrival.t/.65);const j=Math.max(0,Math.min(1,(arrival.t-.65)/.45));courier(arrival.fromX+(W/2-8-arrival.fromX)*k,arrival.fromY+(57-arrival.fromY)*j)}
}
 else courier(player.x*T+7,TOP+player.y*T+4);
 if(flash>0){c.fillStyle='rgba(255,91,102,'+(flash*.9)+')';c.fillRect(0,TOP,W,H-TOP)}
}
function advanceArrival(dt){
 arrival.t+=dt;
 const delay=arrival.assisted?.65:0;
 if(arrival.t>=1.15+delay&&!arrival.lit){
 arrival.lit=true;completion.push({stage:zone+1,assisted:arrival.assisted,collisions:stageHits,moves:stageMoves,milliseconds:Math.round(stageElapsed*1000)});unlocked=zone+1;$('p'+(zone+1)).className='done';
 $('arrivalTitle').textContent=zone===0?'PIXELS · SCREEN 1 LIT':'FREE GUY · SCREEN 2 LIT';
 $('arrivalSub').textContent=(arrival.assisted?'Angel assist! ':'')+(zone===0?'One movie unlocked. Cross again for the second.':'Both premieres unlocked! Your movie ballot is coming up.');
 $('arrivalBanner').classList.remove('hidden');$('status').textContent=zone===0?'Pixels unlocked.':'Both movies unlocked!';
 }
 if(zone===0&&arrival.t>=1.8+delay&&!arrival.shown){arrival.shown=true;$('again').classList.remove('hidden')}
 if(zone===1&&arrival.t>=3.25+delay){gameWon=true;arrival=null;$('arrivalBanner').classList.add('hidden');switchScreen('vote')}
}
function nextCrossing(){if(zone!==0||!arrival||!arrival.lit)return;zone=1;$('arrivalBanner').classList.add('hidden');$('again').classList.add('hidden');resetZone();start()}
function tick(now){
 if(stopped||!root.isConnected){stop();return;}
 const dt=Math.min(.045,(now-(last||now))/1000);last=now;
 if(screen==='game'&&arrival&&!gameWon)advanceArrival(dt);
 if(running&&!paused&&screen==='game'&&!gameWon&&!arrival){elapsed+=dt;stageElapsed+=dt;flash=Math.max(0,flash-dt);for(const o of cars){o.x+=o.dir*o.speed*dt;if(o.dir>0&&o.x>W)o.x=-o.len;if(o.dir<0&&o.x<-o.len)o.x=W}crashCheck();const t=Math.floor(elapsed);$('clock').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
 if(screen==='game')draw();if(!stopped)frame=requestAnimationFrame(tick);
}
$('start').onclick=start;$('restart').onclick=()=>{resetGame();$('again').classList.add('hidden')};$('again').onclick=nextCrossing;
$('pause').onclick=()=>{if(!running)return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';$('status').textContent=paused?'Paused.':'Find a gap.';last=performance.now()};

function keyHandler(e){if(screen!=='game')return;const d={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right',W:'up',A:'left',S:'down',D:'right'}[e.key];if(d){e.preventDefault();move(d)}}
document.addEventListener('keydown',keyHandler);
root.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>move(b.dataset.dir));

resetGame();frame=requestAnimationFrame(tick);
return stop;
};
