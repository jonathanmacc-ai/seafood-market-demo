// Shop coordinates: x across, y along the aisle, z is the supporting surface.
import {taps,drains,hits,circle} from './pallet.mjs?v=33v';
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const offset=(p,d)=>({x:p.x+d*Math.sin(p.a),y:p.y+d*Math.cos(p.a),a:p.a});
const dims=(w,h)=>({w:w/2+.004,h:h/2+.004});
const carton=dims(.36,.28),pail=dims(.33,.33);
const footprint=(q,item)=>({...q,...item});
// Clear work surfaces from the shop mesh. Keep the taps, glass, pans and
// raised dividers out of the usable rectangles, even when approached sideways.
const surfaces=[
 [2.66,3.24,8.70,9.39,1.123],[4.22,4.80,8.70,9.39,1.123],
 [3.27,4.19,8.84,9.29,.976],[5.28,6.02,8.90,9.47,1.316],
 [-1.2,-.6,1.58,2.17,.956],[-1.21,-.656,5.49,6.07,.968],
 [-1.17,-.67,2.83,3.39,1.046],[3.98,5,-.29,.39,.881],
 [.98,2.14,.64,1.155,1.091],[6.47,7.23,2.13,3.85,.881],
 [7.055,7.43,2.78,6.37,.931],[6.66,7.98,1,1.46,.917],
 [-.29,.75,1.19,1.47,.765],
 [.98,2.14,1.26,6.97,1.212],[2.14,6.25,6.46,7.62,1.212]
];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function handling(T,f,parts,shop,stance,closing){
  const fixed=[];
  for(const ob of shop.children){
    if(!/^(Market fish|Hairtail tray|Scale arm|Weighing pan|Ice divider|綠色膠隔板|\d\d · |Corner salmon|Snap lid|White pail|Spout|Rinse hose|Sprayer|Board\b|Shellfish|Wrapped fish|Wrapper base)/.test(ob.name))continue;
    if(/^(Rinse hose|Sprayer)/.test(ob.name)){
      // Only the length of hose at working height blocks the worktop.
      ob.updateWorldMatrix(true,true);
      const point=new T.Vector3(),seen=new Set();
      ob.traverse(m=>{
        if(!m.isMesh)return;
        const v=m.geometry.attributes.position;
        for(let i=0;i<v.count;i++){
          point.fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld);
          if(point.y<.95||point.y>1.51)continue;
          const ix=Math.round(point.x*25),iy=Math.round(-point.z*25),iz=Math.round(point.y*25);
          const cell=[ix,iy,iz].join();
          if(seen.has(cell))continue;
          seen.add(cell);
          fixed.push({x:ix/25,y:iy/25,w:.021,h:.021,a:0,z:iz/25-.02,top:iz/25+.02});
        }
      });
      continue;
    }
    const {min:l,max:u}=new T.Box3().setFromObject(ob,true);
    fixed.push({x:(l.x+u.x)/2,y:-(l.z+u.z)/2,w:(u.x-l.x)/2,h:(u.z-l.z)/2,a:0,z:l.y,top:u.y});
  }
  function vehicle(site,slot,level){
    const q=site==='green'?offset(f.green,.224):site==='board'?offset(f.board,slot*.18):f.cart;
    return {x:q.x,y:q.y,a:q.a,site,slot,level,z:(site==='green'?.02:site==='board'?.136+f.lift:.73)+.227*level};
  }
  const onVehicle=q=>q&&['board','cart','green'].includes(q.site);
  function current(q){return onVehicle(q)?vehicle(q.site,q.slot,q.level):q}
  const home=b=>({...b.home,a:-b.angle,z:b.center.y-b.h,site:'home'});
  const basketSize=b=>dims(b.width,b.depth);
  function occupied(exclude){
    const list=[];
    for(const b of f.baskets)if(b!==exclude&&b!==f.ice.basket)list.push(footprint(current(b.ground)||home(b),basketSize(b)));
    for(const b of f.boxes)if(b!==exclude&&b.spot)list.push(footprint(b.spot,carton));
    for(const q of f.ice.pailTops)if(q)list.push(footprint(q,pail));
    return list;
  }
  function surface(p,size,b){
    const used=occupied(b),aim=offset(p,.51);
    const free=q=>!used.some(u=>Math.abs(u.z-q.z)<.4&&hits(q,u))
      &&!fixed.some(u=>u.top>q.z+.012&&u.z<q.z+.27&&hits(q,u))
      &&!closing.blocked(q);
    let best,score=Infinity;
    for(const [l,r,d,u,z] of surfaces){
      if(Math.hypot(p.x-clamp(p.x,l,r),p.y-clamp(p.y,d,u))>.69)continue;
      for(const a of [0,Math.PI/2]){
        const w=a?size.h:size.w,h=a?size.w:size.h;
        if(l+w>r-w||d+h>u-h)continue;
        for(const slide of [0,.09,-.09,.18,-.18,.27,-.27,.36,-.36,.45,-.45]){
          const along=Math.abs(p.x-clamp(p.x,l,r))<Math.abs(p.y-clamp(p.y,d,u));
          const x=clamp(aim.x+(along?slide:0),l+w,r-w),y=clamp(aim.y+(along?0:slide),d+h,u-h);
          const q={x,y,z,a,...size,site:'table'},cost=distance(aim,q)+distance(p,q)*.26+.045*(1-Math.abs(Math.cos(a-p.a)));
          if(cost<score&&distance(p,q)<.96&&distance(aim,q)<.75&&free(q)){best=q;score=cost;}
        }
      }
    }
    if(b){
      const q=footprint(home(b),size);
      if(distance(p,q)<b.reach&&distance(aim,q)<.78&&!used.some(u=>Math.abs(u.z-q.z)<.35&&hits(q,u)))return q;
    }
    return best;
  }
  function deck(p,size){
    if(f.tilt||f.lift!==Number(f.raised)*.12)return;
    let best,score=Infinity;
    for(const site of ['board','cart','green']){
      const slots=site==='board'?[-1,1]:[0];
      for(const slot of slots){
        const stack=f.stack(site).filter(b=>b.slot===slot);
        const q=vehicle(site,slot,stack.length),d=distance(p,q);
        if(q.z>1.23||d>1.07||!f.reach(p,q))continue;
        if(f.baskets.some(b=>b.ground?.site===site&&hits(footprint(q,size),footprint(current(b.ground),basketSize(b)))))continue;
        if(site==='board'&&size.h>.21&&f.stack(site).some(b=>b.slot!==slot))continue;
        const cost=d+.5*stack.length+.5*distance(offset(p,.45),q);
        if(cost<score){best=q;score=cost;}
      }
    }
    return best;
  }
  function floor(p,size){
    for(const d of [.51,.62,.45])for(let j=0;j<15;j++){
      const a=p.a+Math.ceil(j/2)*(j%2?1:-1)*Math.PI/14;
      const q={...offset({...p,a},d),...size,z:.004,site:'floor'};
      if(!f.ice.valid(q)||hits(q,f.ice.bin)||!f.reach(p,q))continue;
      if([...drains,...taps].some(([x,y])=>circle(q,x,y,.16)))continue;
      return q;
    }
  }
  function target(p,kind,ground=false){
    const s=f.ice,b=kind==='basket'?s.basket:null,size=b?basketSize(b):kind==='v'?pail:carton;
    if(!ground){
      if(kind==='v'){
        const index=s.nearTap(p);
        if(index>=0){
          const [x,y]=taps[index];
          return s.clearSpot(x,y)?{x,y,z:0,a:p.a,site:'tap',index}:null;
        }
      }
      const support=kind!=='v'&&deck(p,size);
      if(support)return support;
      const q=surface(p,size,b);
      if(q)return q;
    }
    return floor(p,size);
  }
  function pickup(p,kind,site){
    const s=f.ice;
    if(kind==='basket'){
      const b=s.nearBasket(p);
      if(b)return [b,current(b.ground)||home(b)];
    }else if(kind==='v'){
      const id=s.nearBucket(p);
      if(id>=0){
        const [x,y]=f.pails[id];
        return [id,s.pailTops[id]||{x,y,z:0,a:p.a,site:'floor'}];
      }
    }else{
      const b=site==='floor'?f.groundBox(p):site==='board'?f.boardStack(p,false)?.boxes[0]:f.stack(site)[0];
      if(b&&!covered(b))return [b,b.spot||vehicle(b.site,b.slot,b.level)];
    }
  }
  function covered(b){
    return f.baskets.some(v=>onVehicle(v.ground)&&v.ground.site===b.site&&v.ground.slot===b.slot);
  }
  function begin(p,kind,site,ground=false){
    const s=f.ice,held=kind==='basket'?s.basket:kind==='v'?(s.bucket<0?null:s.bucket):f.handBox;
    const taking=held==null;
    const [item,q]=taking?pickup(p,kind,site)||[]:[held,target(p,kind,ground)];
    if(!q||item==null)return;
    const end=stance(p,q)||{...p,a:Math.atan2(q.x-p.x,q.y-p.y)};
    const complete=()=>{
      if(kind==='basket'){
        s.basket=taking?item:null;item.ground=taking||q.site==='home'?null:q;
        f.pails[item.index]=!taking&&q.site==='floor'?[q.x,q.y,item.radius]:[-100,-100];
      }else if(kind==='v'){
        if(taking){
          const i=s.sites.indexOf(item);if(i>=0)s.sites[i]=-1;
        }else if(q.site==='tap'){
          s.sites[q.index]=item;
          if(s.water[item]<1){s.leak[q.index]=0;s.due[q.index]=false;}
        }
        s.bucket=taking?item:-1;
        s.pailTops[item]=!taking&&q.site==='table'?q:null;
        f.pails[item]=taking||q.site==='table'?[-100,-100]:[q.x,q.y];
      }else{
        Object.assign(item,taking?{site:'hands',level:0,slot:0,spot:null}:
          {site:q.site,level:q.level||0,slot:q.slot||0,spot:onVehicle(q)?null:q});
      }
    };
    return {kind,item,q,taking,end,start:p,t:0,duration:q.z<.35?1.32:1.03,complete};
  }
  // The hands meet the stationary load before lifting. At the other end
  // the base lands first, then the hands open and the knees straighten.
  function pose(m,p,height,apron){
    const {kind,item,q,taking,t}=m;
    const u=taking?1-t:t,b=kind==='basket'?item:null,bucket=kind==='v';
    const reach=b?Math.max(.378,apron+.038+b.depth/2):bucket?.429:.377;
    const hold=offset(p,reach),start=p.height+(bucket?.523:b?height+.02-b.h*2:height-.095);
    const move=smooth((u-.21)/.48),extend=smooth((u-.22)/.39);
    const grip=1-smooth((u-.69)/.26),bend=clamp(1-q.z/(bucket?.71:1.07),0,1)*smooth((u-.2)/.47)*(1-smooth((u-.75)/.25));
    const angle=q.a-p.a,turn=Math.atan2(Math.sin(2*angle),Math.cos(2*angle))*.5;
    const rise=.115*Math.sin(Math.PI*move);
    const top=q.site==='table'&&q.z>.8;
    const v=top?(start<q.z?smooth((u-.19)/.26):smooth((u-.36)/.33)):move;
    const at={x:hold.x+(q.x-hold.x)*extend,y:hold.y+(q.y-hold.y)*extend,
      z:start+(q.z-start)*v+rise,a:p.a+turn*extend};
    if(bucket){f.ice.movingPail={id:item,...at,grip};return {bucket:true,bend,grip,at}}
    const mesh=b?b.g:parts.boxes[f.boxes.indexOf(item)];
    mesh.position.set(at.x,at.z+(b?b.h:0),-at.y);
    mesh.rotation.set(b?0:.095*(1-move),-at.a,0,'YXZ');
    return {mesh,b,bend,grip};
  }
  return {begin,target,pose,covered};
}
