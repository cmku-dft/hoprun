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
  const paws=[],boots=[],ears=[],eyes=[],elbows=[],hands=[],knees=[],feet=[]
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
    const lower=joint(arm,0,-.207,0),hand=joint(lower,0,-.244,0)
    const shin=joint(leg,0,-.298,0),foot=joint(shin,0,-.131,0)
    elbows.push(lower);hands.push(hand);knees.push(shin);feet.push(foot)
    box(lower,panda?D:F,0,-.118,0,.249,.305,.303,.037)
    box(hand,fox?D:panda?D:F,0,-.056,0,.284,.225,.29,.049)
    box(hand,fox?'#71302c':panda?'#415272':'#ffd5c9',-s*.108,-.039,.112,.112,.148,.115,.027)
    box(leg,'#27355d',0,-.126,0,.33,.342,.405,.044)
    box(shin,panda?D:F,0,-.03,0,.245,.191,.264)
    box(shin,cream,0,-.087,0,.263,.095,.303)
    box(foot,fox?'#fc4026':bunny?'#ae51df':'#ff8c19',0,-.036,.067,.34,.192,.531,.042)
    box(foot,sole,0,-.126,.066,.364,.104,.553,.026)
    box(foot,'#252545',0,-.184,.066,.339,.029,.497,.014)
    box(foot,sole,0,-.026,.259,.347,.143,.188,.036)
    box(foot,gold,s*.169,-.021,-.019,.013,.05,.144,.008,0,.52)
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
    m.castShadow=true;m.receiveShadow=true;q.add(m);q.userData.shape=m
    gs.forEach(g=>g.dispose())
  }
  
  // Aiming a child bone is done in its parent's local coordinates. Full limb
  // lengths stay fixed even when a wrist moves closer to the camera.
  const down=new T.Vector3(0,-1,0),ahead=new T.Vector3(0,0,1)
  const axis=new T.Vector3(),target=new T.Quaternion(),inv=new T.Quaternion()
  const legEnd=new T.Vector3()
  const q=new T.Quaternion(),q2=new T.Quaternion()
  let mirrored=null,previous=0,vertical=0,slide=0,gait=0
  function follow(rig,front,phase,speed){
    const now=performance.now()
    const dt=Math.min(120,now-previous)
    const alpha=mirrored!==front?1:1-Math.exp(-dt/59)
    // Blend the rhythmic gait with the tracked pose. A two-arm action
    // takes control immediately, a single reach frees only that limb.
    gait=rig.spread?0:T.MathUtils.lerp(gait,speed>0?1:0,1-Math.exp(-dt/115))
    const smooth=mirrored!==front?1:1-Math.exp(-dt/(85+gait*96))
    mirrored=front;previous=now
    const blend=(a,b)=>a+(b-a)*smooth
    const mix=(a,b)=>a+(b-a)*gait
    const swing=Math.sin(phase)
    const drive=(value,cycle,weight)=>value?cycle.map((n,j)=>T.MathUtils.lerp(value[j],n,weight)):cycle
    const m=front?1:-1
    root.rotation.y=front?0:Math.PI
    spine.position.y=.778
    spine.rotation.set(
      blend(spine.rotation.x,mix(rig.bend,.115+rig.bend*.18)),
      blend(spine.rotation.y,mix(-rig.twist*m,-rig.twist*m*.2-.116*swing)),
      blend(spine.rotation.z,mix(rig.lean*m,rig.lean*m*.22)))
    head.rotation.set(-spine.rotation.x*.59,blend(head.rotation.y,rig.turn*m*mix(.88,.28)),blend(head.rotation.z,rig.roll*m*mix(1,.17)-spine.rotation.z*.68))
    function orient(bone,value,parent,ref=down){
      if(value)axis.set(value[0]*m,value[1],value[2]).normalize()
      else axis.copy(ref)
      if(parent)axis.applyQuaternion(inv.copy(parent).invert())
      target.setFromUnitVectors(ref,axis)
      bone.quaternion.slerp(target,alpha)
    }
    let clearance=.06
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const index=front?i:1-i
      const l=rig.limb[index],upper=paws[i],lower=elbows[i],leg=boots[i]
      const stride=side*swing
      const pump=rig.reach[index]||l.arm?.[1]>-.20?0:gait*.88
      const a=drive(l.arm,[side*m*.16,-.68,-.69*stride*gait],pump)
      // Keep the raised paws beside the oversized voxel head.
      if(a[1]>-.07)a[0]=side*m*Math.max(.42,Math.abs(a[0]))
      else if(a[0]*side*m<.035)a[0]=side*m*.035
      const raised=T.MathUtils.clamp((a[1]+.2)*2.3,0,1)
      upper.position.set(side*(.51+.084*raised),.553+.077*raised,.035)
      upper.scale.setScalar(1.085)
      upper.userData.shape.scale.y=1.46+raised*.77
      lower.position.y=-.299-raised*.167
      lower.userData.shape.scale.y=1.31+raised*.48
      hands[i].position.y=-.32-raised*.127
      orient(upper,a,spine.quaternion)
      q.multiplyQuaternions(spine.quaternion,upper.quaternion)
      const low=drive(l.elbow,gait>.1?[side*m*.04,-.13-.43*stride,.63-.21*stride]:a.slice(),pump)
      if(a[1]>0&&low[1]>0)low[0]=side*m*Math.max(.059,side*m*low[0])
      orient(lower,low,q)
      q2.multiplyQuaternions(q,lower.quaternion)
      const palm=drive(l.palm,low.slice(),pump)
      if(a[1]>0&&low[1]>0)palm[0]=side*m*Math.max(-.027,side*m*palm[0])
      orient(hands[i],palm,q2)
      leg.position.set(side*.207,.695,0)
      leg.scale.setScalar(1.15)
      const step=rig.kneeUp[index]?0:rig.autoStride?gait:gait*.81
      const thigh=drive(l.thigh,[0,-.76,(.18+.72*stride)*gait],step)
      const shin=drive(l.shin,[0,-.8,(-.38+.55*stride-.23*Math.cos(phase)*side)*gait],step)
      orient(leg,thigh,null)
      orient(knees[i],shin,leg.quaternion)
      q.multiplyQuaternions(leg.quaternion,knees[i].quaternion)
      orient(feet[i],drive(l.foot,[0,-.23*Math.max(0,-stride)*gait,1],step),q,ahead)
      legEnd.set(0,-.298,0).applyQuaternion(leg.quaternion)
      let y=legEnd.y
      legEnd.set(0,-.131,0).applyQuaternion(q)
      y+=legEnd.y
      q2.multiplyQuaternions(q,feet[i].quaternion)
      legEnd.set(0,-.19,.065).applyQuaternion(q2)
      clearance=Math.max(clearance,-1.15*(y+legEnd.y))
      ears[i].rotation.z=-side*.21
      eyes[i].scale.y=1
    }
    const yTarget=T.MathUtils.clamp(clearance-.695,rig.sitting?-.39:-.145,.16)+mix(rig.lift,0)
    vertical=T.MathUtils.lerp(vertical,yTarget,alpha)
    slide=blend(slide,rig.center*mix(.41,.23))
    root.position.y+=Math.max(clearance-.695,vertical)+.074*swing*swing*gait
    root.position.x=slide
    tail.rotation.x=.04;tail.rotation.y=(front?-.82:.93)+.13*swing*gait
  }

  function pose(t,speed,menu,reduced,rig=null,front=false){
    if(rig&&!menu){follow(rig,front,t,speed);return}
    mirrored=null;vertical=0;slide=0;gait=0
    root.position.x=0;spine.rotation.z=0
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
    root.rotation.y=menu?-.426:front?0:Math.PI
    for(let i=0;i<2;i++){
      let s=i?1:-1
      paws[i].scale.setScalar(1);boots[i].scale.setScalar(1)
      paws[i].position.set(.484*s,.467,0)
      paws[i].userData.shape.scale.y=1;elbows[i].userData.shape.scale.y=1
      elbows[i].position.y=-.207;hands[i].position.y=-.244
      paws[i].rotation.set(0,0,0);boots[i].rotation.set(0,0,0)
      elbows[i].rotation.set(-.53,0,0);hands[i].rotation.set(-.125,0,0)
      knees[i].rotation.set(0,0,0);feet[i].rotation.set(0,0,0)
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
