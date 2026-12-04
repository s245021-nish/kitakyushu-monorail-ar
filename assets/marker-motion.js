// Only this transparent layer moves. The target image and .mind remain unchanged.
const TAU = Math.PI * 2;
function glow(ctx,x,y,radius,strength){
  const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,`rgba(70,166,218,${strength})`);
  gradient.addColorStop(1,'rgba(100,190,240,0)');
  ctx.fillStyle=gradient;
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}
export function drawMarkerMotion(ctx,size,seconds,mask){
  ctx.clearRect(0,0,size,size);
  ctx.save();
  ctx.scale(size/1254,size/1254);
  // Light passes outside the static corner symbols, with a 12-second cycle.
  const arcPhase=(seconds%12)/12;
  for(const [x,y,start] of [[225,225,.05],[1020,1010,Math.PI+.05]]){
    const angle=start+arcPhase*1.32;
    for(let tail=0;tail<6;tail++){
      const a=angle-tail*.025;
      glow(ctx,x+204*Math.cos(a),y+204*Math.sin(a),16,.10*(1-tail/6));
    }
  }
  // Halos flow beside the original dots. None of the printed dots move.
  const dotPhase=(seconds%5)/5;
  for(let i=0;i<16;i++){
    const intensity=Math.max(0,1-Math.abs(dotPhase-i/16)*7)*.20;
    if(!intensity)continue;
    const t=i/15;
    glow(ctx,470+380*t,190-83*t,13,intensity);
    glow(ctx,395+380*t,1145-84*t,13,intensity);
  }
  // An eight-second glint passes through the open gaps beside the diagonal bars.
  const slashPhase=(seconds%8)/8;
  for(const [x,y] of [[555,44],[525,1208]]){
    const px=x+slashPhase*180;
    glow(ctx,px,y,20,.22*Math.sin(Math.PI*slashPhase)**2);
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(mask,0,0,size,size);
  ctx.restore();
}

export async function mountMarkerMotion(){
  const canvas=document.querySelector('#markerMotion');
  const base=document.querySelector('#marker');
  const toggle=document.querySelector('#motionToggle');
  const context=canvas.getContext('2d');
  const mask=new Image();mask.src=new URL('./marker-motion-mask.png',import.meta.url).href;
  await mask.decode();
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=new URLSearchParams(location.search).get('motion')!=='off'&&!reduceMotion.matches;
  let frame=0,lastPaint=-Infinity;
  const sync=()=>{
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.textContent=enabled?'装飾を止める':'装飾を動かす';
    context.clearRect(0,0,canvas.width,canvas.height);
  };
  const paint=now=>{
    frame=requestAnimationFrame(paint);
    if(!enabled||document.hidden||base.closest('[hidden]')||now-lastPaint<1000/30)return;
    lastPaint=now;
    const size=Math.min(1254,Math.round(base.getBoundingClientRect().width*Math.min(devicePixelRatio,2)));
    if(!size)return;
    if(canvas.width!==size){canvas.width=size;canvas.height=size;}
    const start=performance.now();
    drawMarkerMotion(context,size,now/1000,mask);
    canvas.dataset.renderMs=(performance.now()-start).toFixed(2);
    canvas.dataset.phaseSeconds=(now/1000).toFixed(2);
  };
  toggle.addEventListener('click',()=>{enabled=!enabled;sync();});
  reduceMotion.addEventListener('change',event=>{if(event.matches){enabled=false;sync();}});
  window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));
  window.addEventListener('pageshow',event=>{if(event.persisted)frame=requestAnimationFrame(paint);});
  sync();frame=requestAnimationFrame(paint);
}
if(typeof document!=='undefined'&&document.querySelector('#markerMotion')){
  mountMarkerMotion().catch(error=>{
    document.querySelector('#motionToggle').disabled=true;
    document.querySelector('#status').textContent='装飾を読み込めませんでした。静止マーカーを表示しています。';
    console.error(error);
  });
}
