// Account-scoped studio aggregate. Every read/write uses the verified Core identity.
type Statement={bind(...values:unknown[]):Statement;all():Promise<{results:any[]}>;run():Promise<any>};
type DB={prepare(sql:string):Statement;batch(statements:Statement[]):Promise<any[]>};
type Security={fetch(request:Request):Promise<Response>};
type Env={SECURITY?:Security;CORE_DB?:DB};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const styles=new Set(['minimal','industrial','warm','live']);
const kinds=new Set(['desk','rack','shelf','stand','zone']);
const statuses=new Set(['Available','In use','Lent out','Rented out','In repair','Sold']);
const conditions=new Set(['New','Excellent','Good','Fair','Needs repair']);
const portKeys=new Set(['micOut','micIn','phantomRequired','phantom48','lineOut','lineIn','active','headphoneOut','headphoneIn','instrumentOut','instrumentIn','digitalOut','digitalIn','videoOut','videoIn','micInputCount','lineOutputCount','headphoneOutputCount']);
const boolKeys=new Set(['micOut','micIn','phantomRequired','phantom48','active','instrumentOut','instrumentIn']);
const connectors=new Set(['TRS','XLR','RCA','jack6','jack3','ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN','HDMI','DISPLAYPORT']);
const countKeys=new Set(['micInputCount','lineOutputCount','headphoneOutputCount']);
const fieldConnectors:Record<string,string[]>={lineOut:['TRS','XLR','RCA'],lineIn:['TRS','XLR','RCA'],headphoneOut:['jack6','jack3'],headphoneIn:['jack6','jack3'],digitalOut:['ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN'],digitalIn:['ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN'],videoOut:['HDMI','DISPLAYPORT'],videoIn:['HDMI','DISPLAYPORT']};
function validText(v:any,max:number,empty=false){return typeof v==='string'&&v.length<=max&&(empty||v.trim().length>0);}
function id(v:any){return typeof v==='string'&&UUID.test(v);}
function geom(o:any){return o&&['x','y','w','h'].every(k=>Number.isFinite(o[k])&&Number.isInteger(o[k]))&&o.x>=0&&o.y>=0&&o.w>=20&&o.h>=20&&o.x+o.w<=1000&&o.y+o.h<=600;}
function ports(p:any){return p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>portKeys.has(k)&&(boolKeys.has(k)?typeof v==='boolean':countKeys.has(k)?typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=256:Array.isArray(v)&&v.length<=8&&new Set(v).size===v.length&&v.every(x=>fieldConnectors[k]?.includes(x as string))));}
export function validateWorkspace(body:any){
 if(!body||!Number.isSafeInteger(body.revision)||body.revision<0||!Array.isArray(body.studios)||!Array.isArray(body.items)||body.studios.length>20||body.items.length>500)return false;
 const seen=new Set<string>(),studios=new Map<string,any>();
 for(const s of body.studios){
  if(!s||!id(s.id)||seen.has(s.id)||!validText(s.name,120)||!styles.has(s.style)||!Array.isArray(s.locations)||s.locations.length>50||!s.locations.every((l:any)=>validText(l,80))||new Set(s.locations.map((l:string)=>l.trim().toLowerCase())).size!==s.locations.length||!Array.isArray(s.furniture)||s.furniture.length>100)return false;
  seen.add(s.id);studios.set(s.id,s);
  for(const f of s.furniture){if(!f||!id(f.id)||seen.has(f.id)||!kinds.has(f.kind)||!validText(f.name,80)||typeof f.color!=='string'||!/^#[0-9a-f]{6}$/i.test(f.color)||!geom(f))return false;seen.add(f.id);}
 }
 for(const i of body.items){
  if(!i||!id(i.id)||seen.has(i.id)||!studios.has(i.studioId)||!validText(i.name,160)||!validText(i.brand,100,true)||!validText(i.category,80)||!validText(i.serial,160,true)||!validText(i.location,80,true)||!statuses.has(i.status)||!conditions.has(i.condition)||!(i.productId===null||id(i.productId))||!ports(i.ports)||!(i.placement===null||geom(i.placement)))return false;
  const s=studios.get(i.studioId);
  if(i.location&&!s.locations.includes(i.location))return false;
  if(i.placement&&!(i.placement.anchorId===null||s.furniture.some((f:any)=>f.id===i.placement.anchorId)))return false;
  seen.add(i.id);
 }
 return true;
}
const sql={
 init:"INSERT INTO tool_studio_workspaces(owner_user_id,revision,write_token) VALUES(?,0,'') ON CONFLICT(owner_user_id) DO NOTHING",
 claim:"UPDATE tool_studio_workspaces SET revision=revision+1,write_token=?,updated_at=CURRENT_TIMESTAMP WHERE owner_user_id=? AND revision=?",
 studio:"INSERT INTO tool_studio_studios(owner_user_id,id,name,style,locations_json) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.name'),json_extract(value,'$.style'),json_extract(value,'$.locations') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET name=excluded.name,style=excluded.style,locations_json=excluded.locations_json,updated_at=CURRENT_TIMESTAMP",
 furniture:"INSERT INTO tool_studio_furniture(owner_user_id,id,studio_id,kind,name,color,x,y,width,height) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.kind'),json_extract(value,'$.name'),json_extract(value,'$.color'),json_extract(value,'$.x'),json_extract(value,'$.y'),json_extract(value,'$.w'),json_extract(value,'$.h') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,kind=excluded.kind,name=excluded.name,color=excluded.color,x=excluded.x,y=excluded.y,width=excluded.width,height=excluded.height,updated_at=CURRENT_TIMESTAMP",
 item:"INSERT INTO tool_studio_items(owner_user_id,id,studio_id,product_id,name,brand,category,serial,location,condition,status,ports_json,placement_json) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.productId'),json_extract(value,'$.name'),json_extract(value,'$.brand'),json_extract(value,'$.category'),json_extract(value,'$.serial'),json_extract(value,'$.location'),json_extract(value,'$.condition'),json_extract(value,'$.status'),json_extract(value,'$.ports'),json_extract(value,'$.placement') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,product_id=excluded.product_id,name=excluded.name,brand=excluded.brand,category=excluded.category,serial=excluded.serial,location=excluded.location,condition=excluded.condition,status=excluded.status,ports_json=excluded.ports_json,placement_json=excluded.placement_json,updated_at=CURRENT_TIMESTAMP",
 remove:(table:string)=>"DELETE FROM "+table+" WHERE owner_user_id=? AND EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND write_token=?) AND id NOT IN(SELECT value FROM json_each(?))"
};
export async function saveWorkspace(db:DB,owner:string,body:any){
 const token=crypto.randomUUID(), furniture=body.studios.flatMap((s:any)=>s.furniture.map((f:any)=>({...f,studioId:s.id})));
 const q=(s:string,...v:unknown[])=>db.prepare(s).bind(...v);
 const write=(s:string,rows:any[])=>q(s,owner,JSON.stringify(rows),owner,token);
 const remove=(table:string,rows:any[])=>q(sql.remove(table),owner,owner,token,JSON.stringify(rows.map(x=>x.id)));
 const result=await db.batch([q(sql.init,owner),q(sql.claim,token,owner,body.revision),write(sql.studio,body.studios),write(sql.furniture,furniture),write(sql.item,body.items),remove('tool_studio_items',body.items),remove('tool_studio_furniture',furniture),remove('tool_studio_studios',body.studios)]);
 return result[1]?.meta?.changes===1;
}
export async function readWorkspace(db:DB,owner:string){
 const tables=['tool_studio_workspaces','tool_studio_studios','tool_studio_furniture','tool_studio_items'];
 const r=await db.batch(tables.map(t=>db.prepare('SELECT * FROM '+t+' WHERE owner_user_id=?').bind(owner)));
 const [w,s,f,i]=r.map(x=>x.results||[]);
 return {revision:w[0]?.revision??0,studios:s.map((x:any)=>({id:x.id,name:x.name,style:x.style,locations:JSON.parse(x.locations_json),furniture:f.filter((y:any)=>y.studio_id===x.id).map((y:any)=>({id:y.id,kind:y.kind,name:y.name,color:y.color,x:y.x,y:y.y,w:y.width,h:y.height}))})),items:i.map((x:any)=>({id:x.id,studioId:x.studio_id,productId:x.product_id,name:x.name,brand:x.brand,category:x.category,serial:x.serial,location:x.location,condition:x.condition,status:x.status,ports:JSON.parse(x.ports_json),placement:x.placement_json?JSON.parse(x.placement_json):null}))};
}
export async function readCatalogue(db:DB){
 const [categories,products]=await db.batch([db.prepare('SELECT category_key,name FROM tool_catalog_categories ORDER BY name'),db.prepare('SELECT * FROM tool_catalog_products ORDER BY brand,model')]);
 return {categories:categories.results.map((c:any)=>({id:c.category_key,name:c.name})),products:products.results.map((p:any)=>({id:p.id,legacyKey:p.legacy_key,brand:p.brand,model:p.model,category:p.category_key,specs:JSON.parse(p.specs_json),sources:JSON.parse(p.sources_json),image:p.image_path,imageCredit:p.image_credit,sceneImage:p.scene_image_review_status==='front_verified'?p.scene_image_url:null,sceneImageSource:p.scene_image_source_url}))};
}
const err=(code:string,status:number)=>Response.json({error:{code}},{status});
async function readLimited(request:Request){const reader=request.body?.getReader();if(!reader)throw Error('invalid');const decoder=new TextDecoder();let size=0,raw='';for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>750000){await reader.cancel();throw Error('too_large');}raw+=decoder.decode(value,{stream:true});}return JSON.parse(raw+decoder.decode());}
export async function studioRoute(request:Request,env:Env){
 if(!['GET','POST'].includes(request.method))return err('method_not_allowed',405);
 if(!env.SECURITY)return err('security_service_unavailable',503);
 const token=request.headers.get('authorization');if(!token?.startsWith('Bearer '))return err('not_authenticated',401);
 let identity:Response;
 try{identity=await env.SECURITY.fetch(new Request('https://middleware.internal/v1/auth/me',{headers:{authorization:token,accept:'application/json'}}));}catch{return err('security_service_unavailable',503);}
 if(!identity.ok)return err(identity.status===401?'not_authenticated':identity.status===403?'forbidden':'security_service_unavailable',identity.status===401||identity.status===403?identity.status:503);
 const u=(await identity.json().catch(()=>({})))?.user;
 if(!u||u.product!=='tools'||u.account_status!=='active'||typeof u.id!=='string'||!u.id||!u.profile_id)return err('forbidden',403);
 if(!env.CORE_DB)return err('studio_database_unavailable',503);
 try{
  if(request.method==='GET'){const [workspace,catalogue]=await Promise.all([readWorkspace(env.CORE_DB,u.id),readCatalogue(env.CORE_DB)]);return Response.json({data:{...workspace,catalogue}});}
  if(!request.headers.get('content-type')?.includes('application/json'))return err('invalid_content_type',400);
  let body;try{body=await readLimited(request);}catch(e){return err((e as Error).message==='too_large'?'payload_too_large':'invalid_json',400);}
  if(!validateWorkspace(body))return err('invalid_workspace',400);
  const clean={revision:body.revision,studios:body.studios.map((s:any)=>({id:s.id,name:s.name.trim(),style:s.style,locations:s.locations,furniture:s.furniture.map((f:any)=>({id:f.id,kind:f.kind,name:f.name.trim(),color:f.color,x:f.x,y:f.y,w:f.w,h:f.h}))})),items:body.items.map((i:any)=>({id:i.id,studioId:i.studioId,productId:i.productId,name:i.name.trim(),brand:i.brand,category:i.category,serial:i.serial,location:i.location,condition:i.condition,status:i.status,ports:i.ports,placement:i.placement&&{x:i.placement.x,y:i.placement.y,w:i.placement.w,h:i.placement.h,anchorId:i.placement.anchorId}}))};
  // Catalogue identities are canonical; clients cannot label a different model as a verified product.
  const productIds=[...new Set(clean.items.map((i:any)=>i.productId).filter(Boolean))];
  if(productIds.length){const rows=await env.CORE_DB.prepare("SELECT id,brand,model,category_key FROM tool_catalog_products WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(productIds)).all();const byId=new Map(rows.results.map((p:any)=>[p.id,p]));for(const item of clean.items){if(!item.productId)continue;const p=byId.get(item.productId);if(!p)return err('unknown_catalogue_product',400);item.name=p.model;item.brand=p.brand;item.category=p.category_key;}}
  if(!await saveWorkspace(env.CORE_DB,u.id,clean))return err('revision_conflict',409);
  return Response.json({data:{revision:clean.revision+1}});
 }catch{return err('studio_database_unavailable',503);}
}
