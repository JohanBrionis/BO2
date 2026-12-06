import { WEAPON_DESIGNS } from './weapon-designs.js';

const FAMILY = {
  compact: [.32,.084,.073,0,.08], smg: [.44,.103,.103,.21,.115], rifle: [.56,.103,.11,.25,.17],
  shotgun: [.47,.112,.112,.25,.26], lmg: [.62,.133,.137,.27,.18],
  precision: [.61,.099,.101,.28,.25], special: [.47,.137,.131,.18,.17]
};
const FINISHES = {
  pavon: [0x586973,0x8c999a,0x553d31,0xe2b266], níquel: [0x9ba5a4,0xc3c5b6,0x3f484a,0xd9ad63],
  bronce: [0x94724d,0xcfac75,0x553c30,0xcbe1cb], pizarra: [0x596772,0x8b9cab,0x495253,0xedbc74],
  grafito: [0x495558,0x788383,0x404844,0xd0b778], salvia: [0x758073,0x9ea494,0x555b4b,0xdabf7c],
  azul: [0x4e6c73,0x94aaa7,0x454e46,0x98ddd4], óxido: [0x815e52,0xba8768,0x493c36,0xd3b87d],
  madera: [0x566064,0x97a099,0x936546,0xe5bb76], arena: [0x9b8b6c,0xb9b190,0x61553f,0xb8d3bb]
};
const ANGLE = Math.PI / 2;
const shared = new WeakMap();
const TILE = { metal:0, steel:1, paint:2, wood:3, rubber:4, cloth:5, grip:6, brass:7 };

