import {days,month,span,date,day,small,range,sum,clamp,total,topIndex,pct,compact,palette,tile,series,axis,events,shape} from './series.mjs'

const {panels,unknown}=window.yearData
const daily=panels[0].days.map(sum),peak=topIndex(daily)
const $=s=>document.querySelector(s)
const ids=['models','agents','devices','apps']
const titles=['模型更替','Agent 使用占比','设备使用占比','操作入口占比']
const dimensions=['模型','Agent','设备','操作入口']
const param=new URLSearchParams(location.search)
let chosen=range(2,12).includes(+param.get('month'))?+param.get('month'):0
let period=[1,7,14,28].includes(+param.get('days'))?+param.get('days'):14
let [a,b]=span(chosen)
let modes=/^[01]{4}$/.test(param.get('view'))?[...param.get('view')].map(v=>v==='1'):[false,true,true,true]
let pin=null,active=null,source=null,selected=peak
const values=[],highlights=[null,null,null,null],plots=[]
const more=i=>unknown.includes(i)?'有活动，缺少用量明细':'未找到记录'
const dot=c=>'<i class="dot" style="--swatch:'+c+'"></i>'
const exact=n=>Math.round(n).toLocaleString('en-US')
const go=id=>document.getElementById(id).scrollIntoView({block:'start'})
function updateAddress(){
  const url=new URL(location.href)
  for(const [key,v] of [['month',chosen],['days',period===14?0:period],['view',modes.map(Number).join('')==='0111'?'':modes.map(Number).join('')]]){
    if(v)url.searchParams.set(key,v)
    else url.searchParams.delete(key)
  }
  history.replaceState(null,'',url)
}
function overview(k,p,stats){
  if(chosen){
    const j=topIndex(stats)
    return chosen+' 月共 '+compact(sum(stats))+' tokens，'+p.labels[j]+' 占 '+pct(stats[j],sum(stats))+'。'
  }
  const share=(m,j)=>{
    const row=total(p,...span(m))
    return pct(row[j],sum(row))
  }
  if(k===0)return '5 月，GPT-5.5 占了 '+share(5,2)+'。到 12 月，GPT-6.3 Astra 以 '+share(12,6)+' 居首。'
  if(k===1)return '8 月，Claude Code 月用量首次超过 Codex。12 月，Antigravity 占 '+share(12,3)+'。'
  if(k===2)return '春天主要用实验室电脑，9 月转到 MacBook，12 月 Mac mini 占 '+share(12,3)+'。'
  return '从 VS Code 扩展转向桌面应用。12 月，Antigravity 以 '+share(12,4)+' 居首。'
}
for(const m of [0,...range(2,12)]){
  const button=document.createElement('button')
  button.textContent=m?m+'月':'全年'
  button.dataset.month=m
  button.onclick=()=>filter(m)
  $('.monthbar').append(button)
}
$('#period').value=period
$('#period').onchange=()=>{period=+$('#period').value;filter(chosen)}
function filter(m){
  chosen=m
  ;[a,b]=span(m)
  reset()
  highlights.fill(null)
  updateAddress()
  render()
  if(m)pick(a+topIndex(daily.slice(a,b+1)))
  else pick(peak)
  const btn=$('.monthbar [aria-pressed=true]'),box=$('.monthbar')
  box.scrollLeft=btn.offsetLeft-(box.clientWidth-btn.clientWidth)/2
}
const label=(x,y,s,cls='',anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" class="'+cls+'">'+s+'</text>'
const line=(x,y,x2,y2,cls)=>'<line x1="'+x+'" x2="'+x2+'" y1="'+y+'" y2="'+y2+'" class="'+cls+'"/>'
const unit=n=>n>=1e8?+(n/1e8).toFixed(2)+'亿':n>=1e4?+(n/1e4).toFixed(2)+'万':+n.toFixed(1)
function graph(k){
  const ui=plots[k],p=panels[k],share=modes[k]
  const sw=ui.chart.clientWidth
  const mobile=sw<600, left=mobile?38:58
  const w=sw-left-(mobile?9:16),h=mobile?198:k?226:265
  if(w<1)return
  const x=i=>left+w*(i-a)/(b-a)
  const rows=values[k].slice(a,b+1),limit=axis(Math.max(...rows.map(sum)))
  const ticks=range(a,b).filter(i=>{
    const d=day(i).getUTCDate()
    if(chosen)return d===1||d%((mobile&&b-a>15)?10:5)===0
    return d===1&&(!mobile||month(i)%2===1)
  })
  const marks=events(k,p).filter(([i])=>i>=a&&i<=b)
  // Move the labels only. The dotted rules always mark the actual event day.
  const lanes=[]
  const tags=marks.map(([i,t])=>{
    const s=mobile?t.replace(' 预览','').replace(' 开放','').replace(' 桌面端',''):t
    const size=Array.from(s).reduce((z,c)=>z+(c.charCodeAt(0)>255?14:7.6),0)+9
    let tx=clamp(x(i),size/2,sw-size/2)
    if(lanes[0]&&tx-size/2<lanes[0]&&lanes[0]+size<=sw&&lanes[0]+size/2-x(i)<(mobile?33:51))tx=lanes[0]+size/2
    let j=lanes.findIndex(end=>end<=tx-size/2)
    if(j===-1)j=lanes.length
    lanes[j]=tx+size/2
    return {i,s,tx,j}
  })
  const top=marks.length?(mobile?12+lanes.length*21:21+lanes.length*36):14
  const height=top+h+36
  ui.left=left;ui.top=top;ui.w=w;ui.h=h;ui.events=marks
  let svg='<svg width="'+sw+'" height="'+height+'" aria-hidden="true">'
  for(const t of [0,.25,.5,.75,1]){
    const y=top+h*(1-t)
    svg+=line(left,y,left+w,y,'gridline')+label(left-9,y+4,share?t*100+'%':unit(limit*t),'axis','end')
  }
  const paths=shape(rows,w,h,limit,share)
  svg+='<g transform="translate('+left+' '+top+')">'+paths.map((d,j)=>'<path class="band" d="'+d+'" fill="'+p.colors[j]+'"/>').join('')+'</g>'
  if(share)svg+=line(left,top+h/2,left+w,top+h/2,'half')
  for(const i of ticks){
    const str=chosen?day(i).getUTCDate()+'日':month(i)+'月'
    svg+=line(x(i),top,x(i),top+h,'tick')+label(Math.min(x(i),sw-15),top+h+23,str,'axis')
  }
  for(const {i,tx,j} of tags){
    const z=top-12-j*(mobile?21:36)
    svg+=line(x(i),top,x(i),top+h,'backrule')+line(x(i),top,x(i),top+h,'rule')
    if(Math.abs(tx-x(i))>6||j)svg+=line(tx,z+4,x(i),top,'leader')
    svg+='<circle cx="'+x(i)+'" cy="'+top+'" r="3.1" fill="currentColor"/>'
  }
  for(const {i,s,tx,j} of tags){
    const z=top-12-j*(mobile?21:36)
    if(!mobile)svg+=label(tx,z-17,small(i),'when')
    svg+=label(tx,z,s,'what')
  }
  ui.chart.innerHTML=svg+'</svg>'
  ui.guide.style.top=top+'px'
  ui.guide.style.height=h+'px'
  ui.chart.setAttribute('aria-valuemin',a)
  ui.chart.setAttribute('aria-valuemax',b)
  ui.chart.setAttribute('aria-valuenow',a)
  ui.chart.setAttribute('aria-valuetext',date(a))
  emphasize(k,highlights[k])
}
function emphasize(k,index){
  const ui=plots[k]
  ui.chart.querySelectorAll('.band').forEach((el,j)=>el.style.opacity=index===null||index===j?1:.14)
  for(const el of ui.legend.children)el.classList.toggle('fade',index!==null&&index!==+el.dataset.j)
}
function render(){
  for(const el of $('.monthbar').children)el.setAttribute('aria-pressed',chosen===+el.dataset.month)
  panels.forEach((p,k)=>{
    values[k]=series(p,period)
    const ui=plots[k],stats=total(p,a,b)
    ui.summary.textContent=overview(k,p,stats)
    ui.legend.replaceChildren()
    p.labels.forEach((s,j)=>{
      if(!stats[j])return
      const item=document.createElement('button')
      item.dataset.j=j
      item.innerHTML=dot(p.colors[j])+s+' <span>'+pct(stats[j],sum(stats))+'</span>'
      item.title=s+' · '+exact(stats[j])+' tokens'
      item.setAttribute('aria-pressed','false')
      item.onpointerenter=e=>{if(e.pointerType==='mouse')emphasize(k,j)}
      item.onpointerleave=()=>emphasize(k,highlights[k])
      item.onclick=()=>{
        highlights[k]=highlights[k]===j?null:j
        for(const el of ui.legend.children)el.setAttribute('aria-pressed',highlights[k]===+el.dataset.j)
        emphasize(k,highlights[k])
      }
      ui.legend.append(item)
    })
    graph(k)
  })
}
function reset(){
  pin=null;active=null;source=null
  for(const ui of plots){ui.tip.hidden=true;ui.guide.hidden=true}
}
function point(i,k){
  active=i;source=k
  plots.forEach((ui,t)=>{
    const x=ui.left+ui.w*(i-a)/(b-a)
    ui.guide.hidden=false;ui.guide.style.left=x+'px'
    const v=values[t][i],n=sum(v)
    const desc=period===1?'当日':period+' 天日均'
    ui.chart.setAttribute('aria-valuenow',i)
    ui.chart.setAttribute('aria-valuetext',date(i)+' '+desc+' '+exact(n)+' tokens')
    ui.tip.hidden=t!==k
    if(t!==k)return
    const meta=ui.events.find(([d])=>d===i)
    const list=v.map((z,j)=>[z,j]).filter(([z])=>z>0).sort(([u],[v])=>v-u)
    const details=list.map(([z,j])=>'<div>'+dot(panels[t].colors[j])+panels[t].labels[j]+'<span>'+compact(z)+'</span><b>'+pct(z,n)+'</b></div>').join('')
    ui.tip.innerHTML='<header><strong>'+date(i)+'</strong>'+(meta?meta[1]:'')+'<button aria-label="关闭详情">×</button></header>'+
      '<p>'+desc+'　'+(n?exact(n)+' tokens':more(i))+'</p>'+details+
      (period>1?'<footer>当日'+(daily[i]?'共 '+exact(daily[i])+' tokens':' '+more(i))+'</footer>':'')
    ui.tip.querySelector('button').onclick=e=>{e.stopPropagation();reset()}
    ui.tip.style.left=clamp(x>ui.left+ui.w/2?x-16-ui.tip.offsetWidth:x+16,0,ui.chart.clientWidth-ui.tip.offsetWidth)+'px'
    ui.tip.style.top=Math.max(0,ui.top+(ui.h-ui.tip.offsetHeight)/2)+'px'
  })
}
panels.forEach((p,k)=>{
  const section=document.createElement('section')
  section.id=ids[k];section.className='panel'
  section.innerHTML='<div class="heading"><h2><span>0'+(k+1)+'</span>'+titles[k].replace('使用占比','变化').replace('操作入口占比','操作入口')+'</h2>'+
    '<div class="switch" role="group" aria-label="'+dimensions[k]+'图显示方式"><button>用量</button><button>占比</button></div></div>'+
    '<p class="summary"></p><div class="frame"><div class="chart" role="slider" tabindex="0" aria-label="'+dimensions[k]+'趋势，左右键查看日期"></div>'+
    '<div class="guide" hidden></div><aside hidden class="tip"></aside></div><div class="legend"></div>'
  $('#charts').append(section)
  const find=s=>section.querySelector('.'+s)
  const ui={chart:find('chart'),legend:find('legend'),summary:find('summary'),guide:find('guide'),tip:find('tip')}
  plots.push(ui)
  const buttons=Array.from(find('switch').children)
  const setButtons=()=>buttons.forEach((el,j)=>el.setAttribute('aria-pressed',modes[k]===!!j))
  setButtons()
  buttons.forEach((btn,j)=>btn.onclick=()=>{reset();modes[k]=!!j;setButtons();graph(k);updateAddress()})
  const findDay=e=>clamp(Math.round(a+(e.clientX-ui.chart.getBoundingClientRect().left-ui.left)*(b-a)/ui.w),a,b)
  ui.chart.onpointermove=e=>{
    if(e.pointerType==='mouse'&&pin===null)point(findDay(e),k)
    if(e.pointerType==='touch'&&e.buttons===1&&Math.abs(e.clientX-ui.start)>5){
      pin=findDay(e);point(pin,k);pick(pin)
    }
  }
  ui.chart.onpointerdown=e=>{ui.start=e.clientX}
  ui.chart.onpointerleave=()=>{if(pin===null)reset()}
  ui.chart.onclick=e=>{
    const i=findDay(e)
    if(pin===i&&source===k){reset();return}
    pin=i;point(i,k);pick(i)
  }
  ui.chart.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft','Home','End','Enter',' '].includes(e.key))return
    e.preventDefault()
    if((e.key==='Enter'||e.key===' ')&&pin!==null){reset();return}
    const i=active??a
    pin=e.key==='Home'?a:e.key==='End'?b:clamp(i+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),a,b)
    point(pin,k);pick(pin)
  }
})
const grid=$('#grid')
$('#scale').innerHTML=palette.map(c=>'<i style="background:'+c+'"></i>').join('')
function calendar(){
  grid.replaceChildren()
  const blocks=grid.clientWidth<730?[[0,153],[154,311]]:[[0,311]]
  for(const [lo,hi] of blocks){
    const div=document.createElement('div')
    div.className='weeks'
    const cols=Math.ceil((hi-lo+1)/7)
    div.style.setProperty('--cols',cols)
    for(const j of [0,2,4,6]){
      const t=document.createElement('span')
      t.style.gridArea=(j+2)+' / 1'
      t.textContent='周'+'一二三四五六日'[j]
      div.append(t)
    }
    for(const i of range(lo,hi)){
      const col=2+Math.floor((i-lo)/7),row=(i-lo)%7+2
      if(row===2&&day(i).getUTCDate()<=7&&col<=cols){
        const m=document.createElement('span')
        m.textContent=month(i)+'月'
        m.style.gridArea='1 / '+col
        div.append(m)
      }
      const square=document.createElement('button')
      square.className='tile'
      square.style.gridArea=row+' / '+col
      square.style.backgroundColor=tile(daily[i],i===peak,unknown.includes(i))
      square.dataset.day=i
      square.setAttribute('aria-label',date(i)+' '+(daily[i]?exact(daily[i])+' tokens':more(i)))
      square.onclick=()=>{reset();pick(i)}
      square.onpointerenter=e=>{if(e.pointerType==='mouse')pick(i)}
      square.onkeydown=e=>{
        const delta={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7}[e.key]
        if(!delta)return
        e.preventDefault()
        pick(clamp(i+delta,0,days-1))
        grid.querySelector('[tabindex="0"]').focus({preventScroll:true})
      }
      div.append(square)
    }
    grid.append(div)
  }
  pick(selected)
}
function pick(i){
  selected=i
  for(const el of grid.querySelectorAll('button')){
    const current=+el.dataset.day===i
    el.tabIndex=current?0:-1
    el.setAttribute('aria-pressed',current)
  }
  $('#caldate').textContent=date(i)
  $('#prev').disabled=i===0;$('#next').disabled=i===days-1
  $('#daily').innerHTML=daily[i]?'<b>'+exact(daily[i])+' tokens</b><div>'+panels.map(p=>{
    const j=topIndex(p.days[i])
    return '<span>'+dot(p.colors[j])+p.labels[j]+'</span>'
  }).join('')+'</div>':more(i)
  $('#daily').setAttribute('aria-label',date(i)+' '+(daily[i]?exact(daily[i])+' tokens，当日用量最多的模型、Agent、设备、入口':''))
}
$('#next').onclick=()=>pick(Math.min(selected+1,days-1))
$('#prev').onclick=()=>pick(Math.max(selected-1,0))
$('#locate').onclick=()=>{
  const i=selected
  period=1;$('#period').value=1
  filter(month(i))
  history.replaceState(null,'','#models')
  pin=i;pick(i);point(i,0);go('models')
}
let noticeTimer
function message(s){
  const box=$('#notice')
  box.textContent=s;box.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>box.hidden=true,2300)
}
$('.share').onclick=async()=>{
  const url=new URL(location.href)
  url.hash=$('.hero').getBoundingClientRect().bottom>$('.mast').offsetHeight?'':($('nav [aria-current]')?.hash??'')
  try{
    if(navigator.share&&navigator.maxTouchPoints>0){
      await navigator.share({title:document.title,url:url.href})
    }else{
      await navigator.clipboard.writeText(url.href)
      message('链接已复制')
    }
  }catch(e){if(e.name!=='AbortError')window.prompt('复制链接',url.href)}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')reset()})
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.frame, nav'))reset()
})
const navs=Array.from(document.querySelectorAll('nav a'))
navs.forEach((el,k)=>el.addEventListener('click',()=>{
  if(pin!==null&&k<4)point(pin,k)
  else reset()
}))
function nav(){
  const threshold=Math.max(innerHeight*.34,$('.mast').offsetHeight+$('#periods').offsetHeight+12)
  const pos=innerHeight+scrollY>=document.documentElement.scrollHeight-3?navs.length-1:Math.max(0,navs.findLastIndex(el=>$(el.hash).getBoundingClientRect().top<threshold))
  navs.forEach((el,j)=>{if(pos===j)el.setAttribute('aria-current','location');else el.removeAttribute('aria-current')})
}
window.addEventListener('scroll',nav,{passive:true})
let width=innerWidth
window.addEventListener('resize',()=>{
  if(width===innerWidth)return
  width=innerWidth
  reset();plots.forEach((_,i)=>graph(i));calendar()
})
calendar();filter(chosen);nav()
if(navs.some(el=>el.hash===location.hash))requestAnimationFrame(()=>go(location.hash.slice(1)))

