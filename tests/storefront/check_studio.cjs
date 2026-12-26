// Verify the whole storefront, including offline and duplicate URL fallbacks.
const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'../..'));
global.window={};
require('../../js/products.js');
require('../../js/fotos-estudio.js');
require('../../js/fotos-documentos.js');
const sources=require('../../tools/studio/sources.json');
const expected=new Map(sources.map(r=>[r.code,r]));
const doc=window.TorqueDocumentos;
const checked=new Set();
for(const p of window.TORQUE_PUBLIC.products){
  const item=expected.get(p.codigo);
  assert(item,p.codigo);
  const prefix='assets/studio/'+item.sha256.slice(0,14);
  for(const u of new Set([p.imagem,item.url])){
    const resolved=doc.source(u,p.codigo);
    assert.equal(doc.base(resolved),prefix,p.codigo);
    const webp=resolved.replace(/^(assets\/products\/.+)\.png$/,'$1.webp');
    assert.equal(doc.base(webp),prefix,p.codigo);
    if(!resolved.startsWith('https://'))assert(fs.existsSync(resolved),resolved);
  }
  assert.equal(doc.source('nova.jpg',p.codigo),'nova.jpg');
  if(checked.has(prefix))continue;
  checked.add(prefix);
  for(const size of [360,720,'hd']){
    const file=prefix+'-'+size+'.webp', buf=fs.readFileSync(file);
    assert.equal(buf.toString('ascii',8,16),'WEBPVP8 ',file);
    const w=buf.readUInt16LE(26)&16383,h=buf.readUInt16LE(28)&16383;
    assert(w===h && (size==='hd'?w>=720:w===size),file);
  }
}
console.log('PASS studio',window.TORQUE_PUBLIC.products.length,'products,',checked.size,'sets.');