// Chamfered sections taper differently at each end. Seams have separate normals
// so the upper ridge and stamped edges catch a different band of light.
function hullGeometry(T, rings) {
  const positions = [], uv = [], indices = [];
  const border = [[-.67,-1],[.67,-1],[1,-.57],[1,.54],[.66,1],[-.66,1],[-1,.54],[-1,-.57]];
  function vertex(r, k) {
    const [z, width, height, y = 0] = rings[r], [x, v] = border[k % 8];
    return [x * width / 2, y + v * height / 2, z];
  }
  for (let k=0; k<8; k++) {
    const start = positions.length / 3;
    for (let r=0; r<rings.length; r++) {
      positions.push(...vertex(r,k), ...vertex(r,k+1));
      uv.push(r/(rings.length-1),.06,r/(rings.length-1),.94);
      if (r) {
        const a=start+(r-1)*2;
        indices.push(a,a+1,a+3, a,a+3,a+2);
      }
    }
  }
  for (const r of [0,rings.length-1]) {
    const start=positions.length/3;
    for (let k=0; k<8; k++) { positions.push(...vertex(r,k)); uv.push((border[k][0]+1)/2,(border[k][1]+1)/2); }
    for (let k=1; k<7; k++) {
      if (!r) indices.push(start,start+k+1,start+k);
      else indices.push(start,start+k,start+k+1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function resources(T) {
  if (shared.has(T)) return shared.get(T);
  const atlas = typeof document === 'undefined' ? null : new T.TextureLoader().load(new URL('../../assets/textures/arsenal-atlas.webp',import.meta.url).href);
  if (atlas) { atlas.colorSpace = T.SRGBColorSpace; atlas.flipY=false; }
  const paints = fog => new T.MeshPhongMaterial({vertexColors:true, map:atlas, specular:0x303836, shininess:22, fog});
  const view=paints(false), world=paints(true);
  // Reserve the nearest sliver of the depth buffer for the view model. Its parts
  // still occlude each other normally, and transparent world effects stay behind.
  function foreground(material) {
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\ngl_Position.z = -gl_Position.w * .998 + gl_Position.z * .002;');
    };
    return material;
  }
  foreground(view);
  const model = {
    atlas, view, world, templates:new Map(),
    block:hullGeometry(T,[[-.5,.86,.87],[-.43,1,1],[.43,1,1],[.5,.86,.87]]),
    box:new T.BoxGeometry(1,1,1), tube:new T.CylinderGeometry(.5,.5,1,12),
    ellipsoid:new T.SphereGeometry(.5,12,8), taper:new T.CylinderGeometry(.37,.5,1,10),
    hoop:new T.TorusGeometry(.5,.105,5,12), lens:new T.CylinderGeometry(.5,.5,1,16)
  };
  shared.set(T,model);
  return model;
}

function builder(T,tpl) {
  const position=[],normal=[],color=[],uv=[],index=[];
  const transform=new T.Matrix4(), ntransform=new T.Matrix3(), euler=new T.Euler(), q=new T.Quaternion();
  const point=new T.Vector3(), dim=new T.Vector3(), vec=new T.Vector3(), tint=new T.Color();
  function part(g, xyz, size, hex, tile=TILE.metal, rot=null) {
    const begin=position.length/3;
    transform.compose(point.set(...xyz),q.setFromEuler(euler.set(...(rot||[0,0,0]))),dim.set(...size));
    ntransform.getNormalMatrix(transform);
    tint.setHex(hex);
    const p=g.attributes.position, n=g.attributes.normal, coords=g.attributes.uv;
    for (let i=0; i<p.count; i++) {
      vec.fromBufferAttribute(p,i).applyMatrix4(transform);
      position.push(vec.x,vec.y,vec.z);
      vec.fromBufferAttribute(n,i).applyNormalMatrix(ntransform);
      normal.push(vec.x,vec.y,vec.z);
      const shade= .94 + .06*Math.max(0,vec.y);
      color.push(tint.r*shade,tint.g*shade,tint.b*shade);
      uv.push(.5+(tile%4 + .022+coords.getX(i)*.955)*.125, ((tile>>2)+.022+coords.getY(i)*.955)*.5);
    }
    for (let i=0; i<g.index.count; i++) index.push(begin+g.index.getX(i));
  }
  function bar(a,b,width,height,hex,tile=TILE.metal) {
    const v=vec.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=v.length();
    // Rotate the beam to the segment direction.
    const dir=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());
    const r=new T.Euler().setFromQuaternion(dir);
    part(tpl.block,a.map((x,i)=>(x+b[i])/2),[width,height,len],hex,tile,[r.x,r.y,r.z]);
  }
  function geometry() {
    const g=new T.BufferGeometry();
    for (const [name,data,side] of [['position',position,3],['normal',normal,3],['color',color,3],['uv',uv,2]]) g.setAttribute(name,new T.Float32BufferAttribute(data,side));
    g.setIndex(index); g.computeBoundingSphere(); return g;
  }
  return {part,bar,geometry};
}

function drawWeapon(T,spec,tpl) {
  const art=WEAPON_DESIGNS[spec.id], [baseL,baseW,h,stockLength,nose]=FAMILY[spec.type];
  const l=baseL*art.length, w=baseW*art.width, compact=spec.type==='compact';
  const [steel,edge,furniture,badge]=FINISHES[art.finish];
  const black=0x343e41, rubber=0x414946, bright=0xc7d5ca, darkEdge=0x596566;
  const fixed=builder(T,tpl), moving=builder(T,tpl), feed=builder(T,tpl);
  const shell=compact||art.body==='báscula' ? moving : fixed;
  const start=.045, front=start-l, end=front-nose*.80, magZ=compact?.004:-(l*.38);
  const plate=(b,x,y,z,sx,sy,sz,c,t=TILE.metal,r)=>b.part(tpl.block,[x,y,z],[sx,sy,sz],c,t,r);
  const cylinder=(b,x,y,z,sx,sy,sz,c,t=TILE.steel,r=[ANGLE,0,0])=>b.part(tpl.tube,[x,y,z],[sx,sy,sz],c,t,r);
  const join=(b,a,c,width,height,tint,tile)=>b.bar(a,c,width,height,tint,tile);
  const hoop=(b,x,y,z,sx,sy,sz,c)=>b.part(tpl.hoop,[x,y,z],[sx,sy,sz],c,TILE.steel);
  const wood=art.finish==='madera'||art.stock==='madera', furnishing=wood?TILE.wood:TILE.grip;
  const high=art.body==='cuña'?.66:art.body==='bóveda'?1.13:1;
  const dorsal=h*(art.body==='espina'?1.23:high);
  const g=hullGeometry(T,[[front,w*.69,h*.63,.006],[front+l*.08,w*.94,h*.88,.012],[front+l*.39,w,dorsal,.013],
    [start-l*.21,w*(art.body==='bóveda'?1.07:1),h*.99,.011],[start-l*.06,w,h*.9,.005],[start,w*.80,h*.75,-.001]]);
  shell.part(g,[0,0,0],[1,1,1],steel,TILE.paint);g.dispose();
  plate(fixed,0,-h*.39,start-l*.46,w*.92,h*.52,l*.88,black);
  plate(fixed,0,-.119,.006,w*.79,.169,.094,furniture,furnishing,[-.24,0,0]);
  plate(fixed,0,-.20,.027,w*.89,.026,.103,black,TILE.rubber,[-.22,0,0]);
  for (const x of [-1,1]) {
    plate(fixed,x*w*.40,-.117,.017,.006,.102,.060,wood?0x8b6447:darkEdge,furnishing,[-.22,0,0]);
    for (const y of [-.082,-.146]) cylinder(fixed,x*w*.45,y,.019,.011,.005,.011,badge,TILE.brass,[0,0,ANGLE]);
    plate(shell,x*w*.475,h*.18,start-l*.46,.005,.007,l*.68,edge);
  }
  // Swept silhouette of the finger guard is open from both sides.
  join(fixed,[0,-.065,-.118],[0,-.118,-.105],w*.25,.015,black);
  join(fixed,[0,-.118,-.105],[0,-.13,-.028],w*.25,.015,black);
  join(fixed,[0,-.057,-.076],[0,-.098,-.063],.009,.015,edge);
  if (art.body==='puente'||art.body==='nervio') {
    for (const s of [-1,1]) {
      const x=s*w*.28, y=h*.5;
      join(shell,[x,y,front*.22],[x,y+.040,front*.31],.015,.016,edge);
      join(shell,[x,y+.040,front*.31],[x,y+.040,front*.65],.015,.016,edge);
      join(shell,[x,y+.040,front*.65],[x,y,front*.72],.015,.016,edge);
    }
  } else if (art.body==='espina'||art.body==='escalon') {
    plate(shell,0,h*.53,front*(art.body==='espina'?.57:.37),w*.52,.014,l*(art.body==='espina'?.68:.34),edge);
  } else if (art.body==='lomo'||art.body==='bóveda') {
    cylinder(shell,0,h*.22,front*.55,w*.78,l*.80,h*.74,steel);
  } else if (art.body==='caja') {
    for (const side of [-1,1]) plate(shell,side*w*.47,0,front*.49,w*.13,h*.75,l*.64,steel,TILE.paint);
  }
  if (art.stock!=='puño') {
    const long=stockLength || .105, last=long+.075;
    if (art.stock==='marco'||art.stock==='hilo'||art.stock==='aro') {
      const beam=art.stock==='hilo'?.016:.026;
      join(fixed,[0,-.016,.035],[0,-.023,last],beam,beam,edge);
      join(fixed,[0,-.096,.05],[0,-.114,last],beam,beam,steel);
      join(fixed,[0,-.114,last],[0,-.023,last],beam,beam,black);
    } else if (art.stock==='tubo') {
      cylinder(fixed,0,-.024,.044+long*.5,w*.58,long,w*.54,edge);
      plate(fixed,0,-.059,last,w*.77,.13,.044,rubber,TILE.rubber);
    } else {
      const sg=hullGeometry(T,[[.035,w*.53,.052,-.037],[.035+long*.25,w*.64,.056,-.041],
        [.035+long*.62,w*.80,.119,-.047],[.047+long,w*.86,.129,-.052]]);
      fixed.part(sg,[0,0,0],[1,1,1],furniture,furnishing); sg.dispose();
      plate(fixed,0,-.052,.054+long,w*.85,.129,.025,rubber,TILE.rubber);
      if(art.stock==='hombro') plate(fixed,0,.013,.034+long*.68,w*.95,.040,long*.54,black,TILE.rubber);
    }
  }
  const tube=(b,x,y,r,at,length,c)=>cylinder(b,x,y,at,r,length,r,c);
  const nosePart=art.body==='báscula'?moving:fixed;
  const dual=art.front==='doble'||art.front==='vertical';
  if (dual) {
    for(const side of [-1,1]) tube(nosePart,art.front==='doble'?side*.027:0,art.front==='vertical'?side*.026:0,.049,front-nose*.32,nose*1.15,edge);
  } else if (['horquilla','eclipse','prisma'].includes(art.front)) {
    const size=art.front==='eclipse'?.077:.045;
    for(const s of [-1,1]) {
      join(nosePart,[s*w*.32,.009,front+l*.13],[s*size,.019,end],.033,.037,edge);
      plate(nosePart,s*size,.019,end,.024,.027,.091,badge,TILE.brass);
    }
    tube(nosePart,0,.008,w*.55,front-nose*.21,nose*.9,black);
    if(art.front==='eclipse') hoop(nosePart,0,.01,end+.04,.14,.14,.18,badge);
  } else {
    const radius=spec.type==='precision'?.039:w*.53;
    tube(nosePart,0,.008,radius,front-nose*.30,nose*1.10,black);
    const sleeve=art.front==='aguja'?.043:art.front==='escudo'?w*1.08:art.front==='jaula'?w*.87:radius*1.38;
    if(art.front==='octavo'||art.front==='escudo') {
      plate(nosePart,0,.008,end+nose*.22,sleeve,sleeve,nose*.55,steel);
    } else tube(nosePart,0,.008,sleeve,end+nose*.14,art.front==='corto'?.026:nose*.40,steel);
    if(['jaula','corona','anillo','bomba'].includes(art.front)) {
      const count=art.front==='jaula'?5:art.front==='bomba'?4:2;
      for(let i=0;i<count;i++) tube(nosePart,0,.008,sleeve*1.08,end+nose*(.09+.088*i),.012,edge);
    }
    tube(nosePart,0,.008,radius*.8,end-.006,.007,0x171d1e);
  }
  if(!compact) {
    const shape=art.front==='bomba'?moving:fixed;
    plate(shape,0,-h*.29,front+l*.19,w*1.01,h*.74,l*.39,furniture,furnishing);
    for(let i=0;i<4;i++) {
      const z=front+l*(.060+.063*i);
      for(const s of [-1,1]) plate(shape,s*w*.499,-h*.31,z,.008,h*.43,.010,wood?0x694f3c:black,TILE.steel,[.15,0,0]);
    }
  }
  const rounded=['tambor','luna','núcleo'].includes(art.feed);
  if(rounded) {
    const radius=compact?.088:art.feed==='núcleo'?.134:.158;
    cylinder(feed,0,compact?-.006:-.11,compact?front*.52:magZ,radius,w*1.34,radius,steel,TILE.paint,[0,0,ANGLE]);
    for(const s of [-1,1]) cylinder(feed,s*w*.67,compact?-.006:-.11,compact?front*.52:magZ,radius*.63,.006,radius*.63,badge,TILE.brass,[0,0,ANGLE]);
  } else if(art.feed==='bisagra'||art.feed==='tubular') {
    tube(fixed,0,-h*.48,.042,front*.70,l*.53,edge);
  } else {
    const boxy=art.feed==='cajón'||art.feed==='cinta', compactMag=compact&&art.feed!=='extendida';
    const height=compactMag?.037:art.feed==='extendida'?.115:art.feed==='corta'?.109:boxy?.139:.178;
    const centerY=compact?-.182-height*.43:-h*.49-height*.45;
    const width=boxy?w*1.31:w*.72, depth=compact?.081:boxy?.151:.11;
    plate(feed,0,centerY,magZ,width,height,depth,art.feed==='celda'||art.feed==='prisma'?badge:steel,TILE.steel,art.feed==='curva'?[-.21,0,0]:null);
    plate(feed,0,centerY-height*.46,magZ+(art.feed==='curva'?.02:0),width*1.09,.026,depth*1.05,black,TILE.rubber);
    if(art.feed==='cinta') for(let i=0;i<5;i++) cylinder(feed,-w*.74,-.06-i*.017,magZ,.012,.065,.012,badge,TILE.brass);
    if(art.feed==='prisma'||art.feed==='celda') for(let i=0;i<3;i++) plate(feed,0,centerY+(i-1)*.035,magZ,width*1.06,.012,depth*1.07,black);
  }
  // Distinct sights leave a clear central channel in the aimed pose.
  let sightY=h*.56+.024;
  if(art.sight.includes('lente')||art.sight==='larga') {
    const long=art.sight==='larga'?.220:.146, y=h*.70+.052;
    plate(fixed,0,h*.58,front*.36,.047,.042,long*.64,black);
    cylinder(fixed,0,y,front*.38,.064,long,.064,black);
    for(const z of [front*.38-long*.49,front*.38+long*.48]) {
      cylinder(fixed,0,y,z,.081,.026,.081,edge); cylinder(fixed,0,y,z+.015,.061,.005,.061,0x36494b);
    }
    if(art.sight==='doble lente') cylinder(fixed,.046,y+.018,front*.42,.034,long*.46,.034,badge);
    sightY=y+.044;
  } else {
    const rearZ=compact?-.019:front*.22;
    if(art.sight==='aro'||art.sight==='gancho') {
      hoop(fixed,0,sightY,rearZ,art.sight==='aro'?.051:.042,.046,.06,black);
    } else if(art.sight!=='perla') {
      for(const s of [-1,1]) {
        plate(shell,s*.023,sightY-.007,rearZ,.016,.031,.027,black);
        cylinder(shell,s*.023,sightY,rearZ+.013,.008,.005,.008,bright);
      }
    }
    plate(nosePart,0,sightY-.014,front+.018,.013,.024,.025,darkEdge);
    cylinder(nosePart,0,sightY,front+.024,art.sight==='perla'?.014:.008,.009,.009,badge);
  }
  const sideZ=front*(compact?.36:.48);
  for (const s of [-1,1]) {
    const x=s*w*.51;
    plate(shell,x,0,sideZ,.004,h*.33,l*.14,darkEdge,TILE.paint);
    if(art.mark==='pernos'||art.mark==='estrella') {
      for(const off of [-1,0,1]) cylinder(shell,x+s*.003,0,sideZ+off*.018,.010,.005,.010,badge,TILE.brass,[0,0,ANGLE]);
    } else {
      const count=['placa','sol','canal'].includes(art.mark)?1:4;
      for(let i=0;i<count;i++) plate(shell,x+s*.004,.004,sideZ+(i-(count-1)/2)*.012,.006,count===1?.012:h*.39,count===1?l*.105:.006,badge,TILE.brass,[art.mark==='olas'?.48:-.27,0,0]);
    }
    if(compact) for(let i=0;i<5;i++) plate(shell,x,.009,start-.017-i*.009,.004,h*.65,.0037,black,TILE.steel,[-.20,0,0]);
  }
  // Split only parts that move in first person. Supply previews use one mesh.
  return {parts:[fixed.geometry(),moving.geometry(),feed.geometry()], front:end, sightY,
    handZ:compact?.074:front*.60, type:spec.type, art};
}

function mergeGeometry(T, geometries, withMorph=false) {
  const valid=geometries.filter(g=>g.index?.count);
  const result=new T.BufferGeometry();
  const vertices=valid.reduce((sum,g)=>sum+g.attributes.position.count,0);
  for(const [name,size] of [['position',3],['normal',3],['color',3],['uv',2]]) {
    const attr=new Float32Array(vertices*size);
    let off=0;
    for(const g of valid) {
      const end=off+g.attributes.position.count*size;
      if(g.attributes[name]) attr.set(g.attributes[name].array,off);
      else if(name==='color') attr.fill(1,off,end);
      off=end;
    }
    result.setAttribute(name,new T.BufferAttribute(attr,size));
  }
  const index=[];let start=0;
  for(const g of valid) {
    for(const i of g.index.array) index.push(start+i);
    start+=g.attributes.position.count;
  }
  result.setIndex(index);
  if(withMorph) {
    result.morphTargetsRelative=true;
    for(const name of ['position','normal']) {
      const attr=new Float32Array(vertices*3);let off=0;
      for(const g of valid) {
        const shape=g.morphAttributes[name]?.[0];
        if(shape) attr.set(shape.array,off);
        off+=g.attributes.position.count*3;
      }
      result.morphAttributes[name]=[new T.BufferAttribute(attr,3)];
    }
  }
  result.computeBoundingBox(); result.computeBoundingSphere();
  return result;
}

function template(T,spec) {
  const tpl=resources(T);
  if(!tpl.templates.has(spec.id)) tpl.templates.set(spec.id,drawWeapon(T,spec,tpl));
  return tpl.templates.get(spec.id);
}

// A centred single draw-call pickup. All instances of an id share their geometry.
export function makeWorldWeapon(T,spec) {
  const model=template(T,spec);
  if(!model.display) {
    const g=mergeGeometry(T,model.parts);
    const center=g.boundingBox.getCenter(new T.Vector3()), size=g.boundingBox.getSize(new T.Vector3());
    const factor=1/Math.max(size.x,size.y,size.z);
    g.translate(-center.x,-center.y,-center.z);g.scale(factor,factor,factor);
    model.display=g;
  }
  const mesh=new T.Mesh(model.display,resources(T).world);
  mesh.name=spec.name; return mesh;
}

// The local GLB contains exactly two indexed primitives. Reading their contiguous
// accessors here avoids bundling a general scene loader just for this mesh.
function readHandGLB(T,buffer) {
  const data=new DataView(buffer);
  if(data.getUint32(0,true)!==0x46546c67 || data.getUint32(4,true)!==2) throw new Error('GLB de manos incompatible');
  const jsonSize=data.getUint32(12,true);
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonSize)));
  const bin=28+jsonSize;
  function attribute(index) {
    const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView];
    const ArrayType={5123:Uint16Array,5126:Float32Array}[a.componentType];
    const size={SCALAR:1,VEC2:2,VEC3:3}[a.type];
    const array=new ArrayType(buffer,bin+(view.byteOffset||0)+(a.byteOffset||0),a.count*size);
    return new T.BufferAttribute(array,size);
  }
  return gltf.meshes.map(mesh=>{
    const p=mesh.primitives[0],g=new T.BufferGeometry();
    g.setIndex(attribute(p.indices));
    for(const [source,name] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']]) {
      g.setAttribute(name,attribute(p.attributes[source]));
      if(p.targets[0][source]!==undefined)g.morphAttributes[name]=[attribute(p.targets[0][source])];
    }
    g.morphTargetsRelative=true; return g;
  });
}

