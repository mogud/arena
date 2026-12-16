// Short, original Web Audio cues. The context is only opened on user input.
export class Sound {
  constructor(enabled) { this.enabled=enabled; this.ctx=null; this.jet=null }
  unlock() {
    if(!this.enabled || !window.AudioContext)return
    if(!this.ctx){
      this.ctx=new AudioContext()
      this.master=this.ctx.createGain()
      this.master.gain.value=.24
      this.master.connect(this.ctx.destination)
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  set(enabled) {
    this.enabled=enabled
    if(enabled)this.unlock()
    if(this.ctx)this.master.gain.setTargetAtTime(enabled?.24:0,this.ctx.currentTime,.024)
    if(enabled)this.tone(660,890,.11,.22,'sine')
  }
  tone(base,to,duration,level=.2,wave='sine',delay=0) {
    if(!this.enabled||!this.ctx)return
    const t=this.ctx.currentTime+delay
    const o=this.ctx.createOscillator(), g=this.ctx.createGain()
    o.type=wave
    o.frequency.setValueAtTime(base,t)
    o.frequency.exponentialRampToValueAtTime(to,t+duration*.77)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(level,t+.011)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    o.connect(g);g.connect(this.master);o.start(t);o.stop(t+duration+.03)
  }
  collect(combo) {
    const f=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51,1567.98][Math.max(0,combo-1)]
    this.tone(f*.93,f,.24,.4);this.tone(f*1.48,f*1.5,.18,.13,'sine',.05)
  }
  crash() { this.tone(145,37,.36,.4,'triangle'); this.tone(87,29,.45,.34,'sawtooth') }
  confirm() {this.tone(490,590,.11,.24);this.tone(730,790,.15,.17,'sine',.05)}
  start() {
    this.unlock()
    this.tone(65,260,.48,.24,'triangle')
    for(const [i,f] of [329,493,659].entries()) this.tone(f,f*1.02,.29,.22,'sine',i*.075)
  }
  finish() {
    for(const [i,f] of [392,494,587,784,988,784,1175].entries())this.tone(f,f,.48,.23,'triangle',i*.109)
  }
  engine(boost) {
    if(!this.enabled||!this.ctx)return
    if(boost&&!this.jet) {
      const j=this.ctx.createOscillator(), g=this.ctx.createGain()
      j.type='triangle';j.frequency.value=52;g.gain.value=0
      j.connect(g);g.connect(this.master);j.start()
      this.jet={j,g}
    }
    if(!this.jet||boost===this.fast)return
    this.fast=boost
    this.jet.g.gain.setTargetAtTime(boost?.16:0,this.ctx.currentTime,.074)
    this.jet.j.frequency.setTargetAtTime(boost?113:42,this.ctx.currentTime,.15)
    if(boost)this.tone(130,520,.42,.095,'triangle')
  }
}
