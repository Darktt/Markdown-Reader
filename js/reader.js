const $=s=>document.querySelector(s),article=$('article'),picker=$('#picker'),nav=$('nav'),dialog=$('dialog'),raw=$('#raw')
$('#theme').value=mode
$('#theme').onchange=e=>{
 mode=e.target.value
 applyTheme()
 try{localStorage.setItem('markdown-reader-theme',mode)}catch{}
}
let library=new Map(),urls=[],clean=[],generation=0,timer,serial=0,headings=[],request=0
function notify(text){$('#notice').textContent=text;$('#notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#notice').hidden=true,4500)}
function choose(list,folder=false){
 const paths=Array.from(list,f=>[f.webkitRelativePath||f.name,f])
 const docs=paths.filter(([p])=>/\.(md|mdown|markdown|mkdn?|mdwn|mkdown|mdtxt|mdtext|mdx|txt|qmd|rmd)$/i.test(p)||(!folder&&paths.length===1))
 if(!docs.length)return notify('找不到 Markdown 文件，請重新選擇。')
 library=new Map(paths);picker.replaceChildren();for(const [p] of docs)picker.add(new Option(p,p))
 picker.hidden=docs.length<2;loadDoc(docs[0][0])
}
async function loadDoc(path,anchor=''){
 const id=++request
 try{
 const f=library.get(path),buf=await f.arrayBuffer(),b=new Uint8Array(buf)
 const encoding=b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':'utf-8'
 const text=new TextDecoder(encoding).decode(buf)
 if(id!==request)return
 if(text.includes('\0'))return notify('請選擇純文字 Markdown 檔案。')
 picker.value=path;render(text,path,anchor)
 }catch(e){console.error(e);notify('無法開啟文件，請重新選擇。')}
}
picker.onchange=()=>loadDoc(picker.value)
for(const btn of document.querySelectorAll('[data-act]'))btn.onclick=()=>{
 if(btn.dataset.act==='paste'){dialog.showModal();$('textarea').focus()}
 else $(btn.dataset.act==='open'?'#files':'#folder').click()
}
for(const el of [$('#files'),$('#folder')])el.onchange=()=>{choose(el.files,el.id==='folder');el.value=''}
$('#cancel').onclick=()=>dialog.close()
function pasteText(t){request++;library.clear();picker.replaceChildren();picker.hidden=true;dialog.close();$('textarea').value='';render(t,'貼上的文字')}
$('#preview').onclick=()=>pasteText($('textarea').value)
document.onpaste=e=>{if(!dialog.open&&e.clipboardData.getData('text/plain')){e.preventDefault();pasteText(e.clipboardData.getData('text/plain'))}}
document.ondragover=e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))document.body.classList.add('drag')}
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')}
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');if(e.dataTransfer.files.length){dialog.close();choose(e.dataTransfer.files)}}
function decode(s){try{return decodeURIComponent(s)}catch{return s}}
function relative(path,url){
 const parts=path.split('/');parts.pop()
 if(url.startsWith('/'))parts.splice(1)
 for(const part of decode(url.split(/[?#]/)[0]).split('/')){if(part==='..')parts.pop();else if(part&&part!=='.')parts.push(part)}
 return parts.join('/')
}
function jump(key){const h=headings.find(h=>h.id===key||h.id===key.toLowerCase()||h.textContent.trim()===key);if(h)h.scrollIntoView();else if(key)notify('找不到這個章節。');else window.scrollTo(0,0)}
function setRaw(on){raw.hidden=!on;article.hidden=on;nav.hidden=on||!headings.length;$('#toggle').textContent=on?'閱讀':'原始碼';window.scrollTo(0,0);if(!on)highlight()}
$('#toggle').onclick=()=>setRaw(raw.hidden)
function highlight(){let i=0;headings.forEach((h,j)=>{if(h.getBoundingClientRect().top<120)i=j});nav.querySelector('.active')?.classList.remove('active');nav.children[i]?.classList.add('active')}
window.addEventListener('scroll',highlight,{passive:true})
function render(text,path,anchor=''){
 const gen=++generation
 clean.forEach(fn=>fn());clean=[];urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 $('#welcome').hidden=true;$('#layout').hidden=false;$('#toggle').hidden=false
 $('#name').textContent=path.split('/').pop();document.title=$('#name').textContent+' · Markdown 閱讀器'
 raw.textContent=text;nav.replaceChildren()
 const parsed=marked.parse(text,{gfm:true})
 article.innerHTML=DOMPurify.sanitize(parsed,{USE_PROFILES:{html:true},FORBID_TAGS:['style','form','header','nav','main','aside','article','footer','button','textarea','select','audio','video','source','picture','dialog','template'],FORBID_ATTR:['style','id','name','srcset','autofocus','form','contenteditable','popover','ping']})
 article.querySelectorAll('[class]').forEach(el=>{if(el.matches('code.language-mermaid'))el.className='language-mermaid';else el.removeAttribute('class')})
 article.querySelectorAll('input').forEach(el=>{if(el.type!=='checkbox')el.remove();else el.disabled=true})
 if(!text.trim())article.textContent='這份文件是空的。'
 const seen=new Set()
 headings=[...article.querySelectorAll('h1,h2,h3,h4,h5,h6')]
 const min=Math.min(6,...headings.map(h=>+h.tagName[1]))
 for(const h of headings){
 const label=h.textContent.trim(),base=label.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu,'').replace(/\s/g,'-')||'section'
 let key=base,i=1;while(seen.has(key)||document.getElementById(key))key=base+'-'+i++
 seen.add(key);h.id=key
 const link=document.createElement('a');link.textContent=label||'未命名章節';link.href='#'+encodeURIComponent(key);link.style.paddingLeft=(9+12*(+h.tagName[1]-min))+'px';link.onclick=e=>{e.preventDefault();jump(key)};nav.append(link)
 }
 for(const img of article.querySelectorAll('img[src]')){
 const src=img.getAttribute('src');if(/^(https?:|data:image\/)/i.test(src))continue
 const file=library.get(relative(path,src))
 if(file){const url=URL.createObjectURL(file);urls.push(url);img.src=url}
 else{img.removeAttribute('src');img.alt='〔'+(img.alt||src)+' · 請開啟所在資料夾〕'}
 }
 for(const a of article.querySelectorAll('a[href]')){
 const url=a.getAttribute('href')
 if(/^(https?:|mailto:|tel:)/i.test(url)){a.target='_blank';a.rel='noopener noreferrer';continue}
 a.removeAttribute('href');a.href='#'
 a.onclick=e=>{e.preventDefault();const hash=decode(url.split('#')[1]||'');if(url.startsWith('#'))return jump(hash)
 const dest=relative(path,url)
 if(library.has(dest)&&[...picker.options].some(o=>o.value===dest))loadDoc(dest,hash)
 else notify('請開啟包含連結目標的資料夾，並確認它是 Markdown 文件。')}
 }
 const graphs=[...article.querySelectorAll('pre > code.language-mermaid')]
 $('#info').textContent=headings.length+' 個標題 · '+graphs.length+' 張圖表'
 setRaw(false);if(anchor)jump(anchor)
 drawGraphs(graphs,gen)
}
mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,theme:'base',themeVariables:{fontFamily:'-apple-system, PingFang TC, sans-serif',fontSize:'17px',primaryColor:'#e3f5f1',primaryTextColor:'#123e40',primaryBorderColor:'#459e94',lineColor:'#567488',edgeLabelBackground:'#ffffff'},flowchart:{htmlLabels:false,curve:'basis',nodeSpacing:30,rankSpacing:50,useMaxWidth:false}})
async function drawGraphs(graphs,gen){
 for(const code of graphs){
 if(gen!==generation)return
 try{
 const result=await mermaid.render('diagram'+(++serial),code.textContent)
 if(gen!==generation)return
 const fig=document.createElement('figure')
 fig.innerHTML='<div class="controls"><span>Mermaid</span><button aria-label="縮小">−</button><output></output><button aria-label="放大">＋</button><button>重設</button><button>展開</button></div><div class="stage"><div class="drawing"></div></div>'
 const area=fig.lastElementChild,d=area.firstElementChild
 d.innerHTML=result.svg
 const svg=d.querySelector('svg'),[, ,w,h]=svg.getAttribute('viewBox').trim().split(/[ ,]+/).map(Number)
 if(!(w>0&&h>0))throw Error('size')
 svg.style.maxWidth='none';svg.setAttribute('width',w);svg.setAttribute('height',h)
 code.parentElement.replaceWith(fig)
 let x,y,z,drag
 function draw(){d.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';fig.querySelector('output').value=Math.round(z*100)+'%'}
 function fit(){if(!area.clientWidth)return;area.style.height=Math.min(720,Math.max(170,Math.min(h*1.15,h*(area.clientWidth-24)/w)+36))+'px';z=Math.min((area.clientWidth-24)/w,(area.clientHeight-24)/h,1.4);x=(area.clientWidth-w*z)/2;y=(area.clientHeight-h*z)/2;draw()}
 function zoom(k,a=area.clientWidth/2,b=area.clientHeight/2){let t=Math.max(.005,Math.min(7,z*k));x=a+(x-a)*t/z;y=b+(y-b)*t/z;z=t;draw()}
 const [minus,plus,reset,expand]=fig.querySelectorAll('button')
 minus.onclick=()=>zoom(.8);plus.onclick=()=>zoom(1.25);reset.onclick=fit;expand.onclick=()=>{expand.textContent=fig.classList.toggle('expanded')?'還原':'展開';fit()}
 area.onpointerdown=e=>{area.setPointerCapture(e.pointerId);drag=[e.clientX-x,e.clientY-y]}
 area.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];draw()}}
 area.onlostpointercapture=()=>drag=null
 area.ondblclick=e=>{let r=area.getBoundingClientRect();zoom(1.6,e.clientX-r.left,e.clientY-r.top)}
 const observer=new ResizeObserver(fit);observer.observe(area);clean.push(()=>observer.disconnect());fit()
 }catch(e){if(gen===generation)code.parentElement?.before('圖表無法解析，以下保留原始碼。')}
 }
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('figure.expanded button:last-child')?.click()})
