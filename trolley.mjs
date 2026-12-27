// The GLB also contains rails on fixed fixtures. Only select the cart's rails.
export function replaceCart(T, shop, scan) {
  const parts = new Set(['Axle','Bare steel corner','Bent side frame','Caster pivot',
    'Cross tie','Cross tube','Fine rack','Fork','Green tool grip','Grip','Handle rise',
    'Loop','Loose tie end','Lower slat','Oxidation','Pitted metal','Rack brace',
    'Rubber wheel','Swivel plate','Wheel hub','Woven ties']);
  const cart = new T.Group();
  cart.name = 'Trolley';
  for (const part of [...shop.children]) {
    const name = part.name.replace(/\.\d+$/, '');
    if (parts.has(name) || (['Upper rail','Lower rail'].includes(name) &&
        Math.abs(part.position.x-1.06)<.001 && Math.abs(part.position.z+.48)<.001))
      shop.remove(part);
  }
  // Fit the full scan including swivel wheels to the existing physical envelope.
  const bounds = new T.Box3().setFromObject(scan,true);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  const [left,right,front,back] = parked;
  const scale = Math.min((right-left-.002)/size.x,(back-front-.002)/size.z);
  scan.scale.setScalar(scale);
  scan.position.set((left+right)/2-center.x*scale,-bounds.min.y*scale,
                    -(front+back)/2-center.z*scale);
  cart.add(scan);
  return cart;
}

