import { TAU, rng, line, surface, halo, sparkle, sprite, jets, paint, racer } from './art.mjs'
import { boulder, jewel, planet } from './space.mjs'

const stars = []
const random = rng(82201)
for(let i=0;i<1150;i++) {
  stars.push([random(),random(),.3 + random()**4 * 1.55, random() * 8,random()*.76+.22])
}
export function backdrop(wasm) {
  const c = surface(896,560)
  const addr = wasm.Sky()
  const bytes = new Uint8ClampedArray(wasm.memory.buffer,addr,896*560*4)
  c.getContext('2d').putImageData(new ImageData(bytes,896,560),0,0)
  return c
}
export function starscape(c, image, w,h,t,dx,dy,menu) {
  const size=Math.max(w,h*1.6)
  c.drawImage(image,(w-size*1.2)*.5-dx*.08,(h-size*.78)*.5-dy*.08,size*1.2,size*.78)
  if (!menu) {
    c.fillStyle='#02082286'; c.fillRect(0,0,w,h)
  }
  const n=Math.min(stars.length,210 + Math.floor(w*h/1200))
  c.fillStyle='#d6eaff'
  for(let i=0;i<n;i++) {
    const [u,v,r,s,opacity]=stars[i], k=.015+r*.033
    const x=(u*w + w*10 - dx*k)%w, y=(v*h+h*10-dy*k)%h
    c.globalAlpha = (.71 + Math.sin(t*1.5+s)*.28) * opacity * (menu ? 1 : .65)
    c.fillRect(x,y,r,r)
    if(s>6 && r>1.35) {
      if(menu) halo(c,x,y,r*9,'#8aceff93','#4299fa00')
      sparkle(c,x,y,r*2.7,'#cff0ff')
      c.fillStyle='#d6eaff'
    }
  }
  c.globalAlpha=1
}

function engine(c,x,y,strength,t,color) {
  const [a,b,d]=paint[color]
  const l = (715 + Math.cos(t*17+y)*39) * strength
  c.save()
  c.translate(x,y)
  c.scale(1,strength)
  c.globalCompositeOperation='lighter'
  function stream(thick, reach, alpha, colorA, colorB) {
    const end = -l*reach*.87
    c.globalAlpha=alpha
    c.beginPath(); c.moveTo(12,-thick)
    c.bezierCurveTo(-130,-thick*.44,end*.68,14-thick*.4,end,60)
    c.bezierCurveTo(end*.71,19+thick*.53,-149,thick*.36,12,thick)
    c.closePath()
    c.fillStyle=line(c,end,60,1,0,colorB+'00',colorB+'83',colorA)
    c.fill()
  }
  stream(58,1,.46,b,d)
  stream(26,.98,.72,b,b)
  stream(14,.77,1,a,b)
  stream(8,.58,1,'#ffffff',a)
  c.globalAlpha=.85
  halo(c,-21,0,91,'#ffffff',b+'70',b+'00')
  c.restore()
}

