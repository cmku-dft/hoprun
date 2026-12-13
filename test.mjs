import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from './src/motion.js'
import {Run,kcal} from './src/run.js'
test('the round ends on elapsed time while only movement earns stars',()=>{
  const run=new Run(60,false)
  for(let i=0;i<120;i++){run.update(.25,3);run.update(.25,0)}
  assert.equal(run.active,30)
  assert.equal(run.total,16)
  for(let i=0;i<125;i++)run.update(.25,3)
  assert.equal(run.elapsed,60)
  assert.equal(run.active,30)
  assert.equal(run.completed,true)
  assert.equal(run.total,16)
})
test('energy uses the selected age band and rejects incomplete input',()=>{
  assert.equal(kcal(180,0,'m',25),'10.7')
  assert.equal(kcal(60,1,'',20),null)
  assert.equal(kcal(60,4,'m',35),null)
})
// Generated landmark sequences, independent of camera, network, or private data.
function person(time,pose={}){
  let {stride=0,swing=0,bounce=0,jack=0,hand=0,side=0,missing=-1}=pose
  const p=Array.from({length:33},()=>({x:.5,y:.145-bounce,z:0,visibility:1}))
  for(let i=0;i<2;i++){
    const s=i?-1:1,up=Math.max(0,s*stride),arm=Math.max(jack,hand&&!i?1:0)
    const set=(j,x,y,z=0)=>{p[j+i]={x:.5+s*x+side,y:y-bounce,z,visibility:missing===j+i?.1:1}}
    set(7,.04,.147)
    set(11,.083,.257)
    set(13,.13+arm*.114,.399-arm*.183,-s*swing*.046)
    set(15,.127+arm*.05,.555+.105*s*swing-arm*.46,.13*s*swing)
    set(19,.132+arm*.041,.579+.105*s*swing-arm*.52,.135*s*swing)
    set(23,.053,.493)
    set(25,.055+jack*.077,.696-up*.082,-up*.132)
    set(27,.056+jack*.134,.905-up*.098,-up*.058)
    set(29,.058+jack*.136,.92-up*.098,-up*.058)
    set(31,.067+jack*.148,.934-up*.098,-up*.058-.087)
  }
  if(missing>=0)p[missing].visibility=.1
  return {points:p,ratio:1,time}
}
function calibrated(){
  const m=new Motion()
  for(let i=0;i<=15;i++)m.scan(person(i*70))
  assert(m.ready)
  return m
}
function exercise(mode,fps=14){
  const m=calibrated()
  let good=0
  for(let i=0;i<fps*5;i++){
    const phase=Math.PI*(mode==='march'?1.3:2.77)*i/fps
    const stride=Math.sin(phase)
    const pose={stride,swing:stride,bounce:.026*Math.abs(stride)}
    if(mode==='wave'){pose.stride=0;pose.bounce=0}
    if(mode==='sway'){pose.stride=0;pose.side=.071*stride;pose.bounce=0}
    if(mode==='legs')pose.swing=0
    if(mode==='same')pose.swing=-stride
    if(mode==='no bounce')pose.bounce=0
    if(mode==='missing')pose.missing=26
    if(mode==='one leg'){pose.stride=Math.max(0,stride);pose.bounce=0}
    const t=1100+i*1000/fps
    m.scan(person(t,pose))
    if(m.velocity(t))good++
  }
  assert.equal(m.velocity(7000),0)
  return good/(5*fps)
}
test('coordinate opposing arm swings, vertical bounce and steps at varied frame rates',()=>{
  for(const fps of [8,12,15,18])assert.ok(exercise('run',fps)>.67)
})
test('easy steps count with relaxed arms, small bounces or intermittent leg tracking',()=>{
  for(const mode of ['legs','same','no bounce','missing','march'])assert.ok(exercise(mode)>.55,mode)
})
test('waving, swaying sideways or lifting just one leg cannot move the course',()=>{
  for(const mode of ['sway','wave','one leg'])
    assert.equal(exercise(mode),0,mode)
})
test('jack needs feet apart, overhead hands, flight and return to closed stance',()=>{
  const m=calibrated()
  for(let i=0;i<10;i++)m.scan(person(1100+i*90,{jack:i<6?1:0}))
  assert.equal(m.jacks,0)
  for(let i=0;i<10;i++)m.scan(person(2100+i*90,{jack:i<6?1:0,bounce:i===1?.06:0}))
  assert.equal(m.jacks,1)
  assert.equal(m.velocity(2990),0)
})
test('mirror maps a single raised hand without requiring a run',()=>{
  const m=calibrated()
  m.scan(person(1120,{hand:1}))
  assert(m.rig.limb[0].elbow[1]>0)
  assert(m.rig.limb[1].elbow[1]<0)
  assert.equal(m.action,'hand')
  assert.equal(m.velocity(1120),0)
  m.scan({time:1190,points:[]})
  assert.equal(m.rig,null)
})
function cropped(time,pose={},last=24){
  const frame=person(time,pose)
  for(let i=last+1;i<33;i++)frame.points[i].y=1.2
  return frame
}
test('calibrate within 600 ms without feet, knees or visible wrists',()=>{
  for(const last of [24,26,32]){
    const m=new Motion()
    for(let j=0;j<=6;j++)m.scan(cropped(j*90,{missing:15,hand:1},last))
    assert(m.ready);assert(!m.current(1800))
  }
  for(const missing of [0,11,24]){
    const m=new Motion()
    for(let j=0;j<20;j++)m.scan(person(j*90,{missing}))
    assert(!m.ready)
  }
})
function tracked(mode,fps){
  const m=new Motion()
  const last=mode==='tiny steps'?26:24
  for(let i=0;i<9;i++)m.scan(cropped(i*80,{},last))
  let count=0
  for(let i=0;i<fps*5;i++){
    const t=710+i*1000/fps
    const phase=2*Math.PI*2.27*i/fps
    const dy=.009*Math.sin(phase)
    const pose={bounce:dy}
    if(mode==='tiny steps'){pose.stride=.24*Math.sin(phase/2);pose.bounce=0}
    if(mode==='noise')pose.bounce=dy*.24
    if(mode==='slow')pose.bounce=.035*Math.sin(phase*.29)
    if(mode==='single')pose.bounce=i<fps*.43?dy:0
    if(mode==='jack')pose.jack=1
    const frame=cropped(t,pose,last)
    if(mode==='shoulders')for(let k of [23,24])frame.points[k].y+=dy
    m.scan(frame)
    if(m.velocity(t))count++
  }
  for(let i=0;i<14;i++)m.scan(cropped(5710+i*100,{},last))
  assert.equal(m.velocity(7010),0)
  return count/(5*fps)
}
test('rhythmic torso bounces run without legs and small steps work without ankles',()=>{
  for(const fps of [8,12,15,18])for(const mode of ['torso','tiny steps']){
    const share=tracked(mode,fps)
    assert(share>.54,mode+' '+fps+' fps '+share)
  }
})
test('no progress for isolated, slow, shoulder-only or tiny jitter movements',()=>{
  for(const mode of ['single','noise','shoulders','slow','jack'])assert.equal(tracked(mode,14),0,mode)
})
test('losing the torso stops progress and resets the rhythm after a gap',()=>{
  const m=calibrated()
  for(let i=0;i<=26;i++)m.scan(cropped(1100+100*i,{bounce:.019*Math.sin(i*Math.PI/2)}))
  assert(m.velocity(3700)>0)
  m.scan(cropped(3800,{missing:23}))
  assert.equal(m.velocity(3800),0)
  m.scan(cropped(4510))
  assert.equal(m.velocity(4510),0)
})

