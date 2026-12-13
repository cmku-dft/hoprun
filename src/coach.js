// Joint directions for a front-facing instructor, in the same rig as the player.
function guidePose(key,t){
  const beat=t*Math.PI*(key==='punch'?1.55:key==='jack'?1.4:1)
  const s=Math.sin(beat),rise=.5-.5*Math.cos(beat),squat=key==='squat'?rise:0
  const jack=key==='jack'?rise:0,raise=key==='reach'?rise:jack
  const turn=key==='turn'?s:0,lean=key==='lean'?s:0
  const travel=key==='step'?s:0
  const limb=[-1,1].map(side=>{
    const kick=key==='knees'?Math.max(0,side*s):0
    const punch=key==='punch'?Math.max(0,side*s):0
    const theta=raise*2.86+.15
    const elbow=[side*.09,-.6+.98*raise+.56*punch+.8*squat+.86*Math.abs(turn),.06+.77*punch+.67*squat+.42*Math.abs(turn)]
    return {
      arm:[side*(Math.sin(theta)+punch*.58+Math.abs(turn)*.21),-Math.cos(theta)+.93*punch+.82*squat+.56*Math.abs(turn),punch*.57+.49*squat+.33*Math.abs(turn)],
      elbow,palm:elbow,
      thigh:[side*(jack*.62+.12*squat)+travel*.32,-.84+.76*kick+.55*squat,.96*kick+.83*squat],
      shin:[side*jack*.65+travel*.24,-.84,-.78*squat-.16*kick],
      foot:[0,0,1]
    }
  })
  return {limb,sitting:key==='squat',reach:[true,true],kneeUp:[true,true],spread:true,lean:-lean*.38,bend:squat*.23,
    twist:turn*.56,turn:-turn*.35,roll:-lean*.2,center:travel*.83,lift:jack*.26}
}
const poses={
  run:'M5 15L12 10L20 15L28 10M12 10L15 21L8 29M15 21L22 20L26 28',
  squat:'M7 11L16 11L28 13M16 11L11 21L23 21L21 29M11 21L8 29',
  punch:'M6 9L8 16L15 12L29 12M15 12L15 21L8 29M15 21L24 29',
  lean:'M4 21L8 13L18 9L23 4M8 13L16 21L9 29M16 21L24 29',
  knees:'M6 17L15 11L23 16M15 11L15 21L12 29M15 21L23 17L25 24',
  jack:'M5 5L16 14L27 5M16 14V20L6 29M16 20L26 29',
  turn:'M6 12L15 13L25 17M15 13L17 21L10 29M17 21L24 29M23 5L28 9L23 11',
  reach:'M8 4L8 11L16 14L24 11V4M16 14V21L13 29M16 21L19 29',
  step:'M4 13H27M13 13L13 21L9 29M13 21L27 29',
  dance:'M4 14L13 12L26 5M13 12L17 21L10 29M17 21L25 24L27 19',
  walk:'M7 18L16 11L24 18M16 11V21L8 29M16 21L23 29'
}
function poseIcon(key){
  const x={lean:7,run:11,step:13,dance:12,squat:18}[key]||16
  const color=['#1766bd','#753eb4','#cb3860','#047d78'][Math.max(0,drills.indexOf(key))%4]
  return '<svg class="poseIcon" viewBox="-3 -3 38 38" aria-hidden="true"><rect x="-3" y="-3" width="38" height="38" rx="10" fill="'+color+'"/><path d="'+poses[key]+'" fill="none" stroke="white" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+x+'" cy="5" r="4" fill="#ffde49"/></svg>'
}
function stopVoice(){
  try{window.speechSynthesis?.cancel()}catch{}
}
function sayMove(key,next=false){
  if(!prefs.voice)return
  try{
    const synth=window.speechSynthesis
    if(!synth)return
    const voice=synth.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(prefs.language))
    if(!voice)return
    stopVoice()
    const line=new SpeechSynthesisUtterance((next?tr('nextMove')+' ':'')+tr('cues')[key])
    line.lang=voice.lang;line.voice=voice;line.rate=1.03
    synth.speak(line)
  }catch{}
}
function modeBar(){
  $('modes').setAttribute('aria-label',tr('modeLabel'))
  Array.from($('modes').children).forEach((el,i)=>{
    el.querySelector('span').textContent=tr('modes')[i]
    el.setAttribute('aria-pressed',String(el.dataset.act===prefs.mode))
  })
  const title=prefs.mode==='free'?tr('start'):prefs.mode==='quick'?tr('moves')[prefs.drill]:tr('go')+' • '+tr('adventure')
  qs('.start').innerHTML=icon('camera')+title
  qs('.start').classList.toggle('workoutStart',prefs.mode!=='free')
}
function voiceButton(){
  return button('voice',icon('audio')+tr('coachVoice')+' <b>'+tr(prefs.voice?'voiceOn':'voiceOff')+'</b>','voiceToggle')+'<p class="sub voiceNote">'+tr('voiceHint')+'</p>'
}
function pickMode(mode){
  if(mode==='free'){prefs.mode=mode;return sync()}
  const note='<p class="autoNote">'+tr(mode==='quick'?'fixedMove':'autoMove')+'</p>'
  if(mode==='quick'){
    const menu=drills.map(key=>button('drill-'+key,poseIcon(key)+'<span>'+tr('moves')[key]+'<small>'+tr(substitute[key]?'needKnees':'upperOK')+'</small></span>','option'+(prefs.drill===key&&prefs.mode==='quick'?' active':''))).join('')
    dialog(mode,tr('chooseDrill'),'<div class="drillGrid">'+menu+'</div>'+note+voiceButton())
  }else{
    const plan=route(mode,null,prefs.minutes*60)
    const rows=plan.map(({key,start,end})=>'<div class="tourRow">'+poseIcon(key)+'<span>'+tr('scenes')[key]+'<small>'+tr('moves')[key]+'</small></span><b>'+clock(end-start)+'</b></div>').join('')
    dialog(mode,tr('routeTitle')+' · '+prefs.minutes+' '+tr('min'),'<div class="routeList">'+rows+'</div>'+note+voiceButton()+button('selectTour',tr('chooseRoute')))
  }
}
function setStage(now,force=false){
  const w=session.workout,m=cam.motion
  if(!w||!w.select(session.elapsed,m,session.trial,now,force))return
  session.resetPace();session.cancelItem()
  show('pickup',false);show('handHints',false);show('wind',false)
  if(!session.trial)m.beginRun()
  lastTap=-1e4
  session.jackMark=m.jacks
  session.coach=w.key
  session.cue=null
  show('prepareMove',false);show('prompt',false)
  if(w.spoken!==w.key||force)sayMove(w.key)
  w.spoken=''
}
function workoutHud(now){
  const w=session.workout
  if(!w)return
  const seconds=Math.ceil(w.stage.end-session.elapsed)
  const previewNext=screen==='run'&&seconds<=3&&w.next
  const count=screen==='count'
  const key=w.key
  const label=w.plan.length>1?tr('stage')+' '+(w.index+1)+'/'+w.plan.length:tr('quick')
  txt('stageName',label+' · '+clock(Math.max(0,seconds)))
  txt('exerciseName',tr('moves')[key])
  let hint=tr('cues')[key]
  if(!session.trial&&session.view==='align')hint=tr('find')
  else if(!session.trial&&w.needsKnees&&session.view==='upper')hint=tr('showKnees')
  else if(w.detector.phase==='return')hint=tr(key==='squat'?'stand':'down')
  else if(w.fallback)hint=tr('altMove')+' · '+hint
  txt('coachHint',hint)
  txt('repCount',w.stageCount)
  txt('repLabel',tr(w.running?'stepsUnit':'reps'))
  $('repBadge').classList.toggle('hit',now<w.flash)
  show('prepareMove',!!previewNext)
  if(previewNext)show('plus',false)
  show('pace',false);show('moves',!session.trial&&!count)
  show('totalJacks',false)
  show('prompt',false)
  if(previewNext){
    const next=w.resolve(w.next.key)
    txt('prepareMove',tr('nextMove')+'  '+tr('moves')[next]+'  ·  '+seconds)
    session.coach=next
    if(w.spoken!==next){sayMove(next,true);w.spoken=next}
    if(w.tick!==seconds){sound([690],.06);w.tick=seconds}
  }else session.coach=key
  if(session.trial)txt('tap',w.running?tr(session.speed?'more':'tap'):tr('tapRep'))
  if(!w.running&&!count&&now>=w.flash){
    const single=['squat','jack','reach'].includes(key)
    if(single&&previewNext){session.cue=null;return}
    const side=w.detector.side?-w.detector.side:w.stageCount%2?1:-1
    const kind={squat:'log',punch:'pop',turn:'fruit',lean:'gem',knees:'stone',step:'stone'}[key]||'medal'
    session.cue={kind,x:single?.5:.5+side*.31,y:single?.442:(key==='knees'||key==='step'?.62:.5),
      approach:1,scale:Math.min(.132,.19*innerWidth/innerHeight)}
  }else session.cue=null
}
