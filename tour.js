'use strict';
{
// Plan in cm: x east, y south (0 = back wall), z up. yaw 0 looks east and grows towards the south.
const P=(x,n,z)=>[x,893-n,z];
const POINTS=[
 {id:'ent',name:'כניסה',p:P(60,424,158),yaw:4,links:['front','win','lap']},
 {id:'front',name:'מול הדלפק',p:P(250,455,158),yaw:2,links:['ent','win','lap']},
 {id:'bar',name:'עמדת הבריסטה',p:P(452,531,160),yaw:204,links:['till']},
 {id:'till',name:'מאחורי הקופה',p:P(445,385,160),yaw:178,links:['bar','bench','corner']},
 {id:'win',name:'פינת החלון',p:P(135,345,150),yaw:-22,links:['ent','front','bench']},
 {id:'lap',name:'שולחן העבודה',p:P(258,625,150),yaw:38,links:['front','ent','north']},
 {id:'north',name:'הספסל הפנימי',p:P(300,742,150),yaw:62,links:['lap','wc']},
 {id:'bench',name:'הספסל לרחוב',p:P(470,142,150),yaw:196,links:['win','corner','till']},
 {id:'wc',name:'ליד השירותים',p:P(610,790,155),yaw:158,links:['north']},
 {id:'corner',name:'ליד המחסן',p:P(668,130,152),yaw:188,links:['bench','till']}];
const ROOMS=[['ent','כניסה'],['front','דלפק'],['bar','בריסטה'],['lap','שולחן עבודה'],['north','ספסל פנימי'],['bench','ספסל לרחוב'],['wc','שירותים']];
const by=Object.fromEntries(POINTS.map(p=>[p.id,p])),$=i=>document.getElementById(i),cv=$('view'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const gl=cv.getContext('webgl2',{antialias:false,alpha:false}),RAD=Math.PI/180;
let cur=by.front,mode='d',lamps=1,yaw=cur.yaw*RAD,pitch=-5*RAD,fov=1,mix=0,busy=false,dirty=true,vx=0,vy=0;
const st=()=>mode+lamps,say=t=>{$('msg').textContent=t;$('msg').style.opacity=t?1:0};
const VS=`#version 300 es
in vec2 a;out vec2 p;void main(){p=a;gl_Position=vec4(a,0,1);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DArray;in vec2 p;out vec4 o;uniform vec3 F,R,U;uniform vec2 T;uniform float M;uniform sampler2DArray A,B;
vec3 uvf(vec3 d){vec3 a=abs(d);vec3 f,r,u;float k;
 if(a.z>=a.x&&a.z>=a.y){r=vec3(0,1,0);if(d.z>0.){f=vec3(0,0,1);u=vec3(-1,0,0);k=4.;}else{f=vec3(0,0,-1);u=vec3(1,0,0);k=5.;}}
 else{u=vec3(0,0,1);if(a.x>=a.y){if(d.x>0.){f=vec3(1,0,0);r=vec3(0,1,0);k=0.;}else{f=vec3(-1,0,0);r=vec3(0,-1,0);k=2.;}}else if(d.y>0.){f=vec3(0,1,0);r=vec3(-1,0,0);k=1.;}else{f=vec3(0,-1,0);r=vec3(1,0,0);k=3.;}}
 float q=dot(d,f);return vec3(.5+.5*dot(d,r)/q,.5-.5*dot(d,u)/q,k);}
void main(){vec3 d=normalize(F+R*p.x*T.x+U*p.y*T.y);vec3 q=uvf(d);vec3 c=textureLod(A,q,0.).rgb;if(M>0.)c=mix(c,textureLod(B,q,0.).rgb,M);o=vec4(c,1);}`;
let U_={},slots=[];
function setup(){
 const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(pr,h)}
 gl.bindAttribLocation(pr,0,'a');gl.linkProgram(pr);gl.useProgram(pr);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 U_={pr};for(const n of'F R U T M A B'.split(' '))U_[n]=gl.getUniformLocation(pr,n);slots=[0,1].map(()=>({tex:null,key:null,size:0}))}
// Each picture is a strip of six square views: 0-3 around (east, south, west, north), then up, then down.
const load=async(key,s)=>{const r=await fetch(`p/${key}_${s}.jpg`);if(!r.ok)throw Error(key);const u=URL.createObjectURL(await r.blob()),i=new Image();try{i.src=u;await i.decode();return i}finally{setTimeout(()=>URL.revokeObjectURL(u),5000)}};
const small={};const getSmall=k=>small[k]??=load(k,'s').catch(e=>{delete small[k];throw e});
const face=document.createElement('canvas'),fc=face.getContext('2d');
function fill(s,key,strip){const size=strip.naturalWidth;
 if(s.tex)gl.deleteTexture(s.tex);s.tex=gl.createTexture();s.key=key;s.size=size;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,s.tex);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGB8,size,size,6);
 face.width=face.height=size;for(let k=0;k<6;k++){fc.drawImage(strip,0,k*size,size,size,0,0,size,size);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,k,size,size,1,gl.RGB,gl.UNSIGNED_BYTE,face)}
 for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D_ARRAY,a,b);dirty=true}