test('torso rhythm drives an avatar stride even with planted feet',()=>{
  const m=calibrated()
  for(let i=0;i<=26;i++)m.scan(person(1100+i*100,{bounce:.013*Math.sin(i*Math.PI/2)}))
  assert(m.velocity(3700)>0)
  assert.equal(m.rig.autoStride,true)
  for(let i=1;i<=20;i++)m.scan(person(3700+i*100))
  assert.equal(m.rig.autoStride,false)
})
test('torso rhythm selects Jog, Run and Turbo at varied camera frame rates',()=>{
  for(const fps of [8,12,18]){
    for(const [rate,zone] of [[95,'jog'],[138,'run'],[179,'turbo']]){
      const r=new Run(60,false),m=new Motion()
      for(let i=0;i<fps*11;i++){
        const t=i*1000/fps
        m.scan(cropped(t,{bounce:t<1100?0:.016*Math.sin(Math.PI*2*t*rate/60000)}))
        r.update(1/fps,m.velocity(t),m.pace*60)
      }
      assert.equal(r.zone,zone,rate+' at '+fps+'fps')
    }
  }
})
test('five seconds of continuous sprint enable a 35% boost, without speeding the clock',()=>{
  const r=new Run(60,false)
  for(let i=0;i<49;i++)r.update(.1,3.57,180)
  assert.equal(r.zone,'sprint')
  assert.equal(r.turbo,false)
  r.update(.1,3.57,180)
  assert.equal(r.zone,'turbo')
  assert(Math.abs(r.speed-3.57*1.35)<.00001)
  assert(Math.abs(r.active-5)<.00001)
  r.update(.1,3.57,180)
  for(let i=0;i<10;i++)r.update(.1,2,90)
  assert(!r.turbo)
  assert.equal(r.zone,'jog')
  assert.equal(r.charge,0)
  r.update(.1,0,0)
  assert.equal(r.zone,'idle');assert.equal(r.cadence,0)
})
test('stopping breaks the sprint streak and restarting requires five new seconds',()=>{
  const r=new Run(60,false)
  for(let i=0;i<49;i++)r.update(.1,4,200)
  r.update(.1,0,0);r.update(.1,4,200)
  assert.equal(r.charge,.1);assert(!r.turbo)
  r.resetPace();assert.equal(r.charge,0)
})
test('Turbo doubles a regular pickup and all five stars at a gate',()=>{
  const r=new Run(60,false)
  for(let i=0;i<200&&r.stars<10;i++){
    if(r.update(.1,3.57,180)){
      assert.equal(r.reward,r.stars<=2?1:r.stars===10?10:2)
    }
  }
  assert.equal(r.stars,10);assert.equal(r.total,26)
})
test('only stars at or after the exact boost boundary are doubled',()=>{
  for(const [distance,expected] of [[6.643,2],[6.74,1],[6.54,2]]){
    const r=new Run(60,false)
    r.charge=4.9;r.distance=distance
    r.update(.2,3.57,180)
    assert.equal(r.reward,expected)
  }
})

