async function catalogue(){
 const response=await fetch(new URL('library/mare_ingenii_library/metadata/catalogue.json',location.href));
 if(!response.ok)throw new Error(`Could not load article catalogue (${response.status}).`);
 return response.json();
}
function escapeHtml(value){
 const element=document.createElement('div');
 element.textContent=String(value??'');
 return element.innerHTML;
}
function headingId(value){return value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function renderBody(markdown){
 const sections=String(markdown||'').split(/\r?\n/);
 const html=[];
 let paragraph=[];
 const headings=[];
 const flush=()=>{if(paragraph.length){html.push(`<p>${escapeHtml(paragraph.join(' '))}</p>`);paragraph=[]}};
 for(const line of sections){
  const heading=line.match(/^##\s+(.+)$/);
  if(heading){flush();const title=heading[1].trim();const id=headingId(title);headings.push({title,id});html.push(`<h2 id="${id}">${escapeHtml(title)}</h2>`)}
  else if(line.trim())paragraph.push(line.trim());
  else flush();
 }
 flush();
 return {html:html.join(''),headings};
}
async function load(){
 const slug=new URLSearchParams(location.search).get('slug');
 if(!slug){document.querySelector('#title').textContent='Choose an article from the library';return}
 try{
  const entries=await catalogue();
  const article=entries.find(item=>item.slug===slug);
  if(!article){document.querySelector('#title').textContent='Article not found';return}
  document.title=`${article.title} — Mare Ingenii`;
  document.querySelector('#title').textContent=article.title;
  document.querySelector('#category').textContent=article.category||'Knowledge library';
  document.querySelector('#summary').textContent=article.summary||'';
  const wordCount=Number(article.word_count)||String(article.body||'').split(/\s+/).filter(Boolean).length;
  document.querySelector('#word-count').textContent=`${wordCount} WORDS`;
  document.querySelector('#research-date').textContent=article.last_researched?`RESEARCHED ${article.last_researched}`:'EDITORIAL DRAFT';

  const rendered=renderBody(article.body);
  document.querySelector('#body').innerHTML=rendered.html||'<p>This article does not yet contain a written body.</p>';
  const toc=document.createElement('nav');
  toc.className='article-toc';
  toc.setAttribute('aria-label','Article contents');
  toc.innerHTML=`<h2>In this article</h2>${rendered.headings.map(item=>`<a href="#${item.id}">${escapeHtml(item.title)}</a>`).join('')}`;
  if(rendered.headings.length)document.querySelector('#body').prepend(toc);

  const references=Array.isArray(article.references)?article.references:[];
  const referenceList=document.querySelector('#references');
  if(references.length){
   referenceList.innerHTML=`<h2>Sources &amp; further reading</h2>${references.map(reference=>{
    let safeUrl='#';
    try{const parsed=new URL(reference);if(['http:','https:'].includes(parsed.protocol))safeUrl=parsed.href}catch{}
    return `<a class="source-link" href="${escapeHtml(safeUrl)}" rel="noopener noreferrer" target="_blank">${escapeHtml(reference)} <span>↗</span></a>`;
   }).join('')}`;
  }else referenceList.innerHTML='<h2>Sources</h2><p>No references are attached yet; this draft needs source review.</p>';

  const related=entries.filter(item=>item.slug!==article.slug&&item.category===article.category).slice(0,4);
  document.querySelector('#related').innerHTML=related.length?`<h2>Related articles</h2>${related.map(item=>`<a class="related-link" href="article.html?slug=${encodeURIComponent(item.slug)}">${escapeHtml(item.title)} <span>→</span></a>`).join('')}`:'';
 }catch(error){
  document.querySelector('#title').textContent='Article could not be loaded';
  document.querySelector('#body').textContent=error.message;
 }
}
load();
