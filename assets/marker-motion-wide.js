// The printed target occupies the fixed center of this independent animation.
const TARGET_SIZE=1254;
export const FRAME_SIZE=1554;
export const TARGET_INSET=150;
const TAU=Math.PI*2;
function strokeArc(ctx,x,y,r,start,length,color,width){
  ctx.beginPath();ctx.arc(x,y,r,start,start+length);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function trace(ctx,points,color,width){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
export function createWideMotionRenderer(makeCanvas){
  const inner=makeCanvas();inner.width=TARGET_SIZE;inner.height=TARGET_SIZE;
  const ink=inner.getContext('2d');
  return function drawWideMotion(ctx,size,seconds,mask){
    ctx.clearRect(0,0,size,size);
    ctx.save();ctx.scale(size/FRAME_SIZE,size/FRAME_SIZE);
    // Large moving rings and flowing bands remain entirely outside the target.
    ctx.save();ctx.beginPath();ctx.rect(0,0,FRAME_SIZE,FRAME_SIZE);
    ctx.rect(TARGET_INSET,TARGET_INSET,TARGET_SIZE,TARGET_SIZE);ctx.clip('evenodd');
    const lap=seconds/12*TAU;
    for(const [x,y,sign] of [[80,80,1],[1474,80,-1],[1474,1474,1],[80,1474,-1]]){
      strokeArc(ctx,x,y,57,lap*sign,Math.PI*1.35,'#79bddd',9);
      strokeArc(ctx,x,y,83,-lap*sign+Math.PI/2,Math.PI*.82,'#1c668f',13);
      strokeArc(ctx,x,y,31,lap*sign+Math.PI,Math.PI*.7,'#afd8ea',7);
    }
    for(let side=0;side<4;side++){
      ctx.save();ctx.translate(FRAME_SIZE/2,FRAME_SIZE/2);ctx.rotate(side*Math.PI/2);ctx.translate(-FRAME_SIZE/2,-FRAME_SIZE/2);
      const travel=(seconds/8+side*.25)%1;
      trace(ctx,[[200,85],[1354,85]],'#c2e0ee',3);
      trace(ctx,[[200+travel*980,85],[355+travel*980,85]],'#368db7',13);
      for(let i=0;i<12;i++){
        const phase=(seconds/5+i/12+side*.25)%1;
        const x=220+phase*1114;
        ctx.fillStyle=`rgba(25,112,158,${.22+.6*Math.sin(Math.PI*phase)**2})`;
        ctx.beginPath();ctx.arc(x,120,4+4*Math.sin(Math.PI*phase),0,TAU);ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    // Stronger inner strokes are clipped away from every protected static feature.
    ink.clearRect(0,0,TARGET_SIZE,TARGET_SIZE);ink.lineCap='round';
    for(const [x,y,start] of [[225,225,0],[1020,1010,Math.PI]]){
      const angle=start+(seconds%12)/12*1.4;
      strokeArc(ink,x,y,213,angle,.26,'rgba(28,135,188,.62)',11);
      strokeArc(ink,x,y,233,start+1.4-(seconds%12)/12*1.4,.34,'rgba(86,173,216,.44)',7);
    }
    const dotPhase=(seconds%5)/5;
    for(const [x,y,dy] of [[440,214,-100],[380,1172,-110]]){
      const t=dotPhase;
      trace(ink,[[x+t*400,y+t*dy],[x+t*400+56,y+t*dy-14]],'rgba(30,136,190,.48)',9);
    }
    for(const [x,y] of [[545,52],[525,1210]]){
      const shift=(seconds%8)/8*180;
      trace(ink,[[x+shift-15,y+14],[x+shift+16,y-14]],'rgba(45,148,203,.62)',10);
    }
    ink.save();ink.globalCompositeOperation='destination-in';ink.drawImage(mask,0,0);ink.restore();
    ctx.drawImage(inner,TARGET_INSET,TARGET_INSET);
    ctx.restore();
  };
}
export async function mountWideMotion(){
  const canvas=document.querySelector('#markerMotion'),base=document.querySelector('#marker'),toggle=document.querySelector('#motionToggle');
  const ctx=canvas.getContext('2d'),draw=createWideMotionRenderer(()=>document.createElement('canvas'));
  const mask=new Image();mask.src=new URL('./marker-motion-mask.png',import.meta.url).href;await mask.decode();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=new URLSearchParams(location.search).get('motion')!=='off'&&!reduced.matches;
  let frame=0,lastPaint=-Infinity;
  const sync=()=>{toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent=enabled?'装飾を止める':'装飾を動かす';ctx.clearRect(0,0,canvas.width,canvas.height);};
  const paint=now=>{
    frame=requestAnimationFrame(paint);
    if(!enabled||document.hidden||base.closest('[hidden]')||now-lastPaint<1000/30)return;
    lastPaint=now;
    const size=Math.min(FRAME_SIZE,Math.round(canvas.getBoundingClientRect().width*Math.min(devicePixelRatio,2)));
    if(!size)return;
    if(canvas.width!==size){canvas.width=size;canvas.height=size;}
    const start=performance.now();draw(ctx,size,now/1000,mask);
    canvas.dataset.phaseSeconds=(now/1000).toFixed(2);canvas.dataset.renderMs=(performance.now()-start).toFixed(2);
  };
  toggle.addEventListener('click',()=>{enabled=!enabled;sync();});
  reduced.addEventListener('change',e=>{if(e.matches){enabled=false;sync();}});
  window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));
  window.addEventListener('pageshow',e=>{if(e.persisted)frame=requestAnimationFrame(paint);});
  sync();frame=requestAnimationFrame(paint);
}
if(typeof document!=='undefined'&&document.querySelector('#markerMotion')){
  mountWideMotion().catch(error=>{document.querySelector('#motionToggle').disabled=true;document.querySelector('#status').textContent='装飾を読み込めませんでした。静止マーカーを表示しています。';console.error(error);});
}
