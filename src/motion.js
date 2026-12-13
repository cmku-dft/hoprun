import {PoseTracker} from './tracker.js'

// All classification thresholds are in torso lengths and milliseconds, so the
// same gesture works at different camera distances. Landmarks are never saved.
const bound=(n,a,b)=>Math.max(a,Math.min(b,n))
const mean=(a,b)=>(a+b)*.5
const angle2=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x)
const links=[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[15,19],[15,17],[12,14],[14,16],[16,20],[16,18],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]]
const seenPoint=(v,min=.44,presence=.45)=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>0&&v.x<1&&v.y>0&&v.y<1&&(v.visibility??1)>=min&&(v.presence??1)>=presence
function poseData(raw,world,ratio){
  if(!raw||raw.length<33||![11,12,23,24].every(i=>seenPoint(raw[i],.48)))return null
  // The preview is mirrored. +X points to the viewer's right, +Y up, +Z forward.
  const p=raw.map((v,i)=>({x:(.5-v.x)*ratio,y:-v.y,z:-(v.z||0)*ratio,
    seen:(i===25||i===26)?seenPoint(v,.32,.32):seenPoint(v),world:world?.[i]}))
  const hip=mean(p[23].y,p[24].y),center=mean(p[23].x,p[24].x)
  const shoulder=mean(p[11].y,p[12].y),size=shoulder-hip
  if(size<.091||size>.69||Math.abs(center)>ratio*.42)return null
  const has=(...idx)=>idx.every(i=>p[i].seen)
  const knees=has(25,26)
  const feet=has(27,28)&&Math.max(raw[27].y,raw[28].y)<.987
  const wrists=has(15,16)
  const frontFacing=Math.abs(p[12].x-p[11].x)>.24*size&&p[12].x>p[11].x
  const body=has(0)&&frontFacing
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
    const thigh=dir(23+i,25+i),foot=dir(29+i,31+i,.8)
    // Estimate knee flexion from the thigh only for rendering an unseen shin.
    let shin=dir(25+i,27+i)
    if(!shin&&thigh)shin=[thigh[0]*.4,-.83,-bound((thigh[1]+.83)*1.65,0,.79)]
    if(thigh&&thigh[1]>-.61)thigh[2]=Math.max(.18,thigh[2])
    if(foot)foot[2]=Math.max(.15,foot[2])
    return {arm,elbow,palm,thigh,shin,foot}
  })
  const legGap=feet?Math.abs(p[27].x-p[28].x)/size:knees?Math.abs(p[25].x-p[26].x)/size:0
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
  const knee=knees?((p[25].y-p[23].y)-(p[26].y-p[24].y))/size:0
  const kneeHeight=(p[25].y-p[26].y)/size
  const ankle=feet?(p[27].y-p[28].y)/size:0
  const wrist=((p[15].y-p[11].y)-(p[16].y-p[12].y))/size
  const fore=((p[15].z-p[11].z)-(p[16].z-p[12].z))/size
  const arm=wrists?wrist+.37*bound(fore,-1.5,1.5):null
  const height=mean(hip,shoulder)
  const ground=feet?Math.min(p[27].y,p[28].y):null
  const legsApart=legGap>(feet?Math.max(.91,1.36*s/size):Math.max(.64,.93*s/size))
  const rotation=Math.atan2(p[11].z-p[12].z,s)-Math.atan2(p[23].z-p[24].z,Math.max(.04,p[24].x-p[23].x))
  const raised=[],lowered=[],reach=[],kneeUp=[],punch=[]
  for(let i=0;i<2;i++){
    const w=p[15+i],e=p[13+i],sh=p[11+i],k=p[25+i],h=p[23+i]
    const wristY=(w.y-sh.y)/size,elbowY=(e.y-sh.y)/size
    const outside=(i?1:-1)*(w.x-sh.x)/size
    const elbowOut=(i?1:-1)*(e.x-sh.x)/size
    // Elbows remain useful even if hands travel past the top or sides.
    raised[i]=(w.seen&&wristY>.12)||(e.seen&&elbowY>.018)||
      (!w.seen&&e.seen&&elbowY>-.12&&elbowOut>.27)
    lowered[i]=!raised[i]&&((w.seen&&wristY<-.47)||(e.seen&&elbowY<-.365))
    // Screen sides match the mirrored preview. Ignore ordinary low arm swings.
    const push=w.seen&&e.seen&&wristY>-.31&&elbowY>-.30&&(w.z-sh.z)/size>.56
    punch[i]=!!(push||(w.seen&&outside>.44&&wristY>-.48&&wristY<.44)||
      (!w.seen&&e.seen&&elbowOut>.33&&Math.abs(elbowY)<.24))
    reach[i]=!!(push||raised[i]||(w.seen&&outside>.48&&wristY>-.56)||
      (e.seen&&elbowOut>.34&&elbowY>-.24))
    const ankleLift=feet?(p[27+i].y-p[28-i].y)/size:0
    kneeUp[i]=!!(k.seen&&((k.y-h.y)/size>-.29||((k.y-h.y)/size>-.59&&ankleLift>.62)))
  }
  rig.hands=[0,1].map(i=>{
    const w=p[15+i]
    return w.seen?{x:(w.x-center)/size,y:(w.y-shoulder)/size}:null
  })
  rig.reach=reach;rig.kneeUp=kneeUp
  const closed=lowered.every(Boolean)&&(!knees||!legsApart)
  const open=raised.every(Boolean)
  const spreadLegs=legsApart||(knees&&Math.abs(p[25].x-p[26].x)/size>.60)
  // Relaxed stance, with no requirement on foot spacing or wrist position.
  const aligned=body&&!high.every(Boolean)
  return {body,frontFacing,knees,feet,size,rig,up,high,center,shoulder,hip,height,ground,ankle,knee,kneeHeight,arm,open,closed,legsApart,aligned,spreadLegs,raised,lowered,reach,kneeUp,punch,rotation}
}

