// Static "vault": the database is AES-256-GCM encrypted into vault.json. Each team member gets the data key wrapped with a key derived
// from their password (PBKDF2 hash h). Only someone who knows the password can unlock it — no server, no environment variables.
import crypto from 'node:crypto';
const enc=(key,buf)=>{const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);return{iv:iv.toString('base64'),ct:Buffer.concat([c.update(buf),c.final(),c.getAuthTag()]).toString('base64')}};
export function makeVault(farm,team){
 let snap={tables:farm.tables,lists:farm.lists||[],settings:farm.settings||{}};
 if(JSON.stringify(snap).length>9e6){snap={...snap,tables:Object.fromEntries(Object.entries(snap.tables).map(([k,v])=>[k,k==='content'?v:v.map(r=>r.photos?{...r,photos:[]}:r)]))}}
 const K=crypto.randomBytes(32),d=enc(K,Buffer.from(JSON.stringify(snap)));
 return{v:1,iv:d.iv,ct:d.ct,users:team.map(t=>{const w=enc(crypto.createHash('sha256').update('vault:'+t.h).digest(),K);return{u:t.u,role:t.role,salt:t.salt,iv:w.iv,k:w.ct}})}}
