import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const fur = ['#ff8120','#fff7ed','#fff8eb']
const accent = ['#1676f8','#e94879','#04ae90']
const dark = ['#492336','#bf2458','#273049']
const cream='#fff8dc', soot='#251933', gold='#ffca12', sole='#fbfcff'
export const animals=['ฟ็อกซี่','โมจิ','เปาเปา']

// Each joint uses one merged mesh, including the coloured insets and patches.
export function createRunner(id){
  const root=new T.Group(), parts=new Map()
  const fox=id===0,bunny=id===1,panda=id===2,F=fur[id],A=accent[id],D=dark[id]
  const joint=(p,x=0,y=0,z=0)=>{
    const q=new T.Group();p.add(q);q.position.set(x,y,z);parts.set(q,[]);return q
  }
  function box(p,c,x,y,z,w,h,d,r=.022,rz=0,rx=0,ry=0){
    // Normalise first so edge normals are correct even on narrow insets.
    const g=new RoundedBoxGeometry(1,1,1,1,Math.min(.22,r/Math.max(w,h,d)))
    g.scale(w,h,d)
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z)
    let rgb=new T.Color(c),v=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<v.length;i+=3)rgb.toArray(v,i)
    g.setAttribute('color',new T.BufferAttribute(v,3));parts.get(p).push(g)
  }
  const spine=joint(root,0,.73),head=joint(spine,0,.712,.021)
  const paws=[],boots=[],ears=[],eyes=[]
  box(spine,'#242a55',0,.024,0,.72,.31,.49,.06)
  box(spine,A,0,.363,0,.8,.675,.55,.071)
  box(spine,'#fffbee',0,.104,0,.81,.079,.551,.02)
  box(spine,gold,0,.678,0,.871,.193,.664,.044)
  box(spine,'#f99622',0,.59,-.25,.72,.16,.3,.045)
  // Lightning insignia and a tiny neckerchief
  for(let side of [-1,1]){
    let z=.284*side
    box(spine,cream,-.023,.424,z,.107,.18,.022,.004,-.47)
    box(spine,cream,0,.362,z,.197,.068,.024,.004)
    box(spine,cream,.027,.3,z,.101,.169,.022,.004,-.47)
  }
  box(spine,gold,.326,.596,-.42,.19,.451,.085,.02,.36,.92)
  box(head,F,0,.448,0,1.38,1.014,1.055,.099)
  if(fox){
    box(head,'#ffa22c',0,.777,.527,.233,.16,.013,.004)
    box(head,'#ff9b27',-.193,.845,.521,.153,.128,.016,.004)
    box(head,'#ff9b27',.19,.811,.521,.12,.096,.016,.004)
  }
  box(head,cream,0,.089,.103,1.415,.321,.93,.066)
  box(head,cream,0,.192,.592,.513,.263,.214,.054)
  box(head,soot,0,.317,.719,bunny?.128:.211,.118,.105,.028)
  box(head,bunny?'#f16a83':'#634353',-.021,.343,.775,.068,.026,.011,.007)
  box(head,soot,0,.137,.713,.188,.113,.026,.016)
  box(head,'#ff7469',0,.104,.729,.132,.054,.012,.014)
  for(let s of [-1,1]){
    box(head,cream,.566*s,.225,.364,.37,.236,.382,.041)
    box(head,'#ff8b78',.526*s,.29,.578,.166,.073,.036,.012)
    if(panda)box(head,D,.334*s,.49,.534,.392,.375,.057,.099,-s*.22)
    const eye=joint(head,.327*s,.49,.592);eyes.push(eye)
    box(eye,panda?'#110e27':'#492939',0,0,-.028,.196,.268,.057,.032)
    box(eye,'#1e162e',0,.024,0,.19,.215,.029,.024)
    box(eye,'#fff',-.03,.064,.021,.074,.078,.013,.012)
    box(eye,'#ffdeab',.035,-.067,.022,.036,.037,.01,.009)
    if(!panda)box(head,fox?'#752c1c':'#97677c',.34*s,.699,.541,.156,.047,.071,.012,-s*.083)
    const ear=joint(head,.471*s,.852,-.08);ears.push(ear)
    if(fox){
      box(ear,D,0,.212,0,.43,.434,.359,.029)
      box(ear,F,0,.129,.024,.467,.326,.383,.031)
      box(ear,D,0,.463,0,.28,.186,.279,.024)
      box(ear,'#ffac81',0,.156,.224,.207,.269,.036,.012)
      box(ear,'#ffcc99',0,.093,.241,.114,.113,.007,.005)
    }else if(bunny){
      box(ear,F,0,.327,0,.32,.81,.349,.086)
      box(ear,'#ff99ab',0,.362,.17,.16,.555,.044,.05)
    }else box(ear,D,0,.151,0,.48,.476,.425,.125)
    let arm=joint(spine,.484*s,.467,0),leg=joint(root,.213*s,.65,0)
    paws.push(arm);boots.push(leg)
    box(arm,A,0,-.04,0,.28,.307,.397,.046)
    box(arm,gold,0,-.153,.013,.286,.079,.404)
    box(arm,panda?D:F,0,-.306,.044,.265,.277,.335,.023,.0,-.23)
    box(arm,fox?D:panda?D:F,0,-.425,.162,.287,.276,.322,.049,0,-.54)
    box(leg,'#27355d',0,-.118,0,.33,.34,.447,.044)
    box(leg,panda?D:F,0,-.305,0,.245,.191,.279)
    box(leg,cream,0,-.365,0,.263,.095,.303)
    box(leg,fox?'#fc4026':bunny?'#ae51df':'#ff8c19',0,-.465,.067,.34,.192,.531,.042)
    box(leg,sole,0,-.555,.066,.364,.104,.553,.026)
    box(leg,'#252545',0,-.613,.066,.339,.029,.497,.014)
    box(leg,sole,0,-.455,.259,.347,.143,.188,.036)
    box(leg,gold,s*.169,-.45,-.019,.013,.05,.144,.008,0,.52)
  }
  let tail=joint(spine,0,.06,-.213)
  if(fox){
    box(tail,'#ef591d',0,0,-.26,.351,.367,.489)
    box(tail,F,0,.122,-.645,.446,.477,.639,.044,0,.39)
    box(tail,cream,0,.368,-1.045,.403,.436,.349,.038,0,.64)
    box(tail,cream,0,.503,-1.201,.27,.294,.227,.018,0,.56)
  } else box(tail,panda?D:cream,0,0,-.14,.345,.33,.327,.081)
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  for(let [q,gs] of parts){
    if(!gs.length)continue
    const m=new T.Mesh(mergeGeometries(gs),mat)
    m.castShadow=true;m.receiveShadow=true;q.add(m)
    gs.forEach(g=>g.dispose())
  }
  
  function pose(t,speed,menu,reduced){
    const breath=Math.sin(t*3.45),idle=menu&&!reduced?breath:0
    const moving=menu?.82:Math.min(1,speed*.48)
    
    let stride=menu?-.955+idle*.052:Math.sin(t)
    const a=stride*moving
    let shift=menu?.066+idle*.048:Math.abs(stride)*.155*moving
    spine.position.y=.733+breath*.014+shift
    spine.rotation.x=.136*moving
    spine.rotation.y=-a*.115
    head.rotation.x=-.177*moving+idle*.026
    head.rotation.y=menu?.211+idle*.031:a*.122
    head.rotation.z=menu?.055+idle*.021:a*.03
    root.rotation.y=menu?-.426:Math.PI
    for(let i=0;i<2;i++){
      let s=i?1:-1
      paws[i].rotation.x=s*a*1.173-.213
      paws[i].rotation.z=s*(.166+.297*moving)
      boots[i].rotation.x=-s*a*1.125+.084*moving
      boots[i].position.y=.65+shift
      ears[i].rotation.z=-s*(.201+idle*.036)
      eyes[i].scale.y=menu&&!reduced&&t%4.9>4.771?.09:1
    }
    tail.rotation.y=menu?-.886+idle*.11:Math.sin(t)*.267
    tail.rotation.x=.133+idle*.1+Math.abs(a)*.072
  }
  return {root,pose}
}
