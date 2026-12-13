import * as T from 'three'
import {createRunner} from './hero.js'
export const places=['สวนริมบึง','เมืองลูกกวาด','หุบเขาหิมะ']
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const path=z=>2.91*(1-Math.cos(z*.118))+1.52*Math.sin(z*.142)**3
const seasons=[
 ['#36b7ff','#b9f5ff','#dbfcff','#88d436','#ffc776','#ffd58a','#e7a05a','#38c9e7'],
 ['#707aff','#ffc8e3','#ffe7ce','#f8bedd','#9988cf','#c5a1dc','#865bc4','#79d8fd'],
 ['#4888ef','#c3ebff','#e7f5ff','#e5f8ff','#91d8ed','#bcefff','#82bddf','#54b3ed']
]
const pine=['#04896d','#00ae6e','#6bd53b'],leaf=['#369f29','#70c729','#95d921','#a9e637','#48ba33'],trunk='#9e592e'
const pink=['#ed5690','#fe7e9f','#ff9caf','#ffb4ba','#ff89a9']
const lime=['#28a84b','#44b943','#70d638','#8fe940','#8add3a']
const goldLeaf=['#f18a1c','#ffb332','#ffd23e','#ffe355','#ffc22b']
const ice=['#2381ab','#479dbe','#b5ecff','#fff','#d3faff']
function pile(){
  const rot=new T.Object3D(),list=[]
  function b(c,x,y,z,w,h,d,rz=0,rx=0,ry=0){
    rot.position.set(x,y,z);rot.rotation.set(rx,ry,rz);rot.scale.set(w,h,d);rot.updateMatrix()
    list.push([rot.matrix.clone(),c])
  }
  function pack(mat,sh=true){
    let mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length)
    const rgb=new T.Color()
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,rgb.set(c))})
    mesh.castShadow=mesh.receiveShadow=sh
    mesh.frustumCulled=false
    return mesh
  }
  return {b,pack}
}
// Voxel items use the same scene lighting as the runner, positioned in
// camera space so their hit rings stay aligned across screen orientations.
function trailItems(){
  const material=new T.MeshLambertMaterial()
  const rock=pile(),crystal=pile(),bird=pile()
  const slate=['#2b3455','#45527c','#667ca2','#93abd0','#c1ddf8']
  rock.b(slate[0],0,0,0,1.21,1.13,1.06)
  rock.b(slate[1],0,.02,0,1.49,.72,1.01)
  rock.b(slate[2],0,.12,0,.86,1.19,1.12)
  rock.b(slate[2],0,.04,0,1.24,1.02,1.19)
  rock.b(slate[3],-.12,.48,.02,1.05,.29,.94)
  rock.b(slate[4],-.17,.64,0,.76,.11,.6)
  for(const [x,y,w,h,i] of [[-.41,.28,.36,.26,3],[.38,.36,.43,.17,3],[-.45,-.3,.27,.2,1],[.42,-.26,.27,.36,1],[-.18,-.45,.34,.12,0],[.28,-.08,.16,.12,1],[-.48,.35,.2,.09,4]]){
    rock.b(slate[i],x,y,.606,w,h,.053)
  }
  for(const [x,y] of [[.14,.54],[.05,.41],[-.04,.27],[-.13,.14],[0,.06],[.12,-.015],[.02,-.16],[-.08,-.30],[-.16,-.41]]){
    rock.b('#ff751e',x,y,.65,.22,.19,.06);rock.b('#fff767',x,y,.69,.116,.167,.026)
  }
  const gemColors=['#173480','#1755e2','#1898ff','#00d9ea','#40faff','#c2ffff']
  for(let j=0;j<9;j++){
    const y=(4-j)*.162,w=[.94,1.2,1.49,1.49,1.25,1,.77,.49,.23][j]
    crystal.b(gemColors[j<3?3:1],0,y,0,w,.166,w*.53)
    crystal.b(gemColors[j<3?5:3],-w*.23,y,w*.277,w*.34,.166,.045)
    crystal.b(gemColors[j<3?4:2],w*.02,y,w*.296,w*.24,.166,.068)
    crystal.b(gemColors[j<3?2:0],w*.39,y,w*.257,w*.19,.166,.045)
  }
  crystal.b('#ffffff',-.39,.352,.48,.099,.381,.049)
  crystal.b('#ffffff',-.39,.352,.48,.318,.094,.049)
  bird.b('#0064ac',0,.07,0,1.05,.78,.74)
  bird.b('#20c8fb',0,.24,.023,.91,.81,.8)
  bird.b('#17a7f1',0,.04,.023,1.06,.49,.78)
  bird.b('#eaffff',0,-.118,.422,.76,.43,.147)
  for(const i of [-1,1]){
    bird.b('#fff',i*.238,.255,.425,.253,.26,.06)
    bird.b('#142552',i*.212,.239,.47,.14,.196,.05)
    bird.b('#fff',i*.226,.29,.51,.053,.06,.035)
    bird.b('#ff9394',i*.36,.056,.44,.13,.093,.087)
    bird.b('#0f90de',i*.625,.09,0,.281,.39,.409,.48*i)
    bird.b('#73e6ff',i*.77,.22,0,.28,.29,.35,.48*i)
    bird.b('#cffcff',i*.873,.33,0,.145,.18,.29,.48*i)
  }
  bird.b('#1eb2f6',-.096,.697,0,.186,.238,.25,.45)
  bird.b('#ff8622',0,.033,.48,.188,.154,.221)
  bird.b('#ffe031',0,.096,.53,.27,.098,.221)
  bird.b('#ed2d3b',0,-.508,.19,.51,.408,.452)
  bird.b('#ff595d',0,-.39,.19,.59,.141,.513)
  bird.b('#ffdf22',0,-.51,.45,.113,.437,.073)
  const group=new T.Group()
  const models={rock:rock.pack(material,false),gem:crystal.pack(material,false),bird:bird.pack(material,false)}
  const log=pile(),pop=pile(),fruit=pile(),stone=pile()
  for(let i=-4;i<=4;i++){
    log.b(i%2?'#995326':'#c57930',i*.38,0,0,.41,.41,.41)
    log.b('#ffc15e',i*.38,.15,.18,.39,.065,.087)
    if(Math.abs(i)>=3)log.b(i%2?'#21924a':'#8ce23b',i*.43,.25,0,.53,.56,.65)
  }
  for(let i=-1;i<=1;i++){
    log.b('#fff7ca',.14*i,-.34+Math.abs(i)*.13,.29,.16,.16,.14)
    pop.b(i===0?'#ff244b':'#ff5059',0,i*.33,0,i===0?1.14:.88,.4,i===0?1:.78)
    fruit.b('#ed2b41',0,.24*i,0,i===0?1.2:.98,.44,1)
    stone.b('#298df0',0,-.21,i*.32,1.68,.15,.33)
    stone.b('#505578',0,.02,i*.31,i===0?1.3:1.06,.38,.31)
    stone.b('#a8bde8',0,.24,i*.31,i===0?1.15:.87,.15,.31)
  }
  pop.b('#fff7db',-.26,.2,.51,.18,.27,.04)
  pop.b('#ff994d',0,-.56,0,.21,.22,.17)
  pop.b('#fffbe4',0,-.83,0,.04,.44,.04)
  fruit.b('#fff9db',-.27,.15,.52,.15,.26,.04)
  fruit.b('#995326',0,.51,0,.12,.34,.13)
  fruit.b('#7be135',.21,.61,0,.5,.21,.28,.4)
  Object.assign(models,{log:log.pack(material,false),pop:pop.pack(material,false),fruit:fruit.pack(material,false),
    stone:stone.pack(material,false),medal:star()})
  group.add(...Object.values(models))
  group.visible=false
  return {group,models}
}

