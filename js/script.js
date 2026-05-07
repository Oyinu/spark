
// ════════════════════════════════════════════
// SHARED HELPERS
// ════════════════════════════════════════════
function buildBolt(x1,y1,x2,y2,rough,depth){
  if(depth===0) return [[x1,y1],[x2,y2]];
  const mx=(x1+x2)/2+(Math.random()-.5)*rough;
  const my=(y1+y2)/2+(Math.random()-.5)*rough;
  return[...buildBolt(x1,y1,mx,my,rough*.55,depth-1),
         ...buildBolt(mx,my,x2,y2,rough*.55,depth-1).slice(1)];
}
function drawBolt(ctx,pts,alpha,width,color){
  if(!pts||pts.length<2)return;
  ctx.save();
  ctx.globalAlpha=alpha; ctx.strokeStyle=color;
  ctx.lineWidth=width; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.shadowColor=color; ctx.shadowBlur=16;
  ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]);
  ctx.stroke();
  ctx.globalAlpha=alpha*.6; ctx.strokeStyle='#ffffff';
  ctx.lineWidth=width*.28; ctx.shadowBlur=4;
  ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]);
  ctx.stroke();
  ctx.restore();
}
function rcolor(){
  const r=Math.random();
  return r<.5?'#ff8c3a':r<.8?'#ffd060':'#c0b0ff';
}

// Reusable bolt slot
class BoltSlot{
  constructor(cfg){ this.cfg=cfg||{}; this.done=true; this.frame=0; this.pts=null; this.branches=[]; this.dc=Math.floor(Math.random()*((cfg&&cfg.maxD)||220)); this.delay=(cfg&&cfg.minD||60)+Math.floor(Math.random()*((cfg&&cfg.maxD)||220)); }
  _spawn(W,H){
    const c=this.cfg; let x1,y1,x2,y2;
    const e=Math.random();
    if(e<(c.top||.55)){ x1=Math.random()*W; y1=0; x2=x1+(Math.random()-.5)*(c.sx||290); y2=(c.my||60)+Math.random()*H*(c.yf||.88); }
    else if(e<.77){ x1=0; y1=Math.random()*H*.8; x2=40+Math.random()*(c.sr||330); y2=y1+(Math.random()-.5)*210; }
    else{ x1=W; y1=Math.random()*H*.8; x2=W-40-Math.random()*(c.sr||330); y2=y1+(Math.random()-.5)*210; }
    const d=Math.hypot(x2-x1,y2-y1);
    this.pts=buildBolt(x1,y1,x2,y2,d*(c.rgh||.42),c.depth||7);
    this.branches=[];
    const bc=1+Math.floor(Math.random()*(c.mb||3));
    for(let b=0;b<bc;b++){
      const idx=Math.floor(this.pts.length*.2+Math.random()*this.pts.length*.6);
      if(!this.pts[idx])continue;
      const o=this.pts[idx]; const ang=Math.atan2(y2-y1,x2-x1)+(Math.random()-.5)*1.5;
      const len=35+Math.random()*(c.bl||110);
      this.branches.push(buildBolt(o[0],o[1],o[0]+Math.cos(ang)*len,o[1]+Math.sin(ang)*len,len*.5,5));
    }
    this.alpha=.75+Math.random()*.25; this.color=rcolor();
    this.width=(c.minW||.65)+Math.random()*(c.maxW||1.5);
    this.flashDuration=(c.ff||4)+Math.floor(Math.random()*3);
    this.frame=0; this.done=false;
    this.delay=(c.minD||60)+Math.floor(Math.random()*(c.maxD||220)); this.dc=0;
  }
  update(W,H){ if(this.done){if(++this.dc>=this.delay)this._spawn(W,H);return;} this.frame++;if(this.frame>=this.flashDuration){this.done=true;this.dc=0;} }
  draw(ctx){ if(this.done||!this.pts)return; const fa=this.frame===0?this.alpha:this.frame===1?this.alpha*.55:this.alpha*.18; drawBolt(ctx,this.pts,fa,this.width,this.color); this.branches.forEach(b=>drawBolt(ctx,b,fa*.5,this.width*.4,this.color)); }
}

