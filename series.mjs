// Indices are offsets from February 23. UTC arithmetic preserves the original local dates.
export const days=312
export const day=i=>new Date(Date.UTC(2026,1,23+i))
export const offset=(m,d=1)=>(Date.UTC(2026,m-1,d)-Date.UTC(2026,1,23))/86400000
export const month=i=>day(i).getUTCMonth()+1
export const date=i=>month(i)+' 月 '+day(i).getUTCDate()+' 日'
export const pad=i=>String(i).padStart(2,'0')
export const small=i=>pad(month(i))+'.'+pad(day(i).getUTCDate())
export const sum=a=>a.reduce((x,y)=>x+y,0)
export const clamp=(v,l,r)=>Math.min(r,Math.max(l,v))
export const span=m=>m?[Math.max(0,offset(m)),offset(m+1)-1]:[0,days-1]
export const range=(lo,hi)=>Array.from({length:hi-lo+1},(_,i)=>lo+i)
export const total=(panel,a,b)=>panel.labels.map((_,j)=>sum(panel.days.slice(a,b+1).map(x=>x[j])))
export const topIndex=a=>a.indexOf(Math.max(...a))
export const pct=(x,y)=>!y?'—':x>0&&x*100/y<0.05?'<0.1%':+(x*100/y).toFixed(1)+'%'
export const compact=n=>n>=1e8?+(n/1e8).toFixed(2)+' 亿':n>=1e4?+(n/1e4).toFixed(2)+' 万':Math.round(n).toLocaleString('en-US')
export const palette=['#e5e7e2','#c5e9df','#85d2c3','#41afa0','#0c887f','#056464','#123a50']
export function tile(n,peak,unmeasured){
  if(peak)return '#e57541'
  return palette[n?[1,1e7,5e7,1e8,3e8,1e9].filter(s=>s<=n).length:Number(unmeasured)]
}
export function series(panel,period){
  const run=panel.labels.map(()=>0)
  return panel.days.map((row,i)=>row.map((x,j)=>{
    run[j]+=x-(panel.days[i-period]?.[j]??0)
    return run[j]/period
  }))
}
export function axis(max){
  const mag=10**Math.floor(Math.log10((max||4)/4))
  return [1,1.25,1.5,2,2.5,3,4,5,6,7.5,10].find(n=>4*n*mag>=max)*mag*4
}
export function events(index,panel){
  if(index===0)return [[3,5,'GPT-5.4'],[4,23,'GPT-5.5'],[6,26,'5.6 Sol 预览'],[7,24,'Opus 5'],[9,22,'Opus 5.5'],[11,10,'Carbon 开放'],[12,11,'GPT-6.3']].map(([m,d,label])=>[offset(m,d),label])
  return [[],[1,2,3,4],[1,0,2,3],[0,2,3,4]][index].map(j=>[panel.days.findIndex(row=>row[j]>0),panel.labels[j].replace('JSY ','')]).sort(([a],[b])=>a-b)
}
// Interpolate the cumulative boundaries together to avoid bands crossing.
export function shape(values,width,height,max,share){
  const n=values.length
  const x=i=>width*i/(n-1)
  const bottom=values.map(()=>height)
  const f=y=>+y.toFixed(2)
  const curve=(ys,start,end,step)=>{
    let path=''
    for(let a=start;a!==end;a+=step){
      const b=a+step,mid=f((x(a)+x(b))/2)
      path+='C'+mid+' '+f(ys[a])+' '+mid+' '+f(ys[b])+' '+f(x(b))+' '+f(ys[b])
    }
    return path
  }
  const denom=values.map(v=>share?sum(v):max)
  return values[0].map((_,j)=>{
    const upper=bottom.map((y,i)=>denom[i]?Math.max(0,y-height*values[i][j]/denom[i]):height)
    const path='M0 '+f(bottom[0])+curve(bottom,0,n-1,1)+'L'+f(width)+' '+f(upper[n-1])+curve(upper,n-1,0,-1)+'Z'
    bottom.splice(0,n,...upper)
    return path
  })
}
