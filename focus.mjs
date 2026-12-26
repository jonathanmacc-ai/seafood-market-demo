// Render only the usable object into a small depth mask. The halo tests
// against the main depth buffer, so a worker or a counter can hide it.
export function focusLight(T,renderer){
  const mask=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const shapes=new T.Scene(),overlay=new T.Scene(),pool=[];
  const surface=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  const step=new T.Vector2();
  const ink=new T.ShaderMaterial({
    uniforms:{depthMap:{value:mask.depthTexture},pixel:{value:step}},
    depthWrite:false,transparent:true,toneMapped:false,
    vertexShader:`varying vec2 at;
      void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 at;
      uniform sampler2D depthMap;
      uniform vec2 pixel;
      void main(){
        float depth=texture2D(depthMap,at).r;
        float inside=1.-step(1.,depth);
        float nearZ=depth;
        vec3 coverage=vec3(0.);
        for(int i=0;i<8;i++){
          float angle=float(i)*.78539816;
          vec2 v=pixel*vec2(cos(angle),sin(angle));
          vec3 z=vec3(texture2D(depthMap,at+v*1.65).r,
                      texture2D(depthMap,at+v*4.).r,
                      texture2D(depthMap,at+v*8.).r);
          nearZ=min(nearZ,min(z.x,min(z.y,z.z)));
          coverage+=1.-step(vec3(1.),z);
        }
        if(nearZ>=1.)discard;
        vec3 edge=abs(coverage*.125-inside);
        float line=smoothstep(.02,.42,edge.x);
        float light=dot(edge.yz,vec2(.72,.36));
        float alpha=min(.96,.90*line+light)*mix(1.,.62,inside);
        if(alpha<.002)discard;
        gl_FragDepth=max(0.,nearZ-.00010);
        gl_FragColor=vec4(mix(vec3(1.,.55,.08),vec3(1.,.97,.66),line),alpha);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),ink);
  quad.frustumCulled=false;overlay.add(quad);
  return (camera,targets)=>{
    if(!targets?.length)return;
    let count=0;
    for(const root of targets)root?.traverseVisible(obj=>{
      if(!obj.isMesh)return;
      let m=pool[count++];
      if(!m){
        m=new T.Mesh(obj.geometry,surface);m.matrixAutoUpdate=false;
        shapes.add(m);pool.push(m);
      }
      m.visible=true;m.geometry=obj.geometry;
      m.matrix.copy(obj.matrixWorld);m.matrixWorldNeedsUpdate=true;
    });
    if(!count)return;
    for(let i=count;i<pool.length;i++)pool[i].visible=false;
    const canvas=renderer.domElement,w=canvas.width,h=canvas.height;
    const scale=Math.min(1,1280/Math.max(w,h));
    mask.setSize(Math.round(w*scale),Math.round(h*scale));
    step.set(renderer.getPixelRatio()/w,renderer.getPixelRatio()/h);
    renderer.setRenderTarget(mask);
    renderer.render(shapes,camera);
    renderer.setRenderTarget(null);
    renderer.autoClear=false;
    renderer.render(overlay,camera);
    renderer.autoClear=true;
  };
}
