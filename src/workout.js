// Exercises are keyed independently of language and camera mode.
export const drills=['run','squat','punch','lean','knees','jack','turn','reach','step','dance']
const substitute={squat:'reach',knees:'punch',step:'lean'}
export function route(mode,choice,seconds){
  if(mode==='free')return []
  const plan=[]
  function add(key,length){
    const start=plan.at(-1)?.end||0
    plan.push({key,start,end:start+length})
  }
  if(mode==='quick'){
    if(choice!=='dance')add(choice,seconds)
    else{
      const beats=['reach','lean','punch','step','turn','jack']
      for(let i=0;i<seconds/10;i++)add(beats[i%beats.length],10)
    }
  }else{
    // A five-minute lap follows the 60/30/30/60/30/30/30/30 routine.
    const laps=Math.max(1,Math.round(seconds/300)),unit=seconds/(10*laps)
    for(let i=0;i<laps;i++){
      add('run',2*unit)
      add('squat',unit)
      add('punch',unit)
      if(seconds===300)add('run',2*unit)
      else{add(i%2?'step':'run',unit);add('turn',unit)}
      for(const key of ['lean','knees','jack',i===laps-1?'walk':'reach'])add(key,unit)
    }
  }
  plan.at(-1).end=seconds
  return plan
}

// A rep requires a new edge or a complete out-and-back cycle. The
// detector receives each pose only once, regardless of render rate.
export class Reps{
  constructor(){this.clear()}
  clear(){
    this.phase='ready';this.last=-1e5;this.previous=-1e5
    this.side=0;this.candidate=0;this.armed=false
  }
  sample(key,m,time){
    const f=m.frame,b=m.base,t=m.lastFrame
    if(!f?.body||!b||!m.current(time)){this.clear();return false}
    if(t===this.previous)return false
    if(t-this.previous>450)this.clear()
    this.previous=t
    const unit=b.size
    const drop=(b.hip-f.hip)/unit
    const lean=f.rig.lean-b.lean
    if(key==='jack'){
      if(this.jacks==null)this.jacks=m.jacks
      const hit=m.jacks>this.jacks
      this.jacks=m.jacks
      return hit
    }
    if(key==='squat'||key==='reach'){
      const squat=key==='squat'
      if(squat&&(!f.knees||f.open)){this.phase='ready';this.armed=false;this.candidate=0;return false}
      const bent=squat&&f.rig.limb.every(l=>l.thigh&&l.thigh[1]>-.68)
      const out=squat?drop>.20&&bent:f.open
      const back=squat?drop<.115&&f.rig.limb.every(l=>l.thigh&&l.thigh[1]<-.58):f.lowered.every(Boolean)
      if(back){
        const hit=this.phase==='return'&&t-this.downAt>=115
        this.phase='ready';this.armed=true;this.candidate=0
        if(hit&&t-this.last>420){this.last=t;return true}
      }else if(out&&this.armed){
        if(!this.candidate)this.candidate=t
        if(t-this.candidate>=55){
          this.phase='return';this.armed=false;this.downAt=this.candidate
        }
      }else this.candidate=0
      return false
    }
    let value=0,limit=1
    if(key==='punch'){
      const arms=f.punch
      if(arms[0]&&arms[1])return false
      value=arms[0]?-1:arms[1]?1:0
    }else if(key==='knees'){
      if(!f.knees)return false
      value=f.high[0]!==f.high[1]&&Math.abs(f.knee)>.18?(f.high[0]?-1:1):0
    }else if(key==='lean'){value=-lean;limit=.165}
    else if(key==='step'){
      if(!f.knees)return false
      value=(f.center-b.center)/unit;limit=.32
    }else if(key==='turn'){
      // Compare shoulder rotation with pelvis rotation to reject side steps.
      value=f.rotation-b.rotation;limit=.245
      if(Math.abs(lean)>.25)return false
    }else return false
    const direction=Math.sign(value)
    if(Math.abs(value)<limit*.5)this.armed=true
    if(Math.abs(value)<limit||direction===this.side||(!this.armed&&!this.side)){
      this.candidate=0
      return false
    }
    if(this.candidate!==direction){this.candidate=direction;this.since=t}
    if(t-this.since<(key==='punch'?0:48)||t-this.last<(key==='punch'?225:315))return false
    this.last=t;this.side=direction;this.candidate=0;this.armed=false
    return true
  }
}

export class Workout{
  constructor(mode,choice,goal){
    // Quick Exercise follows the chosen drill (or the planned Dance sequence).
    // Only Adventure can substitute an exercise when the knees leave view.
    this.adaptive=mode==='adventure'
    this.plan=route(mode,choice,goal)
    this.index=-1;this.counts={};this.total=0;this.key='';this.detector=new Reps()
    this.steps=0;this.totalSteps=0;this.flash=0;this.lastTap=-1e5
  }
  get stage(){return this.plan[this.index]}
  get running(){return this.key==='run'||this.key==='walk'}
  get fallback(){return this.stage.key!==this.key}
  get next(){return this.plan[this.index+1]}
  get needsKnees(){return !!substitute[this.key]}
  resolve(key){return this.adaptive&&this.upper&&substitute[key]||key}
  resetMotion(m){
    this.detector=new Reps()
    this.detector.jacks=m.jacks
    this.lastTap=-1e5
    this.steps=0
  }
  select(elapsed,m,trial,now,force=false){
    let index=Math.max(0,this.index)
    while(index<this.plan.length-1&&elapsed>=this.plan[index].end-1e-6)index++
    const seen=this.adaptive&&!trial&&m.current(now)&&m.frame?.body
    if(seen){
      const upper=!m.frame.knees
      if(this.upper==null||force)this.upper=upper
      if(this.wantUpper!==upper){this.wantUpper=upper;this.since=now}
      if(now-this.since>1200)this.upper=upper
    }else this.since=now
    const key=this.resolve(this.plan[index].key)
    if(!force&&index===this.index&&key===this.key)return false
    if(index!==this.index)this.stageCount=0
    this.index=index;this.key=key
    this.resetMotion(m)
    this.flash=0;this.tick=0
    return true
  }
  score(run,m,now,tap){
    let hit=false
    if(this.running){
      if(run.speed){
        this.steps+=run.phase-this.oldPhase
        const steps=Math.floor(this.steps/Math.PI)
        if(steps){this.steps-=steps*Math.PI;this.stageCount+=steps;this.totalSteps+=steps}
      }
      return false
    }
    if(run.trial){
      if(tap>this.lastTap&&tap>=0&&tap-this.lastTap>=320){this.lastTap=tap;hit=true}
    }else hit=this.detector.sample(this.key,m,now)
    if(!hit)return false
    this.stageCount++;this.total++
    this.counts[this.key]=(this.counts[this.key]||0)+1
    this.flash=now+460
    run.exerciseStars+=2;run.reward=2;run.spark=1
    return true
  }
}
