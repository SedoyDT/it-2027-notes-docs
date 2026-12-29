import {forceSimulation,forceLink,forceManyBody,forceCenter,forceCollide} from 'd3-force'
import DOMPurify from 'dompurify'
import {marked} from 'marked'
import hljs from 'highlight.js/lib/common'
const $=s=>document.querySelector(s)
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const hash=s=>'#'+encodeURIComponent(s)
const link=s=>'<a href="'+hash(s)+'">'+esc(s)+'</a>'
const vault=typeof entries!=='undefined'
const home='IT 2027'
const publicFolders={'Notes API':'Проекты','Получение заметки':'Проекты/Notes API/Задачи','Задачи':'Проекты/Notes API','HTTP-тесты':'Практика'}
const data=vault?entries:Object.entries(notes).map(([name,text])=>({name,text,kind:'md',folder:publicFolders[name]||'Теория'}))
const folders=['Проекты','Теория','Практика']
if(vault)folders.push('Атласы','Библиотека','Ответы ИИ','Идеи','Входящие')
const byName=new Map(data.map(n=>[n.name,n]))
const title=name=>name==='Получение заметки'?'001. '+name:name
const types={root:'Главная',section:'Раздел',project:'Проект',task:'Задача',atlas:'Атлас',note:'Заметка'}
const palette={root:'#b69afa',section:'#82c9bf',project:'#79b5f5',task:'#ffbf79',atlas:'#eb8eb6',note:'#aaaac2'}
const color=n=>palette[n.type]
function section(name,parent){
  if(!byName.has(name)){
    const node={name,folder:name,parent,kind:'md',text:'',virtual:true}
    byName.set(name,node)
    data.push(node)
  }
}
for(const f of folders)section(f,home)
for(const n of data){
  const parts=n.folder.split('/').filter(f=>f&&f!=='.')
  if(parts.at(-1)===n.name)parts.pop()
  let parent=home
  for(const part of parts){
    section(part,parent)
    parent=part
  }
  n.parent=n.name===home?null:n.name==='Проекты'?home:n.parent||parent
  n.type=n.name===home?'root':n.parent===home||n.name==='Задачи'?'section':n.parent==='Проекты'?'project':n.parent==='Задачи'?'task':n.parent==='Атласы'?'atlas':'note'
}
const children=name=>data.filter(n=>n.parent===name).sort((a,b)=>name===home?folders.indexOf(a.name)-folders.indexOf(b.name):a.name.localeCompare(b.name,'ru'))
function pathTo(n){
  const path=[]
  while(n&&!path.includes(n)){path.unshift(n);n=byName.get(n.parent)}
  return path
}
const folded=new Set(folders.filter(f=>f!=='Проекты'))
const pathLink=n=>'<a href="'+hash(n.name)+'">'+esc(title(n.name))+'</a>'
const key='IT2027-'+(vault?'local':'web')
const read=k=>JSON.parse(localStorage.getItem(key+k)||'[]')
const save=(k,v)=>localStorage.setItem(key+k,JSON.stringify(v))
const stars=new Set(read('stars'))
let recent=read('recent'), current,mode='Рядом',scale=1
for(const n of data){
  const src=n.text.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g,'')
  n.tags=[...src.matchAll(/(?:^|\s)#([\p{L}\d_-]+)/gu)].map(m=>m[1])
  if(!vault&&!n.virtual&&n.name!==home)n.tags.push('laravel',n.folder.split('/')[0].toLowerCase())
  n.links=[...src.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map(m=>byName.has(m[1])?m[1]:data.find(x=>x.path?.endsWith('/'+m[1]))?.name).filter(Boolean)
}
const incoming=n=>data.filter(x=>x.links.includes(n.name))
const neighbors=n=>new Set([n.name,...n.links,...(n.parent?[n.parent]:[]),...children(n.name).map(x=>x.name),...incoming(n).map(x=>x.name)])
$('select').innerHTML += [...new Set(data.flatMap(n=>n.tags))].sort().map(t=>'<option value="'+esc(t)+'">#'+esc(t)+'</option>').join('')
function tree(){
  const q=$('input').value.trim().toLowerCase(),tag=$('select').value
  const filtered=data.filter(n=>(!tag||n.tags.includes(tag))&&(n.name+' '+n.text).toLowerCase().includes(q))
  function branch(n){
    const items=children(n.name)
    const row='<div class="row '+(n===current?'current':'')+'">'+pathLink(n)+'</div>'
    if(!items.length)return row
    return '<details '+(!folded.has(n.name)?'open':'')+' data-name="'+esc(n.name)+'"><summary>'+row+'</summary>'+items.map(branch).join('')+'</details>'
  }
  const fav=data.filter(n=>stars.has(n.name))
  $('#list').innerHTML=q||tag?filtered.map(pathLink).join('')||'Нет совпадений':
    branch(byName.get(home))+(fav.length?'<h3>★ Избранное</h3>'+fav.map(pathLink).join(''):'')
  for(const el of document.querySelectorAll('details'))el.ontoggle=()=>{if(el.open)folded.delete(el.dataset.name);else folded.add(el.dataset.name)}
  $('#star').textContent=stars.has(current.name)?'★ В избранном':'☆ В избранное'
}
function structure(){
  const rows=[]
  function visit(n,depth){
    const y=26+rows.length*42,x=21+depth*23
    const items=children(n.name)
    const parent=rows.find(r=>r.n.name===n.parent)
    rows.push({n,x,y,parent,items})
    if(!folded.has(n.name))for(const child of items)visit(child,depth+1)
  }
  visit(byName.get(home),0)
  const map=$('#map')
  map.setAttribute('viewBox','0 0 360 '+(rows.length*42+12))
  map.innerHTML=rows.filter(r=>r.parent).map(({parent:p,x,y})=>
    '<path d="M'+p.x+' '+p.y+' V'+y+' H'+x+'" fill="none" stroke="var(--muted)"/>').join('')+
    rows.map(({n,x,y,items})=>`<a href="${hash(n.name)}"><circle cx="${x}" cy="${y}" r="${n===current?9:6}" fill="${color(n)}"/><text style="text-anchor:start;font-weight:${n===current?700:400}" x="${x+16}" y="${y+5}">${esc(title(n.name))}</text></a>`+
    (items.length?`<a href="#toggle" data-fold="${esc(n.name)}" aria-label="Свернуть или раскрыть ${esc(n.name)}"><text x="342" y="${y+6}">${folded.has(n.name)?'+':'−'}</text></a>`:'')).join('')
  $('#legend').innerHTML=[...new Set(rows.map(r=>r.n.type))].map(t=>'<span><b style="color:'+palette[t]+'">●</b> '+types[t]+'</span>').join('')
}
function graph(){
  $('#map').classList.toggle('structure',mode==='Дерево')
  $('#filters').innerHTML=['Дерево','Рядом','Атлас','Все'].map(m=>'<button class="'+(mode===m?'current':'')+'">'+m+'</button>').join('')
  if(mode==='Дерево')return structure()

  const near=neighbors(current)
  if(mode==='Атлас')for(const s of [...near])for(const name of neighbors(byName.get(s)))near.add(name)
  const nodes=data.filter(n=>mode==='Все'||near.has(n.name)).map(n=>({id:n.name,n}))
  const edges=nodes.flatMap(a=>[...new Set([...a.n.links,a.n.parent])].filter(b=>nodes.some(x=>x.id===b)).map(b=>({source:a.id,target:b,relation:b!==a.n.parent})))
  const focus=nodes.find(n=>n.id===current.name)
  focus.fx=260;focus.fy=228
  forceSimulation(nodes).force('link',forceLink(edges).id(d=>d.id).distance(135))
    .force('charge',forceManyBody().strength(-600)).force('center',forceCenter(260,228))
    .force('space',forceCollide(72)).stop().tick(220)
  const w=Math.max(260,...nodes.map(n=>Math.abs(n.x-260)+105))/scale
  const h=Math.max(235,...nodes.map(n=>Math.abs(n.y-228)+55))/scale
  $('#map').setAttribute('viewBox',[260-w,228-h,2*w,2*h].join(' '))
  $('#map').innerHTML=edges.map(({source:a,target:b,relation})=>`<line stroke-dasharray="${relation?"5 5":"none"}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`).join('')+nodes.map(({id,x,y,n})=>
    `<a href="${hash(id)}"><title>${esc(id)}</title><circle cx="${x}" cy="${y}" r="${id===current.name?15:10}" fill="${color(n)}" stroke="${id===current.name?'var(--ink)':'none'}" stroke-width="3"/><text x="${x}" y="${y+35}">${esc(id.length>19?id.slice(0,17)+'…':id)}</text></a>`).join('')
  $('#legend').innerHTML='Пунктир — смысловая связь · линия — вложенность'

}
function expand(on){
  $('aside').classList.toggle('large',on)
  $('#expand').textContent=on?'Свернуть':'Развернуть'
  graph()
}
$('#filters').onclick=e=>{if(e.target.tagName==='BUTTON'){mode=e.target.textContent;graph()}}
$('#expand').onclick=()=>expand(!$('aside').classList.contains('large'))
document.onkeydown=e=>{if(e.key==='Escape')expand(false)}
$('#map').onclick=e=>{
  const a=e.target.closest('a')
  if(!a)return
  const name=a.dataset.fold
  if(name){
    e.preventDefault()
    if(folded.has(name))folded.delete(name);else folded.add(name)
    tree();graph()
  }else $('aside').classList.remove('large')
  $('#expand').textContent=$('aside').classList.contains('large')?'Свернуть':'Развернуть'
}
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
  current=byName.get(name)||byName.get(home)||data[0]
  document.title=current.name+' · IT 2027'
  const trail=pathTo(current)
  for(const n of trail)folded.delete(n.name)
  $('#crumb').innerHTML=trail.map(pathLink).join(' › ')
  $('#type').textContent=types[current.type]+'  '+current.tags.map(t=>'#'+t).join(' ')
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
  if(current.virtual)body.innerHTML='<h1>'+esc(current.name)+'</h1><p>'+(children(current.name).map(pathLink).join('<br>')||'Пока нет материалов.')+'</p>'
  if(current.type==='task'&&body.querySelector('h1'))body.querySelector('h1').textContent=title(current.name)
  if(current.name===home){
    const tiles=document.createElement('div')
    tiles.className='tiles'
    tiles.innerHTML=children(home).map(n=>'<a href="'+hash(n.name)+'">'+esc(n.name)+'<small>'+children(n.name).length+'</small></a>').join('')
    body.querySelector('p').after(tiles)
  }
  $('#back').innerHTML=incoming(current).map(n=>link(n.name)).join('')||'Нет входящих ссылок'
  recent=[current.name,...recent.filter(s=>s!==current.name&&byName.has(s))].slice(0,7)
  save('recent',recent)
  $('#recent').innerHTML=recent.slice(1).map(link).join('')
  mode=current.type==='atlas'?'Атлас':'Дерево'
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