export class Motion {
  constructor(){this.reset()}
  reset(){
    this.lastFrame=-1e5;this.lastBody=-1e5;this.frame=null;this.deadband=.03
    this.base=null;this.still=[];this.ready=false;this.level=0;this.rig=null
    this.jacks=0;this.action='find';this.pace=0
    this.clearSteps()
  }
  clearStride(){
    this.samples=[];this.steps=[]
    this.turns=[];this.extreme=null;this.direction=0
    this.lastRun=-1e5
  }
  beginRun(){
    this.clearSteps()
    const f=this.frame
    if(!f?.body)return
    // Use the resting stance seen in the countdown, but not its scores.
    if(f.lowered.every(Boolean)){
      this.closedAt=this.lastFrame
      this.jackFrames.push({time:this.lastFrame,hip:f.hip,height:f.height,wide:f.spreadLegs})
    }
    this.wasReaching=f.reach.slice()
    this.wasKicking=f.kneeUp.slice()
  }
  clearSteps(){
    this.clearStride()
    this.closedAt=-1e5;this.openAt=0;this.lastJack=-1e5
    this.jackFrames=[];this.upAt=[-1e5,-1e5];this.downAt=[-1e5,-1e5]
    this.gestures=[null,null];this.wasReaching=[false,false];this.wasKicking=[false,false]
  }
  scan({points,world,ratio,time}){
    const f=poseData(points,world,ratio)
    if(time-this.lastBody>520){
      this.clearSteps()
      if(!this.ready)this.still=[]
    }
    this.lastFrame=time;this.frame=f
    this.rig=f?.rig||null
    if(!f?.body){
      this.level=0
      this.action=!f?'find':!f.frontFacing?'face':'head'
      return
    }
    this.lastBody=time
    if(!this.ready){
      const first=this.still[0]
      if(!f.aligned||(first&&Math.abs(first.height-f.height)>.19*f.size))this.still=[]
      if(f.aligned)this.still.push({time,height:f.height,size:f.size,bend:f.rig.bend,hip:f.hip,center:f.center,lean:f.rig.lean,rotation:f.rotation})
      const duration=this.still.length?time-this.still[0].time:0
      this.level=Math.min(1,duration/480)
      this.action=f.aligned?'steady':'neutral'
      if(duration<480||this.still.length<3)return
      const avg=k=>this.still.reduce((n,x)=>n+x[k],0)/this.still.length
      this.base={ground:f.ground,height:avg('height'),size:avg('size'),bend:avg('bend')}
      for(const k of ['hip','center','lean','rotation'])this.base[k]=avg(k)
      // Estimate resting noise in torso units, with a cap for players
      // who are already moving during the short calibration.
      const noise=Math.sqrt(this.still.reduce((n,x)=>n+(x.height-this.base.height)**2,0)/this.still.length)
      this.deadband=bound(3*noise/this.base.size,.021,.036)
      this.ready=true;this.still=[];this.action='ready'
    }
    f.rig.bend=bound(f.rig.bend-(this.base.bend||0),-.18,.33)
    const unit=mean(this.base.size,f.size)
    const rise=(f.height-this.base.height)/unit
    if(f.feet&&this.base.ground==null)this.base.ground=f.ground
    // With cropped legs use a larger torso rise for a jack instead of unseen feet.
    const air=f.feet?(f.ground-this.base.ground)/unit:rise
    if((f.closed||(!f.knees&&!f.up.some(Boolean)))&&Math.abs(f.ankle)<.12&&Math.abs(f.knee)<.14){
      if(f.feet)this.base.ground+=.052*(f.ground-this.base.ground)
      for(const k of ['height','size'])this.base[k]+=.052*(f[k]-this.base[k])
    }
    f.rig.lift=bound(Math.min(rise,air)*1.35,0,.73)
    const inFlight=f.feet?rise>.064&&air>.065:rise>.095
    const jack=this.jumpingJack(f,time,unit)
    const both=f.open
    const armsWide=f.rig.limb.every(l=>l.arm&&l.arm[1]>-.14&&Math.abs(l.arm[0])>.23)
    const spread=both||armsWide||this.openAt||(f.legsApart&&f.up.some(Boolean))||f.high.every(Boolean)
    for(let i=0;i<2;i++){
      const hand=f.reach[i]&&!this.wasReaching[i]
      const leg=f.kneeUp[i]&&!this.wasKicking[i]&&!f.kneeUp[1-i]
      if(!spread&&!jack&&!f.reach[1-i]&&(hand||leg)){
        this.gestures[i]={time,kind:hand?'hand':'leg'}
      }
      this.wasReaching[i]=f.reach[i];this.wasKicking[i]=f.kneeUp[i]
    }
    f.rig.spread=!!(spread||jack)
    if(spread||jack){
      this.gestures=[null,null]
      this.clearStride()
    }else{
      this.bouncing(f,time,unit)
      if(f.knees)this.running(f,time,unit)
    }
    const active=this.velocity(time)>0
    // Bouncing with both feet planted should still produce a visible stride.
    const recentSteps=this.steps.length>=2&&time-this.steps.at(-1).time<870
    f.rig.autoStride=active&&(!f.knees||(!recentSteps&&!f.high.some(Boolean)))
    const kneeLift=f.high[0]!==f.high[1]||Math.abs(f.knee)>.27
    const raised=f.up.some(Boolean)
    const reach=f.rig.limb.every(l=>l.arm&&Math.abs(l.arm[0])>.32&&Math.abs(l.arm[1])<.32)
    this.action=jack?'jack':this.openAt?'lower':f.open?'star':active?'running':both?'hands':raised?'hand':kneeLift?'knee':inFlight?'jump':reach?'stretch':Math.abs(f.rig.lean)>.18?'lean':(this.steps.length||this.turns.length)?'swing':'ready'
    this.level=active?Math.min(1,this.pace/3.7):Math.min(1,Math.max(Math.abs(f.knee),Math.abs(f.arm??0),Math.abs(rise)*3))
  }
  jumpingJack(f,time,unit){
    // A jack is one down-up-down cycle. The left and right sides may be
    // sampled in different frames, and the jump can precede the raised arms.
    for(let i=0;i<2;i++){
      if(f.raised[i]){this.upAt[i]=time;this.downAt[i]=-1e5}
      if(f.lowered[i]){this.downAt[i]=time;this.upAt[i]=-1e5}
    }
    const high=this.upAt.every(t=>time-t<240)
    const low=this.downAt.every(t=>time-t<260)
    this.jackFrames.push({time,hip:f.hip,height:f.height,wide:f.spreadLegs})
    const start=this.openAt?this.openAt-680:time-680
    this.jackFrames=this.jackFrames.filter(x=>x.time>=start)
    if(this.openAt&&time-this.openAt>2700){this.openAt=0;this.closedAt=-1e5}
    if(high&&!this.openAt&&time-this.closedAt<2200)this.openAt=time
    if(!low)return false
    this.closedAt=time
    if(!this.openAt)return false
    const duration=time-this.openAt
    this.openAt=0
    const frames=this.jackFrames
    this.jackFrames=[frames.at(-1)]
    if(duration<90||time-this.lastJack<350)return false
    const range=key=>{
      const values=frames.map(x=>x[key])
      return (Math.max(...values)-Math.min(...values))/unit
    }
    const wide=frames.some(x=>x.wide)
    if(range('hip')<(wide ? .019 : .044)||range('height')<(wide ? .026 : .061))return false
    this.jacks++;this.lastJack=time
    return true
  }
  bouncing(f,time,unit){
    // Track alternating rises and falls of the torso. Require both the
    // shoulders and hips to move together, including when legs are cropped.
    const now={time,height:f.height,hip:f.hip,shoulder:f.shoulder,center:f.center}
    const prev=this.extreme
    if(!prev||time-prev.time>610){
      this.extreme=now;this.direction=0;this.turns=[]
      return
    }
    const dy=(now.height-prev.height)/unit
    const dir=Math.sign(dy)
    if(dir===this.direction&&dir!==0){this.extreme=now;return}
    if(Math.abs(dy)<this.deadband)return
    if(dir*(now.hip-prev.hip)<.015*unit||dir*(now.shoulder-prev.shoulder)<.015*unit)return
    this.extreme=now;this.direction=dir
    const dt=time-(this.turns.at(-1)??-1e5)
    if(dt>495||dt<76)this.turns=[]
    if(Math.abs(dy)>.39||Math.abs(now.center-prev.center)>Math.abs(dy)*unit*2.25){
      this.turns=[]
      return
    }
    this.turns.push(time)
    while(this.turns.length>9||time-this.turns[0]>1650)this.turns.shift()
    if(this.turns.length<4)return
    // Match peaks to peaks and troughs to troughs. Use the longest
    // available whole cycles so one late sample has little influence.
    const count=this.turns.length-1
    const start=count>3?count%2:0
    const period=2*(time-this.turns[start])/(count-start)
    if(period<228||period>850)return
    this.pace=1000/period
    this.lastRun=time
  }
  running(f,time,unit){
    // Fallback for light steps with little vertical movement.
    const side=Math.sign(f.knee)
    const foot=side*f.ankle>.055
    const lift=Math.abs(f.knee)
    const step=(lift>.036&&side*f.kneeHeight>.023)||(foot&&lift>.022)
    this.samples.push({time,arm:f.arm,body:f.height})
    this.samples=this.samples.filter(x=>time-x.time<1900)
    let prev=this.steps.at(-1)
    if(prev&&time-prev.time>880){this.steps=[];prev=null}
    if(step){
      if(prev?.side===side){
        prev.lift=Math.max(prev.lift,lift)
        prev.foot||=foot
      }else if(!prev||time-prev.time>=145){
        this.steps.push({time,side,lift,foot})
        if(this.steps.length>4)this.steps.shift()
      }
    }
    if(this.steps.length<2)return
    const last=this.steps.at(-1)
    if(last.time<=this.lastRun||time-last.time>340)return
    if(this.turns.length>=4&&time-this.turns.at(-1)<330&&this.lastRun===this.turns.at(-1))return
    const interval=(last.time-this.steps[0].time)/(this.steps.length-1)
    if(interval<175||interval>820)return
    const recent=this.samples.filter(v=>v.time>=this.steps[0].time-115)
    const range=values=>values.length?Math.max(...values)-Math.min(...values):0
    const bounce=range(recent.map(v=>v.body))>.024*unit
    const swing=range(recent.map(v=>v.arm).filter(Number.isFinite))>.13
    const pair=this.steps.slice(-2)
    const clear=pair.every(x=>x.lift>.064)
    const feet=pair.every(x=>x.foot)
    // Two steps with a supporting cue start the run. Without supporting
    // cues, three distinct alternating knee lifts are sufficient.
    if(feet||((swing||bounce)&&(clear||this.steps.length>=3))||
       (this.steps.length>=3&&this.steps.every(x=>x.lift>.064))){
      this.pace=1000/interval
      this.lastRun=last.time
    }
  }
  current(now){return now-this.lastFrame<520}
  velocity(now){
    if(!this.ready||!this.frame?.body||!this.current(now)||!this.pace||now-this.lastRun>bound(1620/this.pace,600,950))return 0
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
    const visible=i=>(i===25||i===26)?seenPoint(p[i],.32,.32):seenPoint(p[i])
    const k=Math.max(1,Math.min(w,h)/220)
    ctx.lineCap='round'
    ctx.beginPath()
    for(const [a,b] of links){
      if(!visible(a)||!visible(b))continue
      ctx.moveTo(p[a].x*w,p[a].y*h);ctx.lineTo(p[b].x*w,p[b].y*h)
    }
    ctx.lineWidth=3.7*k;ctx.strokeStyle='#052751aa';ctx.stroke()
    ctx.lineWidth=1.85*k;ctx.strokeStyle=this.motion.frame?.body?'#3bffbd':'#ffdc43';ctx.stroke()
    for(const i of [11,12,13,14,15,16,23,24,25,26,27,28]){
      if(!visible(i))continue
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