test('short camera gaps advance the clock while freezing charge, distance and points',()=>{
  const r=new Run(60,false)
  for(let i=0;i<49;i++)r.update(.1,3.57,180)
  const snapshot=()=>[r.charge,r.active,r.distance,r.total]
  const previous=snapshot()
  for(let i=0;i<3;i++)r.update(.1,0,0,true)
  assert.deepEqual(snapshot(),previous)
  assert(Math.abs(r.elapsed-5.2)<1e-6)
  assert.equal(r.speed,0)
  r.update(.1,3.57,180)
  assert(r.turbo)
  for(let i=0;i<4;i++)r.update(.1,0,0,true)
  assert.equal(r.charge,0)
  assert.equal(r.turbo,false)
})

test('jacks use elbow height and bounce when wrists and legs leave the view',()=>{
  for(const fps of [6,9,15]){
    const m=calibrated()
    for(let j=0;j<4*fps;j++){
      const t=1100+j*1000/fps,step=j%fps/fps
      const spread=step>=.24&&step<.72
      const frame=cropped(t,{jack:spread?1:0,bounce:.022*Math.sin(step*Math.PI)**2})
      for(const i of [15,16,17,18,19,20])frame.points[i].y=spread?-.05:1.1
      m.scan(frame)
      assert.equal(m.velocity(t),0)
    }
    assert.equal(m.jacks,4)
  }
})
test('a single arm and a static two-arm stretch cannot count as jacks',()=>{
  const m=calibrated()
  for(let j=0;j<30;j++)m.scan(cropped(1100+j*70,{hand:j%12<6,bounce:.033*Math.sin(j)}))
  for(let j=0;j<20;j++)m.scan(cropped(3200+j*70))
  for(let j=0;j<25;j++)m.scan(cropped(4600+j*70,{jack:j<15?1:0}))
  assert.equal(m.jacks,0)
})
test('rock needs a fresh reach on its own side, cannot double-score a hold',()=>{
  const r=new Run(60,false),m=calibrated()
  r.active=3;r.speed=3
  m.scan(person(1100))
  r.updateItem(1100,m)
  assert.equal(r.item.side,1)
  m.scan(cropped(1300,{hand:1}))
  assert.equal(r.updateItem(1300,m),0)
  m.scan(cropped(1500))
  const frame=cropped(1600)
  frame.points[16].x=.12;frame.points[16].y=.21
  m.scan(frame)
  assert.equal(r.updateItem(1600,m),3)
  assert.equal(r.updateItem(1650,m),0)
  assert.equal(r.total,3);assert.equal(r.hits,1)
  r.updateItem(2650,m);assert.equal(r.item,null)
})
test('high knee can collect a gem and Turbo doubles its value',()=>{
  const r=new Run(60,false),m=calibrated()
  r.active=4;r.speed=4;r.turbo=true;r.itemIndex=1
  r.updateItem(1100,m)
  const frame=cropped(1220,{},26)
  frame.points[25].y=.525
  m.scan(frame)
  assert.equal(r.updateItem(1220,m),8)
  assert.equal(r.itemStars,8);assert.equal(r.total,8)
})
test('misses and pauses have no penalty and never grant a stale reward',()=>{
  const r=new Run(60,true)
  r.active=3;r.speed=2;r.updateItem(1100)
  r.updateItem(6300)
  assert.equal(r.collect(6410),0)
  assert.equal(r.total,0)
  r.active=7;r.updateItem(6600);assert(r.item)
  r.cancelItem();assert.equal(r.collect(6680),0)
  assert.equal(r.hits,0)
})

