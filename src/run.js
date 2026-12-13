export class Run {
  constructor(goal,trial){
    this.goal=goal;this.trial=trial
    this.active=0;this.distance=0;this.stars=0;this.phase=0;this.speed=0;this.spark=0
    this.reward=0
  }
  update(dt,speed){
    this.spark=Math.max(0,this.spark-2.22*dt)
    this.speed=speed
    if(!speed||this.completed)return false
    const step=Math.min(this.goal-this.active,dt)
    this.active+=step
    this.phase+=speed*step*3.18
    this.distance+=speed*step
    this.completed=this.active>=this.goal-1e-6
    if(this.completed)this.active=this.goal
    let n=Math.floor(this.distance/7)
    if(n>this.stars){
      this.stars=n;this.spark=1;this.reward=n%10===0?5:1
      return true
    }
    return false
  }
  get total(){return this.stars+4*Math.floor(this.stars/10)}
}
// NCCOR Youth Compendium 15100X, smoothed METy. Gross energy, not active calories.
// The formula and reference population are documented in README.md.
export function kcal(seconds,band,sex,weight){
  const m=[4.8,5.9,6.8,7.7][band]
  if(!m||!['m','f'].includes(sex)||!Number.isFinite(weight)||weight<=0||weight>300)return null
  const [a,b]=sex==='m'?(band===0?[22.706,504.3]:[17.686,658.2]):(band===0?[20.315,485.9]:[13.384,692.6])
  return ((a*weight+b)/1440*m*seconds/60).toFixed(1)
}