const key=(id=cur.id,s=st())=>id+'_'+s;
async function sharpen(){const k=key();try{const im=await load(k,'l');while(busy)await new Promise(r=>setTimeout(r,60));if(key()===k&&slots[0].size!==im.naturalWidth)fill(slots[0],k,im)}catch(e){}}
function ahead(){for(const l of cur.links)getSmall(key(l)).catch(()=>{});for(const s of['d0','d1','e0','e1'])getSmall(key(cur.id,s)).catch(()=>{})}
// ---- view
// a near point is marked no closer than 3 m, so that its ring stays clear of the buttons
const spotAt=id=>{const g=by[id].p,x=(g[0]-cur.p[0])/100,y=(g[1]-cur.p[1])/100,k=Math.max(1,3/Math.hypot(x,y));return[x*k,y*k,(8-cur.p[2])/100]};
const basisOf=(y,p)=>{const cy=Math.cos(y),sy=Math.sin(y),c=Math.cos(p),s=Math.sin(p);return{F:[c*cy,c*sy,s],R:[-sy,cy,0],U:[-s*cy,-s*sy,c]}};
const tans=()=>{const w=cv.clientWidth,h=cv.clientHeight,t=Math.tan(39*RAD)*fov;return w>=h?[t*Math.min(w/h,2),t*Math.min(w/h,2)*h/w]:[t*.78,t*.78*h/w]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function fit(){const d=Math.min(devicePixelRatio||1,2),w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return[w,h]}
function pano(b,t,shift){gl.useProgram(U_.pr);gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.uniform3fv(U_.F,shift||b.F);gl.uniform3fv(U_.R,b.R);gl.uniform3fv(U_.U,b.U);gl.uniform2fv(U_.T,t);gl.uniform1f(U_.M,slots[1].tex?mix:0);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,slots[1].tex||slots[0].tex);gl.uniform1i(U_.B,1);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,slots[0].tex);gl.uniform1i(U_.A,0);gl.drawArrays(gl.TRIANGLES,0,3)}
function draw(){const[w,h]=fit();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);const b=basisOf(yaw,pitch),t=tans();pano(b,t);
 for(const e of $('spots').children){const v=spotAt(e.dataset.to),q=dot(v,b.F),x=dot(v,b.R)/q/t[0],y=dot(v,b.U)/q/t[1],on=q>0&&Math.abs(x)<1.1&&Math.abs(y)<1.1&&!busy;
  e.style.visibility=on?'visible':'hidden';if(on)e.style.transform=`translate(${(x+1)/2*cv.clientWidth}px,${(1-y)/2*cv.clientHeight}px)`}
 $('me').setAttribute('transform',`translate(${cur.p[0]} ${cur.p[1]}) rotate(${yaw/RAD})`)}
const clamp=p=>Math.max(-85*RAD,Math.min(85*RAD,p));
function loop(){if(xr)return;requestAnimationFrame(loop);if(card){cardFrame();return}
 if(Math.abs(vx)+Math.abs(vy)>1e-5&&!drag.size){yaw+=vx;pitch=clamp(pitch+vy);vx*=.92;vy*=.92;dirty=true}if(dirty&&slots[0].tex){dirty=false;draw()}}
