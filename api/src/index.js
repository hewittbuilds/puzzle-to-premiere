const { app } = require('@azure/functions');
const { TableClient } = require('@azure/data-tables');
const crypto = require('node:crypto');
const MAZE = ['S.#.....','...##B.#','..###..#','...#.#..','#...#..#','#..#.#..','#.......','...A#..G'];
const DIR = {U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]};
const MAX = 30;
const fail = (status,message) => { throw Object.assign(new Error(message),{status}); };
function verifyPath(path) {
  if (!Array.isArray(path) || path.length > MAX || !path.length) return false;
  let x=0,y=0;const cartridges=new Set();
  for (const d of path) {
    if (!Object.hasOwn(DIR,d)) return false;
    const [dx,dy]=DIR[d]; x+=dx;y+=dy;
    if (x<0||x>=MAZE[0].length||y<0||y>=MAZE.length||MAZE[y][x]==='#') return false;
    if (MAZE[y][x]==='A'||MAZE[y][x]==='B') cartridges.add(MAZE[y][x]);
  }
  return MAZE[y][x]==='G'&&cartridges.size===2;
}
function authorize(key) {
  const expected=process.env.TEACHER_KEY;
  if (!expected || expected.length<16) fail(503,'Teacher key is not configured.');
  const a=Buffer.from(String(key||'')), b=Buffer.from(expected);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) fail(403,'Teacher key is incorrect.');
}
function client() {
  const cs=process.env.VOTE_STORAGE_CONNECTION_STRING;
  if(!cs) fail(503,'Storage connection is not configured.');
  return TableClient.fromConnectionString(cs,process.env.VOTE_TABLE_NAME||'classroomvotes');
}
function code(){return Array.from(crypto.randomBytes(6), b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');}
function checkCode(s){if(!/^[A-Z2-9]{6}$/.test(s||''))fail(400,'Enter a valid six-character session code.');return s;}
function checkId(s){if(!/^[a-f0-9-]{36}$/.test(s||''))fail(400,'Invalid anonymous browser identifier.');return s;}
function summary(s,student) {
  const people=Object.values(s.people);const result={code:s.code,period:s.period,closed:s.closed,joined:people.length,solved:people.filter(p=>p.solved).length,voted:people.filter(p=>p.vote).length};
  if(s.closed){result.pixels=people.filter(p=>p.vote==='pixels').length;result.freeguy=people.filter(p=>p.vote==='freeguy').length;result.winner=result.pixels===result.freeguy?'tie':result.pixels>result.freeguy?'pixels':'freeguy';}
  if(student) result.me=s.people[student]||null;
  return result;
}
async function get(db,c){try{return await db.getEntity('sessions',c);}catch(e){if(e.statusCode===404)fail(404,'Session not found. Check the code.');throw e;}}
async function modify(db,c,fn){
  for(let i=0;i<15;i++){
    const entity=await get(db,c);
    const s=JSON.parse(entity.state);
    const changed=fn(s);
    if(changed===false) return s;
    try {
      await db.updateEntity({partitionKey:'sessions',rowKey:c,state:JSON.stringify(s)},'Merge',{etag:entity.etag});
      return s;
    } catch(e) {
      if(e.statusCode!==412) throw e;
      await new Promise(r=>setTimeout(r,25+Math.random()*150+i*15));
    }
  }
  fail(409,'Busy classroom. Please try again.');
}
const allowedOrigins = new Set(['https://hewittbuilds.github.io']);
app.http('classroom',{methods:['GET','POST','OPTIONS'],authLevel:'anonymous',handler:async(req,ctx)=>{
  const origin=req.headers.get('origin');
  const headers={'Cache-Control':'no-store','Content-Type':'application/json'};
  if(allowedOrigins.has(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';headers['Access-Control-Allow-Headers']='Content-Type';headers['Vary']='Origin';}
  const response=(data,status=200)=>({status,headers,jsonBody:data});
  if(req.method==='OPTIONS') return {status:204,headers};
  try {
    const b=req.method==='GET'?{op:'health'}:await req.json();
    const db=client();
    if(b.op==='health'){
      // A read-only health query proves the table is actually reachable.
      for await(const _ of db.listEntities({queryOptions:{filter:"PartitionKey eq 'diagnostic'",select:['RowKey']}})){break;}
      return response({ok:true,storage:true});
    }
    if(b.op==='diagnostic'){
      const id=crypto.randomUUID();
      await db.createEntity({partitionKey:'diagnostic',rowKey:id,value:'test'});
      try{const row=await db.getEntity('diagnostic',id);return response({ok:row.value==='test',write:true,read:true});}
      finally{await db.deleteEntity('diagnostic',id).catch(()=>{});}
    }
    if(b.op==='create'){
      authorize(b.key);
      const period=String(b.period||'').slice(0,30);
      if(!['1','2','4','5','6','Test'].includes(period))fail(400,'Choose a period.');
      for(let i=0;i<8;i++){
        const c=code(),s={code:c,period,closed:false,createdAt:new Date().toISOString(),people:{}};
        try{await db.createEntity({partitionKey:'sessions',rowKey:c,state:JSON.stringify(s)});return response(summary(s));}
        catch(e){if(e.statusCode!==409)throw e;}
      }
      fail(503,'Unable to create a session.');
    }
    const c=checkCode(String(b.code||'').toUpperCase());
    if(b.op==='status'){const s=JSON.parse((await get(db,c)).state);return response(summary(s));}
    if(b.op==='close'){
      authorize(b.key);const s=await modify(db,c,s=>{if(s.closed)return false;s.closed=true;});return response(summary(s));
    }
    if(!['join','solve','vote','me'].includes(b.op))fail(400,'Unknown request.');
    const id=checkId(b.id);
    if(b.op==='me'){const s=JSON.parse((await get(db,c)).state);return response(summary(s,id));}
    const s=await modify(db,c,s=>{
      const p=s.people[id];
      if(b.op==='join'){
        if(p)return false;
        if(s.closed)fail(409,'Voting has closed.');
        if(Object.keys(s.people).length>=80)fail(409,'Session is full.');
        s.people[id]={solved:false,vote:null};return;
      }
      if(!p)fail(403,'Join the classroom first.');
      if(b.op==='solve'&&p.solved)return false;
      if(b.op==='vote'&&p.vote){if(p.vote===b.choice)return false;fail(409,'Your vote has already been recorded.');}
      if(s.closed)fail(409,'Voting has closed.');
      if(b.op==='solve'){if(!verifyPath(b.path))fail(400,'Complete the maze first.');p.solved=true;}
      if(b.op==='vote'){if(!p.solved)fail(403,'Solve the maze first.');if(!['pixels','freeguy'].includes(b.choice))fail(400,'Choose a movie.');p.vote=b.choice;}
    });
    return response(summary(s,id));
  } catch(e){
    ctx.error('Classroom request failed',e.status||e.statusCode||500);
    return response({ok:false,error:e.status?e.message:'Backend request failed. Check Azure configuration.'},e.status||500);
  }
}});
module.exports={verifyPath,MAZE,MAX,summary};
