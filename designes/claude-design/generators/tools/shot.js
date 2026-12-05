const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:402,height:874},deviceScaleFactor:1});
const fs=require('fs');for(const f of fs.readdirSync(process.argv[2]).filter(x=>x.endsWith('.html'))){await p.goto('file://'+process.argv[2]+'/'+f);await p.waitForTimeout(150);await p.screenshot({path:process.argv[2]+'/'+f.replace('.html','.png')});}
await b.close();})();