// ---- moving between points, day and evening, lamps
function ui(){$('where').textContent=cur.name;
 for(const b of $('rooms').children){const on=b.dataset.to===cur.id;b.setAttribute('aria-current',on);if(on)b.scrollIntoView({inline:'center',block:'nearest',behavior:calm?'auto':'smooth'})}
 $('spots').replaceChildren(...cur.links.map(id=>{const b=document.createElement('button');b.dataset.to=id;b.append(document.createElement('i'));const s=document.createElement('span');s.textContent=by[id].name;b.append(s);b.setAttribute('aria-label','ללכת אל '+by[id].name);b.onclick=()=>go(id,true);return b}));
 for(const c of document.querySelectorAll('#map .pt'))c.setAttribute('fill',c.dataset.to===cur.id?'#b9c388':'#f6f2e9');
 for(const b of document.querySelectorAll('#light [data-m]'))b.setAttribute('aria-pressed',b.dataset.m===mode);$('lamp').setAttribute('aria-pressed',!!lamps);$('lamp').lastElementChild.textContent=lamps?'אורות דולקים':'אורות כבויים';dirty=true}
const tween=(ms,f)=>new Promise(r=>{const t0=performance.now();(function s(n){const t=Math.min(1,Math.max(0,(n-t0)/ms));f(t<.5?2*t*t:1-(2-2*t)**2/2);dirty=true;t<1?raf(s):r()})(t0)});
async function show(k){const slow=setTimeout(()=>say('טוען'),350);try{const im=await getSmall(k);fill(slots[1],k,im)}finally{clearTimeout(slow);say('')}}
const swap=()=>{slots=[slots[1],slots[0]];mix=0;gl.deleteTexture(slots[1].tex);slots[1]={tex:null,key:null,size:0}};
const failed=()=>{say('התמונה לא נטענה. נסו שוב');setTimeout(()=>say(''),2500);mix=0;fov=1};
const hash=()=>history.replaceState(null,'','#'+cur.id+(st()==='d1'?'':'-'+st()));
async function go(id,walk){if(busy||id===cur.id)return;busy=true;vx=vy=0;dirty=true;$('hint').style.opacity=0;const to=by[id];
 try{await show(key(id));
  const y0=yaw,p0=pitch,aimY=walk?Math.atan2(to.p[1]-cur.p[1],to.p[0]-cur.p[0]):to.yaw*RAD;let dy=(aimY-y0)%(2*Math.PI);if(dy>Math.PI)dy-=2*Math.PI;if(dy<-Math.PI)dy+=2*Math.PI;
  if(xr||card)await tween(450,t=>{mix=t});else if(calm){yaw=y0+(walk?0:dy);mix=1}else if(walk){await tween(420,t=>{yaw=y0+dy*t;pitch=p0+(-5*RAD-p0)*t});await tween(620,t=>{fov=1-.38*t;mix=Math.max(0,(t-.35)/.65)})}else await tween(600,t=>{yaw=y0+dy*t;pitch=p0+(-5*RAD-p0)*t;mix=t});
  swap();cur=to;hash();ui();if(!calm&&walk&&!xr&&!card)await tween(260,t=>{fov=.86+.14*t});fov=1}
 catch(e){failed()}busy=false;dirty=true;sharpen();ahead()}
async function light(m,l){if(busy||(m===mode&&l===lamps))return;busy=true;const om=mode,ol=lamps;mode=m;lamps=l;
 try{await show(key());ui();await tween(calm?1:650,t=>{mix=t});swap();hash()}catch(e){mode=om;lamps=ol;ui();failed()}busy=false;dirty=true;sharpen();ahead()}
for(const b of document.querySelectorAll('#light [data-m]'))b.onclick=()=>light(b.dataset.m,b.dataset.m==='e'&&mode==='d'?1:lamps);
$('lamp').onclick=()=>light(mode,lamps?0:1);
// ---- input
const drag=new Map();let pinch=0,moved=0;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag.set(e.pointerId,[e.clientX,e.clientY]);vx=vy=0;moved=0;pinch=0};
cv.onpointermove=e=>{const o=drag.get(e.pointerId);if(!o||busy||(card&&card.q))return;const n=[e.clientX,e.clientY];drag.set(e.pointerId,n);
 if(drag.size===2){const[a,b]=[...drag.values()],q=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)fov=Math.max(.4,Math.min(1.25,fov*pinch/q));pinch=q;dirty=true;return}
 const k=2*tans()[0]/cv.clientWidth,dx=n[0]-o[0],dy=n[1]-o[1];vx=-dx*k;vy=dy*k;yaw+=vx;pitch=clamp(pitch+vy);moved+=Math.abs(dx)+Math.abs(dy);if(moved>60)$('hint').style.opacity=0;dirty=true};
