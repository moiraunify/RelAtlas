import * as THREE from './three.mjs';
import {OrbitControls} from './orbit-controls.mjs';
import {forceSimulation,forceLink,forceManyBody,forceCenter} from './force/d3-force-3d/src/index.js';
import {createWorld} from './world.js';

function layout(graph){
  const nodes=graph.nodes.map(n=>({...n}));
  const links=graph.edges.map(e=>({...e}));
  const sim=forceSimulation(nodes,3).stop()
    .force('link',forceLink(links).id(n=>n.id))
    .force('charge',forceManyBody().strength(-60))
    .force('center',forceCenter());
  return {nodes,links,sim};
}

export function createMap(canvas,select) {
  const globeCanvas=document.getElementById('world-map'),world=createWorld(globeCanvas,select);
  const rotation=document.getElementById('rotate');
  const gpuCanvas=document.createElement('canvas');gpuCanvas.className='graph-gpu';gpuCanvas.setAttribute('aria-hidden','true');canvas.before(gpuCanvas);
  let renderer;
  try {renderer=new THREE.WebGLRenderer({canvas:gpuCanvas,antialias:true,alpha:false,powerPreference:'low-power'});renderer.setClearColor(0x0a0e16);renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));}
  catch {gpuCanvas.hidden=true;}
  const overlay=canvas.getContext('2d'),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,20000);
  const controls=new OrbitControls(camera,canvas);controls.autoRotateSpeed=.35;controls.rotateSpeed=.8;controls.zoomSpeed=.9;controls.enableDamping=false;
  const dummy=new THREE.Object3D(),vector=new THREE.Vector3(),ray=new THREE.Raycaster(),pickPlane=new THREE.Plane(),cursor3=new THREE.Vector3(),dragOffset=new THREE.Vector3();
  const sphere=new THREE.SphereGeometry(1,14,10),sphereMat=new THREE.MeshBasicMaterial();
  const lineMat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.46,depthWrite:false});
  const cache=new Map(),pointers=new Set();
  let mode='classic',entry=null,selected='',spheres=null,lines=null,frame=0,display=[],press=null,multi=false,rotating=false,steps=0;
  let width=0,height=0,contextLost=false,needsFit=false,preparing=false,lastFrame=0;
  let colors,style;
  function tint(color){return '#'+new THREE.Color(color).multiplyScalar(style.nodeBrightness/100).getHexString();}
  function nodeTint(n){return tint(colors.nodes[n.kind]||colors.nodes.note);}
  function radius(n){return style.nodeSize/100*(mode==='global'?4.8:n.kind==='project'?3.3:n.kind==='concept'?1.55:1.2);}
  function gpuAvailable(){return renderer&&!contextLost;}
  function schedule(){if(!frame&&mode!=='world'&&!document.hidden)frame=requestAnimationFrame(render);}
  function clearMeshes(){if(spheres){scene.remove(spheres);spheres.dispose();spheres=null;}if(lines){scene.remove(lines);lines.geometry.dispose();lines=null;}}
  function makeMeshes(){
    clearMeshes();if(!entry||!gpuAvailable()||!entry.nodes.length)return;
    spheres=new THREE.InstancedMesh(sphere,sphereMat,entry.nodes.length);spheres.frustumCulled=false;spheres.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(spheres);
    const geometry=new THREE.BufferGeometry(),coords=new Float32Array(entry.links.length*6),colors=new Float32Array(coords.length);
    entry.links.forEach((l,i)=>{const color=new THREE.Color(l.status==='suggested'?colors.suggested:colors.edge);color.toArray(colors,i*6);color.toArray(colors,i*6+3);});
    geometry.setAttribute('position',new THREE.BufferAttribute(coords,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    lines=new THREE.LineSegments(geometry,lineMat);lines.frustumCulled=false;lines.visible=style.edgeWidth===100;scene.add(lines);updateMeshes();
  }
  function updateMeshes(){
    if(!spheres||!entry)return;
    entry.nodes.forEach((n,i)=>{dummy.position.set(n.x,n.y,n.z);dummy.scale.setScalar(radius(n)*(n.id===selected?1.15:1));dummy.updateMatrix();spheres.setMatrixAt(i,dummy.matrix);spheres.setColorAt(i,new THREE.Color(n.id===selected?tint(colors.selected):nodeTint(n)));});
    spheres.instanceMatrix.needsUpdate=true;spheres.instanceColor.needsUpdate=true;
    const attr=lines.geometry.getAttribute('position');entry.links.forEach((l,i)=>{attr.setXYZ(i*2,l.source.x,l.source.y,l.source.z);attr.setXYZ(i*2+1,l.target.x,l.target.y,l.target.z);});attr.needsUpdate=true;
  }
  function viewport(){
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return false;
    if(r.width!==width||r.height!==height){width=r.width;height=r.height;camera.aspect=width/height;camera.updateProjectionMatrix();renderer?.setSize(width,height,false);
      const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);overlay.setTransform(dpr,0,0,dpr,0,0);}
    return true;
  }
  function fit(){
    if(mode==='world'){world.fit();return;}
    if(!entry||!viewport()){needsFit=true;return;}
    const box=new THREE.Box3();entry.nodes.forEach(n=>box.expandByPoint(vector.set(n.x,n.y,n.z)));
    const ball=box.getBoundingSphere(new THREE.Sphere());if(!entry.nodes.length)ball.center.set(0,0,0);
    const halfFov=camera.fov*Math.PI/360,limiting=Math.min(halfFov,Math.atan(Math.tan(halfFov)*camera.aspect));
    const distance=Math.max(24,ball.radius+5)/Math.sin(limiting)*1.13;
    controls.target.copy(ball.center);camera.position.copy(ball.center).addScaledVector(vector.set(.52,.28,1).normalize(),distance);
    controls.minDistance=4;controls.maxDistance=Math.max(1200,distance*6);controls.update();needsFit=false;schedule();
  }
  function savePose(){if(entry&&!preparing&&mode!=='world')entry.pose={eye:camera.position.clone(),target:controls.target.clone()};}
  const halos=new Map();
  function haloFor(color,active){
    const key=color+active;if(halos.has(key))return halos.get(key);
    const sprite=document.createElement('canvas');sprite.width=sprite.height=64;
    const brush=sprite.getContext('2d'),g=brush.createRadialGradient(32,32,6,32,32,32);
    g.addColorStop(0,color+(active?'63':'35'));g.addColorStop(1,color+'00');
    brush.fillStyle=g;brush.fillRect(0,0,64,64);halos.set(key,sprite);return sprite;
  }
  function drawOverlay(){
    overlay.clearRect(0,0,width,height);display=[];
    const eyeSpace=new THREE.Vector3(),focal=height/(2*Math.tan(camera.fov*Math.PI/360));
    for(const n of entry.nodes){eyeSpace.set(n.x,n.y,n.z).applyMatrix4(camera.matrixWorldInverse);if(eyeSpace.z>=-.1)continue;
      vector.set(n.x,n.y,n.z).project(camera);if(vector.z>1||vector.z < -1)continue;
      const p={n,x:(vector.x+1)*width/2,y:(1-vector.y)*height/2,depth:-eyeSpace.z,r:Math.max(1,radius(n)*focal/-eyeSpace.z)};
      display.push(p);}
    display.sort((a,b)=>b.depth-a.depth);
    if(!gpuAvailable()||style.edgeWidth!==100){
      const byId=new Map(display.map(p=>[p.n.id,p]));overlay.lineWidth=.8*style.edgeWidth/100;
      for(const l of entry.links){const a=byId.get(l.source.id),b=byId.get(l.target.id);if(!a||!b)continue;overlay.strokeStyle=(l.status==='suggested'?colors.suggested:colors.edge)+Math.round(lineMat.opacity*255).toString(16).padStart(2,'0');overlay.beginPath();overlay.moveTo(a.x,a.y);overlay.lineTo(b.x,b.y);overlay.stroke();}
    }
    for(const p of display){
      const active=p.n.id===selected,col=active?tint(colors.selected):nodeTint(p.n);
      const glow=p.r*3.8;overlay.drawImage(haloFor(col,active),p.x-glow,p.y-glow,2*glow,2*glow);
      if(!gpuAvailable()){overlay.fillStyle=col;overlay.beginPath();overlay.arc(p.x,p.y,p.r,0,Math.PI*2);overlay.fill();}
      if(active||p.n.kind==='project'||mode==='global'){overlay.textAlign='center';overlay.font='13px system-ui';overlay.fillStyle=active?colors.highlight:colors.label;overlay.strokeStyle=colors.background;overlay.lineWidth=3;const label=p.n.title;overlay.strokeText(label,p.x,p.y+p.r+16);overlay.fillText(label,p.x,p.y+p.r+16);}
    }
  }
  function render(now){
    frame=0;if(!entry||mode==='world'||document.hidden||!viewport())return;
    if(needsFit)fit();
    const elapsed=lastFrame?Math.min(60,now-lastFrame):16.7;lastFrame=now;
    if(preparing){
      const start=performance.now();do{entry.sim.tick();entry.remaining--;}while(entry.remaining>0&&performance.now()-start<6);
      if(entry.remaining>0){schedule();return;}preparing=false;makeMeshes();fit();
    }
    if(steps>0){entry.sim.tick();steps--;updateMeshes();}
    controls.autoRotate=rotating&&!press;controls.update(elapsed/1000);camera.updateMatrixWorld();
    if(gpuAvailable())renderer.render(scene,camera);
    drawOverlay();if(rotating||steps>0)schedule();
  }
  function pick(x,y,hitRadius=6){
    let best=null;for(const p of display){const d=Math.hypot(p.x-x,p.y-y);
      if(d<=Math.max(hitRadius,p.r+2)&&(!best||d<best.d-1.2||(Math.abs(d-best.d)<=1.2&&p.depth<best.depth)))best={...p,d};}
    return best?.n;
  }
  function pointerPos(e){const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};}
  function rayAt(p){ray.setFromCamera({x:p.x/width*2-1,y:1-p.y/height*2},camera);return ray.ray.intersectPlane(pickPlane,cursor3);}
  function clearPress(){if(press?.drag){const n=press.node;delete n.fx;delete n.fy;delete n.fz;steps=80;entry.sim.alpha(.22);schedule();}press=null;controls.touches.ONE=THREE.TOUCH.ROTATE;controls.enabled=mode!=='world';}
  canvas.addEventListener('pointerdown',e=>{
    pointers.add(e.pointerId);if(pointers.size>1){multi=true;clearPress();return;}
    if(e.button!==0||preparing)return;
    const p=pointerPos(e),touch=e.pointerType==='touch',hitRadius=touch?14:6,node=pick(p.x,p.y,hitRadius);
    const grab=!!node&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey;
    controls.touches.ONE=touch&&grab?null:THREE.TOUCH.ROTATE;
    press={id:e.pointerId,p,node,hitRadius,grab,drag:false,moved:false};
    if(grab){
      controls.enabled=touch;canvas.setPointerCapture(e.pointerId);
      pickPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(vector),new THREE.Vector3(node.x,node.y,node.z));
      if(rayAt(p))dragOffset.set(node.x,node.y,node.z).sub(cursor3);
    }
  },true);
  canvas.addEventListener('pointermove',e=>{
    const p=pointerPos(e);if(!press){const n=pick(p.x,p.y);canvas.title=n?.title||'';return;}
    if(press.id!==e.pointerId||multi)return;
    if(Math.hypot(p.x-press.p.x,p.y-press.p.y)>5)press.moved=true;
    if(!press.moved||!press.grab||!press.node||!rayAt(p))return;
    const n=press.node;cursor3.add(dragOffset);n.x=n.fx=cursor3.x;n.y=n.fy=cursor3.y;n.z=n.fz=cursor3.z;press.drag=true;entry.sim.alpha(.2);steps=28;schedule();
  });
  canvas.addEventListener('pointerup',e=>{const p=pointerPos(e),node=press?.node;
    const clicked=!multi&&press?.id===e.pointerId&&!press.moved&&node&&pick(p.x,p.y,press.hitRadius)?.id===node.id;
    pointers.delete(e.pointerId);clearPress();if(!pointers.size)multi=false;if(clicked)select(node.id);});
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);clearPress();if(!pointers.size)multi=false;});
  function zoom(factor){
    if(mode==='world'){world.zoom(factor);return;}
    const offset=camera.position.clone().sub(controls.target);offset.setLength(THREE.MathUtils.clamp(offset.length()/factor,controls.minDistance,controls.maxDistance));
    camera.position.copy(controls.target).add(offset);controls.update();schedule();
  }
  canvas.addEventListener('keydown',e=>{
    const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'];if(!keys.includes(e.key))return;e.preventDefault();
    if(e.key==='Home')return fit();if(['+','=','-'].includes(e.key))return zoom(e.key==='-'?.83:1.2);
    const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    s.theta+=(e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0);s.phi+=(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0);s.makeSafe();camera.position.setFromSpherical(s).add(controls.target);controls.update();schedule();
  });
  rotation.onclick=()=>{rotating=!rotating;rotation.setAttribute('aria-pressed',String(rotating));rotation.textContent=rotating?'暂停':'旋转';schedule();};
  controls.addEventListener('change',schedule);new ResizeObserver(schedule).observe(canvas);
  document.addEventListener('visibilitychange',()=>{lastFrame=0;schedule();});
  gpuCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;gpuCanvas.hidden=true;schedule();});
  gpuCanvas.addEventListener('webglcontextrestored',()=>{contextLost=false;gpuCanvas.hidden=mode==='world';makeMeshes();schedule();});
  function show(graph,nextMode,geo){
    const key=nextMode+':'+(graph.graphRevision||graph.revision||'');
    if(nextMode===mode&&entry?.key===key&&mode!=='world'){schedule();return;}
    savePose();clearPress();steps=0;mode=nextMode;const isWorld=mode==='world';
    controls.enabled=!isWorld;rotation.hidden=isWorld;canvas.hidden=isWorld;gpuCanvas.hidden=isWorld||!gpuAvailable();globeCanvas.hidden=!isWorld;
    if(isWorld){entry=null;preparing=false;world.show(geo);return;}
    let next=cache.get(mode);
    if(next?.key!==key){next={...layout(graph),key,remaining:180,pose:null};cache.set(mode,next);}
    entry=next;preparing=entry.remaining>0;display=[];overlay.clearRect(0,0,width,height);clearMeshes();
    if(gpuAvailable())renderer.clear();
    if(!preparing){makeMeshes();if(entry.pose){camera.position.copy(entry.pose.eye);controls.target.copy(entry.pose.target);controls.update();}else fit();}
    schedule();
  }
  function appearance(next,values){
    colors=next;style={...values};halos.clear();renderer?.setClearColor(colors.background);world.appearance(colors);
    lineMat.opacity=Math.min(1,colors.edgeOpacity*style.edgeBrightness/100);makeMeshes();schedule();
  }
  return {appearance,show,selected(id){if(selected!==id){selected=id;updateMeshes();schedule();}},zoom,fit,loadLand:()=>world.loadLand()};
}
