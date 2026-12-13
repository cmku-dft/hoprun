// Centre-weighted motion detector. All times are in ms. No image leaves memory.
// Track the sign of vertical flow in three areas and require repeated reversals.
// Luma compensation rejects uniform exposure changes. Edges estimate camera noise.
export class Motion {
  constructor(){
    this.previous=null
    this.gain=1
    this.reset()
  }
  reset(){
    this.previous=null
    this.zones=Array.from({length:3},()=>({sign:0,last:-1e5,turns:[]}))
    this.lastMove=-1e5;this.strength=0;this.level=0;this.rhythm=0
  }
  scan(frame,now){
    const n=80
    let cur=new Float32Array(n*n),prev=this.previous
    let drift=0
    for(let j=0;j<cur.length;j++){
      cur[j]=(frame[j*4]+2*frame[j*4+1]+frame[j*4+2])*.25
      if(prev)drift+=cur[j]-prev[j]
    }
    this.previous=cur
    if(!prev||now-this.seen>410){this.seen=now;return}
    this.seen=now;drift/=cur.length
    let noise=0,edges=0,inside=0,total=0
    const flow=[0,0,0],mass=[0,0,0]
    for(let y=5;y<76;y++){
      for(let x=2;x<78;x++){
        const i=y*n+x,dt=cur[i]-prev[i]-drift,mag=Math.abs(dt)
        if(x<10||x>=70){noise+=Math.min(mag,24);edges++;continue}
        if(x<15||x>=65)continue
        let zone=y<42?0:x<40?1:2
        let grad=(cur[i+n]-cur[i-n]+prev[i+n]-prev[i-n])*.25
        inside+=Math.min(48,Math.max(0,mag-4))
        total++
        if(Math.abs(grad)>3){
          flow[zone]-=Math.min(38,Math.max(-38,dt))*grad
          mass[zone]+=grad*grad
        }
      }
    }
    let instant=Math.max(0,inside/total-.52*Math.max(0,noise/edges-2))*this.gain
    this.strength=.53*this.strength+.47*instant
    this.level=Math.min(1,this.strength/3.4)
    let rhythm=0
    for(let i=0;i<3;i++){
      let z=this.zones[i],v=flow[i]/(mass[i]+4500)
      if(Math.abs(v)*this.gain>.116&&instant>.45){
        let s=Math.sign(v)
        if(z.sign!==s&&now-z.last>=82){
          if(now-z.last>690)z.turns.length=0
          z.last=now;z.sign=s;z.turns.push(now)
        }
      }
      z.turns=z.turns.filter(a=>now-a<1620)
      if(z.turns.length>=3&&now-z.last<460){
        const hz=500*(z.turns.length-1)/(z.last-z.turns[0])
        rhythm=Math.max(rhythm,hz*(i===0?1:1.7))
      }
    }
    if(this.strength>.73&&rhythm>.69&&instant>.33){
      this.lastMove=now;this.rhythm=Math.min(3.45,rhythm)
    }
  }
  velocity(now){
    if(now-this.lastMove>530)return 0
    return Math.min(4.3,1.05+this.rhythm*.74+this.level*.77)
  }
}
export class CameraInput{
  constructor(video){
    this.video=video
    video.muted=true;video.playsInline=true;video.autoplay=true
    this.motion=new Motion()
    this.serial=0
    this.canvas=document.createElement('canvas')
    this.canvas.width=this.canvas.height=80
    this.ctx=this.canvas.getContext('2d',{willReadFrequently:true})
  }
  async open(ok,fail,lost){
    this.stop()
    const serial=this.serial
    try{
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('secure')
      const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}})
      if(this.serial!==serial){input.getTracks().forEach(t=>t.stop());return}
      this.input=input
      this.video.muted=true;this.video.srcObject=input
      input.getVideoTracks()[0].onended=()=>{if(this.serial===serial)lost()}
      await this.video.play()
      if(this.serial===serial){this.lastSample=-1e5;this.lastTime=-1;ok()}
    }catch(e){
      if(this.serial!==serial)return
      this.stop();fail(e)
    }
  }
  tick(time){
    const v=this.video
    if(!this.input||v.readyState<2||time-this.lastSample<49||this.lastTime===v.currentTime)return
    this.lastTime=v.currentTime;this.lastSample=time
    const {videoWidth:w,videoHeight:h}=v
    const cw=Math.min(h*1.13,w)
    this.ctx.drawImage(v,(w-cw)/2,0,cw,h,0,0,80,80)
    this.motion.scan(this.ctx.getImageData(0,0,80,80).data,time)
  }
  stop(){
    this.serial++
    if(this.input)this.input.getTracks().forEach(t=>t.stop())
    this.input=null;this.video.srcObject=null;this.motion.reset()
    this.ctx.clearRect(0,0,80,80)
  }
}
