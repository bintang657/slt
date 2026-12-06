(function(){
  // tandai gambar yang sudah selesai dimuat (hentikan shimmer)
  var mark=function(i){if(i.complete&&i.naturalWidth)i.setAttribute('data-ok','');else i.addEventListener('load',function(){i.setAttribute('data-ok','')},{once:true})};
  new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){
    if(n.nodeType!==1)return;
    if(n.tagName==='IMG'&&n.closest('.m'))mark(n);
    n.querySelectorAll&&n.querySelectorAll('.m img').forEach(mark);
  })})}).observe(document.documentElement,{childList:true,subtree:true});
  // skeleton riwayat singkat saat aplikasi dibuka
  function boot(){
    var hl=document.getElementById('hl');if(!hl)return;
    var sk=document.createElement('div');sk.id='hsk';sk.style.padding='8px 10px';
    for(var i=0;i<5;i++){var d=document.createElement('div');d.className='skl';d.style.cssText='height:34px;margin:8px 0;width:'+(92-i*8)+'%';sk.appendChild(d)}
    hl.parentNode.insertBefore(sk,hl);hl.classList.add('loading');
    setTimeout(function(){hl.classList.remove('loading');sk.remove()},650);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
