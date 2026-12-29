import {forceSimulation,forceLink,forceManyBody,forceCenter,forceCollide} from 'd3-force'
import DOMPurify from 'dompurify'
import {marked} from 'marked'
import hljs from 'highlight.js/lib/common'
const $=s=>document.querySelector(s)
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const hash=s=>'#'+encodeURIComponent(s)
const link=s=>'<a href="'+hash(s)+'">'+esc(s)+'</a>'
const vault=typeof entries!=='undefined'
const data=vault?entries:Object.entries(notes).map(([name,text])=>({name,text,kind:'md',folder:name==='HTTP-тесты'?'Практика':'Проекты'}))
const byName=new Map(data.map(n=>[n.name,n]))
const folders=vault?['Входящие','Атласы','Библиотека','Ответы ИИ','Проекты','Практика','Идеи']:['Проекты','Практика']
const colors=['#82c9bf','#b69afa','#ffbf79','#eb8eb6','#79b5f5','#b2d374','#ed997c']
const color=n=>colors[folders.indexOf(n.folder.split('/')[0])]||colors[0]
const key='IT2027-'+(vault?'local':'web')
const read=k=>JSON.parse(localStorage.getItem(key+k)||'[]')
const save=(k,v)=>localStorage.setItem(key+k,JSON.stringify(v))
const stars=new Set(read('stars'))
let recent=read('recent'), current,mode='Рядом',scale=1
for(const n of data){
  const src=n.text.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g,'')
  n.tags=[...src.matchAll(/(?:^|\s)#([\p{L}\d_-]+)/gu)].map(m=>m[1])
  if(!vault)n.tags.push('laravel',n.folder.toLowerCase())
  n.links=[...src.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map(m=>byName.has(m[1])?m[1]:data.find(x=>x.path?.endsWith('/'+m[1]))?.name).filter(Boolean)
}
const incoming=n=>data.filter(x=>x.links.includes(n.name))
const neighbors=n=>new Set([n.name,...n.links,...incoming(n).map(x=>x.name)])
$('select').innerHTML += [...new Set(data.flatMap(n=>n.tags))].sort().map(t=>'<option value="'+esc(t)+'">#'+esc(t)+'</option>').join('')
function tree(){
  const q=$('input').value.trim().toLowerCase(),tag=$('select').value
  const filtered=data.filter(n=>(!tag||n.tags.includes(tag))&&(n.name+' '+n.text).toLowerCase().includes(q))
  function group(title,items,prefix=''){
    const sub=new Set(items.map(n=>n.folder.slice(prefix.length+1).split('/')[0]).filter(Boolean))
    const children=prefix?[...sub].map(f=>group(f,items.filter(n=>n.folder.startsWith(prefix+'/'+f)),prefix+'/'+f)).join(''):''
    return '<details open><summary>'+esc(title)+' <small>'+items.length+'</small></summary>'+children+items.filter(n=>!prefix||n.folder===prefix).map(n=>link(n.name)).join('')+'</details>'
  }
  const roots=[...new Set([...folders,...data.map(n=>n.folder.split('/')[0])])]
  $('#list').innerHTML=filtered.length?group('★ Избранное',filtered.filter(n=>stars.has(n.name)))+roots.map(f=>group(f,filtered.filter(n=>n.folder.split('/')[0]===f),f)).join(''):'Нет совпадений'
  for(const el of document.querySelectorAll('nav a')) if(el.textContent===current.name)el.className='current'
  $('#star').textContent=stars.has(current.name)?'★ В избранном':'☆ В избранное'
}
function graph(){
  const near=neighbors(current)
  if(mode==='Атлас')for(const s of [...near])for(const name of neighbors(byName.get(s)))near.add(name)
  const nodes=data.filter(n=>mode==='Все'||near.has(n.name)).map(n=>({id:n.name,n}))
  const edges=nodes.flatMap(a=>a.n.links.filter(b=>nodes.some(x=>x.id===b)).map(b=>({source:a.id,target:b})))
  const focus=nodes.find(n=>n.id===current.name)
  focus.fx=260;focus.fy=228
  forceSimulation(nodes).force('link',forceLink(edges).id(d=>d.id).distance(135))
    .force('charge',forceManyBody().strength(-600)).force('center',forceCenter(260,228))
    .force('space',forceCollide(72)).stop().tick(220)
  const w=Math.max(260,...nodes.map(n=>Math.abs(n.x-260)+105))/scale
  const h=Math.max(235,...nodes.map(n=>Math.abs(n.y-228)+55))/scale
  $('#map').setAttribute('viewBox',[260-w,228-h,2*w,2*h].join(' '))
  $('#map').innerHTML=edges.map(({source:a,target:b})=>`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`).join('')+nodes.map(({id,x,y,n})=>
    `<a href="${hash(id)}"><title>${esc(id)}</title><circle cx="${x}" cy="${y}" r="${id===current.name?15:10}" fill="${color(n)}" stroke="${id===current.name?'var(--ink)':'none'}" stroke-width="3"/><text x="${x}" y="${y+35}">${esc(id.length>19?id.slice(0,17)+'…':id)}</text></a>`).join('')
  $('#legend').innerHTML=[...new Set(nodes.map(x=>x.n.folder))].map(f=>'<span><b style="color:'+color({folder:f})+'">●</b> '+esc(f)+'</span>').join('')
  $('#filters').innerHTML=['Рядом','Атлас','Все'].map(m=>'<button class="'+(mode===m?'current':'')+'">'+m+'</button>').join('')
}
function expand(on){
  $('aside').classList.toggle('large',on)
  $('#expand').textContent=on?'Свернуть':'Развернуть'
  mode=on?'Все':'Рядом';graph()
}
$('#filters').onclick=e=>{if(e.target.tagName==='BUTTON'){mode=e.target.textContent;graph()}}
$('#expand').onclick=()=>expand(!$('aside').classList.contains('large'))
document.onkeydown=e=>{if(e.key==='Escape')expand(false)}
$('#map').onclick=e=>{if(e.target.closest('a'))setTimeout(()=>expand(false),0)}
function attachment(n){
  const url=n.path.split('/').map(encodeURIComponent).join('/')
  return n.kind==='pdf'?'<iframe title="PDF" src="'+url+'"></iframe><a href="'+url+'">Открыть PDF</a>':'<img alt="" src="'+url+'">'
}
let renderer
async function diagram(block){
  if(!renderer)renderer=new Promise(resolve=>{
    const script=document.createElement('script')
    script.src='mermaid.min.js'
    script.onload=()=>{mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'neutral'});resolve()}
    document.head.append(script)
  })
  await renderer
  const div=document.createElement('div')
  div.className='diagram';div.textContent=block.textContent
  block.parentNode.replaceWith(div)
  try{await mermaid.run({nodes:[div]})}catch{div.textContent=block.textContent}
}
function render(){
  let name
  try{name=decodeURIComponent(location.hash.slice(1))}catch{}
  current=byName.get(name)||byName.get(vault?'Начало':'Проекты')||data[0]
  document.title=current.name+' · IT 2027'
  $('#crumb').textContent=current.folder+'   '+current.tags.map(t=>'#'+t).join(' ')
  const body=$('#body')
  if(current.kind==='md'){
    const raw=current.text.startsWith('<h1')?current.text:marked.parse(current.text)
    body.innerHTML=DOMPurify.sanitize(raw,{USE_PROFILES:{html:true},FORBID_TAGS:['style','form','input'],FORBID_ATTR:['style','id','name']})
    const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT)
    const texts=[]
    while(walker.nextNode())texts.push(walker.currentNode)
    for(const node of texts){
      if(node.parentElement.closest('code,pre,a'))continue
      const parts=node.data.split(/(!?\[\[.*?\]\])/g)
      if(parts.length===1)continue
      const t=document.createElement('template')
      t.innerHTML=parts.map((s,i)=>{
        if(i%2===0)return esc(s)
        const [title,label]=s.replace(/^!?\[\[/,'').slice(0,-2).split('|')
        const n=byName.get(title)||data.find(x=>x.path?.endsWith('/'+title))
        if(!n)return esc(s)
        if(s.startsWith('!')&&n.kind!=='md')return attachment(n)
        return '<a href="'+hash(n.name)+'">'+esc(label||n.name)+'</a>'
      }).join('')
      node.replaceWith(t.content)
    }
    for(const code of body.querySelectorAll('pre code')){
      if(code.classList.contains('language-mermaid'))diagram(code)
      else hljs.highlightElement(code)
    }
  }else body.innerHTML='<h1>'+esc(current.name)+'</h1>'+attachment(current)
  $('#back').innerHTML=incoming(current).map(n=>link(n.name)).join('')||'Нет входящих ссылок'
  recent=[current.name,...recent.filter(s=>s!==current.name&&byName.has(s))].slice(0,7)
  save('recent',recent)
  $('#recent').innerHTML=recent.slice(1).map(link).join('')
  mode=current.folder==='Атласы'?'Атлас':'Рядом'
  tree();graph();window.scrollTo(0,0)
}
$('#star').onclick=()=>{if(stars.has(current.name))stars.delete(current.name);else stars.add(current.name);save('stars',[...stars]);tree()}
function theme(light){
  document.body.classList.toggle('light',light)
  $('#theme').textContent=light?'☾ Тёмная':'☼ Светлая'
  save('theme',light)
}
theme(read('theme')===true)
$('#theme').onclick=()=>theme(!document.body.classList.contains('light'))
$('input').oninput=tree
$('select').onchange=tree
window.onhashchange=render
render()