cv.onpointerup=cv.onpointercancel=e=>{drag.delete(e.pointerId);pinch=0;if(calm)vx=vy=0;if(card&&e.type==='pointerup'&&moved<12)act(hot)};
cv.addEventListener('wheel',e=>{e.preventDefault();fov=Math.max(.4,Math.min(1.25,fov*Math.exp(e.deltaY*.0011)));dirty=true},{passive:false});
cv.onkeydown=e=>{const k={ArrowLeft:[-.07,0],ArrowRight:[.07,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[e.key];if(k){e.preventDefault();yaw+=k[0];pitch=clamp(pitch+k[1]);dirty=true}if(e.key==='+'||e.key==='='){fov=Math.max(.4,fov*.9);dirty=true}if(e.key==='-'){fov=Math.min(1.25,fov*1.1);dirty=true}};
addEventListener('resize',()=>dirty=true);
$('rooms').append(...ROOMS.map(([to,name])=>{const b=document.createElement('button');b.dataset.to=to;b.textContent=name;b.onclick=()=>go(to,false);return b}));
const box=(x0,n0,x1,n1,r=0)=>`<rect x="${x0}" y="${893-n1}" width="${x1-x0}" height="${n1-n0}" rx="${r}"/>`;
$('map').innerHTML='<g fill="none" stroke="#f6f2e9" stroke-width="13" stroke-linecap="square"><path d="M0 361V0H789V893H0V577"/></g><g fill="#f6f2e9" fill-opacity=".3"><path d="M350 213H590V712H520V273H380V652H450V712H350Q320 712 320 682V243Q320 213 350 213Z"/>'+box(590,181,789,680)+box(33,0,789,45)+box(104,848,530,893)+box(75,535,175,715,6)+'<circle cx="77" cy="663" r="35"/><circle cx="192" cy="663" r="35"/>'+[300,420,540,750].map(x=>`<circle cx="${x}" cy="818" r="30"/>`).join('')+[168,298,428].map(x=>`<circle cx="${x}" cy="75" r="30"/>`).join('')+'</g><g id="me"><path d="M0 0L130 -80A152 152 0 0 1 130 80Z" fill="#b9c388" fill-opacity=".55"/></g>'+POINTS.map(p=>`<circle class="pt" data-to="${p.id}" cx="${p.p[0]}" cy="${p.p[1]}" r="20"/>`).join('');
for(const c of document.querySelectorAll('#map .pt')){c.style.cursor='pointer';c.onclick=()=>go(c.dataset.to,false)}
const read=()=>{const[a,b]=location.hash.slice(1).split('-');return[by[a],/^[de][01]$/.test(b||'')?b:'d1']};
async function start(){
 if(!gl){say('הדפדפן הזה לא תומך בתצוגת תלת-ממד. נסו דפדפן אחר או מכשיר אחר');return}
 const[h,s]=read();if(h){cur=h;yaw=h.yaw*RAD}mode=s[0];lamps=+s[1];setup();ui();
 try{fill(slots[0],key(),await getSmall(key()));setTimeout(()=>$('hint').style.opacity=0,7000);say('');loop();sharpen();ahead()}catch(e){say('התמונות לא נטענו. רעננו את הדף')}}
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{setup();vrg=null;getSmall(key()).then(i=>{fill(slots[0],key(),i);sharpen()})});
addEventListener('hashchange',async()=>{const[h,s]=read();if(s!==st())await light(s[0],+s[1]);if(h)go(h.id,false)});

// ---- virtual reality: the same pictures all around the viewer, in a headset or in a phone viewer
let xr=null,xrSpace=null,xrYaw=0,vrg=null,lastHead=0,card=null,hot='';
const raf=f=>{let d=0;const g=()=>{if(!d){d=1;f(performance.now())}};if(xr){xr.requestAnimationFrame(g);setTimeout(g,120)}else requestAnimationFrame(f)};
const qrot=(q,v)=>{const{x,y,z,w}=q,[a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return[a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx]};
const toPlan=v=>{const c=Math.cos(xrYaw),s=Math.sin(xrYaw);return[-v[2]*c-v[0]*s,-v[2]*s+v[0]*c,v[1]]};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
const wrap=d=>{d%=2*Math.PI;return d>Math.PI?d-2*Math.PI:d<-Math.PI?d+2*Math.PI:d};
const MENU={w:1400,h:480,yaw:0,rects:[]};
function canvasTex(w,h,f,old){const k=old?.k||document.createElement('canvas');k.width=w;k.height=h;const c=k.getContext('2d');c.direction='rtl';c.textAlign='center';c.textBaseline='middle';f(c);const t=old?.t||gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,k);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return{t,k,w,h}}
function vrSetup(){
 const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,`#version 300 es
in vec2 a;out vec2 t;uniform vec3 C,X,Y,F,R,U;uniform mat4 P;void main(){vec3 v=C+X*a.x+Y*a.y;t=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=P*vec4(dot(R,v),dot(U,v),-dot(F,v),1);}`],[gl.FRAGMENT_SHADER,`#version 300 es
precision mediump float;in vec2 t;out vec4 o;uniform sampler2D S;uniform float K;void main(){o=texture(S,t)*K;}`]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(pr,h)}
 gl.bindAttribLocation(pr,0,'a');gl.linkProgram(pr);const u={};for(const n of'C X Y F R U P S K'.split(' '))u[n]=gl.getUniformLocation(pr,n);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
 vrg={pr,u,vao,labels:{},key:''};vrg.ring=canvasTex(256,256,c=>{c.strokeStyle='#f6f2e9';c.lineWidth=20;c.shadowColor='#000';c.shadowBlur=14;c.beginPath();c.arc(128,128,96,0,7);c.stroke();c.fillStyle='#f6f2e9';c.beginPath();c.arc(128,128,44,0,7);c.fill()});
 vrg.dot=canvasTex(64,64,c=>{c.fillStyle='#b9c388';c.strokeStyle='#191a18';c.lineWidth=6;c.beginPath();c.arc(32,32,24,0,7);c.fill();c.stroke()})}
