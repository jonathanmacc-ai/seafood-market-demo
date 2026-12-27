import {cameraPreferences,mountActorVisibility,setActorVisibility,mountEventTracks,
  mountSpawn,mountShotMotion,mountAspectRatio,frameSize,aerialStep,snapTime,enhanceStill,photoDestination} from './cam-shared.mjs?v=33z-poc1250';
import {buildPanel,fitStudio} from './cam-panel.mjs?v=33z-poc1250';
import {sceneCamera,limits,sample,sampleActor} from './cam-scene.mjs?v=33z-poc1250';
import {put,list,uid} from './cam-store.mjs?v=33z-poc1250';
import {movie,archiveClips} from './cam-media.mjs?v=33z-poc1250';

const copy=structuredClone,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),frame=t=>Math.round(t*30)/30;
const at=(k,t)=>Math.abs(k.t-t)<1/60;
const $=id=>document.getElementById(id);
const safe=s=>s.replace(/[^\p{L}\p{N} _.-]/gu,'_').slice(0,60);
const clock=t=>[Math.floor(Math.round(t*30)/30),Math.round(t*30)%30].map(n=>String(n).padStart(2,'0')).join(':');
const button=(box,name,fn)=>{
  const el=document.createElement('button');el.textContent=name;el.onclick=fn;box.append(el);return el;
};
const text=(box,tag,str,cls='')=>{
  const el=document.createElement(tag);el.textContent=str;el.className=cls;box.append(el);return el;
};

