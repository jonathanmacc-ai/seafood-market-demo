import {taps,bucketHomes} from './pallet.mjs?v=33v';
export function taskProps(T,scene,parts){
  const drawMop=mopProps(T,scene,parts);
  const sets=bucketHomes.map((_,i)=>Object.fromEntries(['CatchPail','Bail','Level','Warning','Drip'].map(k=>{
    const m=i?parts[k].clone():parts[k];if(i)scene.add(m);return [k,m];
  })));
  const pools=[0,1,2,3].map(i=>[parts.Spill,parts.Ripple].map(m=>{
    const obj=i?m.clone():m;if(i)scene.add(obj);return obj;
  }));
  // Thin transparent film with a bright, moving meniscus at the edge of each ripple.
  const rippleM=new T.MeshStandardMaterial({color:0xe1f6ff,transparent:true,opacity:.62,roughness:.09,metalness:.27,depthWrite:false});
  const spillM=new T.MeshPhysicalMaterial({color:0x49525e,transparent:true,opacity:.41,roughness:.115,metalness:.2,clearcoat:1,depthWrite:false});
  for(const [pool,wave] of pools){
    pool.children[0].material=spillM;
    pool.children[2].material=rippleM;
    wave.children[0].material=rippleM;
  }
  const films=taps.map((_,i)=>{
    const film=i?parts.Flood.clone():parts.Flood;
    if(i)scene.add(film);
    film.children[0].material=spillM;
    return film;
  });
  parts.pails=sets.map(o=>[o.CatchPail,o.Bail]);
  parts.puddles=pools.map(o=>o[0]);
  const vec=(x,y,h)=>new T.Vector3(x,h,-y);
  const up=new T.Vector3(0,1,0);
  const ring=new T.Mesh(new T.RingGeometry(.116,.136,40),new T.MeshBasicMaterial({color:0x73fada,side:T.DoubleSide}));
  parts.waterSpot=ring;
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  return (s,p,grip)=>{
    drawMop(s,p,grip);
    const {Hook,HookBend,Shovel,BlueBin,Flakes,Scatter,Pour}=parts;
    const {bin,water,time,scoop,pour}=s;
    pools.forEach(([pool,wave],i)=>{
      const drain=i===3,source=drain?s.drain:taps[i],size=s.spill[i];
      pool.visible=size>0;wave.visible=pool.visible&&(drain?pour>.05:s.leaking(i));
      if(!drain)films[i].visible=pool.visible;
      if(!source||!pool.visible)return;
      const [x,y]=source;
      pool.position.copy(vec(x,y,drain?.006:.009));wave.position.copy(vec(x,y,.014));
      const t=(time*2.8)%1;
      const scale=drain?Math.sqrt(size):Math.min(1,Math.sqrt(size*.45));
      pool.scale.setScalar(scale);wave.scale.setScalar(scale*(.28+t*.64));
      if(!drain){
        const r=s.radius(i);
        films[i].position.copy(vec(x,y,.004+.0004*i));films[i].scale.set(r,1,r);
      }
    });
    const hand=vec(p.x+.377*Math.sin(p.a),p.y+.377*Math.cos(p.a),p.height+.99);
    const at=vec(bin.x,bin.y,0);
    BlueBin.position.copy(at);Flakes.position.copy(at);
    BlueBin.rotation.y=Flakes.rotation.y=-bin.a;
    Flakes.visible=s.full||scoop>0&&scoop<.32;
    Flakes.scale.y=s.full?1:Math.max(.01,1-scoop/.32);
    const hang=(ob,q)=>{
      ob.position.set(q.x,q.h+.013,-q.y);ob.rotation.set(0,-q.a,0);
    };
    if(s.drag){
      const slot=s.handle(p);
      // The shank pivots above the rim. The J stays threaded under the top bar.
      HookBend.position.copy(vec(slot.x+.042*slot.end*Math.sin(bin.a),slot.y+.042*slot.end*Math.cos(bin.a),.248));
      HookBend.rotation.set(slot.end<0?Math.PI:0,-bin.a,slot.end>0?Math.PI:0,'YXZ');
      const joint=HookBend.position.clone().addScaledVector(up,.084);
      const axis=joint.clone().sub(grip);
      Hook.scale.y=axis.length()/.861;
      Hook.position.copy(joint).addScaledVector(axis,.084/.861);
      Hook.quaternion.setFromUnitVectors(up,axis.normalize());
    }else{
      if(s.hook){hang(Hook,s.hook);Hook.scale.y=1;}
      else{
        const reach=vec(Math.sin(p.a)*.38,Math.cos(p.a)*.38,-.845);
        Hook.position.copy(hand).add(reach);
        Hook.scale.y=reach.length()/.945;
        Hook.quaternion.setFromUnitVectors(up,reach.normalize());
      }
      HookBend.position.copy(Hook.position);
      HookBend.quaternion.copy(Hook.quaternion);
    }
    HookBend.scale.y=s.drag?1:Hook.scale.y;
    Scatter.visible=false;
    if(s.spade)hang(Shovel,s.spade);
    else{
      const aim=vec(Math.sin(p.a)*.38,Math.cos(p.a)*.38,-.68);
      if(scoop){
        const u=1-scoop,blend=Math.min(1,Math.max(0,(u-.24)/.48));
        const tip=vec(.23,1.55,.75).lerp(at.clone().setY(.53),blend);
        tip.y+=.56*Math.sin(Math.PI*blend);
        aim.copy(tip).sub(hand);
        Scatter.visible=u>.19&&u<.88;
        Scatter.position.copy(hand).addScaledVector(aim.clone().normalize(),.68);
        if(u>.64)Scatter.position.lerp(at.clone().setY(.24),Math.pow((u-.64)/.24,2));
      }
      aim.normalize();Shovel.position.copy(hand).addScaledVector(aim,-.43);
      Shovel.quaternion.setFromUnitVectors(up,aim.negate());
    }
    Pour.visible=pour>0&&pour<.8&&pour>.16;
    const drain=s.bucket>=0&&water[s.bucket]>0?s.nearDrain(p):null;
    const site=s.bucket>=0?s.nearTap(p):-1;
    ring.visible=!!drain||site>=0;
    if(ring.visible){
      const [x,y]=drain||taps[site];
      ring.position.copy(vec(x,y,.017));
    }
    sets.forEach(({CatchPail:b,Bail:handle,Level:l,Warning:w,Drip:d},i)=>{
      const [x,y]=s.f.pails[i],held=s.bucket===i,t=1-Math.min(1,pour);
      const frac=water[i]*(held&&pour?Math.max(0,1-t*1.33):1);
      const lean=held&&pour?Math.sin(Math.PI*t):0,forward=.429+.147*lean;
      const moving=s.movingPail?.id===i?s.movingPail:null,top=moving||s.pailTops[i];
      const pivot=top?vec(top.x,top.y,top.z+.295):held?vec(p.x+forward*Math.sin(p.a),p.y+forward*Math.cos(p.a),p.height+.818):vec(x,y,.295);
      handle.position.copy(pivot);handle.rotation.set(held?0:1.83,-p.a,0,'YXZ');
      if(!held)handle.rotation.y=0;
      if(moving)handle.rotation.set(1.83*(1-moving.grip),-p.a,0,'YXZ');
      b.rotation.set(-lean*1.85,held?-p.a:0,0,'YXZ');
      b.position.copy(pivot);b.translateY(-.295);
      if(held&&pour){
        const dest=vec(...s.drain,0);
        const lip=b.localToWorld(new T.Vector3(0,.37,-.148));
        Pour.position.copy(dest);
        const v=lip.clone().sub(dest);
        Pour.quaternion.setFromUnitVectors(up,v.clone().normalize());
        Pour.scale.set(Math.max(.02,Math.sin(Math.PI*t)**2),v.length(),.36+.71*lean);
      }
      l.position.copy(b.position);l.position.y+=.032+frac*.332;
      l.scale.setScalar(.84+.16*frac);l.visible=frac>.001&&!(held&&pour);
      w.visible=!s.dry&&frac>=.82&&!held;w.position.copy(b.position);w.scale.setScalar(1+.02*Math.sin(time*8));
      if(i>=taps.length){d.visible=false;return;}
      const [u,v,h]=taps[i],catcher=s.sites[i];
      const surface=catcher<0?.01:s.water[catcher]*.332+.033;
      const cycle=(time*1.68+i*.47)%1;
      d.visible=s.flowing(i);d.position.copy(vec(u,v,surface+(h-.23-surface)*(1-cycle*cycle)));
    });
  };
}

