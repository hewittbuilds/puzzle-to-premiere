// Offline integration test: no cloud credentials or live data required.
// Azure SDK is represented by a small ETag-aware test double.
const assert=require('node:assert/strict'), Module=require('node:module'), crypto=require('node:crypto');
const rows=new Map(); let handler; const load=Module._load;
const key=(a,b)=>a+'/'+b;
const missing=code=>Object.assign(new Error('mock'),{statusCode:code});
const db={
 async *listEntities(){},
 async createEntity(e){const k=key(e.partitionKey,e.rowKey);if(rows.has(k))throw missing(409);rows.set(k,{...e,etag:'1'});},
 async getEntity(a,b){const r=rows.get(key(a,b));if(!r)throw missing(404);return {...r}},
 async updateEntity(e,mode,opts){const k=key(e.partitionKey,e.rowKey);const prior=rows.get(k);if(prior.etag!==opts.etag)throw missing(412);rows.set(k,{...prior,...e,etag:String(Number(prior.etag)+1)});},
 async deleteEntity(a,b){rows.delete(key(a,b))}
};
Module._load=function(id,...rest){if(id==='@azure/functions')return {app:{http(name,opts){handler=opts.handler}}};if(id==='@azure/data-tables')return {TableClient:{fromConnectionString(){return db}}};return load.call(this,id,...rest)};
const api=require('../api/src/index');
process.env.TEACHER_KEY='test-key-for-educator-only';process.env.VOTE_STORAGE_CONNECTION_STRING='mock';
async function call(op,body={}){return handler({method:'POST',headers:new Headers(),json:async()=>({op,...body})},{error(){}});}
(async()=>{
const h=await call('health');assert.equal(h.jsonBody.storage,true);
assert.equal((await call('diagnostic')).jsonBody.read,true);
assert.equal(rows.size,0);
assert.equal(api.verifyPath('DDDRDDDDRRURRRUUUUULDRDDDDDR'.split('')),true);
assert.equal(api.verifyPath(['R','D']),false);
assert.equal(api.verifyPath('DDDRDDDRRRRDRR'.split('')),false); // exit without cartridges
assert.equal(api.verifyPath('DDDRDDDRRRRRUUUUULDRDDDDLLLDURRDRR'.split('')),false); // other order exceeds move budget
assert.equal((await call('create',{key:'bad',period:'1'})).status,403);
const a=await call('create',{key:process.env.TEACHER_KEY,period:'1'});
const code=a.jsonBody.code; const ids=Array.from({length:25},()=>crypto.randomUUID());
for(const id of ids)assert.equal((await call('join',{code,id})).status,200);
assert.equal((await call('vote',{code,id:ids[0],choice:'pixels'})).status,403);
for(const id of ids)assert.equal((await call('solve',{code,id,path:'DDDRDDDDRRURRRUUUUULDRDDDDDR'.split('')})).status,200);
let votes=await Promise.all(ids.map((id,i)=>call('vote',{code,id,choice:i<15?'pixels':'freeguy'})));
assert(votes.every(v=>v.status===200),JSON.stringify(votes.filter(v=>v.status!==200)));
const before=await call('status',{code});assert.equal(before.jsonBody.voted,25);assert.equal(before.jsonBody.pixels,undefined);
assert.equal((await call('vote',{code,id:ids[0],choice:'freeguy'})).status,409);
assert.equal((await call('close',{code,key:'bad'})).status,403);
const closed=await call('close',{code,key:process.env.TEACHER_KEY});assert.equal(closed.jsonBody.winner,'pixels');assert.equal(closed.jsonBody.pixels,15);assert.equal(closed.jsonBody.freeguy,10);
assert.equal((await call('join',{code,id:crypto.randomUUID()})).status,409);
console.log('PASS: storage health, diagnostic, maze, teacher key, joins, solve gate, 25 concurrent votes, duplicate rejection, hidden totals, close and winner');
})().catch(e=>{console.error(e);process.exitCode=1});
