// The short counter has a separate customer readout. Keep the original
// operator panel and the two existing scene nodes used by the picking camera.
function counterScale(T,shop) {
  const body=shop.getObjectByName('Scale.002');
  const operator=shop.getObjectByName('Operator side');
  shop.remove(shop.getObjectByName('Scale.003'));
  const lid=shop.getObjectByName('Top.001');
  const hanger=shop.getObjectByName('Hanger.001');
  const {x,z}=body.position;
  const base=1.773,w=.486,h=.352,depth=.231;
  const steel=body.children[0].material.clone();
  steel.metalness=.77;
  steel.envMapIntensity=4.4;
  steel.color.setRGB(.80,1.94,1.78);
  steel.roughness=.41;
  const trim=new T.MeshStandardMaterial({color:0x212124,roughness:.45});
  body.clear();
  body.scale.setScalar(1);
  body.position.y=base+h/2;
  function part(material,width,height,thickness,dx,dy,dz) {
    const mesh=new T.Mesh(new T.BoxGeometry(width,height,thickness),material);
    mesh.position.set(dx,dy,dz);
    body.add(mesh);
    return mesh;
  }
  part(trim,w,h,depth,0,0,0);
  const front=depth/2;
  part(steel,w-.019,h-.023,.009,0,.002,front);
  lid.scale.set(w/.468,.26,.94);
  lid.position.y=base+h+.008;
  hanger.scale.y=(3.02-lid.position.y)/.76;
  hanger.position.y=(3.02+lid.position.y)/2;

  // Fit the existing staff keypad to the new shell, preserving its UVs.
  operator.position.set(x,body.position.y,z-front-.001);
  operator.scale.setScalar(1);
  const keypad=operator.children[0].geometry.clone();
  operator.children[0].geometry=keypad;
  keypad.center();
  const size=keypad.boundingBox.getSize(new T.Vector3());
  // This quad already faces the staff aisle.
  keypad.scale((w-.012)/size.x,(h-.012)/size.y,1);

  const screen=document.createElement('canvas');
  screen.width=768;screen.height=256;
  const ctx=screen.getContext('2d');
  const map=new T.CanvasTexture(screen);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  function readout(kg=0,price=0) {
    ctx.fillStyle='#15151a';ctx.fillRect(0,0,768,256);
    ctx.fillStyle='#a3da46';ctx.fillRect(106,52,554,130);
    ctx.fillStyle='#e9e7dc';ctx.font='bold 20px sans-serif';
    ctx.textAlign='center';
    ctx.fillText('DIGI',55,136);
    ctx.fillRect(30,204,246,27);
    ['TARE','NET kg','PRICE/kg','TOTAL'].forEach((label,i)=>{
      const cx=176+i*138;
      ctx.fillStyle='#e9e7dc';ctx.font='bold 19px sans-serif';ctx.fillText(label,cx,34);
      ctx.fillStyle='#364817';ctx.font='44px monospace';
      ctx.fillText([0,kg,price,kg*price][i].toFixed(2),cx,129,129);
    });
    map.needsUpdate=true;
  }
  readout();
  const lcd=new T.MeshStandardMaterial({map,color:0x555555,roughness:.42,emissiveMap:map,emissive:0xffffff,emissiveIntensity:1.1});
  shop.shopMaterials.push(lcd);
  part(trim,.3,.099,.013,0,-.080,front+.010);
  const face=new T.Mesh(new T.PlaneGeometry(.296,.096),lcd);
  face.position.set(0,-.080,front+.017);
  body.add(face);
  const sticker=new T.MeshStandardMaterial({color:0xeee9d9});
  part(sticker,.07,.039,.001,-.172,.103,front+.005);
  part(trim,.061,.004,.001,-.172,.108,front+.006);
  return readout;
}

function prepTiles(T,shop) {
  // This run has tall glazed panels, with just one joint above the splashback.
  // Keep the original wall as parent so cutaway and the light switch still work.
  const wall=shop.getObjectByName('Rinse wall');
  for(const child of [...shop.children])if(/^Steel seam(\.|$)/.test(child.name))shop.remove(child);
  const canvas=document.createElement('canvas');
  const W=canvas.width=1024,H=canvas.height=1280;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#e3e4df';ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=.32;
  ctx.drawImage(wall.children[0].material.map.image,0,0,W,H);
  ctx.globalAlpha=1;
  const joints=[.34,1.2,2.06].map(x=>Math.round(x*W/2.49));
  const row=Math.round(H*(1-1.34/3));
  ctx.fillStyle='rgba(125,136,143,.044)';
  ctx.fillRect(joints[0],0,joints[1]-joints[0],row);
  ctx.fillRect(joints[2],0,W-joints[2],row);
  for(const [offset,color] of [[-1,'#f3f2eb'],[0,'#666860'],[1,'#b7b7af']]){
    ctx.fillStyle=color;
    for(const x of joints)ctx.fillRect(x+offset,0,1,H);
    ctx.fillRect(0,row+offset,W,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const glaze=new T.MeshStandardMaterial({map,roughness:.29,metalness:0,envMapIntensity:.55});
  const panel=wall.children[0];
  panel.material=glaze;
  // Project across the full width rather than using the exported cube atlas.
  const geometry=panel.geometry.clone();
  panel.geometry=geometry;
  geometry.computeBoundingBox();
  const {position,uv}=geometry.attributes;
  const {min,max}=geometry.boundingBox;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(position.getX(i)-min.x)/(max.x-min.x),(position.getY(i)-min.y)/(max.y-min.y));
  }
}

export function fitCounter(T,shop) {
  prepTiles(T,shop);
  return counterScale(T,shop);
}
