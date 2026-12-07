export function createWorld(canvas,select){
 const ctx=canvas.getContext('2d');let colors,world={},land=[],positions=[],scale=1,pan=[0,0],angle=.25,tilt=.18,drag=null,frame=0;
 function globe(w,h){
   const r=Math.min(w*.4,h*.4)*scale,cx=w*.5+pan[0],cy=h*.49+pan[1];positions=[];
   const project=(lng,lat)=>{let a=lng*Math.PI/180-angle,b=lat*Math.PI/180,c=Math.cos(b);return [cx+r*c*Math.sin(a),cy-r*(Math.sin(b)*Math.cos(tilt)-c*Math.cos(a)*Math.sin(tilt)),c*Math.cos(a)*Math.cos(tilt)+Math.sin(b)*Math.sin(tilt)];};
   function line(coords,color){ctx.beginPath();let last=false;for(const [lng,lat] of coords){let [x,y,z]=project(lng,lat);if(z>0){last?ctx.lineTo(x,y):ctx.moveTo(x,y);}last=z>0;}ctx.strokeStyle=color;ctx.stroke();}
   ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fillStyle=colors.globe;ctx.fill();ctx.strokeStyle=colors.atmosphere;ctx.stroke();
   for(let i=-75;i<=75;i+=15)line(Array.from({length:121},(_,n)=>[-180+n*3,i]),colors.coast+'70');
   for(let i=-180;i<180;i+=20)line(Array.from({length:61},(_,n)=>[i,-90+n*3]),colors.coast+'70');
   for(const ring of land)line(ring,colors.land);
   for(const p of world.paths||[])line([[p.source.lng,p.source.lat],[p.target.lng,p.target.lat]],colors.path);
   for(const m of world.markers||[]){const [x,y,z]=project(m.lng,m.lat);if(z<=0)continue;ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fillStyle=colors.marker;ctx.fill();positions.push({x,y,id:m.entityId,title:m.title});}
 }
 function draw(){frame=0;const box=canvas.getBoundingClientRect(),w=box.width,h=box.height;if(!w||!h)return;const dpr=Math.min(2,devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   ctx.fillStyle='#748b732b';for(let x=12;x<w;x+=23)for(let y=12;y<h;y+=23)ctx.fillRect(x,y,1,1);
   globe(w,h);
 }
 function refresh(){if(!frame)frame=requestAnimationFrame(draw);}
 function zoom(n){scale=Math.min(4.5,Math.max(.45,scale*n));refresh();}
 function fit(){pan=[0,0];scale=1;refresh();}
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.12:.89);},{passive:false});
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY};canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;angle-=dx*.009;tilt=Math.max(-1.3,Math.min(1.3,tilt+dy*.007));drag.lastX=e.clientX;drag.lastY=e.clientY;refresh();};
 canvas.onpointerup=e=>{if(!drag)return;const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag=null;if(moved>6)return;const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;const hit=positions.map(p=>[Math.hypot(p.x-x,p.y-y),p]).sort((a,b)=>a[0]-b[0])[0];if(hit&&hit[0]<16)select(hit[1].id);};
 canvas.onpointercancel=()=>drag=null;new ResizeObserver(refresh).observe(canvas);
 return {appearance(p){colors=p;refresh();},show(geo){world=geo||{};refresh();},zoom,fit,async loadLand(){const response=await fetch('/world.json');land=await response.json();refresh();}};
}
