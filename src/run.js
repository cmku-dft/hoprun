export class Run {
  constructor(goal,trial){
    this.goal=goal;this.trial=trial
    this.active=0;this.distance=0;this.stars=0;this.phase=0;this.speed=0;this.spark=0
    this.reward=0;this.extra=0
    this.resetPace()
  }
  resetPace(){
    this.speed=0;this.cadence=0;this.zone='idle';this.charge=0;this.turbo=false;this.gap=0
  }
  update(dt,speed,spm,trackingGap=false){
    this.spark=Math.max(0,this.spark-2.22*dt)
    // A dropped camera sample freezes the streak but never adds distance,
    // active time or charge. A true stop, pause or longer loss clears it.
    if(!speed&&trackingGap&&!this.trial&&this.cadence&&this.gap+dt<=.36){
      this.gap+=dt;this.speed=0
      return false
    }
    this.gap=0
    if(!speed||this.completed){this.resetPace();return false}
    const step=Math.min(this.goal-this.active,dt)
    const target=spm??(speed-.66)*60/.97
    // Smooth frame-to-frame cadence fluctuations. The lower exit threshold
    // avoids flickering levels as a steady runner crosses a boundary.
    this.cadence=this.cadence?target+(this.cadence-target)*Math.exp(-step/.36):target
    const sprint=this.cadence>=(this.charge>0?158:165)
    const run=this.cadence>=(this.zone==='run'?115:120)
    this.zone=sprint?'sprint':run?'run':'jog'
    const before=this.charge
    this.charge=sprint?Math.min(5,before+step):0
    this.turbo=this.charge>=5-1e-6
    if(this.turbo)this.zone='turbo'
    const base=spm==null?speed:Math.min(4.48,Math.max(1.85,.66+this.cadence*.97/60))
    this.speed=base*(this.turbo?1.35:1)
    this.active+=step
    this.phase+=this.speed*step*3.18
    // Split the crossing frame so stars passed before five seconds stay single.
    const normal=this.turbo?Math.min(step,Math.max(0,5-before)):step
    const boundary=this.distance+normal*base
    this.distance=boundary+(step-normal)*this.speed
    this.completed=this.active>=this.goal-1e-6
    if(this.completed)this.active=this.goal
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
  get total(){return this.stars+4*Math.floor(this.stars/10)+this.extra}
}
// NCCOR Youth Compendium 15100X, smoothed METy. Gross energy, not active calories.
// The formula and reference population are documented in README.md.
export function kcal(seconds,band,sex,weight){
  const m=[4.8,5.9,6.8,7.7][band]
  if(!m||!['m','f'].includes(sex)||!Number.isFinite(weight)||weight<=0||weight>300)return null
  const [a,b]=sex==='m'?(band===0?[22.706,504.3]:[17.686,658.2]):(band===0?[20.315,485.9]:[13.384,692.6])
  return ((a*weight+b)/1440*m*seconds/60).toFixed(1)
}
