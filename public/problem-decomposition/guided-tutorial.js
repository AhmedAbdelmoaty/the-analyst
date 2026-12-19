(function(){
  'use strict';

  var KEY=window.DCPersistence.prefix+'dc_guided_onboarding_v1', root=null, currentTarget=null, cleanupTarget=null, layoutFrame=0, bubbleTimer=0;
  // Story beats: the mayor only describes the situation; he never explains game rules.
  var STORY=[
    {mayor:'05_defeat_panicking',analyst:'01_mayor_briefing_listening',speaker:'رئيس الحي',role:'mayor',text:'يا باشمهندس الحقنا! البلد كلها ضلمة، والمستشفى شغالة على المولد… ولو المولد فصل، العيانين اللي على الأجهزة حياتهم هتبقى في خطر!'},
    {mayor:'02_intro_emphasizing',analyst:'01_mayor_briefing_listening',speaker:'المحلل',role:'analyst',text:'اهدى بس يا ريس وفهّمني. شركة الكهربا قالت إيه؟'},
    {mayor:'02_intro_emphasizing',analyst:'01_mayor_briefing_listening',speaker:'رئيس الحي',role:'mayor',text:'الشركة بتحلف إن الاستهلاك كله طبيعي! طب طبيعي إزاي والتليفونات مولّعة عليّا من كل حتة؟ أنا خلاص مبقتش فاهم حاجة.'},
    {mayor:'mayor_assigning_a_mission',analyst:'01_mayor_briefing_listening',speaker:'رئيس الحي',role:'mayor',text:'وأنا معايا كام فرقة صيانة على القد… لو بعتهم يلفّوا عشوائي هنضيّع الوقت كله. لازم نعرف نبعتهم فين بالظبط.'},
    {mayor:'02_intro_emphasizing',analyst:'04_thinking_taking_notes',speaker:'المحلل',role:'analyst',text:'يبقى الرقم الكبير ده مخبّي حاجة جواه. هات لي أرقام الشركة… هنقسّمها حتة حتة لحد ما نمسك مين اللي بايظ.'},
    {mayor:'mayor_assigning_a_mission',analyst:'04_thinking_taking_notes',speaker:'رئيس الحي',role:'mayor',text:'كل اللي تطلبه تحت أمرك… بس بسرعة، المولد مش هيستنانا.'}
  ];
  // Recorded line for each story beat (same order as STORY); played by the game page's line player.
  var STORY_VOICE=['mayor01','analyst01','mayor02','mayor03','analyst02','mayor04'];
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
  function waitFor(find,done,tries,fail){
    var item=find();
    if(item){done(item);return;}
    if((tries||0)>40){if(fail)fail();return;}
    setTimeout(function(){waitFor(find,done,(tries||0)+1,fail);},50);
  }
  // If a step's target never appears (the phone's back button moved the game), never leave a stale
  // spotlight behind: clear it and pick the guidance up again from the game's real state.
  var resyncs=0;
  function resync(){
    closeCoach(true);
    if(++resyncs>3){document.body.classList.remove('dc-tutorial-active');return;}
    setTimeout(resumeGuided,120);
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
    root.innerHTML='<section class="dc-briefing" data-speaker="'+beat.role+'" role="dialog" aria-modal="true" aria-label="مقدمة المهمة"><div class="dc-briefing-city" aria-hidden="true" style="background-image:url(\''+((window.DC_IMG||{}).moonlit_city_power_outage||'')+'\')"></div><div class="dc-briefing-backdrop" aria-hidden="true"></div>'+
      '<button class="dc-story-skip" type="button">تخطّي القصة ⏭</button><div class="dc-briefing-stage">'+
      '<div class="dc-story-character analyst '+(beat.role==='analyst'?'is-speaking':'')+(swapAnalyst?' is-new':'')+'">'+artImg(beat.analyst)+'</div>'+
      '<article class="dc-dialogue" data-speaker="'+beat.role+'"><span class="dc-speaker">'+esc(beat.speaker)+'</span><p>'+esc(beat.text)+'</p><div class="dc-dialogue-footer"><span class="dc-story-progress" aria-label="'+(index+1)+' من '+STORY.length+'">'+dots+'</span>'+
      '<span class="dc-story-nav">'+(index>0?'<button class="dc-story-prev" type="button">→ السابق</button>':'')+
      (last?'<button class="dc-story-start" type="button">يلا بينا ←</button>':'<button class="dc-story-next" type="button">التالي ←</button>')+'</span>'+
      '</div></article><div class="dc-story-character mayor '+(beat.role==='mayor'?'is-speaking':'')+(swapMayor?' is-new':'')+'">'+artImg(beat.mayor)+'</div></div></section>';
    var next=root.querySelector(last?'.dc-story-start':'.dc-story-next');
    next.focus({preventScroll:true});
    // Words appear with the voice; a finished line moves on by itself, the last one straight to the city ("يلا بينا" just skips ahead). Previous replays.
    var line=root.querySelector('.dc-dialogue p');
    if(window.dcSay) window.dcSay.say('story:'+(++storySeq),STORY_VOICE[index],line,function(){if(!line.isConnected) return;if(last) playArrival();else openStory(index+1);});
    else if(window.dcLine) window.dcLine.play(STORY_VOICE[index]);
    next.addEventListener('click',function(){
      if(!last){openStory(index+1);return;}
      playArrival();
    });
    var prev=root.querySelector('.dc-story-prev');
    if(prev) prev.addEventListener('click',function(){openStory(index-1);});
    root.querySelector('.dc-story-skip').addEventListener('click',function(){playArrival();});
  }
  var storySeq=0;
  // Only an open story owns the voice line; closing other panels must not cut a scene line.
  function stopStoryTalk(){if(root&&root.querySelector('.dc-dialogue')&&window.dcSay) window.dcSay.stop();}
  // A short, skippable bridge from the talk to the investigation: the camera moves into the dark city.
  function playArrival(){
    if(window.dcSay) window.dcSay.stop();else if(window.dcLine) window.dcLine.stop();
    ensureRoot();root.hidden=false;document.body.classList.add('dc-tutorial-open');
    var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches, finished=false, timer=0;
    root.innerHTML='<section class="dc-arrival" role="dialog" aria-modal="true" aria-label="في الطريق للمدينة"><div class="dc-arrival-city" style="background-image:url(\''+((window.DC_IMG||{}).moonlit_city_power_outage||'')+'\')"></div><div class="dc-arrival-shade"></div>'+
      '<div class="dc-arrival-car" aria-hidden="true"><i></i><i></i></div><p class="dc-arrival-caption"><span>المحلل في الطريق لغرفة التحكم…</span><b>الساعة 11:47 بالليل</b></p><button class="dc-arrival-skip" type="button">تخطّي ⏭</button></section>';
    function finish(){if(finished) return;finished=true;clearTimeout(timer);startGuided();}
    root.querySelector('.dc-arrival-skip').addEventListener('click',finish);
    timer=setTimeout(finish,reduce?600:3200);
  }
  /* ---------- Training coach: the analyst's notebook docked at the bottom. The page gets extra room
     below its content, so the notebook never covers the question, the clues or the choices. ---------- */
  var talkTimer=0;
  function reduceMotion(){return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}
  function closeCoach(hideRoot){
    clearTimeout(bubbleTimer);bubbleTimer=0;clearTimeout(talkTimer);
    if(cleanupTarget){cleanupTarget();cleanupTarget=null;}
    if(currentTarget){currentTarget.classList.remove('dc-tutorial-target');currentTarget=null;}
    cancelAnimationFrame(layoutFrame);
    if(root&&hideRoot!==false){stopStoryTalk();root.hidden=true;root.innerHTML='';}
    document.body.classList.remove('dc-tutorial-open','dc-coach-talking');
  }
  function arrowSvg(){
    return '<svg viewBox="0 0 64 78" aria-hidden="true"><path d="M20 4h24v34h15L32 74 5 38h15Z" fill="#ffd45e" stroke="#20193f" stroke-width="5" stroke-linejoin="round"/><path d="M26 10h8v26" fill="none" stroke="#fff6cf" stroke-width="4" stroke-linecap="round" opacity=".85"/></svg>';
  }
  function coachMarkup(text,interactive,mini){
    var base='<svg class="dc-dim" aria-hidden="true"><path fill-rule="evenodd"/></svg><div class="dc-spot" aria-hidden="true"></div><span class="dc-arrow" aria-hidden="true">'+arrowSvg()+'</span>';
    if(mini) return base+'<aside class="dc-note is-mini" role="status" aria-live="polite" aria-label="دفتر المحلل"><span class="dc-note-hint"><i aria-hidden="true">👆</i> '+esc(text)+'</span></aside>';
    // On a "tap here" step the cue sits in the header line, so the notebook stays short and leaves room for the choices.
    return base+'<aside class="dc-note" role="dialog" aria-live="polite" aria-label="دفتر المحلل"><div class="dc-note-head"><span class="dc-note-pen" aria-hidden="true">✏️</span><b>دفتر المحلل</b>'+
      (interactive?'<span class="dc-note-tap"><i aria-hidden="true">👆</i> دوس على المنوّر</span>':'')+'</div>'+
      '<p data-full="'+esc(text)+'">'+esc(text)+'</p>'+
      (interactive?'':'<button type="button" class="dc-coach-next">فهمت ←</button>')+'</aside>';
  }
  function scroller(){
    var col=document.querySelector('.play-column');
    if(col&&col.scrollHeight>col.clientHeight+4&&getComputedStyle(col).overflowY!=='visible') return col;
    return null;
  }
  function noteTop(){var note=root&&root.querySelector('.dc-note');return note?note.getBoundingClientRect().top:window.innerHeight;}
  // The free area: below the pinned scene and mission bar, above the notebook.
  function band(){
    var vh=window.innerHeight, hud=document.getElementById('missionHud'), top=56;
    if(hud&&!hud.hidden){var hr=hud.getBoundingClientRect();if(hr.bottom>0&&hr.bottom<vh/2) top=Math.max(top,hr.bottom+10);}
    return {top:top,bottom:Math.min(vh-12,noteTop()-12)};
  }
  // What the player must read together with the target: its whole set of choices and the question/evidence right above it.
  function contextOf(target){
    var items=[target], group=target.closest&&target.closest('.grid,.opts');
    if(group){
      items.push(group);
      var prev=group.previousElementSibling;
      for(var i=0;i<2&&prev&&prev.matches&&prev.matches('p.say,.ev');i++){items.push(prev);prev=prev.previousElementSibling;}
    }
    return items;
  }
  function revealTarget(target){
    if(!target||(target.closest&&target.closest('#missionHud'))) return;
    var b=band(), tr=target.getBoundingClientRect(), top=Infinity, bottom=-Infinity;
    contextOf(target).forEach(function(el){var r=el.getBoundingClientRect();top=Math.min(top,r.top);bottom=Math.max(bottom,r.bottom);});
    var delta=0;
    if(bottom-top<=b.bottom-b.top){
      if(top<b.top) delta=top-b.top-6;
      else if(bottom>b.bottom) delta=Math.min(bottom-b.bottom+6,top-b.top-6);
    }else{
      // Too tall to show whole: keep the target in view with as much of the question above it as fits.
      delta=Math.max(tr.bottom-b.bottom+6,Math.min(0,tr.top-b.top-6));
    }
    if(!delta) return;
    var box=scroller();
    if(box) box.scrollBy({top:delta,behavior:'auto'}); else window.scrollBy({top:delta,behavior:'auto'});
  }
  // The notebook sits at the bottom (over the play column on wide screens) and reserves its own room in the page.
  function placeNote(note){
    var col=document.querySelector('.play-column');
    if(window.innerWidth>=900&&col){
      var cr=col.getBoundingClientRect();note.style.left=(cr.left+8)+'px';note.style.right='auto';note.style.width=(cr.width-16)+'px';
    }else{note.style.left='';note.style.right='';note.style.width='';}
    document.documentElement.style.setProperty('--dc-note-space',(note.offsetHeight+28)+'px');
  }
  function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);return 'M'+(x+r)+' '+y+'H'+(x+w-r)+'Q'+(x+w)+' '+y+' '+(x+w)+' '+(y+r)+'V'+(y+h-r)+'Q'+(x+w)+' '+(y+h)+' '+(x+w-r)+' '+(y+h)+'H'+(x+r)+'Q'+x+' '+(y+h)+' '+x+' '+(y+h-r)+'V'+(y+r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Z';}
  function positionCoach(){
    if(!root||!currentTarget||root.hidden) return;
    var rect=currentTarget.getBoundingClientRect(), pad=5, vw=window.innerWidth, vh=window.innerHeight;
    var spot=root.querySelector('.dc-spot'), arrow=root.querySelector('.dc-arrow');
    if(!spot||!arrow) return;
    var top=rect.top-pad, left=rect.left-pad, w=rect.width+pad*2, h=rect.height+pad*2;
    spot.style.cssText='left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px';
    // A light dim: the rest of the screen stays readable, only the target is lit.
    var dim=root.querySelector('.dc-dim path');
    if(dim){
      var d='M0 0H'+vw+'V'+vh+'H0Z'+rr(left,top,w,h,16);
      extraLit.forEach(function(el){var er=el.getBoundingClientRect();if(er.width&&er.bottom>0&&er.top<vh&&(er.bottom<top||er.top>top+h)) d+=rr(er.left-5,er.top-5,er.width+10,er.height+10,14);});
      dim.setAttribute('d',d);
    }
    // The arrow rests on the target's own left corner (the empty side of the cards and buttons), pointing into it,
    // so it never hides the question or the choice above.
    arrow.classList.remove('is-up');
    arrow.style.left=Math.max(4,rect.left+10)+'px';
    arrow.style.top=(rect.top+Math.min(rect.height*.5,30)-42)+'px';
    // A target scrolled under the pinned bars or the notebook is not lit through them.
    var inBar=currentTarget.closest&&currentTarget.closest('#missionHud'), bb=band();
    root.classList.toggle('is-away',!inBar&&(rect.bottom<bb.top+10||rect.top>bb.bottom+4));
    root.classList.add('is-placed');
  }
  function markTalking(text){
    document.body.classList.add('dc-coach-talking');clearTimeout(talkTimer);
    // The city chatter waits while the analyst "reads"; afterwards the street comes back to life.
    talkTimer=setTimeout(function(){document.body.classList.remove('dc-coach-talking');},1800+String(text).length*45);
  }
  var extraLit=[];
  function showCoach(target,text,interactive,next,opts){
    opts=opts||{};
    ensureRoot();closeCoach(false);
    currentTarget=target;target.classList.add('dc-tutorial-target');
    extraLit=(opts.lit||[]).map(function(sel){return document.querySelector(sel);}).filter(Boolean);
    root.classList.remove('is-placed','is-tapped','dc-remind','is-away');root.hidden=false;root.innerHTML=coachMarkup(text,interactive,opts.mini);
    root.classList.toggle('is-interactive',!!interactive);
    document.body.classList.add('dc-tutorial-open','dc-tutorial-active');
    if(!opts.mini) markTalking(text);
    var api=bridge();if(api&&api.cue) api.cue();
    var note=root.querySelector('.dc-note');
    // Room for the notebook first, then bring the target (with its question) into the free area, then light it.
    placeNote(note);revealTarget(target);positionCoach();
    requestAnimationFrame(function(){positionCoach();note.classList.add('is-ready');if(!opts.mini) typeIn(note);try{target.focus({preventScroll:true});}catch(e){}});
    function relayout(event){
      cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(function(){if(event&&event.type==='resize')placeNote(note);positionCoach();});
    }
    window.addEventListener('resize',relayout);window.addEventListener('scroll',relayout,true);
    cleanupTarget=function(){window.removeEventListener('resize',relayout);window.removeEventListener('scroll',relayout,true);};
    if(interactive){
      // The overlay leaves at once with the tap, so the game's answer (and the lit city) shows without anything stale on top.
      var done=function(){closeCoach(true);setTimeout(next,140);};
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
  function targetCoach(find,text,interactive,next,opts){waitFor(find,function(target){resyncs=0;showCoach(target,text,interactive,next,opts);},0,resync);}
  function endCoach(){
    closeCoach(true);
    document.body.classList.remove('dc-tutorial-open','dc-tutorial-active');
    document.documentElement.style.removeProperty('--dc-note-space');
  }

  /* The steps, in the order the player meets them. Short lines that teach the rule, not this one case. */
  function startGuided(){
    var api=bridge();if(!api) return;pathNoted=false;
    stopStoryTalk();root.innerHTML='';document.body.classList.remove('dc-tutorial-open');
    api.startTutorial();
    var tnum=document.getElementById('tnum'),tlabel=document.getElementById('tlabel');
    if(tnum) tnum.textContent='60ث';if(tlabel) tlabel.textContent='المولّد';
    guideMetric();
  }
  // 1) the meter and the generator clock
  function guideMetric(){targetCoach(function(){return document.querySelector('.gauge-panel');},'ده رقم المدينة النهارده، وجنبه المعتاد. الرقم العام لوحده ممكن يخدعني. وعداد المولد فوق: في التدريب واقف، وفي التحدي بيعدّ.',false,guideEvidence,{lit:['#timer']});}
  // 2) the clues
  function guideEvidence(){targetCoach(function(){return document.querySelector('.clues');},'دي الأدلة. هقراها الأول، هي اللي هتقولّي أدوّر فين.',false,guideGuess);}
  // 3) the first judgement
  function guideGuess(){targetCoach(function(){return document.querySelector('[data-act="guess"][data-g="1"]');},'الشركة بتقول طبيعي والناس بتشتكي… رقم واحد مش كفاية أحكم بيه.',true,guideFirstSplit);}
  // 4) the first split
  function guideFirstSplit(){targetCoach(function(){return document.querySelector('.primary-next,[data-act="tile"]');},'يبقى هفكّك الرقم لأجزاء أصغر وأشوف مين فيهم غريب.',true,guideCrews);}
  // 5) the maintenance crews
  function guideCrews(){targetCoach(function(){var e=document.getElementById('hudEnergy'),h=document.getElementById('missionHud');return e&&h&&!h.hidden?e:null;},'كل تفكيكة بتاخد فرقة صيانة، والفرق محدودة. يعني كل خطوة لازم تكون محسوبة.',false,guideBack);}
  // 6) going back: the button and the trail of steps
  function guideBack(){targetCoach(function(){var b=document.getElementById('backNav');return b&&!b.hidden&&b.offsetWidth?b:null;},'لو دخلت طريق غلط، أرجع خطوة بالزرار ده، أو أدوس على أي خطوة فاتت في السطر.',false,guidePath,{lit:['.crumbs']});}
  function correctTile(){
    var st=state();if(!st||!st.L||!st.S||!st.S.path) return null;
    var node=st.S.path[st.S.path.length-1], path=st.L.paths&&st.L.paths[0];if(!node||!node.children||!path) return null;
    var next=path[path.indexOf(node)+1], index=node.children.indexOf(next);
    if(index<0) index=node.children.findIndex(function(child){return child.faulty;});
    return index<0?null:document.querySelector('[data-act="tile"][data-i="'+index+'"]');
  }
  // 7) the rule for every layer once; deeper layers keep the arrow on the right card with a one-line reminder
  var pathNoted=false;
  function guidePath(){
    var st=state();if(!st) return;
    if(st.G.view==='why'){guideWhy();return;}
    if(st.G.view==='won') return;
    var mini=pathNoted;pathNoted=true;
    var text=mini?'نفس القاعدة: الأبعد عن المعتاد من غير سبب'
      :'هقارن كل جزء بالمعتاد بتاعه. اللي متغيّر والأدلة شارحة سببه أسيبه، وأفتح اللي بعيد عن المعتاد من غير سبب.';
    targetCoach(correctTile,text,true,function(){
      var nextState=state();
      if(nextState&&nextState.G.view==='why'){guideWhy();return;}
      guidePath();
    },{mini:mini});
  }
  function correctWhy(){
    var st=state();if(!st||!st.S||!st.S.whyLeaf) return null;
    var index=st.S.whyLeaf.why.opts.findIndex(function(option){return option[1];});
    return document.querySelector('[data-act="why"][data-i="'+index+'"]');
  }
  // 8) the cause
  function guideWhy(){targetCoach(correctWhy,'عرفت المكان. فاضل أعرف ليه: هقرا الدليل وأختار السبب اللي بيفسّره.',true,endCoach);}
  function showRecap(){
    closeCoach(false);ensureRoot();root.hidden=false;document.body.classList.remove('dc-tutorial-active');document.body.classList.add('dc-tutorial-open');
    root.innerHTML='<section class="dc-recap" role="dialog" aria-modal="true" aria-label="اكتمل التدريب"><article class="dc-recap-card"><div class="dc-recap-icon">✓</div><h2>جاهز للتحليل</h2><div class="dc-recap-flow"><span>قارن</span><b>←</b><span>اقرأ</span><b>←</b><span>اختار البُعد</span><b>←</b><span>ضيّق النطاق</span><b>←</b><span>حدّد السبب</span></div><p>كده عرفت طريقة الشغل. المرة الجاية مفيش أسهم… القرار قرارك، والعداد هيجري.</p><button class="dc-recap-start" type="button">ابدأ التحدي</button></article></section>';
    var button=root.querySelector('.dc-recap-start');button.focus();button.addEventListener('click',function(){
      try{localStorage.setItem(KEY,'1');}catch(e){}
      endCoach();var api=bridge();if(api) api.startChallenge();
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
    pathNoted=st.S.path.length>2;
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
  window.DCTutorialClose=function(){if(root&&root.querySelector('.dc-briefing,.dc-arrival'))return;endCoach();};
  document.addEventListener('click',interceptGuidedClicks,true);
  // The system back gesture steps the game back; follow it instead of pointing at something that left.
  window.addEventListener('popstate',function(){
    if(!document.body.classList.contains('dc-tutorial-active')) return;
    setTimeout(function(){var st=state();if(st&&st.G.mode==='learn'&&(st.G.view==='play'||st.G.view==='why')){closeCoach(true);resumeGuided();}},220);
  });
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