// Swivel castors, a slotted press, hinged lever and a removable cotton mop.
function mopProps(T,scene,parts){
  const group=parent=>{const g=new T.Group();parent.add(g);return g;};
  const cart=group(scene),press=group(cart),pole=group(scene),yarn=group(scene);
  parts.mopCart=[cart,pole,yarn];
  const material=(color,metalness=.06,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const gold=material(0xffb308),rim=material(0xffd12e),deep=material(0x92510c),rubber=material(0x26272a);
  const steel=material(0xb2bcc3,.7,.27),red=material(0xde3220),wood=material(0xd5aa70),cotton=material(0xe5e3d9,0,.93);
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0);
  function mesh(g,geometry,m,x=0,y=0,z=0){
    const ob=new T.Mesh(geometry,m);g.add(ob);ob.position.set(x,y,z);return ob;
  }
  const box=(g,m,x,y,z,w,h,d)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);
  const cyl=(g,m,x,y,z,r,h)=>mesh(g,new T.CylinderGeometry(r,r,h,16),m,x,y,z);
  const line=(o,a,b)=>{
    o.position.lerpVectors(a,b,.5);o.scale.y=a.distanceTo(b);
    o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  };
  const wheels=[];
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=i*.142,z=j*.169;
    cyl(cart,steel,x,.094,z,.018,.066);
    const wheel=group(cart);wheel.position.set(x,.047,z);
    cyl(wheel,rubber,0,0,0,.047,.039).rotation.z=Math.PI/2;
    cyl(wheel,steel,0,0,0,.024,.043).rotation.z=Math.PI/2;
    box(wheel,rubber,0,0,0,.045,.006,.035);
    wheels.push(wheel);
  }
  box(cart,gold,0,.21,0,.326,.203,.387);
  box(cart,deep,0,.317,0,.31,.028,.36);
  box(cart,material(0x597176,.24,.17),0,.334,0,.313,.004,.37);
  for(const s of [-1,1]){
    box(cart,gold,s*.159,.32,0,.021,.12,.395);
    box(cart,gold,0,.32,s*.193,.328,.12,.018);
    box(cart,rim,s*.166,.38,0,.027,.026,.424);
    box(cart,rim,0,.38,s*.202,.35,.026,.024);
    box(cart,gold,s*.11,.447,0,.018,.154,.196);
    box(cart,rim,s*.11,.529,0,.03,.017,.214);
    for(let k=-5;k<=5;k++)box(cart,gold,k*.02,.45,s*.092,.011,.15,.015);
    box(cart,rim,0,.529,s*.092,.22,.017,.03);
    box(cart,rubber,s*.166,.245,0,.003,.068,.092);
    for(let k=-1;k<=1;k++)box(cart,rim,s*.169,.245+.013*k,0,.003,.006,.051);
  }
  press.position.set(.138,.423,.027);
  cyl(press,steel,0,0,0,.024,.07).rotation.z=Math.PI/2;
  cyl(press,red,0,.178,0,.012,.35);
  cyl(press,rubber,0,.345,0,.019,.12);
  const rope=cyl(scene,steel,0,0,0,.012,1),grip=cyl(scene,rubber,0,0,0,.021,1);
  cyl(pole,wood,0,.74,0,.014,1.48);
  cyl(pole,red,0,1.423,0,.017,.12);
  cyl(pole,gold,0,.057,0,.025,.107);
  box(pole,gold,0,.008,0,.135,.038,.054);
  // Join the strands in a single mesh, retaining the irregular looped ends.
  const points=[],normals=[],indices=[];
  for(let i=0;i<74;i++){
    const a=i*2.39996,r=.072+.113*((i*47)%74)/74,x=r*Math.cos(a),z=.73*r*Math.sin(a);
    const curve=new T.CatmullRomCurve3([vec(x*.23,0,z*.15),vec(.5*x,-.024,z*.4),vec(.86*x,-.039,z),vec(x,-.041,z+.013),vec(x*.78,-.036,z+.02)]);
    const tube=new T.TubeGeometry(curve,9,.006,5),base=points.length/3;
    points.push(...tube.attributes.position.array);normals.push(...tube.attributes.normal.array);
    for(const index of tube.index.array)indices.push(index+base);
  }
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(points,3));cloth.setAttribute('normal',new T.Float32BufferAttribute(normals,3));cloth.setIndex(indices);
  mesh(yarn,cloth,cotton);
  const shade=mesh(cart,new T.CircleGeometry(.247,32),new T.MeshBasicMaterial({color:0x1e1710,transparent:true,opacity:.2,depthWrite:false}),0,.008,0);
  shade.rotation.x=-Math.PI/2;
  return (s,p,hand)=>{
    const b=s.caddy,carried=s.tool==='mop',towing=s.tool==='tow';
    cart.position.set(b.x,0,-b.y);cart.rotation.y=-b.a;
    for(const wheel of wheels)wheel.rotation.x=-s.roll;
    const {low,high,load,press:k,bend}=s.stroke(p);
    press.rotation.x=-.28-load*1.17;
    const anchor=cart.localToWorld(vec(0,.34,-.172));
    const handle=towing?hand:cart.localToWorld(vec(0,.76,-.21));
    line(rope,anchor,handle);line(grip,handle.clone().lerp(anchor,.19),handle);
    const world=xyz=>vec(...xyz).applyAxisAngle(up,Math.PI-p.a).add(vec(p.x,p.height,-p.y));
    const foot=carried?world(low):cart.localToWorld(vec(0,.445,0));
    const tip=carried?world(high):cart.localToWorld(vec(-.16,1.44,.19));
    pole.position.copy(foot);pole.quaternion.setFromUnitVectors(up,tip.sub(foot).normalize());
    yarn.position.copy(foot);yarn.rotation.y=-p.a;
    const width=carried?1-.49*k:.5;
    yarn.scale.set(width,carried?1+2.7*(1-bend):1,width);
    cotton.color.set(s.soaked?0x879aa1:0xdedbd2);
  };
}