test('brief cadence dips save the meter without charging or doubling rewards',()=>{
  const r=new Run(60,false)
  r.updateCharge(3.8,true)
  r.updateCharge(.6,false)
  assert.equal(r.charge,3.8)
  r.updateCharge(1.1,true)
  assert.equal(r.turbo,false)
  r.updateCharge(.1,true)
  assert(r.turbo)
  r.distance=6.99
  r.update(.1,2.6,120)
  assert.equal(r.turbo,false)
  assert.equal(r.reward,1)
  assert(Math.abs(r.speed-2.6)<1e-6)
  r.updateCharge(.5,false)
  assert(r.charge>4.99)
  r.updateCharge(.01,false)
  assert.equal(r.charge,0)
  r.updateCharge(.1,true)
  assert.equal(r.charge,.1)
})

test('one step is half an animation cycle even at Turbo speed',()=>{
  const r=new Run(60,false)
  for(let i=0;i<60;i++)r.update(.1,3.57,180)
  assert(r.turbo)
  assert(Math.abs(r.phase-18*Math.PI)<1e-6)
})

test('small rhythmic movements with an occasional skipped frame keep a steady stride',()=>{
  const m=calibrated(),r=new Run(60,false)
  for(let i=0;i<150;i++){
    const t=1200+i*1000/15
    if(i%21!==5)m.scan(cropped(t,{bounce:.006*Math.sin(i*Math.PI*.4)}))
    r.update(1/15,m.velocity(t),m.pace*60)
  }
  assert(r.turbo)
  assert(Math.abs(r.cadence-180)<10)
  m.scan(cropped(11200,{missing:23}))
  assert.equal(m.velocity(11200),0)
})

test('mirrored hand guides disappear when cropped and a jack clears pending hits',()=>{
  const m=calibrated()
  m.scan(cropped(1100,{hand:1}))
  assert(m.rig.hands[0].x<0&&m.rig.hands[1].x>0)
  assert(m.rig.reach[0]&&m.gestures[0])
  m.scan(cropped(1190,{jack:1,missing:15}))
  assert.equal(m.rig.hands[0],null)
  assert(m.rig.spread)
  assert.deepEqual(m.gestures,[null,null])
})

test('combos track consecutive items, retain the best and never multiply points',()=>{
  const r=new Run(60,true)
  r.speed=3
  for(let i=0;i<3;i++){
    r.active=r.nextItem
    const t=3000+i*6000
    r.updateItem(t)
    if(i===2)r.updateItem(t+5200)
    else{
      assert.equal(r.collect(t+400),3+i)
      assert.equal(r.combo,i+1)
      r.updateItem(t+1600)
    }
  }
  assert.equal(r.combo,0)
  assert.equal(r.total,7)
  assert.equal(r.bestCombo,2)
  r.active=r.nextItem
  r.updateItem(23000);r.collect(23200)
  assert.equal(r.combo,1)
  r.cancelItem()
  assert.equal(r.combo,0)
  assert.equal(r.bestCombo,2)
})