// The text displayed in the preview is also the sole source for the clipboard.
const recipe=$('#recipe-text'),preview=$('#show-recipe')
function showRecipe(open){
  recipe.hidden=!open
  preview.textContent=open?'收起全文':'查看全文'
  preview.setAttribute('aria-expanded',String(open))
}
preview.onclick=()=>showRecipe(recipe.hidden)
const copiedTimers=new WeakMap()
async function copyPrompt(){
  const copy=this
  const label=copy.querySelector('span')
  clearTimeout(copiedTimers.get(copy))
  label.textContent='复制提示词'
  try{
    await navigator.clipboard.writeText(recipe.value)
  }catch{
    const collapsed=recipe.hidden
    showRecipe(true)
    recipe.focus({preventScroll:true})
    recipe.select()
    recipe.setSelectionRange(0,recipe.value.length)
    let done=false
    try{done=document.execCommand('copy')}catch{}
    if(!done){
      recipe.scrollIntoView({block:'center'})
      message('已选中全文，请手动复制')
      return
    }
    showRecipe(!collapsed)
    copy.focus({preventScroll:true})
  }
  label.textContent='已复制'
  message('已复制完整提示词')
  copiedTimers.set(copy,setTimeout(()=>{label.textContent='复制提示词'},2400))
}
$('#copy-top').onclick=copyPrompt
$('#copy-recipe').onclick=copyPrompt

