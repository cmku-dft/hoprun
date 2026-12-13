import {PoseTracker} from './tracker.js'

// All classification thresholds are in torso lengths and milliseconds, so the
// same gesture works at different camera distances. Landmarks are never saved.
const bound=(n,a,b)=>Math.max(a,Math.min(b,n))
const mean=(a,b)=>(a+b)*.5
const angle2=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
const links=[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[15,19],[15,17],[12,14],[14,16],[16,20],[16,18],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]]
const seenPoint=(v,min=.44)=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>0&&v.x<1&&v.y>0&&v.y<1&&(v.visibility??1)>=min&&(v.presence??1)>=.45
function poseData(raw,world,ratio){
  if(!raw||raw.length<33||![11,12,23,24].every(i=>seenPoint(raw[i],.56)))return null
  // The preview is mirrored. +X points to the viewer's right, +Y up, +Z forward.
  const p=raw.map((v,i)=>({x:(.5-v.x)*ratio,y:-v.y,z:-(v.z||0)*ratio,
    seen:seenPoint(v),world:world?.[i]}))
  const hip=mean(p[23].y,p[24].y),center=mean(p[23].x,p[24].x)
  const shoulder=mean(p[11].y,p[12].y),size=shoulder-hip
  if(size<.091||size>.69||Math.abs(center)>ratio*.42)return null
  const has=(...idx)=>idx.every(i=>p[i].seen)
  const legs=has(25,26,27,28)&&Math.max(raw[27].y,raw[28].y)<.987
  const arms=has(13,14,15,16)
  const frontFacing=Math.abs(p[12].x-p[11].x)>.31*size&&p[12].x>p[11].x
  const body=legs&&arms&&has(0)&&raw[0].y>.014&&frontFacing
  const s=Math.max(.075,Math.abs(p[12].x-p[11].x))
  const dir=(a,b,depth=1)=>{
    if(!has(a,b))return null
    const u=p[a],v=p[b]
    let x=(v.x-u.x)/size,y=(v.y-u.y)/size,z=(v.z-u.z)/size
    if(u.world&&v.world){
      const h=Math.max(.25,Math.abs(mean(world[23].y,world[24].y)-mean(world[11].y,world[12].y)))
      z=.78*(u.world.z-v.world.z)/h+.22*z
    }
    return [x,y,bound(z*depth,-1.3,1.3)]
  }
  const limb=[0,1].map(i=>{
    const arm=dir(11+i,13+i,.84),elbow=dir(13+i,15+i,.94)
    let palm=dir(15+i,19+i,.7)||dir(15+i,17+i,.7)||elbow
    const thigh=dir(23+i,25+i),shin=dir(25+i,27+i),foot=dir(29+i,31+i,.8)
    if(thigh&&thigh[1]>-.61)thigh[2]=Math.max(.18,thigh[2])
    if(foot)foot[2]=Math.max(.15,foot[2])
    return {arm,elbow,palm,thigh,shin,foot}
  })
  const legGap=Math.abs(p[27].x-p[28].x)/size
  const up=[0,1].map(i=>has(15+i)&&p[15+i].y>p[11+i].y+.19*size)
  const high=[0,1].map(i=>has(25+i)&&p[25+i].y>p[23+i].y-.53*size)
  const rig={
    limb,center:bound(center/size,-1,1),lift:0,
    lean:bound(Math.atan2(center-mean(p[11].x,p[12].x),size),-.53,.53),
    bend:bound((mean(p[11].z,p[12].z)-mean(p[23].z,p[24].z))/size,-.16,.43),
    twist:bound(Math.atan2(p[11].z-p[12].z,s),-.58,.58),
    roll:has(7,8)?bound(angle2(p[7],p[8]),-.46,.46):0,
    turn:has(0,7,8)?bound((p[0].x-mean(p[7].x,p[8].x))/size*2,-.47,.47):0
  }
  const knee=((p[25].y-p[23].y)-(p[26].y-p[24].y))/size
  const ankle=(p[27].y-p[28].y)/size
  const wrist=((p[15].y-p[11].y)-(p[16].y-p[12].y))/size
  const fore=((p[15].z-p[11].z)-(p[16].z-p[12].z))/size
  const arm=wrist+.37*bound(fore,-1.5,1.5)
  const height=mean(hip,shoulder)
  const ground=Math.min(p[27].y,p[28].y)
  const legsApart=legGap>Math.max(.91,1.36*s/size)
  const closed=legGap<.77&&[0,1].every(i=>p[15+i].y<hip+.38*size)
  const open=legsApart&&up.every(Boolean)&&[0,1].every(i=>p[15+i].y>shoulder+.43*size)
  const aligned=body&&closed&&Math.abs(knee)<.18&&Math.abs(ankle)<.18&&!high.some(Boolean)
  return {body,frontFacing,legs,arms,size,rig,up,high,hip,height,ground,ankle,knee,arm,open,closed,legsApart,aligned}
}

