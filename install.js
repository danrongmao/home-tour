(() => {
  const $=id=>document.getElementById(id);
  const install=$('install'),info=$('instructions'),line=$('offline');
  const pinned=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const android=/Android/.test(navigator.userAgent);
  const safari=/Safari/.test(navigator.userAgent)&&!/(Chrome|Chromium|Edg)/.test(navigator.userAgent);
  const inApp=/MicroMessenger|FBAN|Instagram/.test(navigator.userAgent);
  let prompt=null;
  if(pinned)install.hidden=true;
  else install.lastElementChild.textContent=ios||android?'添加到主屏幕':'安装到桌面';
  function instructions(){
    const steps=inApp?['点击右上角菜单，在'+(ios?' Safari ':'系统浏览器')+'中打开。','返回此处，按提示把应用添加到主屏幕。']:
      ios?['在 Safari 里轻点“共享”。','选择“添加到主屏幕”，如有“作为网页 App 打开”选项，请开启它。','点“添加”，回到主屏幕打开“全屋漫游”。']:
      android?['在 Chrome 里点右上角菜单。','选择“安装应用”或“添加到主屏幕”。','确认后，从主屏幕打开“全屋漫游”。']:
      safari?['在 Safari 中选择“文件”或“共享”菜单。','选“添加到程序坞”，再点“添加”。','从程序坞打开“全屋漫游”。']:
      ['在 Chrome 或 Edge 中打开这个页面。','点地址栏中的安装图标，或在浏览器菜单中选择安装此网站。','确认后，从应用列表或桌面打开“全屋漫游”。'];
    $('steps').replaceChildren(...steps.map(s=>{const li=document.createElement('li');li.textContent=s;return li}));
    $('heading').textContent=install.lastElementChild.textContent;
    info.showModal();
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
  window.addEventListener('appinstalled',()=>{install.hidden=true;prompt=null;info.close()});
  install.onclick=async()=>{
    if(!prompt){instructions();return}
    const ev=prompt;prompt=null;
    try{await ev.prompt();await ev.userChoice}catch{instructions()}
  };
  $('done').onclick=()=>info.close();
  info.onclick=e=>{if(e.target===info)info.close()};
  async function setup(){
    if(!('serviceWorker' in navigator)||!('caches' in window))throw new Error();
    const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    const ready=await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(()=>resolve(null),15000))]);
    if(!ready||!reg.active)throw new Error();
    const matches=await Promise.all(ARCHIVE.files.map(f=>caches.match(new URL(f,location.href))));
    if(matches.every(Boolean))line.textContent='已保存到本机，可离线参观';
    else if(pinned)line.textContent='首次请联网进入全屋，完整加载后可离线参观';
    else line.textContent='';
  }
  if(inApp)$('notice').textContent='如遇白屏，请从右上角菜单选择在浏览器中打开。';
  setup().catch(()=>{line.textContent='当前浏览器仅支持在线参观'});
})();
