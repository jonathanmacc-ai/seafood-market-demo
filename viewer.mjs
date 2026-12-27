import {installStudio} from './studio.mjs?v=33z-poc1250';
import {fitCounter} from './fixtures.mjs?v=33w';
import {handling} from './handling.mjs?v=33v';
import {closingShift} from './closing.mjs?v=33v';
import {ui,t,attribute as uiAttribute,localize,setupLanguage} from './language.mjs?v=33v';
import {focusLight} from './focus.mjs?v=33o';
import {Motion} from './motion.mjs';
import {taskProps,portableBaskets,bagHooks} from './jobs.mjs?v=33v';
import {jackLimit,palletJack,Freight,parkMop,taps,drains,tapNames} from './pallet.mjs?v=33v';
import {rig} from './rig.mjs?v=33v';
import {setupPhone} from './phone.mjs?v=33v';
import {cutaway} from './walls.mjs?v=33g';
import {Follow} from './follow.mjs?v=30';
import {replaceCart, newCart, overlaps, localPoint, canGrip, drive, cartFits, cartRenderer} from './trolley.mjs?v=33v';
import {tankFish,swimSchool} from './swim.mjs?v=33';
import * as T from './three.module.min.js';
import { ambience } from './ambience.mjs?v=33x';

const settings=setupLanguage();
const host = document.querySelector('main');
const status = document.querySelector('#status');
const byId = id => document.getElementById(id);
const products = [
  ['三文魚頭', 450, 9.8], ['三文魚腩', 150, 19.8], ['三文魚扒', 300, 24.8],
  ['三文魚柳', 250, 28.8], ['三文魚尾', 350, 16.8], ['灰馬頭扒', 200, 18.8],
  ['吞拿魚扒', 250, 32.8], ['馬交魚扒', 200, 21.8], ['金馬頭扒', 250, 26.8],
  ['Tilapia 魚柳', 200, 14.8],
].map(([name, grams, price]) => ({name, grams, price}));
const stations = {
  pick: {name:'短冰檯', action:'揀魚', at:[4.3,8.01], sign:[4.3,7.6,2.03]},
  weigh: null,
  deliver: {name:'交貨位', action:'交貨', at:[4.6,1.75], sign:[4.6,1.1,1.98]},
};
const money = amount => '$' + amount.toFixed(2);
const weight = grams => (grams / 1000).toFixed(2) + ' kg';

// Reflect the rectangular ceiling panels only where the floor has a water film.
function wetTileMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      float panel(vec2 p, vec2 centre) {
        vec2 d = abs(p-centre);
        return (1.-smoothstep(.38,.78,d.x))*(1.-smoothstep(.14,.52,d.y));
      }
      void main() {
        vec3 eye = normalize(cameraPosition-world);
        vec2 p = world.xz - eye.xz * (3. / max(.18,eye.y));
        vec2 ripple = vec2(sin(world.x*251.+world.z*87.),sin(world.z*188.+world.x*56.));
        p += ripple*.072;
        float reflection = panel(p,vec2(1.8,-8.4)) + panel(p,vec2(4.8,-8.4))
          + panel(p,vec2(7.2,-8.4)) + panel(p,vec2(4.8,-2.4)) + panel(p,vec2(7.2,-3.6));
        float pink = (1.-smoothstep(.06,.42,abs(p.y+6.69))) * (1.-smoothstep(2.,2.5,abs(p.x-4.36)));
        vec3 colour = vec3(.057,.062,.058) + reflection*vec3(.27,.25,.21) + pink*vec3(.22,.032,.055);
        gl_FragColor = vec4(colour,.115+.075*reflection+.045*pink);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

function attribute(json, binary, index) {
  const a = json.accessors[index];
  const v = json.bufferViews[a.bufferView];
  const types = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array,
    5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array};
  const lengths = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
  const size = lengths[a.type];
  const C = types[a.componentType];
  const offset = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  if (v.byteStride && v.byteStride !== size * C.BYTES_PER_ELEMENT) {
    throw new Error('Unsupported interleaved buffer');
  }
  return new T.BufferAttribute(new C(binary, offset, a.count * size), size, a.normalized);
}