// Bend elbows forward while retaining the sampled stride and shoulder motion.
export function pushPose(T,worker) {
  const arms = ['Left','Right'].map((side,i)=>{
    const bone = key=>worker.getObjectByName('mixamorig:'+side+key);
    return {sign:i?-1:1,arm:bone('Arm'),elbow:bone('ForeArm'),hand:bone('Hand')};
  });
  const parentQ = new T.Quaternion(),rot = new T.Quaternion();
  const from = new T.Vector3(), to = new T.Vector3();
  function aim(bone,child,x,y,z,amount) {
    bone.parent.getWorldQuaternion(parentQ).invert();
    from.copy(child.position).normalize().applyQuaternion(bone.quaternion);
    to.set(x,y,z).normalize();
    if (worker.parent) to.applyQuaternion(worker.parent.getWorldQuaternion(new T.Quaternion()));
    to.applyQuaternion(parentQ);
    rot.setFromUnitVectors(from,to).multiply(bone.quaternion);
    bone.quaternion.slerp(rot,amount);
  }
  // Actor-space two-bone reach. The shoulder still moves with the stride.
  // Only the raised end has a grip. The other three sides use the shelf push.
  const point = bone=>{
    const p=bone.getWorldPosition(new T.Vector3());
    return worker.parent ? worker.parent.worldToLocal(p) : p;
  };
  const chen=!!worker.getObjectByName('output_unwrapped');
  const palm = new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2+.21);
  // This rig has no finger joints. Curl the fingertips in hand bind space
  // and blend back to the open glove as the worker releases the rail.
  // The scans have one rigid hand bone. Shape the glove in a common frame
  // (+y along the fingers, +z into the palm) before skinning. The thumb
  // stays on the side while the other digits cup the corner or the rim.
  function carryGlove(v,sign,tray){
    const across=v.x*sign,along=v.y,inward=v.z;
    const t=T.MathUtils.smoothstep(along,0,.09);
    const thumb=chen?0:T.MathUtils.smoothstep(-across,.05,.079)*T.MathUtils.smoothstep(inward,-.016,.015);
    const width=across*(chen?.78:1);
    const u=along*(chen?.89:1);
    const curl=T.MathUtils.smoothstep(u,.084,.193)*(1-thumb);
    const down=(tray?.033:.072)*Math.min(1,u/.112);
    const depth=inward*(chen?.68:1);
    const wrap=tray?.048:.083;
    const drop=tray?.036:.034;
    const angle=curl*1.65;
    const tip=thumb*T.MathUtils.smoothstep(u,.055,.13);
    const side=depth*Math.cos(angle)+wrap*curl+(tray?.022:0)*tip;
    const y=down+width*(.78-.75*curl)+drop*Math.sin(angle)-depth*Math.sin(angle)+(tray?.047:0)*tip;
    const z=Math.min(u,.11)*.85+Math.max(0,u-.11)*.35-width*(.61+.38*curl);
    v.x+=t*(sign*y-v.x);
    v.y+=t*(z-v.y);
    v.z+=t*(side-v.z);
  }
  // The green truck has two fore-aft grips. Form each palm over its own
  // cylinder, curling the fingers outside and the thumb inside.
  const wristHeight=.074,wristBack=.087;
  function truckGlove(v,sign){
    const u=v.y*(chen?.89:1),across=v.x*sign;
    const t=T.MathUtils.smoothstep(u,.006,.095);
    const thumb=T.MathUtils.smoothstep(-across,.045,.078)*T.MathUtils.smoothstep(v.z,-.019,.018);
    const angle=T.MathUtils.clamp((u-.102)/.034,-.7,3.48);
    const r=.036-.017*Math.tanh((v.z+.003)/(chen?.033:.022));
    const outside=r*Math.sin(angle);
    const along=wristBack-across*(chen?.69:.89);
    const down=wristHeight-r*Math.cos(angle);
    v.x+=t*(sign*T.MathUtils.lerp(outside,-.036+(across+.077)*.53,thumb)-v.x);
    v.y+=t*(T.MathUtils.lerp(along,wristBack+.012+(v.z-.02)*.78,thumb)-v.y);
    v.z+=t*(T.MathUtils.lerp(down,wristHeight+u-.125,thumb)-v.z);
  }
  const gloves=[];
  worker.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const g=mesh.geometry, {position,skinIndex}=g.attributes;
    const closed=position.clone(),phoneGrip=position.clone(),carton=position.clone(),tray=position.clone(),truck=position.clone();
    let changed=false;
    for(const arm of arms){
      const roll=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),arm.sign*(chen ? Math.PI : -.82));
      arm.truck=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2).multiply(roll);
      arm.grip=palm.clone().multiply(roll);
      arm.carry=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
        new T.Vector3(0,-arm.sign,0),new T.Vector3(0,0,1),new T.Vector3(-arm.sign,0,0)
      )).multiply(roll);
      const joint=mesh.skeleton.bones.indexOf(arm.hand);
      if(joint<0)continue;
      const bind=mesh.skeleton.boneInverses[joint].clone().multiply(mesh.bindMatrix);
      const back=bind.clone().invert(),inv=roll.clone().invert(),v=new T.Vector3();
      const scale=worker.scale.x,finger=new T.Vector3();
      for(let i=0;i<position.count;i++){
        // The index can survive a rig correction with zero influence.
        if(skinIndex.getX(i)!==joint || !g.attributes.skinWeight.getX(i))continue;
        v.fromBufferAttribute(position,i).applyMatrix4(bind).multiplyScalar(scale).applyQuaternion(roll);
        if(v.y>0){
          for(const target of [carton,tray,truck]){
            if(target===truck)truckGlove(finger.copy(v),arm.sign);
            else carryGlove(finger.copy(v),arm.sign,target===tray);
            finger.applyQuaternion(inv).divideScalar(scale).applyMatrix4(back);
            target.setXYZ(i,finger.x,finger.y,finger.z);
          }
        }
        if(v.y<=.123 || v.x*arm.sign<-.073)continue;
        const t=(v.y-.123)/.043, r=.043-v.z;
        v.set(v.x,.123+r*Math.sin(t),.043-r*Math.cos(t));
        v.applyQuaternion(inv).divideScalar(scale).applyMatrix4(back);
        closed.setXYZ(i,v.x,v.y,v.z);
        if(arm.sign<0)phoneGrip.setXYZ(i,v.x,v.y,v.z);
        changed=true;
      }
    }
    if(changed){
      g.morphAttributes.position=[closed,phoneGrip,carton,tray,truck];
      mesh.updateMorphTargets();
      gloves.push(mesh);
    }
  });
  // Keep the right elbow tucked during the ordinary walk. Preserve the
  // original gait phase and thumb roll, then let the trolley reach override it.
  function relaxRight(){
    const {arm,elbow,hand}=arms[1],end=worker.getObjectByName('mixamorig:RightHandMiddle4');
    const shoulder=point(arm),e=point(elbow),w=point(hand);
    const upper=e.clone().sub(shoulder),lower=w.clone().sub(e);
    aim(arm,elbow,-.218-shoulder.x,-.209,upper.z*.87,1);
    const newElbow=point(elbow);
    aim(elbow,hand,-.267-newElbow.x,-.227,.047+(lower.z-.047)*.77,1);
    aim(hand,end,.009,-.18,.024+(lower.z-.047)*.58,.8);
  }
  const push=(amount,handle=false,lift=0)=>{
    for (const mesh of gloves){
      mesh.morphTargetInfluences[0]=handle?amount:0;
      mesh.morphTargetInfluences.fill(0,1);
    }
    if(!amount)return;
    for (const {arm,elbow,hand,sign,grip} of arms) {
      if (handle) {
        const s=point(arm), e=point(elbow), h=point(hand);
        const a=s.distanceTo(e), b=e.distanceTo(h);
        // Bar axis is at y=.991, z=.377 for a worker at the contact margin.
        const wrist=new T.Vector3(sign*.117,1.059+lift,.256);
        const d=wrist.clone().sub(s), length=d.length();
        d.normalize();
        const along=(length*length+a*a-b*b)/(2*length);
        const pole=new T.Vector3(sign*.73,-.4,-.65);
        pole.addScaledVector(d,-pole.dot(d)).normalize();
        const upper=d.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
        const lower=wrist.sub(s).sub(upper);
        aim(arm,elbow,upper.x,upper.y,upper.z,amount);
        aim(elbow,hand,lower.x,lower.y,lower.z,amount);
        hand.parent.getWorldQuaternion(parentQ).invert();
        if(worker.parent) parentQ.multiply(worker.parent.getWorldQuaternion(new T.Quaternion()));
        hand.quaternion.slerp(parentQ.multiply(grip),amount);
        continue;
      }
      aim(arm,elbow,sign*.085,-.20,.016,amount);
      aim(elbow,hand,-sign*.066,-.125,.19,amount);
    }
  };
  const neck=worker.getObjectByName('mixamorig:Neck'),head=worker.getObjectByName('mixamorig:Head');
  // Apply an actor-space rotation, even after the player has turned.
  function nod(bone,pitch,yaw){
    const basis=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
    if(worker.parent)basis.multiply(worker.parent.getWorldQuaternion(new T.Quaternion()));
    const turn=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
    bone.quaternion.premultiply(basis.clone().multiply(turn).multiply(basis.invert()));
  }
  // The phone and wrist share a target in the worker's local frame.
  // Tuck the right elbow by the ribs and keep the left arm in the walk cycle.
  push.phone=(amount=1)=>{
    for(const m of gloves)m.morphTargetInfluences[1]=amount*.82;
    const {arm,elbow,hand,sign}=arms[1];
    nod(worker.getObjectByName('mixamorig:Spine'),.105*amount,-.045*amount);
    nod(neck,.187*amount,-.086*amount);
    nod(head,(chen?.43:.30)*amount,-.135*amount);
    const shoulder=point(arm),e=point(elbow),w=point(hand);
    const a=shoulder.distanceTo(e),b=e.distanceTo(w);
    const centre=point(head).add(new T.Vector3(-.087,-.285,.326));
    const hold=new T.Vector3(.049,.071,.079);
    const target=centre.clone().sub(hold),d=target.sub(shoulder);
    const l=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.002,a+b-.002);d.normalize();
    const pole=new T.Vector3(sign*.37,-1,-.6);
    pole.addScaledVector(d,-pole.dot(d)).normalize();
    const along=(l*l+a*a-b*b)/(2*l);
    const upper=d.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    const lower=d.multiplyScalar(l).sub(upper);
    aim(arm,elbow,...upper.toArray(),amount);
    aim(elbow,hand,...lower.toArray(),amount);
    const tip=worker.getObjectByName('mixamorig:RightHandMiddle4');
    aim(hand,tip,.056,.034,.13,amount);
    return point(hand).addScaledVector(hold,amount);
  };
  // The pulling arm trails the hip. Keep the free hand clear of the knees.
  push.tow=(weight,phase)=>{
    nod(worker.getObjectByName('mixamorig:Spine'),.29+.28*weight,.19);
    nod(neck,-.15-.12*weight,0);
    const [left,right]=arms;
    aim(right.arm,right.elbow,-.05,-.18,-.31,1);
    aim(right.elbow,right.hand,-.02,-.18,-.25,1);
    aim(right.hand,worker.getObjectByName('mixamorig:RightHandMiddle4'),0,-.09,-.12,1);
    aim(left.arm,left.elbow,.085,-.22,.07+.12*phase,1);
    aim(left.elbow,left.hand,.04,-.13,.24,1);
    aim(left.hand,worker.getObjectByName('mixamorig:LeftHandMiddle4'),0,-.09,.12,1);
  };
  // Solve in metres so all outfits keep their boots planted and palms on the handles.
  function reachJoint(root,mid,tip,target,pole){
    const origin=point(root),joint=point(mid);
    const a=origin.distanceTo(joint),b=joint.distanceTo(point(tip));
    const d=target.clone().sub(origin);
    const length=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.0001,a+b-.0001);
    d.normalize();
    pole.addScaledVector(d,-pole.dot(d)).normalize();
    const along=(length*length+a*a-b*b)/(2*length);
    const upper=d.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    const lower=d.multiplyScalar(length).sub(upper);
    aim(root,mid,...upper.toArray(),1);
    aim(mid,tip,...lower.toArray(),1);
  }
  const joint=name=>worker.getObjectByName('mixamorig:'+name);
  push.handTruck=(frame,amount)=>{
    if(!amount)return;
    for(const m of gloves)m.morphTargetInfluences[4]=amount;
    const basis=frame.getWorldQuaternion(new T.Quaternion())
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
    nod(joint('Spine'),(chen?.16:.42)*amount,0);
    nod(neck,(chen?-.09:-.21)*amount,0);
    for(const {arm,elbow,hand,sign,truck} of arms){
      const centre=frame.userData.grips.find(p=>p.x*sign<0);
      const target=frame.localToWorld(centre.clone().add(new T.Vector3(0,wristHeight,wristBack)));
      worker.parent.worldToLocal(target);
      const upper=arm.quaternion.clone(),lower=elbow.quaternion.clone();
      reachJoint(arm,elbow,hand,target,new T.Vector3(sign*.75,-.55,-.8));
      arm.quaternion.slerp(upper,1-amount);
      elbow.quaternion.slerp(lower,1-amount);
      hand.parent.getWorldQuaternion(parentQ).invert();
      hand.quaternion.slerp(parentQ.multiply(basis).multiply(truck),amount);
    }
  };
  const legs=['Left','Right'].map(side=>['UpLeg','Leg','Foot'].map(part=>joint(side+part)));
  // Derive the load height from the current shoulders. Use a fraction of
  // the stride bob so both hands carry one stable, level load.
  push.carryHeight=()=>{
    const shoulders=arms.map(({arm})=>point(arm));
    return 1.085+((shoulders[0].y+shoulders[1].y)*.5-1.345)*.6;
  };
  const crouch=bend=>{
    if(bend>0){
      const anchors=legs.map(([,,foot])=>[point(foot),foot.getWorldQuaternion(new T.Quaternion())]);
      const hip=joint('Hips'),dest=point(hip);
      dest.y-=.57*bend;dest.z-=.012*bend;
      if(worker.parent)worker.parent.localToWorld(dest);
      hip.position.copy(hip.parent.worldToLocal(dest));
      legs.forEach(([thigh,knee,foot],i)=>{
        const [target,orientation]=anchors[i];
        reachJoint(thigh,knee,foot,target,new T.Vector3((i?-1:1)*.37,-.1,1));
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(orientation));
      });
      nod(joint('Spine'),1.47*bend,0);
      nod(neck,-.64*bend,0);
    }
  };
  push.bucketTransfer=({bend,at,grip})=>{
    crouch(.71*bend);
    const local=worker.parent.worldToLocal(new T.Vector3(at.x,at.z,-at.y));
    for(const {arm,elbow,hand,sign} of arms){
      const rest=[arm,elbow,hand].map(o=>o.quaternion.clone());
      const target=local.clone().add(sign>0?new T.Vector3(.04,.53,-.071):new T.Vector3(-.137,.09,-.07));
      reachJoint(arm,elbow,hand,target,new T.Vector3(sign*.63,-.4,-.56));
      [arm,elbow,hand].forEach((o,i)=>o.quaternion.slerp(rest[i],1-grip));
    }
  };
  push.carry=(object,basket,{bend=0,grip=1}={})=>{
    crouch(bend);
    const contact=grip;
    if(!contact)return;
    nod(joint('Spine'),.103*(1-bend)*contact,0);
    nod(neck,.058*(1-bend)*contact,0);
    // Mesh forward is -Z, actor forward is +Z. Read the rendered load,
    // including its turn during a pickup, rather than chasing a fixed point.
    const frame=object.getWorldQuaternion(new T.Quaternion())
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
    // Approach from either end of a carton without crossing the wrists.
    if(!basket||basket.g){
      const facing=worker.parent.getWorldQuaternion(new T.Quaternion());
      if(new T.Vector3(0,0,1).applyQuaternion(frame).dot(new T.Vector3(0,0,1).applyQuaternion(facing))<0)
        frame.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
    }
    const origin=object.getWorldPosition(new T.Vector3());
    const half=basket?basket.width*.5:.18;
    const height=basket?basket.h+.018:.092+.062*bend;
    for(const m of gloves)m.morphTargetInfluences[basket?3:2]=contact;
    for(const {arm,elbow,hand,sign,carry} of arms){
      const rest=contact<1?[arm,elbow,hand].map(j=>j.quaternion.clone()):null;
      const wrist=new T.Vector3(sign*(half+.035+.046*(1-contact)),height,-.134);
      wrist.applyQuaternion(frame).add(origin);
      worker.parent.worldToLocal(wrist);
      reachJoint(arm,elbow,hand,wrist,new T.Vector3(sign*.58,-1,-.57));
      hand.parent.getWorldQuaternion(parentQ).invert();
      hand.quaternion.copy(parentQ.multiply(frame).multiply(carry));
      if(rest)[arm,elbow,hand].forEach((j,i)=>j.quaternion.slerp(rest[i],1-contact));
    }
  };
  push.pick=(reach,wrap)=>{
    nod(joint('Spine'),.07+.21*reach,0);
    nod(neck,.21,.04);
    for(const {arm,elbow,hand,sign} of arms){
      if(sign>0&&!wrap)continue;
      const wrist=sign<0?new T.Vector3(-.11+.09*wrap,1.20+.1*reach,.31+.39*reach):
        new T.Vector3(.13,1.09,.4);
      reachJoint(arm,elbow,hand,wrist,new T.Vector3(sign*.74,-.62,-.42));
      aim(hand,joint((sign>0?'Left':'Right')+'HandMiddle4'),-.035*sign,-.065,.11,1);
    }
  };
  push.mop=({low,high,bend,load,swing})=>{
    nod(worker.getObjectByName('mixamorig:Spine'),.09+.23*bend+.09*load,.14*swing);
    nod(neck,.19+.08*bend,.14*swing);
    const top=new T.Vector3(...high),axis=new T.Vector3(...low).sub(top).normalize();
    for(const m of gloves)m.morphTargetInfluences[0]=.93;
    for(const {arm,elbow,hand,sign} of arms){
      const palm=top.clone().addScaledVector(axis,sign===1?.32:0);
      const s=point(arm),e=point(elbow),w=point(hand);
      const a=e.distanceTo(s),b=w.distanceTo(e);
      const grip=new T.Vector3(-sign*.053,-.026,.084);
      const d=palm.sub(grip).sub(s);
      const l=T.MathUtils.clamp(d.length(),Math.abs(a-b)+.001,a+b-.001);
      d.normalize();
      const pole=new T.Vector3(sign*.75,-.84,-.52);
      pole.addScaledVector(d,-pole.dot(d)).normalize();
      const along=(l*l+a*a-b*b)/(2*l);
      const upper=d.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      const lower=d.multiplyScalar(l).sub(upper);
      aim(arm,elbow,...upper.toArray(),1);aim(elbow,hand,...lower.toArray(),1);
      aim(hand,worker.getObjectByName('mixamorig:'+(sign>0?'Left':'Right')+'HandMiddle4'),...grip.toArray(),1);
    }
  };
  push.pour=t=>{
    nod(worker.getObjectByName('mixamorig:Spine'),.33*t,-.09*t);
    nod(neck,.3*t,0);
    const angle=1.85*t;
    // Left glove holds the bail. Right palm supports the rising base.
    for(const {arm,elbow,hand,sign} of arms){
      const target=sign>0?new T.Vector3(.054,1.05,.355+.147*t):
        new T.Vector3(-.132,.84-.232*Math.cos(angle),.346+.147*t-.232*Math.sin(angle));
      const shoulder=point(arm),e=point(elbow),w=point(hand);
      const a=e.distanceTo(shoulder),b=w.distanceTo(e),d=target.sub(shoulder);
      const l=d.length();d.normalize();
      const pole=new T.Vector3(sign,-.15,-.7);
      pole.addScaledVector(d,-pole.dot(d)).normalize();
      const along=(l*l+a*a-b*b)/(2*l);
      const upper=d.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      const lower=d.multiplyScalar(l).sub(upper);
      aim(arm,elbow,...upper.toArray(),1);aim(elbow,hand,...lower.toArray(),1);
      aim(hand,worker.getObjectByName('mixamorig:'+(sign>0?'Left':'Right')+'HandMiddle4'),-sign*.055,-.04,.08,1);
    }
  };
  push.relaxRight=relaxRight;
  return push;
}

