const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch=matchMedia('(pointer: coarse)').matches;
const loader=document.querySelector('#loader');
const loaderBar=loader?.querySelector('.loader-glass i b');

loaderBar?.classList.add('is-started');

/* The loader is tied to the actual LiquidGlass bootstrap instead of an
   arbitrary timer. A hard timeout prevents a broken CDN/WebGL environment
   from trapping the page behind the loader forever. */
let loaderFinished=false;
const loaderTimeout=setTimeout(()=>{
  if(!loaderFinished)finishLoader('fallback');
},1200);

function finishLoader(mode='ready'){
  if(loaderFinished)return;
  loaderFinished=true;
  clearTimeout(loaderTimeout);
  document.documentElement.classList.remove('liquid-glass-loading');
  document.documentElement.classList.toggle('liquid-glass-ready',mode==='ready');
  document.documentElement.classList.toggle('liquid-glass-fallback',mode!=='ready');
  loaderBar?.classList.remove('is-started');
  loaderBar?.classList.add('is-loaded');
  requestAnimationFrame(()=>loader?.classList.add('is-done'));
}

/* Show the CSS glass immediately. WebGL LiquidGlass is an enhancement, not a
   render-blocking dependency. This removes the blank-page/box latency while
   the CDN module and WebGL contexts initialize in the background. */
finishLoader('fallback');

const menu=document.querySelector('.mobile-glass-root .menu-toggle');
const mobileViewport=matchMedia('(max-width:760px)');
const setMenuOpen=open=>{
  menu?.setAttribute('aria-expanded',String(open));
  menu?.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  document.body.classList.toggle('nav-open',open);
};
const closeMenu=()=>setMenuOpen(false);
menu?.addEventListener('click',()=>setMenuOpen(menu.getAttribute('aria-expanded')!=='true'));
document.querySelectorAll('.mobile-glass-link, .mobile-nav-backdrop').forEach(el=>{
  el.addEventListener('click',closeMenu);
});
mobileViewport.addEventListener('change',closeMenu);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && menu?.getAttribute('aria-expanded')==='true'){
    closeMenu();
    menu.focus({preventScroll:true});
  }
});
/* Sliding glass navigation */
(()=>{
  const nav=document.querySelector('#primary-nav');
  const slider=nav?.querySelector('.nav-slider');
  const links=[...(nav?.querySelectorAll('a')||[])];
  if(!nav||!slider||!links.length)return;
  const move=(link)=>{
    if(!link||matchMedia('(max-width:760px)').matches)return;
    nav.style.setProperty('--slider-left',link.offsetLeft+'px');
    nav.style.setProperty('--slider-top',link.offsetTop+'px');
    nav.style.setProperty('--slider-width',link.offsetWidth+'px');
    nav.style.setProperty('--slider-height',link.offsetHeight+'px');
  };
  const active=()=>move(links.find(x=>x.classList.contains('is-active'))||links[0]);
  links.forEach(link=>{
    link.addEventListener('mouseenter',()=>move(link));
    link.addEventListener('focus',()=>move(link));
    link.addEventListener('click',()=>move(link));
  });
  nav.addEventListener('mouseleave',active);
  document.querySelector('main').addEventListener('sectionchange',active);
  document.fonts?.ready.then(active);
  addEventListener('resize',active,{passive:true});
  requestAnimationFrame(active);
})();



