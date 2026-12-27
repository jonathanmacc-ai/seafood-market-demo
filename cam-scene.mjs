import {lensClearance,actorContact} from './cam-visibility.mjs?v=33z';
import {moveShot,pickShotPoint,flowPoint,flowLift,heldEvent,cameraOrigin} from './cam-shared.mjs?v=33z-poc1250';
export const limits={x:[-4,11],z:[-14,7],y:[.06,14]};
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const mix=(a,b,t)=>a+(b-a)*t;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
export function sample(keys,time,fallback,flight=false){
  if(!keys.length)return {...fallback};
  const i=keys.findIndex(k=>k.t>time);
  if(i<1)return {...keys[i<0?keys.length-1:0].v};
  const [p,a,b,q]=[keys[i-2],keys[i-1],keys[i],keys[i+1]];
  const dt=b.t-a.t,t=(time-a.t)/dt;
  const ratio=a.v.curve==='linear'?t:t*t*(3-2*t);
  const result={...a.v};
  for(const k of Object.keys(result)){
    if(typeof a.v[k]!=='number')continue;
    result[k]=(k==='pan'||k==='bank'?angle:mix)(a.v[k],b.v[k],ratio);
  }
  if(flight&&a.v.curve!=='linear'){
    const {point,top}=flowPoint(p?.v,a.v,b.v,q?.v,a.t-p?.t,dt,q?.t-b.t,t,0,0,limits);
    if(a.v.curve==='crane')point.y+=flowLift(t,Math.hypot(b.v.x-a.v.x,b.v.z-a.v.z),limits.y[1]-top);
    Object.assign(result,point);
  }
  return result;
}
export function sampleActor(clips,id,t,base){
  const c=heldEvent(clips,t,id);
  if(!c)return base;
  const clock=c.offset+clamp(t-c.start,0,c.end-c.start)*c.speed;
  const list=c.samples;
  const j=list.findIndex(k=>k.t>clock);
  if(j<1)return list[j<0?list.length-1:0];
  const a=list[j-1],b=list[j],u=(clock-a.t)/(b.t-a.t);
  return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u),z:mix(a.z,b.z,u),pan:angle(a.pan,b.pan,u),
    phase:mix(a.phase,b.phase,u),stride:mix(a.stride,b.stride,u),jump:mix(a.jump,b.jump,u)};
}
export function sceneCamera({T,scene,geometry,camera,renderer,actor,outfits,target,updateWalls,swim,closing,worker,canWalk,floor}){
  const screen=renderer.domElement,cam=camera.clone();
  cam.clearViewOffset();
  const clearance=lensClearance(T,geometry);
  const root=actor.position.clone(),view=camera.getWorldDirection(new T.Vector3());
  const origin=cameraOrigin({...root,pan:actor.rotation.y},{
    ...camera.position,pan:Math.atan2(view.x,-view.z),tilt:Math.asin(view.y),bank:0,
    mm:12/Math.tan(camera.fov*Math.PI/360),focus:camera.position.distanceTo(root),f:2.8,curve:'flow'
  });
  const saved={visible:actor.visible,target:target.visible,pixel:renderer.getPixelRatio(),size:renderer.getSize(new T.Vector2())};
  const lights=scene.children.filter(o=>o.isLight).map(o=>[o,o.intensity,o.color.clone()]);
  const people=[],rigs=new Map(),poses={};
  const lighting=new T.PointLight(0xffffff,0,5);scene.add(lighting);
  target.visible=false;
  for(const [id,r] of outfits){
    const live=r.worker===worker;
    const node=live?actor:new T.Group();
    if(!live){scene.add(node);node.add(r.worker)}
    const rest=[];
    r.worker.traverse(o=>{if(o.isBone)rest.push([o,o.position.clone(),o.quaternion.clone()])});
    rigs.set(id,{r,node,live,rest,time:r.walk.time,head:r.worker.getObjectByName('mixamorig:Head'),touches:actorContact(T,r.worker)});
    people.push({id,name:id,live});
    poses[id]={...origin.actor,phase:0,stride:0,jump:0};
    if(!live)for(const dx of [.7,-.7,1.4,-1.4]){
      if(canWalk(root.x+dx,root.z)&&!Object.values(poses).some(p=>p.x===root.x+dx)){
        poses[id].x+=dx;break;
      }
    }
  }
  people.sort((a,b)=>Number(b.live)-Number(a.live));
  const player=people[0].id;
  const ray=new T.Raycaster();
  function focus(){
    ray.setFromCamera(new T.Vector2(),cam);
    const hits=ray.intersectObjects(scene.children,true);
    return hits.find(hit=>{
      for(let o=hit.object;o;o=o.parent)if(!o.visible)return false;
      return hit.distance>.06&&hit.object.material?.opacity>.22;
    })?.distance??3;
  }
  const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const blur=new T.ShaderMaterial({
    uniforms:{rgb:{value:null},depth:{value:null},dist:{value:1},strength:{value:1},
      near:{value:cam.near},far:{value:cam.far},ratio:{value:1}},
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 st;uniform sampler2D rgb,depth;
      uniform float near,far,dist,strength,ratio;
      void main(){
        float z=near*far/(far-texture2D(depth,st).r*(far-near));
        float radius=min(.032,abs(1.-dist/z)*strength);
        vec3 col=texture2D(rgb,st).rgb;
        for(int j=1;j<=20;j++){
          float n=float(j),a=2.4*n;
          col+=texture2D(rgb,st+vec2(cos(a)/ratio,sin(a))*radius*sqrt(n*.05)).rgb;
        }
        gl_FragColor=vec4(col/21.,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),blur);post.add(quad);
  let rt;
  renderer.setPixelRatio(1);
  function draw(b,t,lens,format,follow){
    if(!follow)lens=moveShot(lens,b.motion,t,b.duration,b.motion?.bend?b.keys.map(k=>({...k.v,at:k.t})):[]);
    const fx=sample(b.lights,t,b.light);
    const level=fx.level*(fx.pulse?(.75+.25*Math.cos(t*Math.PI*2*fx.pulse)):1);
    for(const [l,p] of lights)l.intensity=p*level;
    const subject=new T.Vector3();
    for(const [id,{r,node,live}] of rigs){
      const p=sampleActor(b.events,id,t,b.poses[id]||poses[id]);
      node.visible=!b.flags[id]?.off&&(live||b.events.some(e=>e.actor===id)||follow?.id===id||b.cast[id]);
      const a=follow?.id===id?follow.pose:p;
      node.position.set(a.x,a.y+a.jump,a.z);node.rotation.y=a.pan;
      if(id===(follow?.id||player))subject.copy(node.position);
      if(node.visible){
        if(follow?.id===id||b.events.some(e=>e.actor===id)){
          r.walk.time=a.phase%r.clip.duration;r.gait(a.stride);
          if(a.jump>0)r.motion(0,1,.5,1);
        }else if(live&&!b.cast[id]){
          for(const [bone,pos,q] of rigs.get(id).rest){bone.position.copy(pos);bone.quaternion.copy(q)}
        }else r.stand();
      }
    }
    lighting.color.set(fx.color);lighting.intensity=fx.power*level;
    lighting.position.set(fx.x,fx.y,fx.z);
    closing.followLight(subject);
    cam.position.set(lens.x,lens.y,lens.z);
    cam.rotation.set(lens.tilt,-lens.pan,lens.bank,'YXZ');
    cam.aspect=format.ratio;cam.fov=360/Math.PI*Math.atan(12/lens.mm);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    for(const {node,touches} of rigs.values()){
      if(node.visible&&node.position.distanceToSquared(cam.position)<4&&touches(cam.position))node.visible=false;
    }
    const filmed=rigs.get(follow?.id||player);
    clearance.update(cam,filmed.node.visible?filmed.head:null);
    swim(t);
    const {width:w,height:h}=format;
    if(screen.width!==w||screen.height!==h)renderer.setSize(w,h,false);
    if(lens.dof){
      if(!rt||rt.width!==w||rt.height!==h){
        rt?.dispose();rt=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
      }
      try{renderer.setRenderTarget(rt);renderer.render(scene,cam)}finally{renderer.setRenderTarget(null)}
      const u=blur.uniforms;u.rgb.value=rt.texture;u.depth.value=rt.depthTexture;
      u.dist.value=lens.focus;u.ratio.value=cam.aspect;
      u.strength.value=lens.mm*lens.mm/(48000*lens.f*Math.max(.1,lens.focus));
      renderer.render(post,flat);
    }else renderer.render(scene,cam);
    return screen;
  }
  function restore(){
    for(const {r,node,live,rest,time} of rigs.values()){
      if(!live){node.remove(r.worker);node.removeFromParent()}
      r.walk.time=time;
      for(const [bone,p,q] of rest){bone.position.copy(p);bone.quaternion.copy(q)}
    }
    actor.position.copy(root);actor.rotation.y=origin.actor.pan;
    actor.visible=saved.visible;target.visible=saved.target;
    for(const [l,p,c] of lights){l.intensity=p;l.color.copy(c)}
    lighting.removeFromParent();lighting.dispose();
    clearance.restore();
    closing.followLight(root);updateWalls(camera.position,root);
    rt?.dispose();quad.geometry.dispose();blur.dispose();
    renderer.setRenderTarget(null);renderer.setPixelRatio(saved.pixel);
    renderer.setSize(saved.size.x,saved.size.y);
  }
  return {pick:()=>pickShotPoint(T,scene,cam),origin,poses,people,player,focus,draw,restore,canWalk,floor};
}
