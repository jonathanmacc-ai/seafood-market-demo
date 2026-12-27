// PostOfficeCam V2_PostOfficeCam_20261227_1250 · pinned web runtime
// PostOfficeCam · time-based XYZ through keys. Coordinates are plain {x,y,z}.
// Units are world units and seconds. Pass null for an endpoint without a neighbour.
export function flowPoint(prev,a,b,next,before,span,after,t,left,right,bounds=null) {
  const axes=['x','y','z'], width=.32, k=width/2;
  const delta=axes.map(axis=>b[axis]-a[axis]);
  // A shared *vector* in units/second keeps perpendicular moves connected.
  // The harmonic mean favours the slower leg. A near U-turn fades to rest.
  function join(p,q,r,dt0,dt1) {
    const zero=[0,0,0];
    if(!(dt0>1e-8&&dt1>1e-8))return zero;
    const u=axes.map(axis=>q[axis]-p[axis]),v=axes.map(axis=>r[axis]-q[axis]);
    const l=Math.hypot(...u),m=Math.hypot(...v);
    if(Math.min(l,m)<1e-8)return zero;
    const speed=Math.min(2/(dt0/l+dt1/m),1.35*Math.min(l/dt0,m/dt1));
    const tangent=u.map((x,i)=>.5*speed*(x/l+v[i]/m));
    // Both adjacent virtual control points must fit within the camera limits.
    // Limit the same tangent on both sides, never clip a frame in mid-flight.
    if(bounds)axes.forEach((axis,i)=>{
      const range=bounds[axis],z=q[axis];
      if(!range||z<range[0]||z>range[1])return;
      const lo=Math.max((range[0]-z)/(k*dt1),(z-range[1])/(k*dt0));
      const hi=Math.min((range[1]-z)/(k*dt1),(z-range[0])/(k*dt0));
      tangent[i]=Math.max(lo,Math.min(hi,tangent[i]));
    });
    return tangent;
  }
  const first=prev?join(prev,a,b,before,span).map(n=>n*span):delta.map(n=>n*left);
  const last=next?join(a,b,next,span,after).map(n=>n*span):delta.map(n=>n*right);
  // Integrate a smoothstep velocity ramp into and out of a steady cruise.
  // Speed and acceleration match at both joins, including unequal key times.
  function area(x) {
    const s=x/width;
    return s>=1?x-k:width*s*s*s*(1-.5*s);
  }
  const h=area(t),j=t<=1-width?0:t+area(1-t)-(1-k);
  const cruise=(h-j)/(1-width);
  const point={};
  axes.forEach((axis,i)=>{
    point[axis]=a[axis]+cruise*delta[i]+(t-h-k*cruise)*first[i]+(j-k*cruise)*last[i];
  });
  // The curve lies inside the hull of its four control points.
  const top=Math.max(a.y,b.y,a.y+k*first[1],b.y-k*last[1]);
  return {point,top};
}

// The optional crane lift must introduce neither velocity nor acceleration at a key.
export function flowLift(t,horizontal,headroom) {
  return Math.min(.48,.24*horizontal,Math.max(0,headroom))*(4*t*(1-t))**3;
}

// Stable actor IDs share the timeline's flags. Never mutate a saved shot.
export function setActorVisibility(flags, actors, ids, visible) {
  const requested = new Set(ids);
  let next = flags;
  for (const {id} of actors) {
    if (!requested.has(id) || !flags[id]?.off === visible) continue;
    if (next === flags) next = {...flags};
    const state = {...flags[id]};
    if (visible) delete state.off;
    else state.off = true;
    if (Object.keys(state).length) next[id] = state;
    else delete next[id];
  }
  return next;
}

// One host commit per click, including Show all / Hide all. The host supplies
// the trigger and a collapsible region, and calls sync on load/undo/track edits.
export function mountActorVisibility({trigger, panel, actors, change}) {
  const doc = panel.ownerDocument;
  const ids = actors.map(a => a.id);
  const button = (label, fn) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = fn;
    panel.append(b);
    return b;
  };
  const eye = on => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" width="18" height="18" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>' +
    (on ? '' : '<path d="M3 3l18 18"/>') + '</svg>';
  panel.replaceChildren();
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', '人物顯示');
  trigger.setAttribute('aria-controls', panel.id);
  function expand(open) {
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
  }
  expand(false);
  trigger.onclick = () => expand(panel.hidden);
  const count = doc.createElement('span');
  count.setAttribute('aria-live', 'polite');
  trigger.innerHTML = eye(true);
  trigger.append('人物顯示', count);
  const rows = actors.map(({id, name}) => {
    const b = button(name, () => change([id], b.getAttribute('aria-checked') !== 'true'));
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-label', name);
    const icon = doc.createElement('span');
    b.prepend(icon);
    return {id, b, icon, name};
  });
  const show = button('全部顯示', () => change(ids, true));
  const hide = button('全部隱藏', () => change(ids, false));
  const close = button('完成', () => { expand(false); trigger.focus(); });
  close.className = 'pocDone';
  return function sync(flags, busy = false) {
    let n = 0;
    for (const {id, b, icon, name} of rows) {
      const on = !flags[id]?.off;
      if (on) n++;
      if (b.getAttribute('aria-checked') !== String(on)) {
        b.setAttribute('aria-checked', String(on));
        b.title = (on ? '隱藏 ' : '顯示 ') + name;
        icon.innerHTML = eye(on);
      }
      b.disabled = busy;
    }
    count.textContent = n + '/' + ids.length;
    trigger.disabled = !ids.length;
    show.disabled = busy || n === ids.length;
    hide.disabled = busy || !n;
  };
}

