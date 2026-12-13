import fs from 'node:fs'
import {combine} from './combine.mjs'
const read=p=>fs.readFileSync(p,'utf8'),base=p=>fs.readFileSync(p).toString('base64')
let fonts=''
for(let [family,folder,face,weights] of [['Nunito','@fontsource-variable/nunito','nunito-latin-wght',[0]],['Kanit','@fontsource/kanit','kanit-thai',[400,500,600,700,800]]]){
 for(let weight of weights){
   const file='node_modules/'+folder+'/files/'+face+(weight?'-'+weight:'')+'-normal.woff2'
   fonts+='@font-face{font-family:'+family+';font-weight:'+(weight||'200 1000')+';font-display:swap;src:url(data:font/woff2;base64,'+base(file)+') format("woff2")}\n'
 }
}
const thumbs=[0,1,2].map(n=>'data:image/jpeg;base64,'+base('art/'+n+'.jpg'))
const licenses=['three','@fontsource/kanit','@fontsource-variable/nunito'].map(x=>read('node_modules/'+x+'/LICENSE')).join('\n')
const js=combine(['hero','world','tracker','motion','workout','run','music','language','coach','main']).replace('/*THUMBNAILS*/[]',()=>JSON.stringify(thumbs))
const html=read('src/page.html').replace('TOUCH_ICON',base('art/touch.png')).replace('/*THEME*/',()=>fonts+read('src/game.css')).replace('/*PLAY*/',()=>js.replace(/<\/script/gi,'<\\/script')).replace('</body>',()=>'<template id="licenses">'+licenses.replace(/</g,'&lt;')+'</template></body>')
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
console.log('index.html',Buffer.byteLength(html))

// Model and runtime are served from this site. Do not depend on a CDN at play time.
const mp='node_modules/@mediapipe/tasks-vision/'
fs.mkdirSync('docs/pose/wasm',{recursive:true})
// The pinned release starts a periodic metrics uploader, even in offline games.
// Remove the uploader itself and fail closed if its implementation changes.
const bundle=read(mp+'vision_bundle.js')
const from=bundle.indexOf('yh=class{constructor(t){this.i=[],this.u=new hh')
const to=bundle.indexOf(';class Eh{',from)
if(from<0||to<=from||!bundle.slice(from,to).includes('odml.pa.googleapis.com/v1/log'))throw Error('Review MediaPipe logging before updating the bundle')
const local='/* Modified by Hop Run: removed telemetry and enabled parallel pose asset loading. */\n'+
  bundle.slice(0,from)+'yh=class{constructor(){this.error=true;this.i=[]}close(){}flush(){}}'+bundle.slice(to)
if(local.includes('odml.pa.googleapis.com'))throw Error('Unexpected metrics URL')
// Let the existing file-loading path consume a request started alongside
// WebAssembly. Keep its filesystem handoff instead of embedding the model
// bytes in the graph config on memory-constrained devices.
const modelFetch='if(e.modelAssetPath)return fetch(e.modelAssetPath.toString()).then('
if(local.split(modelFetch).length!==2)throw Error('Review MediaPipe model loading before updating the bundle')
const parallel=local.replace(modelFetch,'if(e.modelAssetPath)return (e.modelAssetResponse??fetch(e.modelAssetPath.toString())).then(')
fs.writeFileSync('docs/pose/vision_bundle.js',parallel)
for(const file of ['LICENSE','NOTICE','wasm/vision_wasm_internal.js','wasm/vision_wasm_internal.wasm']){
  fs.copyFileSync(mp+file,'docs/pose/'+file)
}
fs.copyFileSync('art/pose/pose_landmarker_lite.task','docs/pose/pose_landmarker_lite.task')
