// Local Vite production preview only. No API access or user data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:4190';
async function check(browser){
  const ctx=await browser.newContext({viewport:{width:1300,height:780},serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||url.pathname.startsWith('/api/'))return route.abort();
    return route.continue();
  });
  await p.goto(origin);
  await p.waitForSelector('.nm-mode-switch');
  const wait=ms=>p.waitForTimeout(ms);
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  if(await button('关闭').isVisible())await button('关闭').click();
  await wait(450);
  const click=async(x,y)=>{await p.mouse.click(x,y);await wait(250)};
  const drag=async(key,x,y,u,v)=>{
    await p.keyboard.press(key);await wait(130);
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(u,v,{steps:12});await p.mouse.up();await wait(280);
  };
  const flags=async()=>{
    const groups=await p.locator('.nm-connection-highlight [data-role]').evaluateAll(gs=>gs.map(g=>{
      const r=g.getBoundingClientRect();
      return [g.dataset.role,Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];
    }));
    return groups;
  };
  const checkRings=async(points)=>{
    const groups=await flags();
    assert.equal(groups.length,points.length,JSON.stringify(groups));
    for(const [index,[x,y]] of points.entries()){
      assert.ok(groups.some(([role,u,v])=>role===(index?'related':'selected')&&
        Math.abs(x-u)<9&&Math.abs(y-v)<9),JSON.stringify({points,groups}));
    }
  };
  const saved=async()=>{
    await wait(950);
    return p.evaluate(async()=>{
      const db=await new Promise((ok,fail)=>{const req=indexedDB.open('never-map');req.onsuccess=()=>ok(req.result);req.onerror=fail});
      const req=db.transaction('drawing').objectStore('drawing').getAll();
      const entries=await new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=fail});
      db.close();
      return entries.flatMap(v=>v.drawing?.elements||[]).filter(e=>!e.isDeleted)
        .map(e=>({id:e.id,type:e.type,start:e.startBinding?.elementId||e.customData?.nmLink?.start?.id,
          end:e.endBinding?.elementId||e.customData?.nmLink?.end?.id}));
    });
  };
  // Two ordinary boxes with a shared child, one plain line and another
  // outgoing arrow. No template metadata or synthetic scene injection.
  await click(200,280);
  await drag('2',840,165,1100,245);
  await drag('2',840,455,1100,535);
  await drag('2',310,290,480,370);
  await drag('4',310,470,480,550);
  await drag('3',310,110,480,190);
  await drag('5',835,205,485,330);
  await drag('5',835,495,485,330);
  await drag('6',835,495,485,510);
  await drag('5',835,205,485,150);
  const a=[970,205],b=[970,495],shared=[395,330],end=[395,510],top=[395,150];
  const strokes=es=>es.filter(e=>['arrow','line'].includes(e.type));
  const before=await saved();
  if(process.env.MAP_SCREENSHOTS)await p.screenshot({path:'.tmp/connections-start.png'});
  assert.equal(strokes(before).length,4,JSON.stringify(before));
  assert.ok(strokes(before).every(e=>e.start&&e.end),JSON.stringify(before));
  const mark=async tag=>{
    if(process.env.MAP_SCREENSHOTS)await p.screenshot({path:'.tmp/connections-'+tag+'.png'});
  };
  const pick=async(x,y)=>{await click(x,y);await p.mouse.move(1160,660);await wait(180)};
  await pick(970,165);await mark('a');await checkRings([a,shared,top]);
  await pick(970,455);await mark('b');await checkRings([b,shared,end]);
  await pick(311,330);await mark('shared');await checkRings([shared,a,b]);
  await pick(395,471);await checkRings([end,b]);
  await click(1200,712);await checkRings([]);
  await pick(970,455);
  await p.keyboard.press('Delete');
  const fewer=await saved();await mark('delete');
  assert.equal(fewer.length,before.length-3);
  assert.equal(strokes(fewer).length,2);
  assert.ok(strokes(fewer).every(e=>e.start&&e.end));
  await checkRings([]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await saved(),before);
  await pick(311,330);
  await p.locator('.nm-quick [data-command=delete]').first().click();
  const minusChild=await saved();
  assert.equal(minusChild.length,before.length-3);
  assert.equal(strokes(minusChild).length,2);
  assert.ok(strokes(minusChild).every(e=>e.start&&e.end));
  await p.keyboard.press('Control+z');
  assert.deepEqual(await saved(),before);
  await pick(395,471);
  await p.keyboard.press('Backspace');
  assert.equal(strokes(await saved()).length,3);
  await p.reload();await p.waitForSelector('.nm-mode-switch');
  assert.equal(strokes(await saved()).length,3);
  assert.deepEqual(errors,[]);
  console.log('PASS shared child, bidirectional line and arrow highlights, keyboard and quick deletion, undo and reload');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