// Keep each section mounted so glass surfaces retain their dimensions.
const slides=[...document.querySelectorAll('main > section[id]')];
const tabs=[...document.querySelectorAll('#primary-nav a,.mobile-glass-link')];
const stage=document.querySelector('main');
let current=-1;
let motion=[];
function showSlide(index, push=false){
  if(index<0||index===current)return;
  const previous=slides[current], next=slides[index];
  const delta=index-current;
  const direction=Math.sign(delta)*(Math.abs(delta)>slides.length/2?-1:1);
  current=index;
  motion.forEach(animation=>animation.cancel());
  motion=[];
  slides.forEach(s=>{
    s.inert=s!==next;
    s.classList.toggle('selected',s===next);
    s.classList.remove('leaving');
  });
  next.scrollTop=0;
  tabs.forEach(link=>{
    const active=link.hash==='#'+next.id;
    link.classList.toggle('is-active',active);
    if(active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  if(push)history.pushState(null,'','#'+next.id);
  stage.dispatchEvent(new Event('sectionchange'));
  if(previous){
    next.focus({preventScroll:true});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches && next.animate){
      previous.classList.add('leaving');
      // Adjacent cube faces share a pivot half a viewport behind the stage.
      const radius=stage.clientWidth/2;
      const face=(degrees,scale,opacity,offset)=>({
        offset,opacity,
        transform:`perspective(${radius*4}px) scale(${scale}) translateZ(${-radius}px) rotateY(${degrees*direction}deg) translateZ(${radius}px)`,
        easing:'cubic-bezier(.34,0,.26,1)'
      });
      const timing={duration:560};
      const out=previous.animate([face(0,1,1,0),face(2,.964,1,.12),
        face(45,.92,.82,.44),face(90,.98,0,.84),face(90,1,0,1)],timing);
      const incoming=[face(-90,1,0,0),face(-88,.964,0,.12),face(-45,.92,.86,.44),
        face(.35,1.001,1,.91),face(0,1,1,1)];
      out.onfinish=()=>{if(motion.includes(out))previous.classList.remove('leaving')};
      motion=[out,next.animate(incoming,timing)];
    }
  }
}
function goToSection(hash,push=true){
  const i=slides.findIndex(s=>'#'+s.id===hash);
  showSlide(i<0?0:i,push);
}
slides.forEach(s=>{
  s.tabIndex=-1;
  s.setAttribute('aria-label',s.querySelector('.section-kicker em').textContent);
});
document.documentElement.classList.add('deck');
goToSection(location.hash,false);
tabs.forEach(link=>link.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  goToSection(link.hash);
}));
addEventListener('popstate',()=>goToSection(location.hash,false));
addEventListener('hashchange',()=>goToSection(location.hash,false));
const blocked=()=>document.querySelector('body.nav-open,.command-hud.open,.project-modal.open');
function stepSlide(step){
  if(!blocked())showSlide((current+step+slides.length)%slides.length,true);
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft')stepSlide(e.key==='ArrowRight'?1:-1);
});
// Group related cards without changing the main section history.
const showCard=new Map();
function paginate(section,selector,capacity){
  const cards=Array.from(section.querySelectorAll(selector));
  const controls=document.createElement('div');
  controls.className='card-pager';
  controls.innerHTML='<button type="button">← Previous</button><button type="button">Next →</button>';
  section.append(controls);
  let first=0,size=1;
  function render(direction=0){
    const count=cards.length;
    size=capacity();
    first=Math.floor(first/size)*size;
    if(direction)first=(first+direction*size+count)%count;
    controls.hidden=count<=size;
    cards.forEach((card,index)=>{
      const show=index>=first&&index<first+size;
      card.toggleAttribute("data-offpage",!show);
      if(!show)card.style.setProperty('display','none','important');
      else{
        card.style.removeProperty('display');
        if(direction&&!prefersReduced&&card.animate)card.animate([
          {opacity:.25,translate:(-direction*26)+'px 0'},{opacity:1,translate:'0 0'}
        ],{duration:300,easing:'ease-out'});
      }
    });
    if(direction)section.scrollTop=0;
  }
  showCard.set(section,card=>{
    first=cards.indexOf(card);
    render();
    section.scrollTop=0;
    if(!prefersReduced)card.animate([{outline:'2px solid #79dcff'},{outline:'2px solid transparent'}],{duration:1300});
  });
  controls.firstElementChild.onclick=()=>render(-1);
  controls.lastElementChild.onclick=()=>render(1);
  render();
  addEventListener('resize',()=>render(),{passive:true});
}
const narrow=()=>innerWidth<=850;
paginate(document.querySelector('#projects'),'.project-card',()=>1);
paginate(document.querySelector('#experience'),'.experience-card',()=>narrow()?1:2);
paginate(document.querySelector('#education'),'.education-grid article',()=>narrow()?1:2);
paginate(document.querySelector('#achievements'),'.achievement-item',()=>narrow()?1:2);
for(const [id,selector,count] of [['skills','.skill-card',6],['certificates','.certificate-card',4]]){
  const section=document.getElementById(id);
  paginate(section,selector,()=>{
    const cols=narrow()?1:count===6&&innerWidth>=1040?3:2;
    section.style.setProperty('--cols',cols);
    return cols*(innerHeight>=750&&innerWidth>=350?2:1);
  });
}

paginate(document.getElementById('leadership'),'.leadership-list>div',()=>narrow()&&innerHeight<810?1:3);

