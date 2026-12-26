// Compile the public lookup without prices, supplier lists or admin data.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve(__dirname,'../../js/fotos-estudio.js');
const products=require('./sources.json');
const sources={},map={},ambiguous=new Set(),codes=new Set();
for(const {code,url,local,file,sha256} of products){
  if(!code || codes.has(code)|| !/^[a-f0-9]{64}$/.test(sha256))throw Error('Verifique '+code);
  codes.add(code);
  const prefix='assets/studio/'+sha256.slice(0,14);
  if(file!==url)sources[code]={url,file};
  for(const key of new Set([file,url,local,local?.replace(/\.png$/i,'.webp')].filter(Boolean))){
    if(map[key] && map[key]!==prefix)ambiguous.add(key);
    map[key]=prefix;
  }
}
// Where multiple models shared one stale thumbnail, resolve only by model + URL.
for(const key of ambiguous) delete map[key];
fs.writeFileSync(out,'// Gerado por tools/studio/manifest.cjs\nwindow.TORQUE_SOURCE='+JSON.stringify(sources)+';\nwindow.TORQUE_STUDIO='+JSON.stringify(map)+';\n');
console.log(codes.size+' produtos, '+Object.keys(sources).length+' fontes recuperadas, '+new Set(Object.values(map)).size+' imagens.');
