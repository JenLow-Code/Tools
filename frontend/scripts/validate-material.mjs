// Dependency-free deployment gate: every published product must have the exact
// reviewed source and normalized bytes. CI additionally checks the full alpha mask.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {MATERIAL_CATEGORY_ORDER} from '../src/material-images.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const readJSON=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const seed=readJSON('src/seed.json'), products=seed.products, reviews=readJSON('material-image-review.json');
const knownCategories=new Set(seed.categories.map(c=>c.id));
const materialCategories=new Set(MATERIAL_CATEGORY_ORDER);
for(const id of materialCategories)if(!knownCategories.has(id))throw Error(`Missing Material category: ${id}`);
for(const p of products)if(!materialCategories.has(p.category))throw Error(`Product outside approved Material categories: ${p.id} (${p.category})`);
const byId=new Map(reviews.map(r=>[r.id,r]));
if(byId.size!==reviews.length||new Set(products.map(p=>p.id)).size!==products.length||byId.size!==products.length)throw Error('Catalogue/review IDs must match exactly');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const prices=readJSON('src/material-prices.json');
if(Object.keys(prices).length!==products.length)throw Error('Every catalogue ID must have a French-market price record');
for(const p of products){
 const r=prices[p.id];
 if(!r||r.brand!==p.brand||r.model!==p.model||r.market!=='FR'||r.currency!=='EUR'||!r.seller||!r.evidence||!/^\d{4}-\d{2}-\d{2}$/.test(r.checkedAt)||!Number.isFinite(Date.parse(r.checkedAt)))throw Error('Missing price provenance: '+p.id);
 for(const url of [r.url,r.sourceUrl,...(r.deliverySource?[r.deliverySource]:[])])if(new URL(url).protocol!=='https:')throw Error('Invalid price source: '+p.id);
 if(r.url!==r.sourceUrl||!['direct_page_audit','direct_page_indexed','official_download','unconfirmed'].includes(r.reviewMethod))throw Error('Price must use the same direct source as the purchase link: '+p.id);
 if((r.status==='unverified')!==(r.reviewMethod==='unconfirmed')||(r.status==='free')!==(r.reviewMethod==='official_download')||(r.status==='available'&&r.reviewMethod!=='direct_page_audit'))throw Error('Price review status inconsistent: '+p.id);
 if(r.status==='available'&&/comparison|search candidate|indexed/i.test(r.evidence))throw Error('Unreviewed search results cannot certify stock: '+p.id);
 if(!['available','listed','free','unverified'].includes(r.status)||!['single','pair','bundle','license'].includes(r.unit)||!['digital','free','unknown'].includes(r.delivery))throw Error('Invalid price metadata: '+p.id);
 if(r.status==='unverified'?r.amount!==null:r.status==='free'?r.amount!==0:typeof r.amount!=='number'||!Number.isFinite(r.amount)||r.amount<=0)throw Error('Invalid price amount: '+p.id);
}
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
