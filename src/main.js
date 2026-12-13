import {World,places} from './world'
import {animals} from './hero'
import {CameraInput} from './motion'
import {Music} from './music'
import {Run,kcal} from './run'
import {Workout,route,drills} from './workout'
const $=id=>document.getElementById(id),icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const thumbs=/*THUMBNAILS*/[]
const txt=(id,t)=>{if($(id).textContent!==String(t))$(id).textContent=t}
const show=(id,visible=true)=>{$(id).hidden=!visible}
const pad=n=>String(n).padStart(2,'0'),clock=sec=>pad(Math.floor(sec/60))+':'+pad(Math.floor(sec%60))
const readLocal=(key,d)=>{try{return JSON.parse(localStorage.getItem('hoprun.v1.'+key))??d}catch{return d}}
const saveLocal=(key,data)=>{try{localStorage.setItem('hoprun.v1.'+key,JSON.stringify(data))}catch{}}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let prefs={mode:'free',drill:'squat',voice:true,place:0,animal:0,minutes:3,sound:true,music:true,language:"th",front:false,...readLocal('settings',{})}
const choices=[1,3,5,10,15,20]
if(prefs.language!=='en')prefs.language='th'
if(!['free','adventure','quick'].includes(prefs.mode))prefs.mode='free'
if(!drills.includes(prefs.drill))prefs.drill='squat'
let words=copyBook[prefs.language]
const tr=key=>words[key]
const mapTitle=()=>tr('place')[prefs.place]
const friend=()=>tr('friends')[prefs.animal]
const qs=s=>document.querySelector(s)
const setLabel=(selector,text)=>qs(selector).setAttribute('aria-label',text)
function localize(){
  const en=prefs.language==='en'
  words=copyBook[prefs.language]
  document.documentElement.lang=prefs.language
  document.title=tr('title')
  txt('language',en?'ไทย':'EN')
  $('language').lang=en?'th':'en'
  const labels={history:'history',help:'help',lang:'lang',prev:'prev',next:'next',preview:'preview',pause:'pause',mirror:'switch'}
  for(const [action,key] of Object.entries(labels))setLabel('[data-act="'+action+'"]',tr(key))
  setLabel('#view',tr('route'))
  qs('.map small').textContent=tr('map')
  qs('.goal small').textContent=tr('goal')
  modeBar()
  qs('.demo').innerHTML=icon('gamepad')+tr('demo')
  qs('#totalJacks span').textContent=tr('jack')
  txt('tap',tr('tap'))
}
if(!choices.includes(prefs.minutes))prefs.minutes=3
if(![0,1,2].includes(prefs.place))prefs.place=0
if(![0,1,2].includes(prefs.animal))prefs.animal=0
let stats=readLocal('history',{stars:0,seconds:0,tours:0})
if(!Number.isFinite(stats.stars)||!Number.isFinite(stats.seconds)||!Number.isFinite(stats.tours))stats={stars:0,seconds:0,tours:0}
// Previously the displayed round clock and detected running time were identical.
if(!Number.isFinite(stats.playSeconds))stats.playSeconds=stats.seconds
const panel=$('panel'),preview=$('monitor'),cam=new CameraInput($('feed'))
let world,session=null,screen='home',overlay='',context,restoring=false
let last=0,lastTap=-1e4,lastDraw=-1e3,startAt=0,drawTime=0,lastCount=0,watch
let streamReady=0,glLost=false,showJackUntil=0
let music,tapRate=110
function musicLabel(){
  const label=tr(prefs.music?'musicOff':'musicOn')
  $('music').setAttribute('aria-label',label)
  $('music').setAttribute('aria-pressed',String(prefs.music))
  const toggle=qs('#panel [data-act="music"]')
  if(toggle)toggle.innerHTML=icon('note')+label
}
function stopMusic(){
  music?.stop();music=null
}
function audioOn(){
  if(!prefs.sound&&!prefs.music)return
  try{
    context??=new (window.AudioContext||window.webkitAudioContext)()
    if(context.state!=='running')context.resume().catch(()=>{})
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
  localize()
  world.switch(prefs.place,prefs.animal)
  txt('mapName',mapTitle());txt('goalText',prefs.minutes+' '+tr('min'));txt('heroName',friend())
  $('thumb').src=thumbs[prefs.place];txt('bank',stats.stars)
  musicLabel()
  $('sound').innerHTML=icon(prefs.sound?'audio':'mute')
  $('sound').setAttribute('aria-label',tr(prefs.sound?'soundOff':'soundOn'))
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
  show('coverage',false)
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
  panel.dataset.screen=type
  panel.innerHTML=(close?'<button class="close" aria-label="'+tr('close')+'" data-act="close">'+icon('close')+'</button>':'')+'<h2 id="title">'+title+'</h2>'+body
  show('modal');panel.scrollTop=0;panel.focus({preventScroll:true})
}
function home(){
  release()
  cam.stop();detach();hideDialog();session=null
  screen='home';show('home');show('game',false);sync()
}
function options(which){
  if(which==='goal'){
    dialog(which,tr('chooseTime'),'<div class="grid">'+choices.map(n=>button('min'+n,n+' '+tr('min'),'option'+(n===prefs.minutes?' active':''))).join('')+'</div><p class="sub">'+tr('timerHint')+'</p>')
  }else if(which==='map'){
    dialog(which,tr('chooseMap'),tr('place').map((name,i)=>button('place'+i,'<img alt="" src="'+thumbs[i]+'">'+name+(i===prefs.place?icon('star'):''),'option mapRow'+(i===prefs.place?' active':''))).join(''))
  }else if(which==='history'){
    dialog(which,tr('records'),'<div class="stats"><div><small>'+tr('stars')+'</small><strong>'+icon('star')+stats.stars+'</strong></div><div><small>'+tr('tours')+'</small><strong>'+stats.tours+'</strong></div></div><p>'+tr('duration')+' '+Math.floor(stats.playSeconds/60)+' '+tr('min')+' '+Math.floor(stats.playSeconds%60)+' '+tr('sec')+'</p><p class="sub">'+tr('local')+'</p>'+button('close',tr('return')))
  }else{
    dialog('help',tr('help'),tr('steps').map((t,i)=>'<div class="step"><em>'+(i+1)+'</em>'+t+'</div>').join('')+'<p class="sub">'+tr('privacy')+'</p>'+button('close',tr('gotIt')))
  }
}
function start(trial){
  session=new Run(prefs.minutes*60,trial);session.reduced=reduced
  session.workout=prefs.mode==='free'?null:new Workout(prefs.mode,prefs.drill,session.goal)
  session.jacks=0;session.front=session.workout?true:!trial&&prefs.front===true
  if(session.workout){
    try{window.speechSynthesis?.getVoices()}catch{}
  }
  if(trial)countdown()
  else setup(false)
}
function setup(resume){
  restoring=resume
  screen='setup';streamReady=0
  show('game',false);show('home')
  cam.stop();detach()
  dialog('setup',tr(resume?'againReady':'getReady'),'<div id="holder"></div><div id="status" role="status">'+tr('camera')+'</div><p>'+tr('guide')+'</p><p class="sub">'+tr('privacyShort')+'</p>'+(resume?'':button('demo',icon('gamepad')+tr('demo'),'link')))
  $('holder').append(preview);preview.className='setup';show('monitor')
  preview.querySelector('i').style.width='0'
  cam.open(()=>{
    streamReady=performance.now()
    txt('status',tr('find'))
  },cameraError,()=>cameraError(new Error('lost')),()=>txt('status',tr('loading')))
}
function cameraError(e){
  if(screen==='run'||screen==='count')restoring=true
  release();cam.stop();detach()
  screen='error';show('game',false)
  const kind=e.message==='model'?'modelHelp':e.message==='secure'?'secure':e.name==='NotAllowedError'?'denied':e.name==='NotFoundError'?'missing':e.message==='lost'?'lost':'unknown'
  dialog('error',tr(kind==='modelHelp'?'model':'error'),'<p>'+tr(kind)+'</p>'+button('retry',icon('camera')+tr('retry'))+(restoring?button('end',tr('end'),'link'):button('demo',tr('demo'),'link')))
}
function viewLabel(){
  qs('#mirror span').textContent=tr(session.front?'rear':'front')
  $('mirror').setAttribute('aria-label',tr('switch')+' • '+qs('#mirror span').textContent)
  $('mirror').setAttribute('aria-pressed',String(!!session.front))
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
  txt('target',tr('target')+' '+prefs.minutes+' '+tr('min'))
  show('moves',false);show('wind',false);show('pace',false)
  $('pace').dataset.zone=''
  session.resetPace();showJackUntil=0;viewLabel()
  qs('#totalJacks b').textContent=session.jacks
  session.rig=cam.motion.rig
  show('count');screen='count';lastCount=0;lastTap=-1e4
  show('training',!!session.workout);show('totalJacks',!session.workout)
  $('game').classList.toggle('guided',!!session.workout)
  setStage(performance.now(),true);workoutHud(performance.now())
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
  stopMusic()
  if(session?.workout){stopVoice();session.coach=null;session.cue=null}
  show('training',false)
  show('wind',false);show('pace',false)
  session?.resetPace();session?.cancelItem();show('pickup',false);show('handHints',false)
  if(watch){watch.release().catch(()=>{});watch=null}
}
function pause(){
  if(!session||!['run','count','setup','error','paused'].includes(screen))return
  release();cam.stop();detach();session.speed=0
  screen='paused';show('game');show('home',false)
  show('count',false);show('tap',false);show('prompt',false)
  session.rig=null
  dialog('paused',tr('break'),summary()+(session.workout?voiceButton():'')+button('music',icon('note')+tr(prefs.music?'musicOff':'musicOn'),'link musicLink')+button('resume',icon('play')+tr('resume'))+button('end',tr('end'),'link'),false)
}
function summary(){
  const detected=session.trial||session.workout&&!session.active?'':'<div class="bonusLine">'+tr('runTime')+' '+clock(session.active)+'</div>'
  const w=session.workout
  const breakdown=w?.total?'<div class="repList">'+Object.entries(w.counts).map(([key,n])=>'<span>'+tr('moves')[key]+' ×'+n+'</span>').join('')+'</div>':''
  const onlyRun=w?.plan.length===1&&w.plan[0].key==='run'
  const jacks=w?'<div><small>'+tr(onlyRun?'stepsUnit':'reps')+'</small><strong>'+(onlyRun?w.totalSteps:w.total)+'</strong></div>':session.trial?'':'<div><small>'+tr('jack')+'</small><strong>'+session.jacks+'</strong></div>'
  const combo=session.bestCombo>1?'<div class="bonusLine combo">'+tr('bestCombo')+' ×'+session.bestCombo+'</div>':''
  const items=session.hits?'<div class="bonusLine">'+tr('items')+' '+session.hits+' · '+tr('itemBonus')+' +'+session.itemStars+icon('star')+'</div>':''
  return '<div class="stats"><div><small>'+tr('playTime')+'</small><strong>'+clock(session.elapsed)+'</strong></div><div><small>'+tr('score')+'</small><strong>'+icon('star')+session.total+'</strong></div>'+jacks+'</div>'+detected+breakdown+items+combo
}
function finish(){
  release();cam.stop();detach()
  if(!session||screen==='result')return
  session.speed=0;session.rig=null;screen='result';show('home',false);show('game',false)
  if(!session.trial){
    stats.stars+=session.total;stats.seconds+=session.active;stats.playSeconds+=session.elapsed
    if(session.completed)stats.tours++
    saveLocal('history',stats)
  }
  sound([523,659,784,1047],.132);result()
}
function result(){
  const detail=session.trial?'<p class="sub">'+tr('demoNote')+'</p>':session.active>0?button('energy',tr('parent'),'link'):''
  dialog('result',tr(session.completed?'complete':'summary'),'<p>'+friend()+' • '+mapTitle()+'</p>'+summary()+detail+button('again',tr('replay'))+button('home',tr('home'),'link'),false)
}
function energy(){
  dialog('energy',tr('energy'),'<p class="sub">'+tr('parents')+'<br>'+tr('ephemeral')+'</p><div id="energy"><label>'+tr('age')+'<select id="age"><option value="">'+tr('choose')+'</option>'+['6–9','10–12','13–15','16–18'].map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+'</select></label><label>'+tr('sex')+'<select id="sex"><option value="">'+tr('choose')+'</option><option value="m">'+tr('male')+'</option><option value="f">'+tr('female')+'</option></select></label><label class="wide">'+tr('weight')+'<input type="number" inputmode="decimal" min="1" max="300" step="0.1" id="kg" autocomplete="off" placeholder="'+tr('input')+'"></label><div class="wide" id="estimate" aria-live="polite">— kcal</div></div><p class="sub">'+tr('kcal')+' '+clock(session.active)+' • '+tr('note')+'</p>'+button('back',tr('back')))
  $('energy').oninput=()=>{
    const r=$('age').value!==''?kcal(session.active,+$('age').value,$('sex').value,+$('kg').value):null
    txt('estimate',(r?'≈ '+r:'—')+' kcal')
  }
}
// The streaks travel toward the screen edge, leaving the runner unobscured.
for(let i=0;i<18;i++){
  const line=document.createElement('i')
  line.style.cssText='--angle:'+(i*20+7)+'deg;--lag:-'+((i*197)%537)+'ms;--thick:'+(2+i%3)+'px'
  $('wind').append(line)
}
function paceHud(){
  const {zone,charge,turbo,trial,cadence}=session
  const box=$('pace')
  if(box.dataset.zone!==zone){
    box.dataset.zone=zone
    txt('zone',tr(zone))
    $('wind').dataset.zone=zone
    show('wind',!reduced&&turbo)
    if(turbo&&!session.announced)sound([587,740,880,1175],.075)
  }
  txt('unit',tr(trial?'taps':'spm'))
  txt('cadence',(trial||!cadence?'':'≈')+Math.round(cadence))
  const level=Math.round(Math.min(1,cadence/215)*100)
  if(box.dataset.power!==String(level)){
    box.dataset.power=level
    $('needle').style.width=level+'%'
  }
  session.announced=turbo||!!(session.announced&&charge>=5-1e-6)
  $('charge').classList.toggle('held',session.dip>0)
  show('charge',charge>0)
  if(charge){
    qs('#charge i').style.width=(charge*20)+'%'
    txt('chargeText',turbo?tr('double'):tr('boost')+' '+(session.dip?'Ⅱ':Math.ceil(5-charge)))
  }
}
function hud(){
  txt('time',clock(session.elapsed))
  txt('points',session.total)
  $('progress').style.width=(session.elapsed/session.goal*100)+'%'
}
const pickup=$('pickup'),ring=qs('.countRing')
for(let i=0;i<10;i++){
  const shard=document.createElement('i')
  shard.style.setProperty('--ray',i*36+'deg')
  pickup.append(shard)
}
// Mirror the two wrists relative to the torso. These guides show which
// side to reach toward. A fresh pose, not a pixel-perfect collision, scores.
const hints=Array.from($('handHints').children)
function handHints(item,motion,now){
  const rig=motion.rig
  const visible=!!(!item.hit&&!session.trial&&motion.frame?.body&&motion.current(now)&&!rig.spread)
  if(!visible)pickup.classList.remove('near')
  show('handHints',visible)
  if(!visible)return
  let close=false
  for(let i=0;i<2;i++){
    const hand=rig.hands[i],hint=hints[i]
    hint.hidden=!hand
    if(!hand)continue
    const distance=(i?1:-1)*hand.x
    const reach=Math.max(0,Math.min(1,(distance-.42)/.62))
    const high=Math.max(0,Math.min(1,1+hand.y))
    const x=.5+(i?1:-1)*(.137+reach*(Math.abs(item.x-.5)-.137))
    const y=.64+(item.y-.64)*high
    hint.style.left=x*100+'%';hint.style.top=y*100+'%'
    hint.classList.toggle('match',i===item.side)
    if(i===item.side&&high>.34&&(distance>.63||hand.y>-.27))close=true
  }
  pickup.classList.toggle('near',close)
}
function itemHud(now,motion){
  const award=session.updateItem(now,motion)
  const item=session.item
  if(!item){show('pickup',false);show('handHints',false);return}
  if(award)itemSound(item.kind)
  const w=$('app').clientWidth,h=$('app').clientHeight
  const narrow=w/h<.82
  const fraction=Math.max(0,Math.min(1,(now-item.start)/item.life))
  const approach=reduced?1:1-(1-Math.min(1,fraction*2.15))**3
  const size=Math.min(147,w*.237,h*.218)
  const offset=narrow ? .327 : Math.min(.295,Math.max(.215,.34*h/w))
  if(!item.hit||!item.scale){
    if(!item.scale)item.useKnee=item.kind==='gem'&&session.view!=='upper'&&motion.frame?.knees
    if(session.view==='upper')item.useKnee=false
    item.approach=approach
    item.x=.5+(item.side?1:-1)*offset*(.69+.31*approach)
    item.y=(narrow ? .418 : .48)-(1-approach)*.092+(reduced?0:Math.sin(now*.004)*.013)
    item.scale=size/h*(.57+.43*approach)
  }
  handHints(item,motion,now)
  const pixels=item.scale*h
  pickup.style.width=pixels+'px';pickup.style.height=pixels+'px'
  pickup.style.left=(100*item.x)+'%';pickup.style.top=(100*item.y)+'%'
  pickup.dataset.kind=item.kind
  pickup.classList.toggle('burst',!!item.hit)
  ring.style.strokeDashoffset=fraction*100
  pickup.disabled=!session.trial||!!item.hit
  txt('pickupLabel',session.trial?tr('tapItem'):tr(item.useKnee?'liftLeg':item.kind)[item.side])
  txt('pickupScore','+'+item.award+' ★')
  txt('streak',session.combo>1?tr('combo')+' ×'+session.combo:'')
  show('pickup')
}
function itemSound(kind){
  sound(kind==='rock'?[196,392,784]:kind==='gem'?[784,988,1175]:[659,784,988,1319],.068)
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
  if(!session?.trial||screen!=='run')return
  const now=performance.now(),interval=now-lastTap
  if(interval<95)return
  tapRate=interval>850?100:Math.min(240,60000/interval)
  lastTap=now
}
document.addEventListener('pointerdown',e=>{
  if(['pause','collect'].includes(e.target.closest('[data-act]')?.dataset.act))return
  if(e.isPrimary)move()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(overlay)closeDialog();else if(screen!=='home')pause();return}
  if(overlay)return
  if(screen==='run'&&session.trial&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
    e.preventDefault()
    if(!e.repeat&&session.item?.side===(e.key==='ArrowLeft'?0:1))action('collect')
    return
  }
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
  if(['free','adventure','quick'].includes(a)){audioOn();return pickMode(a)}
  if(a==='voice'){
    prefs.voice=!prefs.voice
    if(!prefs.voice)stopVoice()
    else sayMove(session?.workout?.key||(prefs.drill==='dance'?'reach':prefs.drill))
    qs('.voiceToggle b').textContent=tr(prefs.voice?'voiceOn':'voiceOff')
    saveLocal('settings',prefs);return
  }
  if(a==='selectTour'||a.startsWith('drill-')){
    prefs.mode=a==='selectTour'?'adventure':'quick'
    if(prefs.mode==='quick')prefs.drill=a.slice(6)
    hideDialog();return sync()
  }
  if(a==='collect'){
    if(screen==='run'&&session?.trial&&session.collect(performance.now()))itemSound(session.item.kind)
    return
  }
  if(a==='tap'){move();return}
  if(a==='lang'){
    prefs.language=prefs.language==='en'?'th':'en'
    return sync()
  }
  if(a==='mirror'&&session&&!session.trial){
    session.front=!session.front
    if(!session.workout)prefs.front=session.front
    saveLocal('settings',prefs);viewLabel()
    return
  }
  if(a==='music'){
    prefs.music=!prefs.music
    if(prefs.music)audioOn();else stopMusic()
    musicLabel();saveLocal('settings',prefs)
    return
  }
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
const feed=$('feed')
function fitFeed(){
  if(feed.videoWidth&&feed.videoHeight)preview.style.setProperty('--ratio',feed.videoWidth/feed.videoHeight)
}
feed.addEventListener('loadedmetadata',fitFeed)
feed.addEventListener('resize',fitFeed)
function cameraHud(motion,now){
  const seen=motion.current(now)&&motion.frame?.body
  preview.classList.toggle('tracking',!!seen)
  const view=!seen?'align':!motion.frame.knees?'upper':motion.frame.feet?'full':'knees'
  if(session.pendingView!==view){session.pendingView=view;session.viewSince=now}
  if(!session.view||now-session.viewSince>320)session.view=view
  txt('coverage',tr(session.view))
  show('coverage',screen!=='setup')
}
function update(now,dt){
  const motion=cam.motion
  if(['setup','count','run'].includes(screen)&&!session.trial&&streamReady){
    cam.tick(now)
    preview.querySelector('i').style.width=(motion.level*100)+'%'
    cameraHud(motion,now)
    if(now-Math.max(streamReady,cam.lastSample)>5500)return cameraError(new Error('lost'))
    if(now-cam.latest>6400)return cameraError(new Error('model'))
    if(motion.current(now)&&motion.frame?.body)session.rig=motion.rig
    else if(now-motion.lastBody>360)session.rig=null
  }
  if(screen==='setup'&&streamReady){
    if(now-streamReady>90000){if(restoring)pause();else home();return}
    txt('status',tr(motion.current(now)?motion.action:'wait'))
    $('status').classList.toggle('ready',!!motion.frame?.aligned)
    if(motion.ready&&motion.current(now))countdown()
  }else if(screen==='count'){
    setStage(now);workoutHud(now)
    let n=Math.max(0,Math.ceil((startAt-now)/1000))
    if(n!==lastCount){txt('count',n);sound([n===0?1000:610],.129);lastCount=n}
    if(!n){
      show('count',false);screen='run';show('tap',session.trial)
      show('moves',!session.trial);show('pace',!session.workout);paceHud()
      session.jackMark=motion.jacks
      motion.beginRun()
    }
  }else if(screen==='run'){
    const w=session.workout
    setStage(now)
    if(w){
      w.oldPhase=session.phase
      if(session.rig)session.rig.sitting=w.key==='squat'
    }
    const speed=w&&!w.running?0:session.trial?(now-lastTap<Math.min(880,Math.max(510,84000/tapRate))?1:0):motion.velocity(now)
    const trackingGap=!session.trial&&(!motion.frame?.body||!motion.current(now))&&now-motion.lastRun<950
    const walk=w?.key==='walk'
    const spm=session.trial?tapRate:motion.pace*60
    if(session.update(dt,speed,walk?Math.min(110,spm):spm,trackingGap,walk))reward()
    if(!w||w.running&&w.key!=='walk')itemHud(now,motion)
    if(w&&w.score(session,motion,now,lastTap))reward()
    paceHud()
    if(prefs.music&&context?.state==='running'){
      music??=new Music(context,prefs.place)
      music.tick(session.zone)
    }
    hud()
    if(w)workoutHud(now)
    else if(session.trial)txt('tap',tr(speed?'more':'tap'))
    else{
      if(motion.jacks>session.jackMark){
        session.jacks+=motion.jacks-session.jackMark;session.jackMark=motion.jacks
        qs('#totalJacks b').textContent=session.jacks
        sound([698,880,1175],.093);session.spark=1;showJackUntil=now+880
      }
      const key=now<showJackUntil?'jack':!motion.current(now)?'wait':speed?'running':motion.action==='running'?'ready':motion.action
      if($('prompt').dataset.pose!==key)$('prompt').dataset.pose=key
      txt('prompt',tr(key)+(key==='jack'?' +1':''))
      show('prompt',key!=='running'&&(!session.item||['jack','lower','face','find'].includes(key)))
    }
    if(session.completed)finish()
  }
}
function frame(now){
  if(!document.hidden&&!glLost){
    const dt=Math.max(0,(now-last)*.001)
    if(screen==='run'&&session.speed&&dt>.05&&dt<.22&&world.maxPixels>580000){
      world.slowFrames=(world.slowFrames||0)+1
      if(world.slowFrames>=36){
        world.maxPixels=560000;world.frameLimit=24;resize()
      }
    }else if(world.slowFrames)world.slowFrames=Math.max(0,world.slowFrames-.5)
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
  $('view').addEventListener('webglcontextlost',e=>{e.preventDefault();leave();glLost=true;show('loading');txt('loading',tr('reload'))})
  $('view').addEventListener('webglcontextrestored',()=>{resize();glLost=false;show('loading',false)})
  resize();home();show('loading',false)
  requestAnimationFrame(frame)
}catch(e){
  console.error(e)
  txt('loading',tr('unsupported'))
}
