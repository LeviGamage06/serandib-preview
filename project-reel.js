// Load only a sandboxed presentation, never a navigable invitation.
(()=>{
  const square=document.querySelector('.rn-square'), control=document.querySelector('.rn-toggle');
  if(!square || !control)return;
  let visible=false, paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame, source, loading=false;
  const resize=()=>{if(frame)frame.style.transform='scale('+square.clientWidth/640+')'};
  new ResizeObserver(resize).observe(square);
  function remove(){frame?.remove();frame=null}
  async function update(){
    control.hidden=false;
    control.textContent=paused?'Play preview':'Stop preview';
    if(paused || !visible || document.hidden){remove();return}
    if(frame || loading)return;
    if(!source){
      loading=true;
      try{
        const response=await fetch('assets/rn-preview.json');
        if(!response.ok)throw Error();
        source=await response.json();
      }catch{control.hidden=true;return}
      finally{loading=false}
      return update();
    }
    frame=document.createElement('iframe');
    frame.setAttribute('sandbox','allow-scripts');
    frame.setAttribute('aria-hidden','true');
    frame.setAttribute('inert','');
    frame.tabIndex=-1;
    frame.title='Invitation film';
    frame.srcdoc=source;
    square.append(frame);resize();
  }
  window.addEventListener('message',e=>{
    if(frame && e.source===frame.contentWindow && e.data==='rn-replay'){remove();update()}
  });
  control.onclick=()=>{paused=!paused;update()};
  document.addEventListener('visibilitychange',update);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(square);
})();