// PostOfficeCam. Store the ratio name, never a device-dependent resolution.
export const frameFormats = Object.freeze(['16:9','9:16','4:3','3:4','1:1','4:5','3:2','2:3','21:9','2.39:1']);
export function safeAspect(value) {
  return frameFormats.includes(value) ? value : frameFormats[0];
}
export function frameSize(value, maxWidth, maxHeight=maxWidth, even=true) {
  if (![maxWidth,maxHeight].every(n=>Number.isFinite(n)&&n>=2)) throw new RangeError('Invalid frame bounds');
  let [a,b] = safeAspect(value).split(':').map(Number);
  if (a===2.39) {a=239;b=100}
  if (a===21) {a=7;b=3}
  const ratio=a/b, k=Math.min(maxWidth/a,maxHeight/b);
  // Use exact even multiples for common formats. Approximate scope to the
  // nearest two pixels when the exact multiple would waste resolution.
  const scale=2*Math.floor(k/2);
  if (even && scale>0 && scale>=.94*k) return {width:a*scale,height:b*scale,ratio};
  const fit=(size,bound)=>even ? 2*Math.max(1,Math.min(Math.floor(bound/2),Math.round(size/2))) : size;
  return {width:fit(k*a,maxWidth),height:fit(k*b,maxHeight),ratio};
}
// Return a silent synchroniser for undo, shot preview, load and busy states.
export function mountAspectRatio({select, change, value}) {
  const doc=select.ownerDocument;
  select.setAttribute('aria-label','畫幅比例');
  select.replaceChildren(...frameFormats.map(id=>{
    const option=doc.createElement('option');
    option.value=id; option.textContent=id;
    return option;
  }));
  const sync=(ratio,busy=false)=>{
    select.value=safeAspect(ratio);
    select.disabled=!!busy;
  };
  sync(value);
  select.onchange=()=>{if(!select.disabled) change(safeAspect(select.value))};
  return sync;
}

// PostOfficeCam. Y up, metres, seconds. Pan zero points toward -Z.
// Take a detached snapshot of the live player view, never a shot or draft.
export function cameraOrigin(actor, view, {pan=0, tilt=-.12, height=1.4, range=4, radius=12}={}) {
  const {x,y,z}=actor;
  if (![x,y,z].every(Number.isFinite)) throw RangeError('Invalid player position');
  const usable=view && ['x','y','z','pan','tilt','mm'].every(k=>Number.isFinite(view[k])) &&
    view.mm>0 && Math.hypot(x-view.x,y-view.y,z-view.z)<=radius;
  const lens=usable ? {...view} : {
    x:x-range*Math.sin(pan)*Math.cos(tilt), y:y+height-range*Math.sin(tilt),
    z:z+range*Math.cos(pan)*Math.cos(tilt), pan, tilt, bank:0, mm:24, focus:range, f:2.8
  };
  return {actor:{...actor},camera:lens};
}

// Inputs are normalised right, forward and lift. Stop on release, even when
// a touch is cancelled. Keep the acceleration clock outside saved poses.
export function aerialStep(pose, input, seconds, {speed=8, boost=2.5, bounds={}, floorAt}={}) {
  const {right=0,forward=0,lift=0,fast=false,held=0}=input;
  if (![right,forward,lift,seconds,held].every(Number.isFinite)) throw RangeError('Invalid flight input');
  const mag=Math.hypot(right,forward,lift);
  if (mag<.065 || seconds<=0) return {pose,held:0};
  const dt=Math.min(seconds,.1), age=Math.max(0,held);
  const ramp=t=>t-.22*(1-Math.exp(-t/.22));
  const step=(ramp(age+dt)-ramp(age))*speed*(fast?boost:1)/Math.max(1,mag);
  const c=Math.cos(pose.pan),s=Math.sin(pose.pan);
  function limit(k,value) {
    const [lo,hi]=bounds[k]||[-Infinity,Infinity];
    return Math.max(lo,Math.min(hi,value));
  }
  const x=limit('x',pose.x+step*(right*c+forward*s));
  const z=limit('z',pose.z+step*(right*s-forward*c));
  const y=limit('y',Math.max(pose.y+lift*step,floorAt?.(x,z)??-Infinity));
  return {pose:{...pose,x,y,z},held:age+dt};
}

