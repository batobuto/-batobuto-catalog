"use strict";
const root = new URL("../", document.currentScript.src);
const el = (tag, text, cls) => {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const validSlug=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
// BB_STATIC_IMAGES_V1 — canonical URL points to the 2400px publication variant.
const staticOrigin="https://batobuto-images.pages.dev";
const legacyPrefix="https://res.cloudinary.com/mh2rm6o3/image/upload/";
const imageWidths=new Set([480,800,1200,2400]);
function staticMatch(raw){
  if(typeof raw!=="string"||/[\s\\\x00-\x1f\x7f]/.test(raw)||!raw.startsWith(staticOrigin))return null;
  const m=/^\/images\/((?:F|M|R|MT)-[0-9]{4,12})\/([0-9]{2,8})\/([a-f0-9]{32})\/2400\.webp$/.exec(raw.slice(staticOrigin.length));
  return m&&Number(m[2])>0?m:null;
}
function validLegacy(raw){
  if(typeof raw!=="string"||/[\s\\\x00-\x1f\x7f]/.test(raw)||!raw.startsWith(legacyPrefix))return false;
  const path=raw.slice(legacyPrefix.length);
  return Boolean(path)&&!/[?#%]/.test(path)&&!path.split("/").some(p=>p==="."||p==="..");
}
const validImage=raw=>Boolean(staticMatch(raw))||validLegacy(raw);
function optimizedUrl(raw,width,quality){
  if(!imageWidths.has(width)||!validImage(raw))return null;
  if(staticMatch(raw))return raw.slice(0,-"2400.webp".length)+width+".webp";
  const path=raw.slice(legacyPrefix.length);
  if(!/^v\d+\//.test(path))return raw;
  return legacyPrefix+"c_limit,w_"+width+"/q_auto:"+quality+"/f_auto/"+path;
}
function photo(p,mode="tile"){
  if(!p||!validImage(p.url))return el("span","Photo pending","muted");
  const img=el("img");img.alt=p.alt||"Specimen photograph";img.loading=mode==="tile"?"lazy":"eager";img.decoding="async";
  const url=optimizedUrl(p.url,mode==="tile"?800:1200,mode==="tile"?"good":"best");
  if(staticMatch(p.url)){
    // Static variants constrain the longest side, not necessarily the intrinsic width.
    // Use a media-based source rather than inaccurate intrinsic-width descriptors.
    let picture=null,source=null;
    img.addEventListener("error",()=>{
      if(source&&img.currentSrc!==url){source.remove();source=null;img.src=url;}
      else (picture||img).replaceWith(el("span","Photo unavailable","muted"));
    });
    if(mode==="tile"){
      picture=el("picture");source=el("source");source.media="(max-resolution: 1dppx)";
      source.srcset=optimizedUrl(p.url,480,"good");picture.append(source,img);img.src=url;return picture;
    }
    img.src=url;return img;
  }
  let fallback=false;img.addEventListener("error",()=>{if(!fallback&&url!==p.url){fallback=true;img.removeAttribute("srcset");img.removeAttribute("sizes");img.src=p.url;}else img.replaceWith(el("span","Photo unavailable","muted"));});
  if(mode==="tile"&&url!==p.url){img.srcset=optimizedUrl(p.url,480,"good")+" 480w, "+url+" 800w";img.sizes="(max-width: 520px) 100vw, (max-width: 780px) 50vw, (max-width: 1050px) 33vw, 280px";}
  img.src=url;return img;
}
function renderStats(records){
  const stats=document.querySelector("#stats");if(!stats)return;
  stats.replaceChildren();
  const counts=new Map([["Fossil",0],["Mineral",0],["Rock",0],["Meteorite",0]]);
  for(const s of records)counts.set(s.category,(counts.get(s.category)||0)+1);
  const entries=[["Specimens",records.length],...Array.from(counts,([k,v])=>[k==="Fossil"?"Fossils":k==="Mineral"?"Minerals":k==="Rock"?"Rocks":k==="Meteorite"?"Meteorites":k,v])];
  for(const [label,count] of entries){const group=el("div",undefined,"stat");group.append(el("dt",label),el("dd",String(count)));stats.append(group);}
}
function link(s,text){const a=el("a",text);a.href=new URL("specimens/"+s.slug+".html",root).href;return a;}
function catalogue(data){const records=data.specimens, cards=document.querySelector("#cards"), search=document.querySelector("#search"),category=document.querySelector("#category"),tagMenu=document.querySelector("#tag-options"),sort=document.querySelector("#sort");for(const [select,key] of [[category,"category"]]){for(const v of [...new Set(records.map(s=>s[key]))].sort()){const o=el("option",v);o.value=v;select.append(o);}}
renderStats(records);
const selected=new Set();
const allTags=[...new Set(records.flatMap(s=>s.tags))].sort((a,b)=>a.localeCompare(b));
const clear=el("button","Clear tags");clear.type="button";tagMenu.append(clear);
for(const tag of allTags){const label=el("label",undefined,"tag-option"),check=el("input");check.type="checkbox";check.value=tag;check.addEventListener("change",()=>{if(check.checked)selected.add(tag);else selected.delete(tag);render();});label.append(check,el("span",tag));tagMenu.append(label);}
clear.addEventListener("click",()=>{selected.clear();for(const check of tagMenu.querySelectorAll("input"))check.checked=false;render();});
const latest=data.updates.find(u=>u.kind==="additions")?.id;
function render(){const q=search.value.trim().toLowerCase();const list=records.filter(s=>(!category.value||s.category===category.value)&&[...selected].every(t=>s.tags.includes(t))&&[s.id,s.name,s.scientificName,s.category,...s.tags,s.age,s.formation,s.locality,s.source].filter(Boolean).join(" ").toLowerCase().includes(q));const rank=s=>{const i=data.updates.findIndex(u=>u.id===s.batch);return i<0?Number.MAX_SAFE_INTEGER:i;};const order=(a,b)=>rank(a)-rank(b)||b.id.localeCompare(a.id,undefined,{numeric:true});list.sort((a,b)=>sort.value==="old"?-order(a,b):sort.value==="tags"?[...a.tags].sort().join(", ").localeCompare([...b.tags].sort().join(", "))||a.name.localeCompare(b.name):sort.value==="name"?a.name.localeCompare(b.name):sort.value==="acquired"?(b.acquired||"").localeCompare(a.acquired||"")||order(a,b):order(a,b));document.querySelector("#tag-summary").textContent=selected.size?selected.size+" selected (all match)":"All tags";cards.replaceChildren();document.querySelector("#count").textContent=list.length+" of "+records.length+" records";if(!list.length)cards.append(el("p","No matching specimens."));for(const s of list){const a=link(s);a.className="tile";const p=el("div",undefined,"photo");p.append(photo(s.images[0]));if(latest&&s.batch===latest)p.append(el("span","NEW","badge-new"));const info=el("div",undefined,"tile-info");info.append(el("p",s.id+(s.tags.length?" · "+s.tags.join(" · "):""),"accession"),el("h3",s.name));if(s.scientificName)info.append(el("p",s.scientificName,"muted"));if(s.age)info.append(el("p",s.age,"muted"));a.append(p,info);cards.append(a);}}
search.addEventListener("input",render);for(const s of [category,sort])s.addEventListener("change",render);render();
const journal=document.querySelector("#updates");if(!data.updates.length)journal.append(el("p","No collection updates published yet.","muted"));for(const u of data.updates){const a=el("article",undefined,"update");a.append(el("p",u.date,"accession"),el("h3",u.title));if(u.notes)a.append(el("p",u.notes));const added=records.filter(s=>s.batch===u.id);if(u.kind==="additions"){a.append(el("p",added.length+" specimen records added.","muted"));const ul=el("ul");for(const s of added){const li=el("li");li.append(link(s,s.name));ul.append(li);}a.append(ul);}journal.append(a);}}
function record(data,node){const s=data.specimens.find(r=>r.id===node.dataset.id);if(!s){if((data.retired||[]).some(r=>r.id===node.dataset.id)){node.replaceChildren(el("h1","Specimen no longer in collection"),el("p",node.dataset.id+" · Deaccessioned"));return;}throw Error("Unknown record");}node.replaceChildren();const layout=el("div",undefined,"detail"),gallery=el("div",undefined,"gallery"),info=el("div");let i=0;const frame=el("div",undefined,"photo"),controls=el("div",undefined,"gallery-controls"),status=el("span");status.setAttribute("aria-live","polite");const enlarge=el("a","View larger photograph","enlarge");enlarge.target="_blank";enlarge.rel="noopener noreferrer";
const show=()=>{const p=s.images[i];frame.replaceChildren(photo(p,"gallery"));status.textContent=(i+1)+" / "+s.images.length;const large=p&&optimizedUrl(p.url,2400,"best");enlarge.hidden=!large;if(large)enlarge.href=large;else enlarge.removeAttribute("href");};
gallery.append(frame,enlarge);
let touch=null;frame.addEventListener("touchstart",e=>{touch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});frame.addEventListener("touchcancel",()=>{touch=null;},{passive:true});frame.addEventListener("touchend",e=>{if(touch&&s.images.length>1&&e.changedTouches.length===1){const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){i=(i+(dx<0?1:-1)+s.images.length)%s.images.length;show();}}touch=null;},{passive:true});if(s.images.length>1){const prev=el("button","Previous"),next=el("button","Next");prev.addEventListener("click",()=>{i=(i+s.images.length-1)%s.images.length;show();});next.addEventListener("click",()=>{i=(i+1)%s.images.length;show();});controls.append(prev,status,next);gallery.append(controls);}show();info.append(el("p",s.id+" · "+s.category+(s.tags.length?" · "+s.tags.join(" · "):""),"accession"),el("h1",s.name));if(s.scientificName)info.append(el("p",s.scientificName,"subtitle"));const dl=el("dl");for(const [label,key] of [["Scientific identification","scientificName"],["Classification","classification"],["Geological period","period"],["Geological age","age"],["Formation","formation"],["Locality","locality"],["Dimensions","dimensions"],["Acquired","acquired"],["Acquisition source","source"]])if(s[key])dl.append(el("dt",label),el("dd",s[key]));info.append(dl);if(s.notes)info.append(el("h2","Collector’s notes"),el("p",s.notes));layout.append(gallery,info);node.append(layout);}
async function init(){const response=await fetch(new URL("data/catalog.json",root));if(!response.ok)throw Error("Catalogue unavailable");const data=await response.json();if(!Array.isArray(data.specimens)||!Array.isArray(data.updates)||data.specimens.some(s=>!validSlug(s.slug)||!Array.isArray(s.images)||typeof s.id!=="string"||typeof s.name!=="string"||typeof s.category!=="string"||!Array.isArray(s.tags)||s.tags.some(t=>typeof t!=="string"))||new Set(data.specimens.map(s=>s.id)).size!==data.specimens.length||new Set(data.specimens.map(s=>s.slug)).size!==data.specimens.length)throw Error("Invalid catalogue");const node=document.querySelector("#record");if(node)record(data,node);else catalogue(data);}
if(document.querySelector("#record")||document.querySelector("#cards"))init().catch(()=>{const target=document.querySelector("#record")||document.querySelector("#cards");if(target)target.replaceChildren(el("p","The catalogue could not be loaded. Please try again later."));const stats=document.querySelector("#stats");if(stats)stats.replaceChildren(el("dt","Collection"),el("dd","Unavailable"));});
// Privacy notice and production-only analytics. Never send telemetry from local previews.
const footer=document.querySelector("footer");if(footer&&!footer.querySelector("[data-privacy-link]")){const privacy=el("a","Privacy");privacy.setAttribute("data-privacy-link","");privacy.href=new URL("privacy.html",root).href;const line=el("div");line.append(privacy);footer.append(line);}
if(location.protocol==="https:"&&location.hostname==="batobuto.com"){
  const beacon=document.createElement("script");beacon.type="module";beacon.src="https://static.cloudflareinsights.com/beacon.min.js";beacon.setAttribute("data-cf-beacon",JSON.stringify({token:"c83f788e7cbf4a03a2bfdfc570e5a355",spa:false}));document.head.append(beacon);
}
