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
