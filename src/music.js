// Original eight-bar themes, one eighth-note per cell. Zero sustains a rest.
// Each level adds an instrumental layer without restarting the phrase.
const themes=[
  {bpm:116,key:60,bars:[0,4,5,3,0,3,4,0],wave:'triangle',notes:[
    [10,0,12,13,0,12,10,0],[9,0,8,0,7,0,9,0],
    [8,0,10,12,0,10,8,0],[6,0,8,0,10,0,12,0],
    [10,0,12,13,0,15,13,0],[12,10,0,8,0,6,0,8],
    [9,0,12,0,9,8,7,0],[8,0,0,0,5,0,0,0]]},
  {bpm:128,key:62,bars:[0,5,3,4,0,5,1,4],wave:'triangle',notes:[
    [8,10,0,12,12,0,10,8],[6,0,0,8,10,0,8,0],
    [6,8,0,11,11,0,8,6],[5,0,7,9,0,12,0,0],
    [10,12,0,15,15,0,12,10],[8,0,0,10,13,0,12,0],
    [11,0,9,6,0,9,0,11],[12,0,9,0,7,0,0,0]]},
  {bpm:108,key:55,bars:[3,0,4,5,3,0,1,4],wave:'sine',notes:[
    [13,0,12,0,11,0,8,0],[10,0,0,12,0,10,8,0],
    [9,0,12,0,14,0,12,0],[13,0,0,10,0,8,0,0],
    [11,0,13,15,0,13,11,0],[12,0,10,0,8,0,5,0],
    [6,0,8,9,0,11,9,0],[7,0,0,0,5,0,0,0]]}
]
export class Music {
  constructor(ctx,map){
    this.ctx=ctx;this.theme=themes[map];this.index=0
    this.out=ctx.createGain();this.out.gain.value=.62;this.out.connect(ctx.destination)
    this.next=ctx.currentTime+.035
    this.noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.125),ctx.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  stop(){
    const t=this.ctx.currentTime,out=this.out
    out.gain.setTargetAtTime(.0001,t,.015)
    setTimeout(()=>out.disconnect(),260)
  }
  hz(degree){
    const n=degree-1
    const midi=this.theme.key+Math.floor(n/7)*12+[0,2,4,5,7,9,11][(n%7+7)%7]
    return 440*2**((midi-69)/12)
  }
  voice(t,dur,volume,wave,hz){
    const c=this.ctx,gain=c.createGain()
    let src
    if(wave==='hat'||wave==='clap'){
      src=c.createBufferSource();src.buffer=this.noise
      const filter=c.createBiquadFilter()
      filter.type=wave==='hat'?'highpass':'bandpass'
      filter.frequency.value=wave==='hat'?6600:1650
      src.connect(filter).connect(gain)
    }else{
      src=c.createOscillator()
      src.type=wave==='kick'?'sine':wave
      src.frequency.setValueAtTime(hz,t)
      if(wave==='kick')src.frequency.exponentialRampToValueAtTime(48,t+.095)
      src.connect(gain)
    }
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.linearRampToValueAtTime(volume,t+.009)
    if(wave==='sine'||wave==='triangle'){
      gain.gain.exponentialRampToValueAtTime(volume*.52,t+dur*.29)
      gain.gain.exponentialRampToValueAtTime(volume*.07,t+dur*.71)
    }else if(wave==='kick'){
      gain.gain.exponentialRampToValueAtTime(volume*.5,t+.052)
    }
    gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
    gain.connect(this.out)
    src.start(t);src.stop(t+dur+.01)
  }
  beat(t,index,zone){
    const {notes,bars,wave}=this.theme
    const bar=(index>>3)%8,beat=index%8,root=bars[bar]+1
    const lead=notes[bar][beat],fast=zone==='sprint'||zone==='turbo'
    const tone=(n,d,v,w='sine',delay=0)=>this.voice(t+delay,d,v,w,this.hz(n))
    if(lead){
      tone(lead,beat===0&&!notes[bar][1] ? .54 : .37,wave==='sine'?.104:.091,wave)
      tone(lead+7,.19,.022)
      if((index>>6)%2&&beat%4===0)tone(lead-2,.39,.034,'triangle')
    }
    if(beat===0||beat===4||beat===7||fast&&beat===3)tone(root-7+(beat===4?4:0),.46,.159,'triangle')
    if(beat===0&&wave==='sine')for(const n of [root,root+4])tone(n,1.2,.026,'sine',.042)
    if(beat===1||beat===5)for(const n of [root,root+2,root+4])tone(n,.215,.045,'triangle')
    if(beat===0||beat===4||fast&&beat%2===0)this.voice(t,.24,.25,'kick',155)
    if(beat===2||beat===6)this.voice(t,.122,.107,'clap')
    if(beat%2||fast)this.voice(t,.061,beat%2?.049:.022,'hat')
    if(zone==='turbo'){
      tone(root+7+[0,2,4,2][beat%4],.151,.042,'sine',.103)
      if(beat===6)this.voice(t+.09,.08,.065,'clap')
    }
  }
  tick(zone){
    const now=this.ctx.currentTime
    if(this.next<now)this.next=now+.015
    while(this.next<now+.195){
      this.beat(this.next,this.index++,zone)
      this.next+=30/(this.theme.bpm+({idle:0,jog:0,run:4,sprint:9,turbo:14}[zone]||0))
    }
  }
}
