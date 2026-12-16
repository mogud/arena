import { paint } from './art.mjs'
import { mountIcons, icon } from './icons.mjs'
export const $ = (id) => document.getElementById(id)
export const on = (id, fn) => {
  $(id).onclick = fn
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('lin-arena:' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function store(key, value) {
  try {
    localStorage.setItem('lin-arena:' + key, JSON.stringify(value))
  } catch {}
}
let toast
export function notify(message, duration = 2400) {
  clearTimeout(toast)
  $('notice').textContent = message
  $('notice').hidden = false
  toast = setTimeout(() => {
    $('notice').hidden = true
  }, duration)
}
export function nickname(name) {
  let result = ''
  for (const ch of String(name)
    .replace(/[\p{Cc}\p{Cf}|]/gu, '')
    .trim()) {
    if (new TextEncoder().encode(result + ch).length > 32 || result.length + ch.length > 14) break
    result += ch
  }
  return result
}
export function randomName() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)]
  return (
    pick(['银河', '逐光', '闪电', '星际', '深空', '极光', '逆风', '追星', '晨星', '蓝焰', '月影', '疾风']) +
    pick(['水獭', '旅人', '飞狐', '猎手', '小队长', '船长', '骑士', '号', '小熊', '信使', '小鲸', '飞行员'])
  )
}
export function lobby(config) {
  mountIcons()
  const colors = $('paints')
  function paintShip(i) {
    config.color = i
    store('color', i)
    Array.from(colors.children).forEach((el, k) => el.setAttribute('aria-pressed', k === i))
  }
  paint.forEach(([light, color, shade, , name], i) => {
    const swatch = document.createElement('button')
    swatch.className = 'swatch'
    swatch.title = name
    swatch.setAttribute('aria-label', name)
    swatch.style.cssText = '--color:' + color + ';--light:' + light + ';--shade:' + shade
    swatch.onclick = () => paintShip(i)
    colors.appendChild(swatch)
  })
  paintShip(config.color)
  $('name').value = config.name
  const rename = () => {
    config.name = nickname($('name').value) || config.name
    store('name', config.name)
    $('name').value = config.name
  }
  $('name').onchange = rename
  $('name').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      rename()
      $('name').blur()
      $('play').click()
    }
  }
  on('dice', () => {
    $('name').value = randomName()
    rename()
  })
  soundIcon(config.sound)
}
export function soundIcon(enabled) {
  $('sound').innerHTML = icon(enabled ? 'sound' : 'mute')
  $('sound').title = enabled ? '关闭音效' : '开启音效'
  $('sound').setAttribute('aria-label', $('sound').title)
}