// Shop metres: +y runs into the department, positive heading turns right.
// Rear axle .401 m aft of centre. Wheelbase measured on the scaled scan.
export const parked=[7.63,8.15,7.46,8.58];
const rear=.401, base=.911;
export function newCart(){
  // Park closer to the right wall so the green truck can clear the tank.
  return {x:8.055,y:8.02,a:0,v:0,steer:0,held:false,blocked:false,roll:[0,0,0,0]};
}
export function localPoint(q,right,forward){
  const c=Math.cos(q.a),s=Math.sin(q.a);
  return [q.x+c*right+s*forward,q.y-s*right+c*forward];
}
export function overlaps(q,x,y,r){
  const c=Math.cos(q.a),s=Math.sin(q.a),dx=x-q.x,dy=y-q.y;
  return Math.max(0,Math.abs(dx*c-dy*s)-.26)**2+Math.max(0,Math.abs(dx*s+dy*c)-.56)**2<r*r;
}
export function cartFits(q,fixtures,pails){
  const c=Math.cos(q.a),s=Math.sin(q.a),C=Math.abs(c),S=Math.abs(s);
  const w=.26*C+.56*S,h=.56*C+.26*S;
  if(q.x-w< -1.2||q.x+w>8.39||q.y-h< -3.94||q.y+h>11.11)return false;
  // Four separating axes. Do not use the enclosing AABB as a wall on a turn.
  for(const [l,r,b,t] of fixtures){
    if(q.x+w<=l||q.x-w>=r||q.y+h<=b||q.y-h>=t)continue;
    const x=q.x-(l+r)/2,y=q.y-(b+t)/2,u=(r-l)/2,v=(t-b)/2;
    if(Math.abs(x*c-y*s)<.26+u*C+v*S && Math.abs(x*s+y*c)<.56+u*S+v*C)return false;
  }
  return !pails.some(([x,y,r=.16])=>overlaps(q,x,y,r));
}
export function canGrip(q,x,y,clear){
  const [hx,hy]=localPoint(q,0,-.92);
  return Math.hypot(x-hx,y-hy)<.54 && (x-q.x)*Math.sin(q.a)+(y-q.y)*Math.cos(q.a)<-.66 && clear(hx,hy);
}
export function drive(q,forward,right,dt,fits){
  const count=Math.max(1,Math.ceil(dt*120)),h=dt/count;
  const power=Math.min(1,Math.hypot(forward,right));
  const onlyTurn=Math.abs(forward)<.025;
  const desired=power>.04?Math.atan2(1.35*right,onlyTurn?0:Math.abs(forward)):q.steer;
  const approach=(a,b,d)=>a+Math.max(-d,Math.min(d,b-a));
  q.blocked=false;
  for(let i=0;i<count;i++){
    q.steer=approach(q.steer,desired,3.9*h);
    const aligned=Math.max(0,Math.cos(q.steer-desired));
    const target=power<.04?0:power*(forward<-.025?-1:1)*aligned**4*
      (onlyTurn?(Math.abs(q.steer)>1.56?.78:0):(forward<0?1.10:1.55)-(forward<0?.32:.50)*Math.abs(Math.sin(q.steer)));
    // Increasing the push takes longer than braking, particularly from rest.
    q.v=approach(q.v,target,(q.v*target<0||Math.abs(target)<Math.abs(q.v)?4.6:(forward<0?1.46:1.92))*h);
    if(!q.v)continue;
    const ds=q.v*h,da=ds*Math.sin(q.steer)/base,dr=ds*Math.cos(q.steer),a=q.a+da;
    const x=q.x+Math.sin(q.a+da/2)*dr+rear*(Math.sin(a)-Math.sin(q.a));
    const y=q.y+Math.cos(q.a+da/2)*dr+rear*(Math.cos(a)-Math.cos(q.a));
    const next={x,y,a};
    if(!fits(next,...localPoint(next,0,-.92))){q.v=0;q.blocked=true;continue;}
    q.x=x;q.y=y;q.a=a;
    for(let j=0;j<4;j++){
      const side=j%2?.232:-.232;
      q.roll[j]+=(j<2?ds-side*da*Math.cos(q.steer):dr-side*da)/.04935;
    }
  }
}