function rng(i) {let n=i*7171+368;return ()=>{n=(n*16807)%2147483647;return n/2147483647}}
function scenery(id,idx,mat){
  const {b,pack}=pile(),r=rng(idx+3)
  const [,,,grass,trail,lit,dark,water]=seasons[id]
  const winter=id===2, city=id===1, park=!id
  const pick=a=>a[Math.floor(r()*a.length)]
  // The terrain tiles interlock. Small top faces add colour without texture maps.
  for(let i=0;i<12;i++){
    let z=5.5-i
    b(grass,8.06,-.19,z,23,.37,1.001)
    if(park||winter){
      b(water,-13,-.365,z,19.3,.26,1.005)
      b(winter?'#b0d8fb':'#d88f48',-3.37,-.162,z,.28,.251,.998)
      for(let k=0;k<4;k++)b(pick(winter?['#acf8fe','#78d1ff']:['#7eedf4','#3bd2df','#b9fff6','#20abd6']),-3.79-r()*8,-.229,z+r()*.73,.17+r()*1.41,.01,.047+r()*.16)
    }else b(grass,-8.5,-.19,z,13,.369,1.001)
    b(trail,0,-.063,z,4.21,.141,1.003)
    for(let s of [-1,1]){
      b(dark,2.106*s,-.016,z,.131,.052,1.006)
      if(city)b(i%2?'#fffad2':'#ef5583',s*2.244,.07,z,.28,.18,.996)
      for(let k=0;k<3;k++){
        let x=(r()*.33+1.931)*s
        b(r()<.65?trail:lit,x,.012,z+r()-.5,.135+r()*.22,.009,.27)
      }
    }
    for(let k=0;k<4;k++)b(pick([lit,lit,dark]),r()*3.79-1.89,.014+k*.0007,z+r()-.5,.07+r()*.245,.008,.072+r()*.099)
    if(city)b('#fffbc2',-1.68,.024,z,.078,.014,.55)
  }
  function tree(x,z,s,palette){
    b(trunk,x,1.06*s,z,.51*s,2.24*s,.51*s)
    b('#b57339',x-.07*s,.79*s,z+.261*s,.129*s,1.55*s,.022*s)
    b('#9b552f',x,.12*s,z,.66*s,.245*s,.65*s)
    for(let k of [-1,1])b(trunk,x+.359*s*k,1.48*s,z,.279*s,1.12*s,.328*s,-k*.65)
    const block=(i,u,v,w,h,d,y=0)=>b(palette[i],x+u*s,v*s,z+y*s,w*s,h*s,d*s)
    block(0,0,2.31,2.11,1.4,1.86)
    block(1,-.59,2.62,1.65,1.29,2.039)
    block(1,.816,2.513,1.33,1.338,1.74)
    block(2,.023,3.17,2.031,1.15,1.74)
    block(3,-.07,3.723,1.29,.542,1.239)
    block(4,.23,2.74,1.29,.867,.45,.94)
    for(let i=0;i<9;i++)block(2+i%2,r()*2.1-.98,2.19+r()*1.18,.34,.32,.39,.866)
    if(palette===leaf||palette===lime)for(let i=0;i<4;i++)b('#ff4524',x+(r()*1.96-1)*s,(2.15+r()*.75)*s,z+1.17*s,.181*s,.21*s,.16*s)
  }
  function conifer(x,z,s){
    b(trunk,x,.59*s,z,.33*s,1.25*s,.33*s)
    for(let i=0;i<4;i++){
      let w=(1.9-i*.401)*s
      b(winter?ice[i]:pine[Math.min(i,2)],x,(1+i*.625)*s,z,w,.84*s,w)
      if(winter)b('#fff',x,(1.342+i*.625)*s,z,w+.059*s,.247*s,w+.059*s)
    }
  }
  function bush(x,z,s,pal){
    b(pal[0],x,s*.25,z,.91*s,.49*s,.612*s)
    b(pal[1],x+.19*s,.37*s,z,.656*s,.56*s,.52*s)
    b(pal[2],x-.241*s,.336*s,z+.092*s,.576*s,.411*s,.536*s)
  }
  function flower(x,z,s,c){
    b('#28a642',x,.136*s,z,.046*s,.27*s,.046*s)
    b('#53c526',x+.054*s,.124*s,z,.112*s,.062*s,.058*s,.514)
    b(c,x,.309*s,z,.266*s,.098*s,.086*s)
    b(c,x,.309*s,z,.104*s,.254*s,.092*s)
    b('#ffb729',x,.309*s,z+.063*s,.096*s,.083*s,.056*s)
  }
  function shop(x,z,w,h,color){
    b(color,x,h*.5,z,w,h,3.85)
    b('#fffae4',x,h,z,w+.23,.34,4.01)
    b(color,x,h+.334,z,w*.791,.41,3.47)
    b('#fff9e5',x,2.234,z,w+.51,.234,4.25)
    let face=x-Math.sign(x)*w*.5
    for(let j=-3;j<=3;j++){
      b(j%2?'#fafceb':'#ff5786',face,2.13,z+j*.55,1.45,.411,.56,Math.sign(x)*.235)
      for(let i=3;i<h;i+=1.4)if(j%2===0){
        b('#fff8ea',face,i,z+j*.53,.089,1,.7)
        b('#5058a0',face-.06*Math.sign(x),i,z+j*.53,.11,.807,.51)
      }
    }
    b('#5970b5',face,.93,z,.038,1.82,2.71)
    for(let i=0;i<3;i++)b('#fff',face,i*.617,z,.048,.069,2.75)
    for(let j=-1;j<=1;j++)for(let i=1;i<h;i+=1.4)b('#fff3bb',x+j*1.04,i,z+1.943,.71,.68,.079)
  }
  for(let side of [-1,1]){
    for(let j=0;j<3;j++){
      let z=4.15-j*4
      if(city){
        shop(side*(7.8+r()*.78),z,3.971,4+r()*5,pick(['#ff9988','#86b6ff','#ffcf63','#fa8acd','#5bdcca']))
        if(j%2===0)tree(side*4.552,z,.774,pick([pink,ice,goldLeaf]))
        else {
          b('#fffadb',side*3.882,1.2,z,.112,2.4,.112)
          for(let j=0;j<4;j++)b(j%2?'#fe537e':'#fff',side*3.882,2.54,z,1.12,.394,.28-j*.019,j*.785)
          b('#ffcf13',side*3.882,2.54,z+.165,.357,.357,.109)
        }
      }else{
        if(side===1){
          if(winter||idx%3===2)conifer(4.83+r()*1.45,z,1.116+r()*.739)
          else tree(5.12+r()*.68,z,.99+r()*.567,pick([lime,leaf,leaf,goldLeaf]))
          if(j<2)conifer(8.41+r()*3,z,1.6+r())
          bush(4.21,z-1.26,1.33+r()*.62,winter?ice:lime)
        } else{
          b(grass,-16.56,-.1,z,6.92,.45,4.025)
          if(winter||idx%2)conifer(-14.03-r(),z,.8+r()*.551)
          else tree(-14.72,z,.72+r()*.381,pick([goldLeaf,lime,leaf]))
          if(winter){
            b('#d5faff',-6.77-r()*6,.057,z,1.46,.55,.692)
          }
        }
      }
    }
    if(!city&&(side===1||idx%4===2)){
      for(let j=0;j<6;j++){
        let z=6-j*2
        if(side===1&&idx%4===1&&j<3)continue
        const x=side*3.123
        b('#ab592f',x,.436,z,.191,.9,.207)
        b(winter?'#fff':'#ffb669',x,.914,z,.222,.088,.23)
        b('#e89545',x-.08*side,.652,z-1,.134,.158,2.071)
        b('#c87538',x-.08*side,.291,z-1,.122,.129,2.071)
      }
    }
    for(let i=0;i<26;i++){
      let x=side*(2.27+r()*.983),z=r()*12-6
      if(i%3===0)bush(x,z,.308+r()*.53,winter?ice:city?pink:pick([leaf,lime]))
      else if(!winter){
        const ht=.086+r()*.146
        b(pick(['#4cba32','#83d32a','#bfec3b','#65c222']),x,ht*.5,z,.076,ht,.078,r()-.5)
        if(i%2)flower(x-.032,z+.095,.517+r()*.809,pick(['#fff','#fff4be','#ffdb00','#ff5750','#ff82aa']))
      }else b('#fff',x,.071,z,.35,.17,.31)
    }
  }
  if(!winter)for(let i=0;i<20;i++){
    let x=(i%2?-1:1)*(2.31+r()*.497),z=1+r()*4.1
    flower(x,z,.74+r()*.842,pick(['#ff5730','#ffdf14','#fff','#ff6998']))
  }
  if(park&&idx%2===0){
    for(let j=0;j<7;j++)b(j%2?'#d28743':'#ebb366',-3.5-j*.47,-.024,-3,.462,.151,1.75)
    for(let s of [-1,1])for(let k of [0,1])b('#985431',-3.53-2.87*k,-.057,-3+s*.738,.194,.561,.193)
    for(let j=0;j<3;j++){
      let x=-4.83-j*.713,z=-1.24+j*.487,s=j===0?1:.676
      b('#fffdeb',x,-.12,z,.632*s,.291*s,.383*s)
      b('#fffdeb',x+.2*s,.137*s,z,.32*s,.323*s,.321*s)
      b('#ff8823',x+.412*s,.091*s,z,.201*s,.079*s,.229*s)
      b('#331d34',x+.238*s,.164*s,z+.158*s,.057*s,.064*s,.036*s)
    }
  }
  if(winter){
    b('#fff',-2.866,.324,.268,.659,.654,.678);b('#fff',-2.866,.833,.268,.483,.492,.485)
    b('#ff282f',-2.866,.599,.268,.573,.132,.522);b('#e22f43',-2.866,1.129,.268,.53,.194,.54)
    b('#ff880d',-2.866,.812,.586,.112,.11,.187)
    for(let x of [-2.963,-2.769])b('#301d52',x,.871,.505,.062,.073,.039)
  }
  if(idx%2===0&&!city){
    let x=2.755,z=-1.22
    b('#86422d',x,.623,z,.157,1.286,.22)
    b('#a44e21',x,1.204,z,.984,.571,.169)
    b('#ee9240',x,1.224,z+.073,.942,.498,.086)
    b('#fff1c6',x,1.238,z+.132,.523,.093,.037)
    for(let s of [-1,1])b('#fff1c6',x+.177,1.238+s*.077,z+.133,.276,.102,.034,-s*.67)
  }
  return pack(mat)
}
function horizon(id){
  const {b,pack}=pile(),r=rng(9)
  for(let i=0;i<33;i++){
    let x=-102+6.32*i,z=-59-r()*9,h=4.4+r()*10
    if(id===1){
      b(i%2?'#b19bdc':'#919add',x,h*.5,z,7.11,h,5)
      b('#fcb2da',x,h,z,4,.54,3)
    }else{
      for(let j=0;j<6;j++){
        let w=(6.57-j)*2.523
        b(j>=4?'#f1feff':j===3?'#82c9d8':'#63b3cd',x,h*.177*j,z,w,h*.188,w)
      }
      for(let j=0;j<3;j++)b(id===2?'#a1d6ee':j===2?'#65cd82':'#37b489',x+1.81,.98*j,z+18,13-j*2.66,2.3,7.2-j)
    }
  }
  const hills=pack(new T.MeshLambertMaterial(),false)
  const cl=pile()
  for(let i=0;i<15;i++){
    let x=(i-7)*12+r()*6,y=5+r()*13,z=-45-r()*11
    for(let j=0;j<6;j++){
      cl.b('#ffffff',x+r()*9,y+r()*1.52,z,4.2+r()*6,1.29+r()*2.52,4+r()*3)
    }
  }
  const clouds=cl.pack(new T.MeshBasicMaterial({fog:false,vertexColors:true}),false)
  const norms=clouds.geometry.attributes.normal
  const color=new Float32Array(norms.count*3)
  for(let i=0;i<norms.count;i++)new T.Color(norms.getY(i)<0?'#bce7ff':'#fff').toArray(color,i*3)
  clouds.geometry.setAttribute('color',new T.BufferAttribute(color,3))
  const balloon=pile()
  for(let i=0;i<7;i++){
    const w=[1.14,1.81,2.51,2.911,2.91,2.427,1.56][i]
    for(let j=-2;j<=2;j++)balloon.b(j%2?'#fff1c9':'#ff4c37',j*w*.2,1.09+i*.411,0,w*.201,.419,j===0?w:j%2?w*.88:w*.57)
  }
  for(let s of [-1,1])balloon.b('#875152',s*.371,.623,0,.058,.89,.056,-s*.207)
  balloon.b('#975238',0,0,0,.662,.525,.57);balloon.b('#ffb234',0,.255,0,.711,.135,.621)
  return {clouds,hills,balloon:balloon.pack(new T.MeshLambertMaterial({fog:false}),false)}
}
function arch(){
  const gate=pile()
  for(let s of [-1,1]){
    let x=2.414*s
    gate.b('#1b488f',x,.291,0,.707,.641,.827)
    gate.b('#f58616',x,2.26,0,.417,3.69,.375)
    gate.b('#ffcf16',x,2.26,.1,.341,3.74,.235)
    gate.b('#284887',x,3.9,0,.585,.305,.585)
    for(let j of [.644,.988,1.332,3.218,3.562])
      gate.b('#fffce6',x,j,0,.436,.171,.46)
    gate.b('#fb591d',x+s*.53,3.634,0,1.146,.494,.139)
    gate.b('#ff9a11',x+s*1.122,3.634,0,.169,.369,.139)
  }
  gate.b('#184590',0,4.363,0,5.63,.88,.557)
  gate.b('#ffb211',0,4.354,.295,5.493,.72,.127)
  for(let i=-7;i<=7;i++)for(let j of [-1,1])
    gate.b(i%2===0===(j===1)?'#fff':'#164378',i*.35,4.36+j*.156,.384,.351,.315,.076)
  gate.b('#173e7f',0,4.38,.47,.98,.98,.125,.785)
  gate.b('#ff9a14',0,4.38,.55,.82,.82,.125,.785)
  const body=gate.pack(new T.MeshLambertMaterial(),true)
  const badge=star()
  badge.position.set(0,4.38,.664)
  body.add(badge)
  return body
}
function star(){
  const shape=new T.Shape()
  for(let i=0;i<10;i++){
    let r=i%2?.235:.436, a=i*Math.PI/5
    shape[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:.1,bevelEnabled:true,bevelThickness:.046,bevelSize:.037,bevelSegments:2})
  return new T.Mesh(g,[new T.MeshBasicMaterial({color:'#ffef44'}),new T.MeshLambertMaterial({color:'#ffa713'})])
}