const pill=(c,x,y,w,h,fill)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,h/2);c.fill()};
function label(id){return vrg.labels[id]??=canvasTex(512,96,c=>{c.font='600 46px Assistant,Arial';const w=Math.min(500,c.measureText(by[id].name).width+56);pill(c,256-w/2,6,w,84,'#191a18e8');c.fillStyle='#f6f2e9';c.fillText(by[id].name,256,50)})}
function menu(){const k=cur.id+st()+hot;if(k===vrg.key)return;vrg.key=k;const R=[];
 vrg.menu=canvasTex(MENU.w,MENU.h,c=>{c.fillStyle='#191a18ea';c.beginPath();c.roundRect(0,0,MENU.w,MENU.h,44);c.fill();c.font='600 40px Assistant,Arial';
  const row=(items,y)=>{const ws=items.map(i=>c.measureText(i[1]).width+62),tot=ws.reduce((a,b)=>a+b,0)+14*(items.length-1);let x=MENU.w/2+tot/2;items.forEach((it,n)=>{const w=ws[n];x-=w;const on=it[2],h=hot===it[0];pill(c,x,y,w,96,on?'#f6f2e9':h?'#b9c388':'#3a3c36');c.fillStyle=on||h?'#191a18':'#f6f2e9';c.fillText(it[1],x+w/2,y+51);R.push([it[0],x,y,w,96]);x-=14})};
  const r=ROOMS.map(([i,n])=>['room:'+i,n,cur.id===i]);row(r.slice(0,4),36);row(r.slice(4),160);
  row([['light:d','יום',mode==='d'],['light:e','ערב',mode==='e'],['lamp:x',lamps?'לכבות אורות':'להדליק אורות',false],['exit','יציאה',false]],310)},vrg.menu);MENU.rects=R}