const copyEmail=document.getElementById('copy-email');
let copyTimer;
copyEmail.addEventListener('click',async()=>{
  const address=document.querySelector('.contact-email strong');
  try{
    await navigator.clipboard.writeText(address.textContent.trim());
    copyEmail.textContent='Email copied';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(address);
    const selection=getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyEmail.textContent='Email selected · Copy manually';
  }
  clearTimeout(copyTimer);
  copyTimer=setTimeout(()=>copyEmail.textContent='Copy email',2400);
});
document.querySelectorAll('.video-thumbnail img').forEach(img=>{
  const fallback=()=>{img.hidden=true;img.closest('a').classList.add('unavailable')};
  img.addEventListener('error',fallback);
  if(img.complete&&!img.naturalWidth)fallback();
});
// Architecture view shares the project card with its media preview.
const pipelines={
  bharat:['Speech','Vosk ASR','Intent detection','eSpeak NG'],
  ids:['RFID tag','RC522 reader','ESP32-C5','Telegram alert'],
  robot:['Inspection','Sensor data','Fault detection','Report'],
  lms:['Sense HAT','Raspberry Pi','WebSocket','Dashboard'],
  drone:['Raspberry Pi','MAVLink','Pixhawk','Flight control']
};
for(const card of document.querySelectorAll('.project-card')){
  const media=card.querySelector('.project-media');
  const key=card.querySelector('.project-open').dataset.project;
  const view=document.createElement('div');
  view.className='architecture';
  const diagram=document.createElement('ol');
  diagram.setAttribute('aria-label','System flow');
  diagram.id='flow-'+key;
  for(const name of pipelines[key]){
    const node=document.createElement('li');
    node.textContent=name;
    diagram.append(node);
  }
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.setAttribute('aria-controls',diagram.id);
  function setDiagram(open){
    diagram.hidden=!open;
    media.inert=open;
    view.classList.toggle('diagram-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?(key==='drone'?'Project preview':'Video preview'):'System flow';
  }
  toggle.onclick=()=>setDiagram(diagram.hidden);
  media.replaceWith(view);
  view.append(media,diagram,toggle);
  setDiagram(true);
}
const processor=document.querySelector('.processor');
processor.onclick=()=>{
  const open=processor.getAttribute('aria-pressed')!=='true';
  processor.setAttribute('aria-pressed',String(open));
  processor.setAttribute('aria-label',open?'Assemble the processor':'Separate the processor layers');
  processor.querySelector('.layer-label').textContent=open?'Assemble layers':'Expand layers';
};
document.getElementById('see-work').onclick=()=>goToSection('#projects');

let startTouch;
stage.addEventListener('touchstart',e=>{startTouch=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener('touchend',e=>{
  if(!startTouch||e.touches.length)return;
  const dx=e.changedTouches[0].clientX-startTouch.clientX;
  const dy=e.changedTouches[0].clientY-startTouch.clientY;
  startTouch=null;
  if(Math.abs(dx)>Math.max(64,Math.abs(dy)*1.6))stepSlide(Math.sign(dx));
},{passive:true});
if(!prefersReduced&&!isTouch)document.querySelectorAll('.glass-card,.glass-panel').forEach(card=>card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect();card.style.setProperty('--mx',((e.clientX-r.left)/r.width*100)+'%');card.style.setProperty('--my',((e.clientY-r.top)/r.height*100)+'%')},{passive:true}));
const schema={'@context':'https://schema.org','@type':'Person',name:'Rishabh Jain',url:'https://rishabh12005.me/',email:'mailto:2r10j5@gmail.com',sameAs:['https://github.com/RISHABH12005','https://www.linkedin.com/in/rishabh12005','https://www.youtube.com/@RISHABH12005']};const schemaScript=document.createElement('script');schemaScript.type='application/ld+json';schemaScript.textContent=JSON.stringify(schema);document.head.appendChild(schemaScript);

/* Advanced command center, project intelligence and public GitHub telemetry */
(()=>{
const hud=document.querySelector('#command-hud'),trigger=document.querySelector('#command-trigger'),input=document.querySelector('#command-input'),results=document.querySelector('#command-results');
const modal=document.querySelector('#project-modal'),modalContent=document.querySelector('#modal-content');
const toast=document.querySelector('#hud-toast');
const projects={
bharat:{k:'EDGE AI · RASPBERRY PI',t:'Bharat AI-SoC',d:'Offline Hindi voice assistant built for ARM edge deployment. Streaming Vosk ASR feeds a hybrid intent layer, state manager and offline eSpeak-NG TTS.',blocks:[['Pipeline','Microphone → Vosk ASR → NLP → State Manager → Action Layer → TTS'],['Engineering','Streaming inference, TF-IDF cosine fallback, wake-word activation and ARM-friendly execution']],url:'https://github.com/RISHABH12005/Bharat-AI-SoC',demo:['https://youtu.be/U36KKQYhnZU']},
ids:{k:'IOT · SECURITY',t:'Intrusion Detection System',d:'ESP32-C5 security platform combining RFID identity, Wi-Fi client monitoring, MQTT events and Telegram control.',blocks:[['Detection','RC522 UID mapping, unknown-card alerts, replay detection and blocking logic'],['Network','Station + access-point mode, MQTT topics for scans, alerts and connected clients']],url:'https://github.com/RISHABH12005/Minor-II',demo:['https://youtu.be/7MgyB5kLQ8M']},
robot:{k:'ROBOTICS · MINOR I',t:'Industrial Inspection Robot',d:'Robotic inspection and maintenance platform designed for industrial environments, anomaly detection and reporting.',blocks:[['Mission','Autonomous or semi-autonomous navigation with inspection and maintenance tasks'],['Documentation','Project report, SRS, presentations and robot test references are maintained in GitHub']],url:'https://github.com/RISHABH12005/Minor-I',demo:['https://youtu.be/C9t8dvpeLmY']},
lms:{k:'IOT · ROBOTICS',t:'Livestock Monitoring System',d:'Raspberry Pi prototype combining environmental sensing, camera monitoring, obstacle detection and motorized automation.',blocks:[['Hardware','Raspberry Pi 4B, Sense HAT, BrickPi, 5MP camera, ultrasonic sensors and speed motors'],['Software','FastAPI, WebSockets, OpenCV, Picamera2 and remote monitoring/control']],url:'https://github.com/RISHABH12005/LMS',demo:['https://youtu.be/3OHgyslehkU','https://youtu.be/zO6NGybyWHo','https://youtu.be/kuSZj3ih_E0','https://youtu.be/LwxY2EQF_1k']},
drone:{k:'DRONE · EMBEDDED SYSTEMS',t:'AI-Driven Surveillance Drone',d:'Major project focused on aerial surveillance using a flight-controller and companion-computing architecture.',blocks:[['System','Pixhawk flight control, Raspberry Pi companion computing and telemetry'],['Engineering','MAVLink-based communication, mission execution and real-time monitoring']],url:'https://github.com/RISHABH12005/Major-I'}
};
const navItems=[['→','About / Education','#education','SECTION'],['→','Experience','#experience','SECTION'],['→','Projects','#projects','SECTION'],['→','Achievements','#achievements','SECTION'],['→','Leadership','#leadership','SECTION'],['→','Skills','#skills','SECTION'],['→','Certificates','#certificates','SECTION'],['→','Contact','#contact','SECTION'],['⌘','GitHub','https://github.com/RISHABH12005','EXTERNAL'],['↗','LinkedIn','https://www.linkedin.com/in/rishabh12005','EXTERNAL']];
function openHud(){hud?.classList.add('open');hud?.setAttribute('aria-hidden','false');if(input){input.value='';render('');setTimeout(()=>input.focus(),30)}}
function closeHud(){hud?.classList.remove('open');hud?.setAttribute('aria-hidden','true')}
const searchable=Object.entries(projects).map(([id,p])=>['↗',p.t,'#projects','PROJECT',id,p.k+' '+p.d]);
const skillItems=Array.from(document.querySelectorAll('.skill-card'),(card,i)=>
  ['→',card.querySelector('h3').textContent,'#skills','SKILL',i,card.textContent]);
function render(q=''){
  if(!results)return;
  const term=q.trim().toLowerCase();
  const items=[...navItems,...searchable,...skillItems].filter(item=>
    [item[1],item[3],item[5]].join(' ').toLowerCase().includes(term));
  results.replaceChildren();
  for(const [symbol,title,target,type,id] of items){
    const b=document.createElement('button');
    b.className='command-item';
    b.dataset.target=target;
    b.innerHTML='<b></b><span><strong></strong><small></small></span><em>↗</em>';
    b.querySelector('b').textContent=symbol;
    b.querySelector('strong').textContent=title;
    b.querySelector('small').textContent=type;
    b.onclick=()=>{
      closeHud();
      if(!target.startsWith('#'))return window.open(target,'_blank','noopener');
      goToSection(target);
      const section=document.querySelector(target);
      const card=type==='PROJECT'?section.querySelector('[data-project="'+id+'"]').closest('article'):
        type==='SKILL'?section.querySelectorAll('.skill-card')[id]:null;
      if(card)showCard.get(section)?.(card);
      section.focus({preventScroll:true});
    };
    results.append(b);
  }
  if(!items.length)results.textContent='No matches. Try Raspberry Pi, Android or networking.';
}
hud?.addEventListener('keydown',e=>{
  const options=[...results.querySelectorAll('button')];
  if(!options.length)return;
  const index=options.indexOf(document.activeElement);
  if(e.key==='Enter'&&e.target===input){e.preventDefault();options[0].click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const next=index+(e.key==='ArrowDown'?1:-1);
    (next<0||next>=options.length?input:options[next]).focus();
  }
});
trigger?.addEventListener('click',openHud);input?.addEventListener('input',e=>render(e.target.value));document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openHud()}if(e.key==='Escape'){closeHud();closeProject()}});
document.querySelectorAll('[data-command-close]').forEach(x=>x.addEventListener('click',closeHud));
function openProject(key){const p=projects[key];if(!p||!modalContent)return;modalContent.innerHTML='<span class="modal-kicker">'+p.k+'</span><h2 class="modal-title">'+p.t+'</h2><p class="modal-copy">'+p.d+'</p><div class="modal-layout">'+p.blocks.map(b=>'<div class="modal-block"><strong>'+b[0]+'</strong><p>'+b[1]+'</p></div>').join('')+'</div><div class="modal-actions"><a href="'+p.url+'" target="_blank" rel="noopener noreferrer">VIEW GITHUB ↗</a>'+(p.demo||[]).map((d,i)=>'<a href="'+d+'" target="_blank" rel="noopener noreferrer">WATCH DEMO ↗</a>').join('')+'</div>';modal.classList.add('open');modal.setAttribute('aria-hidden','false')}
function closeProject(){modal?.classList.remove('open');modal?.setAttribute('aria-hidden','true')}document.querySelectorAll('.project-open').forEach(b=>b.addEventListener('click',()=>openProject(b.dataset.project)));document.querySelectorAll('[data-project-close]').forEach(x=>x.addEventListener('click',closeProject));
function showToast(t){if(!toast)return;toast.textContent=t;toast.classList.add('show');clearTimeout(showToast.t);showToast.t=setTimeout(()=>toast.classList.remove('show'),2200)}
const sync=document.querySelector('#github-sync');
if(sync) sync.textContent='AVAILABLE';
render('');
})();