// One camera header, flight panel and transport bar per document.
// Hosts supply the stage, timeline and their own advanced tools.
export const cameraUI=Object.freeze({
  top:`<div id="pTop" class="pocBar" role="group" aria-label="PostOfficeCam">
    <b><i></i>PostOfficeCam</b><button id="pDrone" aria-pressed="false" title="環繞、曲線及手持感">運鏡</button>
    <select id="pRatio" aria-label="畫幅比例"></select><button id="pPng">截圖</button>
    <button id="pFull" aria-label="切換取景窗大小">⛶</button><button id="pExit">返回行路</button>
  </div>`,
  air:`<div id="pAir" class="pocBar" role="group" aria-label="機位操作" hidden>
    <span id="pHeight"></span><button id="pHome">回原位</button><button id="pLook">望主角</button><button id="pDownView">俯拍</button>
  </div>`,
  bar:`<div id="pBar" class="pocBar" role="group" aria-label="剪接">
    <button id="pStart" aria-label="回到片頭">│◀</button><button id="pPlay" aria-label="預覽或暫停">▶</button>
    <span id="pTC">00:00</span><button id="pKey">◇ 加幀</button><button id="pScene">分鏡板</button><button id="pSave">儲存</button>
    <button id="pUndo" aria-label="復原">↶</button><button id="pRedo" aria-label="重做">↷</button>
    <span id="pExtra"></span>
  </div>`,
  deck:`  <div id="pTracks"><div class="pNames"><span>鏡頭</span><span>焦點</span><span>主角</span><span>燈光</span></div>
   <div id="pGrid"><div id="pRange"></div><div id="pMarks"></div><div id="pLine"></div></div>
  </div>
  <div class="pLine" id="pMenu">
   <button id="pMovie" class="pRed">匯出影片</button>
   <button id="pEye"></button><button id="pActor" aria-label="加入角色事件">＋ 事件</button><button id="pSpawn">放置角色</button><button id="pLock">鎖人</button><button id="pFX">燈光</button>
   <label>總長 <input id="pSec" type="number" min="1" max="120" step="1" value="6"> 秒</label><button id="pIn">IN</button><button id="pOut">OUT</button><button id="pClear">全段</button><span id="pStatus"></span>
   <button id="pAdvanced" aria-expanded="false">進階</button>
  </div>`,
  style:`
#studio #pSpawnList:not([hidden]){position:absolute;left:50%;bottom:14%;transform:translateX(-50%);z-index:1000;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:14px;width:min(300px,85%);max-height:65%;overflow:auto;background:#102424f7;border:1px solid #638980;border-radius:14px;pointer-events:auto}
#studio #pSpawnList strong{width:100%;color:#ffdc86;font:600 15px system-ui}
#studio #pSpawnList button{flex:auto;font:600 15px system-ui;color:#fff;background:#254443;border:1px solid #49716f;padding:10px;border-radius:8px}
#studio #pMotion{position:absolute;right:8px;top:calc(54px + env(safe-area-inset-top));width:min(318px,95%);max-height:calc(100% - 72px - env(safe-area-inset-top));padding:12px;border:1px solid #56817b;border-radius:14px;background:#0b2021f7;color:#f2f8f6;font:14px system-ui;box-shadow:0 8px 32px #0006;overflow:auto;touch-action:pan-y;z-index:999;pointer-events:auto;box-sizing:border-box}
#studio #pMotion[hidden]{display:none!important}
#studio #pMotion>div{display:flex;align-items:center;gap:8px;justify-content:space-between;margin:4px 0 8px}
#studio #pMotion strong{flex:1;color:#ffdd90}
#studio #pMotion small{display:block;color:#acd7ce;line-height:1.5}
#studio #pMotion>label{display:grid;grid-template-columns:64px 1fr 52px;gap:5px;align-items:center;height:42px;margin:0}
#studio #pMotion output{text-align:right;font:13px monospace;color:#ffdb89}
#studio #pMotion input{width:100%;min-width:0;accent-color:#ffc966;touch-action:none;margin:0;padding:0;height:30px}
#studio #pMotion input[type=checkbox]{width:18px;height:18px;vertical-align:middle;margin-right:5px}
#studio #pMotion button{font:600 14px system-ui;min-height:34px;background:#284646;color:#f1ffff;border:1px solid #42736f;padding:4px 8px;border-radius:7px;margin:0}
#studio #pMotion #pMotionDone{background:#ffdc86;color:#122729}
#studio #pMotion :disabled{opacity:.42}

#studio #pEventRows{position:absolute;top:51px;z-index:15;left:50%;transform:translateX(-50%);max-width:98%;width:290px;max-height:24%;overflow:auto;touch-action:pan-y;pointer-events:auto}
#studio #pEventRows[hidden]{display:none!important}
#studio #pEventRows div{display:flex;gap:3px;margin-bottom:3px}
#studio #pEventRows :is(button,select){font:600 13px system-ui;border:1px solid #486666;background:#193637ef;color:#fff;border-radius:6px;padding:6px;min-height:34px}
#studio #pEventRows button{flex:1;background:linear-gradient(90deg,#193637ed var(--from),#29635f var(--from) var(--to),#193637ed var(--to))}
#studio:has(#pAir:not([hidden])) #pEventRows{top:96px}
#studio .pNames [role=button]{cursor:pointer}
#studio .pNames [aria-pressed=true]{color:#ffda85}
#studio:has(#pEventTracks:not([hidden])) #pInfo{top:auto;bottom:6px;left:50%;transform:translateX(-50%);white-space:nowrap}
body:has(#pEventTracks:not([hidden])) #shotNote{top:auto;bottom:34%;max-width:89vw;white-space:normal}
#studio #pEventTracks{position:absolute;z-index:15;left:50%;top:6px;transform:translateX(-50%);max-width:99%;width:max-content;gap:4px;padding:4px;border-radius:10px;background:#102426f5;pointer-events:auto}
#studio:has(#pAir:not([hidden])) #pEventTracks{top:51px}
#studio #pEventTracks :is(button,select),#studio #pMenu #pShutter{min-height:34px;font:600 14px system-ui;padding:4px 7px;border:1px solid #456062;background:#233c3e;color:white;border-radius:7px}
#studio #pEventTracks [hidden]{display:none!important}
#studio #pEventTracks button[aria-pressed=true]{color:#142526;background:#ffd878}
#studio #pEventTracks #pTake{background:#ae3838}
#studio #pEventTracks :disabled{opacity:.52}
#studio #pEventTracks #pCast{max-width:88px}
@media(max-width:440px){#studio #pEventTracks :is(button,select){font-size:13px;padding:3px 5px}}

#studio .pocBar{box-sizing:border-box;display:flex;align-items:center;flex:none;gap:6px;padding:5px 9px;white-space:nowrap;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;background:#112426;color:#f2f6ef;font:14px system-ui,sans-serif}
#studio .pocBar[hidden],#studio .pocBar::-webkit-scrollbar{display:none!important}
#studio .pocBar :is(button,select){box-sizing:border-box;border:1px solid #ffffff18;border-radius:7px;background:#223a3b;color:#f5f4ec;font:600 14px system-ui;min-height:36px;min-width:35px;padding:5px 9px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;flex:none;touch-action:manipulation;cursor:pointer}
#studio .pocBar button:disabled{opacity:.38}
#studio #pTop{justify-content:space-between;background:#112224}
#studio #pTop b{letter-spacing:-.35px;font-size:14px;margin-right:auto;display:flex;align-items:center;gap:6px}
#studio #pTop i{width:12px;height:12px;background:#ffd878;border-radius:50%;box-shadow:inset 0 0 0 3px #e7ae4b}
#studio #pTop #pDrone{border-color:#87cdc0;color:#a1e3d3}
#studio #pTop #pDrone[aria-pressed=true]{background:#94e5d1;color:#0e332f}
#studio #pTop #pRatio{color:#ffdd90;border-color:#e8c77b;appearance:none;padding:4px 21px 4px 7px;background:linear-gradient(45deg,transparent 50%,#ffdd90 50%) right 10px center/5px 5px no-repeat,linear-gradient(135deg,#ffdd90 50%,transparent 50%) right 5px center/5px 5px no-repeat,#223a3b}
#studio #pAir{position:absolute;z-index:5;top:7px;left:50%;transform:translateX(-50%);width:max-content;max-width:99%;gap:4px;padding:4px;background:#0d2021ea;border-radius:10px}
#pHeight{font:600 12px system-ui;color:#a1e3d3;padding:0 5px;font-variant-numeric:tabular-nums}
#studio #pBar #pTC{font:600 13px ui-monospace,monospace;min-width:52px;text-align:center;letter-spacing:.03em;color:#ffe098}
#studio #pBar :is(#pPlay,#pKey){background:#ffd878;color:#132322}
#pExtra{display:contents}
#pTracks{height:104px;display:flex;gap:8px;padding:4px 16px 4px 10px;background:#0b191b;align-items:stretch}
.pNames{display:grid;grid-template-rows:repeat(4,1fr);font-size:11px;align-items:center;color:#a9c4be}
#pGrid{flex:1;position:relative;touch-action:none;background:repeating-linear-gradient(to bottom,transparent 0 calc(25% - 1px),#759d9d36 calc(25% - 1px) 25%),linear-gradient(90deg,#d1f3f225 1px,transparent 1px) 0 0 / var(--sep) 100%}
#pLine{position:absolute;width:2px;top:-3px;bottom:-2px;background:white;box-shadow:0 0 3px #0009;pointer-events:none}
#pLine:before{content:'';position:absolute;top:0;left:-4px;border:5px solid transparent;border-top:7px solid white}
#pRange{position:absolute;top:0;bottom:0;background:#d8e9d907;border-inline:1px solid #e4bf6c}
#pMarks i{position:absolute;border:2px solid #142321;transform:translate(-50%,-50%) rotate(45deg);width:14px;height:14px;background:var(--tone);border-radius:3px}
#pMarks i:after{content:'';position:absolute;inset:-6px}
#pMarks i.event{height:20%;transform:translate(0,-50%);border-radius:5px}
#pMarks i.sel{outline:2px solid white;z-index:1}
#pMenu{border-top:1px solid #334749}
#pStatus{font-size:11px;color:#a2c8bf}
#pSec{width:65px}
#studio #pTracks,#studio #pMenu{flex:none;box-sizing:border-box}
#studio #pTracks{font-family:system-ui,sans-serif}
#studio #pMenu{display:flex;position:relative;white-space:nowrap;align-items:center;gap:6px;padding:5px 8px;overflow:auto;scrollbar-width:none;touch-action:pan-x;background:#112426;color:#f5f4ec;font:13px system-ui}
#studio #pMenu::-webkit-scrollbar{display:none}
#studio #pMenu :is(button,input){box-sizing:border-box;background:#223a3b;border:1px solid #ffffff18;color:#f5f4ec;font:600 13px system-ui;border-radius:7px;min-height:34px;min-width:34px;padding:4px 8px;white-space:nowrap;display:inline-flex;gap:5px;align-items:center;justify-content:center;flex:none;cursor:pointer;touch-action:manipulation}
#studio #pMenu #pMovie{background:#b03b34}
#studio #pMenu #pAdvanced{position:sticky;right:0;margin-left:auto;background:#254449;color:#ffdd90;box-shadow:-9px 0 2px #112426}
#studio #pMenu button[aria-expanded=true],#studio #pMenu button[aria-pressed=true],#studio #pMenu button.sel{background:#ffd878;color:#132322}
#studio #pMenu label{display:inline-flex;align-items:center;gap:4px}
#studio.big #pMenu{display:none!important}
#studio.big #pTracks{height:56px}
@media(max-height:540px){#pTracks{height:64px}#studio.big #pTracks{height:46px}#studio #pMenu{padding-block:2px}#studio #pMenu :is(button,input){min-height:30px}}

@media(max-width:500px){
 #studio #pTop b{font-size:0;gap:0;margin-right:0}
 #studio .pocBar{padding:4px 6px;gap:4px}
 #studio #pBar{gap:3px;padding-inline:4px}
 #studio #pMenu{gap:4px;padding-inline:5px}
 #studio #pMenu button{padding-inline:6px}
 #studio .pocBar :is(button,select){padding:4px 7px}
}
@media(max-width:360px){
 #studio #pTop b{display:none}
 #studio .pocBar :is(button,select){padding:4px 5px;font-size:13px}
}
@media(max-height:500px){
 #studio .pocBar{padding-block:2px}
 #studio .pocBar :is(button,select){min-height:31px}
}
`
});