function makeSleeve(T,tpl,side) {
  const b=builder(T,tpl), dark=0x3c453f, canvas=0x687365, binding=0x4e584d;
  const elbow=[side*.13,-.115,.37];
  // Wrist, rolled cuff and a tapered continuous field jacket sleeve.
  const sections=[[-.024,.107,.092,0],[.004,.117,.105,0],[.045,.129,.115,.003],
    [.072,.130,.126,.006],[.101,.148,.133,.003],[.153,.143,.129,-.002],[.185,.163,.153,0],
    [.223,.153,.14,-.004],[.266,.174,.171,.001],[.31,.161,.159,-.004],[.37,.192,.175,0]];
  const geometry=hullGeometry(T,sections);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const f=Math.max(0,p.getZ(i))/.37;
    p.setXYZ(i,p.getX(i)+elbow[0]*f,p.getY(i)+elbow[1]*f,p.getZ(i));
  }
  geometry.computeVertexNormals();
  b.part(geometry,[0,0,0],[1,1,1],canvas,TILE.cloth);geometry.dispose();
  b.part(tpl.block,[side*.003,0,-.012],[.113,.1,.039],binding,TILE.cloth,[0,0,-side*.10]);
  b.part(tpl.block,[side*.018,-.01,.027],[.129,.108,.022],dark,TILE.grip,[0,side*.12,-side*.11]);
  b.part(tpl.block,[side*.068,.003,.029],[.012,.035,.043],0x8a8570,TILE.brass,[0,side*.12,-side*.11]);
  b.bar([side*.057,.013,.05],[side*.17,-.085,.349],.004,.005,0x949988,TILE.cloth);
  return b.geometry();
}

