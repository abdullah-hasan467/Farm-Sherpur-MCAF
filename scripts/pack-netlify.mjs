// npm run pack  →  builds the site, bundles the Express API into ONE self-contained function file and writes
// mahbuba-farm-netlify.zip — drag that zip onto Netlify (Deploys → "drag and drop"). No build step or variables needed on Netlify.
import {build} from 'esbuild';import {execSync} from 'node:child_process';import fs from 'node:fs';import AdmZip from 'adm-zip';
const out='deploy';fs.rmSync(out,{recursive:true,force:true});
execSync('npm run build',{stdio:'inherit'});fs.cpSync('dist',out,{recursive:true});
await build({entryPoints:['netlify/functions/api.js'],bundle:true,platform:'node',format:'cjs',target:'node18',outfile:out+'/netlify/functions/api.js',define:{__DEPLOYED_AT__:JSON.stringify(new Date().toISOString())},logLevel:'warning',legalComments:'none'});
fs.writeFileSync(out+'/netlify/functions/package.json','{"type":"commonjs"}\n');
fs.writeFileSync(out+'/netlify.toml','[functions]\n  directory = "netlify/functions"\n');
fs.writeFileSync(out+'/_redirects','/api/*  /.netlify/functions/api/:splat  200\n');
const z=new AdmZip();z.addLocalFolder(out);z.writeZip('mahbuba-farm-netlify.zip');
console.log('\n✔ Created mahbuba-farm-netlify.zip  ('+(fs.statSync('mahbuba-farm-netlify.zip').size/1048576).toFixed(1)+' MB) — drag it onto Netlify.');
