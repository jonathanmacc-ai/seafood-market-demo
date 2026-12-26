// Separate the live fish under the short ice counter from the stock on ice.
// Both the web game and the Unreal converter read the same original GLB.
export function tankFish(T,shop){
  const shell=shop.getObjectByName('Fish tank');
  // The staff-side slot looks through to the very same school as the front.
  const lining=shell.children[0].material;
  shell.removeFromParent();
  const sheet=(x,y,z,w,h,d,mat)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,-z);shop.add(mesh);
  };
  const panel=shop.getObjectByName('Counter panels').children[0].material;
  for(const child of [...shop.children]){
    if(/^Counter panels|^Service panel handle/.test(child.name))child.removeFromParent();
  }
  for(const [x,y,width,height] of [[2.171,.52,.042,.78],[6.229,.52,.042,.78],[4.2,.15,4.08,.12],[4.2,.878,4.08,.073]])
    sheet(x,y,7.04,width,height,1.16,lining);
  for(const [lo,hi] of [[.09,.483],[.703,.91]]){
    sheet(4.21,(lo+hi)/2,7.58,4.08,hi-lo,.07,lining);
    for(let i=0;i<5;i++)sheet(2.58+.816*i,(lo+hi)/2,7.632,.807,hi-lo,.029,panel);
  }
  for(const h of [.48,.707])sheet(4.21,h,7.64,4.08,.019,.035,shop.shopMaterials[33]);
  for(const x of [2.19,4.21,6.23])sheet(x,.593,7.626,.043,.218,.049,shop.shopMaterials[48]);
  sheet(4.21,.593,7.61,4.04,.21,.008,shop.getObjectByName('Tank glass').children[0].material);
  const live=new T.Group();
  const batches=new Map();
  const v=new T.Vector3(),n=new T.Vector3();
  const parts=[];
  let eyeMaterial;
  shop.updateMatrixWorld(true);
  shop.traverse(m=>{
    if(!m.isMesh)return;
    const label=m.parent.name;
    if(label==='Market fish'||/^Fish eye(?:\.\d+)?$/.test(label))parts.push(m);
  });
  for(const m of parts){
    const g=m.geometry, a=g.attributes, eye=m.parent.name!=='Market fish';
    if(!batches.has(m.material))batches.set(m.material,{p:[],n:[],idx:[]});
    const b=batches.get(m.material), keep=[],map=new Map();
    const at=i=>g.index?g.index.getX(i):i;
    const normal=new T.Matrix3().getNormalMatrix(m.matrixWorld);
    for(let j=0;j<(g.index?.count??a.position.count);j+=3){
      if(!eye&&a.position.getY(at(j))>.8){keep.push(at(j),at(j+1),at(j+2));continue;}
      for(let k=0;k<3;k++){
        const i=at(j+k);
        if(!map.has(i)){
          v.fromBufferAttribute(a.position,i).applyMatrix4(m.matrixWorld);
          n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
          map.set(i,b.p.length/3);
          b.p.push(v.x,v.y,v.z); b.n.push(n.x,n.y,n.z);
        }
        b.idx.push(map.get(i));
      }
    }
    if(eye){eyeMaterial=m.material;m.removeFromParent();}
    else g.setIndex(keep);
  }
  for(const [mat,b] of batches){
    // Duplicate the far eye so it stays visible on the return pass.
    if(mat===eyeMaterial){
      const count=b.p.length/3;
      for(let j=0;j<3*count;j+=3){
        b.p.push(b.p[j],b.p[j+1],-12.864-b.p[j+2]);
        b.n.push(b.n[j],b.n[j+1],-b.n[j+2]);
      }
      const len=b.idx.length;
      for(let j=0;j<len;j+=3)b.idx.push(count+b.idx[j],count+b.idx[j+2],count+b.idx[j+1]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
    geo.setIndex(b.idx);
    geo.boundingSphere=new T.Sphere(new T.Vector3(4.19,.5,-6.83),2.2);
    const mesh=new T.Mesh(geo,mat);
    live.add(mesh);
  }
  return live;
}

// Travel along parallel straights with semicircular turns at each end.
export function swimSchool(T,live){
  const tracks=Array.from({length:11},(_,i)=>({i,vertices:[]}));
  for(const mesh of live.children){
    const {position:p,normal:n}=mesh.geometry.attributes;
    p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
    for(let j=0;j<p.count;j++){
      const i=Math.round((p.getX(j)-2.42)/.354);
      const x=p.getX(j)-(2.42+.354*i);
      tracks[i].vertices.push({p,n,j,x,z:p.getZ(j)+6.432,y:p.getY(j)-(.32+i%3*.106),
        nx:n.getX(j),nz:n.getZ(j),flex:Math.max(0,(x+.025)/.20)**2});
    }
  }
  const r=.188, run=3.12, arc=Math.PI*r, total=2*(run+arc);
  return t=>{
    for(const {i,vertices} of tracks){
      const lane=i%3, group=Math.floor(i/3), count=lane===2?3:4;
      let s=(total*(group/count+.075*lane+.035)+t*(.164+.024*lane)+.046*Math.sin(t*.91+i))%total;
      let x,z,theta=0;
      if(s<run){x=run/2-s;z=r;}
      else if(s<run+arc){theta=(s-run)/r;x=-run/2-r*Math.sin(theta);z=r*Math.cos(theta);}
      else if(s<run*2+arc){theta=Math.PI;x=-run/2+s-run-arc;z=-r;}
      else {theta=Math.PI+(s-run*2-arc)/r;x=run/2-r*Math.sin(theta);z=r*Math.cos(theta);}
      const h=.353+.151*lane+.027*Math.sin(.95*t+i*2.7);
      const beat=t*(6.8+.17*i)+i*2;
      const c=Math.cos(theta),d=Math.sin(theta);
      for(const v of vertices){
        const w=v.z+.034*v.flex*Math.sin(beat-10*v.x);
        v.p.setXYZ(v.j,4.19+x+v.x*c-w*d,h+v.y,-6.835+z+v.x*d+w*c);
        v.n.setXYZ(v.j,v.nx*c-v.nz*d,v.n.getY(v.j),v.nx*d+v.nz*c);
      }
    }
    for(const mesh of live.children){
      mesh.geometry.attributes.position.needsUpdate=true;
      mesh.geometry.attributes.normal.needsUpdate=true;
    }
  };
}
