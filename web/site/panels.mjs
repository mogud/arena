import { $, on, notify, store } from './dom.mjs'
import { icon, mountIcons } from './icons.mjs'
import { InviteByte, InviteBuild, InviteRow } from './build/controls.mjs'
import { leader, badge } from './hud.mjs'
import { Tape, latest, download } from './replay.mjs'
import { rooms, clock, levels } from './flight.mjs'
import { endpoint, localEndpoint, status } from './network.mjs'
import { monitor } from './monitor.mjs'
import { jewel, boulder } from './space.mjs'
import { surface } from './art.mjs'

const modal = $('modal'),
  body = $('content')
const button = (id, label, glyph = '', primary = false) =>
  '<button id="' +
  id +
  '" class="' +
  (primary ? 'primary' : 'ghost') +
  '">' +
  (glyph ? icon(glyph, 18) : '') +
  label +
  '</button>'
const toggler = (id, text, flag) =>
  '<label class="toggle"><span>' +
  text +
  '</span><input type="checkbox" role="switch" id="' +
  id +
  '" ' +
  (flag ? 'checked' : '') +
  '></label>'
const description = (me, room) => (me < 0 ? '观战席' : rooms[room])
export const windows = 'https://github.com/mogud/arena/releases/latest/download/LinArena-windows-x64.zip'

function qrCode(url) {
  const bytes = new TextEncoder().encode(url)
  bytes.forEach((b, i) => InviteByte(i, b))
  const size = InviteBuild(bytes.length)
  if (!size) return null
  const canvas = surface((size + 8) * 6),
    c = canvas.getContext('2d')
  canvas.id = 'qr'
  canvas.setAttribute('aria-label', '局域网房间二维码')
  c.fillStyle = 'white'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = '#060b1e'
  for (let y = 0; y < size; y++) {
    const bits = InviteRow(y)
    for (let x = 0; x < size; x++) if (bits & (1 << x)) c.fillRect((x + 4) * 6, (y + 4) * 6, 6, 6)
  }
  return canvas
}

