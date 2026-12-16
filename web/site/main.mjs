import { Flight, clamp, rooms, levels } from './flight.mjs'
import { hangar } from './sky.mjs'
import { $, on, lobby, randomName, read, store, notify, nickname, soundIcon } from './dom.mjs'
import { Steering } from './input.mjs'
import { Sound } from './sound.mjs'
import { Field } from './field.mjs'
import { Hud } from './hud.mjs'
import { Link, localEndpoint, hostKey } from './network.mjs'
import { Recorder, Tape, latest, storageReady } from './replay.mjs'
import { Panels } from './panels.mjs'
import { icon } from './icons.mjs'

const fixed = 1 / 30
const modal = $('modal')
const coarse = matchMedia('(pointer:coarse)')
const host = hostKey()

class Arena {
  constructor(game) {
    this.g = game
    const query = new URLSearchParams(location.search)
    const room = +query.get('room') - 1
    this.cfg = {
      name: nickname(read('name', '')) || randomName(),
      color: clamp(read('color', 0) | 0, 0, 5),
      level: clamp(read('level', 0) | 0, 0, 2),
      bots: clamp(read('bots', 5) | 0, 0, 15),
      sound: !!read('sound', true),
      motion: !!read('motion', !matchMedia('(prefers-reduced-motion:reduce)').matches),
      room: Number.isInteger(room) && room >= 0 && room < 4 ? room : 0,
      quality: read('quality', 'auto'),
    }
    this.host = host
    this.server = localEndpoint
    this.online = !!this.server
    this.input = new Steering()
    this.sound = new Sound(this.cfg.sound)
    this.c = $('space').getContext('2d', { alpha: false })
    this.field = new Field(this.c, $('map'), this.sound)
    this.hud = new Hud()
    this.panels = new Panels(this)
    this.recorder = new Recorder()
    this.saved = null
    this.metric = {
      frames: 0,
      steps: 0,
      cost: 0,
      peak: 0,
      since: performance.now(),
      fps: 0,
      hz: 0,
      meanUs: 0,
      peakUs: 0,
    }
    this.mode = 'lobby'
    this.net = null
    this.pending = false
    this.leanX = 0
    this.leanY = 0
    this.t = 0
    this.last = performance.now()
    this.prevMenu = -1
    lobby(this.cfg)
    this.bind()
    this.describe()
    $('splash').hidden = true
    $('lobby').hidden = false
    this.frame = this.frame.bind(this)
    requestAnimationFrame(this.frame)
  }
  get playing() {
    return this.mode !== 'lobby'
  }
  describe() {
    $('modeText').textContent = this.online
      ? '联机 · 0' + (this.cfg.room + 1) + ' ' + rooms[this.cfg.room]
      : '本地练习 · ' +
        (this.cfg.bots ? levels[this.cfg.level] + ' · ' + this.cfg.bots + ' 个机器人' : '自由飞行')
    $('playText').textContent = this.online ? '加入游戏' : '开始游戏'
    $('joinText').textContent = this.online ? '切换房间' : '联机大厅'
  }
  setSound(value) {
    this.cfg.sound = value
    store('sound', value)
    this.sound.set(value)
    soundIcon(value)
  }
  bind() {
    const p = this.panels
    on('play', () => this.join(false))
    on('watch', () => this.join(true))
    on('sound', () => this.setSound(!this.cfg.sound))
    on('guide', () => p.guide())
    on('settings', () => p.settings())
    on('multiplayer', () => p.hall())
    on('mode', () => p.hall())
    on('recordings', () => p.library())
    on('telemetry', () => p.monitor())
    on('net', () => p.monitor())
    on('board', () => p.board())
    on('menu', () => p.menu())
    on('prev', () => this.cycle(-1))
    on('next', () => this.cycle(1))
    on('follow', () => {
      this.who = this.who < 0 ? (this.g.order[0]?.i ?? -1) : -1
    })
    on('toggleReplay', () => this.toggleTape())
    on('speed', () => {
      const values = [0.5, 1, 1.5, 2]
      this.tape.speed = values[(values.indexOf(this.tape.speed) + 1) % values.length]
      $('speed').textContent = this.tape.speed + '×'
    })
    $('seek').oninput = () => {
      this.tape.seek(this.g, +$('seek').value)
      this.field.clear()
      this.updateTape()
    }
    $('openFile').onchange = async (e) => {
      const file = e.target.files[0]
      e.target.value = ''
      if (!file) return
      if (file.size > 1800000) return p.error('录像文件过大')
      try {
        this.replay(await file.arrayBuffer())
      } catch {
        p.error('无法读取，请使用 Lin Arena 导出的 .arena 录像')
      }
    }
    addEventListener('pointermove', (e) => {
      if (this.playing || coarse.matches) return
      this.leanX = e.clientX / innerWidth - 0.5
      this.leanY = e.clientY / innerHeight - 0.5
    })
    addEventListener('keydown', (e) => {
      if (
        modal.open ||
        e.isComposing ||
        e.repeat ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target.matches('input,select,textarea')
      )
        return
      if (e.code === 'KeyM') this.setSound(!this.cfg.sound)
      if (!this.playing) {
        if (e.code === 'Enter' && !e.target.closest('button,a')) this.join(false)
        return
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault()
        p.menu()
      }
      if (e.code === 'KeyL') {
        e.preventDefault()
        p.board()
      }
      if (this.observer) {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault()
          this.cycle(e.code === 'ArrowLeft' ? -1 : 1)
        }
        if (e.code === 'Space' && this.tape) {
          e.preventDefault()
          this.toggleTape()
        }
      }
    })
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now()
      if (!document.hidden) return
      this.input.clear()
      this.sound.engine(false)
      if (this.playing && this.mode !== 'online' && !modal.open && !this.g.rest) p.menu()
    })
    addEventListener('pagehide', () => {
      this.net?.close()
    })
  }
  cycle(dir) {
    const ids = [-1, ...this.g.order.map((p) => p.i)]
    this.who = ids[(ids.indexOf(this.who) + dir + ids.length) % ids.length]
    $('follow').blur()
  }
  join(observer = false) {
    if (this.pending) return
    this.sound.unlock()
    this.panels.close()
    this.observer = observer
    this.cfg.name = nickname($('name').value) || this.cfg.name
    store('name', this.cfg.name)
    $('name').value = this.cfg.name
    if (this.online) {
      this.pending = true
      $('play').disabled = $('watch').disabled = true
      this.panels.connecting()
      this.net = new Link(this.server, this.cfg, observer, {
        input: () => this.input,
        joined: (slot, resumed) => {
          this.g.me = slot
          if (!resumed) this.begin('online')
          else {
            $('reconnect').hidden = true
            notify('已恢复联机')
            this.field.clear()
          }
        },
        frame: (bytes, labels, jump) => {
          this.g.receive(bytes, jump)
          this.g.labels = labels
          this.record(bytes)
        },
        lost: (n) => {
          this.input.clear()
          $('reconnect').textContent = '连接中断 · 正在重连 ' + n
          $('reconnect').hidden = false
        },
        error: (message) => {
          this.home()
          notify(message, 4200)
        },
      })
      this.net.open()
    } else {
      this.g.start({ ...this.cfg, pilot: !observer })
      this.begin('local')
    }
  }
  begin(mode) {
    this.pending = false
    $('play').disabled = $('watch').disabled = false
    this.panels.close()
    this.mode = mode
    this.who = this.g.me
    this.acc = 0
    this.finished = false
    this.prevRound = -1
    this.hud.reset()
    this.field.clear()
    this.recorder.clear()
    if (mode !== 'replay') storageReady().catch(() => {})
    this.input.clear()
    this.sound.start()
    $('match').hidden = false
    $('lobby').hidden = true
    $('match').classList.toggle('observer', this.observer)
    if (mode === 'local') this.record(this.g.snapshot())
    this.last = performance.now()
    if (this.observer && mode !== 'replay') notify('全景观战 · 用左右箭头切换飞船')
  }
  record(frame) {
    const round = frame[4] + 256 * frame[5]
    if (this.recorder.round !== round) this.save()
    this.recorder.add(frame, this.g.labels, this.g.me)
  }
  save() {
    const rec = this.recorder
    if (rec.frames.length <= rec.saved || rec.duration < 0.5) return
    try {
      this.saved = rec.file()
      rec.saved = rec.frames.length
      latest(this.saved).catch(() => notify('当前浏览器无法持久保存，仍可下载录像'))
    } catch (e) {
      notify(e.message)
    }
  }
  home() {
    this.save()
    this.net?.close()
    this.net = null
    this.pending = false
    this.input.clear()
    this.input.enabled = false
    this.sound.engine(false)
    this.tape = null
    this.mode = 'lobby'
    this.prevMenu = -1
    this.panels.close()
    $('play').disabled = $('watch').disabled = false
    $('lobby').hidden = false
    $('match').hidden = true
    this.describe()
  }
  replay(file) {
    const tape = new Tape(file)
    if (this.playing) this.home()
    this.tape = tape
    this.observer = true
    this.g.me = tape.me
    this.begin('replay')
    tape.seek(this.g, 0)
    this.updateTape()
    $('speed').textContent = '1×'
  }
  toggleTape() {
    if (!this.tape) return
    const tape = this.tape
    if (tape.time >= tape.duration) {
      tape.seek(this.g, 0)
      this.field.clear()
      tape.paused = false
    } else tape.paused = !tape.paused
    this.updateTape()
    $('toggleReplay').blur()
  }
  updateTape() {
    const btn = $('toggleReplay')
    btn.innerHTML = icon(this.tape.paused ? 'play' : 'pause')
    btn.setAttribute('aria-label', this.tape.paused ? '播放回放' : '暂停回放')
  }
  results() {
    this.save()
    this.finished = true
    this.sound.engine(false)
    this.sound.finish()
    this.panels.results()
  }
  run(dt, w, h, now) {
    const { g, field, hud, mode, input, net, tape, metric } = this
    const paused =
      (modal.open && mode !== 'online' && this.panels.page !== 'monitor') || (this.finished && mode === 'local')
    const fresh = mode !== 'online' || net.ready
    input.update(!this.observer && !modal.open && !this.finished && fresh, field.origin)
    let age = 0
    if (mode === 'local') {
      if (!paused) this.acc += dt
      while (this.acc >= fixed) {
        const tickStart = performance.now()
        g.step(input)
        if (g.stamp % 2 === 0) this.record(g.snapshot())
        const cost = performance.now() - tickStart
        metric.steps++
        metric.cost += cost
        metric.peak = Math.max(metric.peak, cost)
        this.acc -= fixed
      }
      age = this.acc
    } else if (mode === 'online') age = (now - net.last) / 1000
    else {
      if (!paused && !tape.paused) {
        tape.seek(g, tape.time + dt * tape.speed, false)
        if (tape.paused) this.updateTape()
      }
      age = tape.age
    }
    const span = paused || tape?.paused ? 0 : tape ? dt * tape.speed : dt
    g.sample(mode === 'local' ? 0 : net ? 1 : 2, input, span, Math.max(0, net?.rtt || 0) / 1000, age)
    if (g.round !== this.prevRound) {
      this.prevRound = g.round
      if (this.finished) {
        this.finished = false
        this.hud.reset()
        this.panels.close()
        this.sound.start()
      }
    }
    if (this.who >= 0 && !g.ships[this.who]?.id) this.who = -1
    if (!tape && g.rest && !this.finished) {
      if (mode === 'local') this.record(g.snapshot())
      this.results()
    }
    if (this.finished && net) this.panels.countdown(g.rest)
    if (!paused) this.t += span
    field.draw(g, this.who, w, h, this.t, span, {
      motion: this.cfg.motion,
      audio: !modal.open && fresh && !document.hidden,
      replay: !!tape,
    })
    hud.update(this, now * 0.001, dt)
  }
  frame(now) {
    const { metric, c } = this
    const w = innerWidth,
      h = innerHeight,
      canvas = c.canvas
    const dpr = Math.min(
      devicePixelRatio,
      this.cfg.quality === 'eco' ? 1 : 2,
      Math.max(1, Math.sqrt(3300000 / (w * h))),
    )
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr)
    const resize = width !== canvas.width || height !== canvas.height
    if (resize) {
      canvas.width = width
      canvas.height = height
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const dt = clamp((now - this.last) * 0.001, 0, 0.17)
    this.last = now
    if (this.playing) this.run(dt, w, h, now)
    else if (
      resize ||
      this.prevMenu < 0 ||
      this.color !== this.cfg.color ||
      (this.cfg.motion && now - this.prevMenu >= 31)
    ) {
      const motion = this.cfg.motion
      hangar(
        c,
        this.g.sky,
        w,
        h,
        motion ? now * 0.001 : 1,
        this.cfg.color,
        motion ? this.leanX : 0,
        motion ? this.leanY : 0,
      )
      this.prevMenu = now
      this.color = this.cfg.color
    }
    metric.frames++
    const duration = now - metric.since
    if (duration >= 1000) {
      metric.fps = Math.round((metric.frames * 1000) / duration)
      metric.hz = Math.round((metric.steps * 1000) / duration)
      metric.meanUs = Math.round((metric.cost * 1000) / Math.max(1, metric.steps))
      metric.peakUs = Math.round(metric.peak * 1000)
      metric.since = now
      metric.cost = metric.frames = metric.steps = metric.peak = 0
    }
    requestAnimationFrame(this.frame)
  }
}

try {
  const game = await Flight.load()
  new Arena(game)
} catch (e) {
  console.error(e)
  $('loading').textContent = '启动失败，请检查网络后刷新页面'
}
