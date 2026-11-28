let cataloguePromise;
async function getCatalogue(){
 if(!cataloguePromise)cataloguePromise=fetch(new URL('library/mare_ingenii_library/metadata/catalogue.json',location.href))
  .then(r=>{if(!r.ok)throw new Error(`Catalogue request failed: ${r.status}`);return r.json()})
  .then(data=>data.map(a=>({...a,status:a.status||'draft-ready-for-editorial-review'})));
 return cataloguePromise;
}
async function load(q=''){
 let data=[];
 if(!q.trim()&&!location.hostname.endsWith('github.io')){
  try{const r=await fetch('api/articles',{signal:AbortSignal.timeout(1500)});if(r.ok)data=await r.json()}catch{}
 }
 if(!data.length){
  try{data=await getCatalogue()}catch(error){document.querySelector('#results').textContent=`Article catalogue unavailable: ${error.message}`;return}
 }
 const needle=q.trim().toLowerCase();
 if(needle)data=data.filter(a=>`${a.title} ${a.summary} ${a.category} ${(a.keywords||[]).join(' ')} ${a.body}`.toLowerCase().includes(needle));
 document.querySelector('#results').innerHTML=data.map(a=>`<article class="article"><a href="article.html?slug=${encodeURIComponent(a.slug)}"><h3>${escapeHtml(a.title)}</h3></a><p>${escapeHtml(a.summary)}</p><span class="status">${escapeHtml(a.category)} · Editorial review</span></article>`).join('')||'<p>No matching articles.</p>';
 const cats=[...new Set(data.map(a=>a.category))].slice(0,10);
 document.querySelector('#categories').innerHTML=cats.map(c=>`<div class="category"><strong>${escapeHtml(c)}</strong><small>${data.filter(a=>a.category===c).length} articles</small></div>`).join('');
}
document.querySelector('#search').onsubmit=e=>{e.preventDefault();load(document.querySelector('#query').value)};
function escapeHtml(v){const e=document.createElement('div');e.textContent=v;return e.innerHTML}
load(new URLSearchParams(location.search).get('q')||'');
