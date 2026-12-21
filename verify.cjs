const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
for(const folder of ['tables','scheduled-jobs','notifications','system-properties','rest-messages']) {
  for(const f of fs.readdirSync(folder).filter(f=>f.endsWith('.json'))) {
    const doc=JSON.parse(fs.readFileSync(folder+'/'+f,'utf8'));
    if(doc.scheduled_job) assert.equal(doc.scheduled_job.active,false);
    if(doc.email_notification) assert.equal(doc.email_notification.active,false);
  }
}
const ctx = {Class:{create:()=>function(){}},gs:{getProperty:()=> 'false'}};
vm.runInNewContext(fs.readFileSync('script-includes/DailyBriefOrchestrator.js','utf8'),ctx);
const job = new ctx.DailyBriefOrchestrator();
assert.equal(job.runDailyCollection(),false);
assert.equal(job.sendDailyNewsletter(),false);
console.log('Configuration and disabled dispatch checks passed');
vm.runInNewContext(fs.readFileSync('script-includes/DailyBriefEditor.js','utf8'),ctx);
ctx.gs.info = ()=>{};
ctx.gs.getProperty = ()=> 'true';
const rows = Array.from({length:12},(_,i)=>({sys_id:String(i).padStart(32,'0'),
  source_url:'https://example.org/'+i,title:'Item '+i,source_category:i<7?'Product':'Developer'}));
const editor = new ctx.DailyBriefEditor();
const order = rows.slice(0,10).map((_,i)=>9-i);
editor.rank = ()=>order;
assert.equal(editor.plan(rows)[0],rows[9]);
for(const bad of [[1],order.map(()=>0),[99,...order.slice(1)],null]){
  editor.rank = ()=>bad;
  assert.equal(editor.plan(rows)[0],rows[0]);
}
ctx.DailyBriefEditor.prototype.rank = ()=>{throw Error('timeout')};
const plan = editor.plan([...rows,rows[0],{title:'x',source_url:'javascript:void(0)'}]);
assert.equal(plan.length,10);
assert.equal(plan.filter(r=>r.source_category==='Product').length,5);
let queued, marked, inserted=false;
ctx.GlideDateTime = class {};
ctx.GlideRecord = class {initialize(){} insert(){return inserted}};
ctx.gs.eventQueue = (_,record,ids)=>{assert.equal(record.content_items,ids); queued=ids};
job._getUnsentContent=()=>rows;
job._markContentIncluded=items=>marked=items;
assert.equal(job.sendDailyNewsletter(),false);
assert.equal(queued,undefined);
inserted=true;
job.sendDailyNewsletter();
assert.equal(queued,marked.map(r=>r.sys_id).join(','));
assert.equal(queued.length,329);
let html='';
ctx.GlideRecord=class {get(id){this.row=rows.find(r=>r.sys_id===id);return !!this.row} getValue(k){return this.row[k]}};
Object.assign(ctx,{current:{},template:{print:t=>html+=t},email:{},email_action:{},event:{parm1:queued},GlideStringUtil:{escapeHTML:String}});
vm.runInNewContext(fs.readFileSync('mail-scripts/daily_brief_content.js','utf8'),ctx);
assert.equal((html.match(/<h3>/g)||[]).length,10);
console.log('Ranking, fallback, archive and mail rendering passed');
assert.equal(editor.section({source_type:'youtube'}),'YouTube');
assert.equal(editor.section({source_category:'training'}),'Training');
assert.equal(editor.section({source_category:'__proto__'}),'Community');
const props = JSON.parse(fs.readFileSync('system-properties/properties.json')).system_properties;
assert.equal(props.find(p=>p.name.endsWith('.ai_enabled')).value,'false');
let request;
ctx.sn_ws={RESTMessageV2: class {
  setHttpTimeout(n){assert.equal(n,8000)}
  setRequestHeader(){}
  setRequestBody(body){request=JSON.parse(body)}
  execute(){return {getStatusCode:()=>200,getBody:()=>JSON.stringify({response:'{"order":[1,0]}'})}}
}};
delete editor.rank;
vm.runInNewContext(fs.readFileSync('script-includes/DailyBriefEditor.js','utf8'),ctx);
assert.equal(new ctx.DailyBriefEditor().plan(rows.slice(0,2))[0],rows[1]);
assert.deepEqual(JSON.parse(request.prompt),[[0,'Item 0'],[1,'Item 1']]);