export class Motion {
  constructor(){this.reset()}
  reset(){
    this.lastFrame=-1e5;this.lastRun=-1e5;this.lastFull=-1e5
    this.base=null;this.still=[];this.ready=false;this.level=0;this.rig=null
    this.jacks=0;this.lastAction=-1e5;this.action='find';this.pace=0
    this.clearSteps()
  }
  clearSteps(){
    this.samples=[];this.steps=[];this.lastSide=0
    this.closedAt=-1e5;this.openAt=0;this.flightAt=-1e5
    this.lastRun=-1e5
  }
  scan({points,world,ratio,time}){
    const f=poseData(points,world,ratio)
    if(time-this.lastFrame>590||time-this.lastFull>340){
      this.clearSteps()
      if(!this.ready)this.still=[]
    }
    this.lastFrame=time;this.frame=f
    this.rig=f?.rig||null
    if(!f?.body){
      this.level=0;this.still=[]
      this.action=!f?'find':!f.frontFacing?'face':!f.legs?'feet':!f.arms?'wrists':'head'
      return
    }
    this.lastFull=time
    if(!this.ready){
      const first=this.still[0]
      if(!f.aligned||(first&&Math.abs(first.height-f.height)>.091*f.size))this.still=[]
      if(f.aligned)this.still.push({time,height:f.height,ground:f.ground,size:f.size,bend:f.rig.bend})
      const duration=this.still.length?time-this.still[0].time:0
      this.level=Math.min(1,duration/900)
      this.action=f.aligned?'steady':'neutral'
      if(duration<900||this.still.length<4)return
      const avg=k=>this.still.reduce((n,x)=>n+x[k],0)/this.still.length
      this.base={ground:avg('ground'),height:avg('height'),size:avg('size'),bend:avg('bend')}
      this.ready=true;this.still=[];this.action='ready'
    }
    f.rig.bend=bound(f.rig.bend-(this.base.bend||0),-.18,.33)
    const unit=mean(this.base.size,f.size)
    const rise=(f.height-this.base.height)/unit
    const air=(f.ground-this.base.ground)/unit
    if(f.closed&&Math.abs(f.ankle)<.12&&Math.abs(f.knee)<.14){
      for(const k of ['ground','height','size'])this.base[k]+=.052*(f[k]-this.base[k])
    }
    f.rig.lift=bound(Math.min(rise,air)*1.35,0,.73)
    const inFlight=rise>.064&&air>.065
    if(inFlight)this.flightAt=time
    if(f.closed&&!this.openAt)this.closedAt=time
    if(f.open&&time-this.closedAt<1800&&!this.openAt)this.openAt=time
    if(this.openAt&&time-this.openAt>2050)this.openAt=0
    let jack=false
    if(f.closed&&this.openAt){
      if(time-this.openAt>110&&this.flightAt>=this.openAt-650&&time-this.flightAt<1800){
        this.jacks++;jack=true;this.lastAction=time
      }
      this.openAt=0;this.closedAt=time
    }
    const both=f.up[0]&&f.up[1]
    const spread=f.legsApart||both||this.openAt
    if(spread){
      this.steps=[];this.samples=[];this.lastRun=-1e5;this.lastSide=0
    }else{
      this.running(f,time,unit)
    }
    const active=this.velocity(time)>0
    const kneeLift=f.high[0]!==f.high[1]||Math.abs(f.knee)>.27
    const raised=f.up.some(Boolean)
    const reach=f.rig.limb.every(l=>Math.abs(l.arm[0])>.32&&Math.abs(l.arm[1])<.32)
    this.action=jack?'jack':f.open?'star':active?'running':both?'hands':raised?'hand':kneeLift?'knee':inFlight?'jump':reach?'stretch':Math.abs(f.rig.lean)>.18?'lean':this.steps.length?'swing':'ready'
    if((!['ready','swing'].includes(this.action)&&this.action!==this.lastLabel)||active)this.lastAction=time
    this.lastLabel=this.action
    this.level=active?Math.min(1,this.pace/3.7):Math.min(1,Math.max(Math.abs(f.knee),Math.abs(f.arm),Math.abs(rise)*3))
  }
  running(f,time,unit){
    // Require alternating legs, opposite arm drive and an independent bounce.
    // A moving background, squats, waving or a whole-frame translation cannot
    // on their own advance the course.
    const sign=Math.sign(f.knee+.6*f.ankle)
    const step=Math.abs(f.knee)>.058&&Math.abs(f.ankle)>.075&&f.knee*f.ankle>0
    const signal=step?sign:0
    this.samples.push({time,arm:f.arm,body:f.height,hip:f.hip,side:signal})
    this.samples=this.samples.filter(x=>time-x.time<1550)
    let prev=this.steps.at(-1)
    if(prev&&time-prev.time>690){this.steps=[];this.lastSide=0;prev=null}
    if(signal&&sign!==this.lastSide&&(!prev||time-prev.time>=138)){
      this.steps.push({time,sign});this.lastSide=sign
      if(this.steps.length>5)this.steps.shift()
    }
    if(this.steps.length<3)return
    const last3=this.steps.slice(-3),span=last3[2].time-last3[0].time
    if(span<355||span>1090)return
    const recent=this.samples.filter(v=>v.time>=last3[0].time-100)
    const aligns=recent.filter(v=>v.side&&v.arm*v.side<-.043)
    const range=key=>Math.max(...recent.map(v=>v[key]))-Math.min(...recent.map(v=>v[key]))
    const opposite=aligns.some(v=>v.side===-1)&&aligns.some(v=>v.side===1)
    const bounce=range('body')>.035*unit&&range('hip')>.023*unit
    const vertical=recent.slice(1).map((v,i)=>(v.body-recent[i].body)/unit)
    if(!vertical.some(d=>d>.009)||!vertical.some(d=>d<-.009))return
    if(opposite&&bounce&&range('arm')>.15&&this.steps.at(-1).time>this.lastRun){
      this.pace=2000/span
      this.lastRun=this.steps.at(-1).time
    }
  }
  current(now){return now-this.lastFrame<520}
  velocity(now){
    if(!this.ready||!this.frame?.body||!this.current(now)||!this.pace||now-this.lastRun>bound(1290/this.pace,400,620))return 0
    return bound(.66+this.pace*.97,1.85,4.48)
  }
}