// ════════════════════════════════════════════
// 1. HERO CANVAS — embers + lightning
// ════════════════════════════════════════════
(function(){
  const sec=document.querySelector('.hero');
  const cv=document.getElementById('heroCanvas');
  const cx=cv.getContext('2d');
  function rsz(){ cv.width=sec.offsetWidth; cv.height=sec.offsetHeight; }
  rsz(); window.addEventListener('resize',rsz);

  // Embers
  class Ember{
    constructor(){ this.reset(); }
    reset(){
      this.x=Math.random()*cv.width; this.y=cv.height+8;
      this.sz=Math.random()*2.1+.5; this.sp=Math.random()*1.1+.3;
      this.al=Math.random()*.55+.18; this.dr=(Math.random()-.5)*.7;
      this.life=.45+Math.random()*.55;
    }
    tick(){ this.y-=this.sp; this.x+=this.dr; this.life-=.003; if(this.life<=0||this.y<-10)this.reset(); }
    draw(){
      cx.save(); cx.globalAlpha=this.al*this.life;
      cx.fillStyle=`rgb(255,${Math.floor(88+this.life*72)},18)`;
      cx.shadowColor='rgba(255,107,26,.8)'; cx.shadowBlur=7;
      cx.beginPath(); cx.arc(this.x,this.y,this.sz,0,Math.PI*2); cx.fill(); cx.restore();
    }
  }
  const embers=[];
  for(let i=0;i<135;i++){ const e=new Ember(); e.y=Math.random()*cv.height; e.life=Math.random(); embers.push(e); }

  // Slower hero bolts
  const bolts=[];
  for(let i=0;i<18;i++){
    const b=new BoltSlot({top:.6,sx:310,my:50,yf:.9,sr:340,rgh:.44,depth:7,mb:3,bl:120,minW:.6,maxW:1.6,ff:5,minD:90,maxD:280});
    b.dc=Math.floor(Math.random()*280); bolts.push(b);
  }
  function loop(){
    cx.clearRect(0,0,cv.width,cv.height);
    embers.forEach(e=>{e.tick();e.draw();});
    bolts.forEach(b=>{b.update(cv.width,cv.height);b.draw(cx);});
    requestAnimationFrame(loop);
  }
  loop();
})();

// ════════════════════════════════════════════
// 2. GLOBAL LIGHTNING — full page, gentle
// ════════════════════════════════════════════
(function(){
  const cv=document.getElementById('globalLightningCanvas');
  const cx=cv.getContext('2d');
  function rsz(){ cv.width=window.innerWidth; cv.height=window.innerHeight; }
  rsz(); window.addEventListener('resize',rsz);

  const bolts=[];
  for(let i=0;i<20;i++){
    const b=new BoltSlot({top:.5,sx:370,my:80,yf:1,sr:420,rgh:.4,depth:7,mb:2,bl:90,minW:.35,maxW:.95,ff:4,minD:100,maxD:320});
    b.dc=Math.floor(Math.random()*320); bolts.push(b);
  }

  // bolts fire from random positions across the viewport height
  bolts.forEach(b=>{
    const orig=b._spawn.bind(b);
    b._spawn=function(W,H){
      // randomly offset y1 so bolts appear at different scroll positions
      orig(W,H);
      if(b.pts&&b.pts.length){
        const offsetY=Math.random()*H*.7;
        b.pts=b.pts.map(([x,y])=>[x,y+offsetY]);
        b.branches=b.branches.map(br=>br.map(([x,y])=>[x,y+offsetY]));
      }
    };
  });

  function loop(){
    cx.clearRect(0,0,cv.width,cv.height);
    cx.save(); cx.globalAlpha=.38;
    bolts.forEach(b=>{b.update(cv.width,cv.height);b.draw(cx);});
    cx.restore();
    requestAnimationFrame(loop);
  }
  loop();
})();

// ════════════════════════════════════════════
// 3. ORIGIN SECTION — dense lightning
// ════════════════════════════════════════════
(function(){
  const sec=document.getElementById('origin');
  const cv=document.getElementById('originCanvas');
  const cx=cv.getContext('2d');
  function rsz(){ cv.width=sec.offsetWidth; cv.height=sec.offsetHeight; }
  rsz(); window.addEventListener('resize',rsz);

  const bolts=[];
  for(let i=0;i<30;i++){
    const b=new BoltSlot({top:.55,sx:420,my:25,yf:1,sr:520,rgh:.48,depth:8,mb:4,bl:160,minW:.45,maxW:2.1,ff:5,minD:35,maxD:150});
    b.dc=Math.floor(Math.random()*150); bolts.push(b);
  }
  function loop(){
    cx.clearRect(0,0,cv.width,cv.height);
    bolts.forEach(b=>{b.update(cv.width,cv.height);b.draw(cx);});
    requestAnimationFrame(loop);
  }
  loop();
})();

