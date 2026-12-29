import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
const notes = Object.fromEntries(readdirSync('_notes').filter(f=>f.endsWith('.md')).map(f=>
  [f.slice(0,-3),readFileSync('_notes/'+f,'utf8').replace(/^---\n---\n/, '').trim()]))
for(const [name,body] of Object.entries(notes)){
  if(!body.startsWith('# '+name+'\n')) throw Error('Проверьте заголовок '+name)
  for(const [,link] of body.matchAll(/\[\[(.*?)\]\]/g))
    if(!Object.hasOwn(notes,link)) throw Error(name+' → '+link)
}
if(!notes["IT 2027"]) throw Error('Нет главной заметки')
mkdirSync("docs",{recursive:true})
writeFileSync('docs/data.js','const notes = '+JSON.stringify(notes,null,2)+';\n')
for (const f of ['index.html','app.js','style.css','code.css','mermaid.min.js']) writeFileSync('docs/'+f,readFileSync(f))
