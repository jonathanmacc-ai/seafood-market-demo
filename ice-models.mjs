// Longitudinal X, up Y, across Z before the common freight conversion.
export function buildIce(T,{box,shaft,part,finish}){
  const steel=33,green=50,blue=71;
  function tube(id,r,...pts){
    for(let i=1;i<pts.length;i++)shaft(id,pts[i-1],pts[i],r);
  }
  // Bent stainless rod with rubber D grip and a return over the lip.
  // Rigid end fitting. Its crosspiece sits inside the 40.5 mm handle slot.
  tube(steel,.011,[0,-.084,0],[0,-.025,0],[.016,.001,0],[.067,.001,0],[.084,-.022,0],[.084,-.077,0]);
  part(new T.SphereGeometry(.011,12,8),steel,0,-.084,0);
  finish('HookBend');
  tube(steel,.011,[0,-.84,0],[0,-.084,0]);
  for(const s of [-1,1])tube(steel,.011,[0,-.84,0],[0,-.90,s*.087],[0,-.945,s*.087]);
  shaft(23,[0,-.945,-.1],[0,-.945,.1],.021);
  finish('Hook');
  shaft(39,[0,-.86,0],[0,-.07,0],.018);
  for(const s of [-1,1]){
    tube(green,.015,[0,-.14,0],[0,-.055,s*.071],[0,0,s*.071]);
    box(green,.036,-1.039,s*.156,.087,.33,.012);
    box(green,.005,-1.064,s*.083,.022,.294,.021);
  }
  shaft(green,[0,0,-.081],[0,0,.081],.022);
  shaft(green,[0,-.9,0],[0,-.70,0],.044,.022);
  box(green,0,-1.043,0,.014,.385,.32);
  box(green,.042,-.86,0,.096,.024,.32);
  box(22,0,-1.236,0,.019,.014,.32);
  finish('Shovel');
  box(blue,0,.019,0,.50,.028,.381);
  for(const s of [-1,1]){
    for(const h of [.06,.157,.275]){
      box(blue,0,h,s*.188,.516,h===.06?.079:.029,.023);
      box(blue,s*.246,h,0,.024,h===.06?.079:.029,.388);
    }
    for(let j=-8;j<=8;j++)box(blue,j*.03,.174,s*.188,.012,.192,.015);
    for(let j=-6;j<=6;j++)box(blue,s*.246,.174,j*.03,.015,Math.abs(j)<3?.092:.192,.013);
    box(blue,0,.285,s*.193,.53,.021,.026);
    box(blue,s*.253,.285,0,.024,.021,.39);
  }
  finish('BlueBin');
  box(60,0,.122,0,.47,.184,.354);
  box(60,0,.227,0,.369,.026,.354);
  for(let i=0;i<13;i++)for(let j=0;j<10;j++){
    const x=(i-6)*.035,z=(j-4.5)*.034,h=.32-x*x-z*z+.016*Math.sin(i*45+j*62);
    if(Math.abs(x)>.155&&Math.abs(z)<.1)continue;
    part(new T.BoxGeometry(.046,.041,.04).rotateX(i+j).rotateZ(j*4-i),59,x,h,z);
  }
  finish('Flakes');
  for(let i=0;i<24;i++)part(new T.BoxGeometry(.041,.034,.04).rotateZ(i).rotateX(i*3),59,.062*Math.sin(i),.037*Math.cos(3*i),.091*Math.sin(i*7));
  finish('Scatter');
  // Open tapered pail. The water disk rises independently of the rim.
  const wall=new T.CylinderGeometry(.157,.132,.36,40,1,true);
  part(wall.clone(),30,0,.19,0);
  const inner=wall.clone().scale(.97,1,.97),idx=inner.index.array;
  for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
  inner.computeVertexNormals();part(inner,30,0,.19,0);
  shaft(30,[0,.005,0],[0,.023,0],.134);
  for(const h of [.315,.348,.372])part(new T.TorusGeometry(.156,.008,8,40).rotateX(Math.PI/2),30,0,h,0);
  finish('CatchPail');
  for(let j=0;j<16;j++){
    const pt=i=>[0,.17*Math.sin(i*Math.PI/16),.16*Math.cos(i*Math.PI/16)];
    shaft(27,pt(j),pt(j+1),.0038);
  }
  finish('Bail');
  shaft(65,[0,-.006,0],[0,0,0],.151);
  finish('Level');
  part(new T.TorusGeometry(.167,.015,8,40).rotateX(Math.PI/2),26,0,.374,0);
  part(new T.TorusGeometry(.149,.009,8,40).rotateX(Math.PI/2),26,0,.019,0);
  finish('Warning');
  for(let i=0;i<4;i++)part(new T.SphereGeometry(.012,8,6).scale(1,2,1),65,0,i*.056,0);
  finish('Drip');
  for(let i=-4;i<=4;i++){
    const q=i*.011;
    const pt=t=>[.055*4*t*(1-t)+.003*Math.sin(20*t+i),t,q*(.81+.19*t)+.003*Math.sin(27*t+i)];
    for(let j=0;j<9;j++)shaft(i%3?65:21,pt(j/9),pt((j+1)/9),.008,.007);
  }
  finish('Pour');
  // An irregular wet edge and scattered convex beads, shared by both renderers.
  const segments=160;
  const boundary=a=>.33*(1+.13*Math.cos(3*a)+.15*Math.sin(5*a)+.06*Math.sin(16*a)+.027*Math.cos(37*a));
  function skin(id,inner,outer,h1,h2){
    const g=new T.RingGeometry(inner,outer,segments,1).rotateX(-Math.PI/2);
    const v=g.attributes.position;
    for(let i=0;i<v.count;i++){
      const a=i%(segments+1)*2*Math.PI/segments,inside=i<=segments;
      const r=boundary(a)*(inside?inner:outer);
      v.setXYZ(i,r*Math.cos(a),inside?h1:h2,-r*Math.sin(a)*.83);
    }
    g.computeVertexNormals();part(g,id,0,0,0);
  }
  // Contact edge, rounded meniscus and thin film. Leave the drain grate exposed.
  skin(65,.21,.965,.001,.002);
  skin(65,.965,.99,.002,.003);
  skin(73,.99,1.006,.0029,-.001);
  for(let i=0;i<135;i++){
    const a=i*2.39996,r=boundary(a)+.013+.166*((i*79)%137)/137;
    const sz=.0035+.012*Math.sin(i*22.8)**6;
    const x=r*Math.cos(a),z=-r*Math.sin(a)*.83;
    part(new T.SphereGeometry(sz,9,5,0,Math.PI*2,0,Math.PI/2).scale(1.19,.43,.90),65,x,.0004,z);
    part(new T.CircleGeometry(sz,10).rotateX(-Math.PI/2).scale(1.21,1,.95),73,x,-.0002,z+.001);
    if(sz>.007)part(new T.SphereGeometry(sz*.22,6,4).scale(1,.3,.7),21,x-.43*sz,.0005+.4*sz,z-.23*sz);
  }
  finish('Spill');
  // A shallow film expands separately from the small impact ripples.
  const film=new T.CircleGeometry(1,segments).rotateX(-Math.PI/2),v=film.attributes.position;
  for(let i=1;i<v.count;i++){
    const a=(i-1)*2*Math.PI/segments,r=1+.07*Math.sin(7*a)+.044*Math.cos(15*a)+.016*Math.cos(37*a);
    v.setXYZ(i,r*Math.cos(a),0,-r*Math.sin(a));
  }
  part(film,65,0,0,0);finish('Flood');
  for(const r of [.68,.83,.986])part(new T.TorusGeometry(.26*r,.003,5,62).rotateX(-Math.PI/2),21,0,0,0);
  finish('Ripple');
}
