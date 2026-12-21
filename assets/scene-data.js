/* KiwiFix Lakeside — one persistent, deterministic three-dimensional assembly. */
(function (root) {
  'use strict';
  const PI = Math.PI;
  const clamp = function (x, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, x)); };
  const mix = function (a, b, t) { return a + (b - a) * t; };
  const smooth = function (x) { const t = clamp(x); return t * t * (3 - 2 * t); };
  const smoother = function (x) { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10); };
  const vMix = function (a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
  const add = function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; };
  const sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  const norm = function (a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  const dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  function identity() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function multiply(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    return o;
  }
  function compose(pos, rot, scale, output) {
    const cx = Math.cos(rot[0]), sx = Math.sin(rot[0]), cy = Math.cos(rot[1]), sy = Math.sin(rot[1]), cz = Math.cos(rot[2]), sz = Math.sin(rot[2]);
    const m = output || new Array(16);
    m[0]=cz*cy*scale[0];m[1]=sz*cy*scale[0];m[2]=-sy*scale[0];m[3]=0;
    m[4]=(cz*sy*sx-sz*cx)*scale[1];m[5]=(sz*sy*sx+cz*cx)*scale[1];m[6]=cy*sx*scale[1];m[7]=0;
    m[8]=(cz*sy*cx+sz*sx)*scale[2];m[9]=(sz*sy*cx-cz*sx)*scale[2];m[10]=cy*cx*scale[2];m[11]=0;
    m[12]=pos[0];m[13]=pos[1];m[14]=pos[2];m[15]=1;
    return m;
  }
  function lookAt(eye, target, up) {
    const z = norm(sub(eye, target)), x = norm(cross(up || [0,1,0], z)), y = cross(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov * PI / 360), nf = 1 / (near - far);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0];
  }
  function normalMatrix(m) {
    const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10];
    const A=e*i-f*h, B=f*g-d*i, C=d*h-e*g, inv=1/(a*A+b*B+c*C || 1);
    return [A*inv,(c*h-b*i)*inv,(b*f-c*e)*inv, B*inv,(a*i-c*g)*inv,(c*d-a*f)*inv, C*inv,(b*g-a*h)*inv,(a*e-b*d)*inv];
  }
  function geometry() { return {positions: [], normals: [], indices: []}; }
  const faces = [
    [[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[0,0,1]],
    [[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[0,0,-1]],
    [[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5],[0,1,0]],
    [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5],[0,-1,0]],
    [[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[1,0,0]],
    [[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-1,0,0]]
  ];
  function makeBox(radius) {
    const g = geometry();
    if (!radius) {
      faces.forEach(function (f) { const n=g.positions.length/3; for(let j=0;j<4;j++){g.positions.push.apply(g.positions,f[j]);g.normals.push.apply(g.normals,f[4]);}g.indices.push(n,n+1,n+2,n,n+2,n+3); });
      return g;
    }
    const stops=[0,radius,1-radius,1], rr=.5-radius;
    faces.forEach(function (f) {
      const base=g.positions.length/3, u=sub(f[1],f[0]), v=sub(f[3],f[0]);
      for(let j=0;j<4;j++)for(let k=0;k<4;k++){
        const p=add(add(f[0],u.map(function(x){return x*stops[k];})),v.map(function(x){return x*stops[j];}));
        const core=p.map(function(x){return clamp(x,-rr,rr);}), n=norm(sub(p,core));
        g.positions.push(core[0]+n[0]*radius,core[1]+n[1]*radius,core[2]+n[2]*radius);g.normals.push.apply(g.normals,n);
      }
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){const a=base+j*4+k;g.indices.push(a,a+1,a+5,a,a+5,a+4);}
    });
    return g;
  }
  function makeCylinder(segments, top, bottom) {
    const g=geometry(), slope=bottom-top;
    for(let i=0;i<=segments;i++){
      const a=i/segments*PI*2,c=Math.cos(a),s=Math.sin(a),n=norm([c,slope,s]);
      g.positions.push(c*bottom,-.5,s*bottom,c*top,.5,s*top);g.normals.push.apply(g.normals,n);g.normals.push.apply(g.normals,n);
    }
    for(let i=0;i<segments;i++){const b=i*2;g.indices.push(b,b+1,b+3,b,b+3,b+2);}
    [0,1].forEach(function(upper){
      const center=g.positions.length/3,y=upper?.5:-.5,r=upper?top:bottom;g.positions.push(0,y,0);g.normals.push(0,upper?1:-1,0);
      for(let j=0;j<=segments;j++){const a=j/segments*PI*2;g.positions.push(Math.cos(a)*r,y,Math.sin(a)*r);g.normals.push(0,upper?1:-1,0);}
      for(let j=0;j<segments;j++){if(upper)g.indices.push(center,center+j+2,center+j+1);else g.indices.push(center,center+j+1,center+j+2);}
    });
    return g;
  }
  function makeSphere(cols,rows) {
    const g=geometry();
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const t=j/rows*PI,p=i/cols*2*PI,n=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];
      g.positions.push(n[0]*.5,n[1]*.5,n[2]*.5);g.normals.push.apply(g.normals,n);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;g.indices.push(a,b,a+1,b,b+1,a+1);}
    return g;
  }
  function appendTransformed(dst,src,pos,scale) {
    const base=dst.positions.length/3;
    for(let i=0;i<src.positions.length;i+=3){
      dst.positions.push(src.positions[i]*scale[0]+pos[0],src.positions[i+1]*scale[1]+pos[1],src.positions[i+2]*scale[2]+pos[2]);
      const n=norm([src.normals[i]/scale[0],src.normals[i+1]/scale[1],src.normals[i+2]/scale[2]]);dst.normals.push.apply(dst.normals,n);
    }
    src.indices.forEach(function(i){dst.indices.push(i+base);});
  }
  function makeBush() {
    const g=geometry(),s=makeSphere(9,6);
    for(let i=0;i<7;i++){const a=i*2.39996;appendTransformed(g,s,[Math.cos(a)*.23,(i%3)*.11,Math.sin(a)*.21],[.64,.57,.63]);}
    return g;
  }
  function makeTuft() {
    const g=geometry();
    for(let b=0;b<9;b++){
      const a=b*2.39996,r=.045+(b%3)*.022, height=.58+(b%4)*.13, bend=.28+(b%2)*.2;
      const base=g.positions.length/3;
      for(let j=0;j<=5;j++){
        const t=j/5,width=.034*(1-t)+.002,rad=r+bend*t*t, x=Math.cos(a)*rad,z=Math.sin(a)*rad,y=height*t;
        const dx=-Math.sin(a)*width,dz=Math.cos(a)*width,n=norm([Math.cos(a),.36,Math.sin(a)]);
        g.positions.push(x-dx,y,z-dz,x+dx,y,z+dz);g.normals.push.apply(g.normals,n);g.normals.push.apply(g.normals,n);
      }
      for(let j=0;j<5;j++){const q=base+j*2;g.indices.push(q,q+1,q+3,q,q+3,q+2,q+3,q+1,q,q+2,q+3,q);}
    }
    return g;
  }
  function makeLeaf() {
    const g=geometry();
    const ps=[[0,-.5,0],[-.22,-.08,.04],[0,0,.10],[.22,-.08,.04],[0,.5,-.02]];
    ps.forEach(function(p){g.positions.push.apply(g.positions,p);g.normals.push(0,0,1);});
    g.indices.push(0,1,2,0,2,3,1,4,2,2,4,3,2,1,0,3,2,0,2,4,1,3,4,2);return g;
  }
  function makeRidge() {
    const g=geometry(), xs=[-.5,-.41,-.30,-.23,-.12,-.01,.09,.19,.28,.37,.50],hs=[.1,.35,.21,.52,.29,.66,.38,.57,.30,.45,.13];
    for(let z=0;z<3;z++)for(let i=0;i<xs.length;i++)g.positions.push(xs[i],z===1?hs[i]:0,z===0?-.5:z===1?0:.5);
    for(let z=0;z<2;z++)for(let i=0;i<xs.length-1;i++){const a=z*xs.length+i,b=a+xs.length;g.indices.push(a,b,a+1,b,b+1,a+1);}
    g.normals=new Array(g.positions.length).fill(0);
    for(let i=0;i<g.indices.length;i+=3){
      const a=g.indices[i]*3,b=g.indices[i+1]*3,c=g.indices[i+2]*3;
      const n=norm(cross(sub(g.positions.slice(b,b+3),g.positions.slice(a,a+3)),sub(g.positions.slice(c,c+3),g.positions.slice(a,a+3))));
      [a,b,c].forEach(function(k){g.normals[k]+=n[0];g.normals[k+1]+=n[1];g.normals[k+2]+=n[2];});
    }
    for(let i=0;i<g.normals.length;i+=3){const n=norm(g.normals.slice(i,i+3));g.normals.splice(i,3,n[0],n[1],n[2]);}return g;
  }
  function makeStone() {
    const g=geometry(),count=11;
    for(let ring=0;ring<2;ring++)for(let i=0;i<count;i++){
      const a=i/count*PI*2,r=.47+.045*Math.sin(i*2.7)+.018*Math.cos(i*4.1);
      g.positions.push(Math.cos(a)*r,ring?.5:-.5,Math.sin(a)*r);g.normals.push(Math.cos(a),0,Math.sin(a));
    }
    for(let i=0;i<count;i++){const j=(i+1)%count;g.indices.push(i,j,count+j,i,count+j,count+i);}
    for(let top=0;top<2;top++){
      const base=g.positions.length/3;g.positions.push(0,top?.5:-.5,0);g.normals.push(0,top?1:-1,0);
      for(let i=0;i<count;i++){const at=(top*count+i)*3;g.positions.push(g.positions[at],g.positions[at+1],g.positions[at+2]);g.normals.push(0,top?1:-1,0);}
      for(let i=0;i<count;i++){const a=base+1+i,b=base+1+(i+1)%count;if(top)g.indices.push(base,b,a);else g.indices.push(base,a,b);}
    }
    return g;
  }
  function makeGable() {
    // A unit triangular prism. Its two roof pitches are real geometry, not a texture.
    const g=geometry(),a=[[-.5,0,.5],[.5,0,.5],[0,1,.5]],b=[[-.5,0,-.5],[.5,0,-.5],[0,1,-.5]];
    function face(points){const start=g.positions.length/3,n=norm(cross(sub(points[1],points[0]),sub(points[2],points[0])));points.forEach(function(v){g.positions.push.apply(g.positions,v);g.normals.push.apply(g.normals,n);});for(let i=1;i<points.length-1;i++)g.indices.push(start,start+i,start+i+1);}
    face(a);face([b[2],b[1],b[0]]);face([a[0],b[0],b[1],a[1]]);face([a[1],b[1],b[2],a[2]]);face([a[2],b[2],b[0],a[0]]);return g;
  }
  const geometries={stone:makeStone(),gable:makeGable(),box:makeBox(0),bevel:makeBox(.045),cushion:makeBox(.14),cylinder:makeCylinder(16,.5,.5),cone:makeCylinder(16,.12,.5),pot:makeCylinder(18,.5,.37),sphere:makeSphere(12,8),bush:makeBush(),tuft:makeTuft(),leaf:makeLeaf(),ridge:makeRidge()};
  const C={white:[.91,.91,.89],warm:[.80,.80,.77],ivory:[.70,.70,.67],mid:[.43,.44,.44],dark:[.15,.16,.17],ink:[.085,.09,.095],acid:[.776,1,0],glass:[.70,.76,.77]};
  const parts=[];
  let sequence=0;
  function part(type,name,pos,scale,start,end,opts){
    const o=opts||{},index=sequence++,direction=o.direction||['below','left','above','right','rear','front'][index%6];
    const distances={below:[(index%3-1)*.8,-5.2,-1],above:[(index%3-1)*1.2,7.0,1],left:[-12,1.8,(index%4-1.5)*1.6],right:[12,1.2,(index%4-1.5)*1.7],rear:[(index%3-1)*1.4,1.8,-12],front:[(index%3-1)*1.5,2.6,13]};
    const offset=o.offset||distances[direction], finalRot=o.rot||[0,0,0];
    const p={id:'lake-'+index,name:name,type:type,category:o.category||'detail',finalPos:pos.slice(),finalRot:finalRot.slice(),finalScale:scale.slice(),
      startPos:add(pos,offset),startRot:add(finalRot,o.spin||[(index%2?1:-1)*.38,(index%3-1)*.72,(index%2?1:-1)*.22]),
      arrival:direction,start:start,end:end,color:(o.color||C.white).slice(),alpha:o.alpha===undefined?1:o.alpha,emissive:o.emissive||0,
      always:!!o.always, fadeOut:o.fadeOut||null, arc:o.arc||[(index%2?1:-1)*.7,.65,(index%3-1)*.55],
      current:{pos:pos.slice(),rot:finalRot.slice(),scale:scale.slice(),alpha:0,modelMatrix:identity()}};
    if(p.always){p.startPos=pos.slice();p.startRot=finalRot.slice();}
    parts.push(p);return p;
  }
  const box=function(n,p,s,a,b,o){return part('box',n,p,s,a,b,o);};
  const soft=function(n,p,s,a,b,o){return part('bevel',n,p,s,a,b,o);};
  const cylinder=function(n,p,s,a,b,o){return part('cylinder',n,p,s,a,b,o);};
  function standing(n,p,s,color,category){return box(n,p,s,0,0,{always:true,color:color,category:category||'structure'});}
  // Dark continuous room is present from the first frame. Its finish is assembled around it.
  standing('structural-floor',[-1.3,-.13,-3.15],[9.2,.22,6.4],C.dark);
  standing('back-structure',[-1.3,1.58,-6.32],[9.2,3.25,.16],C.ink);
  standing('left-structure',[-5.83,1.58,-3.15],[.16,3.25,6.4],C.ink);
  standing('right-room-structure',[3.22,1.58,-3.2],[.16,3.25,6.4],C.ink);
  standing('structural-ceiling',[-1.3,3.29,-3.15],[9.2,.12,6.4],C.ink);
  // Sparse construction coordinates are actual tiny 3D bars, not screen graphics.
  for(let i=0;i<11;i++)box('floor-guide-long-'+i,[-5.4+i*.8,.006,-3.1],[.012,.012,6.1],0,.025,{color:C.acid,alpha:.20,emissive:.22,category:'guide',fadeOut:[.30,.41],offset:[0,0,0],spin:[0,0,0],arc:[0,0,0]});
  for(let i=0;i<8;i++)box('floor-guide-cross-'+i,[-1.3,.009,-6+i*.8],[8.9,.012,.012],0,.025,{color:C.acid,alpha:.16,emissive:.22,category:'guide',fadeOut:[.30,.41],offset:[0,0,0],spin:[0,0,0],arc:[0,0,0]});
  // 72 floor boards enter from below and both sides.
  for(let r=0;r<12;r++)for(let c=0;c<6;c++){
    const t=.052+r*.006+c*.004;
    soft('floorboard-'+r+'-'+c,[-5.12+c*1.51,.035,-6.03+r*.51],[1.48,.085,.488],t,t+.15,{category:'floor',color:[.62+(r%3)*.035,.63+(r%3)*.035,.61+(r%3)*.035],direction:c%3===0?'left':c%3===1?'below':'right',arc:[0,.7,1.2]});
  }
  for(let i=0;i<5;i++)soft('back-lining-'+i,[-4.96+i*1.83,1.63,-6.19],[1.80,3.18,.09],.095+i*.012,.25+i*.012,{category:'shell',direction:'rear',color:C.white});
  for(let i=0;i<4;i++)soft('side-lining-'+i,[-5.70,1.63,-5.53+i*1.57],[.09,3.18,1.54],.11+i*.015,.27+i*.015,{category:'shell',direction:'left',color:C.warm});
  for(let i=0;i<6;i++)soft('ceiling-panel-'+i,[-4.95+(i%3)*3.62,3.17,-4.75+Math.floor(i/3)*3.15],[3.58,.09,3.12],.14+i*.012,.30+i*.012,{category:'shell',direction:'above',color:C.white});
  for(let i=0;i<2;i++)box('baseboard-back-'+i,[-3.57+i*4.5,.13,-6.11],[4.45,.18,.06],.24+i*.01,.36+i*.01,{category:'trim',direction:'rear',color:C.white});
  box('baseboard-left',[-5.62,.13,-3.15],[.06,.18,5.95],.25,.37,{category:'trim',direction:'left',color:C.white});
  // Kitchen: carcasses, individual fronts, counters, handles and kitchen equipment.
  for(let i=0;i<6;i++){
    const x=-3.8+i*.92,t=.20+i*.013;
    soft('kitchen-base-'+i,[x,.48,-5.73],[.89,.91,.80],t,t+.16,{category:'kitchen',direction:i%2?'rear':'below',color:C.ivory});
    soft('kitchen-front-'+i,[x,.51,-5.28],[.85,.80,.07],t+.045,t+.20,{category:'kitchen',direction:i%2?'left':'right',color:C.white});
    box('kitchen-handle-'+i,[x,.80,-5.226],[.37,.027,.035],t+.08,t+.22,{category:'kitchen',direction:'front',color:C.dark});
    soft('kitchen-upper-'+i,[x,2.25,-5.88],[.89,1.09,.55],t+.035,t+.195,{category:'kitchen',direction:'above',color:C.warm});
    box('kitchen-upper-front-'+i,[x,2.25,-5.575],[.85,1.03,.055],t+.07,t+.22,{category:'kitchen',direction:'rear',color:C.white});
  }
  soft('kitchen-worktop',[-1.50,.98,-5.68],[5.55,.11,.99],.28,.42,{category:'kitchen',direction:'left',color:C.white});
  box('kitchen-backsplash',[-1.50,1.39,-6.075],[5.5,.72,.06],.28,.42,{category:'kitchen',direction:'rear',color:C.ivory});
  box('kitchen-strip-light',[-1.5,1.70,-5.59],[5.25,.018,.028],.40,.51,{category:'lighting',direction:'above',color:C.white,emissive:.85});
  soft('fridge-body',[-4.87,1.10,-5.66],[.88,2.10,.96],.245,.415,{category:'kitchen',direction:'left',color:C.mid});
  for(let i=0;i<2;i++){
    soft('fridge-door-'+i,[-5.095+i*.45,1.12,-5.145],[.425,2.0,.06],.29+i*.015,.445+i*.015,{category:'kitchen',direction:i?'right':'left',color:C.warm});
    box('fridge-handle-'+i,[-4.98+i*.22,1.32,-5.095],[.028,.64,.028],.35+i*.01,.49+i*.01,{category:'kitchen',direction:'front',color:C.dark});
  }
  soft('oven',[-2.88,.57,-5.215],[.66,.55,.065],.32,.47,{category:'kitchen',direction:'front',color:C.dark});
  soft('oven-window',[-2.88,.54,-5.174],[.53,.35,.02],.345,.49,{category:'kitchen',direction:'front',color:C.mid});
  box('oven-handle',[-2.88,.765,-5.153],[.52,.025,.034],.37,.50,{category:'kitchen',direction:'front',color:C.white});
  soft('sink-rim',[-.24,1.043,-5.61],[.75,.025,.47],.345,.49,{category:'kitchen',direction:'above',color:C.mid});
  soft('sink-basin',[-.24,1.05,-5.61],[.65,.028,.37],.365,.505,{category:'kitchen',direction:'above',color:C.dark});
  cylinder('tap-stem',[-.24,1.22,-5.87],[.045,.35,.045],.37,.51,{category:'kitchen',direction:'above',color:C.white});
  cylinder('tap-spout',[-.24,1.395,-5.76],[.045,.24,.045],.39,.52,{category:'kitchen',direction:'right',color:C.white,rot:[PI/2,0,0]});
  // Island travels in as separate real three-dimensional pieces.
  soft('island-plinth',[-1.85,.11,-3.98],[3.20,.20,.83],.27,.425,{category:'island',direction:'below',color:C.dark});
  for(let i=0;i<3;i++)soft('island-body-'+i,[-2.9+i*1.05,.54,-3.98],[1.02,.83,.93],.285+i*.018,.45+i*.018,{category:'island',direction:i===0?'left':i===1?'below':'right',color:C.white});
  soft('island-stone-top',[-1.85,1.015,-3.94],[3.52,.12,1.21],.34,.49,{category:'island',direction:'above',color:C.white});
  for(let i=0;i<3;i++){
    const x=-3.0+i*1.12,t=.36+i*.019;
    cylinder('stool-seat-'+i,[x,.68,-2.96],[.52,.11,.52],t,t+.16,{category:'stools',direction:i%2?'right':'left',color:C.white});
    for(let j=0;j<4;j++){
      const dx=j%2?.18:-.18,dz=j<2?-.18:.18;
      cylinder('stool-leg-'+i+'-'+j,[x+dx,.32,-2.96+dz],[.036,.66,.036],t+.012*j,t+.16+.012*j,{category:'stools',direction:'below',color:C.ivory,rot:[dz*.25,0,-dx*.25]});
    }
    box('stool-footrest-'+i,[x,.25,-2.765],[.4,.025,.025],t+.055,t+.205,{category:'stools',direction:'front',color:C.mid});
  }
  // Three pendants remain real meshes at their final coordinates.
  for(let i=0;i<3;i++){
    const x=-3.0+i*1.12,t=.30+i*.025;
    cylinder('pendant-ceiling-cap-'+i,[x,3.10,-3.94],[.16,.06,.16],t,t+.15,{category:'lighting',direction:'above',color:C.dark});
    cylinder('pendant-cord-'+i,[x,2.73,-3.94],[.018,.71,.018],t+.025,t+.18,{category:'lighting',direction:'above',color:C.mid});
    part('cone','pendant-shade-'+i,[x,2.29,-3.94],[.48,.29,.48],t+.06,t+.21,{category:'lighting',direction:'above',color:C.warm});
    cylinder('pendant-diffuser-'+i,[x,2.15,-3.94],[.40,.025,.40],t+.085,t+.235,{category:'lighting',direction:'above',color:C.white,emissive:1.0});
  }
  for(let i=0;i<6;i++)cylinder('ceiling-downlight-'+i,[-4.1+(i%3)*2.6,3.10,-5.0+Math.floor(i/3)*3.2],[.16,.025,.16],.39+i*.009,.52+i*.009,{category:'lighting',direction:'above',color:C.white,emissive:.65});
  // Living room — assembled frame, feet, cushions, pillows, rug and tables.
  soft('living-rug',[.10,.10,-1.86],[4.65,.045,3.15],.32,.47,{category:'living',direction:'below',color:C.ivory});
  soft('sofa-underside',[.45,.25,-2.20],[3.30,.22,1.10],.34,.50,{category:'sofa',direction:'left',color:C.dark});
  for(let i=0;i<4;i++)cylinder('sofa-foot-'+i,[-.95+(i%2)*2.8,.20,-2.58+Math.floor(i/2)*.80],[.10,.25,.10],.35+i*.012,.50+i*.012,{category:'sofa',direction:'below',color:C.mid});
  for(let i=0;i<3;i++){
    const x=-.63+i*1.08,t=.37+i*.020;
    part('cushion','sofa-seat-'+i,[x,.53,-2.12],[1.05,.31,1.04],t,t+.16,{category:'sofa',direction:i%2?'above':'right',color:C.white});
    part('cushion','sofa-back-'+i,[x,.94,-2.64],[1.05,.78,.29],t+.035,t+.19,{category:'sofa',direction:'rear',color:C.warm,rot:[-.10,0,0]});
  }
  part('cushion','sofa-arm-left',[-1.27,.70,-2.16],[.32,.69,1.23],.415,.565,{category:'sofa',direction:'left',color:C.white});
  part('cushion','sofa-arm-right',[2.17,.70,-1.72],[.32,.69,2.13],.43,.58,{category:'sofa',direction:'right',color:C.white});
  soft('chaise-base',[1.61,.27,-1.23],[1.12,.28,1.77],.43,.59,{category:'sofa',direction:'below',color:C.ivory});
  part('cushion','chaise-seat',[1.61,.54,-1.20],[1.08,.30,1.73],.46,.615,{category:'sofa',direction:'above',color:C.white});
  for(let i=0;i<5;i++){
    const x=-.93+i*.59,t=.46+i*.012;
    part('cushion','loose-pillow-'+i,[x,.97,-2.34],[.56,.55,.21],t,t+.15,{category:'sofa',direction:i%2?'front':'above',color:i%3===0?C.ivory:C.white,rot:[-.15,(i-2)*.07,(i%2?-.14:.14)]});
  }
  for(let i=0;i<6;i++)soft('folded-throw-'+i,[1.61,.71-i*.018,-.94+i*.07],[1.0,.035,.16],.49+i*.006,.635+i*.006,{category:'sofa',direction:'right',color:C.warm,rot:[.15,0,.04]});
  cylinder('coffee-table-base',[-.50,.27,-.83],[.67,.43,.67],.445,.595,{category:'living',direction:'below',color:C.warm});
  cylinder('coffee-table-top',[-.50,.52,-.83],[1.51,.11,1.51],.47,.615,{category:'living',direction:'above',color:C.white});
  for(let i=0;i<3;i++)soft('coffee-book-'+i,[-.83+i*.03,.596+i*.044,-.80],[.40,.04,.28],.535+i*.01,.665+i*.01,{category:'decor',direction:i%2?'left':'right',color:i%2?C.mid:C.white,rot:[0,-.18+i*.08,0]});
  part('pot','table-vase',[-.15,.72,-.84],[.23,.33,.23],.54,.67,{category:'decor',direction:'above',color:C.warm});
  for(let i=0;i<5;i++){
    const a=i*2.4;
    cylinder('table-vase-stem-'+i,[-.15+Math.cos(a)*.05,1.0,-.84+Math.sin(a)*.05],[.013,.43,.013],.555+i*.004,.685+i*.004,{category:'decor',direction:'above',color:C.mid,rot:[Math.cos(a)*.22,0,Math.sin(a)*.22]});
    part('leaf','table-vase-leaf-'+i,[-.15+Math.cos(a)*.14,1.17+(i%2)*.08,-.84+Math.sin(a)*.14],[.19,.33,.20],.57+i*.004,.70+i*.004,{category:'decor',direction:'above',color:C.warm,rot:[.5,-a,.3]});
  }
  // Artwork, pot plant and front curtains create useful parallax in the same room.
  soft('art-frame',[-5.60,1.92,-3.52],[.07,1.28,1.12],.43,.59,{category:'decor',direction:'left',color:C.mid});
  box('art-mat',[-5.55,1.92,-3.52],[.025,1.14,.99],.46,.61,{category:'decor',direction:'left',color:C.white});
  box('art-image',[-5.53,1.92,-3.52],[.015,.88,.72],.49,.63,{category:'decor',direction:'left',color:C.ivory});
  part('pot','interior-plant-pot',[-4.96,.39,-2.86],[.64,.73,.64],.47,.62,{category:'plants',direction:'below',color:C.white});
  cylinder('interior-plant-trunk',[-4.96,1.02,-2.86],[.04,1.2,.04],.50,.65,{category:'plants',direction:'below',color:C.mid});
  for(let i=0;i<12;i++){
    const a=i*2.39996,y=1.2+(i%4)*.21,r=.30+(i%3)*.07;
    part('leaf','interior-plant-leaf-'+i,[-4.96+Math.cos(a)*r,y,-2.86+Math.sin(a)*r],[.48,.66,.43],.515+i*.006,.65+i*.006,{category:'plants',direction:i%2?'left':'above',color:i%3?C.warm:C.white,rot:[.45,-a,.35]});
  }
  for(let side=0;side<2;side++)for(let j=0;j<4;j++){
    box('curtain-'+side+'-'+j,[side?2.76:-5.28,.5*3.0+.1,-.10-j*.04],[.13,2.96,.09],.49+j*.008+side*.02,.65+j*.008+side*.02,{category:'glazing',direction:side?'right':'left',color:side?C.warm:C.white,alpha:.94});
  }
  // Front window system: the left opening deliberately remains open for the camera exit.
  const frontXs=[-5.47,-3.12,-1.12,.88,2.89];
  frontXs.forEach(function(x,i){soft('main-window-mullion-'+i,[x,1.57,.035],[.065,3.12,.095],.17+i*.015,.34+i*.015,{category:'glazing',direction:i%2?'above':'below',color:C.mid});});
  soft('main-window-head',[-1.29,3.12,.035],[8.43,.085,.11],.235,.40,{category:'glazing',direction:'above',color:C.mid});
  soft('main-window-track',[-1.29,.07,.035],[8.43,.065,.12],.24,.40,{category:'glazing',direction:'below',color:C.mid});
  for(let i=1;i<4;i++)box('main-glass-'+i,[(frontXs[i]+frontXs[i+1])*.5,1.58,.04],[frontXs[i+1]-frontXs[i]-.07,3.02,.025],.23+i*.02,.40+i*.02,{category:'glass',direction:'right',color:C.glass,alpha:.065,spin:[0,.4,0]});
  // Outer shell shares the room rather than replacing it with a second model.
  box('right-extension-floor',[5.06,-.12,-3.07],[3.61,.22,6.30],.59,.74,{category:'exterior',direction:'below',color:C.dark});
  box('right-extension-back',[5.06,1.58,-6.20],[3.61,3.25,.18],.61,.76,{category:'exterior',direction:'rear',color:C.warm});
  box('right-end-wall',[6.91,1.57,-3.05],[.18,3.28,6.35],.63,.78,{category:'exterior',direction:'right',color:C.warm});
  box('central-front-pier',[3.28,1.62,-.04],[.76,3.25,.31],.625,.78,{category:'exterior',direction:'above',color:C.warm});
  // Vertical cladding is a series of actual individual members.
  for(let i=0;i<18;i++)soft('left-facade-cladding-'+i,[-5.99,1.59,-5.98+i*.341],[.12,3.22,.326],.60+i*.003,.76+i*.003,{category:'cladding',direction:'left',color:i%3?C.warm:C.ivory});
  for(let i=0;i<13;i++)soft('front-pier-cladding-'+i,[2.97+i*.052,1.60,.145],[.040,3.20,.07],.65+i*.004,.80+i*.004,{category:'cladding',direction:'right',color:i%2?C.ivory:C.warm});
  for(let i=0;i<13;i++)soft('timber-entry-screen-'+i,[-5.48+i*.074,1.58,.185],[.043,3.18,.16],.62+i*.005,.78+i*.005,{category:'screen',direction:i%2?'above':'below',color:C.white});
  [3.70,5.20,6.80].forEach(function(x,i){soft('wing-window-mullion-'+i,[x,1.58,.02],[.065,3.12,.10],.65+i*.015,.805+i*.015,{category:'glazing',direction:'above',color:C.mid});});
  soft('wing-window-head',[5.25,3.12,.02],[3.16,.08,.11],.66,.82,{category:'glazing',direction:'above',color:C.mid});
  soft('wing-window-track',[5.25,.07,.02],[3.16,.07,.12],.67,.83,{category:'glazing',direction:'below',color:C.mid});
  for(let i=0;i<2;i++)box('wing-glass-'+i,[4.45+i*1.55,1.58,.02],[1.45,3.03,.025],.67+i*.015,.82+i*.015,{category:'glass',direction:'right',color:C.glass,alpha:.07});
  // A shared shallow mono-pitch roof receives individual standing-seam strips.
  const roofAngle=.108, roofZ=-2.83, roofY=3.63;
  for(let i=0;i<24;i++){
    const x=-6.01+i*.572,t=.67+i*.003;
    box('roof-sheet-'+i,[x,roofY,roofZ],[.559,.085,7.55],t,t+.145,{category:'roof',direction:i%3===0?'left':i%3===1?'above':'right',color:i%2?C.ivory:C.warm,rot:[roofAngle,0,0],spin:[.8,(i%3-1)*.35,.25]});
    box('roof-seam-'+i,[x+.275,roofY+.06,roofZ],[.027,.055,7.54],t+.018,t+.163,{category:'roof',direction:'above',color:C.white,rot:[roofAngle,0,0]});
  }
  box('roof-front-fascia',[.55,3.255,.955],[13.72,.29,.13],.725,.865,{category:'roof',direction:'front',color:C.warm});
  box('roof-left-fascia',[-6.30,3.63,-2.83],[.13,.28,7.64],.73,.87,{category:'roof',direction:'left',color:C.warm,rot:[roofAngle,0,0]});
  box('roof-right-fascia',[7.40,3.63,-2.83],[.13,.28,7.64],.735,.875,{category:'roof',direction:'right',color:C.warm,rot:[roofAngle,0,0]});
  box('roof-back-fascia',[.55,4.02,-6.62],[13.72,.27,.13],.74,.88,{category:'roof',direction:'rear',color:C.warm});
  for(let i=0;i<8;i++)cylinder('soffit-light-'+i,[-5.1+i*1.65,3.105,.70],[.11,.025,.11],.755+i*.008,.88+i*.008,{category:'lighting',direction:'above',color:C.white,emissive:.8});
  // Front deck and both stair treads use separate solid boards.
  for(let i=0;i<43;i++){
    const x=-6.21+i*.319,t=.69+i*.002;
    soft('deck-board-'+i,[x,-.075,1.54],[.305,.11,2.96],t,t+.135,{category:'deck',direction:i%3===0?'below':i%3===1?'front':'left',color:i%3?C.white:C.warm});
  }
  for(let j=0;j<2;j++){
    const z=3.18+j*.40,y=-.24-j*.18;
    soft('stair-tread-'+j,[.50,y,z],[13.64,.14,.43],.75+j*.018,.89+j*.018,{category:'deck',direction:'below',color:C.white});
    box('stair-riser-'+j,[.50,y-.09,z+.16],[13.64,.15,.07],.765+j*.018,.905+j*.018,{category:'deck',direction:'front',color:C.ivory});
  }
  for(let i=0;i<4;i++)box('step-light-'+i,[-4.3+i*3.12,-.245,3.407],[.12,.045,.025],.82+i*.008,.94+i*.008,{category:'lighting',direction:'front',color:C.white,emissive:1.0});
  // The foreground and lake join onto the same world coordinate system.
  box('garden-ground',[8,-.59,7.0],[39,.26,12.0],.74,.89,{category:'landscape',direction:'below',color:[.25,.27,.26],offset:[0,-5,0],spin:[0,0,0]});
  for(let i=0;i<10;i++)soft('garden-stepping-stone-'+i,[1.0+i*.86,-.40,7.8-i*.36],[.80,.08,.48],.78+i*.008,.90+i*.008,{category:'landscape',direction:i%2?'right':'below',color:C.white,rot:[0,-.08,0]});
  // Real exterior pots with individual leaf silhouettes.
  [[-4.93,.90],[3.23,.89]].forEach(function(xz,index){
    const t=.77+index*.025;
    part('pot','exterior-planter-'+index,[xz[0],.39,xz[1]],[.67,.84,.67],t,t+.13,{category:'plants',direction:index?'right':'left',color:C.white});
    cylinder('exterior-pot-trunk-'+index,[xz[0],1.12,xz[1]],[.045,.93,.045],t+.025,t+.15,{category:'plants',direction:'below',color:C.mid});
    for(let j=0;j<10;j++){const a=j*2.39996;part('leaf','exterior-pot-leaf-'+index+'-'+j,[xz[0]+Math.cos(a)*.34,1.37+(j%3)*.20,xz[1]+Math.sin(a)*.34],[.45,.60,.42],t+.04+j*.004,t+.16+j*.004,{category:'plants',direction:j%2?'left':'right',color:j%3?C.white:C.warm,rot:[.5,-a,.32]});}
  });
  const beds=[[-7.1,1.2],[-7.5,3.2],[-6.6,5.2],[7.1,3.5],[8.3,3.8],[9.5,4.2],[11.0,4.3],[12.6,4.6],[14.6,5.0],[17.0,5.5],[20.0,6.0]];
  beds.forEach(function(xz,i){
    const t=.79+i*.006;
    part(i%3===0?'tuft':'bush','border-plant-'+i,[xz[0],-.38+(i%3===0?0:.36),xz[1]],[1.0+(i%3)*.18,i%3===0?1.45:.82,1.05],t,t+.12,{category:'landscape',direction:i%2?'right':'below',color:i%3?C.warm:C.white,rot:[0,i*.7,0]});
    part('sphere','border-rock-'+i,[xz[0]+.52,-.31,xz[1]+.45],[.58,.38,.43],t+.014,t+.135,{category:'landscape',direction:'below',color:C.ivory,rot:[.1,i,.2]});
  });
  for(let i=0;i<9;i++)part('tuft','left-pampas-'+i,[-7.0+(i%3)*.50,-.34,2.1+Math.floor(i/3)*1.0],[.88,1.4+(i%3)*.24,.88],.79+i*.006,.925+i*.006,{category:'landscape',direction:i%2?'left':'below',color:C.white,rot:[0,i*.73,0]});
  // Sparse background trees: trunks and layered conifer crowns.
  const trees=[[-9.1,-4.0,4.5],[12.0,-3.0,4.7],[18.5,-8.0,5.6],[26.0,-5.0,5.0],[31.0,-2.0,6.1]];
  trees.forEach(function(t,i){
    cylinder('tree-trunk-'+i,[t[0],t[2]*.43-.4,t[1]],[.16,t[2]*.87,.16],.82+i*.01,.95+i*.01,{category:'landscape',direction:'below',color:C.mid});
    for(let j=0;j<4;j++)part('cone','tree-crown-'+i+'-'+j,[t[0],t[2]*(.42+j*.145),t[1]],[2.0-j*.35,t[2]*.43,2.0-j*.35],.835+i*.008+j*.005,.945+i*.008+j*.005,{category:'landscape',direction:'above',color:j%2?C.warm:C.ivory});
  });
  box('lake-surface',[55,-.66,-23],[110,.045,63],.835,.955,{category:'lake',direction:'right',color:[.39,.43,.45],offset:[32,-3,0],spin:[0,0,0]});
  for(let i=0;i<12;i++)box('lake-reflection-'+i,[46+(i%3)*5,-.627,-12-i*2.6],[38+(i%3)*5,.012,.035],.86+i*.005,.96+i*.003,{category:'lake',direction:'right',color:[.59,.62,.62],alpha:.36,offset:[25,-1,0],spin:[0,0,0]});
  part('ridge','far-mountain-ridge',[62,-.7,-69],[125,30,36],.845,.965,{category:'mountain',direction:'rear',color:[.42,.45,.47],offset:[0,-14,-25],spin:[0,0,0],arc:[0,0,0]});
  part('ridge','mid-mountain-ridge',[61,-.6,-49],[103,19,28],.855,.975,{category:'mountain',direction:'rear',color:[.55,.57,.57],offset:[0,-12,-20],spin:[0,0,0],arc:[0,0,0]});
  part('ridge','near-headland',[30,-.5,-29],[34,7.5,19],.87,.985,{category:'mountain',direction:'below',color:[.31,.34,.34],offset:[0,-8,0],spin:[0,0,0],arc:[0,0,0]});

  // V6 exterior completion. Existing objects keep their identities and their complete
  // V5 trajectories through the open-door exit. Roof strips then travel/rotate into
  // a physically built double-pitch roof; the room is never swapped for another model.
  const originalPartCount=parts.length;
  function endPose(name,pos,rot,scale,end){
    const item=parts.find(function(v){return v.name===name;});
    if(!item)throw new Error('Unknown persistent part '+name);
    item.constructionPose={pos:item.finalPos.slice(),rot:item.finalRot.slice(),scale:item.finalScale.slice()};
    item.finalPos=(pos||item.finalPos).slice();item.finalRot=(rot||item.finalRot).slice();item.finalScale=(scale||item.finalScale).slice();
    item.completion={from:.755,to:end||.965};return item;
  }
  const roofRise=1.95,roofHalf=5,roofSlope=Math.atan(roofRise/roofHalf),ridgeX=-1.3;
  for(let i=0;i<24;i++){
    const main=i<20,x=main?-6.3+(i+.5)*.5:3.95+(i-20)*.53;
    const angle=main?(i<10?roofSlope:-roofSlope):-.03;
    const y=main?3.25+roofRise*(1-Math.abs(x-ridgeX)/roofHalf):3.25-(x-3.7)*.03;
    endPose('roof-sheet-'+i,[x,y,-2.83],[0,0,angle],null,.935);
    endPose('roof-seam-'+i,[x+.247,y+.065+Math.tan(angle)*.247,-2.83],[0,0,angle],null,.947);
  }
  for(let i=4;i<7;i++){
    const x=3.95+i*.53,y=3.25-(x-3.7)*.03;
    box('wing-roof-infill-'+i,[x,y,-2.83],[.559,.085,7.55],.77+i*.008,.92+i*.008,{category:'roof',direction:'right',color:C.warm,rot:[0,0,-.03]});
    box('wing-roof-seam-'+i,[x+.247,y+.058,-2.83],[.027,.055,7.54],.79+i*.008,.935+i*.008,{category:'roof',direction:'above',color:C.white,rot:[0,0,-.03]});
  }
  endPose('roof-front-fascia',[.55,3.14,.955],[0,0,0],null,.935);
  endPose('roof-back-fascia',[.55,3.14,-6.62],[0,0,0],null,.935);
  endPose('roof-left-fascia',[-6.30,3.25,-2.83],[0,0,0],null,.935);
  endPose('roof-right-fascia',[7.40,3.14,-2.83],[0,0,0],null,.935);
  part('gable','front-gable',[-1.3,3.25,.87],[10,roofRise,.16],.768,.925,{category:'roof',direction:'above',color:C.warm});
  part('gable','rear-gable',[-1.3,3.25,-6.52],[10,roofRise,.16],.775,.935,{category:'roof',direction:'rear',color:C.ivory});
  const pitchLength=Math.hypot(roofHalf,roofRise);
  for(let side=0;side<2;side++){
    box('front-gable-fascia-'+side,[-3.8+side*5,3.25+roofRise/2,.985],[pitchLength,.18,.18],.78+side*.015,.94+side*.015,{category:'roof',direction:side?'right':'left',color:C.white,rot:[0,0,side?-roofSlope:roofSlope]});
  }
  box('gable-ridge-cap',[-1.3,5.235,-2.83],[.16,.13,7.68],.80,.955,{category:'roof',direction:'above',color:C.white});
  box('front-porch-soffit',[-1.3,3.105,.48],[10,.10,1.06],.773,.925,{category:'roof',direction:'above',color:C.ivory});
  for(let i=0;i<31;i++){
    const x=-6.1+i*.32,h=roofRise*(1-Math.abs(x-ridgeX)/roofHalf);
    box('gable-vertical-batten-'+i,[x,3.25+h/2,.977],[.034,h,.045],.787+i*.002,.925+i*.002,{category:'cladding',direction:i%2?'above':'left',color:i%3?C.white:C.ivory});
  }
  // The screen is placed against the same facade, after the camera is outside it.
  for(let i=0;i<13;i++)endPose('timber-entry-screen-'+i,[-4.83+i*.074,1.58,.185],null,null,.945);
  for(let i=13;i<21;i++)soft('rear-wing-vertical-trim-'+i,[-7.85+(i-13)*.22,1.72,-2.46],[.043,3.40,.10],.775+(i-13)*.006,.91+(i-13)*.006,{category:'cladding',direction:i%2?'above':'below',color:C.white});
  box('left-entry-return',[-5.38,1.59,.13],[1.03,3.20,.15],.785,.935,{category:'exterior',direction:'left',color:C.ivory});
  // Small rear-left wing gives the selected image its second visible roof volume.
  for(let i=0;i<6;i++){
    const x=-7.80+i*.30;
    box('rear-left-roof-'+i,[x,3.89+(i<3?i:5-i)*.22,-4.7],[.40,.085,4.25],.79+i*.007,.93+i*.007,{category:'roof',direction:'left',color:C.warm,rot:[0,0,i<3?.61:-.61]});
  }
  box('rear-left-wall',[-7.03,1.84,-2.58],[1.97,3.70,.18],.79,.935,{category:'exterior',direction:'left',color:C.ivory});
  box('rear-left-end-wall',[-8.0,1.84,-4.62],[.18,3.70,4.25],.80,.945,{category:'exterior',direction:'rear',color:C.warm});
  part('gable','rear-left-gable-support',[-7.05,3.70,-2.55],[2.10,.75,.15],.80,.95,{category:'roof',direction:'left',color:C.ivory});
  box('rear-left-ridge-cap',[-7.05,4.45,-4.7],[.12,.10,4.35],.81,.96,{category:'roof',direction:'above',color:C.white});
  // The wider full-screen composition needs terrain outside the old narrow film gate.
  endPose('garden-ground',[12,-.59,14],null,[58,.26,30],.95);
  const stonePositions=[[-5.907,9.0921],[-5.4522,8.1245],[-4.8630,7.0245],[-3.9980,6.0732],[-2.7824,5.19],[-1.4003,4.5338],[.1908,4.0125],[2.0118,4.0],[3.8363,4.0],[5.7049,4.0]];
  for(let i=0;i<10;i++){
    const xz=stonePositions[i],item=endPose('garden-stepping-stone-'+i,[xz[0],-.40,xz[1]],[0,-.20+(i%3)*.19,0],[1.25,.08,.76],.965);
    item.type='stone';
  }
  // Shift complete trees as rigid groups; the lake remains open between house and far-right pine.
  const finalTrees=[[-5.2,-11],[-8.6,-8.5],[3.5,-11],[16.0,6.0],[33.0,11.0]];
  trees.forEach(function(old,index){
    const dx=finalTrees[index][0]-old[0],dz=finalTrees[index][1]-old[1];
    ['tree-trunk-'+index].concat([0,1,2,3].map(function(j){return 'tree-crown-'+index+'-'+j;})).forEach(function(name){
      const item=parts.find(function(v){return v.name===name;});endPose(name,[item.finalPos[0]+dx,item.finalPos[1],item.finalPos[2]+dz],null,null,.985);
    });
  });
  // Place the distant landscape to the right of the roof, in the same physical world.
  endPose('far-mountain-ridge',[83,-.7,-49],null,[100,21,30],.985);
  endPose('mid-mountain-ridge',[81,-.6,-39],null,[93,15,24],.987);
  endPose('near-headland',[43,-.5,-20],null,[32,5.8,17],.989);
  endPose('lake-surface',[62,-.66,-20],null,[106,.045,64],.98);
  // Static material colours are assigned once. The existing uColor draw path is unchanged.
  const materialPalette=Object.freeze({
    floor:'#B5A079',deck:'#AA8E66',lamp:'#E8B94F',bulb:'#FFE09A',
    furniture:'#78998C',cushion:'#AEC0AF',cabinet:'#9CAFA0',
    rug:'#C4BAA3',timber:'#B69B75',ceramic:'#C0AD90',
    foliage:'#69856C',grass:'#677750',stone:'#AAA99A',
    lake:'#78949E',farMountain:'#81949F',nearMountain:'#607773'
  });
  const colourValues={};
  Object.keys(materialPalette).forEach(function(key){
    const hex=parseInt(materialPalette[key].slice(1),16);
    colourValues[key]=[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255];
  });
  function paint(item,key,factor){
    const c=colourValues[key],f=factor===undefined?1:factor;
    for(let i=0;i<3;i++)item.color[i]=Math.min(1,c[i]*f);
  }
  parts.forEach(function(item,index){
    const n=item.name,c=item.category,v=.97+(index%3)*.025;
    if(c==='floor')paint(item,'floor',v);
    else if(c==='deck')paint(item,'deck',v);
    else if(c==='screen')paint(item,'timber',v);
    else if(c==='lighting'){
      if(n.indexOf('shade')!==-1)paint(item,'lamp');
      else if(item.emissive>0)paint(item,'bulb');
    }
    else if(c==='sofa'){
      if(n.indexOf('foot')!==-1||n==='sofa-underside')return;
      paint(item,n.indexOf('pillow')!==-1||n.indexOf('throw')!==-1?'cushion':'furniture',v);
    }
    else if(c==='kitchen'&&/^kitchen-(base|front|upper)/.test(n))paint(item,'cabinet',v);
    else if(c==='island'&&n.indexOf('island-body')===0)paint(item,'cabinet');
    else if(c==='stools'){
      if(n.indexOf('seat')!==-1)paint(item,'furniture');
      else if(n.indexOf('leg')!==-1)paint(item,'timber');
    }
    else if(c==='living')paint(item,n==='living-rug'?'rug':'timber');
    else if(c==='plants'||c==='decor'){
      if(n.indexOf('leaf')!==-1)paint(item,'foliage',v);
      else if(n.indexOf('trunk')!==-1)paint(item,'timber',.65);
      else if(n.indexOf('pot')!==-1||n.indexOf('planter')!==-1||n==='table-vase')paint(item,'ceramic');
    }
    else if(c==='landscape'){
      if(n==='garden-ground')paint(item,'grass');
      else if(n.indexOf('stone')!==-1||n.indexOf('rock')!==-1)paint(item,'stone',v);
      else if(n.indexOf('crown')!==-1||n.indexOf('border-plant')===0)paint(item,'foliage',v);
      else if(n.indexOf('pampas')!==-1)paint(item,'floor',v);
      else if(n.indexOf('trunk')!==-1)paint(item,'timber',.65);
    }
    else if(c==='lake'&&n==='lake-surface')paint(item,'lake');
    else if(c==='mountain')paint(item,n==='near-headland'?'nearMountain':'farMountain',v);
  });
  // Camera keys are all in this one scene. The exit stays inside the open left sliding-door bay.
  const cameraKeys=[
    {p:0,eye:[-5.05,1.56,-1.03],target:[-1.35,1.30,-5.05],fov:58},
    {p:.13,eye:[-4.76,1.69,-1.32],target:[-1.20,1.30,-4.92],fov:57},
    {p:.31,eye:[-4.40,1.77,-2.12],target:[-.75,1.28,-4.32],fov:59},
    {p:.48,eye:[-3.85,1.68,-1.64],target:[.12,1.02,-2.01],fov:57},
    {p:.60,eye:[-4.12,1.63,-.93],target:[.22,1.28,-3.15],fov:60},
    {p:.68,eye:[-4.18,1.67,-.36],target:[.15,1.42,-3.35],fov:61},
    {p:.755,eye:[-4.26,1.75,1.35],target:[.20,1.38,-3.20],fov:62},
    {p:.855,eye:[-6.15,1.95,5.75],target:[1.6,1.57,-3.0],fov:59},
    {p:.94,eye:[-7.15,1.83,10.5],target:[6.1,1.50,-5.0],fov:56},
    {p:1,eye:[-7.0,1.70,13.8],target:[9.0,1.45,-6.4],fov:54}
  ];
  function cameraAt(progress) {
    const p=clamp(progress);let i=0;
    while(i<cameraKeys.length-2&&p>cameraKeys[i+1].p)i++;
    const a=cameraKeys[i],b=cameraKeys[i+1],t=smoother((p-a.p)/(b.p-a.p));
    return {eye:vMix(a.eye,b.eye,t),target:vMix(a.target,b.target,t),up:[0,1,0],fov:mix(a.fov,b.fov,t),near:.035,far:250};
  }
  function samplePart(p,progress) {
    const q=clamp(progress),raw=p.always?1:clamp((q-p.start)/Math.max(.000001,p.end-p.start)),e=smoother(raw),arc=Math.sin(raw*PI)*(1-e);
    const c=p.current,base=p.constructionPose,fp=base?base.pos:p.finalPos,fr=base?base.rot:p.finalRot,fs=base?base.scale:p.finalScale;
    const completion=p.completion?smoother((q-p.completion.from)/(p.completion.to-p.completion.from)):0;
    for(let i=0;i<3;i++){
      c.pos[i]=mix(p.startPos[i],fp[i],e)+p.arc[i]*arc;c.rot[i]=mix(p.startRot[i],fr[i],e);c.scale[i]=fs[i];
      if(completion>0){c.pos[i]=mix(c.pos[i],p.finalPos[i],completion);c.rot[i]=mix(c.rot[i],p.finalRot[i],completion);c.scale[i]=mix(c.scale[i],p.finalScale[i],completion);}
    }
    c.alpha=p.alpha*(p.always?1:smooth(raw/.16));
    if(p.fadeOut)c.alpha*=1-smooth((q-p.fadeOut[0])/(p.fadeOut[1]-p.fadeOut[0]));
    compose(c.pos,c.rot,c.scale,c.modelMatrix);
    return c;
  }
  const settings={duration:22000,finalAspect:1672/941,imageFrame:{aspect:1672/941,focusX:.32,focusY:.5},originalPartCount:originalPartCount,completionStarts:.755,background:[17/255,17/255,17/255],coordinateSystem:'right-handed, Y-up',modelLifetime:'All parts are instantiated once; samplePart only updates each part transform',openDoor:{xMin:-5.40,xMax:-3.19,z:0,yMin:0,yMax:3.08},bounds:{room:{xMin:-5.62,xMax:3.10,zMin:-6.1,zMax:0,yMin:.08,yMax:3.12}}};
  function coverFrame(aspect) {
    const f=settings.imageFrame,r=aspect||f.aspect,sw=Math.min(1,r/f.aspect),sh=Math.min(1,f.aspect/r);
    return {referenceAspect:f.aspect,viewportAspect:r,focusX:f.focusX,focusY:f.focusY,sw:sw,sh:sh,u0:(1-sw)*f.focusX,v0:(1-sh)*f.focusY};
  }
  function projectionAt(camera,progress,aspect) {
    const frame=coverFrame(aspect),normal=perspective(camera.fov,frame.viewportAspect,camera.near,camera.far),t=smoother((progress-.755)/.245);
    if(t===0)return normal;
    const crop=identity();crop[0]=1/frame.sw;crop[5]=1/frame.sh;
    crop[12]=(1-2*frame.u0-frame.sw)/frame.sw;crop[13]=(-1+2*frame.v0+frame.sh)/frame.sh;
    const fit=multiply(crop,perspective(camera.fov,frame.referenceAspect,camera.near,camera.far));
    for(let i=0;i<16;i++)normal[i]=mix(normal[i],fit[i],t);return normal;
  }
  const referenceAnchors=[
    {name:'main-roof-ridge',world:[-1.3,5.20,.955],target:[.355,.245]},
    {name:'main-left-eave',world:[-6.3,3.25,.955],target:[.12,.36]},
    {name:'main-right-eave',world:[3.7,3.25,.955],target:[.50,.414]},
    {name:'right-wing-roof-tip',world:[7.4,3.14,.955],target:[.63,.47]},
    {name:'main-glass-right-base',world:[2.89,.07,.035],target:[.47,.568]},
    {name:'front-deck-left-corner',world:[-6.3,-.42,3.8],target:[.12,.74]},
    {name:'foreground-natural-stone',world:[-5.907,-.40,9.0921],target:[.24,.96]}
  ];
  function projectPoint(point,camera,projection){
    const matrix=multiply(projection,lookAt(camera.eye,camera.target,camera.up));
    const v=[point[0],point[1],point[2],1],clip=[];for(let r=0;r<4;r++)clip[r]=matrix[r]*v[0]+matrix[r+4]*v[1]+matrix[r+8]*v[2]+matrix[r+12];
    return [(clip[0]/clip[3]+1)/2,(1-clip[1]/clip[3])/2];
  }
  function finalProjectionContract(aspect){
    const camera=cameraAt(1),frame=coverFrame(aspect),projection=projectionAt(camera,1,aspect);
    return {mode:'full-frame photo cover; no film gate',frame:frame,camera:camera,projectionMatrix:projection,anchors:referenceAnchors.map(function(a){return {name:a.name,world:a.world.slice(),referenceTarget:a.target.slice(),referenceProjection:projectPoint(a.world,camera,projectionAt(camera,1,settings.imageFrame.aspect)),viewportProjection:projectPoint(a.world,camera,projection)};})};
  }
  function lightingAt(p){return {uProgress:clamp(p),uExposure:.80+.50*smooth((p-.025)/.34)};}
  function snapshot(progress,aspect) {
    const p=clamp(progress),camera=cameraAt(p),meshes=[];
    for(let i=0;i<parts.length;i++){const o=parts[i],s=samplePart(o,p);if(s.alpha>.001)meshes.push({id:o.id,name:o.name,type:o.type,category:o.category,modelMatrix:s.modelMatrix.slice(),color:o.color.slice(),alpha:s.alpha,emissive:o.emissive,position:s.pos.slice()});}
    return {progress:p,aspect:aspect||16/9,camera:camera,geometries:geometries,meshes:meshes,uniforms:lightingAt(p),
      viewMatrix:lookAt(camera.eye,camera.target,camera.up),projectionMatrix:projectionAt(camera,p,aspect||16/9),background:settings.background.slice()};
  }
  root.KiwiLakeData=Object.freeze({parts:parts,geometries:geometries,cameraKeys:cameraKeys,cameraAt:cameraAt,samplePart:samplePart,lightingAt:lightingAt,settings:settings,materialPalette:materialPalette,snapshot:snapshot,projectionAt:projectionAt,coverFrame:coverFrame,finalProjectionContract:finalProjectionContract,
    math:Object.freeze({clamp:clamp,mix:mix,smooth:smooth,smoother:smoother,compose:compose,lookAt:lookAt,perspective:perspective,normalMatrix:normalMatrix})});
})(globalThis);
