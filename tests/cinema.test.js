// Test game-state integration in a deterministic DOM/canvas double.
// Test hooks are inserted only into this isolated VM; production has no bypass.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let source=fs.readFileSync(require('node:path').join(__dirname,'../docs/cinema.js'),'utf8');
source=source.replace('return stop;', "return {stop,start,move,advanceArrival,nextCrossing,clear:()=>{cars=[]},collisionLane:()=>{cars=[{row:8,x:300,len:60}]},state:()=>({zone,stageHits,unlocked,gameWon,completion,arrival})};");
const context={fillRect(){},fillText(){},save(){},scale(){},restore(){},imageSmoothingEnabled:false};
const stub=()=>({classList:{add(){},remove(){},toggle(){}},dataset:{},textContent:'',getContext(){return context},focus(){}});
const els=new Map(),get=id=>{if(!els.has(id))els.set(id,stub());return els.get(id)};
const root={innerHTML:'',isConnected:true,querySelector:s=>get(s.slice(1)),querySelectorAll:()=>[]};
let time=1000;const env={window:{},document:{addEventListener(){},removeEventListener(){}},performance:{now:()=>time+=200},requestAnimationFrame(){return 1},cancelAnimationFrame(){},Math,Set};
vm.createContext(env);vm.runInContext(source,env);
let recorded;const g=env.window.startCinema(root,p=>recorded=p);
g.start();g.clear();for(let i=0;i<9;i++)g.move('up');g.advanceArrival(1.9);
assert.equal(g.state().unlocked,1);assert.equal(g.state().completion[0].moves,9);assert.equal(g.state().completion[0].assisted,false);
g.nextCrossing();assert.equal(g.state().stageHits,0);g.collisionLane();
for(let i=0;i<3;i++)g.move('up');assert.equal(g.state().arrival.assisted,true);g.advanceArrival(2);assert.equal(g.state().unlocked,2);assert.equal(recorded,undefined);
g.advanceArrival(2);assert.equal(recorded.length,2);assert.equal(recorded[1].collisions,3);assert.equal(recorded[1].assisted,true);
console.log('PASS: live game emits correct two-crossing completion records; normal/assisted arrival and pause.');