const menuFrame=()=>{const p=-43*RAD,c=[Math.cos(MENU.yaw)*Math.cos(p),Math.sin(MENU.yaw)*Math.cos(p),Math.sin(p)],r=[-Math.sin(MENU.yaw),Math.cos(MENU.yaw),0],u=[-Math.cos(MENU.yaw)*Math.sin(p),-Math.sin(MENU.yaw)*Math.sin(p),Math.cos(p)];return{c,r,u,n:c,W:.58,H:.58*MENU.h/MENU.w}};
function aim(d){const m=menuFrame(),q=dot(d,m.n);if(q>0){const h=d.map(x=>x/q),x=dot(h,m.r)/m.W,y=dot(add(h,m.c,-1),m.u)/m.H;if(Math.abs(x)<1.03&&Math.abs(y)<1.08){const px=(x*.5+.5)*MENU.w,py=(.5-y*.5)*MENU.h,r=MENU.rects.find(r=>px>=r[1]&&px<=r[1]+r[3]&&py>=r[2]&&py<=r[2]+r[4]);return r?r[0]:'menu'}}
 let best='',ba=.985;for(const id of cur.links){const s=spotAt(id);for(const k of[s,add(s,[0,0,.42])]){const a=dot(d,unit(k));if(a>ba){ba=a;best='go:'+id}}}return best}
