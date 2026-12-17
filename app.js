const DB='king-dula-downloads';let db;
const req=indexedDB.open(DB,1);
req.onupgradeneeded=e=>e.target.result.createObjectStore('items',{keyPath:'id',autoIncrement:true});
req.onsuccess=e=>{db=e.target.result;render()};
const $=id=>document.getElementById(id);
function all(){return new Promise((resolve,reject)=>{const r=db.transaction('items').objectStore('items').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function render(){
 if(!db)return;
 const items=await all();
 for(const type of ['apps','files']){
  let list=items.filter(x=>x.type===type);
  if(type==='files'){
   const brand=$('brandFilter')?.value||'all';
   const model=($('modelFilter')?.value||'').trim().toLowerCase();
   if(brand!=='all')list=list.filter(x=>x.brand===brand);
   if(model)list=list.filter(x=>(x.model||'').toLowerCase().includes(model));
  }
  $(type+'Count').textContent=list.length+' ITEMS';
  $(type+'Grid').innerHTML=list.length?list.map(x=>'<article class="item"><div class="item-icon">'+(type==='apps'?'APK':'ZIP')+'</div><h3>'+escapeHtml(x.name)+'</h3><p>'+escapeHtml(x.desc||'KING DULA 2M download')+'</p>'+(type==='files'?'<div class="device-tag"><span>DEVICE</span><strong>'+escapeHtml(x.brand||'All Phones')+'</strong><i>·</i><strong>'+escapeHtml(x.model||'All Models')+'</strong></div>':'<div class="device-tag"><span>PLATFORM</span><strong>ANDROID</strong></div>')+'<a class="download" href="'+URL.createObjectURL(x.file)+'" download="'+escapeAttr(x.filename)+'">DOWNLOAD　↓</a></article>').join(''):'<p class="empty">No '+type+' uploaded yet.</p>';
 }
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function escapeAttr(s){return escapeHtml(s)}
$('adminBtn').onclick=()=>$('loginModal').classList.remove('hidden');
$('closeModal').onclick=()=>$('loginModal').classList.add('hidden');
$('loginForm').onsubmit=e=>{e.preventDefault();if($('password').value==='kingdula2m'){$('adminPanel').classList.remove('hidden');$('loginModal').classList.add('hidden');$('adminPanel').scrollIntoView({behavior:'smooth'})}else alert('Incorrect password')};
$('logoutBtn').onclick=()=>$('adminPanel').classList.add('hidden');
$('uploadForm').onsubmit=e=>{
 e.preventDefault();const file=$('itemFile').files[0],type=$('itemType').value;if(!file)return;
 if(type==='apps'&&!file.name.toLowerCase().endsWith('.apk'))return alert('Please select an APK file.');
 if(type==='files'&&!file.name.toLowerCase().endsWith('.zip'))return alert('Please select a ZIP file.');
 const tx=db.transaction('items','readwrite');
 tx.objectStore('items').add({name:$('itemName').value.trim(),desc:$('itemDesc').value.trim(),type,brand:$('phoneBrand').value,model:$('phoneModel').value.trim(),filename:file.name,file,created:Date.now()});
 tx.oncomplete=()=>{e.target.reset();render();alert('Saved in this browser only. Public uploads require cloud storage.')};
};
$('brandFilter').onchange=render;$('modelFilter').oninput=render;