function makeHands(T,root,tpl) {
  const sleeves=[makeSleeve(T,tpl,1),makeSleeve(T,tpl,-1)];
  const arms=sleeves.map((sleeve,i)=>{
    const m=new T.Mesh(sleeve,tpl.view);m.name=i?'Mano de apoyo':'Mano dominante';m.renderOrder=4;root.add(m);return m;
  });
  if(typeof document!=='undefined') {
    tpl.handGeometry ??= fetch(new URL('../../assets/models/manos-turno.glb',import.meta.url)).then(response=>{
      if(!response.ok)throw new Error('HTTP '+response.status);return response.arrayBuffer();
    }).then(buffer=>readHandGLB(T,buffer));
    tpl.handGeometry.then(geometry=>{
      for(let i=0;i<arms.length;i++) {
        arms[i].geometry=mergeGeometry(T,[sleeves[i],geometry[i]],true);
        arms[i].updateMorphTargets();sleeves[i].dispose();
      }
    }).catch(error=>console.warn('No se pudieron dibujar las manos de guardia',error));
  }
  return arms;
}

function makeBottle(T,tpl) {
  const b=builder(T,tpl), parts=[[-.007,.067,.014,0x4b7462],[.047,.064,.116,0x678c73],
    [.041,.066,.054,0xd7c9a0],[.105,.046,.034,0x678c73],[.142,.027,.061,0x729780],[.171,.032,.016,0xc7ac75]];
  for(const [y,w,h,c] of parts)b.part(tpl.tube,[0,y,0],[w,h,w],c,TILE.paint);
  for(const x of [-1,1]) b.part(tpl.block,[x*.031,.043,0],[.004,.019,.021],0x8e463f,TILE.paint);
  const g=b.geometry(),m=tpl.view.clone(); m.onBeforeCompile=tpl.view.onBeforeCompile;
  const mesh=new T.Mesh(g,m);mesh.renderOrder=4;mesh.visible=false;return mesh;
}

