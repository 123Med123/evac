export async function benchmark(browser, {name, cpu, slow, fps = false}, publish) {
  const context = await browser.newContext({viewport:{width:1280,height:850}, reducedMotion:'reduce', serviceWorkers:'block'});
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const requests = new Map();
  const report = {name,cpu,slow,phases:[],fps:null,errors:[]};
  let phase = 'home';
  let phaseStart = Date.now();
  const mark = label => {
    const items = [...requests.values()].filter(item => item.phase===phase);
    report.phases.push({phase,action:label,elapsedMs:Date.now()-phaseStart,requests:items.length,
      completed:items.filter(r=>r.bytes!==undefined).length, failed:items.filter(r=>r.failed).length,
      pending:items.filter(r=>r.bytes===undefined&&!r.failed).length,
      bytes:items.reduce((sum,item)=>sum+(item.bytes??0),0)});
  };
  const begin = label => { phase=label; phaseStart=Date.now(); };
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(cpu>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
  if(slow) await cdp.send('Network.emulateNetworkConditions',{
    offline:false,latency:150,downloadThroughput:1_600_000/8,uploadThroughput:750_000/8,connectionType:'cellular4g',
  });
  cdp.on('Network.requestWillBeSent',({requestId,request,type})=>{
    const u=new URL(request.url);
    if(u.protocol==='https:'||u.protocol==='http:') requests.set(requestId,{phase,host:u.hostname,path:u.pathname,type});
  });
  cdp.on('Network.loadingFinished',({requestId,encodedDataLength})=>{
    const item=requests.get(requestId); if(item) item.bytes=encodedDataLength;
  });
  cdp.on('Network.loadingFailed',({requestId,errorText,canceled})=>{
    const item=requests.get(requestId); if(item) Object.assign(item,{failed:true,errorText,canceled:!!canceled});
  });
  page.on('pageerror', e=>report.errors.push(e.message));
  try{
    phaseStart = Date.now();
    await page.goto('https://evac-xi.vercel.app',{waitUntil:'domcontentloaded',timeout:45000});
    const easy=page.locator('main.home').getByRole('button',{name:/^Easy mode/i});
    await easy.waitFor({timeout:45000});
    const town=page.locator('main.home').getByRole('button',{name:/Ellicott City/i});
    await town.waitFor({timeout:45000});
    await easy.click({timeout:10000});
    mark('Easy mode selected with a bundled town visible');
    begin('town');
    await town.click({timeout:12000});
    const bag=page.locator('main.easy-bag');
    await bag.getByRole('heading',{name:/pack your bag/i}).waitFor({timeout:60000});
    await bag.getByRole('button',{name:/drinking water/i}).click({timeout:10000});
    mark('Go-bag loaded and accepted a selection');
    begin('drive');
    await bag.getByRole('button',{name:/leave home|i am ready/i}).click({timeout:10000});
    await page.getByRole('button',{name:/go.*(?:space|arrow)/i}).waitFor({timeout:95000});
    mark('Easy drive GO control visible');
    if(fps){
      begin('fps');
      await page.keyboard.down('Space');
      try{
        report.fps=await page.evaluate(ms=>new Promise(resolve=>{
          const durations=[];
          let first=0,last=0;
          function tick(t){
            if(!first){first=t;last=t;requestAnimationFrame(tick);return;}
            durations.push(t-last);last=t;
            if(t-first<ms){requestAnimationFrame(tick);return;}
            const sorted=[...durations].sort((a,b)=>a-b);
            resolve({elapsedMs:t-first,frames:durations.length,fps:1000*durations.length/(t-first),p95FrameMs:sorted[Math.ceil(sorted.length*.95)-1]});
          }
          requestAnimationFrame(tick);
        }), 10000);
      }finally{await page.keyboard.up('Space');}
    }
  }catch(e){report.failure={phase,message:String(e)};mark('Phase ended before checkpoint');}
  finally{
    report.assets=[...requests.values()].sort((a,b)=>(b.bytes??0)-(a.bytes??0));
    await publish(report);
    await context.close();
  }
  return report;
}
