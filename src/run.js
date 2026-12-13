export class Run {
  constructor(goal,trial){
    this.goal=goal;this.trial=trial
    this.elapsed=0;this.active=0;this.completed=false;this.distance=0;this.stars=0;this.phase=0;this.speed=0;this.spark=0
    this.reward=0;this.extra=0
    this.item=null;this.nextItem=2.5;this.itemIndex=0;this.hits=0;this.exerciseStars=0;this.itemStars=0;this.combo=0;this.bestCombo=0
    this.resetPace()
  }
  resetPace(){
    this.speed=0;this.cadence=0;this.zone='idle';this.charge=0;this.turbo=false;this.gap=0;this.dip=0
  }
  updateCharge(step,sprint){
    // Save progress across a brief dip. Only actual Sprint time charges
    // the meter, and slower frames always use the normal reward and speed.
    if(sprint){
      this.dip=0
      this.charge=Math.min(5,this.charge+step)
    }else if(this.charge){
      this.dip+=step
      if(this.dip>.6+1e-6){this.dip=0;this.charge=0}
    }
    this.turbo=sprint&&this.charge>=5-1e-6
  }
  update(dt,speed,spm,trackingGap=false,walk=false){
    if(this.completed)return false
    // Round time follows the full foreground frame interval, including
    // idle poses and camera gaps. Only movement uses a capped time step.
    const remaining=this.goal-this.elapsed
    this.elapsed+=Math.min(dt,remaining)
    this.completed=this.elapsed>=this.goal-1e-6
    if(this.completed)this.elapsed=this.goal
    const step=Math.min(dt,remaining,.25)
    this.spark=Math.max(0,this.spark-2.22*dt)
    // A dropped camera sample freezes the streak but never adds distance,
    // active time or charge. A true stop, pause or longer loss clears it.
    if(!speed&&trackingGap&&!this.trial&&this.cadence&&this.gap+dt<=.36){
      this.gap+=dt;this.speed=0
      return false
    }
    this.gap=0
    if(!speed){this.resetPace();return false}
    const target=spm??(speed-.66)*60/.97
    // Smooth frame-to-frame cadence fluctuations. The lower exit threshold
    // avoids flickering levels as a steady runner crosses a boundary.
    this.cadence=this.cadence?target+(this.cadence-target)*Math.exp(-step/(this.trial?.36:.54)):target
    const sprint=this.cadence>=(this.charge>0?158:165)
    const run=this.cadence>=(this.zone==='run'?115:120)
    this.zone=sprint?'sprint':run?'run':'jog'
    const before=this.charge
    this.updateCharge(step,sprint)
    if(this.turbo)this.zone='turbo'
    const base=spm==null?speed:Math.min(4.48,Math.max(1.85,.66+this.cadence*.97/60))
    this.speed=base*(this.turbo?1.35:1)
    if(!walk)this.active+=step
    this.phase+=step*(this.trial||spm==null?this.speed*3.18:this.cadence*Math.PI/60)
    // Split the crossing frame so stars passed before five seconds stay single.
    const normal=this.turbo?Math.min(step,Math.max(0,5-before)):step
    const boundary=this.distance+normal*base
    this.distance=boundary+(step-normal)*this.speed
    const n=Math.floor(this.distance/7)
    this.reward=0
    while(this.stars<n){
      const index=++this.stars
      const value=index%10===0?5:1
      const doubled=this.turbo&&index*7>=boundary-1e-6
      if(doubled)this.extra+=value
      this.reward+=value*(doubled?2:1)
    }
    if(this.reward)this.spark=1
    return this.reward>0
  }
  cancelItem(){
    this.combo=0
    if(this.item)this.nextItem=this.active+2.4
    this.item=null
  }
  updateItem(now,motion){
    if(this.completed){this.cancelItem();return 0}
    if(!this.item&&this.speed&&this.active>=this.nextItem){
      const index=this.itemIndex++
      const kind=['rock','gem','bird'][index%3]
      const side=[1,0,1,0,1,0,0,1][index%8]
      this.item={kind,side,start:now,life:5200,hit:0,award:0}
    }
    const item=this.item
    if(!item)return 0
    if(item.hit){
      if(now-item.hit>810)this.item=null
      return 0
    }
    if(now-item.start>=item.life){
      this.combo=0;this.item=null;this.nextItem=this.active+3
      return 0
    }
    if(!this.trial&&motion?.frame?.body&&motion.current(now)&&!motion.openAt){
      const g=motion.gestures[item.side]
      if(g&&g.time>=item.start&&now-g.time<350)return this.collect(now)
    }
    return 0
  }
  collect(now){
    const item=this.item
    if(!item||item.hit||this.completed||now-item.start>=item.life)return 0
    const amount=({rock:3,gem:4,bird:5})[item.kind]*(this.turbo?2:1)
    item.hit=now;item.award=amount
    this.hits++;this.itemStars+=amount
    this.bestCombo=Math.max(this.bestCombo,++this.combo)
    this.nextItem=this.active+4.5
    return amount
  }
  get total(){return this.stars+4*Math.floor(this.stars/10)+this.extra+this.itemStars+this.exerciseStars}
}
// NCCOR Youth Compendium 15100X, smoothed METy. Gross energy, not active calories.
// The formula and reference population are documented in README.md.
export function kcal(seconds,band,sex,weight){
  const m=[4.8,5.9,6.8,7.7][band]
  if(!m||!['m','f'].includes(sex)||!Number.isFinite(weight)||weight<=0||weight>300)return null
  const [a,b]=sex==='m'?(band===0?[22.706,504.3]:[17.686,658.2]):(band===0?[20.315,485.9]:[13.384,692.6])
  return ((a*weight+b)/1440*m*seconds/60).toFixed(1)
}
