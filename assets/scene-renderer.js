/* Small shared-geometry WebGL renderer. No network libraries, texture atlases or GLB. */
(function(root){
  'use strict';
  const vertex=[
    'attribute vec3 aPosition;',
    'attribute vec3 aNormal;',
    'uniform mat4 uModel;',
    'uniform mat4 uView;',
    'uniform mat4 uProjection;',
    'uniform mat3 uNormalMatrix;',
    'varying vec3 vNormal;',
    'varying vec3 vWorld;',
    'void main(){',
    '  vec4 w=uModel*vec4(aPosition,1.0);',
    '  vWorld=w.xyz;',
    '  vNormal=normalize(uNormalMatrix*aNormal);',
    '  gl_Position=uProjection*uView*w;',
    '}'
  ].join('\n');
  const fragment=[
    'precision highp float;',
    'varying vec3 vNormal;',
    'varying vec3 vWorld;',
    'uniform vec3 uColor;',
    'uniform vec3 uCamera;',
    'uniform float uAlpha;',
    'uniform float uEmissive;',
    'uniform float uProgress;',
    'uniform float uExposure;',
    'float lightAt(vec3 pos,vec3 n,float falloff){',
    '  vec3 l=pos-vWorld;float d=max(length(l),0.001);',
    '  return max(dot(n,l/d),0.0)/(1.0+d*d*falloff);',
    '}',
    'void main(){',
    '  vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;',
    '  vec3 viewDir=normalize(uCamera-vWorld);',
    '  float awake=smoothstep(0.025,0.34,uProgress);',
    '  float finished=smoothstep(0.35,0.64,uProgress);',
    '  float exterior=smoothstep(0.68,0.92,uProgress);',
    '  vec3 sun=normalize(vec3(-0.50,0.82,0.38));',
    '  float diffuse=max(dot(n,sun),0.0);',
    '  float hemi=n.y*.5+.5;',
    '  float ambient=(0.085+0.22*awake)*(0.72+hemi*.28);',
    '  vec3 c=uColor*(ambient+diffuse*(0.22+awake*.46));',
    '  float kitchen=lightAt(vec3(-1.85,2.55,-3.94),n,0.12);',
    '  float room=lightAt(vec3(0.3,2.95,-1.5),n,0.085);',
    '  float window=lightAt(vec3(-1.0,3.4,4.0),n,0.022);',
    '  c+=uColor*(vec3(1.0,0.98,0.91)*kitchen*(0.15+finished*.64)+vec3(0.93,0.96,1.0)*room*finished*.30+vec3(1.0)*window*(.08+awake*.34));',
    '  vec3 h=normalize(sun+viewDir);',
    '  float spec=pow(max(dot(n,h),0.0),35.0)*.12*awake;',
    '  float rim=pow(1.0-max(dot(n,viewDir),0.0),3.0)*.045*awake;',
    '  c+=vec3(spec+rim);',
    '  float wallProximity=clamp(min(abs(vWorld.x+5.68),abs(vWorld.z+6.18))/.30,0.0,1.0);',
    '  float interiorMask=(1.0-smoothstep(-.1,.5,vWorld.z))*(1.0-smoothstep(3.0,3.5,vWorld.x))*step(-5.85,vWorld.x);',
    '  float floorAO=mix(.76,1.0,wallProximity);',
    '  c*=mix(1.0,floorAO,interiorMask*max(n.y,0.0));',
    '  c+=uColor*uEmissive*(.18+.72*finished);',
    '  float distanceToCamera=length(uCamera-vWorld);',
    '  float fog=1.0-exp(-distanceToCamera*distanceToCamera*mix(.000065,.000028,exterior));',
    '  c=mix(c,vec3(.067),min(fog,.72));',
    '  c=vec3(1.0)-exp(-c*uExposure*1.35);',
    '  c=pow(max(c,vec3(0.0)),vec3(.85));',
    '  gl_FragColor=vec4(c,uAlpha);',
    '}'
  ].join('\n');
  function create(canvas){
    const data=root.KiwiLakeData;
    if(!data)throw new Error('The persistent scene data must load before its renderer.');
    const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,premultipliedAlpha:false,powerPreference:'high-performance'});
    if(!gl)return null;
    function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw new Error(log||'Shader compile failed');}return s;}
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'Shader link failed');
    const loc={position:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal')};
    ['uModel','uView','uProjection','uNormalMatrix','uColor','uCamera','uAlpha','uEmissive','uProgress','uExposure'].forEach(function(n){loc[n]=gl.getUniformLocation(program,n);});
    const gpu={};
    Object.keys(data.geometries).forEach(function(name){
      const src=data.geometries[name],g={position:gl.createBuffer(),normal:gl.createBuffer(),indices:gl.createBuffer(),count:src.indices.length};
      gl.bindBuffer(gl.ARRAY_BUFFER,g.position);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(src.positions),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,g.normal);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(src.normals),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(src.indices),gl.STATIC_DRAW);gpu[name]=g;
    });
    const maxSide=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||4096;
    let drawCount=0,frameCount=0,lastP=0,lastVisible=0,width=1,height=1,pixelRatio=1,boundType=null,disposed=false;
    const opaque=[],transparent=[];
    const typedModel=new Float32Array(16),typedNormal=new Float32Array(9),typedColor=new Float32Array(3);
    function resize(cssWidth,cssHeight,dpr){
      const requested=Math.max(.5,Math.min(2,Number(dpr)||1)),factor=Math.min(1,maxSide/(cssWidth*requested),maxSide/(cssHeight*requested));
      const w=Math.max(1,Math.floor(cssWidth*requested*factor)),h=Math.max(1,Math.floor(cssHeight*requested*factor));
      width=w;height=h;pixelRatio=requested*factor;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;return true;}return false;
    }
    function bind(type){
      if(type===boundType)return;boundType=type;const g=gpu[type];
      gl.bindBuffer(gl.ARRAY_BUFFER,g.position);gl.enableVertexAttribArray(loc.position);gl.vertexAttribPointer(loc.position,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,g.normal);gl.enableVertexAttribArray(loc.normal);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.indices);
    }
    function draw(part){
      const s=part.current;typedModel.set(s.modelMatrix);typedNormal.set(data.math.normalMatrix(s.modelMatrix));typedColor.set(part.color);
      gl.uniformMatrix4fv(loc.uModel,false,typedModel);gl.uniformMatrix3fv(loc.uNormalMatrix,false,typedNormal);
      gl.uniform3fv(loc.uColor,typedColor);gl.uniform1f(loc.uAlpha,s.alpha);gl.uniform1f(loc.uEmissive,part.emissive);
      bind(part.type);gl.drawElements(gl.TRIANGLES,gpu[part.type].count,gl.UNSIGNED_SHORT,0);drawCount++;
    }
    function render(progress,time,options){
      if(disposed)return;const p=data.math.clamp(Number(progress)||0),o=options||{};
      const v=o.viewport||{x:0,y:0,width:canvas.width,height:canvas.height,aspect:canvas.width/canvas.height};
      const camera=data.cameraAt(p),lights=data.lightingAt(p),view=data.math.lookAt(camera.eye,camera.target,camera.up);
      const projection=data.projectionAt(camera,p,v.aspect||v.width/v.height);
      gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(17/255,17/255,17/255,1);
      gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.viewport(Math.round(v.x),Math.round(v.y),Math.max(1,Math.round(v.width)),Math.max(1,Math.round(v.height)));
      gl.enable(gl.SCISSOR_TEST);gl.scissor(Math.round(v.x),Math.round(v.y),Math.max(1,Math.round(v.width)),Math.max(1,Math.round(v.height)));
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(program);
      gl.uniformMatrix4fv(loc.uView,false,new Float32Array(view));gl.uniformMatrix4fv(loc.uProjection,false,new Float32Array(projection));
      gl.uniform3fv(loc.uCamera,new Float32Array(camera.eye));gl.uniform1f(loc.uProgress,lights.uProgress);gl.uniform1f(loc.uExposure,lights.uExposure);
      opaque.length=0;transparent.length=0;boundType=null;drawCount=0;
      for(let i=0;i<data.parts.length;i++){const part=data.parts[i],s=data.samplePart(part,p);if(s.alpha>.001)(s.alpha<.995?transparent:opaque).push(part);}
      // Sorting by geometry reduces buffer binds; all opaque objects keep normal depth testing.
      opaque.sort(function(a,b){return a.type<b.type?-1:a.type>b.type?1:0;});
      gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.disable(gl.BLEND);gl.depthMask(true);
      for(let i=0;i<opaque.length;i++)draw(opaque[i]);
      transparent.sort(function(a,b){const x=a.current.pos,y=b.current.pos,e=camera.eye;return (y[0]-e[0])**2+(y[1]-e[1])**2+(y[2]-e[2])**2-((x[0]-e[0])**2+(x[1]-e[1])**2+(x[2]-e[2])**2);});
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE);
      for(let i=0;i<transparent.length;i++)draw(transparent[i]);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
      lastP=p;lastVisible=opaque.length+transparent.length;frameCount++;
      return {progress:p,visibleParts:lastVisible,drawCalls:drawCount,camera:camera};
    }
    function getStats(){return {meshCount:data.parts.length,geometryCount:Object.keys(gpu).length,visibleParts:lastVisible,drawCalls:drawCount,frameCount:frameCount,lastProgress:lastP,width:width,height:height,dpr:pixelRatio,persistentModel:true,externalAssets:0};}
    function dispose(){
      if(disposed)return;disposed=true;
      Object.keys(gpu).forEach(function(n){gl.deleteBuffer(gpu[n].position);gl.deleteBuffer(gpu[n].normal);gl.deleteBuffer(gpu[n].indices);});
      gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    }
    return {render:render,resize:resize,getStats:getStats,dispose:dispose,context:gl,cameraAt:data.cameraAt};
  }
  root.KiwiLakeScene=Object.freeze({create:create,shaders:Object.freeze({vertex:vertex,fragment:fragment})});
})(globalThis);
