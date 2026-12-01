// Dependency-free deployment gate: every published product must have the exact
// reviewed source and normalized bytes. CI additionally checks the full alpha mask.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const readJSON=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const products=readJSON('src/seed.json').products, reviews=readJSON('material-image-review.json');
const byId=new Map(reviews.map(r=>[r.id,r]));
if(byId.size!==reviews.length||new Set(products.map(p=>p.id)).size!==products.length||byId.size!==products.length)throw Error('Catalogue/review IDs must match exactly');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
let count=0;
for(const p of products){
 const r=byId.get(p.id), target=`/assets/material-normalized/${p.id}.webp`;
 if(!/^[a-z0-9-]+$/.test(p.id)||p.materialImage!==target||!r||r.brand!==p.brand||r.model!==p.model||r.standard!=='material-v1'||r.review!=='approved'||!r.reviewer)throw Error(`Material approval missing or stale: ${p.id}`);
 if(!/^\/assets\/products\/[a-zA-Z0-9_.-]+$/.test(p.image))throw Error(`Original source path invalid: ${p.id}`);
 const source=fs.readFileSync(path.join(root,'public',p.image)), image=fs.readFileSync(path.join(root,'public',target));
 if(sha(source)!==(r.original_sha256||r.source_sha256)||sha(image)!==r.output_sha256)throw Error(`Material bytes changed after approval: ${p.id}`);
 if(image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP')throw Error(`Invalid WebP: ${p.id}`);
 count++;
}
console.log(`Material v1: ${count}/${products.length} approved image hashes and source identities verified.`);
