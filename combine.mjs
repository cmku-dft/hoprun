import fs from "node:fs"
const read=f=>fs.readFileSync(f,'utf8')
export function combine(files){
 let engine='const T=(()=>{const exports={};\n'+read('node_modules/three/build/three.cjs')+'\nreturn exports;})();\n'
 for(let [path,name] of [['geometries/RoundedBoxGeometry','RoundedBoxGeometry'],['utils/BufferGeometryUtils','mergeGeometries']]){
   const addon=read('node_modules/three/examples/jsm/'+path+'.js').replace(/import\s*{([^}]+)} from 'three';/,'const {$1}=T;').replace(/export\s*{[^}]*}\s*;/g,'')
   engine+='const '+name+'=(()=>{\n'+addon+'\nreturn '+name+'})();\n'
 }
 let code=files.map(file=>read('src/'+file+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
 return "(()=>{'use strict';\n"+engine+code+'\n})();'
}