test('a full idle minute finishes in camera and practice modes without free movement',()=>{
  for(const trial of [false,true]){
    const r=new Run(60,trial)
    for(let i=0;i<3600;i++)r.update(1/60,0,0,!trial)
    assert.equal(r.completed,true)
    assert.deepEqual([r.elapsed,r.active,r.distance,r.total,r.charge],[60,0,0,0,0])
  }
})

test('a slow frame advances the round clock fully but limits movement credit',()=>{
  const r=new Run(5,false)
  r.update(2,3)
  assert.equal(r.elapsed,2)
  assert.equal(r.active,.25)
  r.resetPace()
  r.update(2.9,0)
  r.update(.2,3)
  assert(r.completed)
  assert.equal(r.elapsed,5)
  assert(Math.abs(r.active-.35)<1e-6)
  assert(Math.abs(r.distance-1.05)<1e-6)
})

test('the last fraction of a round can finish during a brief tracking gap',()=>{
  const r=new Run(1,false)
  for(let i=0;i<9;i++)r.update(.1,3,175)
  r.update(.2,0,0,true)
  assert(r.completed)
  assert.equal(r.elapsed,1)
  assert(Math.abs(r.active-.9)<1e-6)
})

import {Workout,Reps,route,drills} from './src/workout.js'

test('each adventure fits the selected continuous clock and ends with a cool down',()=>{
  for(const minutes of [1,3,5,10,15,20]){
    const stages=route('adventure',null,60*minutes)
    let prev=0
    for(const {key,start,end} of stages){
      assert.equal(start,prev)
      assert(end-start>=6)
      assert(drills.includes(key)||key==='walk')
      prev=end
    }
    assert.equal(prev,60*minutes)
    assert.equal(stages.at(-1).key,'walk')
  }
  assert.deepEqual(route('adventure',null,300).map(s=>s.end),[60,90,120,180,210,240,270,300])
  assert.deepEqual(route('free',null,60),[])
  assert.equal(route('quick','dance',60).length,6)
})

test('Quick Exercise preserves the selected drill at start, after camera loss and on resume',()=>{
  for(const key of drills.filter(k=>k!=='dance')){
    const m=calibrated(),w=new Workout('quick',key,60)
    for(let t=1100;t<=6100;t+=100){
      m.scan(t>=3000&&t<4000?person(t):cropped(t))
      w.select((t-1100)/1000,m,false,t,t===1100||t===5500)
      assert.equal(w.key,key)
      assert.equal(w.needsKnees,['squat','knees','step'].includes(key))
      assert.equal(w.fallback,false)
    }
  }
})

test('cropped arm raises never score as Quick Squats, then visible squats work',()=>{
  const m=calibrated(),w=new Workout('quick','squat',60),run=new Run(60,false)
  for(let i=0;i<40;i++){
    const t=1100+i*100
    const frame=i<20?cropped(t,{jack:i>=5&&i<14?1:0}):person(t)
    if(i>=25&&i<32)for(const k of [0,11,12,13,14,15,16,23,24])frame.points[k].y+=.098
    m.scan(frame)
    w.select(i/10,m,false,t,i===0)
    run.update(.1,0)
    w.score(run,m,t,-1)
    if(i<32)assert.equal(run.total,0)
  }
  assert.deepEqual(w.counts,{squat:1})
  assert.equal(run.total,2)
  assert(Math.abs(run.elapsed-4)<1e-6)
})

