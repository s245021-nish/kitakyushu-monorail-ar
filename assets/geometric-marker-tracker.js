// MindAR returns column-major OpenGL matrices in target-image pixel units.
export function projectTargetCorners(world,projection,dimensions,width,height){
  const [w,h]=dimensions;
  return [[0,h],[w,h],[w,0],[0,0]].map(([x,y])=>{
    const camera=[0,1,2,3].map(i=>world[i]*x+world[4+i]*y+world[12+i]);
    const clip=[0,1,2,3].map(i=>camera.reduce((sum,v,j)=>sum+projection[j*4+i]*v,0));
    if(!Number.isFinite(clip[3])||clip[3]<=0)return null;
    return [(clip[0]/clip[3]+1)*width/2,(1-clip[1]/clip[3])*height/2];
  });
}

export class EmblemTracker{
  constructor(){this.controller=null;this.cancelled=false;this.dimensions=null;}
  async start(video,onCorners,onMetrics=()=>{}){
    let frameStart=performance.now();
    // MindAR's InputLoader draws using width/height, not videoWidth/videoHeight.
    if(!video.videoWidth||!video.videoHeight)throw new Error('カメラ映像のサイズを取得できませんでした');
    const inputScale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
    video.width=Math.round(video.videoWidth*inputScale);
    video.height=Math.round(video.videoHeight*inputScale);
    const {C:Controller}=await import('./mindar/controller-mGt1s8dJ.js');
    if(this.cancelled)return;
    const controller=new Controller({
      inputWidth:video.width,inputHeight:video.height,
      maxTrack:1,warmupTolerance:0,missTolerance:0,
      onUpdate:event=>{
        if(this.cancelled)return;
        if(event.type==='processDone'){const now=performance.now();onMetrics({processingMs:now-frameStart});frameStart=now;return;}
        if(event.type!=='updateMatrix'||!event.worldMatrix||!this.dimensions)return;
        const corners=projectTargetCorners(event.worldMatrix,controller.getProjectionMatrix(),
          this.dimensions,video.videoWidth,video.videoHeight);
        if(corners.every(Boolean))onCorners(corners);
      }
    });
    // The four-corner target spans the entire image. A central crop omits it.
    const Detector=controller.cropDetector.detector.constructor;
    const detector=new Detector(video.width,video.height);
    controller.cropDetector.detect=input=>detector.detect(input);
    controller.cropDetector.detectMoving=input=>detector.detect(input);
    // Reject tracking supported only by one corner of the image.
    controller._trackAndUpdate=async(input,lastTransform,targetIndex)=>{
      const features=controller.tracker.track(input,lastTransform,targetIndex);
      const points=features.worldCoords;
      if(points.length<6||!this.dimensions)return null;
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
      if(Math.max(...xs)-Math.min(...xs)<this.dimensions[0]*.45||
         Math.max(...ys)-Math.min(...ys)<this.dimensions[1]*.45)return null;
      return controller._workerTrackUpdate(lastTransform,features);
    };
    this.controller=controller;
    const response=await fetch(new URL('./geometric-marker.mind?v=corners1',import.meta.url));
    if(!response.ok)throw new Error('認識データを読み込めませんでした');
    const buffer=await response.arrayBuffer();
    if(this.cancelled)return;
    const {dimensions}=controller.addImageTargetsFromBuffer(buffer);
    this.dimensions=dimensions[0];
    if(!this.dimensions)throw new Error('認識データが空です');
    if(this.cancelled)return;
    await controller.dummyRun(video);
    if(!this.cancelled)controller.processVideo(video);
  }
  stop(){
    this.cancelled=true;
    if(this.controller){
      this.controller.dispose();
      this.controller.worker.terminate();
      this.controller=null;
    }
  }
}