// Still-only pass on an sRGB ImageData copy. Three luminance rows keep
// the neighbours unmodified without allocating a second full-size image.
export function enhanceStill({width:w,height:h,data}) {
  if (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w<1 || h<1 ||
      !(data instanceof Uint8ClampedArray) || data.length!==4*w*h)
    throw new TypeError('Expected 8-bit RGBA image data');
  let above=new Float32Array(w), row=new Float32Array(w), below=new Float32Array(w);
  function read(y,dst) {
    for(let x=0,i=y*w*4;x<w;x++,i+=4)
      dst[x]=(54*data[i]+183*data[i+1]+19*data[i+2])/256;
  }
  read(0,row);
  above.set(row);
  for(let y=0;y<h;y++){
    if(y+1<h) read(y+1,below);
    else below.set(row);
    for(let x=0,i=y*w*4;x<w;x++,i+=4){
      if(!data[i+3]) continue;
      const l=row[x], t=l/255;
      const local=(above[x]+below[x]+row[x?x-1:x]+row[x+1<w?x+1:x])*.25;
      const diff=l-local;
      // Lift deep shadows and roll off bright surfaces. Limit detail on
      // high-contrast silhouettes, lettering and specular edges.
      const detail=.65*diff/(1+diff*diff/324);
      const tone=4*t*(1-t)*(12-18*t);
      const gain=.052*4*t*(1-t);
      for(let c=i;c<i+3;c++) data[c]+=tone+detail+(data[c]-l)*gain;
    }
    const spare=above;above=row;row=below;below=spare;
  }
}