// Stationary exercise scenes use one batched voxel set each. Keep the
// centre clear for the player, with the landmark behind the interactive cue.
function stageSets(){
  const mat=new T.MeshLambertMaterial()
  const sets={}
  for(const key of ['squat','lean','knees','punch','turn','jack']){
    const prop=pile(),b=prop.b
    for(const side of [-1,1]){
      const x=side*2.74
      if(key==='squat'){
        b('#854222',x,1.89,0,.72,4.2,.67)
        b('#c47832',x-side*.19,1.91,.32,.18,4,.09)
        b('#ac561e',x*.77,3.44,0,1.88,.39,.53,-side*.58)
        for(let i=0;i<4;i++){
          b(i%2?'#238350':'#51bc30',side*(3.71-i),4.36+Math.sin(i)*.27,.12*(i%2),1.53,1.08,1.5)
          b('#91e445',side*(3.7-i),4.95+Math.sin(i)*.27,.06+.12*(i%2),1.27,.28,1.31)
        }
      }else if(key==='lean'){
        for(let i=0;i<4;i++){
          const h=[1.57,3.3,2.17,3.75][i]
          const xx=side*(2.24+.56*i)
          b('#352d83',xx,h/2,-i*.32,.81,h,1.18)
          b(i%2?'#624cdd':'#1294d4',xx,h/2,.62-i*.32,.68,h,.16)
          b(i%2?'#a6a4ff':'#70fff7',xx-side*.16,h/2,.72-i*.32,.16,h,.13)
          b('#98edff',xx,h,.62-i*.32,.48,.48,.17,.785)
          b('#6956bf',xx,.21,.95-i*.32,.92,.54,.64)
        }
      }else if(key==='punch'){
        for(let i=0;i<3;i++){
          const xx=x+side*(i*.8),y=2.3+(i%2)*1.03+.18*side
          b('#fafcff',xx,y*.5,0,.04,y,.04)
          for(let j=-1;j<=1;j++)b(['#ffaf19','#ab57e4','#27dfdc'][i],xx,y+j*.26,0,j===0?.84:.62,.28,.64)
          b('#fffcdc',xx-.13,y+.18,.33,.12,.19,.06)
        }
      }else if(key==='turn'){
        for(let j=0;j<5;j++){
          const xx=side*(3.15-.7*j)
          for(let i=0;i<5;i++)b(['#ee4365','#ffc630','#78d737','#24bfff','#9946e1'][i],xx,4.19-.34*(4-j)**1.35-i*.15,-1,.70,.155,.42)
        }
        b('#6dd434',x,.45,.1,1.55,1.3,1.4)
        for(let i=0;i<4;i++)b(i%2?'#ff9536':'#ff264e',x+side*(.47-i*.3),.6+i%2*.39,.86,.21,.24,.2)
      }else if(key==='jack'){
        for(let i=0;i<5;i++){
          b(i>2?'#e5fbff':'#3182b4',x+side*1.3,.42+i*.81,-1,4.62-.78*i,.85,3)
          b('#fff9ad',x+side*.19*i,1.26+i*.65,.82,.25,.25,.16,.78)
        }
      }
    }
    if(key==='knees'){
      b('#1eade0',0,.05,0,13,.22,5.2)
      for(let i=0;i<5;i++){
        const x=(i%2?1:-1)*.53,z=2-i
        b('#455473',x,.21,z,1.27,.35,.87)
        b('#aac3de',x,.4,z,1.11,.11,.76)
        b('#96faff',-2*x,.184,z,.73,.034,.14)
      }
    }
    sets[key]=prop.pack(mat,false)
    sets[key].visible=false
  }
  return sets
}

