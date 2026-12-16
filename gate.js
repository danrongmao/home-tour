(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const input = el("phrase"), show = el("reveal"), submit = el("go"), status = el("status");
  const decode = b => Uint8Array.from(atob(b), c=>c.charCodeAt(0));
  const encode = s => new TextEncoder().encode(s);
  const set = (text, error = false) => {status.textContent = text; status.classList.toggle('error',error)};
  const busy = label => {
    const working = !!label;
    submit.textContent=label || (photoMode?'解锁看图':'进入全屋');
    lite.disabled = input.disabled = show.disabled = submit.disabled = working;
    el('gate').setAttribute('aria-busy', String(working));
  };
  const lite=el('lite');
  let photoMode=false;
  function has3D(){
    if(!window.DecompressionStream)return false;
    try{
      const tmp=document.createElement('canvas'),gl=tmp.getContext('webgl2')||tmp.getContext('webgl');
      if(!gl)return false;
      gl.getExtension('WEBGL_lose_context')?.loseContext();return true;
    }catch{return false}
  }
  function choose(v){
    photoMode=v;
    lite.textContent=v?'切换到 3D 漫游':'使用轻量看图模式';
    busy();
  }
  lite.onclick=()=>{choose(!photoMode);set('')};
  if(typeof ARCHIVE==='undefined')set('页面加载不完整，请刷新重试。',true);
  else if(!window.crypto?.subtle)set('请用系统浏览器打开此链接。',true);
  else {choose(false);set('')}
  async function album(key){
    const box=el('gallery'),strip=box.querySelector('nav'),pic=el('photo');
    const titles=['客厅','餐厅','厨房','书房','粉色卧室','蓝色卧室','卫浴','入户','客餐厅','餐厨','洗手台'];
    let idx=0,chosen=0,current='',start;
    document.querySelector('main').hidden=true;
    box.hidden=false;
    const load=async n=>{
      const ticket=++chosen;
      idx=(n+titles.length)%titles.length;
      el('roomname').textContent='全屋漫游 · '+titles[idx];
      Array.from(strip.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===idx));
      strip.children[idx].scrollIntoView({inline:'nearest',block:'nearest'});
      el('note').textContent='正在载入…';
      try{
        const r=await fetch(VIEWS[idx]);if(!r.ok)throw Error();
        const d=new Uint8Array(await r.arrayBuffer());
        const img=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12),additionalData:encode('photo-v1')},key,d.slice(12));
        if(ticket!==chosen)return;
        if(current)URL.revokeObjectURL(current);
        pic.src=current=URL.createObjectURL(new Blob([img],{type:'image/jpeg'}));
        pic.alt=titles[idx]+'模型画面';
        el('note').textContent=innerHeight>innerWidth?'左右滑动切换，横屏查看大图':'';
      }catch{if(ticket===chosen)el('note').textContent='载入失败，请检查网络并再次点击房间名称。'}
    };
    titles.forEach((s,i)=>{const b=document.createElement('button');b.textContent=s;b.onclick=()=>load(i);strip.appendChild(b)});
    el('closeGallery').onclick=()=>{box.hidden=true;pic.removeAttribute('src');if(current)URL.revokeObjectURL(current);location.reload()};
    box.ontouchstart=e=>start=e.touches[0].clientX;
    box.ontouchend=e=>{if(strip.contains(e.target))return;let delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>44)load(idx+(delta<0?1:-1))};
    document.onkeydown=e=>{if(e.key==='ArrowRight')load(idx+1);if(e.key==='ArrowLeft')load(idx-1);if(e.key==='Escape')el('closeGallery').click()};
    await load(0);
  }
  input.addEventListener('input',()=>{set('');input.removeAttribute('aria-invalid')});
  show.addEventListener('click',()=>{
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    show.setAttribute('aria-pressed', String(visible));
    show.setAttribute('aria-label', visible ? '隐藏密码' : '显示密码');
    input.focus();
  });
  async function keyFor(password) {
    const cryptoAPI = crypto.subtle;
    const k = await cryptoAPI.importKey('raw',encode(password),'PBKDF2',false,['deriveKey']);
    const wrap = await cryptoAPI.deriveKey({name:'PBKDF2',salt:decode(ARCHIVE.s),iterations:630000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt']);
    let bytes;
    try {
      bytes=await cryptoAPI.decrypt({name:'AES-GCM',iv:decode(ARCHIVE.i),additionalData:encode('room-key-v1')},wrap,decode(ARCHIVE.w));
    } catch(e) { if(e.name==='OperationError')return null;throw e; }
    return cryptoAPI.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  }
  async function download() {
    let count = 0;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),180000);
    function progress(n) {
      count+=n;
      busy('正在载入  '+Math.min(Math.round(100*count/ARCHIVE.bytes),100)+'%');
    }
    async function getPart(path) {
      const response = await fetch(path, {signal:controller.signal,referrerPolicy:'no-referrer'});
      if (!response.ok) throw Error('unavailable');
      if (!response.body || !response.body.getReader) {
        const b=await response.arrayBuffer();progress(b.byteLength);return b;
      }
      const reader=response.body.getReader(),chunks=[];
      while(true){const {done,value}=await reader.read();if(done)break;progress(value.byteLength);chunks.push(value)}
      return new Blob(chunks);
    }
    try {
      const result = new Blob(await Promise.all(ARCHIVE.files.map(getPart)));
      if(result.size!==ARCHIVE.bytes)throw Error('incomplete');
      return result.arrayBuffer();
    } finally {clearTimeout(timeout);controller.abort()}
  }
  el("gate").addEventListener('submit',async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const password = input.value.normalize('NFKC').toLowerCase().replace(/[\s\u200b\u2010-\u2015-]/g,'');
    if(!password){set('请输入访问密码。',true);input.focus();return}
    if(!window.crypto?.subtle){
      set('请用新版 Safari、Chrome 或 Edge 打开此链接。',true);return;
    }
    if(typeof ARCHIVE==='undefined'){set('页面加载不完整，请刷新后重试。',true);return}
    set('');input.blur();busy('正在验证…');
    try {
      const key = await keyFor(password);
      if(!key){
        busy();input.setAttribute('aria-invalid','true');
        set('密码不正确，请重新输入。',true);input.focus();input.select();return;
      }
      input.value='';if(photoMode||!has3D())return await album(key);busy('正在载入  0%');
      if ('serviceWorker' in navigator && !navigator.serviceWorker.controller) {
        const sw=navigator.serviceWorker;
        await Promise.race([new Promise(ok=>sw.addEventListener('controllerchange',ok,{once:true})),new Promise(ok=>setTimeout(ok,850))]);
      }
      const data=await download();
      busy('正在打开全屋…');
      const content=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(ARCHIVE.v),additionalData:encode('room-v1')},key,data);
      const html=await new Response(new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      document.open();document.write(html);document.close();
    } catch(e) {
      busy();set('加载中断，请重试或改用轻量看图模式。',true);
    }
  });
})();