// ════════════════════════════════════════════
// 4. LIGHTNING CURSOR
// ════════════════════════════════════════════
(function(){
  const cv=document.getElementById('cursorCanvas');
  const cx=cv.getContext('2d');
  function rsz(){ cv.width=window.innerWidth; cv.height=window.innerHeight; }
  rsz(); window.addEventListener('resize',rsz);

  let mx=window.innerWidth/2, my=window.innerHeight/2;
  let trail=[]; let bTimer=0; let cBolts=[];

  document.addEventListener('mousemove',e=>{ mx=e.clientX; my=e.clientY; trail.push({x:mx,y:my,life:1}); if(trail.length>20)trail.shift(); });

  class CBolt{
    constructor(ox,oy){
      const ang=Math.random()*Math.PI*2;
      const len=28+Math.random()*85;
      const ex=ox+Math.cos(ang)*len, ey=oy+Math.sin(ang)*len;
      this.pts=buildBolt(ox,oy,ex,ey,Math.hypot(ex-ox,ey-oy)*.5,5);
      this.branches=[];
      if(Math.random()<.45){
        const idx=Math.floor(this.pts.length*.35+Math.random()*this.pts.length*.4);
        if(this.pts[idx]){
          const o=this.pts[idx]; const a2=ang+(Math.random()-.5)*1.9;
          const l2=14+Math.random()*42;
          this.branches.push(buildBolt(o[0],o[1],o[0]+Math.cos(a2)*l2,o[1]+Math.sin(a2)*l2,l2*.5,4));
        }
      }
      this.alpha=.8+Math.random()*.2;
      this.color=Math.random()<.5?'#ffd060':Math.random()<.5?'#ff8c3a':'#c8b8ff';
      this.width=.55+Math.random()*.9; this.frame=0; this.maxF=4+Math.floor(Math.random()*4);
    }
    tick(){ this.frame++; }
    dead(){ return this.frame>=this.maxF; }
    draw(){
      const fa=this.frame===0?this.alpha:this.frame===1?this.alpha*.5:this.alpha*.15;
      drawBolt(cx,this.pts,fa,this.width,this.color);
      this.branches.forEach(b=>drawBolt(cx,b,fa*.4,this.width*.4,this.color));
    }
  }

  function loop(){
    cx.clearRect(0,0,cv.width,cv.height);
    // Trail
    if(trail.length>2){
      cx.save();
      for(let i=1;i<trail.length;i++){
        const t0=trail[i-1],t1=trail[i];
        const p=i/trail.length;
        cx.globalAlpha=p*.55; cx.strokeStyle='#ffd060';
        cx.lineWidth=p*1.7; cx.shadowColor='#ffd060'; cx.shadowBlur=8;
        cx.beginPath(); cx.moveTo(t0.x,t0.y); cx.lineTo(t1.x,t1.y); cx.stroke();
      }
      cx.restore();
    }
    // Cursor glow
    cx.save();
    const g=cx.createRadialGradient(mx,my,0,mx,my,13);
    g.addColorStop(0,'rgba(255,225,75,.95)'); g.addColorStop(.4,'rgba(255,140,40,.55)'); g.addColorStop(1,'transparent');
    cx.fillStyle=g; cx.beginPath(); cx.arc(mx,my,13,0,Math.PI*2); cx.fill();
    cx.fillStyle='#ffffff'; cx.globalAlpha=.9; cx.shadowColor='#ffffff'; cx.shadowBlur=7;
    cx.beginPath(); cx.arc(mx,my,2.2,0,Math.PI*2); cx.fill(); cx.restore();
    // Spawn bolts every 9 frames (slower)
    bTimer++;
    if(bTimer>=9){ bTimer=0; if(Math.random()<.65) cBolts.push(new CBolt(mx,my)); }
    cBolts=cBolts.filter(b=>!b.dead());
    cBolts.forEach(b=>{b.tick();b.draw();});
    // Fade trail
    trail.forEach(t=>{t.life-=.065;}); trail=trail.filter(t=>t.life>0);
    requestAnimationFrame(loop);
  }
  loop();
})();

// ════════════════════════════════════════════
// 5. SCROLL ANIMATIONS
// ════════════════════════════════════════════
const obs=new IntersectionObserver(entries=>{
  entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('visible');});
},{threshold:.15});
document.querySelectorAll('.fade-in,.timeline-item').forEach(el=>obs.observe(el));
document.querySelectorAll('.timeline-item').forEach((el,i)=>{ el.style.transitionDelay=`${i*.12}s`; });


(function () {
  const audio    = document.getElementById('themeAudio');
  const btn      = document.getElementById('audioPlayBtn');
  const fill     = document.getElementById('audioFill');
  const timeEl   = document.getElementById('audioTime');
  const bars     = document.getElementById('audioBars');
  const iconPlay = btn.querySelector('.audio-icon-play');
  const iconPause= btn.querySelector('.audio-icon-pause');
  const bar      = btn.closest('.hero-audio-player').querySelector('.audio-progress-bar');

  function fmt(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return m + ':' + sec;
  }

  btn.addEventListener('click', () => {
    if (audio.paused) {
      audio.play();
      iconPlay.style.display  = 'none';
      iconPause.style.display = 'block';
      bars.classList.add('playing');
    } else {
      audio.pause();
      iconPlay.style.display  = 'block';
      iconPause.style.display = 'none';
      bars.classList.remove('playing');
    }
  });

  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    fill.style.width = pct + '%';
    timeEl.textContent = fmt(audio.currentTime);
  });

  audio.addEventListener('ended', () => {
    iconPlay.style.display  = 'block';
    iconPause.style.display = 'none';
    bars.classList.remove('playing');
    fill.style.width = '0%';
    timeEl.textContent = '0:00';
  });

  // Click on progress bar to seek
  bar.addEventListener('click', (e) => {
    if (!audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const pct  = (e.clientX - rect.left) / rect.width;
    audio.currentTime = pct * audio.duration;
  });
})();

