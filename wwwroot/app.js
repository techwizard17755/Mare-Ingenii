async function load(q=''){
 let data=[];
 try{
  const r=await fetch('/api/articles'+(q?'?q='+encodeURIComponent(q):''),{signal:AbortSignal.timeout(2000)});
  if(r.ok)data=await r.json();
 }catch{}
 if(!data.length){
  try{
   const catalogueUrl=new URL('./library/mare_ingenii_library/metadata/catalogue.json',location.href);
   const r=await fetch(catalogueUrl);
   if(r.ok){
    data=(await r.json()).map(a=>({...a,status:'draft-ready-for-editorial-review'}));
   }
  }catch{}
 }
 const needle=q.trim().toLower();
 if(needle)data=data.filter(a=>`${a.title} ${a.summary} ${a.category}`.toLower().includes(needle));
 document.querySelector('#results').innerHTML=data.map(a=>`<article class="article"><a href="article.html?slug=${encodeURIComponent(a.slug)}"><h3>${a.title}</h3></a><p>${a.summary}</p><span class="status">${a.category} · ${a.status||'draft'}</span></article>`).join('')||'<p>No matching articles.</p>';
 const cats=[...new Set(data.map(a=>a.category))].slice(0,10);
 document.querySelector('#categories').innerHTML=cats.map(c=>`<div class="category"><strong>${escapeHtml(c)}</strong><small>${data.filter(a=>a.category===c).length} entries</small></div>`).join('');
}
document.querySelector('#search').onsubmit=e=>{e.preventDefault();load(document.querySelector('#query').value)};
function escapeHtml(v){const e=document.createElement('div');e.textContent=v;return e.innerHTML}
load(new URLSearchParams(location.search).get('q')||'');
