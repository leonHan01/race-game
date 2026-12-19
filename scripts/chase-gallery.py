"""Bundle the Blender views per car into one self-contained, offline page."""
from base64 import b64encode
from pathlib import Path
import json
import sys

folder = Path(sys.argv[1])
spec = json.loads(Path(sys.argv[2]).read_text())
wheels = '--wheels' in sys.argv
body = '--body' in sys.argv
studio = body or wheels or '--studio' in sys.argv
frames = spec['cars'] if studio else json.loads((folder/'frames.json').read_text())
views = {'angle':'前方斜视','front':'正前方','side':'正侧面'} if studio else {'full':'完整追车画面','rear':'车尾细节'}
if body:
    views = {'angle':'斜前方','front':'正前方'}
if wheels:
    views = {'wheel':'车轮特写','side':'整车侧面'}
groups = {
    'dustline-fleet': '经典车', 'electric': '纯电车', 'audi': '奥迪', 'sports': '经典跑车',
    'racers': '竞赛车', 'legends': '竞赛车', 'offroad': '越野车',
}

def image(name):
    raw = (folder/'gallery'/(name+'.webp')).read_bytes()
    assert raw[:4] == b'RIFF' and raw[8:12] == b'WEBP', name
    return 'data:image/webp;base64,' + b64encode(raw).decode()

data = [dict(id=c['id'], name=c['name'], group=groups[c['lib']], eye=c['camera'],
             **{v:image(c['id'] + ('' if v=='full' else '-'+v)) for v in views}) for c in frames]
html = """<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DUSTLINE · __SUBTITLE__</title>
<style>
*{box-sizing:border-box}body{background:#101315;color:#fafbf9;font:14px system-ui,sans-serif;margin:0 auto;max-width:1430px;padding:20px 3vw 36px}
header,section,footer,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{border-bottom:1px solid #363a3d;padding-bottom:16px}b{font:italic 900 20px system-ui;letter-spacing:.15em}
b:before{display:inline-block;content:"";border:solid #ffa541;border-width:0 5px;height:14px;width:3px;transform:skew(-20deg);margin-right:10px}
small,footer{font-size:12px;color:#b4bbbd}h1{font-size:clamp(21px,3vw,32px);letter-spacing:.015em;margin:0}
section{margin:16px 0}nav{gap:4px}button{cursor:pointer;color:inherit;background:#24292c;border:none;border-radius:6px;padding:9px 14px;font:600 13px system-ui}
button:hover{background:#3c4246}button[aria-pressed=true]{background:#ffad4b;color:#171a1b}
figure{display:grid;grid-template:minmax(0,1fr) / minmax(0,1fr);place-items:center;margin:0;background:#1a1d1f;border-radius:9px;overflow:hidden;height:min(62vh,52vw);min-height:175px}
#shot{height:100%;width:100%;object-fit:contain;min-width:0;min-height:0}footer{padding:12px 0 19px;border-bottom:1px solid #363a3d}
#cards{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(135px,1fr))}#cards button{padding:0 0 9px;overflow:hidden;font-size:12px;font-weight:500}
#cards img{width:100%;display:block;aspect-ratio:__RATIO__;margin-bottom:8px}output{font-variant-numeric:tabular-nums;padding:0 9px;color:#ced4d7}
@media(max-width:640px){#cards{grid-template-columns:repeat(3,1fr);gap:7px}#cards button{font-size:11px}button{padding:8px 10px}header small{font-size:11px}}
</style>
<header><b>DUSTLINE</b><small>Blender 离线渲染　/　__SUBTITLE__</small></header>
<section><h1 id="title"></h1><nav>__BUTTONS__</nav></section>
<figure><img id="shot" alt=""></figure>
<footer><span id="info"></span><nav><button id="prev" aria-label="上一辆">←</button><output id="count"></output><button id="next" aria-label="下一辆">→</button></nav></footer>
<section><nav id="filters"></nav><small>方向键切换车辆 · __HINT__</small></section>
<div id="cards"></div>
<script>
const cars=__CARS__, fov=__FOV__, views=__VIEWS__;
const el=id=>document.getElementById(id);
let list=cars,active=cars.find(c=>c.id==='__INITIAL__')||cars[0],mode=views[0];
function show(car){
  active=car;
  el('shot').src=car[mode]; el('shot').alt=car.name+' '+el(mode).textContent;
  el('title').textContent=car.name;
  el('count').textContent=(list.indexOf(car)+1)+' / '+list.length;
  el('info').textContent=car.angle||car.wheel?car.group+'　·　'+el(mode).textContent:'垂直视野 '+fov+'°　·　车后 '+car.eye.distance.toFixed(2)+' m　·　机位高度 '+car.eye.height.toFixed(2)+' m';
  for(const key of views) el(key).setAttribute('aria-pressed',key===mode);
  for(const btn of el('cards').children) btn.setAttribute('aria-pressed',btn.dataset.id===car.id);
}
function select(group){
  list=cars.filter(c=>group==='全部'||c.group===group);
  for(const b of el('filters').children) b.setAttribute('aria-pressed',b.textContent===group);
  el('cards').replaceChildren(...list.map(car=>{
    const btn=document.createElement('button'),thumb=document.createElement('img');
    thumb.alt=''; thumb.loading='lazy'; thumb.src=car.rear||car.angle||car.wheel; btn.dataset.id=car.id;
    btn.append(thumb,car.name);btn.onclick=()=>{show(car);window.scrollTo(0,0)};return btn;
  }));
  show(list.includes(active)?active:list[0]);
}
for(const group of ['全部',...new Set(cars.map(c=>c.group))]){
  const btn=document.createElement('button');btn.textContent=group;btn.onclick=()=>select(group);el('filters').append(btn);
}
for(const key of views) el(key).onclick=()=>{mode=key;show(active)};
const step=d=>show(list[(list.indexOf(active)+d+list.length)%list.length]);
el('prev').onclick=()=>step(-1);el('next').onclick=()=>step(1);
document.onkeydown=e=>{if(e.key==='ArrowLeft')step(-1); if(e.key==='ArrowRight')step(1)};
select('全部');
</script></html>"""
html = (html.replace('__INITIAL__','falcon' if body else 'quartz')
        .replace('__SUBTITLE__','车身与前脸' if body else '轮胎、轮毂与刹车卡钳' if wheels else '车头与侧面' if studio else '平地追车视角')
        .replace('__HINT__','选择视角可对比不同车型' if studio else '细节图保留原机位透视')
        .replace('__RATIO__','5/4' if wheels else '54/31' if studio else '9/8')
        .replace('__VIEWS__',json.dumps(list(views)))
        .replace('__BUTTONS__',''.join(f'<button id="{k}">{v}</button>' for k,v in views.items())))
assert [c['id'] for c in frames] == [c['id'] for c in spec['cars']]
page = html.replace('__FOV__',str(spec['fov'])).replace('__CARS__',json.dumps(data,ensure_ascii=False).replace('</','<\\/'))
(folder/('vehicle-body.html' if body else 'vehicle-wheels.html' if wheels else 'vehicle-studio.html' if studio else 'vehicle-chase.html')).write_text(page)