// Only request the provider's image on the public site. No external script executes here.
const mapLink=$('#visit-map'),mapText=$('#map-text'),mapChoice=$('#map-choice')
const mapKey='2026AIusage.visitor-map'
const production=location.origin==='https://siyuanj.github.io'&&location.pathname.startsWith('/2026AIusage/')
const privacySignal=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1'
let mapEnabled=!privacySignal
try{if(localStorage.getItem(mapKey)==='off')mapEnabled=false}catch{}
function displayMap(){
  mapLink.querySelector('img')?.remove()
  mapText.hidden=false
  mapChoice.hidden=privacySignal||!production
  mapChoice.textContent=mapEnabled?'关闭统计':'开启统计'
  if(!production||!mapEnabled){
    mapText.textContent=!production?'预览不计入访问量':privacySignal?'已遵循浏览器的隐私偏好':'此浏览器已关闭访客统计'
    return
  }
  mapText.textContent='正在加载访客地图…'
  const image=new Image()
  image.alt='2026 AI 年报的访客分布'
  image.referrerPolicy='origin'
  image.hidden=true
  image.onload=()=>{
    if(!image.isConnected)return
    mapText.hidden=true
    image.hidden=false
  }
  image.onerror=()=>{
    if(image.isConnected)mapText.textContent='地图暂时无法显示，前往统计页面 ↗'
  }
  mapLink.append(image)
  image.src='https://mapmyvisitors.com/map.png?cl=389b90&w=600&t=tt&d=qpClTtLOWFK2jfFjXwLPwXK_juIqUr0N1VWlGCULWoA&co=fcfaf4&ct=183b4b'
}
mapChoice.onclick=()=>{
  mapEnabled=!mapEnabled
  try{
    if(mapEnabled)localStorage.removeItem(mapKey)
    else localStorage.setItem(mapKey,'off')
    message(mapEnabled?'已开启访客统计':'此浏览器后续访问不再加载地图')
  }catch{message('浏览器无法保存偏好，本次更改仅对当前页面生效')}
  displayMap()
}
displayMap()
