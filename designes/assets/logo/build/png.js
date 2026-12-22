const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
(async()=>{const b=await chromium.launch(); const [src,out]=process.argv.slice(2);
for (const f of fs.readdirSync(src).filter(f=>f.endsWith('.svg'))){
  const svg=fs.readFileSync(path.join(src,f),'utf8'); const m=svg.match(/width="(\d+)" height="(\d+)"/);
  const p=await b.newPage({viewport:{width:+m[1],height:+m[2]}});
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await p.screenshot({path:path.join(out,f.replace('.svg','.png')),omitBackground:true}); await p.close();}
await b.close();})();
