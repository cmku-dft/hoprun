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
function activity(amplitude){
  const sensor=new Motion()
  let n=0
  for(let i=0;i<100;i++){
    let rgba=new Uint8ClampedArray(80*80*4)
    for(let y=0;y<80;y++)for(let x=0;x<80;x++){
      const shift=amplitude*Math.cos(i/16*Math.PI*4.8)
      const body=x>30&&x<50&&y>8+shift&&y<47+shift
      const val=(body?30+((y-shift)*1.34%12)*5:157)+12*Math.sin(i)
      const pos=(y*80+x)*4
      rgba.fill(val,pos,pos+3)
    }
    sensor.scan(rgba,i*62.5)
    if(sensor.velocity(i*62.5))n++
  }
  assert.equal(sensor.velocity(7300),0)
  return n
}
test('ignore stationary scene and exposure changes, follow rhythmic movement',()=>{
  assert.equal(activity(0),0)
  assert.ok(activity(1.6)>70)
})