export class CameraInput{
  constructor(video){
    this.video=video;video.muted=true;video.playsInline=true;video.autoplay=true
    this.motion=new Motion();this.serial=0
    this.overlay=document.getElementById('skeleton')
    this.pen=this.overlay.getContext('2d')
  }
  async open(ok,fail,lost,loading){
    this.stop()
    const serial=this.serial
    let modelStage=false
    try{
      if(location.protocol==='file:'||!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('secure')
      const input=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}})
      if(this.serial!==serial){input.getTracks().forEach(t=>t.stop());return}
      this.input=input
      this.video.muted=true;this.video.srcObject=input
      input.getVideoTracks()[0].onended=()=>{if(this.serial===serial)lost()}
      await this.video.play()
      if(this.serial!==serial)return
      modelStage=true;loading()
      const modelFail=()=>{if(this.serial===serial)fail(new Error('model'))}
      this.tracker=new PoseTracker(data=>{
        if(serial!==this.serial)return
        this.motion.scan(data);this.draw(data.points)
        this.latest=performance.now()
      },modelFail)
      this.timer=setTimeout(modelFail,60000)
      await this.tracker.start()
      if(this.serial!==serial)return
      clearTimeout(this.timer);this.latest=performance.now();this.lastSample=-1e5;this.lastTime=-1
      ok()
    }catch(e){
      if(this.serial!==serial)return
      this.stop();fail(modelStage?new Error('model'):e)
    }
  }
  draw(p){
    const c=this.overlay,ctx=this.pen
    const w=this.video.videoWidth,h=this.video.videoHeight
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    ctx.clearRect(0,0,w,h)
    if(!p)return
    const k=Math.max(1,Math.min(w,h)/220)
    ctx.lineCap='round'
    ctx.beginPath()
    for(const [a,b] of links){
      if(!seenPoint(p[a])||!seenPoint(p[b]))continue
      ctx.moveTo(p[a].x*w,p[a].y*h);ctx.lineTo(p[b].x*w,p[b].y*h)
    }
    ctx.lineWidth=3.7*k;ctx.strokeStyle='#052751aa';ctx.stroke()
    ctx.lineWidth=1.85*k;ctx.strokeStyle=this.motion.frame?.body?'#3bffbd':'#ffdc43';ctx.stroke()
    for(const i of [11,12,13,14,15,16,23,24,25,26,27,28]){
      if(!seenPoint(p[i]))continue
      ctx.beginPath();ctx.arc(p[i].x*w,p[i].y*h,2.35*k,0,Math.PI*2)
      ctx.fillStyle='white';ctx.fill();ctx.lineWidth=.85*k;ctx.strokeStyle='#183252';ctx.stroke()
    }
  }
  tick(time){
    const v=this.video,engine=this.tracker
    if(!engine?.ready||engine.busy||v.readyState<2||time-this.lastSample<(engine.thread?54:89)||this.lastTime===v.currentTime)return
    this.lastTime=v.currentTime;this.lastSample=time
    engine.send(v,time)
  }
  stop(){
    this.serial++;clearTimeout(this.timer)
    this.tracker?.close();this.tracker=null
    this.input?.getTracks().forEach(t=>t.stop())
    this.input=null;this.video.srcObject=null;this.motion.reset()
    this.pen.clearRect(0,0,this.overlay.width,this.overlay.height)
  }
}
