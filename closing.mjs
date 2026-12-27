import {hits} from './pallet.mjs?v=33v';
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
export function closingShift(T,scene,shop,renderer,f){
  const steel=new T.MeshStandardMaterial({color:0x687882,metalness:.68,roughness:.36});
  const plastic=new T.MeshStandardMaterial({color:0xfffdf1,roughness:.51});
  const trim=new T.MeshStandardMaterial({color:0x087973,roughness:.4});
  const led=new T.MeshBasicMaterial({color:0x63ffd6});
  const box=(group,m,x,y,z,w,h,d)=>{
    const ob=new T.Mesh(new T.BoxGeometry(w,h,d),m);ob.position.set(x,y,z);group.add(ob);return ob;
  };
  const rack=new T.Group(),button=new T.Group();
  rack.position.set(8.15,0,-6.94);button.position.set(7.92,1.16,-7.45);
  scene.add(rack,button);
  box(rack,steel,0,.098,0,.46,.05,.8);
  for(const side of [-1,1]){
    box(rack,steel,.22,.768,side*.38,.036,1.536,.036);
    box(rack,steel,-.22,.165,side*.38,.036,.33,.036);
    box(rack,steel,0,.31,side*.38,.48,.03,.03);
    box(rack,steel,0,.89,side*.38,.48,.03,.03);
  }
  box(rack,trim,.216,1.455,0,.055,.167,.792);
  box(rack,steel,-.202,.65,-.5,.045,1.30,.045);
  box(button,steel,0,0,0,.075,.23,.16);
  box(button,plastic,-.039,0,0,.016,.21,.14);
  const rocker=box(button,trim,-.055,-.02,0,.03,.115,.088);
  box(button,led,-.05,.067,0,.009,.012,.06);
  const slots=[],boards=[];
  for(let i=0;i<16;i++){
    const long=i<8,w=long?5.2/8:5.3/8;
    slots.push({x:long?1.56:.96+(i-7.5)*w,y:long?1.24+(i+.5)*w:7.04,
      a:long?Math.PI/2:0,z:1.346,w:w/2,h:.60,index:i});
    const g=new T.Group();scene.add(g);
    const sheet=box(g,plastic,0,0,0,.654,.024,1.197);
    // Two inset grips and a coloured end cap on the staff side.
    for(const s of [-1,1]){
      box(g,steel,0,.0126,s*.492,.148,.002,.027);
      box(g,trim,0,0,s*.599,.188,.024,.006);
    }
    boards.push({g,sheet,width:.654,h:.012,index:i,slot:null});
  }
  // Edge supports span above the fish. The scales slide up their suspension
  // before the first board is fitted and settle back after the last is removed.
  const rails=new T.Group();scene.add(rails);
  for(const x of [.976,2.144])box(rails,steel,x,1.269,-3.84,.024,.129,5.2);
  for(const y of [6.46,7.62])box(rails,steel,3.61,1.269,-y,5.3,.129,.024);
  const pans=shop.children.filter(o=>/^(Scale arm|Weighing pan)(\.|$)/.test(o.name)).map(o=>[o,o.position.y]);
  const lights=scene.children.filter(l=>l.isLight).map(l=>[l,l.intensity]);
  const lamps=shop.shopMaterials.filter(m=>m.emissive?.getHex()).map(m=>[m,m.emissiveIntensity]);
  const key=new T.DirectionalLight(0xffecd6,.48);
  key.position.set(-3,7,3);scene.add(key,key.target);
  // One near-field shadow pass for moving props. Keep the static shop out
  // of the caster list, especially on mobile tile-based GPUs.
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  key.castShadow=true;
  const res=globalThis.matchMedia?.('(pointer:coarse)').matches?512:1024;
  key.shadow.mapSize.set(res,res);
  Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:16});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.009;
  key.shadow.bias=-.0003;key.shadow.radius=2;
  const state={boards,slots,rack,button,hand:null,on:true,count:0,engaged:false};
  state.followLight=p=>{
    const snap=x=>Math.round(x*res/6)*6/res;
    key.target.position.set(snap(p.x),0,snap(p.z));
    key.position.set(-3,7,3).add(key.target.position);
  };
  let light=1,lift=0;
  const stocked=()=>boards.filter(b=>!b.slot&&b!==state.hand);
  const atRack=p=>p.y<7.65&&p.y>6.43&&Math.hypot(p.x-7.93,p.y-6.92)<1.06;
  const atSwitch=p=>p.y<7.79&&p.y>6.7&&Math.hypot(p.x-7.86,p.y-7.45)<.84;
  function nearest(p,filled){
    let best,score=Infinity;
    for(const q of slots){
      if(!!q.board!==filled||dist(p,q)>1.33)continue;
      const cost=dist(p,q)-.24*((q.x-p.x)*Math.sin(p.a)+(q.y-p.y)*Math.cos(p.a));
      if(cost<score){best=q;score=cost;}
    }
    return best;
  }
  state.blocked=q=>slots.some(slot=>slot.board&&hits(slot,q));
  const obstructed=q=>f.boxes.some(b=>b.spot?.site==='table'&&hits(b.spot,q))||
    f.baskets.some(b=>b.ground?.site==='table'&&hits(b.ground,q))||f.ice.pailTops.some(b=>b&&hits(b,q));
  state.action=p=>{
    if(state.hand){
      const q=nearest(p,false);
      if(q)return obstructed(q)?['','先搬開枱面嘅貨']:['fit','蓋上白膠板',q];
      if(atRack(p))return ['store','放返板架'];
      return ['','行近未封嘅冰檯'];
    }
    if(atSwitch(p)&&(!atRack(p)||p.y>7.21||state.count===16))return ['lights',state.on?'熄燈':'開燈'];
    if(atRack(p)&&stocked().length)return ['panel','拎白膠板'];
    const q=nearest(p,true);
    if(q)return ['uncover','揭起白膠板',q];
  };
  state.focus=p=>{
    const a=state.action(p);
    if(a?.[0]==='fit')return [preview];
    return [a?.[0]==='lights'?button:a?.[0]==='uncover'?a[2].board.g:a?.[0]==='store'?rack:stocked()[0]?.g];
  };
  state.reset=()=>{
    Object.assign(state,{hand:null,count:0,on:true,engaged:false});
    for(const q of slots)q.board=null;
    for(const b of boards)b.slot=null;
    light=1;lift=0;state.animate(0);
  };
  state.animate=dt=>{
    const old=light,was=lift;
    light+=Math.sign(+state.on-light)*Math.min(Math.abs(+state.on-light),dt*3.8);
    const active=state.count>0||state.hand;
    lift=Math.max(0,Math.min(1,lift+(active?1:-1)*dt*2.8));
    for(const [o,y] of pans)o.position.y=y+.31*smooth(lift);
    rails.visible=lift>0;rails.position.y=-.151*(1-lift);
    for(const [l,v] of lights)l.intensity=v*(l.isHemisphereLight?.24+.76*light:light);
    for(const [m,v] of lamps)m.emissiveIntensity=v*(.035+.965*light);
    renderer.toneMappingExposure=.27+.43*light;
    key.intensity=.29+.7*light;
    rocker.rotation.z=state.on?.21:-.21;led.color.setHex(state.on?0x54fddc:0xffa031);
    return old!==light||was!==lift;
  };
  const rackPoint=i=>({x:7.944+i*.026,y:6.94,z:.728,a:Math.PI/2,tilt:Math.PI/2});
  state.begin=(p,action)=>{
    const [kind,,slot]=action;
    if(kind==='lights'){
      const q={x:7.87,y:7.45};
      return {kind,t:0,duration:.56,start:p,end:{...p,a:Math.atan2(q.x-p.x,q.y-p.y)},complete:()=>{state.on=!state.on}};
    }
    const taking=kind==='panel'||kind==='uncover',item=taking?slot?.board||stocked()[0]:state.hand;
    const q=slot||rackPoint(item.index);
    const heading=Math.atan2(q.x-p.x,q.y-p.y);
    return {kind:'panel',item,q,taking,t:0,duration:1.14,start:p,end:{...p,a:heading},complete:()=>{
      state.hand=taking?item:null;
      if(slot){slot.board=taking?null:item;item.slot=taking?null:slot;state.count+=taking?-1:1;}
      state.engaged=!!(state.hand||state.count);
    }};
  };
  const preview=new T.Mesh(new T.BoxGeometry(.652,.012,1.192),new T.MeshBasicMaterial({
    color:0xffc466,opacity:.13,transparent:true,depthWrite:false}));
  scene.add(preview);
  state.draw=(m,p,height)=>{
    const candidate=state.hand&&!m&&state.action(p);
    preview.visible=candidate?.[0]==='fit';
    if(preview.visible){
      const q=candidate[2];
      preview.position.set(q.x,q.z,-q.y);preview.rotation.y=-q.a;
    }
    const moving=m?.kind==='panel'?m:null;
    let result;
    for(const b of boards){
      const g=b.g;
      if(b!==state.hand&&b!==moving?.item){
        const q=b.slot||rackPoint(b.index);
        g.position.set(q.x,q.z,-q.y);g.rotation.set(q.tilt||0,-q.a,0,'YXZ');
        g.scale.x=b.slot?(2*q.w-.004)/b.width:1;
        continue;
      }
      const u=moving?(moving.taking?1-moving.t:moving.t):0;
      const v=smooth((u-.2)/.5),q=moving?.q||p;
      const angle=Math.atan2(Math.sin(q.a-p.a),Math.cos(q.a-p.a));
      const delta=Math.atan2(Math.sin(2*angle),Math.cos(2*angle))/2;
      const a=p.a+(q.tilt?angle:delta)*v;
      const reach=.495,dx=p.x+reach*Math.sin(p.a),dy=p.y+reach*Math.cos(p.a);
      const extend=q.tilt?v:smooth((u-.34)/.36);
      const y=height+.06+p.height,up=q.tilt?v:smooth((u-.20)/.24);
      g.position.set(dx+(q.x-dx)*extend,y+((q.z||0)-y)*up+.145*Math.sin(v*Math.PI),-dy-(q.y-dy)*extend);
      g.rotation.set(1.16+((q.tilt||0)-1.16)*v,-a,0,'YXZ');
      g.scale.x=q.w?1+((2*q.w-.004)/b.width-1)*v:1;
      result={mesh:g,b,grip:1-smooth((u-.7)/.28),bend:0};
    }
    return result;
  };
  state.reset();return state;
}
