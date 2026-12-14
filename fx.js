/* Slate · lightweight motion controller. Visual styling lives in liquid-glass.css. */
(function(){
  const root=document.documentElement;
  root.classList.add('fx-lite');
  const css=document.createElement('link');
  css.rel='stylesheet';css.href='liquid-glass.css';
  document.head.appendChild(css);
  const add=(el,cls,delay=0)=>{
    if(!el)return;
    el.classList.remove(cls);
    if(delay)el.style.animationDelay=delay+'ms';
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener('animationend',()=>{
      el.classList.remove(cls);el.style.animationDelay='';
    },{once:true});
  };
  const many=(els,cls,step=35)=>els.forEach((el,i)=>add(el,cls,i*step));
  window.FX={
    boot(){document.body.classList.add('fx-lite-ready');add(document.querySelector('#nav'),'fx-rise');add(document.querySelector('header'),'fx-rise',35);add(document.querySelector('.bar'),'fx-pop',65)},
    empty(){add(document.querySelector('.empty .logo'),'fx-pop');add(document.querySelector('.empty .hi'),'fx-rise',45);many([...document.querySelectorAll('#exs .chip')],'fx-rise',28)},
    bubble(el){add(el,'fx-rise')},
    dots(el){el.querySelectorAll('.dots span').forEach((x,i)=>{x.style.animationDelay=(i*110)+'ms';x.classList.add('fx-dot')})},
    list(el){many([...el.querySelectorAll('.hit')].slice(0,8),'fx-rise',22)},
    send(){add(document.querySelector('.cbox'),'fx-glow')},
    pulse(el){add(el,'fx-glow')}
  };
})();
