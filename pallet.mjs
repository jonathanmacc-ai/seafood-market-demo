import {localPoint,overlaps} from './trolley.mjs?v=32';

// Leave the corner clear to swing the hand truck out past the tank.
export function parkMop(shop){
  for(const child of shop.children)
    if(/^Mop( bucket| strands)?(\.\d+)?$/.test(child.name))child.position.x-=.82;
}

// Both renderers batch these parts with the same shop material slots.
export function palletJack(T,shop) {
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
    box(orange,.941,.092,z,1.202,.044,.132);
    box(orange,.94,.063,z+.058,.99,.042,.015);
    box(orange,.94,.063,z-.058,.99,.042,.015);
    axle(iron,.344,.077,z,.03,.13);
    box(orange,1.50,.154,z,.128,.144,.144);
    shaft(orange,[1.46,.113,z],[1.57,.326,z*.65],.068,.048);
  }
  box(orange,1.545,.236,0,.12,.142,.431);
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
    axle(rubber,1.703,.091,side*.052,.091,.077);
    axle(steel,1.703,.091,side*.095,.051,.012);
    axle(iron,1.703,.091,side*.104,.019,.012);
    shaft(steel,[1.61,.18,side*.10],[1.775,.201,side*.054],.018);
  }
  box(iron,1.646,.264,0,.01,.064,.105);
  plate(iron,1.707,.192,0,.084,.086);
  plate(steel,1.707,.27,0,.028,.094);
  plate(iron,1.707,.261,0,.043,.075);
  axle(iron,1.78,.22,0,.04,.16);
  shaft(iron,[1.78,.22,0],[1.85,.787,0],.025);
  shaft(orange,[1.803,.416,0],[1.813,.50,0],.026);
  for(const side of [-1,1]){
    shaft(rubber,[1.85,.787,0],[1.88,.85,.16*side],.019);
    shaft(rubber,[1.88,.85,.16*side],[1.91,.96,.16*side],.019);
    shaft(rubber,[1.91,.96,.16*side],[1.915,.991,.128*side],.019);
  }
  axle(rubber,1.915,.991,0,.021,.274);
  shaft(steel,[1.88,.85,0],[1.91,.922,0],.01);
  axle(iron,1.91,.921,0,.011,.14);
  box(73,1.7,.001,0,.24,.001,.24);
  finish('Jack',1.7);

  // Build in side elevation. Frame and load pitch about the wheel axle.
  const green=107;
  for(const side of [-1,1]){
    const z=side*.17;
    shaft(green,[-.057,-.102,z],[-.057,.95,z],.018);
    shaft(green,[-.057,.765,z],[.066,.93,side*.13],.017);
    shaft(rubber,[.046,.903,side*.137],[.087,.96,side*.125],.023);
    shaft(green,[0,0,z],[-.058,.192,z],.016);
    box(green,-.075,-.071,z,.082,.074,.015);
  }
  const bend=t=>[-.057,.95+.17*Math.sin(t),.17*Math.cos(t)];
  for(let i=0;i<18;i++)shaft(green,bend(i*Math.PI/18),bend((i+1)*Math.PI/18),.018);
  for(const h of [.02,.287,.55,.804])axle(green,-.057,h,0,.014,.344);
  axle(steel,0,0,0,.018,.504);
  box(green,-.235,-.119,0,.39,.018,.43);
  box(steel,-.427,-.121,0,.015,.012,.43);
  finish('Green');
  for(const side of [-1,1]){
    axle(rubber,0,0,side*.222,.13,.066);
    axle(green,0,0,side*.257,.085,.008);
    axle(steel,0,0,side*.265,.033,.015);
    for(let j=0;j<5;j++){
      const t=j*2*Math.PI/5;
      axle(iron,.059*Math.sin(t),.059*Math.cos(t),side*.262,.007,.005);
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
const truck=q=>rect(q,.274,.293,.143), pump=q=>rect(q,.246,.82,.57);
function circle(q,x,y,r=.21){
  const c=Math.cos(q.a),s=Math.sin(q.a),dx=x-q.x,dy=y-q.y;
  return Math.max(0,Math.abs(c*dx-s*dy)-q.w)**2+Math.max(0,Math.abs(s*dx+c*dy)-q.h)**2<r*r;
}
function hits(q,b){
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
  return q.x-w>=-1.2&&q.x+w<=8.39&&q.y-h>=-1.79&&q.y+h<=10.87&&
    !cases.some(r=>hits(q,r))&&!pails.some(([x,y])=>circle(q,x,y,.16));
}
export class Freight {
  constructor(fixtures,pails,cart,freeFloor){
    this.cases=fixtures.map(([l,r,b,t])=>rect(pose((l+r)/2,(b+t)/2,0),(r-l)/2,(t-b)/2));
    this.pails=pails;this.cart=cart;this.freeFloor=freeFloor;
    this.reset();
  }
  reset(){
    this.green=pose(6.56,10.32);this.jack=pose(2.91,-.59);this.board=pose(.83,-.59);
    this.lastBox=null;this.held='';this.box='cart';this.raised=this.blocked=false;
    this.detent=this.tilt=this.lift=this.roll=this.speed=0;
  }
  blocks(x,y,r){return circle(truck(this.green),x,y,r)||circle(pump(this.jack),x,y,r)||circle(deck(this.board),x,y,r);}
  clearCart(q,x,y){
    const c=flat(q);
    return !this.blocks(x,y,.21)&&!hits(c,truck(this.green))&&!hits(c,pump(this.jack))&&!hits(c,deck(this.board));
  }
  grip(key){return localPoint(this[key],0,key==='green'?-.733:-.592);}
  near(x,y,clear){
    if(this.box==='hands')return '';
    for(const key of ['green','jack']){
      const [u,v]=this.grip(key);
      if(Math.hypot(x-u,y-v)<.49&&clear(u,v))return key;
    }
    return '';
  }
  support(x,y){
    if(this.held||this.cart.held||this.lift!==Number(this.raised)*.12||this.tilt)return '';
    let best='',distance=Infinity;
    for(const key of ['cart','green','board']){
      if(this.box!=='hands'&&this.box!==key)continue;
      const q=key==='green'?offset(this.green,.23):this[key],d=Math.hypot(x-q.x,y-q.y);
      if(d>=distance||d>({cart:1,green:1.02,board:1.04})[key])continue;
      // Do not reach through the glass, tank or wall to the load.
      let clear=true;
      for(let i=1;i<25;i++)if(!this.freeFloor(x+(q.x-x)*i/25,y+(q.y-y)*i/25,.035)){clear=false;break;}
      if(clear){distance=d;best=key;}
    }
    return best;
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
    const approach=(v,t,d)=>v+Math.max(-d,Math.min(d,t-v));
    const old=this.tilt,h=this.lift;
    this.tilt=approach(old,this.held==='green'?.32:0,dt*1.28);
    this.lift=approach(h,this.raised?.12:0,dt*.32);
    return old!==this.tilt||h!==this.lift;
  }
  drive(forward,right,dt){
    const green=this.held==='green',q=this[this.held],cart=flat(this.cart);
    if(green?this.tilt<.32:this.lift!==(this.raised?.12:0))return;
    const n=Math.ceil(dt*120),h=dt/n;
    this.blocked=false;
    for(let i=0;i<n;i++){
      const target=forward*(green?1.32:this.raised?.92:1.1);
      const accel=(Math.abs(target)<Math.abs(this.speed)||target*this.speed<0?4:2)*h;
      this.speed+=Math.max(-accel,Math.min(accel,target-this.speed));
      const ds=this.speed*h;
      let da=right*h*(green?1.8:1.22);
      // Give the player a moment to release steering when lined up with the aisle.
      if(green&&q.x>7.4&&q.y>10&&Math.abs(forward)<.04){
        const delta=Math.atan2(-Math.sin(q.a),Math.cos(q.a));
        if(this.detent>0){this.detent=da?Math.max(0,this.detent-h):0;da=0;}
        else if(delta*da>0&&Math.abs(delta)<=Math.abs(da)){da=delta;this.detent=.32;}
      }else this.detent=0;
      if(!ds&&!da)continue;
      let next=offset({...q,a:q.a+da},ds),board=this.board;
      const fixed=green?pump(this.jack):truck(this.green);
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
      const [x,y]=localPoint(next,0,green?-.733:-.592);
      const valid=b=>fits(b,this.cases,this.pails)&&!hits(b,cart)&&!hits(b,fixed);
      if(!valid(body)||(green?hits(body,base):this.raised&&!valid(base))||
         !this.freeFloor(x,y)||circle(fixed,x,y)||circle(base,x,y)||overlaps(this.cart,x,y,.21)){
        this.speed=0;this.blocked=true;break;
      }
      Object.assign(q,next);this.board=board;
      if(green)this.roll+=ds/.13;
    }
  }
  draw(parts,player){
    function place(m,q,h=0,p=0){
      m.position.set(q.x,h,-q.y);m.rotation.set(p,-q.a,0,'YXZ');
    }
    place(parts.Green,this.green,.13,this.tilt);
    place(parts.Tyres,this.green,.13,-this.roll);
    place(parts.Jack,this.jack);
    place(parts.Forks,this.jack,this.lift);
    place(parts.Links,this.jack,.04);parts.Links.scale.y=1+this.lift/.04;
    place(parts.Board,this.board,this.lift);
    const box=parts.Carton;
    if(this.lastBox!==this.box){
      this.transfer=this.lastBox?{from:box.position.clone(),angle:box.rotation.y,start:performance.now()}:null;
      this.lastBox=this.box;
    }
    if(this.box==='hands')place(box,offset(player,.377),.722);
    if(this.box==='board')place(box,this.board,.136+this.lift);
    if(this.box==='cart')place(box,this.cart,.73);
    if(this.box==='green'){
      place(box,this.green,.13,this.tilt);box.translateZ(-.24);box.translateY(-.11);
    }
    if(this.transfer){
      const {from,angle,start}=this.transfer;
      const t=Math.min(1,(performance.now()-start)/330),u=t*t*(3-2*t);
      box.position.lerp(from,1-u);box.position.y+=.14*Math.sin(Math.PI*u);
      const da=angle-box.rotation.y;
      box.rotation.y+=Math.atan2(Math.sin(da),Math.cos(da))*(1-u);
      if(t===1)this.transfer=null;
    }
  }
}
