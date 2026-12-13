import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from './src/motion.js'
import {Run,kcal} from './src/run.js'
test('only count active time, cap at goal, award gate bonus',()=>{
  const run=new Run(60,false)
  for(let i=0;i<120;i++){run.update(.25,3);run.update(.25,0)}
  assert.equal(run.active,30)
  assert.equal(run.total,16)
  for(let i=0;i<125;i++)run.update(.25,3)
  assert.equal(run.active,60)
  assert.equal(run.completed,true)
  assert.equal(run.total,33)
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
    if(mode==='sway'){pose.stride=0;pose.side=.071*stride}
    if(mode==='legs')pose.swing=0
    if(mode==='same')pose.swing=-stride
    if(mode==='no bounce')pose.bounce=0
    if(mode==='missing')pose.missing=26
    if(mode==='one leg')pose.stride=Math.max(0,stride)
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
test('waving, translation, isolated knees and slow steps cannot move the course',()=>{
  for(const mode of ['sway','wave','legs','same','no bounce','one leg','missing','march'])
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
test('partial bodies cannot calibrate and stale poses expire',()=>{
  const m=new Motion()
  for(let j=0;j<38;j++)m.scan(person(j*68,{missing:27}))
  assert(!m.ready);assert(!m.current(4000))
})