// Keep each display's shellfish in the same local space as its slotted tray.
export function portableBaskets(T,shop,scene,freight){
  shop.updateMatrixWorld(true);
  freight.baskets=[];
  const trays=shop.children.filter(o=>/^(Slotted basket(\.\d+)?|Packing basket|Under bench crate)$/.test(o.name));
  for(const ob of trays){
    const n=Number(ob.name.split('.')[1]);
    const content=n>=12&&n<=20?'Shellfish.'+String(n-11).padStart(3,'0'):
      ob.name==='Packing basket'?'Basket sides':ob.name==='Under bench crate'?'Crate interior':'';
    const bounds=new T.Box3().setFromObject(ob,true),size=bounds.getSize(new T.Vector3());
    // Shorten only the middle uprights on the two end panels to leave
    // a hand slot between the lower reinforcement and the double rim.
    if(ob.name.startsWith('Slotted basket')){
      for(const mesh of ob.children){
        const v=mesh.geometry.attributes.position;
        for(let i=0;i<v.count;i++){
          const end=Math.abs(v.getX(i)*ob.scale.x)>size.x/2-.018;
          if(end&&Math.abs(v.getZ(i)*ob.scale.z)<.077&&Math.abs(v.getY(i)-.15)<.001)v.setY(i,.107);
        }
        v.needsUpdate=true;
      }
    }
    const center=bounds.getCenter(new T.Vector3()),g=new T.Group();
    g.position.copy(center);scene.add(g);
    if(size.z>size.x)g.rotation.y=Math.PI/2;
    g.attach(ob);
    if(content)g.attach(shop.getObjectByName(content));
    const home={x:center.x,y:-center.z},index=freight.pails.length;
    freight.pails.push([-100,-100]);
    freight.baskets.push({g,home,center,index,angle:g.rotation.y,h:size.y/2,
      width:Math.max(size.x,size.z),depth:Math.min(size.x,size.z),radius:Math.hypot(size.x,size.z)/2+.01,reach:ob.name==='Packing basket'||center.x>7?1.18:1});
  }
  return (s,p,carryHeight=1.085,apronFront=0)=>{
    for(const b of freight.baskets){
      if(b===s.basket){
        // Clear the apron at the rear wall of the basket throughout a stride.
        // Raise the grips a little to keep the wider reach inside both arms.
        const reach=Math.max(.378,apronFront+.038+b.depth/2);
        const rim=carryHeight+.038-.018;
        b.g.position.set(p.x+reach*Math.sin(p.a),p.height+rim-b.h,-p.y-reach*Math.cos(p.a));
        b.g.rotation.set(0,-p.a,0);
      }else if(b.ground){
        const q=b.ground;
        if(['board','green','cart'].includes(q.site)){
          const vehicle=q.site==='cart'?freight.cart:freight[q.site];
          const green=q.site==='green',pitch=green?freight.tilt:0;
          b.g.position.set(vehicle.x,green?.13:q.site==='cart'?.73:.136+freight.lift,-vehicle.y);
          b.g.rotation.set(pitch,-vehicle.a,0,'YXZ');
          b.g.translateZ(green?-.224:-q.slot*.18);
          b.g.translateY((green?-.11:0)+.227*q.level+b.h);
          Object.assign(q,{x:b.g.position.x,y:-b.g.position.z,z:b.g.position.y-b.h,a:vehicle.a});
        }else{
          b.g.position.set(q.x,b.h+(q.z??.004),-q.y);b.g.rotation.set(0,-q.a,0);
        }
      }else{
        b.g.position.copy(b.center);b.g.rotation.set(0,b.angle,0);
      }
    }
  };
}

