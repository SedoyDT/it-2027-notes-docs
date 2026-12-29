// Jekyll renders collection documents before building data.js.
// Convert supported blocks to the same text used by the local preview.
for (const [name, content] of Object.entries(notes)) {
  if (!content.startsWith('<h1')) continue
  const doc = new DOMParser().parseFromString(content, 'text/html')
  for (const a of doc.querySelectorAll('a')) a.replaceWith('['+a.textContent+']('+a.getAttribute('href')+')')
  for (const code of doc.querySelectorAll('code')) code.replaceWith('`'+code.textContent+'`')
  notes[name] = Array.from(doc.body.children, el => {
    if (el.tagName === 'UL') return Array.from(el.children, li => '- '+li.textContent.trim()).join('\n')
    return ({H1:'# ', H2:'## '}[el.tagName] || '') + el.textContent.trim()
  }).join('\n\n')
}
const $ = selector => document.querySelector(selector)
const names = Object.keys(notes)
const links = name => [...notes[name].matchAll(/\[\[(.*?)\]\]/g)].map(m=>m[1])
const escapeText = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const href = name => '#'+encodeURIComponent(name)
const link = name => '<a href="'+href(name)+'">'+escapeText(name)+'</a>'
let current

function search(){
  const query = $('input').value.trim().toLowerCase()
  $('#list').innerHTML = names.filter(n=>notes[n].toLowerCase().includes(query))
    .map(link).join('') || 'Нет совпадений'
  for(const a of document.querySelectorAll('nav a'))
    a.classList.toggle('current',a.textContent===current)
}

function graph(){
  const preferred = ['Notes API','Получение заметки','Аутентификация','Права доступа','HTTP-тесты','AI-first разработка']
  const order = preferred.filter(n=>names.includes(n)).concat(names.filter(n=>!preferred.includes(n)))
  const points = new Map(order.map((n,i)=>{
    const angle = (i-1)*2*Math.PI/(order.length-1)-Math.PI/2
    return [n,i ? [240+145*Math.cos(angle),190+154*Math.sin(angle)] : [240,190]]
  }))
  const edges = new Set()
  let lines='', nodes=''
  for(const [name,[x,y]] of points){
    for(const other of links(name)){
      const key = JSON.stringify([name,other].sort())
      if(edges.has(key)) continue
      edges.add(key)
      const [u,v] = points.get(other)
      lines += `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" class="${[name,other].includes(current)?'active':''}"/>`
    }
    nodes += `<a href="${href(name)}" class="${name===current?'current':''}"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y+33}">${escapeText(name)}</text></a>`
  }
  $('svg').innerHTML = lines+nodes
}

function render(){
  current = 'Проекты'
  try{
    const n = decodeURIComponent(location.hash.slice(1))
    if(names.includes(n)) current=n
  }catch{}
  document.title=current+' · IT 2027'
  $('#body').innerHTML=notes[current].split(/\n\n+/).map(block=>{
    const html=escapeText(block).replace(/\[\[(.*?)\]\]/g,(_,n)=>link(n))
      .replace(/`([^`]+)`/g,'<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https:\/\/github\.com\/[\w.\/-]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    if(html.startsWith('- ')) return '<ul><li>'+html.slice(2).split('\n- ').join('</li><li>')+'</li></ul>'
    const tag=html.startsWith('# ')?'h1':html.startsWith('## ')?'h2':'p'
    return '<'+tag+'>'+html.replace(/^#{1,2} /,'')+'</'+tag+'>'
  }).join('')
  $('#back').innerHTML=names.filter(n=>links(n).includes(current)).map(link).join('') || 'Нет входящих ссылок'
  search()
  graph()
}
function expand(on){
  $('aside').classList.toggle('large',on)
  $('button').textContent=on?'Свернуть':'Развернуть'
}
$('button').onclick=()=>expand(!$('aside').classList.contains('large'))
$('input').oninput=search
document.onkeydown=e=>{if(e.key==='Escape') expand(false)}
$('svg').onclick=e=>{if(e.target.closest('a')) expand(false)}
window.onhashchange=()=>{render();window.scrollTo(0,0)}
render()
