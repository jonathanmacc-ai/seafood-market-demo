import {buildIce} from './ice-models.mjs?v=33g';
import {localPoint,overlaps} from './trolley.mjs?v=33v';

// Leave the corner clear to swing the hand truck out past the tank.
export function parkMop(shop,mobile=false){
  for(const child of [...shop.children])
    if(/^Mop( bucket| strands)?(\.\d+)?$/.test(child.name)){
      if(mobile)shop.remove(child);else child.position.x-=.82;
    }
}

// Both renderers batch these parts with the same shop material slots.
export function palletJack(T,shop) {
  // Leave turning room for the load and operator on both sides of the glazing.
  const chiller=/^(Back panel|Bag dispenser|Bagged fish|Basket sides|Black front|Box liner|Canopy|Chiller base|Chiller lip|Chiller strip|Clear wrap|End panel|Foam tray|Glass end|Packing basket|Price label|Shelf|Shelf edge|Shelf light|Side glass|Vent grille|Wrapped fish)(\.\d+)?$/;
  const iceTable=/^(Bin\.002|Bin lip\.00[45]|Ice (bed|chips|surface)\.005|Tray\.005|Rim\.02[0-3]|Shellfish\.00[12]|Slotted basket\.01[23]|Packing station side)$/;
  for(const obj of shop.children){
    const n=obj.name,q=obj.position;
    if(/^(Drain|Grate|Ring)(?:\.\d+)?$/.test(n)){
      const centre=new T.Box3().setFromObject(obj,true).getCenter(new T.Vector3());
      const i=bakedDrains.findIndex(([x,y])=>Math.hypot(centre.x-x,centre.z+y)<.09);
      if(i>=0)q.z+=bakedDrains[i][1]-drains[i][1];
    }
    if(/^(Grocery (back|stock)|Shelf labels|Aisle (shelves|upright|light|fascia))/.test(n))q.z+=2.15;
    if(/^(Left window|Entrance glazing trim|Glazing upright|Glass partition frame|Transom)/.test(n)){
      q.z+=.65;
      if(n==='Left window'||n==='Entrance glazing trim'){
        q.x=.06+(q.x-.06)*5/5.6;obj.scale.x*=5/5.6;
      }
      if(n==='Glazing upright.002')q.x-=.6;
    }
    if(iceTable.test(n)){q.x-=.6;q.z+=.65;}
    if(chiller.test(n)&&q.z> -1.18){
      const k=1-.6/2.38;
      q.x=2.17+(q.x-2.17)*k;obj.scale.x*=k;q.z+=.65;
    }
    if(n==='Caution base'||n==='Caution sign')q.x+=.82;
    if(n==='Shop floor'||n==='Shop floor.001'){
      // Only extend the sales floor. The tiles recessed beneath the timber
      // must stay registered to the original joint at row 25.
      const seam=-25*.305,front=6*.305;
      for(const mesh of obj.children){
        const v=mesh.geometry.attributes.position;
        for(let i=0;i<v.count;i++){
          const z=v.getZ(i);
          if(z>seam)v.setZ(i,z+2.15*(z-seam)/(front-seam));
        }
        v.needsUpdate=true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
      }
    }
    if(['Subfloor','Drop ceiling','Acoustic panels','End return'].includes(n)){
      const length={Subfloor:11.7,'Drop ceiling':11.6,'Acoustic panels':11.6,'End return':2.29}[n];
      q.z+=1.075;obj.scale.z*=(length+2.15)/length;
    }
  }
  const groups={},mats=shop.shopMaterials;
  const wood=39,grain=42,orange=98,steel=22,iron=27,rubber=51;
  const batches=new Map();
  function part(g,id,x,y,z,q){
    if(q)g.applyQuaternion(q);
    g.translate(x,y,z);
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push(g);
  }
  const box=(id,x,y,z,l,h,w)=>part(new T.BoxGeometry(l,h,w),id,x,y,z);
  function shaft(id,a,b,r,r2=r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
    part(new T.CylinderGeometry(r2,r,v.length(),16),id,...start.lerp(end,.5).toArray(),q);
  }
  function axle(id,x,y,z,r,w){shaft(id,[x,y,z-w/2],[x,y,z+w/2],r);}
  const plate=(id,x,y,z,r,h)=>shaft(id,[x,y-h/2,z],[x,y+h/2,z],r);
  // Deck boards, bearing blocks and bottom runners with clearance for the forks.
  for(const z of [-.341,0,.341]){
    box(wood,.83,.011,z,1.2,.022,.106);
    for(const x of [.292,.83,1.368])box(wood,x,.068,z,.124,.092,.106);
  }
  for(let i=0;i<9;i++){
    const x=.297+i*.1333;
    box(wood,x,.125,0,.117,.022,.79);
    for(const z of [-.34,0,.34])for(const d of [-1,1])plate(iron,x+.033*d,.1364,z,.0036,.001);
    for(let k=0;k<4;k++){
      const offset=Math.sin(35*i+12*k);
      box(grain,x+.046*offset,.13615,.1*Math.sin(i+k),.0011,.0003,.22+.32*Math.abs(offset));
    }
  }
  finish('Board',.83);
  for(const side of [-1,1]){
    const z=side*.17;
    box(orange,.966,.092,z,1.152,.044,.132);
    plate(orange,.39,.092,z,.066,.044);
    box(23,.535,.115,z,.117,.003,.081);
    box(30,.523,.117,z,.052,.002,.062);
    box(iron,.596,.115,z,.028,.004,.078);
    box(orange,.94,.063,z+.058,.99,.042,.015);
    box(orange,.94,.063,z-.058,.99,.042,.015);
    axle(iron,.344,.077,z,.03,.13);
    box(orange,1.50,.154,z,.128,.144,.144);
    part(new T.BoxGeometry(.291,.067,.112).rotateZ(.91),orange,1.516,.22,z);
    axle(steel,1.47,.178,z,.019,.149);
  }
  box(orange,1.568,.312,0,.127,.052,.44);
  box(orange,1.582,.311,0,.09,.037,.34);
  box(orange,1.647,.311,0,.136,.037,.106);
  plate(iron,1.707,.31,0,.042,.042);
  plate(steel,1.707,.245,0,.026,.15);
  finish('Forks',1.7);
  // Scissor links stretch between the grounded rollers and fork underside.
  for(const z of [-.17,.17])for(const x of [.33,.413])box(steel,x,.02,z,.025,.04,.068);
  finish('Links',1.7);
  for(const side of [-1,1]){
    const z=side*.17;
    for(const x of [.33,.413]){
      axle(rubber,x,.036,z,.036,.105);

    }
  }
  finish('Rollers',1.7);
  for(const side of [-1,1]){
    axle(26,1.703,.091,side*.052,.091,.077);
    axle(rubber,1.703,.091,side*.053,.076,.08);
    axle(steel,1.703,.091,side*.095,.051,.012);
    axle(iron,1.703,.091,side*.104,.019,.012);
    shaft(steel,[1.61,.18,side*.10],[1.775,.201,side*.054],.018);
  }
  box(iron,1.646,.264,0,.01,.064,.105);
  plate(iron,1.707,.192,0,.084,.086);
  plate(steel,1.707,.27,0,.028,.094);
  plate(iron,1.707,.261,0,.043,.075);
  axle(iron,1.78,.22,0,.04,.16);
  part(new T.BoxGeometry(.037,.747,.044).rotateZ(-.154),23,1.838,.592,0);
  for(let i=0;i<5;i++)plate(steel,1.78,.272+.012*i,0,.033,.006);
  for(const side of [-1,1]){
    shaft(23,[1.878,.787,0],[1.889,.841,.112*side],.014);
    shaft(23,[1.889,.841,.112*side],[1.906,.952,.112*side],.014);
    const arc=t=>[1.906+.009*Math.sin(t),.952+.039*Math.sin(t),(.073+.039*Math.cos(t))*side];
    for(let i=0;i<7;i++)shaft(rubber,arc(i*Math.PI/14),arc((i+1)*Math.PI/14),.018);
  }
  axle(rubber,1.915,.991,0,.018,.15);
  shaft(iron,[1.906,.968,0],[1.94,.898,0],.01);
  box(73,1.7,.001,0,.24,.001,.24);
  finish('Jack',1.7);

  // Build in side elevation. Frame and load pitch about the wheel axle.
  const green=107,grips=[];
  for(const side of [-1,1]){
    const z=side*.17;
    shaft(green,[-.057,-.102,z],[-.057,.95,z],.018);
    shaft(green,[-.057,.913,z],[.114,.913,z],.015);
    const start=.033,end=.137,height=.913;
    shaft(rubber,[start,height,z],[end,height,z],.021);
    // Side elevation becomes (-z, height, x) when the frame is batched.
    grips.push(new T.Vector3(-z,height,(start+end)/2));
    shaft(green,[0,0,z],[.063,.183,z],.015);
    shaft(green,[.063,.183,z],[-.057,.36,z],.015);
    box(green,-.075,-.071,z,.082,.074,.015);
  }
  const bend=t=>[-.057,.95+.17*Math.sin(t),.17*Math.cos(t)];
  for(let i=0;i<24;i++)shaft(green,bend(i*Math.PI/24),bend((i+1)*Math.PI/24),.018);
  for(const h of [.02,.287,.55,.804]){
    box(green,-.05,h,0,.015,.035,.344);
    if(h===.804)box(30,-.059,h,0,.002,.031,.172);
  }
  axle(steel,0,0,0,.018,.504);
  box(46,-.235,-.119,0,.39,.018,.43);
  box(steel,-.427,-.121,0,.015,.012,.43);
  finish('Green');
  groups.Green.userData.grips=grips;
  for(const side of [-1,1]){
    axle(rubber,0,0,side*.222,.13,.066);
    axle(46,0,0,side*.255,.108,.009);
    axle(steel,0,0,side*.265,.033,.015);
    for(let j=0;j<5;j++){
      const t=j*2*Math.PI/5;
      shaft(30,[0,0,side*.261],[.104*Math.sin(t),.104*Math.cos(t),side*.261],.006);
    }
  }
  finish('Tyres');

  // Taped carton, folded flaps, shipping labels and two lifting straps.
  box(wood,0,.11,0,.28,.22,.36);
  for(const side of [-1,1]){
    box(wood,0,.222,.091*side,.28,.005,.178);
    box(grain,0,.225,.118*side,.046,.003,.121);
    for(const end of [-1,1])box(107,0,.25,side*.118+end*.054,.024,.05,.006);
    box(107,0,.275,side*.118,.024,.007,.114);
    box(42,side*.141,.108,0,.003,.216,.035);
    box(30,side*.142,.135,.091,.004,.085,.117);
    for(let j=0;j<17;j++)box(iron,side*.145,.124,.045+.0055*j,.002,.039,.001+(j%3)*.001);
    box(107,side*.145,.161,.084,.002,.01,.08);
  }
  box(42,0,.225,0,.282,.002,.036);
  finish('Carton');
  buildIce(T,{box,shaft,part,finish});
  for(const [x,y,h,ax,ay] of taps){
    const start=new T.Vector3(ax,h,-ay),tip=new T.Vector3(x,h,-y);
    const pipe=new T.Mesh(new T.CylinderGeometry(.019,.02,start.distanceTo(tip),12),mats[22]);
    pipe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.clone().sub(start).normalize());
    pipe.position.copy(start.lerp(tip,.5));shop.add(pipe);
    const mouth=new T.Mesh(new T.CylinderGeometry(.023,.022,.077,12),mats[22]);
    mouth.position.set(x,h-.029,-y);shop.add(mouth);
  }
  for(const child of [...shop.children]){
    if(/^(White pail|Wire handle|Pail contact)(?:\.00[1-6])?$/.test(child.name)||child.name==='Nested blue baskets'||(child.name.startsWith('Shadow at base')&&
      new T.Box3().setFromObject(child).getCenter(new T.Vector3()).distanceTo(new T.Vector3(.59,0,-8.72))<.1))shop.remove(child);
  }
  return groups;

  function finish(name,pivot=0){
    const root=groups[name]=new T.Group();
    root.name=name;
    for(const [id,parts] of batches){
      const g=new T.BufferGeometry(),indices=[];
      let count=0;
      for(const piece of parts){
        for(const i of piece.index.array)indices.push(count+i);
        count+=piece.attributes.position.count;
      }
      g.setIndex(indices);
      for(const key of ['position','normal','uv']){
        const a=new Float32Array(count*parts[0].attributes[key].itemSize);
        let i=0;
        for(const piece of parts){const src=piece.attributes[key].array;a.set(src,i);i+=src.length;}
        g.setAttribute(key,new T.BufferAttribute(a,parts[0].attributes[key].itemSize));
      }
      g.translate(-pivot,0,0).rotateY(-Math.PI/2);
      root.add(new T.Mesh(g,mats[id]));
    }
    batches.clear();
  }
}

