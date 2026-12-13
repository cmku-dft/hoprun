// This factory is also run inside a dedicated worker. Only the local model is fetched.
// The worker and the main-thread fallback both accept one frame at a time.
async function loadLandmarker(base,background,signal){
  const modelAssetPath=base+'pose_landmarker_lite.task'
  const download=new AbortController()
  const abort=()=>download.abort()
  signal?.addEventListener('abort',abort,{once:true})
  if(signal?.aborted)abort()
  // MediaPipe consumes this response after its WebAssembly runtime is ready.
  // Start both requests together so a slow connection does not pay two waits.
  const modelAssetResponse=fetch(modelAssetPath,{signal:download.signal})
  modelAssetResponse.catch(()=>{})
  try{
    if(!self.Vision){
      if(background)importScripts(base+'vision_bundle.js?loader=2')
      else await new Promise((resolve,reject)=>{
        const el=document.createElement('script')
        el.src=base+'vision_bundle.js?loader=2'
        el.onload=resolve;el.onerror=()=>reject(new Error('library'))
        document.head.append(el)
      })
    }
    const {FilesetResolver,PoseLandmarker}=self.Vision
    const files=await FilesetResolver.forVisionTasks(base+'wasm')
    const options={runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.53,
      minPosePresenceConfidence:.54,minTrackingConfidence:.53,outputSegmentationMasks:false,
      baseOptions:{modelAssetPath,modelAssetResponse,delegate:'CPU'}}
    if(!background)options.canvas=document.createElement('canvas')
    return await PoseLandmarker.createFromOptions(files,options)
  }finally{
    abort()
    signal?.removeEventListener('abort',abort)
  }
}

function poseWorker(){
  let model
  self.onmessage=async({data})=>{
    try{
      if(data.base){
        model=await loadLandmarker(data.base,true)
        self.postMessage({ready:true})
      }else{
        const {landmarks,worldLandmarks}=model.detectForVideo(data.image,data.time)
        self.postMessage({time:data.time,points:landmarks[0],world:worldLandmarks[0],ratio:data.ratio})
      }
    }catch(err){self.postMessage({error:err.message||'inference'})}
    finally{data.image?.close()}
  }
}

export class PoseTracker{
  constructor(result,fail){
    this.result=result;this.fail=fail
    this.base=new URL('./pose/',document.baseURI).href
    this.frame=document.createElement('canvas')
    this.ctx=this.frame.getContext('2d',{alpha:false})
  }
  async start(){
    if(typeof Worker!=='undefined'&&typeof createImageBitmap==='function'&&typeof OffscreenCanvas!=='undefined'){
      try{
        const src=loadLandmarker.toString()+'\n('+poseWorker.toString()+')()'
        const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
        try{this.thread=new Worker(url)}finally{URL.revokeObjectURL(url)}
        await new Promise((resolve,reject)=>{
          this.cancelStart=reject
          const worker=this.thread
          worker.onerror=e=>{
            e.preventDefault()
            if(this.ready)this.fallback()
            else reject(new Error('worker'))
          }
          worker.onmessage=({data})=>{
            if(this.closed||this.thread!==worker)return
            if(data.error){
              if(!this.ready)reject(new Error(data.error));else this.fallback()
            }else if(data.ready)resolve()
            else this.receive(data)
          }
          worker.postMessage({base:this.base})
        })
        if(this.closed)return
        this.ready=true
        return
      }catch{this.thread?.terminate();this.thread=null}
    }
    await this.inline()
  }
  async inline(){
    if(this.closed)return
    this.modelLoad=new AbortController()
    const task=await loadLandmarker(this.base,false,this.modelLoad.signal)
    if(this.closed){task.close();return}
    this.model=task;this.ready=true;this.busy=false
  }
  async fallback(){
    if(this.closed||!this.thread)return
    this.thread.terminate();this.thread=null;this.ready=false
    try{await this.inline()}catch{if(!this.closed)this.fail()}
  }
  receive(data){
    this.busy=false
    if(!this.closed)this.result(data)
  }
  async send(v,time){
    if(!this.ready||this.busy||this.closed)return
    this.busy=true
    const w=v.videoWidth,h=v.videoHeight,r=Math.min(1,512/Math.max(w,h))
    const cw=Math.round(w*r),ch=Math.round(h*r)
    if(this.frame.width!==cw||this.frame.height!==ch){this.frame.width=cw;this.frame.height=ch}
    try{
      this.ctx.drawImage(v,0,0,cw,ch)
      if(this.thread){
        const image=await createImageBitmap(this.frame)
        if(this.closed||!this.thread){image.close();return}
        this.thread.postMessage({image,time,ratio:w/h},[image])
      }else{
        const {landmarks,worldLandmarks}=this.model.detectForVideo(this.frame,time)
        this.receive({time,points:landmarks[0],world:worldLandmarks[0],ratio:w/h})
      }
    }catch{
      if(this.closed)return
      if(this.thread)this.fallback()
      else this.fail()
    }
  }
  close(){
    this.closed=true
    this.modelLoad?.abort()
    this.cancelStart?.(new Error('closed'))
    this.thread?.terminate();this.model?.close()
    this.frame.width=this.frame.height=1
  }
}
