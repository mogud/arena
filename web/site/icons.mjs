// Stroke icons on a common 24 px grid.
const paths = {
  dice: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM7.5 7.5h.2M16.3 7.5h.2M12 12h.2M7.5 16.5h.2M16.3 16.5h.2',
  eye: 'M1.5 12Q12-4 22.5 12 12 28 1.5 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a8 7 0 0 1 16 0v1',
  users:
    'M12 8a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 0 1 7.4 0ZM1.6 20v-1c0-7.5 13.8-7.5 13.8 0v1M16 4.4a3.6 3.6 0 0 1 0 7.1M18 14c3 .7 4.5 2.3 4.5 6',
  sound: 'M3 9v6h4l5 4V5L7 9H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  mute: 'M3 9v6h4l5 4V5L7 9H3ZM16 10l5 5m0-5-5 5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  tune: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  replay: 'M3 4v5h5M3 9a9.3 9.3 0 1 1 0 6M10 8.8V16l5.6-3.6Z',
  chart: 'M1.5 12H6l3-8 4.8 16 3.1-8h5.6',
  link: 'M10 13.8a4.4 4.4 0 0 0 6.5-.2l4-4a4.5 4.5 0 1 0-6.4-6.4l-2 2M14 10.2a4.4 4.4 0 0 0-6.5.2l-4 4a4.5 4.5 0 1 0 6.4 6.4l2-2',
  close: 'M5 5l14 14M5 19 19 5',
  chevron: 'M6 9l6 6 6-6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  expand: 'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4',
  code: 'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  pause: 'M8 5v14M16 5v14',
  dash: 'M3 5l7 7-7 7M12 5l7 7-7 7',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  bot: 'M6 7h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3ZM12 3v4M8 12v2m8-2v2M1 12v3m22-3v3',
  crown: 'M3 6l5 5 4-7 4 7 5-5-2 11H5L3 6Zm3 14h12',
  home: 'M3 11 12 3l9 8v9h-6v-6H9v6H3v-9Z',
  radar: 'M12 12 20 4M21.7 10A10 10 0 1 1 14 2.2M17 11A5 5 0 1 1 13 7M12 12h.1',
  play: 'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  bolt: 'M13.6 2 4 14h7l-.6 8L20 9h-7Z',
  gem: 'M2 9 6 4h12l4 5-10 12L2 9ZM2 9h20M9 9l3-5 3 5-3 12Z',
  medal: 'M6 3h4l4 7H9ZM14 3h4l-3 5m3 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z',
  copy: 'M8 8h12v13H8zM4 16H3V3h12v1',
}
export function icon(name, size = 20) {
  const solid = name === 'play' || name === 'bolt'
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="' +
    (solid ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="' +
    (solid ? 1.3 : 2) +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg>'
  )
}
export function mountIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]'))
    el.innerHTML = icon(el.dataset.icon, el.dataset.size || 20)
}