// Shop coordinates in metres. All distances are from the respective axle.
const pose=(x,y,a=-Math.PI/2)=>({x,y,a});
function offset(q,d){return pose(...localPoint(q,0,d),q.a);}
function rect(q,w,h,d=0){return {...offset(q,d),w,h};}
const deck=q=>rect(q,.395,.60), flat=q=>rect(q,.26,.56);
// Use the actual 530 mm outer tyre span in the narrow storage turn.
const truck=q=>rect(q,.265,.283,.152), pump=q=>rect(q,.246,.82,.57);
export function circle(q,x,y,r=.21){
  const c=Math.cos(q.a),s=Math.sin(q.a),dx=x-q.x,dy=y-q.y;
  return Math.max(0,Math.abs(c*dx-s*dy)-q.w)**2+Math.max(0,Math.abs(s*dx+c*dy)-q.h)**2<r*r;
}
export function hits(q,b){
  const c=Math.abs(Math.cos(q.a-b.a)),s=Math.abs(Math.sin(q.a-b.a));
  const apart=(u,v)=>{
    const dx=u.x-v.x,dy=u.y-v.y,C=Math.cos(u.a),S=Math.sin(u.a);
    return Math.abs(dx*C-dy*S)>=u.w+c*v.w+s*v.h||Math.abs(dx*S+dy*C)>=u.h+c*v.h+s*v.w;
  };
  return !apart(q,b)&&!apart(b,q);
}
function fits(q,cases,pails){
  const C=Math.abs(Math.cos(q.a)),S=Math.abs(Math.sin(q.a));
  const w=C*q.w+S*q.h,h=S*q.w+C*q.h;
  return q.x-w>=-1.2&&q.x+w<=8.39&&q.y-h>=-3.94&&q.y+h<=11.11&&
    !cases.some(r=>hits(q,r))&&!pails.some(([x,y,r=.16])=>circle(q,x,y,r));
}
// Rolling constraint at the midpoint of the two pairs of fork rollers.
// The tiller controls the path of the steering axle, not the deck centre.
const wheelbase=1.7-(.33+.413)/2;
export const jackLimit=Math.PI/4;
function rollJack(q,travel,steer){
  if(!steer)return offset(q,travel);
  const yaw=-travel*Math.sin(steer)/wheelbase;
  const half=yaw/2,chord=travel*Math.sin(half)/half;
  const direction=q.a+steer+half;
  return pose(q.x+chord*Math.sin(direction),q.y+chord*Math.cos(direction),q.a+yaw);
}
export class Freight {
  constructor(fixtures,pails,cart,freeFloor){
    this.cases=fixtures.map(([l,r,b,t])=>rect(pose((l+r)/2,(b+t)/2,0),(r-l)/2,(t-b)/2));
    this.pails=pails;this.cart=cart;this.freeFloor=freeFloor;
    this.reset();
  }
  reset(){
    this.ice=new Ice(this);
    this.green=pose(6.56,10.32);this.jack=pose(2.91,-1.96);this.board=pose(.83,-1.96);
    this.boxes=[['cart'],['green'],['green',1],['board',0,-1],['board',0,1]]
      .map(([site,level=0,slot=0])=>({site,level,slot,spot:null}));
    this.squat=this.transfer=null;this.held='';this.raised=this.blocked=false;
    this.steer=this.tilt=this.lift=this.roll=this.speed=0;
  }
  blocks(x,y,r){return this.boxes.some(b=>b.spot&&circle(b.spot,x,y,r))||circle(truck(this.green),x,y,r)||circle(pump(this.jack),x,y,r)||circle(deck(this.board),x,y,r);}
  tall(x,y,r){
    return circle(this.ice.caddy,x,y,r)||Math.hypot(x-8.21,y-.91)<r+.16||circle(rect(this.green,.25,.092),x,y,r)||circle(rect(this.jack,.216,.225),x,y,r);
  }
  floor(x,y){
    const on=q=>circle(q,x,y,.105);
    let h=0;
    for(const [a,b,r] of this.pails)if(Math.hypot(x-a,y-b)<(r||.16)+.095)h=Math.max(h,r?.18:.38);
    if(on(deck(this.board)))h=Math.max(h,.136+this.lift);
    if(on(pump(this.jack)))h=Math.max(h,.114+this.lift);
    if(on(truck(this.green)))h=Math.max(h,.022);
    for(const b of this.boxes){
      const stack=.227*b.level;
      if(b.site==='floor'&&b.spot&&on(b.spot))h=Math.max(h,.226);
      if(b.site==='board'&&on(rect(this.board,.18,.14,b.slot*.18)))h=Math.max(h,.362+this.lift+stack);
      if(b.site==='green'&&on(rect(this.green,.18,.14,.224)))h=Math.max(h,.246+stack);
    }
    if(on(this.ice.bin))h=Math.max(h,this.ice.full?.33:.29);
    return h;
  }
  clearCart(q,x,y){
    const c=flat(q);
    return this.ice.clear(c)&&!this.blocks(x,y,.21)&&!hits(c,truck(this.green))&&!hits(c,pump(this.jack))&&!hits(c,deck(this.board));
  }
  // A small straight-ahead band lets keys and touch stop near centre
  // without automatically changing the angle of the steering assembly.
  straight(angle=this.steer){return Math.abs(angle)<.045;}
  head(q=this.jack,angle=this.steer){return {...q,a:q.a+angle};}
  grip(key){return localPoint(key==='jack'?this.head():this[key],0,key==='green'?-.733:-.592);}
  near(x,y,clear){
    if(this.handBox||this.squat)return '';
    for(const key of ['green','jack']){
      const [u,v]=this.grip(key);
      if(Math.hypot(x-u,y-v)<.49&&clear(u,v))return key;
    }
    return '';
  }
  get handBox(){return this.boxes.find(b=>b.site==='hands');}
  stack(site){return this.boxes.filter(b=>b.site===site).sort((a,b)=>b.level-a.level);}
  // Two independent stacks along the deck. Fill the empty space before stacking.
  boardStack(p,carrying){
    const stock=this.stack('board');
    const slots=[-1,1].map(slot=>{
      const q=offset(this.board,slot*.18);
      return {slot,boxes:stock.filter(b=>b.slot===slot),distance:Math.hypot(p.x-q.x,p.y-q.y)};
    });
    return slots.filter(s=>carrying||s.boxes.length).sort((a,b)=>
      (carrying?a.boxes.length-b.boxes.length:0)||a.distance-b.distance)[0];
  }
  clearBoxes(q){return !this.boxes.some(b=>b.spot&&hits(b.spot,q));}
  groundBox(p){
    let found=null,best=.91;
    for(const b of this.boxes){
      if(!b.spot)continue;
      const q=b.spot,d=Math.hypot(p.x-q.x,p.y-q.y);
      if(b.site==='table'?d>1.01:(d>.9||!this.reach(p,q)))continue;
      const score=d-.32*((q.x-p.x)*Math.sin(p.a)+(q.y-p.y)*Math.cos(p.a));
      if(score<best||!found){found=b;best=score;}
    }
    return found;
  }
  reach(p,q){
    for(let j=1;j<20;j++){
      const x=p.x+(q.x-p.x)*j/20,y=p.y+(q.y-p.y)*j/20;
      if(!this.freeFloor(x,y,.035)||circle(this.ice.caddy,x,y,.03))return false;
    }
    return true;
  }
  openSpot(p){
    const s=this.ice;
    for(const turn of [0,.26,-.26,.52,-.52,.78,-.78,1.05,-1.05,1.31,-1.31,1.57,-1.57]){
      const q=rect({...p,a:p.a+turn},.187,.15,.5);
      if(!this.reach(p,q)||hits(q,s.bin)||!s.valid(q))continue;
      if([...drains,...taps].some(([x,y])=>circle(q,x,y,.165)))continue;
      return q;
    }
  }
  support(p){
    if(this.squat||this.held||this.cart.held||this.lift!==Number(this.raised)*.12||this.tilt)return '';
    const carrying=!!this.handBox;
    if(!carrying&&this.groundBox(p))return 'floor';
    let best='',distance=Infinity;
    for(const key of ['cart','green','board']){
      if(!carrying&&!this.stack(key).length)continue;
      const q=key==='green'?offset(this.green,.23):this[key],d=Math.hypot(p.x-q.x,p.y-q.y);
      if(d>=distance||d>({cart:1,green:1.02,board:1.04})[key]||!this.reach(p,q))continue;
      distance=d;best=key;
    }
    return best;
  }
  moveBox(site,p,stance,meshes){
    if(this.squat||this.held||this.cart.held||this.ice.busy)return false;
    const hand=this.handBox;
    if(site==='floor'){
      const b=hand||this.groundBox(p),q=hand?this.openSpot(p):b?.spot;
      if(!q)return false;
      const end=stance(p,q);
      if(!end)return false;
      // Keep ownership until the lift finishes. Both directions share the contact pose.
      this.squat={box:b,spot:q,pickup:!hand,start:p,end,t:0};
      this.transfer=null;
      return true;
    }
    if(!site||site!==this.support(p))return false;
    const lane=site==='board'?this.boardStack(p,!!hand):null;
    const stack=lane?lane.boxes:this.stack(site),b=hand||stack[0];
    if(!b)return false;
    b.site=hand?site:'hands';b.level=hand?stack.length:0;b.slot=hand&&lane?lane.slot:0;
    const mesh=meshes?.[this.boxes.indexOf(b)];
    this.transfer=mesh?{box:b,t:0,from:mesh.position.clone(),angle:mesh.rotation.y}:null;
    return true;
  }
  bend(){
    const s=this.squat;
    if(!s)return 0;
    const x=Math.min(1,Math.max(0,Math.min((s.t-.18)/.36,(1-s.t)/.38)));
    return x*x*(3-2*x);
  }
  liftPose(){
    const s=this.squat;
    if(!s)return {bend:0,grip:1,z:.377};
    const bend=this.bend(),atBox=s.pickup?s.t<.58:s.t>.58;
    const close=Math.min(1,Math.max(0,(s.t-.42)/.17));
    const grip=s.pickup?close:1-close;
    const distance=Math.hypot(s.end.x-s.spot.x,s.end.y-s.spot.y);
    // The carton is symmetric under a half turn.
    const angle=s.spot.a-s.end.a;
    const roll=Math.atan2(Math.sin(2*angle),Math.cos(2*angle))*.5;
    return {bend,grip,z:.377+(distance-.377)*bend,atBox,angle:roll*bend};
  }
  seated(){
    const centre=offset(this.jack,.87);
    return Math.cos(this.jack.a-this.board.a)>.999&&Math.hypot(centre.x-this.board.x,centre.y-this.board.y)<.001;
  }
  setLift(raised){
    if(this.held!=='jack'||!this.seated()||this.raised===raised)return;
    this.raised=raised;this.speed=0;this.blocked=false;
  }
  animate(dt){
    if(this.transfer){
      this.transfer.t+=dt/.33;
      if(this.transfer.t>=1)this.transfer=null;
    }
    if(this.squat){
      const s=this.squat;
      s.t=Math.min(1,s.t+dt/1.32);
      if(s.t===1){
        Object.assign(s.box,{site:s.pickup?'hands':'floor',level:0,spot:s.pickup?null:s.spot});
        this.squat=null;
      }
      return true;
    }
    const approach=(v,t,d)=>v+Math.max(-d,Math.min(d,t-v));
    const old=this.tilt,h=this.lift;
    this.tilt=approach(old,this.held==='green'?.32:0,dt*1.28);
    this.lift=approach(h,this.raised?.12:0,dt*.32);
    return old!==this.tilt||h!==this.lift;
  }
  drive(forward,right,dt,steerTarget=null){
    const green=this.held==='green',q=this[this.held],cart=flat(this.cart);
    if(green?this.tilt<.32:this.lift!==(this.raised?.12:0))return;
    const n=Math.ceil(dt*120),h=dt/n;
    this.blocked=false;
    const fixed=green?pump(this.jack):truck(this.green);
    const clearOperator=(base,x,y)=>this.freeFloor(x,y)&&!circle(this.ice.bin,x,y)&&
      !circle(fixed,x,y)&&!circle(base,x,y)&&!overlaps(this.cart,x,y,.21);
    for(let i=0;i<n;i++){
      const target=forward*(green?1.32:this.raised?.92:1.1);
      const braking=Math.abs(target)<Math.abs(this.speed)||target*this.speed<0;
      const accel=(braking?(green?4:9):2)*h;
      this.speed+=Math.max(-accel,Math.min(accel,target-this.speed));
      const ds=this.speed*h;
      // Both trucks use the green trolley's reversed horizontal input,
      // including while pulling. The jack tiller pivots at the rear axle.
      const turn=-right*h*1.8;
      let next,board=this.board;
      if(!green){
        // Swing the tiller and twin wheels about the kingpin even at rest.
        // Only rolling turns the deck. Both directions keep the A/D mapping.
        const change=steerTarget===null?turn:Math.max(-1.8*h,Math.min(1.8*h,steerTarget-this.steer));
        const wheel=Math.max(-jackLimit,Math.min(jackLimit,this.steer+change));
        // Check the operator's sweep separately so a stopped fork or pallet
        // cannot lock the steering. Do not move the load during a dry turn.
        if(wheel!==this.steer){
          if(clearOperator(deck(this.board),...localPoint(this.head(q,wheel),0,-.592)))this.steer=wheel;
          else this.blocked=true;
        }
        if(!ds)continue;
        const guided=!this.raised&&hits(pump(q),deck(this.board));
        next=rollJack(q,ds,guided||this.straight()?0:this.steer);
      }else{
        if(!ds&&!turn)continue;
        next=offset({...q,a:q.a+turn},ds);
      }
      if(!green){
        if(this.raised)board=offset(next,.87);
        else if(hits(pump(next),deck(board))){
          // Guide both tines along the runners. Stop at the cross member.
          const dx=board.x-next.x,dy=board.y-next.y,c=Math.cos(board.a),s=Math.sin(board.a);
          const depth=dx*s+dy*c;
          if(Math.abs(dx*c-dy*s)>.043||Math.cos(next.a-board.a)<.998||depth<.84){
            this.speed=0;this.blocked=true;break;
          }
          next=offset(board,-Math.max(.87,depth));
          if(depth<=.87)this.speed=0;
        }
      }
      const body=green?truck(next):pump(next),base=deck(board);
      const [x,y]=localPoint(green?next:this.head(next),0,green?-.733:-.592);
      const valid=b=>this.ice.clear(b)&&fits(b,this.cases,this.pails)&&!hits(b,cart)&&!hits(b,fixed);
      if(!valid(body)||(green?hits(body,base):this.raised&&!valid(base))||
         !clearOperator(base,x,y)){
        this.speed=0;this.blocked=true;break;
      }
      Object.assign(q,next);this.board=board;
      if(green)this.roll+=ds/.13;
    }
  }
  draw(parts,player,carryHeight=1.085){
    function place(m,q,h=0,p=0){
      m.position.set(q.x,h,-q.y);m.rotation.set(p,-q.a,0,'YXZ');
    }
    place(parts.Green,this.green,.13,this.tilt);
    place(parts.Tyres,this.green,.13,-this.roll);
    place(parts.Jack,this.head());place(parts.Rollers,this.jack);
    place(parts.Forks,this.jack,this.lift);
    place(parts.Links,this.jack,.04);parts.Links.scale.y=1+this.lift/.04;
    place(parts.Board,this.board,this.lift);
    for(const [i,b] of this.boxes.entries()){
      const box=parts.boxes[i],s=this.squat;
      if(s&&s.box===b){
        const {bend,z,atBox,angle}=this.liftPose();
        if(atBox)place(box,s.spot);
        else{
          const q=offset(player,z);
          q.a+=angle;
          place(box,q,(carryHeight-.095+player.height)*(1-bend),.095*(1-bend));
        }
      }else if(b.site==='hands')place(box,offset(player,.377),carryHeight-.095+player.height,.095);
      else if(b.spot)place(box,b.spot,b.spot.z||0);
      else{
        const height=.227*b.level;
        if(b.site==='board')place(box,offset(this.board,b.slot*.18),.136+this.lift+height);
        if(b.site==='cart')place(box,this.cart,.73+height);
        if(b.site==='green'){
          place(box,this.green,.13,this.tilt);box.translateZ(-.224);box.translateY(-.11+height);
        }
      }
      // Fold down the top loops when another carton sits on this one.
      const top=!this.baskets?.some(v=>v.ground?.site===b.site&&v.ground.slot===b.slot&&['cart','green','board'].includes(b.site))&&!this.boxes.some(other=>other.site===b.site&&other.slot===b.slot&&other.level>b.level);
      box.children.forEach(m=>{if(m.userData.loops)m.visible=top&&b.site!=='hands'&&s?.box!==b;});
      const tr=this.transfer;
      if(tr&&tr.box===b){
        const t=tr.t,u=t*t*(3-2*t),da=tr.angle-box.rotation.y;
        box.position.lerp(tr.from,1-u);box.position.y+=.105*Math.sin(Math.PI*u);
        box.rotation.y+=Math.atan2(Math.sin(da),Math.cos(da))*(1-u);
      }
    }

  }
}

