import { test, expect, type Page } from '@playwright/test';

async function inspectScene(page: Page) {
  await page.evaluate(async () => {
    const moduleUrl = '/node_modules/.vite/deps/three.js';
    const three = await import(moduleUrl);
    (window as any).__pickThree = three;
    const from = three.Raycaster.prototype.setFromCamera, intersect = three.Raycaster.prototype.intersectObjects;
    three.Raycaster.prototype.setFromCamera = function(coords: any, camera: any) { (window as any).__pickCamera = camera; return from.call(this, coords, camera); };
    three.Raycaster.prototype.intersectObjects = function(objects: any, ...args: any[]) { (window as any).__pickObjects = objects; return (intersect as any).call(this, objects, ...args); };
  });
  const canvas = page.locator('.canvas-wrap canvas:visible'), box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as any).__pickObjects?.length);
}
async function nodePositions(page: Page) {
  return page.locator('.graph-stage:visible').evaluate(element => {
    const points: {id:string;x:number;y:number}[] = [], box = element.getBoundingClientRect();
    const w = window as any, seen = new Set();
    for (const root of w.__pickObjects) root.traverse((object: any) => {
      const id = object.userData.nodeId;
      if (!id || seen.has(id)) return; seen.add(id);
      const p = object.getWorldPosition(new w.__pickThree.Vector3()).project(w.__pickCamera);
      points.push({id,x:box.left+(p.x+1)*box.width/2,y:box.top+(1-p.y)*box.height/2});
    });
    return points;
  });
}

test('clicks, hand jitter and dragging open the pressed graph node only after release', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('.graph-render')).toBeVisible();
  await page.getByRole('button', {name:'关闭详情'}).click();
  await inspectScene(page);
  const points = await nodePositions(page);
  const target = points.filter(p=>p.id!=='relatlas').sort((a,b)=>Math.min(...points.filter(p=>p.id!==b.id).map(p=>Math.hypot(p.x-b.x,p.y-b.y)))-Math.min(...points.filter(p=>p.id!==a.id).map(p=>Math.hypot(p.x-a.x,p.y-a.y))))[0];
  for (const delta of [0,1,2,3,70]) {
    const point = (await nodePositions(page)).find(p=>p.id===target.id)!;
    await page.mouse.move(point.x, point.y);
    // Do not wait for hover: selection must use the current press coordinates.
    await page.mouse.down();
    if (delta) await page.mouse.move(point.x+delta, point.y+delta/3, {steps:delta>5?8:1});
    await expect(page.locator('.detail-scroll')).toHaveCount(0);
    await page.mouse.up();
    await expect(page.locator('.detail-properties code').nth(1)).toHaveText(target.id);
    await page.getByRole('button',{name:'关闭详情'}).click();
  }
  const canceled = (await nodePositions(page)).find(p=>p.id===target.id)!;
  await page.evaluate(() => window.addEventListener('pointerdown', event => { (window as any).__activePickPointer = event.pointerId; }, {once:true}));
  await page.mouse.move(canceled.x,canceled.y); await page.mouse.down();
  const pointerId = await page.evaluate(() => (window as any).__activePickPointer);
  await page.locator('.graph-render canvas').dispatchEvent('pointercancel', {pointerId});
  await page.mouse.up();
  await expect(page.locator('.detail-scroll')).toHaveCount(0);
  const stage = (await page.locator('.graph-stage:visible').boundingBox())!;
  await page.mouse.move(stage.x+10,stage.y+50); await page.mouse.down();
  await page.mouse.move(stage.x+70,stage.y+80,{steps:6}); await page.mouse.up();
  await expect(page.locator('.detail-scroll')).toHaveCount(0);
});

test('world marker hit padding and place labels open an entity on release', async ({ page }) => {
  const marker={id:'marker',entityId:'test-shanghai',placeId:'place',title:'上海实体',placeTitle:'Shanghai place label',lat:31.2,lng:121.5,precision:'city',reason:'test',edgeId:'located'};
  await page.route('**/api/v1/graphs/geographic',route=>route.fulfill({json:{markers:[marker],paths:[],revision:'test'}}));
  await page.route('**/api/v1/nodes/test-shanghai',route=>route.fulfill({json:{node:{id:marker.entityId,title:marker.title,kind:'person',projectIds:[],summary:'',tags:[],filePath:'test.md',revision:'test',demo:true},markdown:'',edges:[],relatedNodes:[]}}));
  await page.goto('/'); await page.getByRole('navigation').getByRole('button',{name:'世界',exact:true}).click();
  await expect(page.locator('.globe-render')).toBeVisible(); await inspectScene(page);
  const point = await page.locator('.globe-stage').evaluate((element, m) => {
    const w=window as any,r=100*1.009,lat=m.lat*Math.PI/180,lng=m.lng*Math.PI/180;
    const p=new w.__pickThree.Vector3(r*Math.cos(lat)*Math.sin(lng),r*Math.sin(lat),r*Math.cos(lat)*Math.cos(lng)).project(w.__pickCamera),b=element.getBoundingClientRect();
    return {x:b.left+(p.x+1)*b.width/2,y:b.top+(1-p.y)*b.height/2};
  },marker);
  await page.mouse.move(point.x+5,point.y); await page.mouse.down(); await page.mouse.move(point.x+6,point.y); await page.mouse.up();
  await expect(page.locator('.detail-properties code').nth(1)).toHaveText(marker.entityId);
  // Start the label check from a fresh camera, independently of globe rotation
  // caused by the preceding marker jitter gesture.
  await page.reload();
  await page.getByRole('navigation').getByRole('button',{name:'世界',exact:true}).click();
  await expect(page.locator('.globe-render')).toBeVisible(); await inspectScene(page);
  const label = await page.locator('.globe-stage').evaluate(element=>{
    const w=window as any,b=element.getBoundingClientRect();let result:{x:number;y:number}|null=null;
    for(const root of w.__pickObjects)root.traverse((o:any)=>{if(o.geometry?.type==='TextGeometry'){o.geometry.computeBoundingBox();const box=o.geometry.boundingBox;const p=new w.__pickThree.Vector3(box.min.x*.8+box.max.x*.2,(box.min.y+box.max.y)/2,0).applyMatrix4(o.matrixWorld).project(w.__pickCamera);result={x:b.left+(p.x+1)*b.width/2,y:b.top+(1-p.y)*b.height/2};}});
    return result as {x:number;y:number}|null;
  });
  expect(label).not.toBeNull();
  await page.mouse.move(label!.x,label!.y); await page.mouse.down(); await page.mouse.up();
  await expect(page.locator('.detail-properties code').nth(1)).toHaveText(marker.entityId);
});