export function bagHooks(T,scene){
  const steel=new T.MeshStandardMaterial({color:0xb7c6c8,metalness:.65,roughness:.25});
  const film=new T.MeshStandardMaterial({color:0xfcfcf4,transparent:true,opacity:.32,side:T.DoubleSide,roughness:.27,depthWrite:false});
  const racks=[2.41,6.08]; // Salmon head end and the far end, both on the staff side.
  for(const x of racks){
    const hook=new T.Group();scene.add(hook);
    hook.position.set(x,1.13,-7.66);
    hook.rotation.y=Math.PI;
    const curve=new T.CatmullRomCurve3([[0,0,-.06],[0,0,.05],[0,.01,.086],[0,.055,.09]].map(v=>new T.Vector3(...v)));
    hook.add(new T.Mesh(new T.TubeGeometry(curve,12,.009,8),steel));
    for(let k=0;k<5;k++){
      const g=new T.PlaneGeometry(1,1,26,16),a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        const u=a.getX(i),v=.5-a.getY(i);
        a.setXYZ(i,u*(.21+.105*Math.min(1,4*v))+.012*Math.sin(v*5+k),
          -.47*v-.06*Math.abs(u)+.011*Math.sin(k+u*10)*v,
          .024+.009*k+.015*Math.sin(36*u+k*.46+v*2)+.026*v*v);
      }
      g.computeVertexNormals();hook.add(new T.Mesh(g,film));
    }
  }
  return racks;
}