// Use bind-space masks so folds, glove sheen and fabric grain follow the rig.
function workwear(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 restPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrestPoint=position;');
    shader.fragmentShader='varying vec3 restPoint;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 base=diffuseColor.rgb;
        float neutral=smoothstep(.57,.82,base.b/max(.001,base.r));
        float rubber=smoothstep(.035,.12,base.g-base.r)*smoothstep(.31,.37,abs(restPoint.x));
        float cotton=(1.-smoothstep(.12,.19,abs(restPoint.x)))*smoothstep(.47,.60,restPoint.y)*
          (1.-smoothstep(.77,.81,restPoint.y))*smoothstep(.18,.43,base.g)*(1.-neutral);
        float vinyl=neutral*smoothstep(.17,.48,base.g)*(1.-smoothstep(.70,.74,restPoint.y));
        float apron=smoothstep(.02,.046,restPoint.z)*(1.-smoothstep(.54,.57,restPoint.y))*smoothstep(.24,.28,restPoint.y);
        vinyl=max(vinyl,apron);
        cotton*=1.-vinyl;
        float boot=1.-smoothstep(.18,.218,restPoint.y);
        float grain=fract(sin(dot(floor(restPoint*780.),vec3(31.21,15.31,47.81)))*417.11)-.5;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.96,.81,.34),cotton);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.25,.34,.30),rubber);
        vec2 p=restPoint.xy*1000.;
        float edge=max(abs(p.x)-63., max(p.y-455.,375.+.005*p.x*p.x-p.y));
        float seam=1.-smoothstep(.3,1.6,abs(edge));
        float stitch=(1.-smoothstep(.2,1.,abs(edge+2.8)))*step(.25,sin((p.x+p.y)*1.85));
        float trim=apron*(.36*seam+.18*stitch+.12*exp(-abs(edge-2.)*.47));
        float cloth=dot(base,vec3(.44,.46,.10));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.808,.80)*cloth*(1.-trim),vinyl);
        diffuseColor.rgb*=1.-rubber*.24*exp(-abs(abs(p.x)-335.)*.48);
        diffuseColor.rgb*=1.+grain*(.085*cotton+.035*vinyl);
        diffuseColor.rgb*=1.-.23*boot;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.53,vinyl);
        roughnessFactor=mix(roughnessFactor,.46,rubber);
        roughnessFactor=mix(roughnessFactor,.57,boot);`);
  };
}

async function model(path) {
  async function download(url){
    const response=await fetch(url);
    if(!response.ok)throw new Error('HTTP '+response.status+' '+url);
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(!bytes.length)throw new Error('Empty model');
    return bytes;
  }
  let raw;
  if(Array.isArray(path)){
    let received=0;
    const parts=await Promise.all(path.map(async url=>{
      const chunk=await download(url);
      ui(status,'載入魚檔場景… {0} / {1}',++received,path.length);
      return chunk;
    }));
    raw=new Uint8Array(parts.reduce((n,part)=>n+part.length,0));
    let offset=0;
    for(const chunk of parts){raw.set(chunk,offset);offset+=chunk.length;}
  }else raw=await download(path);
  const header = new DataView(raw.buffer);
  const jsonBytes = header.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(raw.subarray(20, 20 + jsonBytes)));
  const binary = raw.buffer.slice(28 + jsonBytes);
  const filtering = {9728: T.NearestFilter, 9729: T.LinearFilter,
    9984: T.NearestMipmapNearestFilter, 9985: T.LinearMipmapNearestFilter,
    9986: T.NearestMipmapLinearFilter, 9987: T.LinearMipmapLinearFilter};
  const wrapping = {33071: T.ClampToEdgeWrapping, 33648: T.MirroredRepeatWrapping,
    10497: T.RepeatWrapping};
  const images = [];
  for (const image of json.images) {
    const view = json.bufferViews[image.bufferView];
    const buffer = binary.slice(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    const url = URL.createObjectURL(new Blob([buffer], {type: image.mimeType}));
    try {
      const element = new Image();
      element.src = url;
      await element.decode();
      images.push(element);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const textures = json.textures.map(data => {
    const tex = new T.Texture(images[data.source]);
    const sampler = json.samplers?.[data.sampler] ?? {};
    tex.flipY = false;
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = wrapping[sampler.wrapS] ?? T.RepeatWrapping;
    tex.wrapT = wrapping[sampler.wrapT] ?? T.RepeatWrapping;
    tex.minFilter = filtering[sampler.minFilter] ?? T.LinearMipmapLinearFilter;
    tex.magFilter = filtering[sampler.magFilter] ?? T.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  });
  const mats = json.materials.map(mat => {
    if (mat.name === 'Damp porcelain') return wetTileMaterial();
    const p = mat.pbrMetallicRoughness ?? {};
    const rgba = p.baseColorFactor ?? [1, 1, 1, 1];
    const m = new T.MeshStandardMaterial({
      color: new T.Color().setRGB(...rgba.slice(0, 3)),
      map: textures[p.baseColorTexture?.index] ?? null,
      roughness: p.roughnessFactor ?? 1,
      metalness: p.metallicFactor ?? 1,
      transparent: mat.alphaMode === 'BLEND',
      opacity: rgba[3],
      side: mat.doubleSided ? T.DoubleSide : T.FrontSide,
      depthWrite: mat.alphaMode !== 'BLEND',
      alphaTest: mat.alphaMode === 'MASK' ? (mat.alphaCutoff ?? .5) : 0,
      emissive: new T.Color().setRGB(...(mat.emissiveFactor ?? [0, 0, 0])),
      emissiveIntensity: mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
      envMapIntensity: .60,
    });
    if(mat.name==='Speckled ceramic'){
      m.normalMap=textures[mat.normalTexture.index];
      m.normalMap.colorSpace=T.NoColorSpace;
      m.normalScale.set(.78,.78);
      m.envMapIntensity=.11;
    }
    if(mat.name==='Wood effect porcelain')m.envMapIntensity=.22;
    if(mat.name==='Kumar workwear')workwear(m);
    m.name = mat.name ?? '';
    return m;
  });
  const attribs = {POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1',
    COLOR_0: 'color', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight'};
  const meshes = json.meshes.map(data => {
    const group = new T.Group();
    for (const primitive of data.primitives) {
      const geo = new T.BufferGeometry();
      for (const [key, val] of Object.entries(primitive.attributes)) {
        if (attribs[key]) geo.setAttribute(attribs[key], attribute(json, binary, val));
      }
      if (primitive.indices !== undefined) geo.setIndex(attribute(json, binary, primitive.indices));
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const Mesh = geo.attributes.skinIndex ? T.SkinnedMesh : T.Mesh;
      group.add(new Mesh(geo, mats[primitive.material]));
    }
    return group;
  });
  const joints = new Set(json.skins?.flatMap(skin => skin.joints));
  const nodes = json.nodes.map((data, index) => {
    const ob = joints.has(index) ? new T.Bone() : data.mesh === undefined ? new T.Group() : meshes[data.mesh].clone();
    ob.name = data.name ?? '';
    if (data.translation) ob.position.fromArray(data.translation);
    if (data.rotation) ob.quaternion.fromArray(data.rotation);
    if (data.scale) ob.scale.fromArray(data.scale);
    if (data.matrix) new T.Matrix4().fromArray(data.matrix).decompose(ob.position, ob.quaternion, ob.scale);
    return ob;
  });
  json.nodes.forEach((data, i) => data.children?.forEach(j => nodes[i].add(nodes[j])));
  const group = new T.Group();
  for (const i of json.scenes[json.scene ?? 0].nodes) group.add(nodes[i]);
  group.updateMatrixWorld();
  json.nodes.forEach((data, index) => {
    if (data.skin === undefined) return;
    const skin = json.skins[data.skin];
    const matrices = attribute(json, binary, skin.inverseBindMatrices).array;
    const inverses = skin.joints.map((_, i) => new T.Matrix4().fromArray(matrices, i * 16));
    const skeleton = new T.Skeleton(skin.joints.map(i => nodes[i]), inverses);
    for (const mesh of nodes[index].children) {
      mesh.bind(skeleton, mesh.matrixWorld);
      mesh.frustumCulled = false;
    }
  });
  group.animations = (json.animations ?? []).map(clip => {
    const tracks = clip.channels.map(({target, sampler}) => {
      const {input, output} = clip.samplers[sampler];
      const rotation = target.path === 'rotation';
      const Track = rotation ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      const property = rotation ? 'quaternion' : target.path==='scale'?'scale':'position';
      return new Track(nodes[target.node].uuid + '.' + property,
        attribute(json, binary, input).array, attribute(json, binary, output).array);
    });
    return new T.AnimationClip(clip.name, -1, tracks);
  });
  group.shopMaterials=mats;
  return group;
}

const pos = (x, y, z) => new T.Vector3(x, z, -y);
// Shop metres. Keep both staff aisles continuous around the L-shaped ice bed.
const obstacles = [
  [7.91,8.4,6.55,7.51],
  [-1.22,.04,-3.97,.30],[.04,5.09,-.60,-.54],[2.17,3.95,-.50,.33],[3.95,5.03,-.39,.43],
  [-1.22,.83,.3,1.57],[-1.22,-.55,1.47,2.2],[-1.22,-.65,2.2,3.45],
  [-1.22,-.99,5.02,5.3],[-1.22,-.64,5.46,6.1],[-1.22,-.80,6.09,6.23],[-1.22,-.54,6.23,7.32],[-1.22,.08,7.36,9.6],
  [.94,2.3,.6,7.08],[2.11,6.29,6.31,7.65],
  [.82,.95,1.62,1.78],[.82,.95,4.82,4.98],[.82,.95,6.02,6.18],
  [2.47,4.96,8.8,9.6],[5.01,7.165,8.84,9.535],
  [4.99,8.4,11.11,11.21],[6.545,7.955,10.99,11.11],[6.55,6.85,4.95,5.29],[7,8.4,1.94,6.43],
  [6.44,7.26,2.1,3.89],[6.62,8.02,.96,1.96],[7.74,8.10,.4,.75],
  [-1.3,4.99,9.56,11.2],[5.04,5.64,8.5,9.1],
  [1.5,2.52,9.32,9.6],[2.64,3.26,8.58,9.13],[4.2,4.82,8.58,9.13],

];
const pails = [...taps,[],[-.58,5.86],
               [8.08,8.98],[8.21,.91],[8.21,1.29]];
const cartBox = newCart(), freight=new Freight(obstacles,pails,cartBox,freeFloor);
function canWalk(x,z,margin=.21) {
  return freeFloor(x,-z,margin,true) && !overlaps(cartBox,x,-z,margin) && !freight.tall(x,-z,margin);
}
function freeFloor(x,y,margin=.21,onFoot=false) {
  if (x-margin< -1.2 || x+margin>8.39 || y-margin< -3.94 || y+margin>11.11) return false;
  if (x>1.06 && x<2.11 && y>7.08 && y<7.64+margin && (y-7)*1.0576-(x-1.06)*.64<margin*Math.hypot(1.0576,.64)) return false;
  return !obstacles.some(([a,b,c,d]) =>
    Math.max(a-x,0,x-b)**2+Math.max(c-y,0,y-d)**2 < margin*margin) &&
    (onFoot||!pails.some(([a,b,r=.16]) => (x-a)**2+(y-b)**2 < (margin+r)**2));
}

// Use the same swept circle for joystick movement, automatic travel and shortcuts.
function clearPath(from,to) {
  const steps = Math.max(1,Math.ceil(from.distanceTo(to)/.035));
  for (let i=1; i<=steps; i++) {
    if (!canWalk(T.MathUtils.lerp(from.x,to.x,i/steps),T.MathUtils.lerp(from.z,to.z,i/steps))) return false;
  }
  return true;
}

const corners = [[4.5,3],[4.5,5.5],[6.14,5.7],[6.63,6.02],[6.63,6.93],
  [6.63,8.04],[5.98,8.04],[4,8.04],[1.78,8.14],[1.23,7.71],[.48,7.51],
  [.22,6.92],[.12,5.8],[.12,4.23],[.12,2.15],[1.22,9.03],[2.12,8.7],
  [2.78,1.8],[2.67,1.31],[4.46,1.38],[5.24,1.65],[6.21,-1.53],[5.8,1.9],[6.1,4.5],
  [1.16,9.1],[3.55,-2.68],[1.48,-2.68],[2.80,-2.44],[3.42,-1.37],[7.36,7.04],[7.39,8.94],[6.22,.32],[7.86,.28],[7.69,9.11],[7.88,9.34],[8.01,9.54],[7.99,10.13],[7.54,9.87],[7.32,10.45],[6.18,10.45],[5.37,10.32],[5.92,3.21],[5.94,3.97]]
  .map(([x,y]) => pos(x,y,0));
function walkRoute(start,end) {
  // When towing from behind the tank, draw the rear wheels clear of its
  // end post before turning into the staff aisle.
  if(freight.ice.tool==='tow'&&start.z< -9.56&&start.x<7.8&&end.z> -9.5){
    const elbow=pos(7.93,9.68,0);
    if(clearPath(start,elbow)){
      const tail=walkRoute(elbow,end);
      if(tail.length)return [elbow,...tail];
    }
  }
  const bin=freight.ice.drag?pos(freight.ice.bin.x,freight.ice.bin.y,0):null;
  const clear=(a,b)=>{
    if(bin){
      const d=b.clone().sub(a),t=T.MathUtils.clamp(bin.clone().sub(a).dot(d)/(d.lengthSq()||1),0,1);
      if(a.clone().addScaledVector(d,t).distanceTo(bin)<Math.min(.49,start.distanceTo(bin))-.00001)return false;
    }
    return clearPath(a,b);
  };
  if(clear(start,end))return [end];
  const nodes=corners.slice();
  if(bin)for(let i=0;i<16;i++){
    const a=i*Math.PI/8,q=bin.clone().add(pos(.54*Math.sin(a),.54*Math.cos(a),0));
    if(canWalk(q.x,q.z))nodes.push(q);
  }
  for(const u of [-.49,.49])for(const v of [-.79,.79]){
    const [x,y]=localPoint(cartBox,u,v);
    if(canWalk(x,-y))nodes.push(pos(x,y,0));
  }
  const queue = new Set([start]), distance = new Map([[start,0]]), parent = new Map();
  while (queue.size) {
    let a;
    for (const b of queue) if (!a || distance.get(b)<distance.get(a)) a=b;
    if (a===end) {
      const path=[];
      for (let p=end;p!==start;p=parent.get(p)) path.unshift(p);
      return path;
    }
    queue.delete(a);
    const next = nodes.filter(b=>a!==b && clear(a,b));
    for (const b of clear(a,end) ? [...next,end] : next) {
      const cost=distance.get(a)+a.distanceTo(b);
      if (cost >= (distance.get(b) ?? Infinity)) continue;
      parent.set(b,a);
      distance.set(b,cost);
      queue.add(b);
    }
  }
  return [];
}

async function main() {
  const renderer = new T.WebGLRenderer({antialias: true, powerPreference: 'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer:coarse)').matches ? 1.1 : 1.55));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .70;
  host.prepend(renderer.domElement);
  uiAttribute(renderer.domElement,'aria-label', '可探索的魚部三維場景');

  const scene = new T.Scene();
  scene.background = new T.Color('#151715');
  scene.add(new T.HemisphereLight('#e2ecfb','#8c7861', .78));
  const area = new T.Scene();
  area.background = new T.Color(.15,.16,.17);
  for (const [p, s, gain] of [[pos(0,1.4,3),[2.1,.11,.17],4],[pos(0,-1,2.8),[2.4,.2,.5],2.5]]) {
    const b = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({color: new T.Color(gain,gain,gain)}));
    b.position.copy(p);
    area.add(b);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(area, .13).texture;
  pmrem.dispose();
  const points = [
    [-.1,4.2,2.78,'#fff3da',14],[1.54,2.5,2.51,'#e2edff',18],[1.54,5.44,2.55,'#c3d7ff',17],
    [2.83,6.56,2.32,'#ff1959',24],[4.65,6.6,2.27,'#ff1551',28],
    [6,6.6,2.32,'#ff1543',18],[3.91,8.46,2.67,'#ffe5ad',22],
    [7.61,4.58,2.48,'#ffdd9c',14],[5.2,1.12,2.58,'#e5f2ff',28],
    [4,6.11,.63,'#aedcff',1.5],
  ];
  for (const [x,y,z,c,power] of points) {
    const l = new T.PointLight(c,power*(c.startsWith('#ff1')?.43:.55),7,2);
    l.position.copy(pos(x,y,z));
    scene.add(l);
  }
  ui(status,'載入魚檔場景…');
  const [geometry,scan] = await Promise.all([model('./Seafood.glb?v=30'),model('./Trolley.glb?v=25')]);
  const customerDisplay=fitCounter(T,geometry);
  const live=tankFish(T,geometry),swim=swimSchool(T,live);
  let lastSwim=-100;
  const tankBounds=new T.Sphere(new T.Vector3(4.19,.51,-6.835),2.1);
  const frustum=new T.Frustum(),matrix=new T.Matrix4();
  const cart = replaceCart(T,geometry,scan);
  const drawCart=cartRenderer(T,cart);
  parkMop(geometry,true);
  const parts=palletJack(T,geometry);
  scene.add(...Object.values(parts));
  for(const m of parts.Carton.children)m.userData.loops=m.material===geometry.shopMaterials[107];
  parts.boxes=freight.boxes.map((_,i)=>{
    const box=i?parts.Carton.clone():parts.Carton;
    if(i)scene.add(box);
    return box;
  });
  scene.add(geometry,live,cart);
  const updateWalls=cutaway(geometry);
  ui(status,'載入角色…');
  const actor = new T.Group(),body=new T.Group(),jump=new Motion();
  const drawBaskets=portableBaskets(T,geometry,scene,freight);
  const drawTasks=taskProps(T,scene,parts);
  actor.add(body);
  let run=false,lastTask='',lastDrops=0;
  const player=()=>({x:actor.position.x,y:-actor.position.z,a:Math.PI-actor.rotation.y,height:jump.feet});
  let handlingMove=null;
  const closing=closingShift(T,scene,geometry,renderer,freight);
  const loads=handling(T,freight,parts,geometry,boxStance,closing);
  const busy=()=>!!freight.ice.busy||!!freight.squat||!!handlingMove||!!closing.hand;
  const running=()=>run||keys.has('shift');
  const flying=()=>jump.air||jump.queue;
  let pushing=false, gripping=false, pushBlend=0;
  const outfits=new Map([['LU',rig(T,await model('./Worker.glb'),1.70)]]);
  let {worker,clip,mixer,walk,oppositeStep,stand,gait,motion,push:posePush,hand}=outfits.get('LU');
  actor.position.copy(pos(4.6,3.2,0));
  actor.rotation.y = Math.PI;
  body.add(worker);
  const updateSound = ambience(actor.position,byId('sound'));
  const fill = new T.PointLight(0xfff5ec, .35, 1.45, 2);
  fill.position.set(0,1.55,.67);
  actor.add(fill);
  scene.add(actor);
  const shadow = new T.Mesh(new T.CircleGeometry(.33, 32),
    new T.MeshBasicMaterial({color:0x181410, transparent:true, opacity:.25, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.scale.y = .68;
  shadow.position.y = .012;
  const soft=document.createElement('canvas');soft.width=soft.height=96;
  const ctx=soft.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'#fff');grad.addColorStop(.45,'#ffffffba');grad.addColorStop(1,'#ffffff00');
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);shadow.material.map=new T.CanvasTexture(soft);
  shadow.scale.set(1.48,1,1);actor.add(shadow);
  const cast=g=>g.traverse(m=>{if(m.isMesh)m.castShadow=true;});
  for(const g of [worker,cart,...parts.boxes,...parts.pails.flat(),...freight.baskets.map(b=>b.g),...closing.boards.map(b=>b.g),parts.Green,parts.Board,parts.Jack,parts.Forks])cast(g);
  for(const o of geometry.children)if(/^(Shop floor|Preparation floor|Chopping block|End grain|Prep sink|Ice surface|White work board)/.test(o.name))o.traverse(m=>{if(m.isMesh)m.receiveShadow=true;});
  const contacts=[...parts.boxes,...freight.baskets.map(b=>b.g),...parts.pails.map(a=>a[0])].map(mesh=>{
    const m=shadow.clone();m.material=shadow.material.clone();m.scale.set(1,.83,1);scene.add(m);return [mesh,m];
  });
  const camera = new T.PerspectiveCamera(58, 1, .035, 38);
  camera.rotation.order = 'YXZ';
  const gl = renderer.domElement;
  const keys = new Set();
  const stick = byId('stick');
  const thumb = byId('thumb');
  const input = new T.Vector2();
  let stickPointer = null;
  const travel=byId('travel'),steering=byId('steering');
  const fingers=new Map();
  let steerTarget=null;
  let drag = null;
  const station = byId('station');
  const glow=focusLight(T,renderer);
  const action = byId('action');
  const fish = byId('fish');
  const notice = byId('notice');
  const items = products.map((_, i) => geometry.children.find(ob => ob.name.startsWith(String(i+1).padStart(2,'0')+' · ')));
  if (items.some(item => !item)) throw new Error('Missing fish display');
  // Read the existing pan locations. The product keypad lives only in the HUD.
  const scalePad=byId('scalePad'),scaleKeys=byId('scaleKeys');
  const scales=['Weighing pan','Weighing pan.001'].map((name,i)=>{
    const bounds=new T.Box3().setFromObject(geometry.getObjectByName(name),true);
    const pan=bounds.getCenter(new T.Vector3());
    pan.y=bounds.max.y+.003;
    const x=pan.x,y=-pan.z;
    return {mesh:geometry.getObjectByName(name),name:i?'短冰檯磅':'長冰檯磅',action:'磅重',pan,sign:[x,y,2.02],
      at:i?[x,y+.84]:[x-1.15,y],facing:i?0:Math.PI/2,
      eye:i?pos(x+.23,y+1.28,2.01):pos(x+1.30,y-.39,2.01),
      aim:pos(x,y,1.84)};
  });
  function closestScale(origin){
    let best;
    for(const station of scales){
      const path=walkRoute(origin,pos(...station.at,0));
      if(!path.length)continue;
      const length=path.reduce((sum,q,i)=>sum+q.distanceTo(path[i-1]||origin),0);
      if(!best||length<best.length)best={station,path,length};
    }
    return best;
  }
  const lastScaleCheck=new T.Vector3(-100,0,0);
  stations.weigh=scales[1];
  products.forEach((product,i)=>{
    const button=document.createElement('button');
    button.innerHTML='<b>'+((i+1)%10)+'</b>'+product.name;localize(button);
    button.onclick=()=>pressScale(i);
    scaleKeys.append(button);
  });
  for(const ob of geometry.children)if(ob.name.startsWith('Hanging bags'))ob.visible=false;
  const racks=bagHooks(T,scene);
  const overhead=['Scale.002','Operator side','Top.001','Hanger.001','Scale arm.001','Weighing pan.001'].map(n=>geometry.getObjectByName(n));
  let productKey=-1;
  function pressScale(index){
    if(index<0)return;
    productKey=index;
    showPortions();
  }
  const portions = new T.Group();
  scene.add(portions);
  const parcel = new T.Group();

  const plastic = new T.MeshStandardMaterial({color:0xe5f1f4, transparent:true, opacity:.42,
    roughness:.3, depthWrite:false, side:T.DoubleSide});
  const bag = new T.Mesh(new T.CylinderGeometry(.09,.12,.25,12),plastic);
  bag.scale.z = .65;
  bag.position.y = -.22;
  parcel.add(bag);
  const tie = new T.Mesh(new T.CylinderGeometry(.016,.09,.1,12),plastic);
  tie.scale.z = .65;
  tie.position.y = -.045;
  parcel.add(tie);
  const label = new T.Mesh(new T.BoxGeometry(.106,.062,.006), new T.MeshStandardMaterial({color:0xfff8eb}));
  label.position.set(0,-.17,.064);
  parcel.add(label);
  const contents = new T.Group();
  contents.position.y = -.26;
  parcel.add(contents);
  scene.add(parcel);
  const panBag=new T.Group();
  const wrap=bag.clone(),neck=tie.clone();
  wrap.scale.set(1.56,.79,1.18);wrap.position.y=.09;
  neck.scale.set(1.55,1.03,1.16);neck.position.y=.24;
  panBag.add(wrap,neck);scene.add(panBag);

  const target = new T.Mesh(new T.RingGeometry(.42, .46, 64),
    new T.MeshBasicMaterial({color:0xffb744, side:T.DoubleSide}));
  target.rotation.x = -Math.PI / 2;
  scene.add(target);
  let selectedDisplay=null;
  let orders, receipt, selected, quantity, stage, mode, route, arrived;
  let dirty = true;
  let yaw = 0;
  let pitch = -.31;
  let savedView, stride = 0;
  let follow = new Follow();
  let previous = 0;
  let moving = false;
  const current = () => orders[receipt.length];
  const grams = () => selected.grams * quantity;
  const bill = () => Math.round(grams() * selected.price / 10) / 100;
  const total = () => receipt.reduce((sum, entry) => sum + entry.price, 0);
  const bagInHand=()=>stage==='weigh'||stage==='deliver';
  const destination = () => pos(...stations[stage].at, 0);
  function inStationRange(){
    if(!current()||closing.engaged)return false;
    if(stage==='weigh')return actor.position.distanceTo(destination())<.64;
    if(stage!=='pick')return actor.position.distanceTo(destination())<.95;
    const x=actor.position.x,y=-actor.position.z;
    return y>=7.65&&y<=8.63&&x>=1.48&&x<=6.46;
  }
  const explore = byId('explore');
  const inside = () => actor.position.z < -6.65 || actor.position.x < .94;

  function updateTicket() {
    byId('dots').hidden=!orders.length;
    if(orders.length)ui(byId('count'),'{0} / {1} 單',receipt.length,orders.length);
    else ui(byId('count'),'收檔');
    byId('sales').querySelector('b').textContent = money(total());
    document.querySelectorAll('#dots i').forEach((dot,i) => dot.classList.toggle('done', i < receipt.length));
    if (!current()) return;
    ui(byId('customer'),current().customer);
    ui(byId('number'),'客單 {0}',String(receipt.length+1).padStart(2,'0'));
    ui(byId('item'),current().product.name);
    ui(byId('request'),'要 {0} · {1}/kg',weight(current().target),money(current().product.price));
    byId('held').hidden = !selected || stage === 'pick';
    if (selected) ui(byId('held'),stage==='deliver'?'已包好 {0} × {1}':'手上有 {0} × {1}', selected.name,quantity);
  }

  let nearBar='', nearby='', latch=0, gripStride=0;
  const cargo=byId('cargo'),names={board:'木卡板',cart:'四轆車',green:'綠色直立車',jack:'唧車'};
  const driving=()=>cartBox.held||!!freight.held;
  const carrying=()=>!!freight.handBox;
  function support(){
    if(handlingMove||closing.hand)return '';
    const site=freight.support(player());
    if(!site||carrying()||site==='floor')return site;
    const b=site==='board'?freight.boardStack(player(),false)?.boxes[0]:freight.stack(site)[0];
    return b&&loads.covered(b)?'':site;
  }
  function startMove(m){
    if(!m){ui(byId('hint'),'呢度唔夠位，行開少少再試');return;}
    handlingMove=m;jump.dx=jump.dy=0;stopInput();route=[];dirty=true;updatePrompt();
  }
  function guideClosing(){
    const p=player(),empty=closing.slots.filter(q=>!q.board);
    let ends=closing.hand?empty.map(q=>q.index<8?[2.67,Math.min(6.01,q.y)]:[q.x,8.03]):[empty.length?[7.37,6.91]:[7.32,7.37]];
    ends.sort(([x,y],[u,v])=>Math.hypot(x-p.x,y-p.y)-Math.hypot(u-p.x,v-p.y));
    stopInput();
    for(const [x,y] of ends){
      route=walkRoute(actor.position,pos(x,y,0));if(route.length)return;
    }
    ui(byId('hint'),'前面有嘢擋住，行近少少再試');
  }
  function inReach(){
    if(carrying()||busy()||bagInHand())return '';
    const clear=(x,y)=>canWalk(x,-y)&&clearPath(actor.position,pos(x,y,0));
    const x=actor.position.x,y=-actor.position.z;
    return canGrip(cartBox,x,y,clear)?'cart':freight.near(x,y,clear);
  }
  function jumpNow(){
    if(mode!=='walk'||phone.open||phone.reading||lift||driving()||busy()||carrying())return;
    if(!jump.air){route=[];jump.jump();}
  }
  function taskKey(k){
    const s=freight.ice,p=player();
    if(mode!=='walk'||phone.open||phone.reading||lift||flying()||s.working||freight.squat||carrying()||bagInHand()||driving())return;
    stopInput();route=[];
    if(handlingMove)return;
    if(k==='i'&&(closing.engaged||!current())&&!s.busy)return guideClosing();
    if(closing.hand)return;
    if((s.basket&&!['basket','r'].includes(k))||(k==='c'&&s.busy))return;
    if(k==='m'&&(!s.tool&&!s.nearMop(p)||s.tool==='mop'&&(!s.nearMop(p)||s.soaked))){
      if(s.busy&&!s.mopping)return;
      if(s.nearMop(p)){updatePrompt();return;}
      k='return';
    }
    if(k==='return'||k==='i'&&s.mopping){
      if(s.tool==='tow'){
        route=walkRoute(actor.position,pos(4.55,3.65,0));
      }else{
        const c=s.caddy;
        let best=Infinity;
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,q=pos(c.x+.71*Math.sin(a),c.y+.71*Math.cos(a),0);
          if(!canWalk(q.x,q.z)||!s.nearMop({x:q.x,y:-q.z}))continue;
          const path=walkRoute(actor.position,q);
          const cost=path.reduce((d,v,j)=>d+v.distanceTo(path[j-1]||actor.position),0);
          if(path.length&&cost<best){route=path;best=cost;}
        }
      }
      if(!route.length)ui(byId('hint'),'前面有嘢擋住，行近少少再試');
      return;
    }
    if(k==='i'){
      let dest;
      if(s.bucket>=0&&!s.water[s.bucket]&&s.target()>=0){
        const [x,y]=taps[s.target()];
        let best=Infinity;
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8,end=pos(x+.55*Math.sin(a),y+.55*Math.cos(a),0);
          if(!canWalk(end.x,end.z))continue;
          const path=walkRoute(actor.position,end);
          const cost=path.reduce((d,q,j)=>d+q.distanceTo(path[j-1]||actor.position),0);
          if(path.length&&cost<best){route=path;best=cost;}
        }
      }else if(s.bucket>=0){
        let best=Infinity;
        for(const [x,y] of drains){
          const dx=p.x-x,dy=p.y-y,l=Math.max(.01,Math.hypot(dx,dy));
          let end=pos(x+.76*dx/l,y+.76*dy/l,0);
          if(!canWalk(end.x,end.z))end=pos(x,y,0);
          const path=walkRoute(actor.position,end);
          if(!path.length)continue;
          const cost=path.reduce((d,q,i)=>d+q.distanceTo(path[i-1]||actor.position),0);
          if(cost<best){route=path;best=cost;}
        }
      }else{
        const q=s.hook||s.bin;
        if(s.drag&&s.full)dest=pos(.36,7.94,0);
        else if(s.drag||s.tool==='spade')dest=pos(.22,1.94,0);
        else if(s.tool==='hook')dest=pos(q.x,q.y-.57,0);
        else dest=pos(q.x-.37*Math.sin(q.a),q.y-.37*Math.cos(q.a),0);
        if(!canWalk(dest.x,dest.z)){
          for(let i=0;i<16;i++){
            const x=q.x+.46*Math.sin(i*Math.PI/8),y=q.y+.46*Math.cos(i*Math.PI/8);
            if(canWalk(x,-y)){dest=pos(x,y,0);break;}
          }
        }
        route=walkRoute(actor.position,dest);
      }
      if(!route.length)ui(byId('hint'),'前面有嘢擋住，行近少少再試');
      return;
    }
    if(k==='basket'||k==='c'||k==='r'&&s.basket)return startMove(loads.begin(p,'basket',null,k==='r'));
    if((k==='v'&&!s.tool||k==='r'&&s.bucket>=0)&&!(k==='v'&&s.water[s.bucket]&&s.nearDrain(p)))
      return startMove(loads.begin(p,'v',null,k==='r'));
    const ok=s.use(k,p);
    if(s.clean){
      const c=s.clean;
      actor.rotation.y=Math.PI-Math.atan2(c.x-p.x,c.y-p.y);
    }else if(s.working){
      const [x,y]=s.pour?s.drain:[.23,1.55];
      if(s.pour){
        const behind=Math.hypot(x-p.x,y-p.y)<.01?p.a:Math.atan2(x-p.x,y-p.y);
        for(let i=0;i<16;i++){
          const a=behind+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/8;
          const q=pos(x-.76*Math.sin(a),y-.76*Math.cos(a),0);
          if(clearPath(actor.position,q)&&!freight.floor(q.x,-q.z)){s.stance=q;break;}
        }
      }
      actor.rotation.y=Math.PI-Math.atan2(x-p.x,y-p.y);
    }
    updatePrompt();dirty=true;
    if(!ok&&s.basket){ui(byId('hint'),'呢度擺唔落紅籃，行開少少再試');return;}
    if(!ok&&s.mopping)return;
    if(!ok)ui(byId('hint'),s.bucket>=0?'附近有嘢擋住，移開少少再放':k==='r'?'行近有空位嘅檯邊':k==='v'?'行近水桶或黑色去水位':k==='h'?'行近鐵鈎或藍籃':'將藍籃拖到製冰櫃前，掛好鐵鈎');
  }
  function taskOptions(){
    const s=freight.ice,p=player(),opts=[];
    const near=(q,d=.94)=>q&&Math.hypot(p.x-q.x,p.y-q.y)<=d;
    if(bagInHand()||driving()||s.working||freight.squat||handlingMove)return opts;
    if((closing.engaged||!current())&&!s.busy&&!carrying()){
      const a=closing.action(p)?.[0];
      if(!['fit','panel','lights'].includes(a))opts.push(['i',closing.hand?'去封檯':closing.count===16?'去熄燈':'去板架']);
      if(closing.hand)return opts;
    }
    if(s.basket)return primaryLabel!=='放地下'?[['r','放地下']]:opts;
    if(carrying())return primaryLabel!=='放地下'?[['r','放地下']]:opts;
    if(s.tool==='tow')return [['m','攞地拖']];
    if(s.tool==='mop')return !s.soaked&&s.nearMop(p)?[['m','拖黃車']]:[];
    if(s.bucket>=0){
      if(primaryLabel!=='放地下')opts.push(['r','放地下']);
    }else if(!s.tool){
      if(s.nearBasket(p))opts.push(['c','拎紅籃']);
      if(s.nearBucket(p)>=0)opts.push(['v','拎水桶']);
      if(near(s.hook))opts.push(['h','攞鐵鈎']);
      if(near(s.spade))opts.push(['g','攞冰鏟']);
      if(s.nearMop(p))opts.push(['m','攞地拖']);
    }else{
      if(s.tool==='hook'&&(s.canHook(p)||s.drag))opts.push(['h',s.drag?'鬆鈎':'勾藍籃']);
      if(s.tool==='spade'&&s.canFill(p)&&!s.full)opts.push(['g','鏟冰落籃']);
      if(s.freeRack(p))opts.push(['r',s.tool==='hook'?'掛鈎':'放鏟']);
    }
    return opts;
  }
  // The HUD, touch action, keyboard and glow must agree about reach.
  function primary(handle=inReach(),site=bagInHand()?'':support()){
    const p=player(),s=freight.ice;
    if(handlingMove){
      const m=handlingMove;
      return ['',m.kind==='lights'?'撳開關…':m.kind==='panel'?'搬膠板…':m.taking?'拿起貨物…':m.q.z<.1?'蹲低放低…':'慢慢放低…'];
    }
    if(!s.working&&(s.basket||carrying()||s.bucket>=0&&!(s.water[s.bucket]&&s.nearDrain(p))&&s.nearTap(p)<0)){
      const kind=s.basket?'basket':carrying()?'b':'v',q=loads.target(p,kind);
      return [kind,({table:'放上枱面',home:'放返紅籃原位',cart:'放上四轆車',board:'放上木卡板',green:'放上直立車',floor:'放地下'})[q?.site]||'放低'];
    }
    const close=closing.action(p);
    if(closing.hand||close&&!s.busy&&!bagInHand()&&!driving()&&!handle&&(!site||close[0]==='lights'||close[0]==='panel')&&
      (close[0]!=='uncover'||!s.nearBasket(p)&&s.nearBucket(p)<0))return close;
    const result=s.interaction(p,handle,site,bagInHand());
    if(result[0]==='order'&&!inStationRange())return ['',''];
    if(result[0]==='i')return ['',''];
    return result;
  }
  function focusTargets(){
    if(mode==='station')return selectedDisplay?[selectedDisplay]:null;
    if(mode!=='walk'||phone.open||phone.reading||flying()||!primaryKey)return;
    const s=freight.ice,p=player();
    const vehicles={green:[parts.Green,parts.Tyres],jack:[parts.Jack,parts.Links,parts.Forks,parts.Rollers],cart:[cart],board:[parts.Board]};
    if(['fit','uncover','panel','store','lights'].includes(primaryKey))return closing.focus(p);
    switch(primaryKey){
      case 'grip':return driving()?null:vehicles[nearBar];
      case 'e':case 'q':return vehicles.board;
      case 'b':{
        if(carrying())return vehicles[loads.target(p,'b')?.site];
        const box=nearby==='floor'?freight.groundBox(p):nearby==='board'?
          freight.boardStack(p,false)?.boxes[0]:freight.stack(nearby)[0];
        return [parts.boxes[freight.boxes.indexOf(box)]];
      }
      case 'v':return s.bucket<0?parts.pails[s.nearBucket(p)]:[parts.waterSpot];
      case 'basket':return s.basket?vehicles[loads.target(p,'basket')?.site]:[s.nearBasket(p)?.g];
      case 'tow':return parts.mopCart;
      case 'park':case 'wring':return s.nearMop(p)?[parts.mopCart[0]]:null;
      case 'wipe':return [parts.puddles[s.wetSpot(p)]];
      case 'h':return s.tool?[parts.BlueBin]:[parts.Hook,parts.HookBend];
      case 'g':return s.tool?[parts.BlueBin]:[parts.Shovel];
      case 'order':
        if(stage==='weigh')return [stations.weigh.mesh];
        if(stage==='deliver')return [target];
        if(p.x<2.1)return [geometry.getObjectByName('Corner salmon heads')];
        return items.filter(item=>Math.abs(item.position.x-p.x)<.52);
    }
  }
  let primaryKey='',primaryLabel='';
  function tasks(){
    const s=freight.ice,opts=taskOptions().filter(([k])=>(k==='c'?'basket':k)!==primaryKey),key=JSON.stringify(opts)+s.full+s.tool+s.drag+s.bucket+s.working+driving()+busy();
    if(lastTask===key)return;
    lastTask=key;
    byId('tasks').replaceChildren(...opts.map(([k,name])=>{
      const b=document.createElement('button');
      b.innerHTML=name+' <kbd>'+k.toUpperCase()+'</kbd>';localize(b);b.onclick=()=>k==='r'&&carrying()?loading('r'):taskKey(k);return b;
    }));
    byId('tasks').hidden=!opts.length;
    byId('moveKeys').hidden=busy()||driving();
  }
  function toggleGrip(){
    if(flying()||busy())return;
    const key=driving()?'':inReach();
    if(!driving()&&!key)return;
    stopInput();route=[];
    cartBox.v=freight.speed=0;cartBox.blocked=freight.blocked=false;
    cartBox.held=key==='cart';
    freight.held=cartBox.held?'':key;
    parcel.visible=!key&&stage==='deliver';
    latch=key?(key==='green'?.25:.21):0;
    if(key)gripping=true;
    pushing=!!key;
    dirty=true;updatePrompt();
  }
  function boxStance(p,q){
    const heading=Math.hypot(q.x-p.x,q.y-p.y)<.02?p.a:Math.atan2(q.x-p.x,q.y-p.y);
    for(const angle of [0,.34,-.34,.68,-.68,1.1,-1.1,1.57,-1.57,2.3,-2.3,Math.PI]){
      for(const reach of [.50,.45,.56]){
        const a=heading+angle,x=q.x-reach*Math.sin(a),y=q.y-reach*Math.cos(a);
        if(Math.hypot(x-p.x,y-p.y)>.66||freight.floor(x,y)||!clearPath(actor.position,pos(x,y,0)))continue;
        return {x,y,a};
      }
    }
  }
  function loading(key){
    if(flying()||busy()||mode!=='walk'||phone.open||(bagInHand()&&key==='b'))return;
    if(key==='e'||key==='q')freight.setLift(key==='e');
    else if((key==='b'||key==='r'&&carrying())&&!driving()&&stage!=='deliver'){
      const site=key==='r'?'floor':support()||(carrying()?'floor':'');
      if(!site)return;
      return startMove(loads.begin(player(),'b',site,key==='r'));
    }else return;
    dirty=true;updatePrompt();
  }
  cargo.addEventListener('click',()=>freight.held==='jack'?toggleGrip():loading('b'));
  function updatePrompt() {
    const next=stations[stage],s=freight.ice;
    arrived=inStationRange();
    nearBar=inReach();
    nearby=bagInHand()?'':support();
    const [key,label]=primary(nearBar,nearby);
    primaryKey=key;primaryLabel=label;
    tasks();
    ui(explore,inside()?'返出嚟':'入工作區');
    syncDrivePad();
    const held=driving()||carrying()||busy();
    explore.disabled=byId('face').disabled=held;
    target.visible=key==='order'&&stage==='deliver';
    const showOrder=key==='order'||bagInHand();
    byId('ticket').hidden=!showOrder;
    dirty=true;
    action.hidden=!key;
    action.innerHTML=key?(label||next.action)+' <kbd>E</kbd>':'';localize(action);
    const jack=freight.held==='jack';
    cargo.hidden=jack?key==='grip':!!s.busy||!nearby||key==='b';
    cargo.disabled=false;
    cargo.innerHTML=jack?'放手 <kbd>R</kbd>':'搬起紙箱 <kbd>B</kbd>';localize(cargo);
    let hint='';
    if(!key||s.working||freight.squat)hint=label||'';
    else if(s.basket||carrying())hint=label==='放地下'?'':touchMode?'':'E 放上去 · R 放地下';
    else if(key==='basket')hint='連貨一齊拎';
    else if(s.tool==='tow')hint='WASD 拖車 · M 停車攞地拖';
    else if(s.tool==='mop')hint=s.soaked?'地拖濕透 · 返黃車撳 E 扭乾':key==='wipe'?'E 來回拖地':'行近積水撳 E 吸水';
    else if(key==='tow')hint='E 拖黃車 · M 攞地拖';
    else if(s.bucket>=0)hint=label==='放上枱面'?'':s.water[s.bucket]&&s.nearDrain(player())?'向前倒入去水位':s.nearTap(player())>=0?'對準滴水位':'搵空位放低水桶';
    else if(s.tool==='spade')hint=s.full?'冰已裝好，放低冰鏟':'喺製冰櫃前鏟冰入藍籃';
    else if(s.drag)hint=s.full?'拖緊滿籃冰':s.canFill(player())?'掛好鐵鈎，再攞綠色冰鏟':'拖緊藍籃';
    else if(s.tool)hint='用鐵鈎勾住籃嘅手抽窿';
    else if(driving())hint=jack&&!freight.raised?
      (freight.seated()?'叉已插好，可以升起':'對準木卡板向前推，插到底'):
      cartBox.blocked||freight.blocked?'頂住咗，試吓退後轉軚':touchMode?'上推下拉 · 左右轉軚':'W 推 · S 拉 · A / D 轉軚';
    else if(key==='grip')hint=nearby?'行去車側可以搬箱':names[nearBar];
    else if(key==='b')hint=nearby==='floor'?'':'行近扶手可以推車';
    else if(key==='v'){
      const id=s.nearBucket(player()),site=s.sites.indexOf(id);
      hint=(site>=0?tapNames[site]:'後備桶')+' · '+Math.floor(100*s.water[id])+'%';
    }
    else if(key==='order')hint='已到{0}';

    if((freight.held==='green'||jack)&&!freight.blocked){
      const steering=touchMode?'左撥右轉 · 右撥左轉':'A 右轉 · D 左轉';
      hint=jack&&!freight.straight()?steering+' · 反方向回軚':jack&&!freight.raised?hint+' · '+steering:(touchMode?'上推下拉':'W 推 · S 拉')+' · '+steering;
    }
    if(touchMode&&driving()&&!cartBox.blocked&&!freight.blocked){
      hint=jack&&!freight.straight()?'滑返中間回軚':jack&&!freight.raised&&!freight.seated()?'對準卡板推到底':'';
    }
    if(!handlingMove&&(closing.engaged||!current())&&!driving()&&!s.busy&&!carrying()){
      ui(byId('hint'),'封檯 {0} / {1} · {2}',closing.count,closing.slots.length,
        closing.hand?(label||'去冰檯'):closing.count===16?'去板架旁邊熄燈':'去右邊板架');
    }else ui(byId('hint'),hint,next?.name);
  }

  const handset=new T.Mesh(new T.BoxGeometry(.078,.155,.013),new T.MeshStandardMaterial({color:0x10191c}));
  const display=new T.Mesh(new T.PlaneGeometry(.07,.137),new T.MeshBasicMaterial({color:0x89dece}));
  display.rotation.y=Math.PI;display.position.z=-.007;
  // Rear camera bump stays on the side facing away from the worker.
  const lens=new T.Mesh(new T.CylinderGeometry(.008,.008,.004,14),new T.MeshStandardMaterial({color:0x475565,metalness:.8,roughness:.21}));
  lens.rotation.x=Math.PI/2;lens.position.set(-.026,.063,.008);
  handset.add(display,lens);handset.visible=false;body.add(handset);
  let lift=0;

  function posePhone(){
    gait(stride);
    handset.visible=lift>0;
    if(!lift)return;
    const ease=lift*lift*(3-2*lift);
    handset.position.copy(posePush.phone(ease));
    handset.rotation.set(.87*ease,.22,0,'YXZ');
    handset.scale.setScalar(Math.min(1,4*lift));
  }
  function raisePhone(open){
    stopInput();lastMouse=null;follow.interrupt();
    route=[];
    if(!open&&mode==='face')byId('phone').hidden=true;
    if(open){
      stride=pushBlend=0;
    }
    cameraHelp();
    posePhone();dirty=true;
  }
  const phone=setupPhone(gl,updateSound,async code=>{
    if(!outfits.has(code)){
      const [asset,height]=code==='Kumar'?['./Kumar.glb?v=32',1.76]:['./Cap.glb?v=32',1.76];
      outfits.set(code,rig(T,await model(asset),height));
    }
    body.remove(worker);
    ({worker,clip,mixer,walk,oppositeStep,stand,gait,motion,push:posePush,hand}=outfits.get(code));
    body.add(worker);cast(worker);raisePhone(phone.open);
  },raisePhone,()=>{
    freight.ice.stopLeaks();
    document.cookie='fishMarketDry=1; Max-Age=31536000; Path=/; SameSite=Strict';
    dirty=true;
  });
  freight.dry=document.cookie.split('; ').includes('fishMarketDry=1');
  function setMode(next) {
    if(flying()||busy())return;
    byId('phone').hidden=next!=='walk'&&!phone.reading;
    if(next!=='walk')phone.finish();


    if (mode === 'walk') savedView = {yaw,pitch};
    mode = next;
    lastMouse=null;cameraHelp();
    moving = false;
    stride = 0;
    pushBlend = 0;
    posePush(0);
    stopInput();
    route = [];
    stand();
    const walking = mode === 'walk';
    byId('studioButton').disabled=!walking;
    const atStation = mode === 'station';
    for(const ob of overhead)ob.visible=!(atStation&&stage==='pick');
    station.hidden = !atStation;
    if(!walking)byId('waterAlert').hidden=true;
    byId('controls').hidden = !walking;
    explore.hidden = !walking;
    byId('help').hidden = !walking;
    stick.hidden = !walking;
    syncDrivePad();
    byId('face').hidden = !walking && mode!=='face';
    ui(byId('face'),mode === 'face' ? '返去行路' : '睇角色');
    byId('summary').hidden = mode !== 'done';
    byId('ticket').hidden = mode === 'done' || mode === 'face' || (atStation&&stage!=='deliver');
    customerDisplay();
    panBag.visible=atStation&&stage==='weigh';
    scalePad.hidden=byId('takeBag').hidden=!panBag.visible;
    actor.visible = !atStation || stage==='deliver';
    target.visible = walking;
    selectedDisplay=null;
    portions.clear();
    parcel.visible = (walking&&bagInHand())||(atStation&&stage==='deliver');
    updateTicket();
    if (walking) {
      target.position.copy(destination());
      target.position.y = .015;
      if (savedView) ({yaw,pitch} = savedView);
      follow = new Follow();
      updatePrompt();
    } else if (mode === 'face') {
      yaw = actor.rotation.y;
      pitch = 0;
    }
    dirty = true;
  }

  function start() {
    const choices = [2,6,3,1,4,8,9,0,5,7];
    if (orders) {
      for (let i=choices.length-1; i>0; i--) {
        const j = Math.floor(Math.random()*(i+1));
        [choices[i],choices[j]] = [choices[j],choices[i]];
      }
    }
    const customers = ['陳太','何先生','林小姐'];
    const amounts = [2,3,2];
    orders = customers.map((customer,i) => {
      const product = products[choices[i]];
      return {customer, product, target:product.grams*amounts[i]};
    });
    receipt = [];
    selected = null;
    quantity = 1;
    stage = 'pick';
    Object.assign(cartBox,newCart());freight.reset();jump.reset();body.position.y=0;lastTask="";run=false;byId("run").setAttribute("aria-pressed","false");latch=0;pushing=false;
    const practice=new URLSearchParams(location.search).get('practice');
    if(!freight.dry&&practice==='mop')freight.ice.spill[1]=100;
    closing.reset();handlingMove=null;drawCart(cartBox);
    actor.position.copy(pos(4.6,3.2,0));
    mode = null;
    savedView = null;
    pitch = -.43;
    yaw = 0;
    if(practice==='scale'){actor.position.copy(pos(3.73,8.06,0));yaw=-.065;pitch=-.55;}
    if(practice==='fish'){actor.position.copy(pos(3.20,8.05,0));pitch=-.62;yaw=Math.PI;}
    if(practice==='pail'){actor.position.copy(pos(7.57,9.05,0));yaw=-.83;pitch=-.64;}
    if(practice==='closing'){orders=[];actor.position.copy(pos(7.37,6.91,0));actor.rotation.y=Math.PI/2;yaw=-1.01;pitch=-.50;}
    if(practice==='basket'){actor.position.copy(pos(4.24,.97,0));yaw=Math.PI;pitch=-.56;}
    if(practice==='pallet'){
      actor.position.copy(pos(1.42,-2.74,0));
      pitch=-.61;yaw=1.50;
    }
    if(practice==='jack'){
      actor.position.copy(pos(...freight.grip('jack'),0));
      pitch=-.61;yaw=-freight.jack.a;
    }
    if(practice==='storage'){
      actor.position.copy(pos(...freight.grip('green'),0));
      pitch=-.84;yaw=-freight.green.a;
    }
    if(practice==='cart'){
      Object.assign(cartBox,{x:4.5,y:3.5,a:0});drawCart(cartBox);
      actor.position.copy(pos(...localPoint(cartBox,0,-.92),0));
      pitch=-.54;yaw=0;
    }
    if(practice==='green'){
      Object.assign(freight.green,{x:4.48,y:3.52,a:0});
      actor.position.copy(pos(...freight.grip('green'),0));
      pitch=-.54;yaw=-.91;
    }
    if(practice==='box'){
      Object.assign(freight.green,{x:4.48,y:3.52});
      actor.position.copy(pos(4.58,2.83,0));
      yaw=-1.08;
    }
    actor.rotation.y = yaw + Math.PI;
    if(practice==='jack'||practice==='storage'||practice==='cart')yaw+=.82;
    setMode('walk');
    // Optional close views use the same stock and release actions as normal play.
    if(practice==='carrybox'||practice==='carrybasket'){
      if(practice==='carrybox')freight.moveBox('board',{x:1.42,y:-2.74,a:-1.2},boxStance);
      else freight.ice.moveBasket({x:4.24,y:.97,a:Math.PI});
      actor.position.copy(pos(4.5,3.5,0));
      actor.rotation.y=Math.PI;
      yaw=Math.PI-.61;pitch=-.16;boom=1.8;
      updatePrompt();
    }
  }

  function selectFish(index,corner=false) {
    selected = products[index];
    quantity = 1;
    selectedDisplay=corner?geometry.getObjectByName('Corner salmon heads'):items[index];
    for (const [i, button] of Array.from(fish.children).entries()) {
      button.setAttribute('aria-pressed', String(i === index));
    }
    ui(notice,'{0} · 每件約 {1} g',selected.name,selected.grams);
    byId('confirm').disabled = false;
    dirty = true;
  }

  products.forEach((product,index) => {
    const button = document.createElement('button');
    button.innerHTML= product.name + '<span>' + money(product.price) + '/kg</span>';localize(button);
    button.addEventListener('click', () => selectFish(index));
    fish.append(button);
  });

  function showPortions() {
    portions.clear();
    const display = items[products.indexOf(selected)];
    for (let i=0; i<quantity; i++) {
      const piece = display.children[i].clone();
      piece.position.set((i%2-.5)*.16, Math.floor(i/2)*.038, 0);
      piece.rotation.set(0, i%2 ? .23 : -.23, 0);
      portions.add(piece);
    }
    panBag.position.copy(stations.weigh.pan);
    panBag.rotation.y=portions.rotation.y=stations.weigh.facing;
    portions.position.copy(panBag.position);portions.position.y+=.025;
    portions.scale.setScalar(.74);
    ui(byId('scaleName'),products[productKey]?.name||'請選擇貨品');
    ui(byId('scaleTotal'),weight(grams())+(productKey<0?'':' · '+money(products[productKey].price*grams()/1000)));
    Array.from(scaleKeys.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===productKey)));
    ui(byId('quantity'),'{0} 件',quantity);
    ui(byId('weight'),weight(grams()) + ' · ' + money(bill()));
    const keyed=products[productKey];
    if(stations.weigh===scales[1])customerDisplay(grams()/1000,keyed?.price);
    const difference=grams()-current().target;
    if(!keyed)ui(notice,'撳貨品掣或數字鍵 1–9、0');
    else if(keyed!==selected)ui(notice,'撳咗{0}，請改揀{1}',keyed.name,selected.name);
    else if(!difference)ui(notice,'貨品同重量都啱，撳 E 貼標籤');
    else ui(notice,difference<0?'仲差 {0} g':'多咗 {0} g',Math.abs(difference));
    updateTicket();
    dirty = true;
  }

  function changeQuantity(delta) {
    quantity = T.MathUtils.clamp(quantity+delta, 1, 4);
    showPortions();
  }

  function openStation() {
    setMode('station');
    fish.hidden = stage !== 'pick';
    byId('readout').hidden = stage !== 'weigh';
    ui(byId('stationTitle'),stations[stage].action);
    ui(byId('cancel'),stage === 'weigh' ? '返去揀魚' : '返回');
    ui(byId('confirm'),'{0}{1}',{pick:'拎魚入袋', weigh:'貼標籤', deliver:'收錢交貨'}[stage],touchMode?'':'  [E]');
    byId('confirm').disabled = false;
    if (stage === 'pick') {
      ui(byId('stationTitle'),'揀魚　{0}　{1}',current().product.name,weight(current().target));
      selected = null;
      for (const button of fish.children) button.setAttribute('aria-pressed','false');
      ui(notice,'撳冰檯上嘅魚，或者揀下面嘅魚名');
      byId('confirm').disabled = true;
    } else if (stage === 'weigh') {
      productKey=-1;
      actor.rotation.y=stations.weigh.facing;
      ui(byId('stationTitle'),'{0}　客單　{1}　{2}',stations.weigh.name,selected.name,weight(current().target));
      showPortions();
    } else {
      ui(notice,'{0} · {1} {2} · {3}',current().customer,selected.name,weight(grams()),money(bill()));
    }
  }

  // Follow the same walkable floor as the player, including the rear aisle.
  let service=null;
  const loose=new T.Group();scene.add(loose);
  const sleeve=new T.Group();sleeve.add(bag.clone(),tie.clone());scene.add(sleeve);
  sleeve.visible=false;
  function beginService(){
    const x=T.MathUtils.clamp(items[products.indexOf(selected)].position.x,2.56,6.03);
    const y=7.99;
    const hook=racks.reduce((a,b)=>Math.abs(x-a)<Math.abs(x-b)?a:b);
    const pickup=pos(x,y,0),rack=pos(hook,y,0);
    const nearest=closestScale(rack);
    const legs=[walkRoute(actor.position,pickup),walkRoute(pickup,rack),nearest?.path||[]];
    if(legs.some(path=>!path.length)){
      ui(notice,'有車擋住，請先騰空去掛袋位同電子磅嘅通道');return;
    }
    const piece=items[products.indexOf(selected)].children[0].clone();
    piece.position.set(0,0,0);piece.rotation.set(0,0,0);piece.scale.multiplyScalar(.75);
    loose.clear();loose.add(piece);loose.visible=false;
    contents.clear();contents.add(piece.clone());contents.children[0].scale.multiplyScalar(.7);
    stations.weigh=nearest.station;
    service={legs,hook,phase:0,time:0};stage='weigh';setMode('service');
    route=legs[0];
  }
  function endService(abort){
    service=null;loose.clear();sleeve.visible=loose.visible=false;
    savedView={yaw:stations.weigh.facing-Math.PI,pitch:-.61};
    if(abort)cancel();else openStation();
  }
  function serveStep(dt){
    const s=service;
    dirty=true;
    if(route.length){
      const goal=route[route.length-1],moved=step(dt);
      if(!route.length&&actor.position.distanceTo(goal)>.01){endService(true);return;}
      gait(moved?1:0);
      if(s.phase===1)posePush.pick(0,0);
    }
    if(!route.length){
      if(s.phase===2){endService(false);return;}
      s.time+=dt;
      const turn=-actor.rotation.y;
      actor.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*15);
      const t=s.time/(s.phase===0?1.05:1.22);
      stand();
      posePush.pick(Math.sin(Math.min(1,t*1.3)*Math.PI),s.phase===1&&t>.25?1:0);
      if(s.phase===1){
        sleeve.visible=t>.22;
        const u=T.MathUtils.smoothstep(t,.22,.63);
        sleeve.position.copy(pos(s.hook,7.71,1.13)).lerp(actor.localToWorld(new T.Vector3(.05,1.19,.43)),u);
        sleeve.rotation.y=actor.rotation.y;
      }
      if(t>=1){
        s.time=0;route=s.legs[++s.phase];
        if(s.phase===2){sleeve.visible=false;parcel.visible=true;}
      }
    }
    loose.visible=s.phase===1||s.phase===0&&s.time>.40;
    if(loose.visible){
      loose.position.copy(hand.localToWorld(new T.Vector3(0,.073/worker.scale.x,0)));
      loose.rotation.y=actor.rotation.y;
      if(s.phase===1&&s.time>.73)loose.position.lerp(sleeve.position.clone().add(new T.Vector3(0,-.24,0)),T.MathUtils.smoothstep(s.time,.73,1.16));
    }
    ui(byId('held'),['伸手拎{0}','攞袋裝魚','拎去電子磅'][s.phase],selected.name);
  }

  function confirm() {
    if (mode !== 'station' || !selected) return;
    if (stage === 'pick') {
      if (selected !== current().product) {
        ui(notice,'呢款係{0}，客人要{1}。再揀過。',selected.name,current().product.name);
        return;
      }
      return beginService();
    } else if (stage === 'weigh') {
      if(products[productKey]!==selected){ui(notice,'請撳「{0}」',selected.name);return;}
      if (grams() !== current().target) {
        ui(notice,'要 {0}，請加減件數。',weight(current().target));
        return;
      }
      contents.clear();
      for (const part of portions.children) {
        const piece = part.clone();
        piece.scale.multiplyScalar(.52);
        piece.position.multiplyScalar(.44);
        piece.rotation.x = Math.PI/2;
        contents.add(piece);
      }
      stage = 'deliver';
    } else {
      receipt.push({name:selected.name, price:bill()});
      selected = null;
      stage = 'pick';
    }
    setMode('walk');
  }

  function cancel() {
    if (stage !== 'deliver') {
      selected = null;
      stage = 'pick';
    }
    setMode('walk');
  }

  function endShift(){
    setMode('done');
    if(!orders.length)ui(byId('result'),'封好冰檯');
    else ui(byId('result'),'完成 {0} 張客單 · 營業額 {1} · 換桶超時 {2} 次',receipt.length,money(total()),freight.ice.missed);
    byId('receipt').replaceChildren(...receipt.map(entry => {
      const row = document.createElement('li');
      row.innerHTML= '<span>' + entry.name + '</span><strong>' + money(entry.price) + '</strong>';localize(row);
      return row;
    }));
  }
  function interact() {
    if(phone.open||phone.reading||flying())return;
    if(mode==='station')return confirm();
    if(mode!=='walk')return;
    const [key]=primary();
    if(!key)return;
    if(['fit','uncover','panel','store','lights'].includes(key))return startMove(closing.begin(player(),closing.action(player())));
    if(key==='order')return orderAction();
    if(key==='grip')return toggleGrip();
    if(['e','q','b'].includes(key))return loading(key);
    taskKey(key);
  }
  function orderAction() {
    if(flying()||busy()||phone.reading)return;
    if (mode === 'station') return confirm();
    if (mode !== 'walk') return;
    if(carrying())return;
    if(driving()||inReach())return toggleGrip();
    if(stage==='weigh'){
      const nearest=closestScale(actor.position);
      if(!nearest){ui(byId('hint'),'去電子磅條路有嘢擋住');return;}
      stations.weigh=nearest.station;updatePrompt();
    }
    if (inStationRange()) return openStation();
  }
  explore.addEventListener('click', () => {
    if(flying()||busy())return;
    stopInput();
    route = walkRoute(actor.position,inside() ? pos(4.6,3.2,0) : pos(.12,2.44,0));
    if (!route.length) ui(byId('hint'),'條路唔通，試吓推開架車');
  });
  action.addEventListener('click', interact);
  byId('confirm').addEventListener('click', confirm);
  byId('takeBag').onclick=()=>setMode('walk');
  byId('cancel').addEventListener('click', cancel);
  byId('restart').addEventListener('click', start);
  byId('minus').addEventListener('click', () => changeQuantity(-1));
  byId('plus').addEventListener('click', () => changeQuantity(1));
  byId('face').addEventListener('click', () => setMode(mode === 'face' ? 'walk' : 'face'));
  byId('fullscreen').hidden = !document.fullscreenEnabled;
  byId('fullscreen').addEventListener('click', async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen?.();
  });
  document.addEventListener('fullscreenchange', () => {
    ui(byId('fullscreen'),document.fullscreenElement ? '退出全螢幕' : '全螢幕');
  });

  // Hover turns the view without taking ownership of the cursor.
  const coarse=matchMedia('(pointer:coarse)');
  const help=byId('help'), normalHelp='WASD 行路 · Shift 跑 · 空白鍵跳 · E 互動 · I 帶路 · P 手機';
  let touchMode=coarse.matches, dragLook=false, lastMouse=null;
  function cameraHelp(){
    const text=phone.reading?'WASD 行路 · P 收起手機':normalHelp;
    ui(help,text+(dragLook?' · 左掣拖鏡 · Esc 自由轉鏡':' · Esc 左掣拖鏡'));
    gl.style.cursor=dragLook&&!touchMode&&mode==='walk'?'grab':'';
  }
  function toggleCamera(){
    dragLook=!dragLook;lastMouse=null;
    if(drag&&gl.hasPointerCapture(drag[2]))gl.releasePointerCapture(drag[2]);
    drag=null;follow.interrupt();cameraHelp();
  }
  function useTouch(value){
    touchMode=value;
    if(mode==='walk') updatePrompt();
    document.documentElement.classList.toggle('touch',value);
    if(!value)releaseStick();
    cameraHelp();
    lastMouse=null;
  }
  useTouch(coarse.matches || (navigator.maxTouchPoints>0 && !matchMedia('(pointer:fine)').matches));
  coarse.addEventListener?.('change',e=>useTouch(e.matches));
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&!touchMode)useTouch(true);
    if(e.pointerType==='mouse'&&touchMode)useTouch(false);
  },true);
  function look(dx,dy){
    if(!dx&&!dy)return;
    follow.interrupt();
    yaw-=dx*.005;
    pitch=T.MathUtils.clamp(pitch-dy*.004,-.66,.02);
    dirty=true;
  }
  gl.addEventListener('pointerleave',()=>{lastMouse=null;});
  gl.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||(dragLook&&mode==='walk')||drag||
        (mode!=='walk'&&mode!=='face'))return;
    if(touchMode){
      if(!event.movementX&&!event.movementY)return;
      useTouch(false);
    }
    if(lastMouse)look(event.clientX-lastMouse[0],event.clientY-lastMouse[1]);
    lastMouse=[event.clientX,event.clientY];
  });

  const arrows = {ArrowUp:'w', ArrowDown:'s', ArrowLeft:'a', ArrowRight:'d'};
  window.addEventListener('keydown', event => {
    if(settings.open||event.target===byId('settingsButton')&&['Enter',' '].includes(event.key))return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = arrows[event.key] ?? event.key.toLowerCase();
    if(event.target!==byId('code')&&!flying()&&!busy()&&!driving()&&!carrying()&&!bagInHand()&&key==='p'&&!event.repeat&&(mode==='walk'||phone.reading)){event.preventDefault();phone.toggle();return;}
    if(phone.open){
      if(event.target!==byId('code')&&(['w','a','s','d'].includes(key)||key==='1')){
        event.preventDefault();phone.walk(true);
        if(phone.open||key==='1')return;
      }else return;
    }
    if(mode==='service'){
      if(key==='escape')endService(true);
      if(mode!=='service'||service.phase!==2||!['w','a','s','d'].includes(key))return;
      service=null;loose.clear();savedView={yaw:Math.PI,pitch:-.6};setMode('walk');
    }
    if(mode==='walk'&&key==='escape'){
      event.preventDefault();if(!event.repeat)toggleCamera();return;
    }
    if(phone.reading){
      if(key==='e'&&!event.repeat){event.preventDefault();phone.toggle();return;}
      if(!['w','a','s','d'].includes(key))return;
    }
    if(mode==='walk'&&key===' '){event.preventDefault();if(!event.repeat)jumpNow();return;}
    if(mode==='walk'&&(['v','g','h','i','m','c'].includes(key)||key==='r'&&busy())){
      if(!event.repeat)taskKey(key);return;
    }
    if(!event.repeat&&key==='r'&&carrying())return loading('r');
    if(!event.repeat&&key==='b')return loading(key);
    if(mode==='walk'&&freight.held==='jack'&&['q','r'].includes(key)){
      event.preventDefault();
      if(!event.repeat){
        if(key==='r')toggleGrip();
        else loading(key);
      }
      return;
    }
    if (mode === 'walk' && ['w','a','s','d','shift'].includes(key)) {
      event.preventDefault();
      route = [];
      keys.add(key);
      if(!event.repeat&&key!=='shift'){
        if(touchMode)useTouch(false);

      }

    } else if (!event.repeat && (key === 'e' || key === ' ' || key === 'enter')) {
      event.preventDefault();
      interact();
    } else if (key === 'escape' && mode === 'station') cancel();
    else if (key === 'escape' && mode === 'face') setMode('walk');
    else if (mode === 'station' && stage === 'weigh' && ['a','d','-','+','='].includes(key)) {
      changeQuantity(['a','-'].includes(key) ? -1 : 1);
    } else if (mode === 'station' && stage !== 'deliver' && /^[0-9]$/.test(key)) {
      (stage==='pick'?selectFish:pressScale)((Number(key)+9)%10);
    }
  });
  window.addEventListener('keyup', event => keys.delete(arrows[event.key] ?? event.key.toLowerCase()));
  byId('jump').onclick=e=>{if(e.detail===0)jumpNow();};
  byId('jump').addEventListener('pointerdown',e=>{e.preventDefault();jumpNow();});
  byId('run').onclick=()=>{run=!run;byId('run').setAttribute('aria-pressed',String(run));};
  byId('phone').addEventListener('click',e=>{if(flying()||busy()||driving()||carrying()||bagInHand())e.stopImmediatePropagation();},true);
  function releaseStick() {
    stickPointer = null;
    for(const [rail,id] of fingers){
      if(rail.hasPointerCapture(id))rail.releasePointerCapture(id);
      rail.classList.remove('active');
    }
    fingers.clear();steerTarget=null;
    syncDrivePad();
    follow.basis(yaw,0,0);
    input.set(0,0);
    thumb.style.transform = '';
  }

  function stopInput() {
    keys.clear();
    releaseStick();
    drag = null;
    dirty = true;
  }

  byId('settingsButton').addEventListener('click',()=>{stopInput();lastMouse=null;});
  settings.addEventListener('close',()=>{syncDrivePad();dirty=true;});
  window.addEventListener('blur', () => { stopInput(); route = []; lastMouse = null; });
  function showRail(rail,value){
    const percent=Math.round(value*100);
    // Keep the pallet tiller between the two end stops.
    const span=rail===steering&&freight.held==='jack'?40:50;
    rail.style.setProperty('--pos',(50+percent*span/100)+'%');
    rail.setAttribute('aria-valuenow',rail===travel?-percent:percent);
    const label=rail.querySelector(value<0?'span:first-child':'span:last-child').textContent;
    rail.setAttribute('aria-valuetext',percent?label+' '+Math.abs(percent)+'%':t(rail===travel?'停':'直行'));
  }
  function syncDrivePad(){
    const active=mode==='walk'&&driving();
    document.documentElement.classList.toggle('driving',active);
    if(!active)return;
    const cart=cartBox.held;
    ui(steering.firstElementChild,cart?'左轉':'右轉');
    ui(steering.lastElementChild,cart?'右轉':'左轉');
    if(!fingers.has(travel))showRail(travel,0);
    if(!fingers.has(steering))showRail(steering,freight.held==='jack'?-(steerTarget??freight.steer)/jackLimit:0);
  }
  // Each thumb owns just one axis. Moving, releasing or cancelling either
  // pointer must leave the other axis and any camera drag alone.
  for(const rail of [travel,steering]){
    const vertical=rail===travel;
    let grabOffset=0;
    function slide(e){
      if(fingers.get(rail)!==e.pointerId)return;
      const r=rail.querySelector('i').getBoundingClientRect();
      const jack=!vertical&&freight.held==='jack';
      const extent=vertical?r.height/2:r.width*(jack?.4:.5);
      const distance=vertical?e.clientY-r.top-r.height/2:e.clientX-r.left-r.width/2;
      if(e.type==='pointerdown'){
        const pos=parseFloat(rail.style.getPropertyValue('--pos')||'50');
        const delta=distance-(pos-50)*(vertical?r.height:r.width)/100;
        // A tap on the centre mark always straightens a turned jack.
        grabOffset=!vertical&&Math.abs(delta)<24&&!(jack&&pos!==50&&Math.abs(distance)<8)?delta:0;
      }
      const raw=(distance-grabOffset)/extent;
      const value=Math.abs(raw)<.11?0:T.MathUtils.clamp(raw,-1,1);
      if(vertical)input.y=value;
      else if(freight.held==='jack')steerTarget=-value*jackLimit;
      else input.x=value;
      showRail(rail,value);
    }
    rail.addEventListener('pointerdown',e=>{
      if(mode!=='walk'||!driving()||fingers.has(rail))return;
      e.preventDefault();route=[];
      fingers.set(rail,e.pointerId);rail.setPointerCapture(e.pointerId);
      rail.classList.add('active');slide(e);
    });
    rail.addEventListener('pointermove',slide);
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      rail.addEventListener(event,e=>{
        if(fingers.get(rail)!==e.pointerId)return;
        fingers.delete(rail);rail.classList.remove('active');
        if(vertical)input.y=0;
        else{
          input.x=0;
          if(event!=='pointerup')steerTarget=null;
        }
        syncDrivePad();
      });
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopInput();});
  function moveStick(event) {
    if (event.pointerId !== stickPointer) return;
    const rect = stick.getBoundingClientRect();
    const radius = (rect.width - thumb.offsetWidth)/2;
    input.set(event.clientX-rect.left-rect.width/2, event.clientY-rect.top-rect.height/2);
    input.clampLength(0,radius);
    thumb.style.transform = `translate(${input.x}px,${input.y}px)`;
    const strength = Math.max(0,(input.length()/radius-.12)/.88);
    // Suppress sideways drift from a thumb a few pixels off the axis.
    if (Math.abs(input.x)<.16*Math.abs(input.y)) input.x=0;
    if (Math.abs(input.y)<.16*Math.abs(input.x)) input.y=0;
    input.setLength(strength);
  }
  stick.addEventListener('pointerdown', event => {
    if (mode !== 'walk' || stickPointer !== null) return;
    route = [];
    stickPointer = event.pointerId;
    stick.setPointerCapture(stickPointer);
    moveStick(event);
  });
  stick.addEventListener('pointermove',moveStick);
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    stick.addEventListener(event, e => {
      if (e.pointerId === stickPointer) releaseStick();
    });
  }
  gl.addEventListener('pointerdown', event => {
    const mouse=event.pointerType==='mouse';
    if(mouse&&(!dragLook||event.button!==0||mode!=='walk'))return;
    if((mode!=='walk'&&mode!=='face')||drag)return;
    if(mouse){event.preventDefault();gl.style.cursor='grabbing';}
    gl.setPointerCapture(event.pointerId);
    follow.interrupt();
    drag = [event.clientX,event.clientY,event.pointerId];
  });
  gl.addEventListener('pointermove', event => {
    if (!drag || drag[2] !== event.pointerId) return;
    look(event.clientX-drag[0],event.clientY-drag[1]);
    drag = [event.clientX,event.clientY,event.pointerId];
    dirty = true;
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    gl.addEventListener(event, e => {
      if (drag?.[2] !== e.pointerId) return;
      drag = null;lastMouse=null;cameraHelp();
      dirty = true;
    });
  }
  gl.addEventListener('click', event => {
    if (mode !== 'station' || stage !== 'pick') return;
    const rect = gl.getBoundingClientRect();
    const pointer = new T.Vector2((event.clientX-rect.left)/rect.width*2-1, 1-(event.clientY-rect.top)/rect.height*2);
    const ray = new T.Raycaster();
    ray.setFromCamera(pointer,camera);

    const point = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-1.23),new T.Vector3());
    if (point) {
      // Use the exact three edges of the fitted bed, without the adjoining salmon bay.
      const t=(point.x-1.06)/1.0576, y=-point.z;
      if(t>=0 && t<=1 && y>=7-.5*t && y<=7+.64*t) {
        selectFish(0,true);
        return;
      }
    }
    if (!point || point.z > -6.5 || point.z < -7.5) return;
    const index = Math.floor((point.x-2.212)/.397);
    if (products[index]) selectFish(index);
  });

  let boom = 2.68;
  gl.addEventListener('wheel',event=>{
    if(mode!=='walk'||!event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    // Trackpads report pixels, some mouse wheels report lines or pages.
    const unit=event.deltaMode===1 ? 32 : event.deltaMode===2 ? host.clientHeight : 1;
    const distance=T.MathUtils.clamp(event.deltaY*unit,-240,240);
    follow.interrupt();
    boom=T.MathUtils.clamp(boom*Math.exp(distance*.001),1.65,3.8);
    dirty=true;
  },{passive:false});

  function followCamera() {
    const distance = boom*Math.cos(pitch);
    camera.position.set(actor.position.x+Math.sin(yaw)*distance,
      1.02+body.position.y*.36-boom*Math.sin(pitch),actor.position.z+Math.cos(yaw)*distance);
    camera.lookAt(actor.position.x,1.02+body.position.y*.36,actor.position.z);
  }

  function placeCamera() {
    const aspect = camera.aspect;
    let fov = 58;
    let settling = false;
    if (mode === 'done') return;
    if (mode === 'station') {
      if (stage === 'pick') {
        camera.position.copy(pos(4.21,8.74,2.72));
        camera.lookAt(pos(4.195,7.02,1.21));
        fov = 55;
      } else if (stage === 'weigh') {
        camera.position.copy(stations.weigh.eye);
        camera.lookAt(stations.weigh.aim);
        const free=host.clientHeight-station.offsetHeight;
        const stacked=matchMedia('(max-width:700px) and (min-height:501px)').matches;
        scalePad.style.top=(stacked?free-scalePad.offsetHeight/2-8:free/2)+'px';
        const space=stacked?free-scalePad.offsetHeight-14:free;
        fov=T.MathUtils.radToDeg(2*Math.atan(.426*host.clientHeight/Math.max(80,space)));
        camera.setViewOffset(host.clientWidth,host.clientHeight,stacked?0:host.clientWidth*.265,
          (host.clientHeight-space)/2,host.clientWidth,host.clientHeight);
      } else {
        const at = actor.position;
        camera.position.set(at.x,1.52,at.z+1.75);
        camera.lookAt(at.x,1.18,at.z);
        fov = 55;
      }
      if(stage!=='weigh')camera.setViewOffset(host.clientWidth,host.clientHeight,0,station.offsetHeight*.5,host.clientWidth,host.clientHeight);
    } else if(mode==='service'){
      camera.clearViewOffset();
      const {x,z}=actor.position;
      if(service.phase<2){
        camera.position.copy(pos(x+(x<3.2?1.23:-1.23),-z+.15,1.72));
        camera.lookAt(pos(x,-z-.33,1.19));
      }else{
        camera.position.copy(pos(x-.16,-z+1.21,2.39));
        camera.lookAt(pos(x,-z,1.07));
      }
    } else if (mode === 'walk') {
      camera.clearViewOffset();
      followCamera();

    } else {
      camera.clearViewOffset();
      camera.rotation.set(pitch,yaw,0);
      fov = 34;
      camera.position.copy(actor.position);
      camera.position.y += 1.54;
      const offset = new T.Vector3(0,0,.05).applyQuaternion(camera.quaternion);
      for (let i=0; i<17; i++) {
        const next = camera.position.clone().add(offset);
        if (next.y > 2.52 || next.y < .16 || (next.y < 1.5 && !canWalk(next.x,next.z,.09))) break;
        if (next.x < -1.01 || next.x > 8.18 || next.z < -9.28 || next.z > 1.09) break;
        camera.position.copy(next);
      }
    }
    updateWalls(camera.position,actor.position);
    const horizontal = mode === 'station' && stage === 'pick' ? 1.21 : mode==='station'&&stage==='weigh'?.46:.56;
    camera.fov = Math.min(126,T.MathUtils.radToDeg(2*Math.atan(Math.max(
      Math.tan(T.MathUtils.degToRad(fov/2)),horizontal/aspect))));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return settling;
  }

  const movement = new T.Vector3();
  function step(dt) {
    pushing=carrying()||busy();
    if(pushing){gripping=true;gripStride=.74;}
    if (mode !== 'walk'&&mode!=='service') return false;
    if(closing.animate(dt))dirty=true;
    if(handlingMove){
      const m=handlingMove,{start:a,end:b}=m;
      m.t=Math.min(1,m.t+dt/m.duration);
      const u=T.MathUtils.smoothstep(m.t,0,m.taking?.24:.22);
      actor.position.set(a.x+u*(b.x-a.x),0,-a.y-u*(b.y-a.y));
      actor.rotation.y=Math.PI-a.a-u*Math.atan2(Math.sin(b.a-a.a),Math.cos(b.a-a.a));
      dirty=true;stride=0;
      if(m.t===1){
        m.complete();handlingMove=null;freight.ice.movingPail=null;stand();updatePrompt();
      }
      return false;
    }
    if(!current()&&closing.count===16&&!closing.on&&renderer.toneMappingExposure<=.271&&!busy()&&!carrying()&&!driving()){endShift();return false;}
    const squat=freight.squat,transfer=freight.transfer;
    if(freight.animate(dt)){dirty=true;if(!squat)updatePrompt();}
    if(transfer&&!freight.transfer)dirty=true;
    if(squat){
      const {start:a,end:b,t}=squat,v=Math.min(1,t/.19),u=v*v*(3-2*v);
      actor.position.set(a.x+u*(b.x-a.x),0,-a.y-u*(b.y-a.y));
      actor.rotation.y=Math.PI-a.a-u*Math.atan2(Math.sin(b.a-a.a),Math.cos(b.a-a.a));
      pushing=carrying();stride=0;
      if(!freight.squat){stand();pushBlend=0;updatePrompt();}
      return false;
    }
    if(driving()){
      const flat=cartBox.held, q=flat?cartBox:freight[freight.held];
      const oldAngle=q.a,oldSteer=flat?q.steer:freight.steer,oldBlocked=flat?q.blocked:freight.blocked,seated=freight.seated();
      const x=actor.position.x,z=actor.position.z;
      const t=latch>0?Math.min(1,dt/latch):1;
      const forward=Number(keys.has('w'))-Number(keys.has('s'))-input.y;
      const right=Number(keys.has('d'))-Number(keys.has('a'))+input.x;
      if(latch>0)latch=Math.max(0,latch-dt);
      else if(flat)drive(q,forward,right,dt,
        (p,u,v)=>cartFits(p,obstacles,pails)&&freeFloor(u,v)&&freight.clearCart(p,u,v));
      else {
        freight.drive(forward,right,dt,steerTarget);
        if(steerTarget!==null&&!fingers.has(steering)&&(freight.blocked||freight.steer===steerTarget)){
          steerTarget=null;syncDrivePad();
        }
      }
      const [hx,hy]=flat?localPoint(q,0,-.92):freight.grip(freight.held);
      actor.position.lerp(pos(hx,hy,0),t);
      const align=Math.PI-(freight.held==='jack'?freight.head().a:q.a)-actor.rotation.y;
      actor.rotation.y+=Math.atan2(Math.sin(align),Math.cos(align))*t;


      if(flat&&(oldSteer!==q.steer||oldAngle!==q.a||cart.position.x!==q.x||cart.position.z!==-q.y)){
        drawCart(q);
        dirty=true;
      }
      pushing=gripping=true;
      const d=Math.hypot(actor.position.x-x,actor.position.z-z);
      // Short, quicker steps keep boots clear of the bottom shelf when pushing.
      gripStride=Math.min(.63,.22+.39*d/Math.max(.001,dt));
      walk.time=(walk.time+clip.duration+((flat?q.v:freight.speed)<0?-d:d)/(1.35*gripStride))%clip.duration;
      const centreChanged=freight.held==='jack'&&freight.straight(oldSteer)!==freight.straight();
      if(centreChanged||oldBlocked!==(flat?q.blocked:freight.blocked)||seated!==freight.seated()||(z< -6.65||x<.94)!==inside())updatePrompt();
      return d>.00005;
    }
    const ice=freight.ice;
    if(ice.working){
      if(ice.pour&&ice.stance){
        actor.position.lerp(ice.stance,Math.min(1,dt/Math.max(.001,1.6*(ice.pour-1))));
        actor.rotation.y=Math.PI-Math.atan2(ice.drain[0]-actor.position.x,ice.drain[1]+actor.position.z);
      }
      if(ice.scoop){
        const u=Math.min(1,Math.max(0,(.76-ice.scoop)/.48));
        const angle=Math.PI-Math.atan2(ice.bin.x-actor.position.x,ice.bin.y+actor.position.z);
        actor.rotation.y+=Math.atan2(Math.sin(angle-actor.rotation.y),Math.cos(angle-actor.rotation.y))*u*.34;
      }
      return false;
    }
    const automatic = route.length > 0;
    const speed=phone.reading?1.29:closing.hand?1.36:carrying()?1.46:busy()?ice.pace:automatic?2.6:running()?2.75:1.8;
    if (automatic) {
      movement.subVectors(route[0],actor.position);
      while (movement.length()<.001) {
        route.shift();
        if (!route.length) return false;
        movement.subVectors(route[0],actor.position);
      }
    } else {
      const forward = Number(keys.has('w'))-Number(keys.has('s'))-input.y;
      const right = Number(keys.has('d'))-Number(keys.has('a'))+input.x;
      const basis = follow.basis(yaw,right,forward);
      movement.set(right,0,-forward).applyAxisAngle(T.Object3D.DEFAULT_UP,basis);
      movement.clampLength(0,1).multiplyScalar(speed);
      // An occupied pair of hands shortens the stride. Allow a few
      // centimetres to start and stop without changing trolley steering.
      const loaded=carrying()||ice.basket||ice.bucket>=0||closing.hand;
      if(loaded&&!jump.air){
        const accel=movement.lengthSq()?12:17;
        const delta=Math.hypot(movement.x-jump.dx,movement.z-jump.dy);
        const k=delta?Math.min(1,accel*dt/delta):1;
        if(k<1){
          movement.x=jump.dx+(movement.x-jump.dx)*k;
          movement.z=jump.dy+(movement.z-jump.dy)*k;
        }
      }
      const [vx,vz]=jump.velocity(movement.x,movement.z,running(),dt);
      movement.set(vx,0,vz);
      if(!movement.lengthSq())return false;
    }
    const length = movement.length();
    movement.setLength(automatic ? Math.min(dt*speed,length) : dt*length);
    const {x,z} = actor.position;
    const wasInside = inside();
    if (automatic && !clearPath(actor.position,actor.position.clone().add(movement))) {
      route=[];
      return false;
    }
    if (canWalk(x+movement.x,z+movement.z)) {
      actor.position.add(movement);
    } else if (!automatic) {
      // Advance to contact, then allow intentional glancing movement only.
      // Head-on collisions must not turn into sideways travel along the case.
      let lo=0,hi=1;
      for(let n=0;n<9;n++) {
        const t=(lo+hi)/2;
        if (canWalk(x+t*movement.x,z+t*movement.z)) lo=t;
        else hi=t;
      }
      actor.position.addScaledVector(movement,lo);
      const minSlide=.42*movement.length();
      for(const axis of ['x','z']) {
        if (Math.abs(movement[axis])<minSlide) continue;
        const end=actor.position.clone();
        end[axis]+=(1-lo)*movement[axis];
        if (canWalk(end.x,end.z)) actor.position.copy(end);
      }
    }
    if(!ice.pull(player(),dt,{x,y:-z})){
      actor.position.set(x,0,z);route=[];ui(byId('hint'),(ice.mopping?'黃車':'藍籃')+'頂住咗，退半步再轉彎');return false;
    }
    if (Math.hypot(actor.position.x-x,actor.position.z-z)<.00005) {
      route = [];
      return false;
    }
    const travelled = Math.hypot(actor.position.x-x,actor.position.z-z);
    // Smooth the worker's turn separately from the camera. Sliding along a
    // fixture cannot reverse the camera because of a tiny lateral correction.
    const facing = Math.atan2(movement.x,movement.z);
    const turn = facing - actor.rotation.y;
    actor.rotation.y += T.MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-8*dt,8*dt);

    walk.time = (walk.time + travelled/1.35) % clip.duration;
    if(mode==='walk'&&stage==='weigh'&&!automatic&&lastScaleCheck.distanceTo(actor.position)>.22){
      lastScaleCheck.copy(actor.position);
      const nearest=closestScale(actor.position);
      if(nearest&&nearest.station!==stations.weigh){stations.weigh=nearest.station;updatePrompt();}
    }
    if (mode==='walk'&&(arrived !== inStationRange() ||
        inside() !== wasInside || nearBar!==inReach()||nearby!==support())) updatePrompt();
    return travelled>.00005;
  }

  function tick(now) {
    const elapsed=(now-previous)*.001;
    const dt = Math.min(elapsed,.06);
    previous = now;
    if(studio.active){
      try{studio.tick(Math.min(.25,Math.max(0,elapsed)))}
      catch(error){console.error(error);studio.recover()}
      requestAnimationFrame(tick);return;
    }
    if(settings.open){
      if(dirty){placeCamera();renderer.render(scene,camera);dirty=false;}
      requestAnimationFrame(tick);return;
    }
    const latching = latch > 0;
    if (driving() || route.length) follow.basis(yaw,0,0);
    const active=!phone.open&&(lift===0||phone.reading)&&mode==='walk',ice=freight.ice;
    const animating=jump.air||jump.land>0||jump.queue;
    if(mode==='service')serveStep(dt);
    const stepped = active && step(dt);
    if(active){
      const prev=ice.working,ready=lastTask;
      ice.advance(dt);tasks();
      if(prev!==ice.working||ready!==lastTask||(stepped||ice.mopping)&&(primary()[0]!==primaryKey||primary()[1]!==primaryLabel))updatePrompt();
      if(ice.drag&&!stepped){
        ice.pull(player(),dt);
        const a=Math.atan2(actor.position.x-ice.bin.x,actor.position.z+ice.bin.y)-actor.rotation.y;
        actor.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(a),Math.cos(a)),-dt*8,dt*8);
      }
      const floor=driving()?0:freight.floor(actor.position.x,-actor.position.z);
      jump.advance(floor,dt);
      if(body.position.y!==jump.feet||animating||ice.working||prev||now-lastDrops>65){
        body.position.y=jump.feet;shadow.position.y=floor+.012;
        shadow.material.opacity=.52/(1+Math.max(0,jump.feet-floor)*2);
        dirty=true;lastDrops=now;
      }
      const warns=taps.map(([x,y],i)=>Math.hypot(actor.position.x-x,actor.position.z+y)<1.6?ice.warning(i,t):'').filter(Boolean).join('\n');
      const alert=byId('waterAlert');alert.hidden=!warns;
      if(warns&&alert.textContent!==warns)alert.textContent=warns;
    }
    if (mode === 'walk') {
      yaw = follow.advance(dt,yaw,actor.rotation.y-Math.PI,stepped && !latching,drag || (dragLook&&!touchMode));
      if(ice.drag&&route.length&&!follow.wait&&!dragLook){
        const delta=actor.rotation.y-Math.PI-yaw;
        yaw+=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-3.3*dt)),-1.6*dt,1.6*dt);
      }
    }
    // Blend the last stride back to a balanced stance instead of resetting the pose.
    const greenHands=freight.held==='green'||(!driving()&&freight.tilt>0&&!busy()&&!carrying());
    const blending = !phone.open && lift===0 && mode === 'walk' && (greenHands&&latching||busy()||carrying()||animating||jump.land>0||stepped||stride>0||pushBlend!==(pushing?1:0));
    if (blending) {
      const goal=stepped?(ice.drag?.94:pushing?gripStride:1):0;
      stride+=T.MathUtils.clamp(goal-stride,-6*dt,7*dt);
      gait(stride);motion(...jump.pose());
      pushBlend=T.MathUtils.clamp(pushBlend+(pushing ? 9 : -9)*dt,0,1);
      if(handlingMove?.kind==='lights'){posePush(0);posePush.pick(Math.sin(Math.PI*handlingMove.t),0);}
      else if(handlingMove||closing.hand||greenHands||freight.squat||carrying()||ice.basket)posePush(0);
      else if(ice.tool==='mop'){
        posePush(0);posePush.mop(ice.stroke(player()));
      }else if(ice.tool==='tow'){
        posePush(0);posePush.tow(.28,Math.cos(walk.time*2*Math.PI/clip.duration)*stride);
      }else if(ice.drag){
        posePush(0);posePush.tow(ice.full?1:.48,Math.cos(walk.time*2*Math.PI/clip.duration)*stride);
      }else if(ice.bucket>=0){
        posePush(0);posePush.pour(Math.sin(Math.min(1,ice.pour)*Math.PI));
      }else posePush(pushBlend,gripping);
    }
    const liftTarget=phone.open||phone.reading?1:0;
    if(lift!==liftTarget||phone.reading&&(stepped||stride>0||dirty)){
      if(phone.reading)stride+=T.MathUtils.clamp((stepped?.88:0)-stride,-6*dt,7*dt);
      lift=T.MathUtils.clamp(lift+(liftTarget?1:-1)*dt/.32,0,1);
      posePhone();dirty=true;
    }
    const wasMoving = moving;
    moving = stepped;
    const changed=dirty||freight.transfer||stepped||wasMoving||blending;
    const updateTank=now-lastSwim>=1000/24 && mode==='walk'
      && frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(tankBounds);
    if (changed||updateTank||phone.recording) {
      swim(now*.001);lastSwim=now;
      updateSound();
      dirty = placeCamera();
      if (parcel.visible) {
        hand.getWorldPosition(parcel.position);
        parcel.rotation.y = actor.rotation.y;
        parcel.translateZ(.06);
        parcel.position.y -= .025;
      }
      const pack=freight.squat?.box||freight.handBox;
      const height=pack||ice.basket||handlingMove||closing.hand?posePush.carryHeight():1.085;
      drawBaskets(ice,player(),height,posePush.apronFront);freight.draw(parts,player(),height);
      if(blending&&greenHands)posePush.handTruck(parts.Green,Math.min(pushBlend,T.MathUtils.smoothstep(freight.tilt,0,.32)));
      const m=handlingMove;
      let pose=closing.draw(m,player(),height);
      if(m&&!['panel','lights'].includes(m.kind))pose=loads.pose(m,player(),height,posePush.apronFront);
      if(blending&&pose){
        if(pose.bucket)posePush.bucketTransfer(pose);else posePush.carry(pose.mesh,pose.b,pose);
      }else if(blending&&(pack||ice.basket)){
        const load=ice.basket?.g||parts.boxes[freight.boxes.indexOf(pack)];
        posePush.carry(load,ice.basket,freight.squat?freight.liftPose():undefined);
      }
      drawTasks(ice,player(),hand.localToWorld(new T.Vector3(0,.075/worker.scale.x,0)));
      closing.followLight(actor.position);
      for(const [mesh,m] of contacts){
        const h=mesh.position.y;
        m.visible=h<.37;
        if(m.visible){m.position.set(mesh.position.x,.009,mesh.position.z);m.rotation.z=mesh.rotation.y;m.material.opacity=.48*(1-h/.37);}
      }
      renderer.render(scene,camera);
      glow(camera,focusTargets());
    }
    requestAnimationFrame(tick);
  }
  const studio=installStudio({
    T,scene,geometry,camera,renderer,actor,target,outfits,updateWalls,swim,closing,canWalk,
    floor:(x,z)=>freight.floor(x,-z),audio:updateSound,
    get worker(){return worker},
    ready:()=>mode==='walk'&&!settings.open&&!phone.open&&!phone.recording&&!phone.reading&&!flying()&&!busy()&&!lift,
    fixed:()=>driving()||carrying()||bagInHand()||freight.ice.basket||freight.ice.tool||freight.ice.drag||freight.ice.bucket>=0,
    pause(){stopInput();route=[];lastMouse=null;fingers.clear();camera.aspect=host.clientWidth/host.clientHeight;placeCamera()},
    resume(){
      stopInput();lastMouse=null;previous=performance.now();
      camera.aspect=host.clientWidth/host.clientHeight;
      renderer.setSize(host.clientWidth,host.clientHeight);
      placeCamera();updatePrompt();dirty=true;
    }
  });
  new ResizeObserver(() => {
    if(studio.active)return;
    camera.aspect = host.clientWidth/host.clientHeight;
    renderer.setSize(host.clientWidth,host.clientHeight);
    dirty = true;
  }).observe(host);
  status.hidden = true;
  start();
  requestAnimationFrame(tick);
  window.seafoodReady = true;
}

main().catch(error => {
  console.error(error);
  ui(status,'載入失敗，請重新整理。{0}',(error.message.startsWith('HTTP') ? ' ' + error.message : ''));
  status.dataset.error = error.message;
});
