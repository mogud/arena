import { $, on } from './dom.mjs'
import { rooms, clock } from './flight.mjs'
import { status, admin, localEndpoint } from './network.mjs'
import { icon } from './icons.mjs'
import { line } from './art.mjs'

// One-minute rolling plots. Native samples are from the server process;
// local practice uses only measurements made by this browser.
const series = (key, title, color, unit) => ({ key, title, color, unit, history: [] })
function draw(canvas, d) {
  const c = canvas.getContext('2d')
  const values = d.history,
    width = canvas.width,
    height = canvas.height
  const max = Math.max(...values, 0.001) * 1.2
  c.clearRect(0, 0, width, height)
  c.lineWidth = 1
  c.strokeStyle = '#91bdee31'
  for (let x = 0; x <= width; x += width / 12) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, height)
    c.stroke()
  }
  for (let y = 0; y <= height; y += height / 3) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(width, y)
    c.stroke()
  }
  c.lineJoin = 'round'
  c.strokeStyle = d.color
  c.lineWidth = 3
  c.beginPath()
  const step = width / 59
  const first = width - (values.length - 1) * step - 4
  for (let i = 0; i < values.length; i++) {
    const x = first + i * step,
      y = height - 5 - (values[i] / max) * (height - 8)
    if (i) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  const x = width - 4,
    y = height - 5 - (values.at(-1) / max) * (height - 8)
  c.lineTo(x, height)
  c.lineTo(first, height)
  c.closePath()
  c.fillStyle = line(c, 0, 0, 0, height, d.color + '70', d.color + '05')
  c.fill()
  c.fillStyle = d.color
  c.beginPath()
  c.arc(x, y, 4, 0, Math.PI * 2)
  c.fill()
}

