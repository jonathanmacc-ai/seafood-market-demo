import {pushPose} from './trolley.mjs?v=33q';
export function rig(T,worker,metres) {
  const clip=worker.animations.find(c=>c.name==='Walking')??worker.animations[0];
  const mixer=new T.AnimationMixer(worker);
  const walk=mixer.clipAction(clip).play(), oppositeStep=mixer.clipAction(clip.clone()).play();
  walk.paused=oppositeStep.paused=true;
  function neutral(){
    walk.time=.04;
    oppositeStep.time=walk.time+clip.duration/2;
    walk.weight=oppositeStep.weight=.5;
    mixer.update(0);
    worker.updateMatrixWorld(true);
  }
  neutral();
  const box=new T.Box3().setFromObject(worker,true);
  const scale=metres/(box.max.y-box.min.y);
  worker.scale.setScalar(scale);
  worker.position.y=.006-box.min.y*scale;
  worker.updateMatrixWorld(true);
  const chen=!!worker.getObjectByName('output_unwrapped');
  if(chen)separateSleeves(worker);
  const push=pushPose(T,worker);
  // Build one planted pose per skeleton instead of averaging whatever pair
  // of strides happened to be active when the last input was released.
  const joints=[];
  worker.traverse(b=>{if(b.isBone)joints.push(b);});
  const snapshot=()=>joints.map(b=>[b,b.quaternion.clone(),b.position.clone()]);
  const restore=pose=>{for(const [b,q,p] of pose){b.quaternion.copy(q);b.position.copy(p);}};
  const sample=snapshot();
  for(const [side,sign] of [['Left',1],['Right',-1]]){
    const bone=key=>worker.getObjectByName('mixamorig:'+side+key);
    const thigh=bone('UpLeg'),shin=bone('Leg'),foot=bone('Foot');
    const turn=(joint,radians)=>{
      const axis=new T.Vector3(1,0,0).applyQuaternion(joint.parent.getWorldQuaternion(new T.Quaternion()).invert());
      joint.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,radians));
    };
    const bend=chen?.24:.19;
    turn(thigh,bend);
    turn(shin,-2*bend);
    turn(foot,bend-(chen?.36:.245));
    const offset=chen?[.023,.018]:metres>1.72?[.001,-.004]:[.012,.009];
    const world=thigh.getWorldPosition(new T.Vector3());
    world.y+=offset[sign===1?0:1];
    thigh.position.copy(thigh.parent.worldToLocal(world));
  }
  const rest=snapshot();
  const stand=()=>{
    push(0);restore(rest);
    push.relaxRight();worker.updateMatrixWorld(true);
  };
  const gait=(amount)=>{
    if(!amount){stand();return;}
    restore(sample);
    walk.weight=1;oppositeStep.weight=0;
    // The mixer caches its last sample. Reapply tracks to joints modified by IK.
    walk.time=(walk.time+clip.duration)%clip.duration;
    mixer.update(0);
    for(const [b,q,p] of sample){q.copy(b.quaternion);p.copy(b.position);}
    for(const [b,q,p] of rest){
      b.quaternion.slerp(q,1-amount);
      b.position.lerp(p,1-amount);
    }
    push.relaxRight();
  };
  // Author these once in actor space so that all three skeletons share the poses.
  const poses=[0,1,2].map(i=>{
    stand();
    const bone=name=>worker.getObjectByName('mixamorig:'+name);
    function rotate(name,x,z=0){
      const b=bone(name),q=b.parent.getWorldQuaternion(new T.Quaternion());
      b.quaternion.premultiply(q.clone().invert().multiply(
        new T.Quaternion().setFromEuler(new T.Euler(x,0,z))).multiply(q));
    }
    const hip=bone('Hips'),p=hip.getWorldPosition(new T.Vector3());
    p.y-=[.018,.025,.104][i];hip.position.copy(hip.parent.worldToLocal(p));
    rotate('Spine',[.14,.09,.25][i],[.025,-.025,.064][i]);
    for(const side of ['Left','Right']){
      const sign=side==='Left'?1:-1;
      const [thigh,knee,arm]=i===2?[-.51,1.03,-.39]:
        (sign>0?[[ -1.06,1.19,.52],[-.48,.60,.18]]:[[.21,.79,-.86],[-.18,.72,-.52]])[i];
      rotate(side+'UpLeg',thigh,-sign*(i===2?.07:.038));
      rotate(side+'Leg',knee);
      rotate(side+'Foot',-(thigh+knee)*(i===2?1:.6));
      rotate(side+'Arm',arm,sign*[.19,.44,.42][i]);
      rotate(side+'ForeArm',i===2?-.21:-.49);
    }
    return snapshot();
  });
  const tempQ=new T.Quaternion(),tempP=new T.Vector3();
  function motion(i,j,t,amount){
    if(!amount)return;
    for(let k=0;k<joints.length;k++){
      const [b,q,p]=poses[i][k],end=poses[j][k];
      b.quaternion.slerp(tempQ.copy(q).slerp(end[1],t),amount);
      b.position.lerp(tempP.copy(p).lerp(end[2],t),amount);
    }
  }
  stand();
  // Measure the dressed waist once per outfit in the planted pose, before
  // the actor is parented or turned. A shoulder or a glove is not an apron.
  const waist=new T.Vector3();
  push.apronFront=0;
  worker.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const {position,skinIndex}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const bone=mesh.skeleton.bones[skinIndex.getX(i)];
      if(!bone||!/Hips|Spine|UpLeg/.test(bone.name))continue;
      waist.fromBufferAttribute(position,i);
      mesh.applyBoneTransform(i,waist).applyMatrix4(mesh.matrixWorld);
      if(waist.y>.84&&waist.y<1.15&&Math.abs(waist.x)<.17)
        push.apronFront=Math.max(push.apronFront,waist.z);
    }
  });
  return {motion,worker,clip,mixer,walk,oppositeStep,stand,gait,push,hand:worker.getObjectByName('mixamorig:RightHand')};
}

// The original Chen scan joined each resting mitten to the jeans. Split the
// bridge in bind pose, then keep limb and trouser weights on their own side.
function separateSleeves(worker){
  worker.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const g=mesh.geometry,{position:p,skinIndex:j,skinWeight:w}=g.attributes;
    const outside=new Uint8Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i);
      if(y<.70||y>1.34)continue;
      const cuff=x>(y<1.04?.232:.219);
      outside[i]=cuff?1:0;
      let sum=0;
      for(let a=0;a<4;a++){
        const id=j.getComponent(i,a);
        const arm=(id>=15&&id<=18)||(id>=24&&id<=27);
        if(arm!==cuff)w.setComponent(i,a,0);
        sum+=w.getComponent(i,a);
      }
      if(sum<.01){
        const right=p.getX(i)<0;
        j.setX(i,cuff?(right?26:17):(right?6:1));
        w.setXYZW(i,1,0,0,0);
      }else for(let a=0;a<4;a++)w.setComponent(i,a,w.getComponent(i,a)/sum);
    }
    const faces=[],idx=g.index.array;
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k],b=idx[k+1],c=idx[k+2],n=outside[a]+outside[b]+outside[c];
      if(n&&n<3&&Math.max(p.getY(a),p.getY(b),p.getY(c))<1.32)continue;
      faces.push(a,b,c);
    }
    g.setIndex(faces);
  });
}
