// In a composed shot the operator can intentionally point at a wall or counter.
// Only clear the lens itself. Do not use the walking camera's 2D sight line.
import {wallId} from './walls.mjs?v=33g';

export function lensClearance(T,shop){
  const entries=[],glass=new Map();
  shop.updateWorldMatrix(true,true);
  shop.traverse(node=>{
    const id=wallId(node.name);
    if(!id&&!(node.visible&&/^(Scale|Operator side|Weighing pan|Scale arm|Hanger|Top|Hanging bags)(\.|$)/.test(node.name)))return;
    const box=new T.Box3().setFromObject(node);
    if(box.isEmpty())return;
    // Only the outer skin needs a cutaway for shots taken outside the building.
    const side=id===-1?'roof':id===1&&box.max.x<-.99?'left':
      id===3&&box.min.x>8?'right':(id===2||id===10)&&box.max.z< -9?'back':
      id===8?'front':null;
    const parts=[];
    if(id>=12||!id)node.traverse(mesh=>{
      if(mesh.isMesh&&!Array.isArray(mesh.material))parts.push({mesh,material:mesh.material});
    });
    entries.push({node,box,side,parts,visible:node.visible});
  });
  const direction=new T.Vector3(),ray=new T.Ray(),hit=new T.Vector3();
  function veil(original){
    if(!glass.has(original)){
      const copy=original.clone();
      copy.transparent=true;copy.opacity*=.065;copy.depthWrite=false;copy.alphaTest=0;
      glass.set(original,copy);
    }
    return glass.get(original);
  }
  const focus=new T.Vector3(),view=new T.Vector3();
  const rays=[-1,0,1].map(()=>new T.Ray());
  function update(cam,head){
    const eye=cam.position;
    cam.getWorldDirection(direction);
    ray.set(eye,direction);
    // A label in front of a face is still part of the shop. Only veil the
    // individual piece overlapping that face, never a whole row or counter.
    let range=0;
    if(head){
      head.getWorldPosition(focus);focus.y+=.075;view.copy(focus).project(cam);
      if(Math.abs(view.x)<=1&&Math.abs(view.y)<=1&&Math.abs(view.z)<=1){
        range=eye.distanceTo(focus);
        rays.forEach((r,i)=>{
          r.origin.copy(eye);
          r.direction.setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar((i-1)*.083)
            .add(focus).sub(eye).normalize();
        });
      }
    }
    for(const {node,box,side,parts} of entries){
      const outside=side==='roof'?eye.y>box.max.y&&direction.y<0:
        side==='left'?eye.x<box.min.x&&direction.x>0:
        side==='right'?eye.x>box.max.x&&direction.x<0:
        side==='back'?eye.z<box.min.z&&direction.z>0:
        side==='front'&&eye.z>box.max.z&&direction.z<0;
      node.visible=box.distanceToPoint(eye)>cam.near+.035&&
        !(outside&&(side==='roof'||ray.intersectBox(box,hit)));
      if(parts.length){
        const overlaps=node.visible&&range>0&&rays.some(r=>r.intersectBox(box,hit)&&eye.distanceTo(hit)<range-.06);
        for(const {mesh,material} of parts)mesh.material=overlaps?veil(material):material;
      }
    }
  }
  return {update,restore(){
    for(const {node,visible,parts} of entries){
      node.visible=visible;
      for(const {mesh,material} of parts)mesh.material=material;
    }
    for(const material of glass.values())material.dispose();
  }};
}

// Use the animated joints, including the actor's actual height and any jump.
// The result affects only this frame, never the storyboard visibility flags.
export function actorContact(T,worker){
  const segments=[
    ['Hips','Spine2',.18],['Neck','Head',.135],
    ...['Left','Right'].flatMap(side=>[
      [side+'UpLeg',side+'Leg',.095],[side+'Leg',side+'Foot',.075],
      [side+'Arm',side+'ForeArm',.07],[side+'ForeArm',side+'Hand',.06]
    ])
  ].map(([from,to,r])=>[worker.getObjectByName('mixamorig:'+from),worker.getObjectByName('mixamorig:'+to),r*r])
    .filter(([a,b])=>a&&b);
  const axis=new T.Line3(),closest=new T.Vector3();
  return eye=>{
    for(const [a,b,r2] of segments){
      a.getWorldPosition(axis.start);b.getWorldPosition(axis.end);
      axis.closestPointToPoint(eye,true,closest);
      if(closest.distanceToSquared(eye)<r2)return true;
    }
    return false;
  };
}