function act(t){if(!t||busy)return;const[k,v]=t.split(':');if(k==='go')go(v,true);else if(k==='room')go(v,false);else if(k==='light')light(v,v==='e'&&mode==='d'?1:lamps);else if(k==='lamp')light(mode,lamps?0:1);else if(k==='exit')xr?xr.end():quitCard()}
function follow(hy){lastHead=hy;const dy=wrap(hy-MENU.yaw);if(Math.abs(dy)>50*RAD)MENU.far=1;if(MENU.far){MENU.yaw+=dy*.12;if(Math.abs(dy)<4*RAD)MENU.far=0}}
function eye(vp,Pm,b,rays,k=1){gl.viewport(...vp);pano(b,[1/Pm[0],1/Pm[5]],add(add(b.F,b.R,Pm[8]/Pm[0]),b.U,Pm[9]/Pm[5]));
 const g=vrg.u;gl.useProgram(vrg.pr);gl.bindVertexArray(vrg.vao);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform3fv(g.F,b.F);gl.uniform3fv(g.R,b.R);gl.uniform3fv(g.U,b.U);gl.uniformMatrix4fv(g.P,false,Pm);gl.uniform1i(g.S,0);
 const quad=(tx,c,x,y,k=1)=>{gl.bindTexture(gl.TEXTURE_2D,tx.t);gl.uniform3fv(g.C,c);gl.uniform3fv(g.X,x);gl.uniform3fv(g.Y,y);gl.uniform1f(g.K,k);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
 if(!busy)for(const id of cur.links){const s=spotAt(id),h=Math.hypot(s[0],s[1])||1,f=[s[0]/h,s[1]/h,0],r=[-f[1],f[0],0],on=hot==='go:'+id,z=(on?.3:.24)*Math.max(.8,Math.min(1.6,h/2.2)),far=Math.hypot(...s),lw=far*.16;quad(vrg.ring,s,r.map(x=>x*z),f.map(x=>x*z),on?1:.85);quad(label(id),add(s,[0,0,.12+far*.075]),r.map(x=>x*lw),[0,0,lw*96/512],on?1:.9)}
 const m=menuFrame();quad(vrg.menu,m.c,m.r.map(x=>x*m.W),m.u.map(x=>x*m.H));
 for(const d of rays){const r=unit([-d[1],d[0],0]),u=[-r[1]*d[2],r[0]*d[2],r[1]*d[0]-r[0]*d[1]].map(x=>-x),z=.013*k;quad(vrg.dot,d,r.map(x=>x*z),u.map(x=>x*z))}
 gl.bindVertexArray(null);gl.useProgram(U_.pr)}
function xrFrame(t,fr){if(!xr)return;xr.requestAnimationFrame(xrFrame);const pose=fr.getViewerPose(xrSpace);if(!pose)return;const ly=xr.renderState.baseLayer;
 for(const s of xr.inputSources){const a=s.gamepad?.axes,x=a?(a[2]||a[0]||0):0;if(Math.abs(x)>.7&&!s.turned){s.turned=1;xrYaw+=Math.sign(x)*30*RAD;MENU.yaw+=Math.sign(x)*30*RAD}else if(Math.abs(x)<.3)s.turned=0}
 const head=toPlan(qrot(pose.transform.orientation,[0,0,-1]));follow(Math.atan2(head[1],head[0]));
 const rays=[];hot='';for(const s of xr.inputSources){const p=fr.getPose(s.targetRaySpace,xrSpace);if(p){const d=unit(toPlan(qrot(p.transform.orientation,[0,0,-1])));s.aim=aim(d);hot=hot||s.aim;rays.push(d)}}menu();
 gl.bindFramebuffer(gl.FRAMEBUFFER,ly.framebuffer);gl.disable(gl.DEPTH_TEST);
 for(const v of pose.views){const p=ly.getViewport(v),q=v.transform.orientation;eye([p.x,p.y,p.width,p.height],v.projectionMatrix,{F:toPlan(qrot(q,[0,0,-1])),R:toPlan(qrot(q,[1,0,0])),U:toPlan(qrot(q,[0,1,0]))},rays)}}
async function enterXR(){const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking']});await gl.makeXRCompatible();if(!vrg)vrSetup();
 s.updateRenderState({baseLayer:new XRWebGLLayer(s,gl,{alpha:false,depth:false,framebufferScaleFactor:1.15})});xrSpace=await s.requestReferenceSpace('local');xrYaw=yaw;MENU.yaw=yaw;vrg.key='';xr=s;
 s.addEventListener('select',e=>act(e.inputSource.aim));s.addEventListener('end',()=>{xr=null;yaw=lastHead;pitch=-5*RAD;fov=1;dirty=true;requestAnimationFrame(loop)});s.requestAnimationFrame(xrFrame);sharpen()}
// phone in a cardboard viewer: two halves, the phone's motion turns the head, a look of 1.4 s on a target chooses it (or a tap)
const quat=(a,b,g,o)=>{const[x,y,z]=[b*RAD/2,a*RAD/2,-g*RAD/2],c1=Math.cos(x),c2=Math.cos(y),c3=Math.cos(z),s1=Math.sin(x),s2=Math.sin(y),s3=Math.sin(z);
 const mul=(p,q)=>({x:p.x*q.w+p.w*q.x+p.y*q.z-p.z*q.y,y:p.y*q.w+p.w*q.y+p.z*q.x-p.x*q.z,z:p.z*q.w+p.w*q.z+p.x*q.y-p.y*q.x,w:p.w*q.w-p.x*q.x-p.y*q.y-p.z*q.z});
 const e={x:s1*c2*c3+c1*s2*s3,y:c1*s2*c3-s1*c2*s3,z:c1*c2*s3-s1*s2*c3,w:c1*c2*c3+s1*s2*s3},t=-o*RAD/2;return mul(mul(e,{x:-Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2}),{x:0,y:0,z:Math.sin(t),w:Math.cos(t)})};
const onTurn=e=>{if(e.alpha==null||!card)return;card.q=quat(e.alpha,e.beta,e.gamma,screen.orientation?.angle??window.orientation??0);if(!card.set){xrYaw=0;const h=toPlan(qrot(card.q,[0,0,-1]));xrYaw=yaw-Math.atan2(h[1],h[0]);MENU.yaw=yaw;card.set=1}};
function cardFrame(){const[w,h]=fit(),q=card.q;let b;if(q){b={F:toPlan(qrot(q,[0,0,-1])),R:toPlan(qrot(q,[1,0,0])),U:toPlan(qrot(q,[0,1,0]))}}else{b=basisOf(yaw,pitch)}
 follow(Math.atan2(b.F[1],b.F[0]));const was=hot;hot=aim(b.F);if(hot==='menu')hot='';if(hot!==was)card.t=performance.now();menu();const held=hot&&!busy?(performance.now()-card.t)/1400:0;if(held>=1){card.t=performance.now()+1e4;act(hot)}
 const hw=w>>1,ty=Math.tan(45*RAD),tx=ty*hw/h,P=new Float32Array([1/tx,0,0,0,0,1/ty,0,0,0,0,-1,-1,0,0,-.02,0]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
 for(const x of[0,hw])eye([x,0,hw,h],P,b,[b.F],1+1.8*Math.max(0,Math.min(1,held)));gl.enable(gl.SCISSOR_TEST);gl.scissor(hw-2,0,4,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST)}
async function enterCard(){let still=false;try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')still=true}catch(e){still=true}
 if(!vrg)vrSetup();vrg.key='';card={t:performance.now()};document.body.classList.add('card');addEventListener('deviceorientation',onTurn);try{await document.documentElement.requestFullscreen?.({navigationUI:'hide'})}catch(e){}try{await screen.orientation?.lock?.('landscape')}catch(e){}
 try{card&&(card.lock=await navigator.wakeLock?.request('screen'))}catch(e){}say(still?'אין גישה לחיישן התנועה. גוררים עם האצבע כדי להסתכל מסביב':innerWidth<innerHeight?'סובבו את הטלפון לרוחב והכניסו אותו למשקפת':'מסתכלים על עיגול או כפתור כדי לבחור');setTimeout(()=>say(''),4500)}
function quitCard(){if(!card)return;card.lock?.release?.();card=null;removeEventListener('deviceorientation',onTurn);document.body.classList.remove('card');yaw=lastHead;pitch=-5*RAD;hot='';dirty=true;try{screen.orientation?.unlock?.();if(document.fullscreenElement)document.exitFullscreen()}catch(e){}}
$('quit').onclick=quitCard;document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&card&&card.full)quitCard();else if(card)card.full=!!document.fullscreenElement});
let headset=false;const phone=matchMedia('(pointer:coarse)').matches;navigator.xr?.isSessionSupported?.('immersive-vr').then(ok=>headset=ok).catch(()=>{});
$('vr').onclick=async()=>{if(xr||card||!slots[0]?.tex)return;if(headset)try{await enterXR();return}catch(e){if(!phone){say('לא הצלחנו להיכנס ל-VR. בדקו שהמשקפיים פעילים ונסו שוב');setTimeout(()=>say(''),3500);return}}
 if(phone)enterCard();else{say('פותחים את הקישור הזה בדפדפן של משקפי ה-VR, או בטלפון');setTimeout(()=>say(''),4500)}};
