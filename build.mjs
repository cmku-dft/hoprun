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
const js=combine(['hero','world','motion','run','main']).replace('/*THUMBNAILS*/',()=>JSON.stringify(thumbs))
const html=read('src/page.html').replace('TOUCH_ICON',base('art/touch.png')).replace('/*THEME*/',()=>fonts+read('src/game.css')).replace('/*PLAY*/',()=>js.replace(/<\/script/gi,'<\\/script')).replace('</body>',()=>'<template id="licenses">'+licenses.replace(/</g,'&lt;')+'</template></body>')
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
console.log('index.html',Buffer.byteLength(html))