export function makeViewModel(T,camera,sprite) {
  const tpl=resources(T),root=new T.Group(),carriage=new T.Group();
  root.name='Primera persona';camera.add(root);root.add(carriage);
  const empty=new T.BufferGeometry();
  const weaponMaterial=tpl.view.clone();weaponMaterial.onBeforeCompile=tpl.view.onBeforeCompile;
  const parts=[0,1,2].map(()=>{const m=new T.Mesh(empty,weaponMaterial);m.renderOrder=4;carriage.add(m);return m;});
  const [right,left]=makeHands(T,root,tpl), bottle=makeBottle(T,tpl);root.add(bottle);
  const flash=new T.Sprite(new T.SpriteMaterial({map:sprite,color:0xffd19c,depthTest:false,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,fog:false}));flash.renderOrder=5;flash.visible=false;carriage.add(flash);
  let model=null,current='',upgraded=false,aim=0,sprint=0,kick=0,pulse=0,exchange=0,lastTime=0;
  function select(weapon) {
    if(current!==weapon.spec.id) {
      exchange=model?.23:0;current=weapon.spec.id;model=template(T,weapon.spec);
      for(let i=0;i<3;i++) {const mesh=parts[i];mesh.geometry=model.parts[i];mesh.visible=mesh.geometry.index.count>0;mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);}
      flash.position.set(0,.018,model.front-.026);
    }
    if(upgraded!==weapon.upgraded) {
      upgraded=weapon.upgraded;weaponMaterial.color.setHex(upgraded?0xffdda3:0xffffff);
      flash.material.color.setHex(upgraded?0xb8ffdb:0xffd19c);
    }
  }
  function draw(game,paused,reduced) {
    select(game.weapon);
    const p=game.player,t=game.time,dt=Math.max(0,Math.min(.16,t-lastTime));lastTime=t;
    const drink=(game.drinkLeft||0)/.86;
    aim+=((p.aim&&!drink?1:0)-aim)*Math.min(1,dt*14);
    sprint+=((p.sprint?1:0)-sprint)*Math.min(1,dt*10);
    const recoil=kick;kick=Math.max(0,kick-dt*6.1);
    const flashing=pulse>0;pulse=Math.max(0,pulse-dt);
    const switched=exchange/.23;exchange=Math.max(0,exchange-dt);
    const stats=game.weapon.upgraded?game.weapon.spec.upgrade:game.weapon.spec;
    const progress=game.reloadLeft?Math.max(0,Math.min(1,1-game.reloadLeft/(game.reloadDuration||stats.reload))):0;
    const dip=Math.sin(progress*Math.PI),withdraw=Math.sin(Math.PI*Math.min(1,progress/.81))**2;
    const swig=Math.sin(drink*Math.PI),compact=model.type==='compact',hinged=model.art.feed==='bisagra';
    const stride=t*(p.sprint?12:8.8),strength=(reduced?.18:1)*Math.min(1,p.moving/4.35)*(1-aim*.67);
    const bob=Math.sin(stride)*strength, breath=Math.sin(t*1.9)*.002*(reduced?0:1);
    const hip=Math.min(.222,.33*camera.aspect);
    root.position.set((hip+bob*.007)*(1-aim),-.113*(1-aim)-model.sightY*aim-.06*sprint+breath+bob*.006,
      -.558+.012*aim+.041*recoil);
    root.rotation.set((.018*(1-aim)+recoil*.073)*(reduced?.5:1)+bob*.014,
      -.06*(1-aim)+bob*.009,.017*(1-aim)+bob*.017+.13*sprint);
    const tilt=hinged?.27:.43;
    carriage.position.set(.02*switched,-.16*switched-.082*dip-.245*swig, .037*switched+.04*dip);
    carriage.rotation.set(.30*switched+dip*.26+swig*.62, dip*.05, -dip*tilt+swig*.14);
    parts[1].position.z=compact?recoil*.032:model.art.front==='bomba'?recoil*.041:0;
    parts[1].rotation.x=hinged?-.42*dip:0;
    parts[2].position.set(-withdraw*.021,-withdraw*(hinged||model.art.feed==='tubular'?0:.13),withdraw*.018);
    parts[2].rotation.z=withdraw*(model.art.feed==='tambor'?.32:-.09);
    right.position.set(.074+carriage.position.x, -.104+carriage.position.y,.096+carriage.position.z);
    right.rotation.copy(carriage.rotation);
    left.position.set((compact?-.108:-.078)-withdraw*.058+swig*.06,
      (compact?-.126:-.101)-withdraw*.105-dip*.03+.13*swig-.09*switched,
      model.handZ+ (compact?0:.10)+withdraw*.115+swig*.07);
    left.rotation.set(.15*dip-.44*swig,compact?0:-.13,compact?-.02:-.10+withdraw*.25);
    if(right.morphTargetInfluences)right.morphTargetInfluences[0]=Math.max(0,1-recoil*1.8)*(1-dip);
    if(left.morphTargetInfluences)left.morphTargetInfluences[0]=Math.min(1,withdraw*.80+swig*.18);
    bottle.visible=drink>0;
    if(bottle.visible) {
      bottle.position.set(left.position.x+.042,left.position.y+.032,left.position.z-.095);
      bottle.rotation.set(-.18-swig*.85,0,.18+swig*.47);
      bottle.material.color.setHex(({vigor:0xe4aaa0,pulso:0xe7d598,brisa:0xb2d6bc,retorno:0xadd3dc})[game.lastDrink]??0xc1d6c5);
    }
    flash.visible=flashing&&!paused&&!reduced;flash.scale.setScalar(.13+recoil*.08);
    flash.material.opacity=Math.min(1,pulse/.040+.2);
  }
  function shot(recoil) { kick=Math.min(1.7,kick*.4+recoil);pulse=.047; }
  function reset() { current='';model=null;lastTime=aim=sprint=kick=pulse=exchange=0;flash.visible=false;bottle.visible=false; }
  return {draw,shot,reset};
}