test('Adventure ignores short gaps and restores its original move',()=>{
  for(const [key,alt] of [['squat','reach'],['knees','punch'],['step','lean']]){
    const m=calibrated(),w=new Workout('adventure',null,600)
    const index=w.plan.findIndex(stage=>stage.key===key)
    const start=w.plan[index].start
    w.select(start,m,false,1050,true)
    assert.equal(w.key,key)
    for(let t=1100;t<2500;t+=100){
      m.scan(cropped(t));w.select(start+(t-1000)/1000,m,false,t)
      if(t<2300)assert.equal(w.key,key)
    }
    assert.equal(w.key,alt)
    for(let t=2500;t<3900;t+=100){
      m.scan(person(t));w.select(start+(t-1000)/1000,m,false,t)
    }
    assert.equal(w.key,key)
    assert.equal(w.index,index)
  }
})
function repeatDrill(key,poses){
  const m=calibrated(),reps=new Reps()
  let count=0,t=1100
  for(const pose of poses){
    for(let j=0;j<6;j++){
      const f=person(t)
      if(pose)pose(f.points)
      m.scan(f)
      if(reps.sample(key,m,t))count++
      assert(!reps.sample(key,m,t))
      t+=90
    }
  }
  return count
}
test('squats need knee flexion, hip drop and a return to standing',()=>{
  const lower=p=>{for(const i of [0,11,12,13,14,15,16,23,24])p[i].y+=.098}
  assert.equal(repeatDrill('squat',[null,lower,lower]),0)
  assert.equal(repeatDrill('squat',[null,lower,lower,null,lower,null]),2)
  assert.equal(repeatDrill('squat',[null,p=>{lower(p);p[25].visibility=.1},null]),0)
  assert.equal(repeatDrill('squat',[null,p=>{lower(p);p[15].y=p[16].y=.14},null]),0)
})
test('a held overhead reach is one rep after lowering both arms',()=>{
  const up=p=>{p[15].y=p[16].y=.13}
  assert.equal(repeatDrill('reach',[null,up,up,null,up]),1)
  assert.equal(repeatDrill('reach',[null,p=>p[15].y=.13,null]),0)
})
test('alternate gestures cannot score holds or repetitions on the same side',()=>{
  const moves={
    turn:(p,s)=>{p[11].z=s*.06;p[12].z=-s*.06},
    lean:(p,s)=>{p[11].x+=s*.065;p[12].x+=s*.065},
    step:(p,s)=>p.forEach(v=>v.x+=s*.095),
    punch:(p,s)=>{const w=p[s>0?15:16];w.x=.5+s*.27;w.y=.275},
    knees:(p,s)=>p[s>0?25:26].y=.55
  }
  for(const [key,move] of Object.entries(moves)){
    const left=p=>move(p,-1),right=p=>move(p,1)
    assert.equal(repeatDrill(key,[null,left,left,null,left,null,right]),2,key)
    assert.equal(repeatDrill(key,[null,null,null]),0)
  }
  assert.equal(repeatDrill('turn',[null,p=>moves.step(p,1),null]),0)
})
test('exercise stars are separate from running time and practice taps cannot repeat',()=>{
  const w=new Workout('quick','reach',60),r=new Run(60,true),m=new Motion()
  w.select(0,m,true,10)
  for(let i=0;i<20;i++){
    r.update(.1,0)
    w.score(r,m,50+i*100,50)
  }
  assert.equal(w.total,1);assert.equal(r.total,2)
  assert.equal(r.distance,0);assert.equal(r.active,0)
  assert(Math.abs(r.elapsed-2)<1e-5)
})

test('the final walk leaves estimated running energy time unchanged',()=>{
  const r=new Run(60,false)
  for(let i=0;i<40;i++)r.update(.1,2,100,false,true)
  assert.equal(r.active,0);assert(r.elapsed>3.9);assert(r.distance>0)
})
test('jumping jack reps come from the completed camera cycle only',()=>{
  const m=calibrated(),w=new Workout('quick','jack',60),run=new Run(60,false)
  w.select(0,m,false,1050)
  for(let i=0;i<18;i++){
    const time=1100+i*75
    m.scan(cropped(time,{jack:i>=3&&i<=11?1:0,bounce:i===6?.04:0}))
    w.score(run,m,time,-1)
    w.score(run,m,time,-1)
  }
  assert.equal(w.counts.jack,1);assert.equal(run.total,2)
})

test('built game has intact styles, mode controls and exercise logic',async()=>{
  const fs=await import('node:fs')
  const css=fs.readFileSync('src/game.css','utf8')
  const html=fs.readFileSync('docs/index.html','utf8')
  assert(css.startsWith(':root{'))
  assert(css.includes('#lesson'))
  assert.equal(css.split('{').length,css.split('}').length)
  assert(html.includes(css))
  for(const mode of ['free','adventure','quick'])assert(html.includes('data-act="'+mode+'"'))
  assert(html.includes('class Workout'))
})