export class Panels {
  constructor(app) {
    this.app = app
    this.page = ''
    this.id = 0
    on('close', () => this.dismiss())
    modal.addEventListener('cancel', (e) => {
      e.preventDefault()
      this.dismiss()
    })
    modal.addEventListener('click', (e) => {
      if (e.target !== modal) return
      const b = modal.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) this.dismiss()
    })
  }
  dismiss() {
    if (this.page === 'connect' || this.page === 'results') {
      this.app.home()
      return
    }
    if (['guide', 'settings', 'hall'].includes(this.page) && this.app.playing) return this.menu()
    this.close()
  }
  clear() {
    this.id++
    clearInterval(this.timer)
    if (this.dispose) {
      this.dispose()
      this.dispose = null
    }
  }
  show(page, title, content, wide = false) {
    this.clear()
    this.page = page
    $('dialogTitle').textContent = title
    modal.className = wide ? 'wide' : ''
    body.innerHTML = content + '<div id="panelError" role="alert" hidden></div>'
    mountIcons(body)
    this.app.input.clear()
    this.app.sound.engine(false)
    if (!modal.open) modal.showModal()
    modal.scrollTop = body.scrollTop = 0
    $('close').setAttribute('aria-label', page === 'results' ? '返回大厅' : '关闭')
    $('close').focus({ preventScroll: true })
  }
  error(message) {
    if (!modal.open) return notify(message)
    $('panelError').textContent = message
    $('panelError').hidden = false
    $('panelError').scrollIntoView({ block: 'nearest' })
  }
  close() {
    this.clear()
    this.page = ''
    if (modal.open) modal.close()
  }
  connecting() {
    this.show(
      'connect',
      '正在连接',
      '<p class="intro">正在前往 ' +
        rooms[this.app.cfg.room] +
        ' …</p>' +
        button('cancelJoin', '取消连接', 'back'),
    )
    on('cancelJoin', () => this.app.home())
  }
  menu() {
    const { g, mode, cfg, observer } = this.app
    this.show(
      'menu',
      mode === 'online' ? '比赛进行中' : mode === 'replay' ? '回放已暂停' : '游戏暂停',
      '<p class="intro">' +
        (mode === 'online'
          ? description(g.me, cfg.room) + ' · 打开菜单时联机对局仍在进行'
          : mode === 'local'
            ? '本地练习 · ' + cfg.bots + ' 个机器人'
            : '已记录的对局') +
        '</p>' +
        '<div class="choices">' +
        button('resume', '继续' + (observer ? '观看' : '游戏'), 'play', true) +
        (mode === 'local' ? button('again', '重新开始', 'replay') : '') +
        (mode === 'online' ? button('invite', '邀请好友', 'link') : '') +
        button('rules', '玩法说明', 'help') +
        button('prefs', '游戏设置', 'tune') +
        button('leave', '返回大厅', 'home') +
        '</div>',
    )
    on('resume', () => this.close())
    on('leave', () => this.app.home())
    on('rules', () => this.guide())
    on('prefs', () => this.settings())
    if (mode === 'online') on('invite', () => this.hall())
    if (mode === 'local')
      on('again', () => {
        this.app.home()
        this.app.join(observer)
      })
  }
  guide() {
    this.show(
      'guide',
      '飞行指南',
      '<p class="intro">90 秒内收集星晶，得分最高的飞行员获胜。</p>' +
        '<div id="gems"></div>' +
        '<div class="notes"><p><b>保持连击</b> 2.8 秒内接着拾取。第 4 枚起得分翻倍，第 7 枚起变为 3 倍。每 30 秒的最后 7 秒进入星潮，所有得分再翻倍。</p>' +
        '<p><b>避开陨石</b> 撞击会扣 15 分、打断连击并短暂失控。加速消耗电量，松开加速或拾取星晶都能补电。</p></div>' +
        '<div class="controls"><p><b>键盘</b><span><kbd>WASD</kbd> / 方向键飞行，<kbd>空格</kbd> 加速</span></p>' +
        '<p><b>鼠标</b><span>按住左键朝指针飞行，右键加速</span></p>' +
        '<p><b>触屏</b><span>左手拖动转向，右手按住加速</span></p>' +
        '<p><b>手柄</b><span>左摇杆飞行，A 或右扳机加速</span></p></div>' +
        '<div class="bar">' +
        button('gotit', '知道了', 'arrow', true) +
        '</div>',
    )
    ;['金晶 · 10', '蓝晶 · 25', '紫晶 · 50', '陨石 · −15'].forEach((label, i) => {
      const node = document.createElement('span'),
        img = surface(88)
      img
        .getContext('2d')
        .drawImage(i === 3 ? boulder(1) : jewel(i + 1), i === 3 ? 4 : 10, 4, i === 3 ? 80 : 68, 80)
      node.append(img, label)
      $('gems').append(node)
    })
    on('gotit', () => this.dismiss())
  }
  settings() {
    const app = this.app,
      cfg = app.cfg
    const canChange = !app.playing || app.mode === 'local'
    this.show(
      'settings',
      '游戏设置',
      '<div class="options">' +
        toggler('audioPref', '音效', cfg.sound) +
        toggler('motionPref', '动态背景与镜头震动', cfg.motion) +
        toggler('ecoPref', '节能模式 · 限制渲染分辨率', cfg.quality === 'eco') +
        (canChange
          ? '<label class="number">机器人难度<select id="level" aria-label="机器人难度">' +
            levels
              .map(
                (x, i) =>
                  '<option value="' + i + '" ' + (i === cfg.level ? 'selected' : '') + '>' + x + '</option>',
              )
              .join('') +
            '</select></label><label class="number">练习机器人 <b id="botValue">' +
            cfg.bots +
            '</b><input id="botCount" min="0" max="15" step="1" type="range" value="' +
            cfg.bots +
            '"></label>'
          : '') +
        '</div><div class="bar">' +
        (document.fullscreenEnabled
          ? button('full', document.fullscreenElement ? '退出全屏' : '全屏显示', 'expand')
          : '') +
        button('done', '完成', 'arrow', true) +
        '</div>',
    )
    $('audioPref').onchange = (e) => app.setSound(e.target.checked)
    $('motionPref').onchange = (e) => {
      cfg.motion = e.target.checked
      app.prevMenu = -1
      store('motion', cfg.motion)
    }
    $('ecoPref').onchange = (e) => {
      cfg.quality = e.target.checked ? 'eco' : 'auto'
      store('quality', cfg.quality)
    }
    if (canChange) {
      $('botCount').oninput = (e) => this.bots(+e.target.value)
      $('level').onchange = (e) => {
        cfg.level = +e.target.value
        if (app.mode === 'local') app.g.wasm.Difficulty(cfg.level)
        store('level', cfg.level)
        app.describe()
      }
    }
    if ($('full'))
      on('full', async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
          this.dismiss()
        } catch {
          this.error('当前浏览器不允许全屏')
        }
      })
    on('done', () => this.dismiss())
  }
  bots(value) {
    const { cfg, mode, g } = this.app
    cfg.bots = value
    store('bots', value)
    if (mode === 'local') g.wasm.Bots(value)
    if ($('botValue')) $('botValue').textContent = value
    this.app.describe()
  }
  board() {
    const { g } = this.app
    this.show(
      'board',
      '飞行员排名',
      '<div id="ranks"></div><div class="bar">' + button('backToGame', '返回比赛', 'back', true) + '</div>',
    )
    const update = () => $('ranks').replaceChildren(...g.order.map((p) => leader(p, g.me, true)))
    update()
    this.timer = setInterval(update, 330)
    on('backToGame', () => this.close())
  }
  results() {
    const a = this.app,
      { g } = a,
      p = g.ships[g.me],
      focus = p || g.order[0],
      live = a.mode === 'online'
    this.show(
      'results',
      p?.rank === 1 ? '冠军飞行员' : '本局结束',
      '<div class="winner" id="winner"></div><div id="ranks"></div>' +
        (live ? '<p class="intro center" id="untilNext"></p>' : '') +
        '<div class="bar">' +
        button('toLobby', '返回大厅', 'home') +
        (a.saved ? button('exportRound', '保存录像', 'download') : '') +
        (!live ? button('rematch', '再来一局', 'play', true) : '') +
        '</div>',
    )
    if (focus) {
      const panel = $('winner')
      const lead = document.createElement('div')
      const name = document.createElement('b')
      name.textContent = focus.name
      lead.append(name, ' · 第 ' + focus.rank + ' 名')
      const stats = document.createElement('p')
      stats.textContent = focus.gems + ' 枚星晶 · 最高 ' + focus.best + ' 连击'
      lead.appendChild(stats)
      const points = document.createElement('strong')
      points.textContent = focus.points.toLocaleString()
      panel.append(badge(focus.color), lead, points)
    }
    $('ranks').replaceChildren(...g.order.map((p) => leader(p, g.me, true)))
    on('toLobby', () => a.home())
    if (a.saved) on('exportRound', () => download(a.saved))
    if (!live)
      on('rematch', () => {
        a.home()
        a.join(a.observer)
      })
  }
  countdown(seconds) {
    if (this.page === 'results') $('untilNext').textContent = seconds + ' 秒后自动开始下一局'
  }
  async library() {
    const app = this.app
    this.show(
      'library',
      '对局回放',
      '<p class="intro">此浏览器自动保留最近一局。下载录像后，可以在另一台设备重看。</p>' +
        '<div id="recent">正在读取…</div>' +
        '<div class="bar">' +
        button('importTape', '打开 .arena 文件', 'upload') +
        '</div>',
    )
    on('importTape', () => $('openFile').click())
    const id = this.id
    let tape
    try {
      const file = app.saved || (await latest())
      if (file) tape = new Tape(file)
    } catch {}
    if (this.id !== id) return
    const recent = $('recent')
    if (!tape) {
      recent.textContent = '还没有录像，完成一次飞行后再来看看。'
      return
    }
    recent.innerHTML =
      '<b>最近一局</b><p class="intro"></p><div class="bar">' +
      button('saveTape', '下载录像', 'download') +
      button('viewTape', '播放', 'play', true) +
      '</div>'
    recent.querySelector('p').textContent =
      new Date(tape.date).toLocaleString('zh-CN', { hour12: false }) + ' · ' + clock(tape.duration)
    on('viewTape', () => app.replay(tape.file))
    on('saveTape', () => download(tape.file))
  }
  hall() {
    const a = this.app
    if (a.server) {
      this.rooms()
      return
    }
    this.show(
      'hall',
      '联机大厅',
      '<p class="intro">这里运行的是本地练习版。要和朋友同场飞行，请让一台 Windows 电脑做房主。</p>' +
        '<div class="steps">' +
        '<p><i>1</i>下载并解压 Windows 包。</p>' +
        '<p><i>2</i>在可信网络里双击 <b>Start-LAN.cmd</b>。</p>' +
        '<p><i>3</i>把房间链接发给同一局域网的朋友，手机也能加入。</p></div>' +
        '<a class="primary full" target="_blank" rel="noopener" href="' +
        windows +
        '">' +
        icon('download') +
        '下载 Windows 包</a>' +
        '<details><summary>连接已有的 WSS 服务器</summary><form id="connectRemote"><input id="address" type="url" required autocomplete="off" placeholder="wss://example.com/socket" aria-label="服务器地址">' +
        button('connectNow', '连接') +
        '</form></details>' +
        '<div class="bar">' +
        button('localSetup', '练习设置', 'tune') +
        button('localGame', '本地练习', 'play') +
        '</div>',
    )
    on('localSetup', () => this.settings())
    on('localGame', () => {
      a.online = false
      a.join(false)
    })
    const id = this.id
    $('connectRemote').onsubmit = async (e) => {
      e.preventDefault()
      try {
        const server = endpoint($('address').value)
        $('connectNow').disabled = true
        await status(server)
        if (id !== this.id) return
        a.server = server
        this.rooms()
      } catch (e) {
        if (id === this.id) {
          this.error(e.message)
          $('connectNow').disabled = false
        }
      }
    }
  }
  rooms() {
    const a = this.app,
      room = a.cfg.room
    this.show(
      'hall',
      a.playing ? '邀请好友' : '联机大厅',
      '<p class="intro" id="roomInfo">正在获取房间状态…</p>' +
        (!a.playing
          ? '<div class="roomList">' +
            rooms
              .map(
                (name, i) =>
                  '<button data-room="' +
                  i +
                  '" class="room ' +
                  (a.online && room === i ? 'selected' : '') +
                  '"><small>0' +
                  (i + 1) +
                  '</small><b>' +
                  name +
                  ' <em id="level' +
                  i +
                  '"></em></b><span id="count' +
                  i +
                  '">…</span></button>',
              )
              .join('') +
            '</div>'
          : '') +
        '<div id="sharing"></div>' +
        '<div class="bar">' +
        (a.playing
          ? button('back', '继续游戏', 'play', true)
          : (a.server !== localEndpoint ? button('detach', '断开连接') : '') +
            button('practice', '本地练习', 'bot') +
            button('confirmRoom', '确定房间', 'arrow', true)) +
        '</div>',
    )
    let selected = room,
      info
    const id = this.id
    const share = () => {
      const section = $('sharing')
      if (a.server !== localEndpoint) {
        section.innerHTML = '<p class="intro">已连接自定义服务器，与朋友使用同一个地址和房间号即可。</p>'
        return
      }
      const viaLoopback = ['localhost', '127.0.0.1'].includes(location.hostname)
      if (!info?.lan && viaLoopback) {
        section.innerHTML =
          '<p class="intro">当前仅限本机。可以在另一个浏览器窗口加入，或使用 Start-LAN.cmd 重新启动服务器开放局域网。</p>'
      } else section.replaceChildren()
      let bases = viaLoopback && info?.links.length ? info.links : [location.origin + '/']
      if (viaLoopback && info?.lan && !info.links.length) {
        section.innerHTML = '<p class="intro">请把链接中的 127.0.0.1 换成房主的局域网 IPv4 地址。</p>'
      }
      const title = document.createElement('b')
      title.textContent = '邀请链接 · ' + rooms[selected]
      section.append(title)
      for (const base of bases.slice(0, 5)) {
        const wrap = document.createElement('div'),
          input = document.createElement('input'),
          btn = document.createElement('button')
        input.readOnly = true
        input.value = base + '?room=' + (selected + 1)
        input.setAttribute('aria-label', '邀请链接')
        btn.innerHTML = icon('copy', 16) + '复制'
        btn.className = 'ghost'
        btn.onclick = async () => {
          try {
            if (navigator.clipboard) await navigator.clipboard.writeText(input.value)
            else {
              input.select()
              if (!document.execCommand('copy')) throw Error()
            }
            btn.textContent = '已复制'
          } catch {
            input.select()
            this.error('链接已选中，请复制给同一网络的朋友')
          }
        }
        wrap.append(input, btn)
        section.append(wrap)
        if (!base.startsWith('http://127.0.0.1:') && input.value.length <= 42) {
          const scan = document.createElement('button')
          scan.className = 'ghost'
          scan.textContent = '扫码'
          scan.onclick = () => {
            const open = $('qr')
            const same = open?.previousElementSibling === wrap
            open?.remove()
            if (same) return
            const code = qrCode(input.value)
            if (code) {
              wrap.after(code)
              code.scrollIntoView({ block: 'nearest' })
            }
          }
          wrap.append(scan)
        }
      }
    }
    const update = async () => {
      try {
        const next = await status(a.server)
        if (this.id !== id) return
        info = next
        $('roomInfo').textContent = info.clients + ' 人在线 · 每间 16 个飞行席位，真人可替换机器人'
        if (!a.playing)
          info.rooms.forEach((r, i) => {
            $('level' + i).textContent = levels[r.level] || ''
            $('count' + i).textContent = r.players + ' 玩家 · ' + r.bots + ' 机器人 · ' + r.watchers + ' 观战'
          })
        if (!$('sharing').childElementCount) share()
      } catch {
        if (this.id === id) this.error('无法读取服务器状态，请确认服务器仍在运行。')
      }
    }
    update()
    this.timer = setInterval(update, 2500)
    if (a.playing) {
      on('back', () => this.close())
      return
    }
    for (const el of body.querySelectorAll('[data-room]')) {
      el.onclick = () => {
        selected = +el.dataset.room
        for (const item of body.querySelectorAll('[data-room]')) item.classList.toggle('selected', item === el)
        if (info) share()
      }
    }
    on('practice', () => {
      a.online = false
      a.describe()
      this.close()
    })
    if ($('detach'))
      on('detach', () => {
        a.online = false
        a.server = ''
        a.describe()
        this.hall()
      })
    on('confirmRoom', () => {
      a.cfg.room = selected
      a.online = true
      a.describe()
      this.close()
    })
  }
  monitor() {
    monitor(this)
  }
}