/* ========================================================================
   REAL YBOUANE LIQUID GLASS
   Frosted Panel + Dark Glass + Button Mode + Dome Bevel/Magnifier.
   One LiquidGlass instance is created per immediate parent root so glass
   elements remain direct children and WebGL contexts stay bounded.
========================================================================= */
(async()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch=matchMedia('(pointer: coarse)').matches;
  /* CSS glass is the stable production path. The WebGL enhancement created
     one canvas per glass group, which added unnecessary GPU pressure and
     delayed idle work on lower-powered devices. */
  const enableWebGL=false;
  const instances=[];
  /* Final materials are applied BEFORE init so the first WebGL frame already
     uses the final optical settings. No post-load mutation or visual jump. */
  const frosted={
    blurAmount:.20,refraction:.68,chromAberration:.020,edgeHighlight:.085,
    specular:.085,fresnel:.86,distortion:.0025,opacity:.42,saturation:.00,
    tintStrength:.009,brightness:-.24,shadowOpacity:.40,shadowSpread:14,
    shadowOffsetY:3,floating:false,button:false,bevelMode:0
  };
  const dark={
    blurAmount:.22,refraction:.70,chromAberration:.018,edgeHighlight:.075,
    specular:.075,fresnel:.82,distortion:.002,opacity:.46,saturation:-.01,
    tintStrength:.010,brightness:-.30,shadowOpacity:.48,shadowSpread:18,
    shadowOffsetY:4,floating:false,button:false,bevelMode:0
  };
  const control={
    blurAmount:.16,refraction:.76,chromAberration:.018,edgeHighlight:.11,
    specular:.13,fresnel:.94,distortion:.003,opacity:.58,saturation:.015,
    tintStrength:.012,brightness:-.16,shadowOpacity:.34,shadowSpread:10,
    shadowOffsetY:2,floating:false,button:true,bevelMode:0
  };
  const contact={
    blurAmount:.15,refraction:.62,chromAberration:.012,edgeHighlight:.055,
    specular:.05,fresnel:.72,distortion:.001,opacity:.50,saturation:-.02,
    tintStrength:.006,brightness:-.26,shadowOpacity:.16,shadowSpread:5,
    shadowOffsetY:2,floating:false,button:false,bevelMode:0,cornerRadius:34,zRadius:18
  };
  const dome={
    blurAmount:.10,refraction:1.12,chromAberration:.018,edgeHighlight:.16,
    specular:.20,fresnel:1.10,distortion:.003,opacity:.70,saturation:.015,
    tintStrength:.012,brightness:-.08,shadowOpacity:.34,shadowSpread:10,
    shadowOffsetY:2,floating:false,button:false,bevelMode:1
  };

  /* CSS glass is the immediate default. WebGL is intentionally skipped on
     touch devices and delayed on desktop so it cannot compete with first
     paint, scrolling, or the interactive content. */
  if(!enableWebGL||reduce||touch){
    document.querySelector('#mobile-glass-root')?.classList.add('mobile-css-glass');
    return;
  }

  try{
    /* Let first paint, layout and interaction settle before creating WebGL
       contexts. The page is already usable through the CSS glass fallback. */
    await new Promise(resolve=>{
      const run=()=>requestAnimationFrame(()=>requestAnimationFrame(resolve));
      const schedule=()=>{
        if('requestIdleCallback' in window) requestIdleCallback(run,{timeout:900});
        else setTimeout(run,120);
      };
      setTimeout(schedule,1400);
    });
    const {LiquidGlass}=await import('https://cdn.jsdelivr.net/npm/@ybouane/liquidglass/dist/index.js');
    const groups=new Map();

    const add=(el,cfg)=>{
      if(!el||el.closest('#mobile-glass-root'))return;
      const root=el.parentElement;
      if(!root)return;
      if(!groups.has(root))groups.set(root,[]);
      groups.get(root).push({el,cfg});
      el.dataset.config=JSON.stringify(cfg);
    };

    /* Main section shells stay transparent; only cards and interactive
       overlays receive the WebGL glass treatment. This removes the large
       gray panels while preserving the smaller glass UI surfaces. */
    document.querySelectorAll('.glass-card,.command-panel,.project-modal-card').forEach(el=>{
      const darkMode=el.matches('.command-panel,.project-modal-card');
      add(el,darkMode?dark:frosted);
    });

    document.querySelectorAll('.glass-button,.glass-control').forEach(el=>{
      add(el,control);
    });

    const orbit=document.querySelector('.achievement-orbit');
    if(orbit){
      const radius=Math.min(50,Math.max(24,orbit.offsetHeight/2||32));
      add(orbit,{...dome,cornerRadius:radius,zRadius:radius});
      orbit.classList.add('liquid-dome');
    }

    /* Initialize independent glass roots concurrently. The previous
       sequential await made every mobile box wait for the box before it,
       producing visible cascading latency. */
    await Promise.all([...groups].map(async([root,items])=>{
      if(getComputedStyle(root).position==='static')root.style.position='relative';
      const elements=[...new Set(items.map(x=>x.el))];
      const instance=await LiquidGlass.init({
        root,
        glassElements:elements,
        defaults:{...frosted}
      });
      instances.push(instance);
    }));

    /* Mobile navigation deliberately stays CSS-rendered.
       A page-sized WebGL root is not used here because mobile browsers can
       resize its backing canvas independently from the visual viewport. */
    const mobileRoot=document.querySelector('#mobile-glass-root');
    if(mobileRoot) mobileRoot.classList.add('mobile-css-glass');

    window.__liquidGlassInstances=instances;
    document.documentElement.classList.remove('liquid-glass-fallback');
    document.documentElement.classList.add('liquid-glass-ready');

    if(!reduce){
      const pointer={x:0,y:0};
      let raf=0;
      addEventListener('pointermove',e=>{
        pointer.x=e.clientX/innerWidth-.5;
        pointer.y=e.clientY/innerHeight-.5;
        if(raf)return;
        raf=requestAnimationFrame(()=>{
          document.documentElement.style.setProperty('--glass-pointer-x',pointer.x.toFixed(3));
          document.documentElement.style.setProperty('--glass-pointer-y',pointer.y.toFixed(3));
          raf=0;
        });
      },{passive:true});
    }
  }catch(error){
    console.warn('LiquidGlass WebGL enhancement unavailable; CSS fallback retained.',error);
    document.documentElement.classList.add('liquid-glass-fallback');
  }
})();