// File-only Web Share keeps the system's image actions available. There is no
// browser API for selecting a Photos destination on the user's behalf.
export function photoDestination(nav, FileType=File){
  const make=(blob,name)=>new FileType([blob],name,{type:'image/png'});
  const accepts=file=>{try{return !!nav.canShare?.({files:[file]})}catch{return false}};
  if(typeof nav.share!=='function'||!accepts(make(new Uint8Array([0]),'photo.png')))return null;
  let busy=false;
  return async function send(canvas,name){
    if(busy)return 'busy';
    busy=true;
    try{
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)return 'failed';
      const file=make(blob,name);
      if(!accepts(file))return 'unsupported';
      const share=async()=>{
        try{await nav.share({files:[file]});return 'shared'}
        catch(error){return error.name==='AbortError'?'cancelled':error.name==='NotAllowedError'?'retry':'failed'}
      };
      const result=await share();
      // The OS can expire the tap during a slow render. Retry the exact PNG.
      return result==='retry'?share:result;
    }catch{return 'failed'}
    finally{busy=false}
  };
}

// Session optics are deliberately independent from transforms and saved reels.
export function cameraPreferences(lens,aspect,shutter=60,dof=false){
 const value=(x,fallback)=>Number.isFinite(x)&&x>0?x:fallback;
 return {mm:value(lens.mm,24),f:value(lens.f??lens.aperture,2.8),focus:value(lens.focus,0),aspect,shutter:value(shutter,60),dof:!!dof}
}
export function eventCast(actors,chosen){
 return actors.length===1?actors[0]:actors.find(p=>String(p.id)===chosen)
}
export function mountEventTracks({stage,actors,select,record,clips,changeShutter,events,assign,jump}){
 const el=id=>document.getElementById(id),trigger=el('pActor');
 const strip=document.createElement('div');
 strip.id='pEventTracks';strip.hidden=true;strip.className='pocBar';
 strip.innerHTML='<select id="pCast" aria-label="選擇角色"></select><button id="pPerson">人物軌</button><button id="pMachine">鏡頭軌</button><button id="pTake">● 錄製</button><button id="pClipsBtn">片段</button><button id="pHideTracks" aria-label="收起軌道選擇">×</button>';
 const lanes=document.createElement('div');lanes.id='pEventRows';lanes.hidden=true;
 stage.append(strip,lanes);
 const names=document.querySelectorAll('#pTracks .pNames span');
 for(const index of [0,2]){
  const label=names[index];label.role='button';label.tabIndex=0;
  label.onclick=()=>{
   if(state.busy||state.recording)return;
   if(!index){select(null);show(false);return}
   show();if(!human.disabled)human.click()
  };
  label.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();label.click()}}
 }
 let rowKey='';
 function renderRows(people,frozen){
  const rows=events(),key=JSON.stringify([people.map(p=>p.id),rows,frozen]);
  if(rowKey===key)return;
  rowKey=key;lanes.replaceChildren();lanes.hidden=!rows.length||frozen;
  if(lanes.hidden)return;
  rows.forEach(({id,actor,start,end,total},i)=>{
   const line=document.createElement('div'),btn=document.createElement('button');
   btn.textContent='事件 '+(i+1)+'　'+start.toFixed(1)+' – '+end.toFixed(1)+' s';
   btn.style.setProperty('--from',100*start/total+'%');btn.style.setProperty('--to',100*end/total+'%');
   btn.onclick=()=>{selected=actor;jump(id);select(people.find(p=>p.id===actor))};line.append(btn);
   if(people.length>1&&assign){
    const role=document.createElement('select');role.setAttribute('aria-label','事件 '+(i+1)+' 角色');
    for(const p of people)role.add(new Option(p.name,p.id));role.value=actor;
    role.onchange=()=>{const who=role.value;role.value=actor;assign(id,who);sync()};line.append(role)
   }
   lanes.append(line)
  })
 }
 const choose=el('pCast'),human=el('pPerson'),machine=el('pMachine'),take=el('pTake'),edit=el('pClipsBtn'),close=el('pHideTracks');
 const shutter=document.createElement('select');shutter.id='pShutter';shutter.setAttribute('aria-label','快門');
 for(const n of [24,30,48,50,60,100,120,125,250,500,1000])shutter.add(new Option('快門 1/'+n,n));
 shutter.value='60';shutter.onchange=()=>changeShutter(+shutter.value);el('pLock').after(shutter);
 let state={},selected='',list='';
 function sync(next=state){
  state=next;
  const {active,busy,recording,locked,shutterSpeed}=state;
  if(shutterSpeed&&+shutter.value!==shutterSpeed)shutter.value=String(shutterSpeed);
  shutter.disabled=!!busy||!!recording;
  names[0].setAttribute('aria-pressed',String(active==null));names[2].setAttribute('aria-pressed',String(active!=null));
  if(strip.hidden)return;
  const people=actors(),sig=JSON.stringify(people.map(p=>[p.id,p.name]));
  renderRows(people,!!(busy||recording||locked));
  if(list!==sig){
   list=sig;choose.replaceChildren(new Option('揀角色',''));
   for(const p of people)choose.add(new Option(p.name,p.id));
   choose.hidden=people.length<2
  }
  if(active!=null)selected=String(active);
  const who=eventCast(people,selected);
  if(choose.value!==String(who?.id??''))choose.value=String(who?.id??'');
  const stop=!!recording;
  for(const b of [choose,edit,close,machine,human])b.disabled=!!busy||stop;
  human.disabled||=!who||!!locked;
  machine.disabled||=!who&&active==null;
  human.setAttribute('aria-pressed',String(active!=null));machine.setAttribute('aria-pressed',String(active==null));
  take.hidden=active==null&&!stop;take.disabled=!stop&&(!!busy||!!locked);
  const label=recording||'● 錄製';if(take.textContent!==label)take.textContent=label
 }
 function show(visible=true){strip.hidden=!visible;if(!visible){lanes.hidden=true;rowKey=''}trigger.setAttribute('aria-expanded',String(visible));sync()}
 trigger.onclick=()=>{
  if(state.recording)return record();
  if(state.busy)return;
  if(state.active!=null)select(null);
  selected='';show()
 };
 choose.onchange=()=>{selected=choose.value;if(state.active!=null)select(null);sync()};
 human.onclick=()=>{const p=eventCast(actors(),choose.value);if(p&&state.active!==p.id)select(p)};
 machine.onclick=()=>select(null);take.onclick=record;
 edit.onclick=()=>{show(false);clips()};close.onclick=()=>{if(state.active!=null)select(null);show(false)};
 for(const type of ['pointerdown','touchstart','wheel'])for(const panel of [strip,lanes])panel.addEventListener(type,e=>e.stopPropagation());
 return {sync,show}
}

