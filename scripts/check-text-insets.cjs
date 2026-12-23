// Run against a local Vite production preview. No accounts or remote APIs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:4190';
async function check(browser,width,height,touch){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const errors=[],p=await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'||u.origin!==origin||u.pathname.startsWith('/api/'))return route.abort();
    return route.continue();
  });
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  const button=(name,base=p)=>base.getByRole('button',{name,exact:true}).first();
  const wait=ms=>p.waitForTimeout(ms);
  const press=async el=>{await (touch?el.tap():el.click());await wait(120)};
  const box=p.locator('textarea.excalidraw-wysiwyg');
  const format=name=>button(name,p.locator('.nm-format'));
  const ready=async()=>{
    await p.waitForSelector('.nm-mode-switch');await wait(460);
    for(const name of ['关闭','先在本机编辑'])if(await button(name).isVisible())await press(button(name));
  };
  const saved=()=>p.evaluate(async()=>{
    const db=await new Promise((ok,fail)=>{const r=indexedDB.open('never-map');r.onsuccess=()=>ok(r.result);r.onerror=fail});
    const r=db.transaction('drawing').objectStore('drawing').get('canvas:main');
    const v=await new Promise((ok,fail)=>{r.onsuccess=()=>ok(r.result);r.onerror=fail});db.close();
    const all=v.drawing.elements.filter(e=>!e.isDeleted);
    const label=all.find(e=>e.type==='text'),b=all.find(e=>e.id===label.containerId);
    return {text:label.originalText,align:label.textAlign,left:label.x-b.x,top:label.y-b.y,
      right:b.x+b.width-label.x-label.width,bottom:b.y+b.height-label.y-label.height,
      w:b.width,h:b.height};
  });
  try{
    await ready();
    const x=width>1000?330:height<480?126:88,y=height<480?84:170,w=Math.min(820,width-x-32);
    await p.mouse.click(width-38,60);await p.keyboard.press('2');await wait(250);
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+w,y+85,{steps:12});
    await p.mouse.up();await wait(260);await p.mouse.dblclick(x+w/2,y+42);
    await box.waitFor();await wait(220);
    const sample='每周工作计划\n整理项目资料与客户反馈\n更新任务进度\n确认下一步安排';
    await p.keyboard.insertText(sample);await wait(260);
    if(await format('展开文字工具').isVisible())await press(format('展开文字工具'));
    if(!await format('左对齐').isVisible())await press(format('排版'));
    await press(format('左对齐'));await wait(230);
    const r=await box.boundingBox();
    assert.ok(Math.abs(r.width-(w-40))<1,JSON.stringify(r));
    if(!touch)assert.ok(Math.abs(r.x-(x+20))<1);
    await press(format('完成文字编辑'));await wait(920);
    const a=await saved();
    assert.equal(a.text,sample);assert.equal(a.align,'left');
    assert.ok(Math.abs(a.left-20)<.1&&a.right>=19.9&&a.top>=12&&a.bottom>=12,JSON.stringify(a));
    assert.ok(a.h>85&&Math.abs(a.bottom-a.top)<.01);
    await p.reload({waitUntil:'domcontentloaded'});await ready();await wait(600);
    assert.deepEqual(await saved(),a);
    assert.deepEqual(errors,[]);
    console.log('PASS rectangle insets, edit, auto-height and reload',width,a.w,a.h,a.left,a.top);
  }catch(e){
    await p.screenshot({path:'.tmp/insets-error-'+width+'.png'});throw e;
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const dims of [[1320,850,false],[768,1024,true],[390,844,true],[844,390,true]])await check(browser,...dims);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