// Keep the rack rigid. Swivel the front forks and roll each tyre around its own hub.
export function cartRenderer(T,cart){
  const moving=[];
  const scan=cart.children[0];
  scan.position.sub(new T.Vector3(7.89,0,-8.02));
  scan.traverse(m=>{
    if(!m.isMesh||m.material.name==='Aged tubular steel')return;
    const {position:p,normal:n}=m.geometry.attributes;
    const rubber=m.material.name==='Black wheel tread';
    const groups=[[],[],[],[]];
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>.13)continue;
      const j=(p.getZ(i)<0?0:2)+(p.getX(i)>0?1:0);
      if(rubber||j<2)groups[j].push(i);
    }
    moving.push({p,n,P:p.clone(),N:n.clone(),groups,rubber});
  });
  return q=>{
    cart.position.set(q.x,0,-q.y);cart.rotation.y=-q.a;
    for(const {p,n,P,N,groups,rubber} of moving){
      for(let j=0;j<4;j++){
        const sx=(j%2?1:-1)*.235,sz=j<2?-.524:.399;
        const roll=rubber?q.roll[j]:0,angle=j<2?q.steer:0;
        const c=Math.cos(angle),s=Math.sin(angle),u=Math.cos(roll),v=Math.sin(roll);
        for(const i of groups[j]){
          const x=P.getX(i)-sx,y=P.getY(i)-.05,z=P.getZ(i)-sz,t=z*u-y*v;
          p.setXYZ(i,sx+c*x-s*t,.05+y*u+z*v,sz+s*x+c*t);
          const a=N.getX(i),b=N.getY(i),d=N.getZ(i),e=d*u-b*v;
          n.setXYZ(i,c*a-s*e,b*u+d*v,s*a+c*e);
        }
      }
      p.needsUpdate=n.needsUpdate=true;
    }
  };
}
