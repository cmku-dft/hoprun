import {World,places} from './world'
import {animals} from './hero'
import {CameraInput} from './motion'
import {Run,kcal} from './run'
const $=id=>document.getElementById(id),icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const thumbs=/*THUMBNAILS*/
const txt=(id,t)=>{if($(id).textContent!==String(t))$(id).textContent=t}
const show=(id,visible=true)=>{$(id).hidden=!visible}
const pad=n=>String(n).padStart(2,'0'),clock=sec=>pad(Math.floor(sec/60))+':'+pad(Math.floor(sec%60))
const readLocal=(key,d)=>{try{return JSON.parse(localStorage.getItem('hoprun.v1.'+key))??d}catch{return d}}
const saveLocal=(key,data)=>{try{localStorage.setItem('hoprun.v1.'+key,JSON.stringify(data))}catch{}}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let prefs={place:0,animal:0,minutes:3,sound:true,gain:1,...readLocal('settings',{})}
const choices=[1,3,5,10,15,20]
if(typeof prefs.gain!=="number"||prefs.gain<.6||prefs.gain>2.4)prefs.gain=1
if(!choices.includes(prefs.minutes))prefs.minutes=3
if(![0,1,2].includes(prefs.place))prefs.place=0
if(![0,1,2].includes(prefs.animal))prefs.animal=0
let stats=readLocal('history',{stars:0,seconds:0,tours:0})
if(!Number.isFinite(stats.stars)||!Number.isFinite(stats.seconds)||!Number.isFinite(stats.tours))stats={stars:0,seconds:0,tours:0}
const panel=$('panel'),preview=$('monitor'),cam=new CameraInput($('feed'))
let world,session=null,screen='home',overlay='',context,restoring=false
let last=0,lastTap=-1e4,lastDraw=-1e3,startAt=0,drawTime=0,lastCount=0,watch
let idleStart=0,readyToRun=0,streamReady=0,glLost=false
function audioOn(){
  if(!prefs.sound)return
  try{
    context??=new (window.AudioContext||window.webkitAudioContext)()
    if(context.state==='suspended')context.resume().catch(()=>{})
  }catch{}
}
function sound(notes,duration=.078){
  if(!prefs.sound||!context||context.state!=='running')return
  notes.forEach((freq,i)=>{
    let osc=context.createOscillator(),vol=context.createGain(),at=context.currentTime+i*duration
    osc.type='sine';osc.frequency.value=freq
    vol.gain.setValueAtTime(.0001,at);vol.gain.exponentialRampToValueAtTime(.106,at+.01)
    vol.gain.exponentialRampToValueAtTime(.0001,at+duration*1.68)
    osc.connect(vol).connect(context.destination);osc.start(at);osc.stop(at+duration*1.7)
  })
}
function sync(){
  world.switch(prefs.place,prefs.animal)
  txt('mapName',places[prefs.place]);txt('goalText',prefs.minutes+' นาที');txt('heroName',animals[prefs.animal])
  $('thumb').src=thumbs[prefs.place];txt('bank',stats.stars)
  $('sound').innerHTML=icon(prefs.sound?'audio':'mute')
  $('sound').setAttribute('aria-label',prefs.sound?'ปิดเสียง':'เปิดเสียง')
  saveLocal('settings',prefs)
  lastDraw=-1000
}
function resize(){
  const {clientWidth:w,clientHeight:h}=$('app')
  if(w&&h)world.resize(w,h)
  lastDraw=-1000
}
function detach(){
  show('monitor',false)
  if(preview.parentNode!==$('app'))$('app').insertBefore(preview,$('modal'))
  preview.className=''
}
function hideDialog(){
  overlay='';show('modal',false);panel.replaceChildren()
  $('home').inert=false;$('game').inert=false
  lastDraw=-1000
}
function button(action,label,kind='solid'){
  return '<button class="'+kind+'" data-act="'+action+'">'+label+'</button>'
}
function dialog(type,title,body,close=true){
  overlay=type
  $('home').inert=true;$('game').inert=true
  panel.innerHTML=(close?'<button class="close" aria-label="ปิด" data-act="close">'+icon('close')+'</button>':'')+'<h2 id="title">'+title+'</h2>'+body
  show('modal');panel.scrollTop=0;panel.focus({preventScroll:true})
}
function home(){
  release()
  cam.stop();detach();hideDialog();session=null
  screen='home';show('home');show('game',false);sync()
}
function options(which){
  if(which==='goal'){
    dialog(which,'เลือกเวลาวิ่ง','<div class="grid">'+choices.map(n=>button('min'+n,n+' นาที','option'+(n===prefs.minutes?' active':''))).join('')+'</div><p class="sub">เกมนับเวลาเฉพาะตอนที่ขยับ พักได้ทุกเมื่อ</p>')
  }else if(which==='map'){
    dialog(which,'เลือกแผนที่',places.map((name,i)=>button('place'+i,'<img alt="" src="'+thumbs[i]+'">'+name+(i===prefs.place?icon('star'):''),'option mapRow'+(i===prefs.place?' active':''))).join(''))
  }else if(which==='history'){
    dialog(which,'ผลงานบนเครื่องนี้','<div class="stats"><div><small>ดาวสะสม</small><strong>'+icon('star')+stats.stars+'</strong></div><div><small>รอบที่วิ่งจบ</small><strong>'+stats.tours+'</strong></div></div><p>เวลาที่ขยับรวม '+Math.floor(stats.seconds/60)+' นาที '+Math.floor(stats.seconds%60)+' วินาที</p><p class="sub">รวมทุกคนที่ใช้เบราว์เซอร์นี้ เฉพาะโหมดกล้อง</p>'+button('close','กลับไปเล่น'))
  }else{
    dialog('help','วิธีเล่น',['เลือกเพื่อนนักวิ่ง แผนที่ และเวลาวิ่ง','วางจอให้นิ่ง เคลียร์พื้นที่รอบตัว แล้วกดเริ่มวิ่งเพื่อเปิดกล้องหน้า','ถอยให้เห็นหัวถึงเข่า วิ่งอยู่กับที่และแกว่งแขนตามสบาย','เก็บดาวตามทาง ผ่านซุ้มทุก 10 ดวงได้เพิ่ม 4 ดวง หยุดขยับเมื่ออยากพัก'].map((t,i)=>'<div class="step"><em>'+(i+1)+'</em>'+t+'</div>').join('')+'<p class="sub">ภาพกล้องประมวลผลในเครื่องเท่านั้น ไม่มีการบันทึกภาพหรือเสียง เล่นทีละคนโดยมีผู้ใหญ่ดูแล</p>'+button('close','เข้าใจแล้ว'))
  }
}
function start(trial){
  session=new Run(prefs.minutes*60,trial)
  if(trial)countdown()
  else setup(false)
}
function setup(resume){
  restoring=resume
  screen='setup';readyToRun=0;streamReady=0
  show('game',false);show('home')
  cam.stop();detach()
  dialog('setup',resume?'พร้อมวิ่งต่อไหม':'เตรียมตัววิ่ง','<div id="holder"></div><div id="status" role="status">กำลังเปิดกล้องหน้า…</div><p>วางจอให้นิ่ง ถอยให้เห็นหัวถึงเข่า<br>วิ่งอยู่กับที่เพื่อเริ่มนับถอยหลัง</p><div class="sensitivity"><label for="gain">ความไวกล้อง</label><input id="gain" type="range" min="0.6" max="2.4" step="0.1" value="'+prefs.gain+'"></div><p class="sub">เว้นที่ว่างรอบตัว • ไม่บันทึกหรือส่งภาพออกจากเครื่อง</p>'+(resume?'':button('demo',icon('gamepad')+'ลองเล่นโดยไม่ใช้กล้อง','link')))
  $('holder').append(preview);preview.className='setup';show('monitor')
  $('gain').oninput=e=>{prefs.gain=+e.target.value;cam.motion.gain=prefs.gain;saveLocal('settings',prefs)}
  cam.motion.gain=+prefs.gain||1;preview.querySelector('i').style.width='0'
  cam.open(()=>{
    streamReady=performance.now()
    txt('status','ลองวิ่งอยู่กับที่ได้เลย')
  },e=>cameraError(e),()=>cameraError(new Error('lost')))
}
function cameraError(e){
  if(screen==="run"||screen==="count")restoring=true
  release()
  cam.stop();detach()
  screen='error';show('game',false)
  const msg=e.message==='secure'?'เปิดลิงก์ HTTPS ใน Safari หรือ Chrome เพื่อใช้กล้อง':e.name==='NotAllowedError'?'อนุญาตให้เว็บไซต์นี้ใช้กล้องในการตั้งค่าเบราว์เซอร์ แล้วลองอีกครั้ง':e.name==='NotFoundError'?'ไม่พบกล้อง ลองเปิดเกมบน iPad หรือมือถือ':e.message==='lost'?'สัญญาณกล้องขาดหาย ลองเปิดกล้องอีกครั้ง':'ปิดแอปอื่นที่ใช้กล้อง แล้วลองเปิดใหม่อีกครั้ง'
  dialog('error','เปิดกล้องไม่ได้','<p>'+msg+'</p>'+button('retry',icon('camera')+'ลองอีกครั้ง')+(restoring?button('end','จบรอบนี้','link'):button('demo','ลองเล่นโดยไม่ใช้กล้อง','link')))
}
function countdown(){
  if(!session)return
  if(!session.trial){
    restoring=true
    $('app').insertBefore(preview,$('modal'))
    preview.className=''
    $('feed').play().catch(()=>{})
  }
  hideDialog();show('home',false);show('game');show('tap',false);show('plus',false);show('prompt',false)
  txt('target','เป้าหมาย '+prefs.minutes+' นาที')
  show('count');screen='count';lastCount=0;lastTap=-1e4
  startAt=performance.now()+3000
  session.speed=0;session.spark=0;hud()
  requestWake()
}
function requestWake(){
  if(!navigator.wakeLock||watch)return
  navigator.wakeLock.request('screen').then(w=>{
    if(!['run','count'].includes(screen)){w.release().catch(()=>{});return}
    watch=w;w.addEventListener('release',()=>{if(watch===w)watch=null})
  }).catch(()=>{})
}
function release(){
  if(watch){watch.release().catch(()=>{});watch=null}
}
function pause(){
  if(!session||!['run','count','setup','error','paused'].includes(screen))return
  release();cam.stop();detach();session.speed=0
  screen='paused';show('game');show('home',false)
  show('count',false);show('tap',false);show('prompt',false)
  dialog('paused','พักสักหน่อย',summary()+button('resume',icon('play')+'วิ่งต่อ')+button('end','จบรอบนี้','link'),false)
}
function summary(){
  return '<div class="stats"><div><small>เวลาที่'+(session.trial?'เล่น':'วิ่ง')+'</small><strong>'+clock(session.active)+'</strong></div><div><small>ดาวที่เก็บได้</small><strong>'+icon('star')+session.total+'</strong></div></div>'
}
function finish(){
  release();cam.stop();detach()
  if(!session||screen==='result')return
  session.speed=0;screen='result';show('home',false);show('game',false)
  if(!session.trial){
    stats.stars+=session.total;stats.seconds+=session.active
    if(session.completed)stats.tours++
    saveLocal('history',stats)
  }
  sound([523,659,784,1047],.132);result()
}
function result(){
  const detail=session.trial?'<p class="sub">โหมดทดลอง ไม่นับดาวสะสมหรือพลังงาน</p>':session.active>0?button('energy','ผู้ปกครอง • ประเมินพลังงาน','link'):''
  dialog('result',session.completed?'เก่งมาก วิ่งครบแล้ว!':'สรุปรอบนี้','<p>'+animals[prefs.animal]+' • '+places[prefs.place]+'</p>'+summary()+detail+button('again','เล่นอีกครั้ง')+button('home','กลับหน้าหลัก','link'),false)
}
function energy(){
  dialog('energy','พลังงานโดยประมาณ','<p class="sub">สำหรับผู้ปกครอง • อายุ 6–18 ปี<br>ใช้ข้อมูลเฉพาะรอบนี้ ไม่บันทึกอายุ เพศ หรือน้ำหนัก</p><div id="energy"><label>อายุ (ปี)<select id="age"><option value="">เลือก</option>'+['6–9','10–12','13–15','16–18'].map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+'</select></label><label>เพศตามสูตร<select id="sex"><option value="">เลือก</option><option value="m">ชาย</option><option value="f">หญิง</option></select></label><label class="wide">น้ำหนัก (กก.)<input type="number" inputmode="decimal" min="1" max="300" step="0.1" id="kg" autocomplete="off" placeholder="กรอกน้ำหนัก"></label><div class="wide" id="estimate" aria-live="polite">— kcal</div></div><p class="sub">พลังงานรวมช่วงที่ขยับ '+clock(session.active)+' นาที คำนวณจากค่าเฉลี่ยเกมวิ่งของ NCCOR และสูตร Schofield อาจต่างจากค่าจริงของแต่ละคน</p>'+button('back','กลับไปดูผล'))
  $('energy').oninput=()=>{
    const r=$('age').value!==''?kcal(session.active,+$('age').value,$('sex').value,+$('kg').value):null
    txt('estimate',(r?'≈ '+r:'—')+' kcal')
  }
}
function hud(){
  txt('time',clock(session.active))
  txt('points',session.total)
  $('progress').style.width=(session.active/session.goal*100)+'%'
}
function reward(){
  let bonus=session.reward>1
  sound(bonus?[660,880,1047,1320]:[784,1047],.084)
  $('plus').innerHTML='+'+session.reward+'<span>★</span>'
  show('plus',false);void $('plus').offsetWidth;show('plus')
}
function closeDialog(){
  if(overlay==='energy')return result()
  if(['paused','result'].includes(overlay))return
  if(['setup','error'].includes(overlay)){
    if(restoring)return pause()
    return home()
  }
  hideDialog()
}
function move(){
  if(session?.trial&&screen==='run')lastTap=performance.now()
}
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('[data-act]')?.dataset.act==='pause')return
  if(e.isPrimary)move()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(overlay)closeDialog();else if(screen!=='home')pause();return}
  if(overlay)return
  if(screen==='run'&&(e.key===' '||e.key==='ArrowUp')){
    e.preventDefault();if(!e.repeat)move()
  }else if(screen==='home'&&['ArrowLeft','ArrowRight'].includes(e.key))action(e.key==='ArrowLeft'?'prev':'next')
})
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-act]')
  if(btn)action(btn.dataset.act)
  else if(e.target===$('modal'))closeDialog()
})
function action(a){
  if(a==='tap'){move();return}
  if(a==='sound')prefs.sound=!prefs.sound
  audioOn();sound([550],.06)
  if(a==='prev'||a==='next')prefs.animal=(prefs.animal+(a==='prev'?2:1))%3
  if(a.startsWith('place')){prefs.place=+a.slice(5);hideDialog()}
  if(a.startsWith('min')){prefs.minutes=+a.slice(3);hideDialog()}
  if(['prev','next','sound'].includes(a)||a.startsWith('place')||a.startsWith('min'))return sync()
  if(['map','goal','help','history'].includes(a))return options(a)
  if(a==='close')return closeDialog()
  if(a==='home')return home()
  if(a==='start')return start(false)
  if(a==='demo'){cam.stop();detach();return start(true)}
  if(a==='retry')return setup(restoring)
  if(a==='again')return start(session.trial)
  if(a==='pause')return pause()
  if(a==='resume')return session.trial?countdown():setup(true)
  if(a==='end')return finish()
  if(a==='energy')return energy()
  if(a==='back')return result()
  if(a==='preview'){preview.classList.toggle('mini');$('feed').play().catch(()=>{})}
}
function update(now,dt){
  if(['setup','count','run'].includes(screen)&&!session.trial&&streamReady){
    cam.tick(now)
    preview.querySelector('i').style.width=(cam.motion.level*100)+'%'
    if(now-Math.max(streamReady,cam.lastSample)>4000){restoring=screen!=='setup'||restoring;return cameraError(new Error('lost'))}
  }
  if(screen==='setup'&&streamReady){
    if(now-streamReady>90000){if(restoring)pause();else home();return}
    if(cam.motion.velocity(now)&&now-streamReady>950){
      if(!readyToRun)readyToRun=now
      txt('status','จับจังหวะได้แล้ว วิ่งต่อเลย!')
      if(now-readyToRun>639)countdown()
    }else{
      readyToRun=0
      txt('status',now-streamReady>6500?'แกว่งแขนชัดขึ้น หรือลองเพิ่มความไว':'ลองวิ่งอยู่กับที่ได้เลย')
    }
  }else if(screen==='count'){
    let n=Math.max(0,Math.ceil((startAt-now)/1000))
    if(n!==lastCount){txt('count',n);sound([n===0?1000:610],.129);lastCount=n}
    if(!n){
      show('count',false);screen='run';idleStart=now;show('tap',session.trial)
      txt('prompt','วิ่งอยู่กับที่เพื่อไปต่อ')
    }
  }else if(screen==='run'){
    const speed=session.trial?(now-lastTap<510?3.58:0):cam.motion.velocity(now)
    if(speed)idleStart=now
    if(!session.trial&&now-idleStart>30000)return pause()
    if(session.update(dt,speed))reward()
    show('prompt',!speed&&!session.trial)
    if(session.trial)txt('tap',speed?'แตะต่อไป!':'แตะรัว ๆ เพื่อวิ่ง')
    hud()
    if(session.completed)finish()
  }
}
function frame(now){
  if(!document.hidden&&!glLost){
    const dt=Math.min(.25,Math.max(0,(now-last)*.001))
    if(screen==='run'&&session.speed&&dt>.05&&dt<.22&&world.maxPixels>580000){
      world.slowFrames=(world.slowFrames||0)+1
      if(world.slowFrames>=36){
        world.maxPixels=560000;world.frameLimit=24;resize()
      }
    }else if(world.slowFrames)world.slowFrames=Math.max(0,world.slowFrames-.5)
    if(screen==='run'&&now-last>1500)pause()
    update(now,dt)
    let menu=screen==='home'||screen==='setup'||(screen==='error'&&!restoring)
    const fps=overlay||reduced&&menu?3:menu?24:screen==='run'&&session.speed?world.frameLimit:24
    if(now-lastDraw>1000/fps-1.6){
      lastDraw=now
      drawTime=reduced?0:now*.001
      world.draw(drawTime,menu?{menu:true,distance:0,phase:0,speed:0,reduced}:session)
    }
  }
  last=now
  requestAnimationFrame(frame)
}
function leave(){
  if(['count','run','setup'].includes(screen)){
    if(screen==='setup'&&!restoring)home();else pause()
  }
  release()
}
try{
  world=new World($('view'))
  window.addEventListener('resize',resize)
  window.addEventListener('pagehide',leave)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else{last=performance.now();resize()}})
  $('view').addEventListener('webglcontextlost',e=>{e.preventDefault();leave();glLost=true;show('loading');txt('loading','กำลังโหลดภาพเกมอีกครั้ง…')})
  $('view').addEventListener('webglcontextrestored',()=>{resize();glLost=false;show('loading',false)})
  resize();home();show('loading',false)
  requestAnimationFrame(frame)
}catch(e){
  console.error(e)
  txt('loading','แสดงภาพ 3 มิติไม่ได้ ลองเปิดใน Safari หรือ Chrome ที่รองรับ WebGL 2')
}