function flybys(c,w,h,t) {
  for(let i=0;i<38;i++) {
    const [x,y,r,s]=stars[i]
    const u=(x*2 + (t*.52*s/8))%1.5-.28
    const v=((y+u*.53)%1.55)*h-.18*h
    const length=(5+43*r)*Math.min(1,w/1100)
    const px=(1-u)*w
    c.beginPath(); c.moveTo(px,v); c.lineTo(px+length,v-length*.42)
    c.strokeStyle=line(c,px,v,px+length,v-length*.42,'#98e4ff00','#c3eaff6b')
    c.lineWidth=r*.7; c.stroke()
  }
}
function orbitRock(c,x,y,r,i,t) {
  c.save()
  c.translate(x,y+Math.sin(t*.37+i*11)*7)
  c.rotate(Math.sin(t*.09+i)*.36)
  c.drawImage(boulder(i%5),-r,-r,r*2,r*2)
  c.restore()
}
export function crystal(c,x,y,size,kind,t,seed) {
  const light=['','#ffb321','#21f4ff','#ed49fa'][kind]
  const wave=Math.sin(t*2.45+seed)
  const r=size*(1+wave*.055)
  halo(c,x,y,r*2.4,light+'b0',light+'25',light+'00')
  c.save(); c.translate(x,y); c.rotate(.16+Math.sin(t*1.38+seed*2)*.32)
  c.drawImage(sprite(jewel(kind),68),-r*.85,-r,r*1.7,r*2)
  if(wave>.45) sparkle(c,-r*.19,-r*.58,(wave-.45)*r*.91)
  c.restore()
}
export function hangar(c,sky,w,h,t,color,leanX=0,leanY=0) {
  const portrait = h > w * 1.13
  const u = portrait ? Math.min(w*1.68,h) : Math.min(w,h*1.92)
  const sx = w*(portrait?.57:.746)+leanX*10
  const shortPhone=portrait&&h<712
  const widePhone=!portrait&&w>h*1.97
  const sy = h*(shortPhone?.264:portrait?.301:widePhone?.432:.474) + Math.sin(.88*t)*u*.006 + leanY*9
  starscape(c,sky,w,h,t,t*23+leanX*45,leanY*48,true)
  const pr = portrait ? u*.445 : u*.363
  const px = w*(portrait?.773:.779)-leanX*5, py=h*(portrait?.16:.199)-leanY*5
  c.drawImage(planet(),px-pr,py-pr*.574,pr*2,pr*1.148)
  const fade=line(c,0,0,portrait?0:w,portrait?h:0,...(portrait?
    ['#050d2400',[.38,'#02092300'],[.69,'#040d24a1'],'#030b1bfc']:
    ['#020b20a9',[.3,'#030b2144'],[.57,'#030b2100'],'#04123200']))
  c.fillStyle=fade; c.fillRect(0,0,w,h)
  flybys(c,w,h,t)
  if(!portrait) {
    orbitRock(c,w*.505,h*.214,u*.021,3,t)
    orbitRock(c,w*.533,h*.19,u*.008,0,t)
    orbitRock(c,w*.457,h*.32,u*.009,4,t)
    orbitRock(c,w*.948,h*.646,u*.053,1,t)
    orbitRock(c,w*.897,h*.653,u*.012,3,t)
    orbitRock(c,w*.925,h*.73,u*.015,0,t)
    orbitRock(c,w*.402,h*.89,u*.036,4,t)
    orbitRock(c,w*.449,h*.85,u*.009,3,t)
    orbitRock(c,w*.385,h*.812,u*.013,2,t)
    orbitRock(c,w*1.029,h*.842,u*.102,2,t)
    crystal(c,w*.575,h*.332+Math.sin(t)*6,u*.017,1,t,4)
    crystal(c,w*.876,h*.56+Math.sin(t+.4)*5,u*.024,1,t,5)
    crystal(c,w*.895,h*.475+Math.cos(t)*6,u*.0135,1,t,2)
    crystal(c,w*.845,h*.632+Math.cos(t+.5)*6,u*.011,1,t,9)
    crystal(c,w*.526,h*.844+Math.sin(t)*5,u*.012,2,t,6)
  } else {
    orbitRock(c,w*.026,h*.226,u*.046,0,t)
    orbitRock(c,w*.113,h*.204,u*.012,2,t)
    orbitRock(c,w*.992,h*.467,u*.047,4,t)
    crystal(c,w*.234,h*.215,u*.021,1,t,1)
    crystal(c,w*.866,h*.354,u*.027,1,t,2)
    crystal(c,w*.925,h*.327,u*.014,1,t,3)
  }
  const sc = u*(shortPhone?.000572:portrait?.000666:widePhone?.00061:.000665)
  c.save()
  c.translate(sx,sy); c.rotate(-.417+Math.sin(.48*t)*.021+leanY*.028)
  c.scale(sc,sc)
  halo(c,-154,36,375,paint[color][1]+'63',paint[color][1]+'00')
  for(const [x,y,f] of jets) engine(c,x,y,f,t,color)
  c.drawImage(racer(color),-350,-218,700,436)
  c.globalCompositeOperation='lighter'
  halo(c,-23,-55,35,'#ffffffa1','#4cffff00')
  sparkle(c,-23,-55,14+9*Math.sin(t*2),'#fff')
  c.restore()
  const vignette = c.createLinearGradient(0,h*.77,0,h)
  vignette.addColorStop(0,'#02081900');vignette.addColorStop(1,'#020819bb')
  c.fillStyle=vignette;c.fillRect(0,h*.77,w,h*.23)
}