// Resolve independently per actor. Sample the returned clip at clamped time.
export function heldEvent(list,time,actor){
 let first,previous,earliest=Infinity,last=-Infinity;
 for(const clip of list){
  if(actor!=null&&clip.actor!==actor)continue;
  const start=clip.start??clip.at;
  if(start<earliest){earliest=start;first=clip}
  if(start<=time+1e-7&&start>last){last=start;previous=clip}
 }
 return previous??first
}
// One timeline may use seconds, another integer frames. Move a whole selection
// by one delta, comparing both edges to stationary marks in screen pixels.
export function snapTime(raw,targets,unit,offsets=[0],fallback=raw){
 let best=8*unit,value=fallback;
 for(const offset of offsets)for(const target of targets){
  if(!Number.isFinite(target))continue;
  const distance=Math.abs(raw+offset-target);
  if(distance<=best){best=distance;value=target-offset}
 }
 return value
}

// Units are metres, radians and timeline seconds. Never write a rendered offset
// into a keyframe. The same timestamp gives the same pose during export.
export function shotMotion(input={}){
 const n=(k,def,lo,hi)=>Number.isFinite(input[k])?Math.min(hi,Math.max(lo,input[k])):def;
 const target=input.target;
 return {target:target&&[target.x,target.y,target.z].every(Number.isFinite)?{x:target.x,y:target.y,z:target.z}:null,
  arc:n('arc',0,-360,360),bend:n('bend',0,-100,100),on:!!input.on,link:input.link!==false,
  speed:n('speed',1,.1,4),x:n('x',.25,0,2),y:n('y',.25,0,2)}
}
export function moveShot(base,opts,time,total,keys=[]){
 const p={...base};
 if(!opts)return p;
 const rad=Math.PI/180,t=Math.max(0,Math.min(1,time/Math.max(total,1e-6)));
 if(opts.bend&&keys.length>1){
  const i=keys.findIndex(k=>k.at>time);
  if(i>0){
   const a=keys[i-1],b=keys[i],start=a.at+(a.wait||0);
   if(time>start&&b.at>start){
    const u=(time-start)/(b.at-start),s=u*u*(3-2*u);
    const h=4*s*(1-s)*opts.bend/100;
    p.x-=(b.z-a.z)*h;p.z+=(b.x-a.x)*h
   }
  }
 }
 if(opts.target){
  const c=opts.target,dx=p.x-c.x,dz=p.z-c.z;
  const a=opts.arc*rad*t,cs=Math.cos(a),sn=Math.sin(a);
  p.x=c.x+dx*cs+dz*sn;p.z=c.z+dz*cs-dx*sn;
  const r=Math.hypot(dx,dz);
  if(r>1e-6)p.pan=Math.atan2(c.x-p.x,p.z-c.z);
  if(r>1e-6||Math.abs(c.y-p.y)>1e-6)p.tilt=Math.atan2(c.y-p.y,r)
 }
 if(opts.on){
  const w=2*Math.PI*time*opts.speed;
  const noise=(w,phase)=>.52*Math.sin(.69*w+phase)+.29*Math.sin(1.63*w+2*phase)+.13*Math.sin(3.11*w)+.06*Math.sin(5.29*w+phase);
  p.pan+=noise(w,.3)*rad*opts.x;p.tilt+=noise(.93*w,2.1)*rad*opts.y
 }
 return p
}
export function pickShotPoint(T,scene,cam,exclude){
 cam.updateMatrixWorld(true);
 const ray=new T.Raycaster(),meshes=[];
 ray.setFromCamera({x:0,y:0},cam);ray.near=.12;ray.far=Math.min(cam.far,400);
 scene.traverseVisible(m=>{if(m.isMesh&&m!==exclude&&!m.material?.transparent&&m.material?.visible!==false)meshes.push(m)});
 const hit=ray.intersectObjects(meshes,false)[0];
 return hit?{x:hit.point.x,y:hit.point.y,z:hit.point.z}:null
}
export function mountShotMotion({read,write,pick,prepare,notify}){
 const el=id=>document.getElementById('p'+id),button=el('Drone'),panel=document.createElement('div');
 panel.id='pMotion';panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label','運鏡設定');
 panel.innerHTML='<div><strong>運鏡</strong><button id="pMotionReset">重設運鏡</button><button id="pMotionDone">完成</button></div><div><button id="pPick">鎖定畫面中心</button><button id="pUnlock">解除目標</button></div><small id="pMotionHint"></small>';
 function slider(key,label,min,max,step,suffix){
  const row=document.createElement('label');
  row.innerHTML='<span>'+label+'</span><input type="range" aria-label="'+label+'" id="pM'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"><output></output>';
  const input=row.querySelector('input');input.dataset.suffix=suffix;
  input.oninput=()=>update(key,Number(input.value),drag!==key);
  input.onchange=input.onpointercancel=()=>drag=null;
  panel.append(row)
 }
 slider('arc','環繞角度',-360,360,1,'°');slider('bend','平移曲度',-100,100,1,'%');
 panel.insertAdjacentHTML('beforeend','<div><label><input id="pMon" type="checkbox">手持感</label><label><input id="pMlink" type="checkbox">連結 X / Y</label></div>');
 slider('speed','速度',.1,4,.1,'×');slider('x','X 搖幅',0,2,.01,'°');slider('y','Y 搖幅',0,2,.01,'°');
 document.getElementById('studio').append(panel);
 let drag=null;
 function sync(){
  const o=shotMotion(read());
  for(const k of ['speed','x','y','bend','arc']){
   const input=el('M'+k);
   input.value=o[k];input.nextElementSibling.textContent=o[k]+input.dataset.suffix;
   input.disabled=k==='arc'?!o.target:k==='bend'?false:!o.on
  }
  for(const k of ['on','link'])el('M'+k).checked=o[k];
  el('Unlock').disabled=!o.target;
  el('MotionHint').textContent=o.target?'已鎖定空間點 · 按播放預覽環繞':'瞄準目標再鎖定。平移曲度需要兩個機位幀。'
 }
 function update(k,v,begin=true){
  const o=shotMotion(read());o[k]=v;
  if(o.link&&(k==='x'||k==='y'||k==='link'))o.x=o.y=k==='y'?o.y:o.x;
  write(o,begin);drag=k;sync()
 }
 for(const k of ['on','link'])el('M'+k).onchange=e=>update(k,e.target.checked);
 function close(){panel.hidden=true;button.setAttribute('aria-pressed','false');drag=null}
 button.onclick=()=>{
  if(!panel.hidden)return close();
  if(prepare?.()===false)return;
  sync();panel.hidden=false;button.setAttribute('aria-pressed','true')
 };
 el('MotionDone').onclick=close;
 el('MotionReset').onclick=()=>{write(shotMotion(),true);sync()};
 el('Pick').onclick=()=>{
  const point=pick();
  if(!point){notify('畫面中心未有目標，請瞄準實物');return}
  const o=shotMotion(read());o.target=point;o.arc=o.arc||60;write(o,true);sync()
 };
 el('Unlock').onclick=()=>{write({...shotMotion(read()),target:null,arc:0},true);sync()};
 for(const name of ['pointerdown','pointermove','touchstart','touchmove','wheel','keydown'])panel.addEventListener(name,e=>e.stopPropagation());
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))close()},true);
 return {close,sync}
}

// Target coordinates are sampled when the user opens the picker. The host
// resolves its floor and collision rules before committing an undoable edit.
export function mountSpawn({actors,pick,place,ready,notify}){
 const $=id=>document.getElementById(id),panel=document.createElement('div');
 panel.id='pSpawnList';panel.hidden=true;panel.setAttribute('role','group');
 panel.setAttribute('aria-label','選擇放置角色');$('studio').append(panel);
 const close=()=>{panel.hidden=true;panel.replaceChildren()};
 $('pSpawn').onclick=()=>{
  if(!panel.hidden)return close();
  if(!ready())return notify('請先返回鏡頭軌並暫停播放或錄製');
  const hit=pick();
  if(!hit)return notify('請將中心圓圈對準地面');
  const title=document.createElement('strong');title.textContent='放置角色到圓圈位置';panel.append(title);
  for(const p of [...actors(),null]){
   const item=document.createElement('button');item.type='button';
   item.textContent=p?p.name:'取消';
   item.onclick=()=>{
    close();if(!p||!ready())return;
    const error=place(p,hit);notify(error||('已放置 '+p.name))
   };
   panel.append(item)
  }
  panel.hidden=false
 };
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!$('pSpawn').contains(e.target))close()},true);
 return {close}
}
