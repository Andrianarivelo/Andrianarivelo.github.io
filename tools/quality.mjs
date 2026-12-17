// Audit the checked-out release. Do not race a Pages deploy or test a stale CDN.
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {chromium} from 'playwright-core';
import express from 'express';
import compression from 'compression';
const require = createRequire(import.meta.url);
const chrome = process.env.CHROME_PATH || 'google-chrome';
const executablePath = execFileSync('which',[chrome],{encoding:'utf8'}).trim();
const server = express().use(compression()).use(express.static('.')).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const base = 'http://127.0.0.1:'+server.address().port;
const pages = ['/','/guide.html','/fr/','/blog/',...readdirSync('blog')
  .filter(f=>f.endsWith('.html') && f!=='index.html').map(f=>'/blog/'+f)];
const thresholds = {performance:95,accessibility:100,'best-practices':100,seo:100};
const flags = '--headless --no-sandbox --disable-dev-shm-usage';
mkdirSync('reports',{recursive:true});
let failed = false;
async function audit(path) {
  const name = 'reports/'+(path.slice(1).replaceAll('/','_') || 'home');
  const browser = await chromium.launch({executablePath,args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    await page.addInitScript({path:require.resolve('axe-core/axe.min.js')});
    const response = await page.goto(base+path);
    if (!response.ok()) throw new Error('HTTP '+response.status());
    await page.evaluate(()=>document.fonts.ready);
    async function checkAxe(suffix=''){
      const violations = await page.evaluate(async()=> (await window.axe.run()).violations);
      writeFileSync(name+suffix+'.axe.json',JSON.stringify(violations,null,2));
      console.log(path+suffix,'axe',violations.length);
      for(const result of violations){
        console.error(result.id,result.nodes.map(n=>n.target));
        failed=true;
      }
    }
    await checkAxe();
    // The dark evidence panel has its own citation colours. Its stylesheet
    // and the controls beside it can still be deferred on the opening screen.
    if (await page.locator('#translation.animal-bridge').count()) {
      await page.goto(base+path+'#translation');
      await page.waitForFunction(()=>Array.from(document.styleSheets)
        .some(sheet=>sheet.href?.includes('/animals.css')));
      await page.evaluate(()=>document.fonts.ready);
      await checkAxe('#translation');
    }
  } finally {await browser.close()}
  for(const device of ['mobile','desktop']){
    const file = name+'.'+device+'.json';
    const args = [base+path,'--quiet','--chrome-flags='+flags,'--output=json','--output-path='+file,
      '--only-categories='+Object.keys(thresholds).join(',')];
    if(device==='desktop') args.push('--preset=desktop');
    await new Promise((resolve,reject)=>{
      const run=spawn('lighthouse',args,{stdio:'inherit',env:{...process.env,CHROME_PATH:executablePath}});
      run.on('error',reject);
      run.on('exit',code=>code===0?resolve():reject(new Error('Lighthouse failed '+code)));
    });
    const report=require('../'+file);
    if(report.runtimeError) throw Error(report.runtimeError.message);
    for (const [key,min] of Object.entries(thresholds)){
      const score= Math.round(report.categories[key].score*100);
      console.log(path,device,key,score);
      if(!(score>=min)) failed=true;
    }
  }
}
try {
  for(const page of pages) {
    try { await audit(page); }
    catch(error) {console.error(page,error); failed=true}
  }
} finally {server.close()}
if(failed) process.exitCode=1;
