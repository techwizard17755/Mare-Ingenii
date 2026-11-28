async function load(){
 const slug=new URLSearchParams(location.search).get('slug'); if(!slug)return;
 let d=null;
 try{const r=await fetch('/api/articles/'+encodeURIComponent(slug),{signal:AbortSignal.timeout(2000)});if(r.ok)d=await r.json()}catch{}
 if(!d){
  try{const r=await fetch(new URL('./library/mare_ingenii_library/metadata/catalogue.json',location.href));if(r.ok)d=(await r.json()).find(a=>a.slug===slug)}catch{}
 }
 if(!d){document.querySelector('#body').textContent='This article could not be found.';return}
 document.title=d.title+' — Mare Ingenii';
 document.querySelector('#title').textContent=d.title;
 document.querySelector('#category').textContent=d.category;
 document.querySelector('#summary').textContent=d.summary;
 document.querySelector('#body').innerHTML=d.body.split('\n').map(x=>x.startsWith('## ')?'<h2>'+escapeHtml(x.slice(3))+'</h2>':x.trim()?'<p>'+escapeHtml(x)+'</p>':'').join('');
 const refs=Array.isArray(d.references)?d.references:[];
 document.querySelector('#references').innerHTML=refs.length?'<h2>References</h2>'+refs.map(x=>`<p><a href="${escapeAttr(x)}" rel="noopener" target="_blank">${escapeHtml(x)}</a></p>`).join(''):'';
}
function escapeHtml(v){const e=document.createElement('div');e.textContent=v;return e.innerHTML}function escapeAttr(v){return escapeHtml(v)}
load();