// ---- still pictures
const PICS=['מהכניסה','עמדת הבריסטה','מפינת הרחוב','מהספסל הפנימי','מהספסל לרחוב','תחנת הקפה'];let pic=0;
function mark(n){pic=n;$('cap').textContent=PICS[n];[...$('strip').children].forEach((b,i)=>b.setAttribute('aria-current',i===n))}
function toPic(n){n=Math.max(0,Math.min(PICS.length-1,n));$('roll').children[n].scrollIntoView({inline:'center',block:'nearest',behavior:calm?'auto':'smooth'})}
$('pix').onclick=()=>{if(!$('roll').children.length){PICS.forEach((name,i)=>{const im=new Image();im.loading=i?'lazy':'eager';im.alt=name;im.src=`photos/${i+1}.jpg`;$('roll').append(im);const b=document.createElement('button'),s=new Image();s.src=`photos/${i+1}s.jpg`;s.alt=name;b.append(s);b.onclick=()=>toPic(i);$('strip').append(b)});
  const o=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)mark([...$('roll').children].indexOf(e.target))},{root:$('roll'),threshold:.6});for(const c of $('roll').children)o.observe(c)}
 $('pics').hidden=false;mark(pic);$('roll').focus()};
const shut=()=>{$('pics').hidden=true;$('pix').focus();dirty=true};$('shut').onclick=shut;
$('pics').onkeydown=e=>{if(e.key==='Escape')shut();else if(e.key==='ArrowLeft'){e.preventDefault();toPic(pic+1)}else if(e.key==='ArrowRight'){e.preventDefault();toPic(pic-1)}};
window.tour={go,light,card:enterCard,quit:quitCard,state:()=>({id:cur.id,st:st(),yaw:+(yaw/RAD).toFixed(1),busy,size:slots[0].size,card:!!card,hot})};
start();
}