export class World{
  constructor(canvas){
    const tabletDisplay=devicePixelRatio>=1.5 && (
      (Math.min(window.screen.width,window.screen.height)===768&&Math.max(window.screen.width,window.screen.height)===1024) ||
      (Math.min(innerWidth,innerHeight)===768&&Math.max(innerWidth,innerHeight)<=1024))
    const touch=navigator.maxTouchPoints>0 || 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches || tabletDisplay
    const tablet=touch&&Math.max(window.screen.width,window.screen.height)<=1024&&Math.min(window.screen.width,window.screen.height)>=700
    this.light=tabletDisplay||tablet||(touch&&navigator.hardwareConcurrency<=2)
    this.maxPixels=this.light?990000:touch?1280000:2100000
    this.frameLimit=touch?30:50
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
    this.scene=new T.Scene()
    const scene=this.scene
    const sun=new T.DirectionalLight('#fff2d8',2.02)
    sun.position.set(-6,10,5);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.3,far:33})
    sun.shadow.mapSize.setScalar(this.light?512:1024);sun.shadow.normalBias=.024;sun.shadow.bias=-.00022
    sun.target.position.z=-1.5
    scene.add(new T.HemisphereLight('#fffaff','#ffdee8',2.13),sun,sun.target)
    const fill=new T.DirectionalLight(0xc6faff,.462);fill.position.set(3,3,-4);scene.add(fill)
    this.camera=new T.PerspectiveCamera(43,1,.15,116)
    this.items=trailItems();this.camera.add(this.items.group);scene.add(this.camera)
    this.runners=[0,1,2].map(createRunner)
    this.sets=stageSets()
    scene.add(...Object.values(this.sets))
    this.guide=createRunner(2)
    this.guide.root.traverse(node=>{node.castShadow=false;node.receiveShadow=false})
    this.guideGroup=new T.Group()
    this.guideGroup.add(this.guide.root)
    for(const [r,z,color] of [[1.99,-1.48,0xffffff],[1.89,-1.47,0x154783]]){
      const disk=new T.Mesh(new T.CircleGeometry(r,36),new T.MeshBasicMaterial({color,fog:false}))
      disk.position.set(0,1.48,z)
      this.guideGroup.add(disk)
    }
    this.camera.add(this.guideGroup)
    this.bend={value:0}
    this.terrain=new T.MeshLambertMaterial()
    this.terrain.customProgramCacheKey=()=>'groundBend'
    this.terrain.onBeforeCompile=shader=>{
      shader.uniforms.distanceAhead=this.bend
      shader.vertexShader='uniform float distanceAhead;\nfloat bend(float v){return 2.91*(1.-cos(v*.118))+1.52*pow(abs(sin(v*.142)),3.)*sign(sin(v*.142));}\n'+shader.vertexShader.replace('#include <project_vertex>',`
        float pos=-(instanceMatrix[3].z+modelMatrix[3].z);
        if (instanceMatrix[3].y < 0.075 || (instanceMatrix[3].y < 0.7 && instanceMatrix[2].z > 0.98)) pos -= transformed.z*instanceMatrix[2].z;
        vec3 offset=vec3(bend(pos+distanceAhead)-bend(distanceAhead),0.,0.);
        vec4 mvPosition=modelMatrix*instanceMatrix*vec4(transformed,1.);
        mvPosition.xyz+=offset;
        mvPosition=viewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;
      `).replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nworldPosition.xyz+=offset;')
    }
    this.depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
    this.depth.onBeforeCompile=shader=>{
      shader.uniforms.distanceAhead=this.bend
      shader.vertexShader='uniform float distanceAhead;\nfloat bend(float v){return 2.91*(1.-cos(v*.118))+1.52*pow(abs(sin(v*.142)),3.)*sign(sin(v*.142));}\n'+shader.vertexShader.replace('#include <project_vertex>',`
        float pos=-(instanceMatrix[3].z+modelMatrix[3].z);
        if (instanceMatrix[3].y < 0.075 || (instanceMatrix[3].y < 0.7 && instanceMatrix[2].z > 0.98)) pos -= transformed.z*instanceMatrix[2].z;
        vec4 mvPosition=modelMatrix*instanceMatrix*vec4(transformed,1.);
        mvPosition.x+=bend(pos+distanceAhead)-bend(distanceAhead);
        mvPosition=viewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;
      `)
    }
    this.gate=arch();scene.add(this.gate)
    this.stars=Array.from({length:6},()=>star());scene.add(...this.stars)
    this.sparks=pile()
    for(let i=0;i<25;i++)this.sparks.b(['#fff','#ffab23','#fff342'][i%3],0,0,0,.05,.05,.05)
    this.burst=this.sparks.pack(new T.MeshBasicMaterial(),false);scene.add(this.burst)
    this.switch(0,0)
  }
  switch(map,character){
    if(this.hero)this.scene.remove(this.hero.root)
    this.hero=this.runners[character];this.scene.add(this.hero.root)
    if(map===this.id)return
    this.id=map
    if(this.chunks){
      for(let m of [...this.chunks,...Object.values(this.sky)]){
        this.scene.remove(m);m.dispose();m.geometry.dispose()
        if(m.material!==this.terrain)m.material.dispose()
      }
    }
    const cols=seasons[map]
    this.renderer.domElement.style.background='linear-gradient('+cols[0]+','+cols[1]+' 39%,'+cols[2]+' 51%)'
    this.scene.fog=new T.FogExp2(cols[2],.0159)
    this.chunks=Array.from({length:7},(_,i)=>{
      const m=scenery(map,i,this.terrain);m.customDepthMaterial=this.depth;return m
    })
    this.sky=horizon(map)
    this.scene.add(...this.chunks,...Object.values(this.sky))
  }
  resize(w,h){
    this.camera.aspect=w/h
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(this.maxPixels/(w*h))))
    this.renderer.setSize(w,h,false)
  }
  instruct(t,key,aspect){
    const group=this.guideGroup,c=this.camera,guide=this.guide
    group.visible=!!key
    if(!key)return
    const depth=.66,h=2*depth*Math.tan(c.fov*Math.PI/360)
    const diameter=Math.min(.192,aspect*.208)
    const size=h*diameter/4.23
    const x=aspect<.9?.87:.88,y=aspect<.9?.217:.36
    group.position.set((x-.5)*h*aspect,(.5-y)*h-1.48*size,-depth)
    group.scale.setScalar(size)
    // Correct for perspective at the edge of the screen.
    guide.root.position.set(0,0,0)
    const run=key==='run'||key==='walk'
    guide.pose(t*(key==='walk'?4.5:8),run?2:0,false,false,run?null:guidePose(key,t),true)
    guide.root.position.x-=.56*aspect
    guide.root.position.y-=.16
    guide.root.rotation.y=-.21
  }
  draw(t,state,picture=false){
    const {camera:c,hero,sky,renderer}=this
    const {distance:d,speed,menu,reduced,phase}=state
    const aspect=c.aspect,mobile=aspect<.82,short=innerHeight<490&&aspect>1
    this.bend.value=d
    // Keep framing stable across changes of pace, especially in portrait.
    c.fov=menu?43:53
    const z=menu?8.65:9.45
    c.position.set(0,menu?2.015:4.27,z)
    const top=menu?(short?.497:mobile?.471:.495):.655
    c.rotation.set(-Math.atan((c.position.y-1.43)/z)+(top-.5)*2*Math.tan(T.MathUtils.degToRad(c.fov/2)),0,0)
    if(!menu)c.rotation.y=-Math.atan((path(d+9)-path(d))*.035)
    c.position.x=menu?0:Math.tan(c.rotation.y)*z
    c.updateProjectionMatrix()
    this.instruct(t,menu||picture?null:state.coach,aspect)
    hero.root.visible=!picture
    hero.root.scale.setScalar(menu?(mobile?Math.min(.735,aspect*1.59):short?.835:.84):1)
    hero.root.position.y=menu?(mobile?.57:short?.22:.36):0
    const practice=state.trial&&state.workout&&!state.workout.running
    hero.pose(menu?t:phase,state.gap&&state.rig?1:speed,menu,reduced,practice?guidePose(state.workout.key,t):state.rig,state.front)
    if(!menu&&!state.rig&&!state.front)hero.root.rotation.y-=Math.atan((path(d+2)-path(d))*.4)
    this.chunks.forEach((m,i)=>{
      m.position.z=d-i*12-Math.floor((d-i*12+70)/84)*84
      m.castShadow=m.position.z>=-20
      m.visible=m.position.z<12
    })
    sky.balloon.scale.setScalar(mobile?.47:.76);sky.balloon.position.set(-Math.min(15.8,aspect*(mobile?8.63:7.76)),(mobile?3.21:5.33)+Math.sin(t*.73)*.281,-21)
    sky.clouds.position.x=Math.sin(t*.034)*4
    const stage=menu||picture?null:state.workout?.key
    const stationary=stage&&stage!=='run'&&stage!=='walk'
    for(const [key,mesh] of Object.entries(this.sets)){
      mesh.visible=stationary&&(stage==='step'?'knees':stage==='reach'?'jack':stage)===key
      if(mesh.visible)mesh.position.set(-c.position.x*.38,0,-3.6)
    }
    this.stars.forEach((s,i)=>{
      let dist=7+7*i-d%7
      s.visible=!menu&&!picture&&!stationary
      s.position.set(path(d+dist)-path(d),1.185+.161*Math.sin(t*4+i),-dist)
      s.rotation.y=.968*Math.sin(t*2.727-i*.17);s.rotation.z=Math.sin(t*3.01)*.142
    })
    const toGate=70-d%70
    this.gate.visible=!menu&&!stationary&&toGate<62
    this.gate.position.set(path(d+toGate)-path(d),0,-toGate)
    const q=state.spark||0
    this.burst.visible=q>0&&!menu
    if(this.burst.visible){
      const ob=new T.Object3D()
      for(let i=0;i<25;i++){
        const a=i*7.143
        ob.position.set(Math.cos(a)*(1-q)*2.3,1.446+(1-q)*(1.5+Math.sin(a)*1.93),Math.sin(i)*(1-q)*1.77)
        ob.scale.setScalar(.11*q);ob.rotation.set(a,t*3,a+t*7.1);ob.updateMatrix()
        this.burst.setMatrixAt(i,ob.matrix)
      }
      this.burst.instanceMatrix.needsUpdate=true
    }
    const item=state.cue||state.item,items=this.items
    items.group.visible=!!item&&!item.hit&&!menu&&!picture
    if(items.group.visible){
      for(const key in items.models)items.models[key].visible=key===item.kind
      const depth=.96+.79*(1-item.approach)
      const height=depth*2*Math.tan(c.fov*Math.PI/360)
      items.group.position.set((item.x-.5)*height*aspect,(.5-item.y)*height,-depth)
      items.group.scale.setScalar(height*item.scale*(item.kind==='medal'?.89:item.kind==='gem'?.49:.43))
      if(state.cue&&!reduced){
        items.group.position.y+=Math.sin(t*3.9)*height*.012
        if(item.kind==='log'&&state.workout.detector.phase==='return')items.group.position.y+=height*.044
      }
      items.group.rotation.set(.11,-Math.atan2(items.group.position.x,depth)+Math.sin(t*3)*.21,Math.sin(t*4)*.09)
    }
    renderer.render(this.scene,c)
  }
}