export function installStudio(host){
  const root=buildPanel(),view=$('pView'),image=$('pImage'),ctx=image.getContext('2d',{alpha:false});
  const dock=$('pDock'),shelf=$('pShelf'),grid=$('pGrid'),line=$('pLine'),opener=$('studioButton');
  const fit=fitStudio(root);
  const keys=new Set(),points=new Map(),share=photoDestination(navigator);
  const prefs='fish-postcam-optics-1';
  let world,b,t=0,lens,settings={},shots=[],history=[],future=[],selection=[],paste=[],lastAction='';
  let rate=0,active=null,man=null,trackUI,eyes,record=null,job=null,air=false,edit=null;
  let held=0,pad=[0,0],lift=0,yaw=0,tilt=-.24,redraw=false,saveTimer,noteTimer,link,clipID;
  const locked=()=>!!(job||record||rate);
  const note=(msg,ms=2300)=>{
    clearTimeout(noteTimer);const el=$('shotNote');el.textContent=msg;el.hidden=!msg;
    if(ms)noteTimer=setTimeout(()=>el.hidden=true,ms);
  };
  const savePrefs=()=>{
    settings=cameraPreferences(lens,b.aspect,b.shutter,b.dof);
    try{localStorage.setItem(prefs,JSON.stringify(settings))}catch{}
  };
  const fresh=()=>{
    const camera={...world.origin.camera};
    // Start within the walking camera's field of view, even after a telephoto take.
    for(const k of ['f','focus'])if(settings[k]>0)camera[k]=settings[k];
    if(settings.mm>0)camera.mm=Math.min(settings.mm,camera.mm);
    return {id:uid(),name:'魚檔 '+new Date().toLocaleTimeString('en-GB'),duration:6,in:0,out:6,
      aspect:settings.aspect||(innerWidth<innerHeight?'9:16':'16:9'),dof:!!settings.dof,shutter:settings.shutter||60,
      camera,poses:copy(world.poses),cast:{},flags:{},keys:[],focus:[],lights:[],events:[],lock:false,
      light:{level:1,power:0,color:'#ffd5aa',pulse:0,x:camera.x,y:camera.y,z:camera.z}};
  };
  const resetInput=()=>{
    keys.clear();points.clear();held=lift=0;pad=[0,0];$('pStick').firstChild.style.transform='';
    edit=null;
  };
  function open(){
    if(world||!host.ready())return;
    host.pause();
    jumpTime=0;
    world=sceneCamera(host);root.hidden=false;fit();
    for(const id of ['pTop','pBar','pMenu'])$(id).scrollLeft=0;
    for(const el of document.querySelectorAll('body>header,body>main'))el.inert=true;
    try{settings=JSON.parse(localStorage.getItem(prefs)||'{}')||{}}catch{settings={}}
    eyes=mountActorVisibility({trigger:$('pEye'),panel:$('pPeople'),actors:world.people,
      change:(ids,on)=>change(()=>{b.flags=setActorVisibility(b.flags,world.people,ids,on)})});
    air=true;paste=[];
    if(b&&(b.placed||b.keys.length||b.focus.length||b.events.length||b.lights.length||shots.length))reset(b,t);
    else reset({...fresh(),motion:b?.motion},0);
    opener.blur();
    note('拖動轉鏡 · WASD 移動 · E / Q 升降 · ＋ 加幀');
  }
  function exit(){
    if(job){job.cancel=true;return}
    if(record)endTake();
    placement.close();motionPanel.close();flush();savePrefs();resetInput();closeDock();note('');shelf.close();trackUI.show(false);
    $('pPeople').hidden=true;root.hidden=true;root.classList.remove('big');
    for(const el of document.querySelectorAll('body>header,body>main'))el.inert=false;
    try{world.restore()}finally{world=null;host.resume()}
  }
  function reset(board,time){
    b=board;rate=0;active=man=null;selection=[];history=[];future=[];lastAction='';clipID=null;
    resetInput();closeDock();trackUI.show(false);seek(time);sync();
  }
  function pose(board,time){
    const lens=sample(board.keys,time,board.camera,true);
    if(board.focus.length)lens.focus=sample(board.focus,time,{}).focus;
    lens.dof=board.dof;return lens;
  }
  function seek(time){
    t=frame(clamp(time,0,b.duration));lens=pose(b,t);redraw=true;
    if(active&&!record)man={...sampleActor(b.events,active,t,b.poses[active])};
    transport();
  }
  function transport(){
    line.style.left=t/b.duration*100+'%';$('pTC').textContent=clock(t);
    $('pKey').textContent=b.keys.some(k=>at(k,t))?'◆ 刪幀':'◇ 加幀';
    $('pPlay').textContent=rate?'Ⅱ':'▶';
  }
  function version(){return copy({b,t,shots})}
  async function save(manual=false){
    clearTimeout(saveTimer);saveTimer=null;
    const id=b.id;const at=Date.now();
    try{
      await put({key:manual?uid():id,id,manual,at,...version()});
      if(world&&id===b.id)$('pStatus').textContent=manual?'已儲存':'草稿已存';
      if(manual&&world)note('已儲存 · '+b.name);
    }catch{if(world)note('未能儲存，請檢查瀏覽器儲存空間',5000)}
  }
  function flush(){if(saveTimer)save()}
  function dirty(){
    redraw=true;clearTimeout(saveTimer);
    $('pStatus').textContent='正在編輯';saveTimer=setTimeout(()=>save(),650);
  }
  function before(action=''){
    if(!action||lastAction!==action){history.push(version());if(history.length>45)history.shift()}
    future=[];lastAction=action;
  }
  function change(fn,action=''){
    if(locked())return;
    before(action);fn();dirty();sync();
  }
  function undo(back=true){
    const from=back?history:future;
    if(locked()||!from.length)return;
    (back?future:history).push(version());
    const v=from.pop();shots=v.shots;b=v.b;lastAction='';selection=[];active=man=null;
    closeDock();trackUI.show(false);seek(v.t);dirty();sync();
  }
  function upsert(lane,time,v){
    const old=lane.find(k=>at(k,time));
    if(old)old.v={...v};else lane.push({t:time,v:{...v}});
    lane.sort((x,y)=>x.t-y.t);
  }
  function key(remove=false){
    if(active||locked())return;
    change(()=>{
      if(remove)b.keys=b.keys.filter(k=>!at(k,t));
      else upsert(b.keys,t,lens);
      selection=[];seek(t);
    });
  }
  function setLens(values){
    if(rate||job||active)return;
    Object.assign(lens,values);redraw=true;
    if(record)return;
    before('move'+t);
    if('focus' in values && Object.keys(values).length===1)b.dof=lens.dof=true;
    if(b.keys.length)upsert(b.keys,t,lens);else b.camera={...lens};
    if('focus' in values&&b.focus.length)upsert(b.focus,t,{focus:lens.focus});
    dirty();sync();
  }
  function sync(){
    const busy=locked();
    transport();syncAspect(b.aspect,busy);
    $('pAir').hidden=!!active;
    $('pLock').setAttribute('aria-pressed',b.lock);
    $('pUndo').disabled=busy||!history.length;$('pRedo').disabled=busy||!future.length;
    for(const id of ['pHome','pLook','pDownView','pDrone','pScene','pNew','pSave','pLoad','pMovie','pFX','pLock','pIn','pOut','pSec','pClear','pAdd','pAdvanced','pLens','pFocus','pPrev','pNext','pStart','pPng'])$(id).disabled=busy;
    $('pActor').disabled=!!(rate||job);$('pPlay').disabled=!!(record||job);
    $('pRec').disabled=!!(rate||job);$('pRec').textContent=record?'■ 停止':active?'● 錄動作':'● 錄鏡頭';
    $('pKey').disabled=busy||!!active;
    $('pSec').value=b.duration;
    $('pRange').style.left=b.in/b.duration*100+'%';$('pRange').style.right=(1-b.out/b.duration)*100+'%';
    grid.style.setProperty('--sep',100/Math.min(30,b.duration)+'%');
    const marks=$('pMarks');marks.replaceChildren();
    for(const [row,lane] of [b.keys,b.focus,b.events,b.lights].entries()){
      for(const k of lane){
        const el=document.createElement('i');
        el.style.cssText='left:'+100*(k.t??k.start)/b.duration+'%;top:'+(12.5+row*25)+'%;--tone:'+['#ffd878','#9dbaff','#72daca','#ff8876'][row];
        if(row===2){el.className='event';el.style.width=100*(k.end-k.start)/b.duration+'%'}
        el.classList.toggle('sel',selection.includes(k));
        el.mark=k;el.row=row;marks.append(el);
      }
    }
    eyes(b.flags,busy);
    trackUI.sync({active,busy:!!(job||rate),recording:record?'■ 停止':'',locked:b.lock,shutterSpeed:b.shutter});
    redraw=true;
  }
  const syncAspect=mountAspectRatio({select:$('pRatio'),value:'16:9',change:value=>change(()=>{b.aspect=value})});
  function select(p){
    if(locked())return;
    active=p?.id||null;
    if(active&&(host.fixed()||b.lock)){active=null;note('請先放低手上物件或放開車，再錄動作')}
    if(active){
      if(!b.poses[active])b.poses[active]={...world.poses[active]};
      man={...sampleActor(b.events,active,t,b.poses[active])};yaw=Math.PI-man.pan;tilt=-.24;followZoom=1;
    }else man=null;
    resetInput();sync();
  }
  function fits(c,except=c){
    return c.start>=0&&c.end<=b.duration+.00001&&c.end-c.start>.02&&!b.events.some(e=>
      e!==except&&e.actor===c.actor&&e.start<c.end-1e-6&&e.end>c.start+1e-6);
  }
  const trackUISetup=()=>mountEventTracks({stage:view,actors:()=>world?.people||[],select,record:take,clips:()=>openDock('clips'),
    changeShutter:v=>change(()=>b.shutter=v),
    events:()=>b.events.map(({id,actor,start,end})=>({id,actor,start,end,total:b.duration})),
    jump:id=>{clipID=id;seek(b.events.find(c=>c.id===id).start)},
    assign:(id,actor)=>{
      const c=b.events.find(e=>e.id===id);
      if(!fits({...c,actor},c))return note('同一角色嘅片段唔可以重疊');
      change(()=>c.actor=actor);
    }});
  trackUI=trackUISetup();
  function take(){
    if(record)return endTake();
    if(locked()||active&&b.lock)return;
    if(t>=b.out)seek(b.in);
    const next=active?b.events.filter(c=>c.actor===active&&c.end>t+1e-6).sort((a,b)=>a.start-b.start)[0]:null;
    const end=Math.min(b.out,next?.start??b.out);
    if(end-t<.03)return note('請揀空白時段錄製');
    record={start:t,end,count:3,samples:[],elapsed:0};sync();closeDock();
  }
  function endTake(){
    const c=record;record=null;note('');
    if(c.samples.length>1){
      before();
      if(active)b.events.push({id:uid(),actor:active,start:c.start,end:t,speed:1,offset:0,samples:c.samples});
      else{
        b.keys=b.keys.filter(k=>k.t<c.start-1e-5||k.t>t+1e-5);
        b.keys.push(...c.samples.map(({t:dt,...v})=>({t:frame(c.start+dt),v})));
        b.keys.sort((x,y)=>x.t-y.t);
      }
      dirty();
    }
    resetInput();seek(t);sync();
  }
  function play(speed){
    if(job||record)return;
    if(active)select(null);
    if(speed>0&&(t>=b.out||t<b.in))seek(b.in);
    if(speed<0&&(t<=b.in||t>b.out))seek(b.out);
    rate=speed;
    if(!rate)seek(t);
    resetInput();closeDock();sync();
  }
  let followZoom=1;
  function follow(){
    const a=man,r=2.3*Math.cos(tilt);
    return {...lens,x:a.x-Math.sin(yaw)*r,y:1.12+a.y+a.jump-2.3*Math.sin(tilt),z:a.z+Math.cos(yaw)*r,
      pan:yaw,tilt,bank:0,mm:Math.min(21,22*frameSize(b.aspect,100,100,false).ratio)*followZoom,dof:false};
  }
  let jumpTime=0;
  function tick(dt){
    if(job||!world)return;
    if(record?.count>0){
      record.count-=dt;note(record.count>0?'● '+Math.ceil(record.count):'● REC',0);
      if(record.count<=0)record.samples.push({...(active?man:lens),t:0});
    }
    if(rate){
      t+=dt*rate;
      if(t<=b.in||t>=b.out){t=rate<0?b.in:b.out;rate=0;sync()}
      lens=pose(b,t);redraw=true;transport();
    }else if(!shelf.open){
      const right=pad[0]+Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
      const forward=pad[1]+Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
      const up=lift+Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
      const fast=keys.has('ShiftLeft')||keys.has('ShiftRight');
      if(active){
        const speed=fast?3.6:1.55,s=Math.min(dt,.06)*speed/Math.max(1,Math.hypot(right,forward));
        const dx=s*(right*Math.cos(yaw)+forward*Math.sin(yaw)),dz=s*(right*Math.sin(yaw)-forward*Math.cos(yaw));
        if(!b.lock&&world.canWalk(man.x+dx,man.z))man.x+=dx;
        if(!b.lock&&world.canWalk(man.x,man.z+dz))man.z+=dz;
        man.y=world.floor(man.x,man.z);
        if(dx||dz)man.pan=Math.atan2(dx,dz);
        man.stride=dx||dz?1:0;
        if(man.stride)man.phase+=dt*(fast?1.8:1);
        jumpTime=Math.max(0,jumpTime-dt);man.jump=4.9*jumpTime*(.62-jumpTime);
        redraw=true;
      }else if(forward||right||up){
        const f=aerialStep(lens,{right,forward,lift:up,held,fast},dt,{bounds:limits,speed:air?3.8:1.55});
        held=f.held;setLens(f.pose);
      }else held=0;
      if(record&&record.count<=0){
        record.elapsed+=dt;
        const next=Math.min(record.end,frame(record.start+record.elapsed));
        if(next>t){
          t=next;record.samples.push({...(active?man:lens),t:t-record.start});
          transport();redraw=true;
        }
        if(t>=record.end)endTake();
      }
    }
    if(!redraw)return;
    redraw=false;
    const bounds=frameSize(b.aspect,Math.max(4,view.clientWidth),Math.max(4,view.clientHeight),false);
    const dpr=Math.min(window.devicePixelRatio,1.4);
    const format=frameSize(b.aspect,Math.max(4,bounds.width*dpr),Math.max(4,bounds.height*dpr));
    if(image.width!==format.width||image.height!==format.height){image.width=format.width;image.height=format.height}
    image.style.width=bounds.width+'px';image.style.height=bounds.height+'px';
    ctx.drawImage(world.draw(b,t,active?follow():lens,format,active?{id:active,pose:man}:null),0,0);
    $('pHeight').textContent=(lens.y-world.origin.actor.y).toFixed(1)+' m';
    $('pInfo').textContent=(active?active+' · 跟拍':Math.round(lens.mm)+' mm  ƒ/'+lens.f.toFixed(1)+'  '+lens.focus.toFixed(2)+' m')+(rate?'  '+rate+'×':'');
  }
  function closeDock(){
    dock.hidden=true;
    for(const id of ['pAdvanced','pLens','pFX'])$(id).setAttribute('aria-expanded','false');
  }
  function openDock(kind='lens'){
    if(locked())return;
    const wasOpen=dock.dataset.kind===kind&&!dock.hidden;
    closeDock();if(wasOpen)return;
    dock.hidden=false;dock.dataset.kind=kind;dock.replaceChildren();
    $(({fx:'pFX',lens:'pLens'})[kind]||'pAdvanced').setAttribute('aria-expanded','true');
    const row=()=>text(dock,'div','','row');
    const title=row();text(title,'h3',({fx:'燈光',clips:'角色片段'})[kind]||'鏡頭與剪接');
    button(title,'完成',closeDock);
    function slider(label,value,min,max,step,fn){
      const box=text(dock,'label',''),out=text(box,'span',label+' '+value.toFixed(2));
      const el=text(box,'input','');Object.assign(el,{type:'range',min,max,step,value});
      el.oninput=()=>{out.textContent=label+' '+(+el.value).toFixed(2);fn(+el.value)};
      el.onchange=()=>lastAction='';
    }
    if(kind==='fx'){
      const fx=sample(b.lights,t,b.light);
      const write=()=>change(()=>upsert(b.lights,t,fx),'fx'+t);
      slider('全場',fx.level,0,2,.01,x=>{fx.level=x;write()});
      slider('補光',fx.power,0,35,.25,x=>{fx.power=x;write()});
      slider('呼吸 Hz',fx.pulse,0,3,.1,x=>{fx.pulse=x;write()});
      const colors=row(),color=text(colors,'input','');color.type='color';color.value=fx.color;
      color.oninput=()=>{fx.color=color.value;fx.power||=8;write()};
      button(colors,'放喺機位',()=>{for(const k of ['x','y','z'])fx[k]=lens[k];fx.power||=8;write()});
      button(colors,'刪燈光幀',()=>change(()=>b.lights=b.lights.filter(k=>!at(k,t))));
    }else if(kind==='clips'){
      if(!b.events.length)text(dock,'p','按「＋ 事件」選人物軌，撳錄製開始。');
      for(const c of b.events){
        const line=row();
        button(line,c.actor+' '+clock(c.start)+' — '+clock(c.end),()=>{clipID=c.id;seek(c.start)});
        const update=patch=>{
          if(b.lock||!fits({...c,...patch},c))return note('片段被鎖定、重疊或超出範圍');
          change(()=>Object.assign(c,patch));closeDock();openDock('clips');
        };
        const speed=text(line,'select','');
        for(const n of [.25,.5,.75,1,1.5,2,4])speed.add(new Option(n+'×',n));
        speed.value=c.speed;
        speed.onchange=()=>{update({speed:+speed.value,end:frame(c.start+(c.end-c.start)*c.speed/+speed.value)});speed.value=c.speed};
        button(line,'移到白線',()=>update({start:t,end:frame(t+c.end-c.start)}));
        button(line,'裁左',()=>t>=c.start&&update({start:t,offset:c.offset+(t-c.start)*c.speed}));
        button(line,'裁右',()=>t<=c.end&&update({end:t}));
        button(line,'刪除',()=>{if(!b.lock){change(()=>b.events=b.events.filter(e=>e!==c));closeDock();openDock('clips')}});
      }
    }else{
      const row1=row();
      for(const mm of [16,24,35,50,85])button(row1,mm+'',()=>setLens({mm}));
      slider('焦距',lens.mm,9,150,1,mm=>setLens({mm}));
      slider('光圈',lens.f,1,16,.1,f=>setLens({f}));
      slider('對焦',lens.focus,.06,18,.01,focus=>setLens({focus}));
      slider('水平',lens.bank,-1.57,1.57,.01,bank=>setLens({bank}));
      const focus=row();
      button(focus,'中心測距',autoFocus);
      button(focus,'獨立對焦幀',()=>change(()=>{b.dof=true;upsert(b.focus,t,{focus:lens.focus});seek(t)}));
      button(focus,'刪對焦幀',()=>change(()=>{b.focus=b.focus.filter(k=>!at(k,t));seek(t)}));
      const curve=row();
      for(const [id,name] of [['flow','順滑'],['crane','升降'],['linear','直線']])button(curve,name,()=>setLens({curve:id}));
      const timeline=row();
      button(timeline,'錄鏡頭',()=>{select(null);take()});
      button(timeline,'儲存',()=>save(true));button(timeline,'載入',()=>library());
      button(timeline,'反播',()=>play(-1));button(timeline,'正播',()=>play(1));
      button(timeline,'＋ 加入鏡頭',addShot);button(timeline,'片段',()=>openDock('clips'));
      button(timeline,'複製',copySelection);button(timeline,'貼上',pasteSelection);
      button(timeline,'刪選取',removeSelection);
      const placement=row();
      button(placement,'定起點',()=>{
        if(!active)return note('先揀人物軌，再用搖桿試位');
        if(b.events.some(e=>e.actor===active))return note('呢個角色已有片段，起點跟首格');
        change(()=>{b.poses[active]={...man,stride:0,jump:0};b.cast[active]=true});
        select(null);closeDock();trackUI.show(false);
      });
      button(placement,'重設機位',resetFraming);
      if(settings.mm>0)button(placement,'上次焦距 '+Math.round(settings.mm)+' mm',()=>setLens({mm:settings.mm}));
      text(dock,'p','WASD 移動 · E / Q 升降 · F 對焦 · R 錄製 · 空白鍵預覽 · ⌘S 儲存');
    }
  }
  function panel(title){
    if(locked())return;
    resetInput();closeDock();shelf.replaceChildren();
    const head=text(shelf,'div','','row');text(head,'h3',title);button(head,'關閉',()=>shelf.close());
    if(!shelf.open)shelf.showModal();
  }
  function naming(name,fn){
    panel('分鏡板名稱');const row=text(shelf,'div','','row'),input=text(row,'input','');
    input.type='text';input.maxLength=64;input.value=name;
    const ok=button(row,'確定',()=>{if(input.value.trim()){shelf.close();fn(input.value.trim())}});
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()};input.select();
  }
  function newBoard(){
    naming(fresh().name,name=>{flush();savePrefs();shots=[];reset({...fresh(),name},0);dirty()});
  }
  async function library(bin=false){
    panel(bin?'垃圾桶':'載入分鏡板');
    const ops=text(shelf,'div','','row');
    button(ops,'＋ 新增分鏡板',newBoard);button(ops,bin?'返回':'垃圾桶',()=>library(!bin));
    try{
      flush();
      const rows=(await list()).filter(r=>!!r.deleted===bin);
      if(!rows.length)text(shelf,'p','未有分鏡板');
      for(const r of rows){
        const row=text(shelf,'div','','row line');
        text(row,'strong',r.b.name+' · '+(r.manual?'手動':'草稿'));
        text(row,'small',new Date(r.at).toLocaleString('zh-HK'));
        if(!bin){
          button(row,'載入',()=>{
            if(r.b.events.some(e=>!world.poses[e.actor])){text(shelf,'p','請先用角色碼解鎖片段所需嘅人物。');return}
            shelf.close();shots=r.shots;air=true;reset(r.b,r.t);
          });
          button(row,'改名',()=>naming(r.b.name,async name=>{r.b.name=name;await put(r);library()}));
        }
        button(row,bin?'還原':'移走',async()=>{r.deleted=!bin;await put(r);library(bin)});
      }
    }catch{text(shelf,'p','呢個瀏覽器未能讀取存檔。')}
  }
  function addShot(){
    if(locked())return;
    change(()=>shots.push({board:copy(b),checked:true,id:uid()}));
    note('已加入鏡頭 '+shots.length);
  }
  function storyboard(){
    panel(b.name);
    const ops=text(shelf,'div','','row');
    button(ops,'＋ 新板',newBoard);button(ops,'載入',()=>library());button(ops,'改名',()=>naming(b.name,name=>change(()=>b.name=name)));
    button(ops,'＋ 加入鏡頭',()=>{addShot();storyboard()});
    if(!shots.length)text(shelf,'p','設定 IN / OUT，再加入鏡頭。');
    shots.forEach((s,i)=>{
      const row=text(shelf,'div','','row line');
      const check=text(row,'input','');check.type='checkbox';check.checked=s.checked;
      check.onchange=()=>change(()=>s.checked=check.checked);
      text(row,'strong',(i+1)+' · '+s.board.aspect+' · '+(s.board.out-s.board.in).toFixed(2)+' s');
      const move=j=>{change(()=>shots.splice(j,0,...shots.splice(i,1)));storyboard()};
      button(row,'↑',()=>move(i-1)).disabled=!i;button(row,'↓',()=>move(i+1)).disabled=i===shots.length-1;
      button(row,'套用',()=>{shelf.close();change(()=>{b={...copy(s.board),id:b.id,name:b.name};seek(b.in)})});
      button(row,'刪除',()=>{change(()=>shots.splice(i,1));storyboard()});
    });
    if(shots.length)button(shelf,'匯出已選鏡頭',()=>{const group=shots.filter(s=>s.checked);if(group.length)exportOptions(group.map(s=>s.board))});
  }
  function offer(blob,name,source){
    panel('檔案已準備好');
    if(link)URL.revokeObjectURL(link);
    link=URL.createObjectURL(blob);
    const media=text(shelf,source?'img':'video','');media.style.cssText='display:block;max-height:42vh;max-width:100%;margin:12px auto';
    media.src=link;media.controls=true;media.playsInline=true;
    const row=text(shelf,'div','','row');
    const a=text(row,'a','下載 '+name);a.href=link;a.download=name;
    if(source&&share)button(row,'分享相片',async()=>{const result=await share(source,name);if(typeof result==='function')button(row,'再試分享',result)});
    if(blob.type==='application/zip')media.remove();
  }
  shelf.onclose=()=>{shelf.querySelector('video')?.pause();if(link){URL.revokeObjectURL(link);link=null}redraw=true};
  async function photo(){
    if(locked())return;
    const canvas=document.createElement('canvas'),format=frameSize(b.aspect,1920);
    canvas.width=format.width;canvas.height=format.height;
    const c=canvas.getContext('2d');job={};sync();
    try{
      c.drawImage(world.draw(b,t,active?follow():lens,format,active?{id:active,pose:man}:null),0,0);
      const data=c.getImageData(0,0,canvas.width,canvas.height);
      enhanceStill(data);c.putImageData(data,0,0);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw Error('PNG 輸出失敗');
      if(!job.cancel){job=null;offer(blob,safe(b.name)+'.png',canvas)}
    }catch(e){note(e.message)}finally{job=null;sync()}
  }
  function exportOptions(boards){
    panel('輸出 · '+boards.length+' 段');
    text(shelf,'p','H.264 MP4 · 30 fps · 多段會打包 ZIP。瀏覽器版未提供 ProRes。');
    const row=text(shelf,'div','','row'),quality=text(row,'select','');
    for(const n of [1280,720,480])quality.add(new Option('長邊 '+n+' px',n));
    const label=text(row,'label','環境聲'),audio=text(label,'input','');audio.type='checkbox';
    button(row,'開始輸出',async()=>{
      const sound=audio.checked,side=+quality.value;
      shelf.replaceChildren();
      const status=text(shelf,'p','準備輸出…'),progress=text(shelf,'progress','');progress.id='pProgress';
      button(shelf,'取消',()=>job.cancel=true);
      job={cancel:false};sync();
      const check=()=>{if(job.cancel)throw Error('已取消輸出')};
      const files=[];
      try{
        for(const board of boards){
          check();
          const format=frameSize(board.aspect,side),seconds=board.out-board.in;
          const data=sound?await host.audio.mix(seconds,world.origin.actor):null;
          const blob=await movie({...format,seconds,audio:data,shutter:board.shutter,check,
            frame:s=>world.draw(board,board.in+s,pose(board,board.in+s),format),
            progress:(i,count)=>{status.textContent='鏡頭 '+(files.length+1)+' / '+boards.length+' · '+i+' / '+count+' 格';progress.value=(files.length+i/count)/boards.length}});
          files.push({name:String(files.length+1).padStart(2,'0')+'-'+safe(board.name)+'.mp4',blob});
        }
        const file=files.length===1?files[0]:{blob:await archiveClips(files,check),name:safe(b.name)+'.zip'};
        check();job=null;offer(file.blob,file.name);
      }catch(e){shelf.close();note(e.message,5200)}
      finally{job=null;sync()}
    }).className='hot';
  }
  shelf.oncancel=e=>{if(job){e.preventDefault();job.cancel=true}};
  function autoFocus(){
    if(active||locked())return;
    const focus=clamp(world.focus(),.06,30);
    change(()=>{b.dof=!b.dof;if(b.dof)upsert(b.focus,t,{focus});seek(t)});
    note(b.dof?'對焦 '+focus.toFixed(2)+' m':'景深已關閉');
  }
  function home(){
    if(locked())return;
    select(null);const {x,y,z,pan,tilt,bank}=world.origin.camera;setLens({x,y,z,pan,tilt,bank});
  }
  function boundary(first){
    const value=frame(t);
    if(first?value<b.out:value>b.in)change(()=>{if(first)b.in=value;else b.out=value});
  }
  const placement=mountSpawn({actors:()=>world.people,pick:()=>world.pick(),notify:note,
    ready:()=>!active&&!locked(),place:({id},{x,y,z})=>{
      if(b.lock)return '請先解除鎖人';
      if(!world.canWalk(x,z)||Math.abs(world.floor(x,z)-y)>.42)return '請對準可行走地面';
      if(b.events.some(e=>e.actor===id))return '呢個角色已有錄製動作，請揀其他角色或新分鏡';
      change(()=>{b.poses[id]={...world.poses[id],x,y:world.floor(x,z),z};b.flags[id]={...b.flags[id],off:false};b.cast[id]=true;b.placed=true})
    }});
  const motionPanel=mountShotMotion({
    read:()=>b.motion,write:(o,begin)=>{if(begin)lastAction='';change(()=>b.motion=o,'motion')},
    pick:()=>world.pick(),prepare:()=>{if(locked())return false;if(active)select(null);closeDock()},notify:note
  });
  $('pHome').onclick=home;
  $('pLook').onclick=()=>{
    const a=sampleActor(b.events,world.player,t,world.poses[world.player]),x=a.x-lens.x,z=a.z-lens.z;
    setLens({pan:Math.atan2(x,-z),tilt:Math.atan2(a.y+1.3-lens.y,Math.hypot(x,z))});
  };
  $('pDownView').onclick=()=>setLens({tilt:-Math.PI/2});
  function resetFraming(){
    fit();root.classList.remove('big');redraw=true;
    if(job||record)return;
    if(rate)play(0);
    resetInput();closeDock();
    if(active){yaw=Math.PI-man.pan;tilt=-.24;followZoom=1;return}
    setLens({...world.origin.camera});
  }
  $('pFit').onclick=resetFraming;
  $('pExit').onclick=exit;
  $('pFull').onclick=()=>{root.classList.toggle('big');redraw=true};
  $('pPng').onclick=photo;
  $('pStart').onclick=()=>seek(0);
  $('pPlay').onclick=()=>play(rate?0:1);
  $('pKey').onclick=()=>key(b.keys.some(k=>at(k,t)));
  $('pNew').onclick=newBoard;$('pLoad').onclick=()=>library();$('pScene').onclick=storyboard;
  $('pAdd').onclick=addShot;$('pSave').onclick=()=>save(true);
  $('pUndo').onclick=()=>undo();$('pRedo').onclick=()=>undo(false);
  $('pIn').onclick=()=>boundary(true);$('pOut').onclick=()=>boundary(false);
  $('pClear').onclick=()=>change(()=>{b.in=0;b.out=b.duration});
  $('pSec').onchange=e=>{
    const length=clamp(Math.round(+e.target.value),1,120);
    if([...b.keys,...b.focus,...b.lights,...b.events].some(k=>(k.t??k.end)>length)){
      e.target.value=b.duration;return note('請先移動超出片尾嘅幀或片段');
    }
    change(()=>{b.duration=b.out=length;if(b.in>=length)b.in=0;seek(t)});
  };
  $('pFocus').onclick=autoFocus;
  $('pLens').onclick=$('pAdvanced').onclick=()=>openDock();
  $('pFX').onclick=()=>openDock('fx');
  $('pMovie').onclick=()=>exportOptions([b]);
  $('pRec').onclick=take;
  $('pNext').onclick=()=>seek(t+1/30);$('pPrev').onclick=()=>seek(t-1/30);
  $('pLock').onclick=()=>{select(null);change(()=>b.lock=!b.lock)};
  function copySelection(){paste=copy(selection.filter(k=>b.keys.includes(k))).sort((a,b)=>a.t-b.t)}
  function pasteSelection(){
    if(!paste.length||t+paste.at(-1).t-paste[0].t>b.duration)return;
    change(()=>{for(const k of paste)upsert(b.keys,frame(t+k.t-paste[0].t),k.v);seek(t)});
  }
  function removeSelection(){
    if(!selection.length)return;
    change(()=>{
      for(const k of ['keys','focus','lights','events'])if(k!=='events'||!b.lock)b[k]=b[k].filter(v=>!selection.includes(v));
      selection=[];seek(t);
    });
  }
  function scrub(x,snap=true){
    const rect=grid.getBoundingClientRect(),unit=b.duration/rect.width;
    let v=(x-rect.left)*unit;
    if(snap)v=snapTime(v,[b.in,b.out,...b.keys.map(k=>k.t),...b.events.flatMap(e=>[e.start,e.end])],unit);
    seek(v);
  }
  grid.onpointerdown=e=>{
    if(locked())return;
    grid.setPointerCapture(e.pointerId);
    const {mark,row}=e.target;
    if(!mark){
      selection=[];edit={};scrub(e.clientX);
    }else{
      const lane=[b.keys,b.focus,b.events,b.lights][row];
      if(e.shiftKey&&lane.includes(selection.at(-1))){
        const ends=[lane.indexOf(selection.at(-1)),lane.indexOf(mark)].sort((a,b)=>a-b);
        selection=lane.slice(ends[0],ends[1]+1);
      }else if(e.metaKey||e.ctrlKey)selection=selection.includes(mark)?selection.filter(k=>k!==mark):[...selection.filter(k=>lane.includes(k)),mark];
      else if(!selection.includes(mark))selection=[mark];
      if(row===2)clipID=mark.id;
      seek(mark.t??mark.start);
      if(selection.includes(mark)&&!(row===2&&b.lock))edit={lane,x:e.clientX,mark,original:selection.map(k=>({...k}))};
    }
    sync();
  };
  grid.onpointermove=e=>{
    if(!edit||!grid.hasPointerCapture(e.pointerId))return;
    if(!edit.mark)return scrub(e.clientX);
    const {x,lane,original,mark}=edit,unit=b.duration/grid.getBoundingClientRect().width;
    if(Math.abs(e.clientX-x)<3&&!edit.started)return;
    const other=lane.filter(k=>!selection.includes(k));
    const edges=original.flatMap(k=>k.t!=null?[k.t]:[k.start,k.end]);
    const targets=[0,b.duration,b.in,b.out,...other.flatMap(k=>k.t!=null?[k.t]:[k.start,k.end])];
    const dt=frame(snapTime((e.clientX-x)*unit,targets,unit,edges));
    if(edges.some(p=>p+dt<-.00001||p+dt>b.duration+.00001))return;
    const proposed=original.map(o=>o.t!=null?{...o,t:frame(o.t+dt)}:{...o,start:frame(o.start+dt),end:frame(o.end+dt)});
    if(proposed.some(k=>other.some(p=>k.t!=null?at(k,p.t):k.actor===p.actor&&p.start<k.end&&p.end>k.start)))return;
    if(!edit.started){before();edit.started=true}
    selection.forEach((k,i)=>Object.assign(k,proposed[i]));lane.sort((a,b)=>(a.t??a.start)-(b.t??b.start));
    seek(mark.t??mark.start);dirty();sync();
  };
  grid.onlostpointercapture=()=>edit=null;
  const steer=(dx,dy)=>{
    if(active){yaw+=dx*.005;tilt=clamp(tilt-dy*.004,-1.38,.55)}
    else setLens({pan:lens.pan+dx*.004,tilt:clamp(lens.tilt-dy*.004,-Math.PI/2,Math.PI/2)});
  };
  function zoomBy(factor){
    if(active){followZoom=clamp(followZoom*factor,.6,3);redraw=true}
    else setLens({mm:clamp(lens.mm*factor,9,150)});
  }
  view.onpointerdown=e=>{
    if(e.target!==view&&e.target!==image||job||rate||dock.contains(e.target))return;
    view.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);
  };
  view.onpointermove=e=>{
    const old=points.get(e.pointerId);
    if(!old)return;
    const cur=[e.clientX,e.clientY];
    if(points.size===1)steer(cur[0]-old[0],cur[1]-old[1]);
    else{
      const p=Array.from(points.values()).find(p=>p!==old);
      const d=a=>Math.max(10,Math.hypot(a[0]-p[0],a[1]-p[1]));
      zoomBy(d(cur)/d(old));
    }
    points.set(e.pointerId,cur);
  };
  view.onlostpointercapture=e=>{points.delete(e.pointerId);lastAction=''};
  view.onwheel=e=>{
    if(e.target!==image&&e.target!==view)return;
    e.preventDefault();
    const n=Math.exp(-clamp(e.deltaY||e.deltaX,-200,200)*.002);
    if(!e.shiftKey)zoomBy(n);
    else setLens(e.metaKey||e.ctrlKey?{f:clamp(lens.f*n,1,16)}:{focus:clamp(lens.focus*n,.06,30)});
  };
  const stick=$('pStick');
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return;
    const r=stick.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    const k=Math.max(.31,Math.hypot(x,y));
    pad=[x/k,-y/k];stick.firstChild.style.transform='translate('+pad[0]*70+'%,'+(-pad[1]*70)+'%)';
  };
  stick.onlostpointercapture=()=>{pad=[0,0];stick.firstChild.style.transform='';lastAction=''};
  for(const [id,dir] of [['pUp',1],['pDown',-1]]){
    $(id).onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);if(active)jumpTime=.62;else lift=dir};
    $(id).onlostpointercapture=()=>{lift=0;lastAction=''};
  }
  const mod=e=>e.ctrlKey||e.metaKey;
  function keyboard(e){
    const code=e.code;
    const typing=e.target.matches?.('input,textarea,[contenteditable]');
    if(typing||shelf.open||e.target.matches?.('select')&&!mod(e)&&!['Escape','Space'].includes(code)){
      if(world)e.stopPropagation();return;
    }
    if(mod(e)&&e.altKey&&code==='KeyC'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)world?exit():open();return;
    }
    if(!world)return;
    e.stopImmediatePropagation();
    if(e.key==='Tab'||e.key==='Enter'&&e.target.tagName==='BUTTON')return;
    if(job){if(e.key==='Escape')job.cancel=true;return}
    if(mod(e)&&!['KeyA','KeyZ','KeyS','KeyC','KeyV','KeyR','Digit1','Digit2'].includes(code))return;
    e.preventDefault();
    if(e.repeat&&!['ArrowRight','ArrowLeft'].includes(code))return;
    if(code==='Escape'){
      if(record)endTake();else if(rate)play(0);else if(!dock.hidden)closeDock();else if(active)select(null);else exit();
      return;
    }
    if(code==='KeyR')return take();
    if(record&&code==='Space'){if(active)jumpTime=.62;return}
    if(!record){
      if(code==='Space' && active){jumpTime=.62;return}
      if(code==='Space'||code==='KeyK')return play(rate||code==='KeyK'?0:1);
      if(code==='KeyJ'||code==='KeyL'){
        const dir=code==='KeyJ'?-1:1;return play(dir*(rate*dir>0?Math.min(4,2*Math.abs(rate)):1));
      }
      if(rate)return;
      if(mod(e)){
        if(code==='KeyS')return e.altKey?library():save(true);
        if(code==='KeyZ')return undo(!e.shiftKey);
        if(code==='KeyA'){selection=b.keys.slice();return sync()}
        if(code==='KeyC')return copySelection();
        if(code==='KeyV')return pasteSelection();
      }
      switch(code){
        case 'Equal':return key();
        case 'Minus':return key(true);
        case 'Backspace':case 'Delete':return removeSelection();
        case 'KeyI':return boundary(true);
        case 'KeyO':return boundary(false);
        case 'KeyX':return $('pClear').click();
        case 'Digit1':return seek(e.altKey?b.in:0);
        case 'Digit2':return seek(e.altKey?b.out:b.duration);
        case 'ArrowLeft':return seek(t-1/30);
        case 'ArrowRight':return seek(t+1/30);
        case 'BracketLeft':case 'ArrowUp':return seek(b.keys.filter(k=>k.t<t).at(-1)?.t||0);
        case 'BracketRight':case 'ArrowDown':return seek(b.keys.find(k=>k.t>t)?.t??b.duration);
        case 'KeyF':return autoFocus();
        case 'KeyT':return openDock('clips');
      }
    }
    keys.add(code);
  }
  window.addEventListener('keydown',keyboard,true);
  window.addEventListener('keyup',e=>{if(world){keys.delete(e.code);e.stopImmediatePropagation();lastAction=''}},true);
  window.addEventListener('pointermove',e=>{if(world&&keys.has('KeyC')&&!locked())scrub(e.clientX,false)});
  function suspend(){if(world){if(record)endTake();if(rate)play(0);resetInput()}}
  window.addEventListener('blur',suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&world){suspend();flush()}});
  new ResizeObserver(()=>{redraw=true}).observe(view);
  opener.onclick=open;
  // Optional entry for a direct playtest link. Normal starts stay in the game.
  if(new URLSearchParams(location.search).get('cam')==='1')requestAnimationFrame(open);
  return {get active(){return !!world},tick,recover:exit};
}