export function monitor(panels) {
  const app = panels.app,
    url = app.server
  const native = !!url && (app.online || !app.playing)
  const host = native && app.host && url === localEndpoint
  const localLive = app.mode === 'local'
  const wasLobby = app.mode === 'lobby'
  const room = app.cfg.room
  const list = native
    ? [
        series('mean', '房间平均耗时', '#67e7ff', 'ms'),
        series('traffic', '状态下发', '#ffd267', 'KiB/s'),
        series('rss', '进程驻留内存', '#75f4bf', 'MiB'),
        series('objects', 'GC 存活对象', '#bf9bff', '个'),
      ]
    : [series('mean', '模拟平均耗时', '#67e7ff', 'ms'), series('fps', '浏览器帧率', '#ffd267', 'FPS')]
  const cards = native
    ? ['飞行员', '观战者', '活跃协程', '往返延迟']
    : ['模拟频率', 'WASM 内存', '机器人', '峰值耗时']
  panels.show(
    'monitor',
    '运行监控',
    '<div class="monitorHead"><span class="dot"></span><span id="target">' +
      (native ? 'Lin 原生服务器' : '本地浏览器 · Lin WASM') +
      '</span><small id="uptime"></small></div>' +
      '<div class="cards">' +
      cards
        .map((name, i) => '<div><small>' + name + '</small><strong id="stat' + i + '">—</strong></div>')
        .join('') +
      '</div>' +
      '<div class="plots">' +
      list
        .map(
          (d) =>
            '<section><div><span>' +
            d.title +
            '</span><b id="' +
            d.key +
            'Val" style="color:' +
            d.color +
            '">—</b></div><canvas width="576" height="96" id="' +
            d.key +
            'Chart" aria-label="' +
            d.title +
            '"></canvas></section>',
        )
        .join('') +
      '</div>' +
      (native
        ? '<div id="roomStats"></div><p class="subnote">每秒采样一次，保留 60 秒。GC 显示对象数，流量统计所有房间的状态与名单帧。</p>'
        : '<p id="localNote" class="subnote"></p>') +
      (host || (!native && app.mode !== 'replay')
        ? '<div class="adjust">' +
          (host
            ? '<select id="manage" aria-label="管理房间">' +
              rooms
                .map(
                  (name, i) =>
                    '<option value="' + i + '" ' + (i === room ? 'selected' : '') + '>' + name + '</option>',
                )
                .join('') +
              '</select>'
            : '') +
          '<label>机器人 <b id="botValue">' +
          app.cfg.bots +
          '</b></label><input aria-label="调整机器人数量" type="range" min="0" max="' +
          (host ? 16 : 15) +
          '" value="' +
          app.cfg.bots +
          '" id="botCount">' +
          (host
            ? '<button class="ghost" id="applyBots">应用</button><button class="ghost" id="resetRoom">重开房间</button>'
            : '') +
          '</div>'
        : '') +
      (wasLobby
        ? '<div class="bar"><button id="watchStats" class="primary">' + icon('eye') + '进入观战</button></div>'
        : ''),
    true,
  )
  const id = panels.id
  if (wasLobby)
    on('watchStats', () => {
      app.online = native
      app.describe()
      app.join(true)
    })
  let last = null,
    busy = false,
    chosen = room,
    reset = false
  const choose = () => {
    if (!last) return
    $('botCount').value = last.rooms[chosen].desired
    $('botValue').textContent = $('botCount').value
    $('resetRoom').textContent = '重开房间'
    reset = false
  }
  if (host) {
    $('manage').onchange = (e) => {
      chosen = +e.target.value
      choose()
    }
    $('botCount').oninput = (e) => {
      $('botValue').textContent = e.target.value
    }
    const apply = async (op) => {
      try {
        const n = await admin(app.host, chosen, op, +$('botCount').value)
        if (id !== panels.id) return
        $('panelError').hidden = true
        $('target').textContent =
          op === 'bots' ? rooms[chosen] + ' · 已启用 ' + n + ' 个机器人' : rooms[chosen] + ' 已重新开局'
        refresh()
      } catch (e) {
        if (id === panels.id) panels.error(e.message)
      }
    }
    on('applyBots', () => apply('bots'))
    on('resetRoom', () => {
      if (!reset) {
        reset = true
        $('resetRoom').textContent = '确认重开'
        return
      }
      reset = false
      $('resetRoom').textContent = '重开房间'
      apply('reset')
    })
  } else if ($('botCount')) $('botCount').oninput = (e) => panels.bots(+e.target.value)
  const render = (stats, samples) => {
    stats.forEach((s, i) => {
      $('stat' + i).textContent = s
    })
    for (const d of list) {
      const n = samples[d.key]
      if (!Number.isFinite(n)) continue
      d.history.push(n)
      if (d.history.length > 60) d.history.shift()
      $(d.key + 'Val').textContent = n.toLocaleString('zh-CN', { maximumFractionDigits: 3 }) + ' ' + d.unit
      draw($(d.key + 'Chart'), d)
    }
  }
  const refresh = async () => {
    if (busy) return
    if (!native) {
      const m = app.metric
      $('localNote').textContent = localLive
        ? '当前数据来自本地游戏，不经过网络。调整数量会即时改变本局的机器人。'
        : app.mode === 'replay'
          ? '回放直接读取录像帧，无需再次模拟。'
          : '当前在大厅，模拟尚未运行。进入练习或观战后，点右上角的曲线按钮查看实时数据。'
      render(
        [
          localLive ? m.hz + ' Hz' : '—',
          app.g.wasm.memory.buffer.byteLength / 1048576 + ' MiB',
          app.mode === 'replay' ? '—' : app.cfg.bots,
          localLive ? m.peakUs / 1000 + ' ms' : '—',
        ],
        { mean: localLive ? m.meanUs / 1000 : null, fps: m.fps },
      )
      return
    }
    busy = true
    try {
      const s = await status(url)
      if (panels.id !== id) return
      const sum = (key) => s.rooms.reduce((n, r) => n + r[key], 0)
      const first = !last
      last = s
      if (host && first) choose()
      $('uptime').textContent = '已运行 ' + clock(s.up)
      render(
        [sum('players'), sum('watchers'), s.tasks, app.net?.rtt >= 0 ? Math.round(app.net.rtt) + ' ms' : '—'],
        {
          mean: sum('meanUs') / 4000,
          traffic: sum('bps') / 1024,
          rss: s.rss ? s.rss / 1048576 : null,
          objects: s.objects,
        },
      )
      $('roomStats').innerHTML =
        '<div><b>房间</b><span>玩家</span><span>机器人</span><span>观战</span><span>频率</span><span>峰值</span><span>帧/秒</span></div>' +
        s.rooms
          .map(
            (r, i) =>
              '<div><b>' +
              rooms[i] +
              '</b><span>' +
              r.players +
              '</span><span>' +
              r.bots +
              '</span><span>' +
              r.watchers +
              '</span><span>' +
              r.hz +
              ' Hz</span><span>' +
              (r.peakUs / 1000).toFixed(2) +
              ' ms</span><span>' +
              r.qps +
              '</span></div>',
          )
          .join('')
    } catch {
      if (id === panels.id) panels.error('暂时无法连接服务器，正在重试…')
    } finally {
      busy = false
    }
  }
  refresh()
  panels.timer = setInterval(refresh, 1000)
}
