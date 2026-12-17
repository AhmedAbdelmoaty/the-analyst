/* Arcade layer: reads what the game already painted and adds visual feedback only. It never changes state or scoring. */
(function(){
  'use strict';
  var root=document.documentElement;
  try{if(window.parent&&window.parent!==window) root.classList.add('in-platform');}catch(e){root.classList.add('in-platform');}
  var timer=document.getElementById('timer'), fill=document.getElementById('tfill'), pips=document.getElementById('hudPips'), energy=document.getElementById('hudEnergy');
  function syncTimer(){
    if(!timer||!fill) return;
    var w=parseFloat(fill.style.width);if(!isFinite(w)) w=100;w=Math.max(0,Math.min(100,w));
    timer.style.setProperty('--pct',String(w));
    timer.setAttribute('data-level',w>50?'ok':(w>25?'warn':'low'));
  }
  if(fill&&window.MutationObserver){new MutationObserver(syncTimer).observe(fill,{attributes:true,attributeFilter:['style']});}
  syncTimer();
  // A maintenance crew leaving: the helmet that was just used pops and gets crossed out.
  var lastLeft=null, lastTotal=null, hitTimer=0;
  function syncCrews(){
    if(!pips) return;
    var total=pips.children.length, left=pips.querySelectorAll('.pip.left').length;
    if(lastLeft!==null&&total===lastTotal&&left<lastLeft){
      for(var i=left;i<lastLeft;i++){var p=pips.children[i];if(p) p.classList.add('crew-lost');}
      if(energy){energy.classList.remove('crew-hit');void energy.offsetWidth;energy.classList.add('crew-hit');clearTimeout(hitTimer);hitTimer=setTimeout(function(){energy.classList.remove('crew-hit');},750);}
    }
    lastLeft=left;lastTotal=total;
  }
  if(pips&&window.MutationObserver){new MutationObserver(syncCrews).observe(pips,{childList:true});}
})();