// Spout x, y, height and where the pipe enters the display, in shop metres.
export const taps=[[5.02,.62,.68,4.86,.34],[6.235,3.56,.68,6.57,3.56],[2.51,.635,.687,2.51,.26]];
export const tapNames=['紅籃冰兜','外側冰兜','魚腩角'];
export const spare=[4.635,.62];
export const bucketHomes=[...taps,spare,[-.58,5.86],[8.08,8.98]];
// Keep the two grates by the risers and bin in the clear part of the aisle.
const bakedDrains=[[4.3,4.35],[-.27,5.25],[3.45,8.47],[5.24,8.47],[7.19,8.47],[1.86,9.02]];
export const drains=bakedDrains.map(([x,y],i)=>[x,i===2||i===3?8.08:y]);
const range=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const machine=pose(.22,1.61);
const rails=[
  [.04,7.65,.04,9.18,1.26,-1.57],[.89,1.97,.89,6.83,1.19,1.57],
  [-.58,1.87,-.58,3.22,.97,-1.57],[-.61,5.48,-.61,7.23,.97,-1.57],
  [2.35,1.46,2.35,5.94,1.18,-1.57],[2.57,6.26,6.19,6.26,1.13,0],
  [2.34,7.71,6.13,7.71,1.05,3.14],[2.62,8.74,6.92,8.74,1.02,0],
  [6.39,2.25,6.39,3.74,.9,1.57],[6.94,4.1,6.94,6.29,1.12,1.57],
  [2.45,.39,3.85,.39,1.12,3.14],[4.07,.48,4.91,.48,.91,3.14],
  [.04,1.68,.62,1.68,1,3.14]
];
function rack(x,y,h,a){return {...pose(x,y,a),h};}
export class Ice {
  constructor(f){
    this.f=f;this.bin=rect(pose(.62,8.61,0),.206,.265);
    this.hook=rack(.04,8.07,1.26,-1.57);this.spade=rack(.87,2.46,1.24,1.57);
    this.tool='';this.full=this.drag=false;this.end=0;this.time=this.scoop=this.pour=0;
    this.caddy=rect(pose(6.60,9.82,Math.PI/2),.181,.215);
    this.clean=null;this.soaked=false;this.roll=0;
    this.dry=!!f.dry;
    this.water=Array(bucketHomes.length).fill(0);
    const first=300+300*Math.random(),order=[0,1,2];
    for(let n=2;n>0;n--){
      const j=Math.floor(Math.random()*(n+1));
      [order[n],order[j]]=[order[j],order[n]];
    }
    this.starts=order.map(slot=>first+1200*slot);
    this.pailTops=Array(bucketHomes.length).fill(null);this.bucket=-1;this.drain=null;
    this.sites=[0,1,2];this.leak=[0,0,0];this.spill=[0,0,0,0];
    this.due=[false,false,false];this.missed=0;
    f.pails.splice(0,bucketHomes.length,...bucketHomes.map(([x,y])=>[x,y]));
    this.basket=null;
    for(const b of f.baskets||[]){
      b.ground=null;
      f.pails[b.index]=[-100,-100];
    }
  }
  // The hands and the rendered pole share one line in actor space.
  stroke(p){
    const c=this.clean,t=c?.t||0;
    const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
    const bend=smooth(t*6)*smooth((1-t)*6);
    const wipe=c?.kind==='wipe'?bend:0,press=c?.kind==='wring'?bend:0;
    const swing=Math.sin(t*4*Math.PI)*wipe,load=Math.sin(t*2*Math.PI)**2*press;
    const reach=c?Math.hypot(c.x-p.x,c.y-p.y):0;
    const z=.57+wipe*(Math.max(.35,Math.min(.87,reach-.32))-.57+.075*Math.cos(t*4*Math.PI))+press*(reach-.57);
    const low=[.205*(1-bend)+swing*.29,.217*(1-bend)+.052*wipe+press*(.54-.145*load)-p.height*bend,z];
    const high=[-.145+.105*bend+.095*swing,1.30-.04*wipe+.09*press-.075*load,.325+.025*wipe+.045*swing+press*(Math.min(.385,reach-.19)-.345)];
    return {low,high,bend,load,press,swing};
  }
  radius(i){
    const t=this.spill[i];
    return .24*Math.min(1,Math.sqrt(t*.45))+.76*Math.sqrt(t/600);
  }
  nearMop(p){
    if(range(p,this.caddy)>.99)return false;
    for(let j=1;j<10;j++)if(!this.f.freeFloor(p.x+(this.caddy.x-p.x)*j/10,p.y+(this.caddy.y-p.y)*j/10,.03,true))return false;
    return true;
  }
  wetSpot(p){
    let closest=-1,best=Infinity;
    for(let i=0;i<3;i++){
      if(!this.spill[i])continue;
      const [x,y]=taps[i],d=Math.hypot(x-p.x,y-p.y);
      if(d>Math.max(1.07,this.radius(i)+.75)||d>=best)continue;
      let clear=true;
      for(let j=1;j<10;j++)if(!this.f.freeFloor(p.x+(x-p.x)*j/10,p.y+(y-p.y)*j/10,.028,true)){clear=false;break;}
      if(clear){best=d;closest=i;}
    }
    return closest;
  }
  pullCart(p,prev){
    const b=this.caddy,d=range(p,b);
    if(d<.50&&d<range(prev,b)-1e-6)return false;
    const a=Math.atan2(p.x-b.x,p.y-b.y),step=Math.max(0,d-.77);
    const dx=step*Math.sin(a),dy=step*Math.cos(a);
    for(const [x,y] of [[dx,dy],[dx,0],[0,dy]])for(const angle of [a,b.a]){
      const q={...b,x:b.x+x,y:b.y+y,a:angle};
      if(range(p,q)>.95||hits(q,this.bin)||!this.valid(q,true))continue;
      this.roll+=Math.hypot(x,y)/.047;
      Object.assign(b,q);return true;
    }
    return d<.95;
  }
  cleanAction(p){
    if(this.clean)return ['',this.clean.kind==='wipe'?'吸水中…':'扭乾中…'];
    if(this.tool==='tow')return ['park','停車放手'];
    if(this.soaked)return this.nearMop(p)?['wring','扭乾地拖']:['i','返黃車扭乾'];
    if(this.wetSpot(p)>=0)return ['wipe','吸水'];
    if(this.nearMop(p))return ['park','放回地拖'];
    return ['i','返黃車'];
  }
  cleaning(k,p){
    if(this.working||this.bucket>=0||this.tool&&!this.mopping)return false;
    const near=this.nearMop(p);
    if(k==='m'){
      if(!near&&!this.mopping||this.soaked)return false;
      if(this.tool==='mop'&&!near)return false;
      this.tool=this.tool==='mop'?'tow':'mop';
    }else if(k==='tow'&&!this.tool&&near)this.tool='tow';
    else if(k==='park'&&this.mopping&&!this.soaked&&(near||this.tool==='tow'))this.tool='';
    else if(k==='wipe'&&this.tool==='mop'&&!this.soaked){
      const i=this.wetSpot(p);if(i<0)return false;
      const [x,y]=taps[i];
      this.clean={kind:k,i,x,y,t:0,duration:1.82,amount:Math.min(200,this.spill[i])};
    }else if(k==='wring'&&this.tool==='mop'&&this.soaked&&near){
      this.clean={kind:k,x:this.caddy.x,y:this.caddy.y,t:0,duration:1.52};
    }else return false;
    return true;
  }
  get mopping(){return this.tool==='tow'||this.tool==='mop';}
  clear(b){return this.f.clearBoxes(b)&&!hits(b,this.bin)&&!hits(b,this.caddy);}
  valid(b,isCaddy=false){
    const f=this.f;
    return f.clearBoxes(b)&&(isCaddy||!hits(b,this.caddy))&&fits(b,f.cases,f.pails)&&![truck(f.green),pump(f.jack),deck(f.board),flat(f.cart)].some(o=>hits(b,o))
      &&[this.hook,this.spade].every(t=>!t||!circle(b,t.x,t.y,t===this.hook?.07:.162))
      &&!(b.x>.84&&b.x<2.33&&b.y>6.95&&b.y<7.3+(b.x-1)*.61);
  }
  pull(p,dt=1/60,prev=p){
    if(this.tool==='tow')return this.pullCart(p,prev);
    if(!this.drag)return true;
    const b=this.bin,d=range(p,b);
    if(d<.46&&d<range(prev,b)-1e-6)return false;
    // The centre trails on a taut link. Pivot the attached end towards the
    // pull, not the worker's heading, even as the worker circles a slack link.
    const gap=Math.max(0,d-.91),dx=(p.x-b.x)*gap/(d||1),dy=(p.y-b.y)*gap/(d||1);
    const limit=(this.full?4.4:5.2)*dt;
    for(const [x,y] of [[dx,dy],[0,dy],[dx,0]]){
      const q={...b,x:b.x+x,y:b.y+y};
      if(range(q,p)>1.04)continue;
      const a=Math.atan2((p.x-q.x)*this.end,(p.y-q.y)*this.end)-b.a;
      const turn=Math.max(-limit,Math.min(limit,Math.atan2(Math.sin(a),Math.cos(a))));
      for(const fraction of [1,.5,0]){
        q.a=b.a+turn*fraction;
        if(this.valid(q)){Object.assign(b,q);return true;}
      }
    }
    return d<=1.04;
  }
  handle(p){
    const b=this.bin,end=this.end||((p.x-b.x)*Math.sin(b.a)+(p.y-b.y)*Math.cos(b.a)>=0?1:-1);
    const [x,y]=localPoint(b,0,end*.246);
    return {x,y,end};
  }
  canHook(p){return this.drag||range(p,this.handle(p))<1.05;}
  freeRack(p){
    let best=.94,spot;
    for(const [x,y,u,v,h,a] of rails){
      const n=Math.ceil(Math.hypot(u-x,v-y)/.07);
      for(let i=0;i<=n;i++){
        const b=rack(x+(u-x)*i/n,y+(v-y)*i/n,this.tool==='spade'?Math.max(1.24,h):h,a),d=range(p,b);
        if(d>=best||this.hook&&range(this.hook,b)<.35||this.spade&&range(this.spade,b)<.35)continue;
        if(circle(this.bin,b.x,b.y,.19)||this.f.pails.some(([x,y])=>Math.hypot(x-b.x,y-b.y)<.36))continue;
        if(this.f.blocks(b.x,b.y,.175)||overlaps(this.f.cart,b.x,b.y,.175))continue;
        spot=b;best=d;
      }
    }
    return spot;
  }
  park(p){
    const spot=this.freeRack(p);
    if(!spot)return false;
    this[this.tool]=spot;this.tool='';this.drag=false;this.end=0;return true;
  }
  // Return a command and its exact prompt together so E and the touch button agree.
  interaction(p,handle,support,delivery=false){
    const f=this.f;
    if(f.held==='jack'&&f.seated()){
      if(f.lift!==(f.raised?.12:0))return ['',f.raised?'升緊卡板':'降緊卡板'];
      return f.raised?['q','降下卡板']:['e','升起卡板'];
    }
    if(f.held||f.cart.held)return ['grip','放手'];
    if(delivery)return ['order'];
    if(this.basket)return ['basket',this.atHome(p)?'放返紅籃原位':'放低紅籃'];
    if(this.mopping)return this.cleanAction(p);
    if(this.working)return ['',this.pour?'倒水中…':'鏟冰中…'];
    if(this.bucket>=0){
      if(this.water[this.bucket]>0&&this.nearDrain(p))return ['v','向前倒水'];
      const site=this.nearTap(p);
      if(site>=0)return ['v','放到'+tapNames[site]+'接水'];
      return ['v','放低水桶'];
    }
    if(this.tool){
      if(this.tool==='spade'&&this.canFill(p)&&!this.full)return ['g','鏟冰落籃'];
      if(this.tool==='hook'&&!this.drag&&this.canHook(p))return ['h','勾藍籃'];
      if(this.freeRack(p))return ['r',this.tool==='spade'?'放低冰鏟':this.drag?'鬆鈎並掛好':'掛好鐵鈎'];
      if(this.drag)return ['h','鬆鈎'];
      return ['i',this.tool==='hook'?'去藍籃':'去製冰櫃'];
    }
    if(f.squat)return ['',f.squat.pickup?'蹲低拎箱…':'蹲低放箱…'];
    if(f.handBox)return support?['b','放上'+({cart:'四轆車',green:'直立車',board:'木卡板'})[support]]:['b','放喺地下'];
    const id=this.nearBucket(p),basket=this.nearBasket(p);
    const dist=id<0?Infinity:this.pailTops[id]?range(p,this.pailTops[id]):Math.hypot(p.x-f.pails[id][0],p.y-f.pails[id][1]);
    if(basket){
      // A bucket may sit next to the tray. Prefer the one directly ahead.
      const score=({x,y})=>{
        const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
        const facing=(dx*Math.sin(p.a)+dy*Math.cos(p.a))/Math.max(.01,d);
        return d-(facing>.975?.54:0);
      };
      if(id<0||score(basket.ground||basket.home)<score(this.pailTops[id]||{x:f.pails[id][0],y:f.pails[id][1]}))return ['basket','拎紅籃'];
    }
    if(id>=0&&dist<.69)return ['v',this.water[id]?'拎水桶':'拎空桶'];
    if(support==='floor')return ['b',f.groundBox(p)?.site==='table'?'搬起紙箱':'蹲低拎箱'];
    // At a trolley handle take the grip. Approach its side to reach the load.
    if(handle)return ['grip','握住'+({cart:'四轆車',green:'直立車',jack:'唧車'})[handle]];
    if(support)return ['b','搬起紙箱'];
    if(id>=0)return ['v',this.water[id]?'拎水桶':'拎空桶'];
    if(this.nearMop(p))return ['tow','拖黃車'];
    const hook=range(p,this.hook)<=.94,spade=range(p,this.spade)<=.94;
    if(hook&&spade){
      // After stowing one tool at the maker, hand off to the next one.
      if(this.canFill(p))return this.full?['h','攞鐵鈎']:['g','攞綠色冰鏟'];
      const score=q=>range(p,q)-.36*((q.x-p.x)*Math.sin(p.a)+(q.y-p.y)*Math.cos(p.a));
      if(score(this.spade)<score(this.hook))return ['g','攞綠色冰鏟'];
    }
    if(hook)return ['h','攞鐵鈎'];
    if(spade)return ['g','攞綠色冰鏟'];
    if(range(p,this.bin)<1.05)return ['i','去攞鐵鈎'];
    return ['order'];
  }
  nearBasket(p){
    let best,score=Infinity;
    for(const b of this.f.baskets||[]){
      const at=b.ground||b.home,d=range(p,at);
      if(d>(b.ground?.site&&b.ground.site!=='floor'?1.1:b.ground?.81:b.reach))continue;
      const cost=d-.24*((at.x-p.x)*Math.sin(p.a)+(at.y-p.y)*Math.cos(p.a));
      if(cost<score){best=b;score=cost;}
    }
    return best;
  }
  atHome(p){return range(p,this.basket.home)<this.basket.reach;}
  moveBasket(p,ground){
    if(!this.basket){
      const b=this.nearBasket(p);
      if(!b||this.busy||this.f.handBox)return false;
      this.basket=b;b.ground=null;this.f.pails[b.index]=[-100,-100];return true;
    }
    const b=this.basket;
    if(!ground&&this.atHome(p)){this.basket=null;return true;}
    for(let j=0;j<16;j++){
      const a=p.a+Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8;
      const x=p.x+.56*Math.sin(a),y=p.y+.56*Math.cos(a);
      if(!this.clearSpot(x,y,b.radius)||taps.some(([u,v])=>Math.hypot(x-u,y-v)<b.radius+.19))continue;
      b.ground={x,y,a};this.f.pails[b.index]=[x,y,b.radius];this.basket=null;return true;
    }
    return false;
  }
  nearBucket(p){
    let id=-1,best=.77;
    for(let i=0;i<this.water.length;i++){
      const [x,y]=this.f.pails[i],q=this.pailTops[i],d=q?range(p,q)*.76:Math.hypot(p.x-x,p.y-y);
      if(d<best){best=d;id=i;}
    }
    return id;
  }
  nearTap(p){
    return taps.findIndex(([x,y],i)=>this.sites[i]<0&&Math.hypot(p.x-x,p.y-y)<.79);
  }
  stopLeaks(){
    this.f.dry=this.dry=true;
    this.leak.fill(0);this.spill.fill(0,0,3);this.due.fill(false);
  }
  flowing(i){return !this.dry&&this.time>=this.starts[i];}
  leaking(i){return this.flowing(i)&&(this.sites[i]<0||this.water[this.sites[i]]>=1);}
  target(){
    if(this.dry)return -1;
    let best=-1;
    for(let i=0;i<3;i++)if(this.sites[i]<0&&(best<0||this.leak[i]>this.leak[best]))best=i;
    return best;
  }
  setDown(p,ground=false){
    const f=this.f,id=this.bucket,site=ground?-1:this.nearTap(p);
    if(site>=0){
      const [x,y]=taps[site];
      if(!this.clearSpot(x,y))return false;
      f.pails[id]=[x,y];this.sites[site]=id;
      if(this.water[id]<1){this.leak[site]=0;this.due[site]=false;}
    }else{
      let spot;
      for(let j=0;j<16;j++){
        const a=(p.a||0)+Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8;
        const x=p.x+.47*Math.sin(a),y=p.y+.47*Math.cos(a);
        if(this.clearSpot(x,y)&&taps.every(([u,v])=>Math.hypot(u-x,v-y)>.37)&&
          drains.every(([u,v])=>Math.hypot(u-x,v-y)>.23)){spot=[x,y];break;}
      }
      if(!spot)return false;
      f.pails[id]=spot;
    }
    this.bucket=-1;return true;
  }
  clearSpot(x,y,r=.18){
    const f=this.f;
    return f.freeFloor(x,y,r)&&!circle(this.caddy,x,y,r)&&!circle(this.bin,x,y,r)&&!f.blocks(x,y,r)&&!overlaps(f.cart,x,y,r)&&
      [this.spade,this.hook].every(t=>!t||Math.hypot(x-t.x,y-t.y)>.31);
  }
  warning(i,translate=value=>value){
    if(!this.flowing(i))return "";
    const id=this.sites[i],w=this.water[id],n=Math.ceil(600-this.leak[i]);
    if(!this.leaking(i))return w>=.82?translate(tapNames[i])+' '+Math.floor(w*100)+'%':'';
    const clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
    return [translate(tapNames[i]),translate(id<0?'缺桶':'滿瀉'),this.due[i]?translate('超時！快換桶'):clock].join(' ');
  }
  nearDrain(p){return drains.find(([x,y])=>Math.hypot(p.x-x,p.y-y)<.85);}
  get busy(){return !!this.basket||this.tool||this.bucket>=0;}
  get working(){return !!this.clean||this.scoop>0||this.pour>0;}
  get pace(){return this.mopping?1.36:this.drag?(this.full?1.29:1.56):this.bucket>=0?1.47:1.65;}
  canFill(p){return range(p,machine)<1.19&&range(this.bin,machine)<1.67&&range(this.bin,p)<1.29;}
  use(k,p){
    if(this.working)return false;
    if(this.basket||k==='basket')return (k==='basket'||k==='r')&&this.moveBasket(p,k==='r');
    if(this.mopping||['m','tow','park','wipe','wring'].includes(k))return this.cleaning(k==='r'?'park':k,p);
    if(k==='r'&&this.bucket>=0)return this.setDown(p,true);
    if(k==='v'&&!this.tool){
      if(this.bucket<0){
        const id=this.nearBucket(p);
        if(id<0)return false;
        const i=this.sites.indexOf(id);if(i>=0)this.sites[i]=-1;
        this.bucket=id;this.f.pails[id]=[-100,-100];return true;
      }
      this.drain=this.nearDrain(p);
      if(this.water[this.bucket]>0&&this.drain){this.stance=null;this.pour=1.18;return true;}
      return this.setDown(p);
    }
    if(this.bucket>=0)return false;
    if(k==='r'&&this.tool)return this.park(p);
    if(!this.tool){
      const key=k==='h'?'hook':'spade';
      if(range(p,this[key])>.94)return false;
      this.tool=key;this[key]=null;return true;
    }
    if(k==='h'&&this.tool==='hook'&&this.canHook(p)){
      this.end=this.drag?0:this.handle(p).end;
      this.drag=!this.drag;return true;
    }
    if(k==='g'&&this.tool==='spade'&&this.canFill(p)&&!this.full){this.scoop=1;return true;}
    return false;
  }
  advance(dt){
    this.time+=dt;
    for(let i=0;i<3;i++){
      if(!this.flowing(i))continue;
      const id=this.sites[i],elapsed=Math.min(dt,this.time-this.starts[i]);
      const missed=id<0?elapsed:Math.max(0,elapsed-(1-this.water[id])*600);
      if(id>=0)this.water[id]=Math.min(1,this.water[id]+elapsed/600+1e-14);
      if(this.leaking(i)){
        this.leak[i]=Math.min(600,this.leak[i]+missed);
        if(this.leak[i]>=600&&!this.due[i]){this.due[i]=true;this.missed++;}
      }
      this.spill[i]=Math.min(600,this.spill[i]+missed);
    }
    this.spill[3]=Math.min(1,Math.max(0,this.spill[3]+dt*(this.pour>.18&&this.pour<.73?2.7:-.63)));
    if(this.clean){
      const c=this.clean,old=c.t;
      c.t=Math.min(1,c.t+dt/c.duration);
      if(c.kind==='wipe'){
        const contact=t=>Math.max(0,Math.min(1,(t-.14)/.73));
        this.spill[c.i]=Math.max(0,this.spill[c.i]-c.amount*(contact(c.t)-contact(old)));
        if(this.spill[c.i]<1e-7)this.spill[c.i]=0;
      }
      if(c.t===1){this.soaked=c.kind==='wipe';this.clean=null;}
    }
    if(this.scoop>0){
      this.scoop=Math.max(0,this.scoop-dt/1.55);
      if(!this.scoop)this.full=true;
    }
    if(this.pour>0){
      this.pour=Math.max(0,this.pour-dt/1.6);
      if(!this.pour)this.water[this.bucket]=0;
    }
  }
}
