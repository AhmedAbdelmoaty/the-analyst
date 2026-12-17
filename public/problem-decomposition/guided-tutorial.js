(function(){
  'use strict';

  var KEY=window.DCPersistence.prefix+'dc_guided_onboarding_v1', root=null, currentTarget=null, cleanupTarget=null, layoutFrame=0, bubbleTimer=0;
  // Story beats: the mayor only describes the situation; he never explains game rules.
  var STORY=[
    {mayor:'05_defeat_panicking',analyst:'01_mayor_briefing_listening',speaker:'رئيس المدينة',role:'mayor',text:'يا باشمهندس الحقنا! البلد كلها ضلمة، والمستشفى قاعدة على المولد… ولو المولد فصل، فيه عيانين على أجهزة جوه.'},
    {mayor:'02_intro_emphasizing',analyst:'01_mayor_briefing_listening',speaker:'المحلل',role:'analyst',text:'اهدى بس يا ريس وفهّمني. شركة الكهربا قالت إيه؟'},
    {mayor:'02_intro_emphasizing',analyst:'01_mayor_briefing_listening',speaker:'رئيس المدينة',role:'mayor',text:'الشركة بتحلف إن الاستهلاك كله طبيعي! طب طبيعي إزاي والتليفونات مولّعة عليّا من كل حتة؟ أنا خلاص مبقتش فاهم حاجة.'},
    {mayor:'mayor_assigning_a_mission',analyst:'01_mayor_briefing_listening',speaker:'رئيس المدينة',role:'mayor',text:'وأنا معايا كام فرقة صيانة على القد… لو بعتهم يلفّوا عشوائي هنضيّع الوقت كله. لازم نعرف نبعتهم فين بالظبط.'},
    {mayor:'02_intro_emphasizing',analyst:'04_thinking_taking_notes',speaker:'المحلل',role:'analyst',text:'يبقى الرقم الكبير ده مخبّي حاجة جواه. هات لي أرقام الشركة… هنقسّمها حتة حتة لحد ما نمسك مين اللي بايظ.'},
    {mayor:'mayor_assigning_a_mission',analyst:'04_thinking_taking_notes',speaker:'رئيس المدينة',role:'mayor',text:'كل اللي تطلبه تحت أمرك… بس بسرعة، المولد مش هيستنانا.'}
  ];
  var STORY_IMAGES=['05_defeat_panicking','02_intro_emphasizing','mayor_assigning_a_mission','01_mayor_briefing_listening','04_thinking_taking_notes','moonlit_city_power_outage'];
  var preloaded=null;
  // Decode every story picture before the first line appears, so characters never pop in late.
  function preloadStory(){
    if(preloaded) return preloaded;
    preloaded=Promise.all(STORY_IMAGES.map(function(k){
      var u=(window.DC_IMG||{})[k];if(!u) return Promise.resolve();
      return new Promise(function(done){var im=new Image();im.onload=im.onerror=function(){done();};im.src=u;});
    }));
    return preloaded;
  }

  function esc(value){return String(value).replace(/[&<>"']/g,function(char){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];});}
  function state(){return window.dcDebug&&window.dcDebug.state?window.dcDebug.state():null;}
  function bridge(){return window.DCTutorialBridge||null;}
  function waitFor(find,done,tries){
    var item=find();
    if(item){done(item);return;}
    if((tries||0)>40) return;
    setTimeout(function(){waitFor(find,done,(tries||0)+1);},50);
  }
  function ensureRoot(){
    if(root) return root;
    root=document.createElement('div');
    root.className='dc-tutorial-root';
    root.hidden=true;
    root.setAttribute('aria-live','polite');
    document.body.appendChild(root);
    return root;
  }
  function artImg(k){var u=(window.DC_IMG||{})[k];return u?'<img class="dc-char-img" src="'+u+'" alt="">':'';}
  function storyLoading(){
    ensureRoot();root.hidden=false;document.body.classList.add('dc-tutorial-open');
    root.innerHTML='<section class="dc-briefing dc-briefing-loading" role="status" aria-label="جاري التحميل"><div class="dc-briefing-backdrop" aria-hidden="true"></div><div class="dc-loader"><span class="dc-loader-bulb" aria-hidden="true"></span><b>بنوصّل الكهربا للمشهد…</b></div></section>';
  }
  function beginStory(){
    storyLoading();
    var cap=new Promise(function(done){setTimeout(done,7000);});
    Promise.race([preloadStory(),cap]).then(function(){openStory(0);});
  }
  function openStory(index){
    ensureRoot();closeCoach(false);
    index=index||0;
    var beat=STORY[index], prev=STORY[index-1], last=index===STORY.length-1;
    var dots=STORY.map(function(_,i){return '<i class="'+(i===index?'active':(i<index?'done':''))+'"></i>';}).join('');
    var swapMayor=!prev||prev.mayor!==beat.mayor, swapAnalyst=!prev||prev.analyst!==beat.analyst;
    root.hidden=false;document.body.classList.add('dc-tutorial-open');
    root.innerHTML='<section class="dc-briefing" data-speaker="'+beat.role+'" role="dialog" aria-modal="true" aria-label="مقدمة المهمة"><div class="dc-briefing-backdrop" aria-hidden="true"></div>'+
      '<button class="dc-story-skip" type="button">تخطّي القصة ⏭</button><div class="dc-briefing-stage">'+
      '<div class="dc-story-character analyst '+(beat.role==='analyst'?'is-speaking':'')+(swapAnalyst?' is-new':'')+'">'+artImg(beat.analyst)+'</div>'+
      '<article class="dc-dialogue" data-speaker="'+beat.role+'"><span class="dc-speaker">'+esc(beat.speaker)+'</span><p>'+esc(beat.text)+'</p><div class="dc-dialogue-footer"><span class="dc-story-progress" aria-label="'+(index+1)+' من '+STORY.length+'">'+dots+'</span>'+
      (last?'<button class="dc-story-start" type="button">يلا بينا ←</button>':'<button class="dc-story-next" type="button">كمّل ←</button>')+
      '</div></article><div class="dc-story-character mayor '+(beat.role==='mayor'?'is-speaking':'')+(swapMayor?' is-new':'')+'">'+artImg(beat.mayor)+'</div></div></section>';
    var next=root.querySelector(last?'.dc-story-start':'.dc-story-next');
    next.focus({preventScroll:true});
    var line=root.querySelector('.dc-dialogue p');line.setAttribute('data-full',beat.text);
    if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
      var shown=0;line.textContent='';
      line._typing=setInterval(function(){shown+=2;line.textContent=beat.text.slice(0,shown);if(shown>=beat.text.length) finishType(line);},24);
    }
    next.addEventListener('click',function(){
      if(line._typing){finishType(line);return;}
      if(!last){openStory(index+1);return;}
      playArrival();
    });
    root.querySelector('.dc-story-skip').addEventListener('click',function(){finishType(line);playArrival();});
  }
  // A short, skippable bridge from the talk to the investigation: the camera moves into the dark city.
  function playArrival(){
    ensureRoot();root.hidden=false;document.body.classList.add('dc-tutorial-open');
    var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches, finished=false, timer=0;
    root.innerHTML='<section class="dc-arrival" role="dialog" aria-modal="true" aria-label="في الطريق للمدينة"><div class="dc-arrival-city" style="background-image:url(\''+((window.DC_IMG||{}).moonlit_city_power_outage||'')+'\')"></div><div class="dc-arrival-shade"></div>'+
      '<div class="dc-arrival-car" aria-hidden="true"><i></i><i></i></div><p class="dc-arrival-caption"><span>المحلل في الطريق لغرفة التحكم…</span><b>الساعة 11:47 بالليل</b></p><button class="dc-arrival-skip" type="button">تخطّي ⏭</button></section>';
    function finish(){if(finished) return;finished=true;clearTimeout(timer);startGuided();}
    root.querySelector('.dc-arrival-skip').addEventListener('click',finish);
    timer=setTimeout(finish,reduce?600:3200);
  }
  /* ---------- Training coach: the analyst's own notebook, docked at the bottom ---------- */
  var talkTimer=0;
  function reduceMotion(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
  function closeCoach(hideRoot){
    clearTimeout(bubbleTimer);bubbleTimer=0;clearTimeout(talkTimer);
    if(cleanupTarget){cleanupTarget();cleanupTarget=null;}
    if(currentTarget){currentTarget.classList.remove('dc-tutorial-target');currentTarget=null;}
    cancelAnimationFrame(layoutFrame);
    if(root&&hideRoot!==false){root.hidden=true;root.innerHTML='';}
    document.body.classList.remove('dc-tutorial-open','dc-coach-talking');
  }
  function arrowSvg(){
    return '<svg viewBox="0 0 64 78" aria-hidden="true"><path d="M20 4h24v34h15L32 74 5 38h15Z" fill="#ffd45e" stroke="#20193f" stroke-width="5" stroke-linejoin="round"/><path d="M26 10h8v26" fill="none" stroke="#fff6cf" stroke-width="4" stroke-linecap="round" opacity=".85"/></svg>';
  }
  function coachMarkup(text,interactive){
    return '<svg class="dc-dim" aria-hidden="true"><path fill-rule="evenodd"/></svg><div class="dc-spot" aria-hidden="true"></div><span class="dc-tap" aria-hidden="true"></span><span class="dc-arrow" aria-hidden="true">'+arrowSvg()+'</span>'+
      '<aside class="dc-note" role="dialog" aria-live="polite" aria-label="دفتر المحلل"><div class="dc-note-head"><span class="dc-note-pen" aria-hidden="true">✏️</span><b>دفتر المحلل</b></div>'+
      '<p data-full="'+esc(text)+'">'+esc(text)+'</p>'+
      (interactive?'<span class="dc-note-hint"><i aria-hidden="true">👆</i> دوس على الحاجة المنوّرة</span>':'<button type="button" class="dc-coach-next">فهمت ←</button>')+'</aside>';
  }
  function scroller(){
    var col=document.querySelector('.play-column');
    if(col&&col.scrollHeight>col.clientHeight+4&&getComputedStyle(col).overflowY!=='visible') return col;
    return null;
  }
  function band(){
    var note=root&&root.querySelector('.dc-note'), vh=window.innerHeight, hud=document.getElementById('missionHud');
    var top=56;if(hud&&!hud.hidden){var hr=hud.getBoundingClientRect();if(hr.bottom>0&&hr.bottom<vh/2) top=Math.max(top,hr.bottom+10);}
    return {top:top,bottom:vh-(note?note.offsetHeight:150)-22};
  }
  // Bring the target into the free area between the top bar and the notebook, so nothing important is covered.
  function revealTarget(target,smooth){
    if(!target) return;
    if(target.closest&&target.closest('#missionHud')) return;
    var r=target.getBoundingClientRect(), b=band();
    if(r.top>=b.top&&r.bottom<=b.bottom) return;
    var delta=(r.top+r.height/2)-(b.top+Math.max(r.height/2+8,(b.bottom-b.top)/2));
    if(r.height>b.bottom-b.top) delta=r.top-b.top;
    var box=scroller(), how=smooth&&!reduceMotion()?'smooth':'auto';
    if(box) box.scrollBy({top:delta,behavior:how}); else window.scrollBy({top:delta,behavior:how});
  }
  function placeNote(note){
    var col=document.querySelector('.play-column');
    if(window.innerWidth>=900&&col){
      var cr=col.getBoundingClientRect();note.style.left=(cr.left+8)+'px';note.style.right='auto';note.style.width=(cr.width-16)+'px';
    }else{note.style.left='';note.style.right='';note.style.width='';}
  }
  function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);return 'M'+(x+r)+' '+y+'H'+(x+w-r)+'Q'+(x+w)+' '+y+' '+(x+w)+' '+(y+r)+'V'+(y+h-r)+'Q'+(x+w)+' '+(y+h)+' '+(x+w-r)+' '+(y+h)+'H'+(x+r)+'Q'+x+' '+(y+h)+' '+x+' '+(y+h-r)+'V'+(y+r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Z';}
  function positionCoach(){
    if(!root||!currentTarget||root.hidden) return;
    var rect=currentTarget.getBoundingClientRect(), pad=7, vw=window.innerWidth;
    var spot=root.querySelector('.dc-spot'), arrow=root.querySelector('.dc-arrow'), tap=root.querySelector('.dc-tap'), note=root.querySelector('.dc-note');
    if(!spot||!arrow||!note) return;
    placeNote(note);
    var top=rect.top-pad, left=rect.left-pad, w=rect.width+pad*2, h=rect.height+pad*2;
    spot.style.cssText='left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px';
    // Dim everything except the target and the city scene (the scene stays alive during training).
    var dim=root.querySelector('.dc-dim path'), vh=window.innerHeight;
    if(dim){
      var d='M0 0H'+vw+'V'+vh+'H0Z'+rr(left,top,w,h,16), st=document.getElementById('stage');
      if(st){var sr=st.getBoundingClientRect();if(sr.bottom>0&&sr.top<vh&&(sr.bottom<top||sr.top>top+h||sr.right<left||sr.left>left+w)) d+=rr(sr.left,sr.top,sr.width,sr.height,22);}
      dim.setAttribute('d',d);
    }
    var cx=Math.max(30,Math.min(vw-30,rect.left+rect.width/2)), below=rect.top<96;
    arrow.classList.toggle('is-up',below);
    arrow.style.left=(cx-21)+'px';
    arrow.style.top=(below?rect.bottom+pad+6:rect.top-pad-58)+'px';
    if(tap){tap.style.left=cx+'px';tap.style.top=(rect.top+rect.height/2)+'px';}
    root.classList.add('is-placed');
  }
  function markTalking(text){
    document.body.classList.add('dc-coach-talking');clearTimeout(talkTimer);
    // The city chatter waits while the analyst "reads"; afterwards the street comes back to life.
    talkTimer=setTimeout(function(){document.body.classList.remove('dc-coach-talking');},1800+String(text).length*45);
  }
  function showCoach(target,text,interactive,next){
    ensureRoot();closeCoach(false);
    currentTarget=target;target.classList.add('dc-tutorial-target');
    root.classList.remove('is-placed','is-tapped','dc-remind');root.hidden=false;root.innerHTML=coachMarkup(text,interactive);
    root.classList.toggle('is-interactive',!!interactive);
    document.body.classList.add('dc-tutorial-open','dc-tutorial-active');
    markTalking(text);
    var note=root.querySelector('.dc-note');placeNote(note);
    requestAnimationFrame(function(){
      revealTarget(target,true);positionCoach();
      setTimeout(function(){positionCoach();note.classList.add('is-ready');typeIn(note);try{target.focus({preventScroll:true});}catch(e){}},reduceMotion()?0:280);
    });
    function relayout(){cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(positionCoach);}
    window.addEventListener('resize',relayout);window.addEventListener('scroll',relayout,true);
    cleanupTarget=function(){window.removeEventListener('resize',relayout);window.removeEventListener('scroll',relayout,true);};
    if(interactive){
      var done=function(){
        root.classList.add('is-tapped');
        setTimeout(function(){closeCoach(false);next();},160);
      };
      target.addEventListener('click',done,{once:true});
      var oldCleanup=cleanupTarget;cleanupTarget=function(){oldCleanup();target.removeEventListener('click',done);};
    }else{
      var btn=root.querySelector('.dc-coach-next');
      btn.addEventListener('click',function(){
        var p=note.querySelector('p');
        if(p&&p._typing){finishType(p);return;}
        note.classList.add('is-dismissed');
        setTimeout(function(){closeCoach(false);next();},150);
      });
    }
  }
  function finishType(p){clearInterval(p._typing);p._typing=0;p.textContent=p.getAttribute('data-full');}
  function typeIn(note){
    var p=note.querySelector('p');if(!p) return;var full=p.getAttribute('data-full'),i=0;
    if(reduceMotion()){p.textContent=full;return;}
    p.style.minHeight='';p.textContent=full;var h=p.offsetHeight;p.style.minHeight=h+'px';p.textContent='';
    p._typing=setInterval(function(){i+=2;p.textContent=full.slice(0,i);if(i>=full.length) finishType(p);},22);
  }
  function targetCoach(find,text,interactive,next){waitFor(find,function(target){showCoach(target,text,interactive,next);});}

  /* The steps, in the order the player meets them. Text is the analyst thinking aloud. */
  function startGuided(){
    var api=bridge();if(!api) return;
    root.innerHTML='';document.body.classList.remove('dc-tutorial-open');
    api.startTutorial();
    var tnum=document.getElementById('tnum'),tlabel=document.getElementById('tlabel');
    if(tnum) tnum.textContent='60ث';if(tlabel) tlabel.textContent='المولّد';
    guideTimer();
  }
  function guideTimer(){targetCoach(function(){return document.getElementById('timer');},'ده عداد المولد… بيقولّي فاضل قد إيه قبل ما يفصل. هنا في التدريب واقف علشان أتعلم براحتي، لكن في التحدي هيعدّ تنازلي.',false,guideMetric);}
  function guideMetric(){targetCoach(function(){return document.querySelector('.gauge-panel');},'الرقم الكبير ده استهلاك المدينة النهارده، و«المعتاد» هو استهلاكها في يوم عادي. هقارن بينهم… بس مش هحكم من الرقم العام لوحده.',false,guideEvidence);}
  function guideEvidence(){targetCoach(function(){return document.querySelector('.clues');},'دي الأدلة اللي جت من الناس والشركة. هقراها كويس قبل ما أختار؛ هي اللي هتقولّي أبدأ التفكيك منين.',false,guideGuess);}
  function guideGuess(){targetCoach(function(){return document.querySelector('[data-act="guess"][data-g="1"]');},'الشركة بتقول كله طبيعي… والناس بتشتكي. هختار الحكم اللي يخليني أكمّل فحص بدل ما أصدّق رقم واحد.',true,guideFirstSplit);}
  function guideFirstSplit(){targetCoach(function(){return document.querySelector('.primary-next,[data-act="tile"]');},'بالظبط. لازم أشوف الرقم ده متقسّم إزاي من جوّه. يلا أفكّكه.',true,guideEnergy);}
  function guideEnergy(){targetCoach(function(){return document.getElementById('hudEnergy');},'شُفت؟ فرقة صيانة راحت تجيب التفاصيل. الفرق اللي معايا محدودة، فكل تفكيكة لازم تبقى محسوبة.',false,guideBack);}
  function guideBack(){targetCoach(function(){var b=document.getElementById('backNav');return b&&!b.hidden?b:null;},'لو حسّيت إني دخلت طريق مش مفيد، أقدر أرجع خطوة من هنا.',false,guideBreadcrumb);}
  function guideBreadcrumb(){targetCoach(function(){return document.querySelector('.crumbs');},'ودي الخطوات اللي مشيتها. أقدر أدوس على أي خطوة فاتت وأرجع لها على طول.',false,guidePath);}
  function correctTile(){
    var st=state();if(!st||!st.L||!st.S||!st.S.path) return null;
    var node=st.S.path[st.S.path.length-1], path=st.L.paths&&st.L.paths[0];if(!node||!node.children||!path) return null;
    var next=path[path.indexOf(node)+1], index=node.children.indexOf(next);
    if(index<0) index=node.children.findIndex(function(child){return child.faulty;});
    return index<0?null:document.querySelector('[data-act="tile"][data-i="'+index+'"]');
  }
  function guidePath(){
    var st=state();if(!st) return;
    if(st.G.view==='why'){guideWhy();return;}
    if(st.G.view==='won') return;
    var depth=st.S.path.length, node=st.S.path[depth-1], leafLevel=!!(node&&node.children&&node.children[0]&&node.children[0].fixable);
    var text=leafLevel
      ?'وصلت لآخر طبقة: المباني نفسها. المبنى اللي رقمه بعيد قوي عن المعتاد بتاعه هو مكان العطل… ده اللي هختاره.'
      :depth===2
      ?'هقارن كل حي بالمعتاد بتاعه. فيه حي نازل وإحنا عارفين سببه من الأدلة… الغريب هو الحي اللي بعيد قوي عن العادي من غير سبب معروف. ده اللي هفكّكه.'
      :'كده ضيّقت الدايرة. هكمّل بنفس الطريقة: أدوّر على الجزء اللي مختلف قوي عن العادي لحد ما أوصل لمصدر العطل.';
    targetCoach(correctTile,text,true,function(){
      var nextState=state();
      if(nextState&&nextState.G.view==='why'){guideWhy();return;}
      guidePath();
    });
  }
  function correctWhy(){
    var st=state();if(!st||!st.S||!st.S.whyLeaf) return null;
    var index=st.S.whyLeaf.why.opts.findIndex(function(option){return option[1];});
    return document.querySelector('[data-act="why"][data-i="'+index+'"]');
  }
  function guideWhy(){targetCoach(correctWhy,'لقيت المكان! بس قبل ما نصلّح لازم أعرف ليه. هقرا الدليل وأختار السبب اللي هو بيدعمه.',true,function(){
    closeCoach(true);
    document.body.classList.remove('dc-tutorial-open','dc-tutorial-active');
  });}
  function showRecap(){
    closeCoach(false);ensureRoot();root.hidden=false;document.body.classList.remove('dc-tutorial-active');document.body.classList.add('dc-tutorial-open');
    root.innerHTML='<section class="dc-recap" role="dialog" aria-modal="true" aria-label="اكتمل التدريب"><article class="dc-recap-card"><div class="dc-recap-icon">✓</div><h2>جاهز للتحليل</h2><div class="dc-recap-flow"><span>قارن</span><b>←</b><span>اقرأ</span><b>←</b><span>اختار البُعد</span><b>←</b><span>ضيّق النطاق</span><b>←</b><span>حدّد السبب</span></div><p>كده عرفت طريقة الشغل. المرة الجاية مفيش أسهم… القرار قرارك، والعداد هيجري.</p><button class="dc-recap-start" type="button">ابدأ التحدي</button></article></section>';
    var button=root.querySelector('.dc-recap-start');button.focus();button.addEventListener('click',function(){
      try{localStorage.setItem(KEY,'1');}catch(e){}
      closeCoach(true);document.body.classList.remove('dc-tutorial-active');var api=bridge();if(api) api.startChallenge();
    });
  }
  // After a reload in the middle of training, pick the guidance up from where the player is.
  function resumeGuided(){
    var st=state();if(!st||st.G.mode!=='learn'||!st.S||!st.S.path) return;
    if(st.G.view==='why'){guideWhy();return;}
    if(st.G.view!=='play') return;
    if(st.S.path.length===1){
      if(st.L.guess&&st.S.guessed===null) guideGuess(); else guideFirstSplit();
      return;
    }
    guidePath();
  }
  function interceptGuidedClicks(event){
    if(!currentTarget||!document.body.classList.contains('dc-tutorial-active')) return;
    if(root&&root.contains(event.target)) return;
    if(currentTarget.contains(event.target)) return;
    var control=event.target.closest&&event.target.closest('[data-act],#backNav,.zone,.crumbs button');
    if(!control) return;
    event.preventDefault();event.stopImmediatePropagation();
    if(root){root.classList.remove('dc-remind');void root.offsetWidth;root.classList.add('dc-remind');}
  }
  window.DCTutorialClose=function(){if(root&&root.querySelector('.dc-briefing,.dc-arrival'))return;closeCoach(true);};
  document.addEventListener('click',interceptGuidedClicks,true);
  document.addEventListener('click',function(event){
    var start=event.target.closest&&event.target.closest('[data-tutorial-start],[data-tutorial-replay]');
    if(start){event.preventDefault();beginStory();return;}
    if(event.target.closest&&event.target.closest('#btnReadyRecap')){event.preventDefault();showRecap();}
  });
  // The home screen stays until the player chooses to start; the story pictures warm up in the background.
  window.addEventListener('load',function(){
    ensureRoot();
    var warm=function(){preloadStory();};
    if(window.requestIdleCallback) requestIdleCallback(warm,{timeout:2500}); else setTimeout(warm,1200);
    setTimeout(resumeGuided,350);
  });
})();
