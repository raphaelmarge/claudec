// Run at build time. No credentials, database changes or runtime image manipulation.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const exec=require('node:util').promisify(require('node:child_process').execFile);
const rows=require('./sources.json'),settings=require('./settings.json');
const root=path.resolve(__dirname,'../..');
process.chdir(__dirname);
const args=process.argv.slice(2), apply=args.includes('--apply'), ids=new Set(args.filter(v=>v!=='--apply'));
const targets=rows.filter(p=>!ids.size||ids.has(p.code));
if(!targets.length || ids.size && targets.length!==ids.size)throw Error('Código ausente ou duplicado.');
const queue=[...new Map(targets.map(x=>[x.sha256,x])).values()];
const dir='.work/render';
fs.mkdirSync(dir,{recursive:true});
const digest=filename=>crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
const check=async p=>{
  const {file,sha256:hash,code}=p;
  if(!/^[a-zA-Z0-9_-]+$/.test(code)|| !/^[a-f0-9]{64}$/.test(hash))throw Error(code);
  let source=path.join(root,file);
  if(file.startsWith('https://')){
    if(!/^https:\/\/uqwbywzuqooqzmiklqct\.supabase\.co\/storage\/v1\/object\/public\/produtos\/p\/[\w.-]+$/.test(file))throw Error('URL não prevista em '+code);
    source='.work/'+hash+'.img';
    if(!fs.existsSync(source)){
      await exec('curl',['-fsS','--retry','3','--max-time','75','-o',source+'.part',file]);
      if(digest(source+'.part')!==hash) throw Error('Fonte remota mudou em '+code);
      fs.renameSync(source+'.part',source);
    }
  }else if(!/^assets\/(products|studio\/source)\/[A-Za-z0-9_-]+\.(jpe?g|png|webp)$/i.test(file))throw Error('Arquivo inválido em '+code);
  if(digest(source)!==hash)throw Error('Conferir fonte de '+code);
  const sr='.work/'+hash+'.png', dst=dir+'/'+hash.slice(0,14);
  if(!fs.existsSync(sr))await exec('.work/superres',[source,sr,'.work']);
  const params=settings[code] || [249,.867];
  const mask='masks/'+code+'.txt';
  const options=fs.existsSync(mask)?[params[0],params[1]||.867,params[2]||0,params[3]||0,params[4]??100000,params[5]??100000,mask]:params;
  await exec('.work/compose',[source,fs.existsSync(sr)?sr:source,'plate.png',dst,...options]);
  const m=JSON.parse(fs.readFileSync(dst+'.json'));
  console.log(code, m.output, m.subject, (m.subject<312?'rever definição':''), (m.edge?'conferir bordas':''),(m.area>.82?'conferir fundo':''));
};
async function run(){
  while(queue.length)await check(queue.shift());
}
Promise.all(Array.from({length:Math.min(6,Number(process.env.JOBS)||3)},run)).then(()=>{
  if(!apply)return;
  const studio=path.join(root,'assets/studio');
  fs.mkdirSync(studio,{recursive:true});
  for(const p of targets)for(const s of ['360','720','hd']){
    const name=p.sha256.slice(0,14)+'-'+s+'.webp';
    fs.copyFileSync(dir+'/'+name,path.join(studio,name));
  }
  for(const p of rows)for(const s of ['360','720','hd']){
    if(!fs.existsSync(path.join(studio,p.sha256.slice(0,14)+'-'+s+'.webp')))throw Error('Faltando arquivo '+p.code);
  }
  require('./manifest.cjs');
}).catch(e=>{console.error(e);process.exitCode=1;});
