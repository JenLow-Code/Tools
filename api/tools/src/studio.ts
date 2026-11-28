// Mon Studio workspace API. Data is owned by the authenticated Tools product profile in Core D1.
type Statement={bind(...values:unknown[]):Statement;all():Promise<{results:any[]}>;run():Promise<any>};
type DB={prepare(sql:string):Statement;batch(statements:Statement[]):Promise<any[]>};
type Security={fetch(request:Request):Promise<Response>};
type Env={SECURITY?:Security;CORE_DB?:DB};

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const styles=new Set(['minimal','industrial','neon','warm','live']);
const furnitureKinds=new Set(['desk','rack','shelf','stand','zone']);
const decorKinds=new Set(['rug','wood_slats','acoustic_panel','led_bar','wall_mount','ceiling_cloud','window','diffuser','custom']);
const surfaces=new Set(['wall','floor','ceiling']);
const zoneTypes=new Set(['free','functional']);
const zoneFunctions=new Set(['workstation','listening','recording','storage','instruments','live']);
const statuses=new Set(['Available','In use','Lent out','Rented out','In repair','Sold','Lost','Retired']);
const conditions=new Set(['New','Excellent','Good','Fair','Needs repair']);
const dimensionStatuses=new Set(['manufacturer','user','estimated','unknown']);
const imageKinds=new Set(['photo','illustration']);
const portKeys=new Set(['micOut','micIn','phantomRequired','phantom48','lineOut','lineIn','active','headphoneOut','headphoneIn','instrumentOut','instrumentIn','digitalOut','digitalIn','videoOut','videoIn','micInputCount','lineOutputCount','headphoneOutputCount']);
const boolKeys=new Set(['micOut','micIn','phantomRequired','phantom48','active','instrumentOut','instrumentIn']);
const connectors=new Set(['TRS','XLR','RCA','jack6','jack3','ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN','HDMI','DISPLAYPORT']);
const countKeys=new Set(['micInputCount','lineOutputCount','headphoneOutputCount']);
const fieldConnectors:Record<string,string[]>={lineOut:['TRS','XLR','RCA'],lineIn:['TRS','XLR','RCA'],headphoneOut:['jack6','jack3'],headphoneIn:['jack6','jack3'],digitalOut:['ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN'],digitalIn:['ADAT','SPDIF_COAX','SPDIF_OPTICAL','AES3_XLR','MIDI_DIN'],videoOut:['HDMI','DISPLAYPORT'],videoIn:['HDMI','DISPLAYPORT']};

function validText(v:any,max:number,empty=false){return typeof v==='string'&&v.length<=max&&(empty||v.trim().length>0);}
function isId(v:any){return typeof v==='string'&&UUID.test(v);}
function finite(v:any,min:number,max:number){return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;}
function nullableFinite(v:any,min:number,max:number){return v===null||v===undefined||finite(v,min,max);}
function hex(v:any){return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);}
function dateOrNull(v:any){return v===null||v===undefined||v===''||(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v));}
function cmGeometry(g:any){
 return !!g&&finite(g.xCm,0,2000)&&finite(g.yCm,0,1000)&&finite(g.widthCm,1,2000)&&finite(g.heightCm,1,1000);
}
function legacyGeometry(g:any){
 return !!g&&['x','y','w','h'].every(k=>Number.isFinite(g[k])&&Number.isInteger(g[k]))&&g.x>=0&&g.y>=0&&g.w>=20&&g.h>=20&&g.x+g.w<=1000&&g.y+g.h<=600;
}
function roomValid(r:any){
 return r===null||r===undefined||(finite(r.widthCm,120,2000)&&finite(r.heightCm,180,1000)&&finite(r.depthCm,100,2000));
}
function ports(p:any){
 return p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>portKeys.has(k)&&(boolKeys.has(k)?typeof v==='boolean':countKeys.has(k)?typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=256:Array.isArray(v)&&v.length<=8&&new Set(v).size===v.length&&v.every(x=>fieldConnectors[k]?.includes(x as string))));
}
function legacyStatus(s:string){return s==='Lost'||s==='Retired'?'Sold':s;}
function legacyStyle(s:string){return s==='neon'?'live':s;}
function parseJSON(v:any,fallback:any){try{return typeof v==='string'?JSON.parse(v):v??fallback;}catch{return fallback;}}
function roomOf(s:any){return s?.room??null;}
function legacyRect(g:any,room:any){
 if(legacyGeometry(g))return {x:g.x,y:g.y,w:g.w,h:g.h};
 const rw=room?.widthCm??400,rh=room?.heightCm??240;
 const w=Math.max(20,Math.min(1000,Math.round((g?.widthCm??30)/rw*1000)));
 const h=Math.max(20,Math.min(600,Math.round((g?.heightCm??30)/rh*600)));
 const x=Math.max(0,Math.min(1000-w,Math.round((g?.xCm??0)/rw*1000)));
 const y=Math.max(0,Math.min(600-h,Math.round((g?.yCm??0)/rh*600)));
 return {x,y,w,h};
}
function validPlacement(p:any){
 return p===null||p===undefined||cmGeometry(p)||legacyGeometry(p);
}
function normalizePlacement(p:any,room:any){
 if(!p)return null;
 if(cmGeometry(p))return {...p,anchorId:p.anchorId??null,zoneId:p.zoneId??null,...legacyRect(p,room)};
 return {...p,xCm:room?.widthCm?p.x/1000*room.widthCm:null,yCm:room?.heightCm?p.y/600*room.heightCm:null,widthCm:room?.widthCm?p.w/1000*room.widthCm:null,heightCm:room?.heightCm?p.h/600*room.heightCm:null,anchorId:p.anchorId??null,zoneId:null};
}
export function validateWorkspace(body:any){
 if(!body||!Number.isSafeInteger(body.revision)||body.revision<0||!Array.isArray(body.studios)||!Array.isArray(body.items)||body.studios.length>20||body.items.length>500)return false;
 const seen=new Set<string>(),studios=new Map<string,any>();
 for(const s of body.studios){
  const style=s?.sceneStyle??s?.style;
  if(!s||!isId(s.id)||seen.has(s.id)||!validText(s.name,120)||!styles.has(style)||!roomValid(s.room)||!(s.roomTemplate===null||s.roomTemplate===undefined||validText(s.roomTemplate,40))||!Array.isArray(s.locations)||s.locations.length>50||!s.locations.every((l:any)=>validText(l,80))||new Set(s.locations.map((l:string)=>l.trim().toLowerCase())).size!==s.locations.length||!Array.isArray(s.furniture)||s.furniture.length>100||!Array.isArray(s.decor??[])||(s.decor??[]).length>100||!Array.isArray(s.zones??[])||(s.zones??[]).length>50)return false;
  seen.add(s.id);studios.set(s.id,s);
  for(const f of s.furniture){
   if(!f||!isId(f.id)||seen.has(f.id)||!furnitureKinds.has(f.kind)||!validText(f.name,80)||!hex(f.color)||!(f.catalogKey===null||f.catalogKey===undefined||validText(f.catalogKey,100))||!(f.finishKey===null||f.finishKey===undefined||validText(f.finishKey,80))||!(f.finishColor===null||f.finishColor===undefined||hex(f.finishColor))||!(cmGeometry(f)||legacyGeometry(f))||!nullableFinite(f.depthCm,1,2000)||!dimensionStatuses.has(f.scaleStatus??'unknown'))return false;
   seen.add(f.id);
  }
  for(const z of s.zones??[]){
   if(!z||!isId(z.id)||seen.has(z.id)||!zoneTypes.has(z.type)||!(z.functionKey===null||z.functionKey===undefined||zoneFunctions.has(z.functionKey))||!validText(z.name,80)||!hex(z.color)||!cmGeometry(z))return false;
   if(z.type==='free'&&z.functionKey)return false;
   if(z.type==='functional'&&!z.functionKey)return false;
   seen.add(z.id);
  }
  for(const d of s.decor??[]){
   if(!d||!isId(d.id)||seen.has(d.id)||!decorKinds.has(d.kind)||!validText(d.name,80)||!surfaces.has(d.surface)||!hex(d.color)||!(d.catalogKey===null||d.catalogKey===undefined||validText(d.catalogKey,100))||!cmGeometry(d)||!nullableFinite(d.depthCm,1,2000))return false;
   seen.add(d.id);
  }
 }
 for(const i of body.items){
  if(!i||!isId(i.id)||seen.has(i.id)||!studios.has(i.studioId)||!validText(i.name,160)||!validText(i.brand,100,true)||!validText(i.category,80)||!validText(i.serial,160,true)||!validText(i.location,120,true)||!statuses.has(i.status)||!conditions.has(i.condition)||!(i.productId===null||i.productId===undefined||isId(i.productId))||!ports(i.ports)||!validPlacement(i.placement)||!nullableFinite(i.widthCm,0.1,2000)||!nullableFinite(i.heightCm,0.1,1000)||!nullableFinite(i.depthCm,0.1,2000)||!dimensionStatuses.has(i.dimensionsStatus??'unknown')||!(i.dimensionsSourceUrl===null||i.dimensionsSourceUrl===undefined||validText(i.dimensionsSourceUrl,1200))||!(i.dimensionsSourceName===null||i.dimensionsSourceName===undefined||validText(i.dimensionsSourceName,160))||!(i.sceneImageUrl===null||i.sceneImageUrl===undefined||validText(i.sceneImageUrl,1200))||!(i.sceneImageKind===null||i.sceneImageKind===undefined||imageKinds.has(i.sceneImageKind))||!dateOrNull(i.acquiredAt)||!dateOrNull(i.warrantyExpiresAt)||!(i.purchasePriceMinor===null||i.purchasePriceMinor===undefined||(Number.isSafeInteger(i.purchasePriceMinor)&&i.purchasePriceMinor>=0))||!(i.purchaseCurrency===null||i.purchaseCurrency===undefined||/^[A-Z]{3}$/.test(i.purchaseCurrency))||!validText(i.supplier??'',120,true)||!validText(i.invoiceReference??'',160,true))return false;
  const s=studios.get(i.studioId),p=i.placement;
  if(p&&p.anchorId&&!(s.furniture??[]).some((f:any)=>f.id===p.anchorId))return false;
  if(p&&p.zoneId&&!(s.zones??[]).some((z:any)=>z.id===p.zoneId))return false;
  if(['Sold','Lost','Retired'].includes(i.status)&&p)return false;
  seen.add(i.id);
 }
 return true;
}

const sql={
 init:"INSERT INTO tool_studio_workspaces(owner_user_id,owner_profile_id,revision,write_token) VALUES(?,?,0,'') ON CONFLICT(owner_user_id) DO NOTHING",
 claim:"UPDATE tool_studio_workspaces SET revision=revision+1,write_token=?,updated_at=CURRENT_TIMESTAMP WHERE owner_user_id=? AND owner_profile_id=? AND revision=?",
 studio:"INSERT INTO tool_studio_studios(owner_user_id,id,name,style,locations_json,room_width_cm,room_height_cm,room_depth_cm,room_template,scene_style,scene_version,archived_at) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.name'),json_extract(value,'$.legacyStyle'),json_extract(value,'$.locations'),json_extract(value,'$.room.widthCm'),json_extract(value,'$.room.heightCm'),json_extract(value,'$.room.depthCm'),json_extract(value,'$.roomTemplate'),json_extract(value,'$.sceneStyle'),2,json_extract(value,'$.archivedAt') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET name=excluded.name,style=excluded.style,locations_json=excluded.locations_json,room_width_cm=excluded.room_width_cm,room_height_cm=excluded.room_height_cm,room_depth_cm=excluded.room_depth_cm,room_template=excluded.room_template,scene_style=excluded.scene_style,scene_version=excluded.scene_version,archived_at=excluded.archived_at,updated_at=CURRENT_TIMESTAMP",
 furniture:"INSERT INTO tool_studio_furniture(owner_user_id,id,studio_id,kind,name,color,x,y,width,height,catalog_key,x_cm,y_cm,width_cm,height_cm,depth_cm,finish_key,finish_color,scale_status) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.kind'),json_extract(value,'$.name'),json_extract(value,'$.color'),json_extract(value,'$.legacy.x'),json_extract(value,'$.legacy.y'),json_extract(value,'$.legacy.w'),json_extract(value,'$.legacy.h'),json_extract(value,'$.catalogKey'),json_extract(value,'$.xCm'),json_extract(value,'$.yCm'),json_extract(value,'$.widthCm'),json_extract(value,'$.heightCm'),json_extract(value,'$.depthCm'),json_extract(value,'$.finishKey'),json_extract(value,'$.finishColor'),json_extract(value,'$.scaleStatus') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,kind=excluded.kind,name=excluded.name,color=excluded.color,x=excluded.x,y=excluded.y,width=excluded.width,height=excluded.height,catalog_key=excluded.catalog_key,x_cm=excluded.x_cm,y_cm=excluded.y_cm,width_cm=excluded.width_cm,height_cm=excluded.height_cm,depth_cm=excluded.depth_cm,finish_key=excluded.finish_key,finish_color=excluded.finish_color,scale_status=excluded.scale_status,updated_at=CURRENT_TIMESTAMP",
 zone:"INSERT INTO tool_studio_zones(owner_user_id,id,studio_id,zone_type,function_key,name,color,x_cm,y_cm,width_cm,height_cm) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.type'),json_extract(value,'$.functionKey'),json_extract(value,'$.name'),json_extract(value,'$.color'),json_extract(value,'$.xCm'),json_extract(value,'$.yCm'),json_extract(value,'$.widthCm'),json_extract(value,'$.heightCm') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,zone_type=excluded.zone_type,function_key=excluded.function_key,name=excluded.name,color=excluded.color,x_cm=excluded.x_cm,y_cm=excluded.y_cm,width_cm=excluded.width_cm,height_cm=excluded.height_cm,updated_at=CURRENT_TIMESTAMP",
 decor:"INSERT INTO tool_studio_decor(owner_user_id,id,studio_id,catalog_key,kind,name,surface,color,finish_key,x_cm,y_cm,width_cm,height_cm,depth_cm) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.catalogKey'),json_extract(value,'$.kind'),json_extract(value,'$.name'),json_extract(value,'$.surface'),json_extract(value,'$.color'),json_extract(value,'$.finishKey'),json_extract(value,'$.xCm'),json_extract(value,'$.yCm'),json_extract(value,'$.widthCm'),json_extract(value,'$.heightCm'),json_extract(value,'$.depthCm') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,catalog_key=excluded.catalog_key,kind=excluded.kind,name=excluded.name,surface=excluded.surface,color=excluded.color,finish_key=excluded.finish_key,x_cm=excluded.x_cm,y_cm=excluded.y_cm,width_cm=excluded.width_cm,height_cm=excluded.height_cm,depth_cm=excluded.depth_cm,updated_at=CURRENT_TIMESTAMP",
 item:"INSERT INTO tool_studio_items(owner_user_id,id,studio_id,product_id,name,brand,category,serial,location,condition,status,ports_json,placement_json,width_cm,height_cm,depth_cm,dimensions_status,dimensions_source_url,dimensions_source_name,scene_image_url,scene_image_kind,acquired_at,purchase_price_minor,purchase_currency,supplier,invoice_reference,warranty_expires_at,asset_status,archived_at) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.studioId'),json_extract(value,'$.productId'),json_extract(value,'$.name'),json_extract(value,'$.brand'),json_extract(value,'$.category'),json_extract(value,'$.serial'),json_extract(value,'$.location'),json_extract(value,'$.condition'),json_extract(value,'$.legacyStatus'),json_extract(value,'$.ports'),json_extract(value,'$.placement'),json_extract(value,'$.widthCm'),json_extract(value,'$.heightCm'),json_extract(value,'$.depthCm'),json_extract(value,'$.dimensionsStatus'),json_extract(value,'$.dimensionsSourceUrl'),json_extract(value,'$.dimensionsSourceName'),json_extract(value,'$.sceneImageUrl'),json_extract(value,'$.sceneImageKind'),json_extract(value,'$.acquiredAt'),json_extract(value,'$.purchasePriceMinor'),json_extract(value,'$.purchaseCurrency'),json_extract(value,'$.supplier'),json_extract(value,'$.invoiceReference'),json_extract(value,'$.warrantyExpiresAt'),json_extract(value,'$.status'),json_extract(value,'$.archivedAt') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) ON CONFLICT(owner_user_id,id) DO UPDATE SET studio_id=excluded.studio_id,product_id=excluded.product_id,name=excluded.name,brand=excluded.brand,category=excluded.category,serial=excluded.serial,location=excluded.location,condition=excluded.condition,status=excluded.status,ports_json=excluded.ports_json,placement_json=excluded.placement_json,width_cm=excluded.width_cm,height_cm=excluded.height_cm,depth_cm=excluded.depth_cm,dimensions_status=excluded.dimensions_status,dimensions_source_url=excluded.dimensions_source_url,dimensions_source_name=excluded.dimensions_source_name,scene_image_url=excluded.scene_image_url,scene_image_kind=excluded.scene_image_kind,acquired_at=excluded.acquired_at,purchase_price_minor=excluded.purchase_price_minor,purchase_currency=excluded.purchase_currency,supplier=excluded.supplier,invoice_reference=excluded.invoice_reference,warranty_expires_at=excluded.warranty_expires_at,asset_status=excluded.asset_status,archived_at=excluded.archived_at,updated_at=CURRENT_TIMESTAMP",
 removeItems:"UPDATE tool_studio_items SET asset_status='Retired',status='Sold',archived_at=COALESCE(archived_at,CURRENT_TIMESTAMP),placement_json=NULL,updated_at=CURRENT_TIMESTAMP WHERE owner_user_id=? AND EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) AND id NOT IN(SELECT value FROM json_each(?))",
 removeStudios:"UPDATE tool_studio_studios SET archived_at=COALESCE(archived_at,CURRENT_TIMESTAMP),updated_at=CURRENT_TIMESTAMP WHERE owner_user_id=? AND EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) AND id NOT IN(SELECT value FROM json_each(?))",
 remove:(table:string)=>"DELETE FROM "+table+" WHERE owner_user_id=? AND EXISTS(SELECT 1 FROM tool_studio_workspaces WHERE owner_user_id=? AND owner_profile_id=? AND write_token=?) AND id NOT IN(SELECT value FROM json_each(?))"
};

function normalizeRoom(r:any){return r&&finite(r.widthCm,120,2000)&&finite(r.heightCm,180,1000)&&finite(r.depthCm,100,2000)?r:null;}
export async function saveWorkspace(db:DB,owner:string,profile:string,body:any){
 const token=crypto.randomUUID();
 const studios=body.studios.map((s:any)=>({...s,sceneStyle:s.sceneStyle??s.style,legacyStyle:legacyStyle(s.sceneStyle??s.style),room:normalizeRoom(s.room)}));
 const furniture=studios.flatMap((s:any)=>s.furniture.map((f:any)=>({...f,studioId:s.id,legacy:legacyRect(f,s.room)})));
 const zones=studios.flatMap((s:any)=>(s.zones??[]).map((z:any)=>({...z,studioId:s.id})));
 const decor=studios.flatMap((s:any)=>(s.decor??[]).map((d:any)=>({...d,studioId:s.id})));
 const items=body.items.map((i:any)=>{const s=studios.find((x:any)=>x.id===i.studioId);const placement=normalizePlacement(i.placement,s?.room);return {...i,placement,legacyStatus:legacyStatus(i.status),archivedAt:i.archivedAt??(i.status==='Retired'?new Date().toISOString():null),supplier:i.supplier??'',invoiceReference:i.invoiceReference??''};});
 const q=(statement:string,...values:unknown[])=>db.prepare(statement).bind(...values);
 const write=(statement:string,rows:any[])=>q(statement,owner,JSON.stringify(rows),owner,profile,token);
 const remove=(table:string,rows:any[])=>q(sql.remove(table),owner,owner,profile,token,JSON.stringify(rows.map(x=>x.id)));
 const result=await db.batch([
  q(sql.init,owner,profile),
  q(sql.claim,token,owner,profile,body.revision),
  write(sql.studio,studios),
  write(sql.furniture,furniture),
  write(sql.zone,zones),
  write(sql.decor,decor),
  write(sql.item,items),
  q(sql.removeItems,owner,owner,profile,token,JSON.stringify(items.map(x=>x.id))),
  remove('tool_studio_furniture',furniture),
  remove('tool_studio_zones',zones),
  remove('tool_studio_decor',decor),
  q(sql.removeStudios,owner,owner,profile,token,JSON.stringify(studios.map(x=>x.id)))
 ]);
 return result[1]?.meta?.changes===1;
}
export async function readWorkspace(db:DB,owner:string,profile:string){
 const ws=await db.prepare('SELECT revision,owner_profile_id FROM tool_studio_workspaces WHERE owner_user_id=?').bind(owner).all();
 if(ws.results[0]&&ws.results[0].owner_profile_id!==profile)return {profileMismatch:true,revision:0,studios:[],items:[],movements:[]};
 const tables=['tool_studio_studios','tool_studio_furniture','tool_studio_zones','tool_studio_decor','tool_studio_items','tool_studio_item_movements'];
 const r=await db.batch(tables.map(t=>db.prepare('SELECT * FROM '+t+' WHERE owner_user_id=?').bind(owner)));
 const [s,f,z,d,i,m]=r.map(x=>x.results||[]);
 const studios=s.map((x:any)=>({id:x.id,name:x.name,style:x.scene_style??x.style,sceneStyle:x.scene_style??x.style,room:x.room_width_cm&&x.room_height_cm&&x.room_depth_cm?{widthCm:x.room_width_cm,heightCm:x.room_height_cm,depthCm:x.room_depth_cm}:null,roomTemplate:x.room_template??null,archivedAt:x.archived_at??null,locations:parseJSON(x.locations_json,[]),furniture:f.filter((y:any)=>y.studio_id===x.id).map((y:any)=>({id:y.id,kind:y.kind,name:y.name,color:y.color,x:y.x,y:y.y,w:y.width,h:y.height,catalogKey:y.catalog_key??null,xCm:y.x_cm,yCm:y.y_cm,widthCm:y.width_cm,heightCm:y.height_cm,depthCm:y.depth_cm,finishKey:y.finish_key??null,finishColor:y.finish_color??null,scaleStatus:y.scale_status??'unknown'})),zones:z.filter((y:any)=>y.studio_id===x.id).map((y:any)=>({id:y.id,type:y.zone_type,functionKey:y.function_key,name:y.name,color:y.color,xCm:y.x_cm,yCm:y.y_cm,widthCm:y.width_cm,heightCm:y.height_cm})),decor:d.filter((y:any)=>y.studio_id===x.id).map((y:any)=>({id:y.id,catalogKey:y.catalog_key,kind:y.kind,name:y.name,surface:y.surface,color:y.color,finishKey:y.finish_key,xCm:y.x_cm,yCm:y.y_cm,widthCm:y.width_cm,heightCm:y.height_cm,depthCm:y.depth_cm}))}));
 const items=i.map((x:any)=>({id:x.id,studioId:x.studio_id,productId:x.product_id,name:x.name,brand:x.brand,category:x.category,serial:x.serial,location:x.location,condition:x.condition,status:x.asset_status??x.status,ports:parseJSON(x.ports_json,{}),placement:normalizePlacement(parseJSON(x.placement_json,null),studios.find((s:any)=>s.id===x.studio_id)?.room),widthCm:x.width_cm,heightCm:x.height_cm,depthCm:x.depth_cm,dimensionsStatus:x.dimensions_status??'unknown',dimensionsSourceUrl:x.dimensions_source_url,dimensionsSourceName:x.dimensions_source_name,sceneImageUrl:x.scene_image_url,sceneImageKind:x.scene_image_kind,acquiredAt:x.acquired_at,purchasePriceMinor:x.purchase_price_minor,purchaseCurrency:x.purchase_currency,supplier:x.supplier??'',invoiceReference:x.invoice_reference??'',warrantyExpiresAt:x.warranty_expires_at,archivedAt:x.archived_at}));
 return {revision:ws.results[0]?.revision??0,studios,items,movements:m.map((x:any)=>({id:x.id,itemId:x.item_id,type:x.movement_type,fromStatus:x.from_status,toStatus:x.to_status,fromLocation:x.from_location,toLocation:x.to_location,note:x.note,occurredAt:x.occurred_at}))};
}
export async function readCatalogue(db:DB){
 const [categories,products,scene,templates]=await db.batch([
  db.prepare('SELECT category_key,name FROM tool_catalog_categories ORDER BY name'),
  db.prepare('SELECT * FROM tool_catalog_products ORDER BY brand,model'),
  db.prepare("SELECT * FROM tool_studio_scene_catalog WHERE is_active=1 ORDER BY sort_order,label"),
  db.prepare("SELECT * FROM tool_studio_room_templates WHERE is_active=1 ORDER BY sort_order,label")
 ]);
 return {
  categories:categories.results.map((c:any)=>({id:c.category_key,name:c.name})),
  products:products.results.map((p:any)=>({id:p.id,legacyKey:p.legacy_key,brand:p.brand,model:p.model,category:p.category_key,specs:parseJSON(p.specs_json,{}),sources:parseJSON(p.sources_json,[]),image:p.image_path,imageCredit:p.image_credit,sceneImage:p.scene_image_review_status==='front_verified'?p.scene_image_url:null,sceneImageKind:p.scene_image_kind??null,sceneImageSource:p.scene_image_source_url,dimensions:parseJSON(p.dimensions_json,{}),dimensionsStatus:p.dimensions_status??'unknown',dimensionsSourceUrl:p.dimensions_source_url,dimensionsSourceName:p.dimensions_source_name})),
  sceneCatalog:scene.results.map((a:any)=>({id:a.id,catalogKey:a.catalog_key,assetType:a.asset_type,kind:a.kind,label:a.label,defaultWidthCm:a.default_width_cm,defaultHeightCm:a.default_height_cm,defaultDepthCm:a.default_depth_cm,imageUrl:a.image_url,imageSourceUrl:a.image_source_url,imageSourceName:a.image_source_name,imageKind:a.image_kind,imageStatus:a.image_status,frontViewStatus:a.front_view_status,rightsStatus:a.rights_status,surface:a.surface,styleTags:parseJSON(a.style_tags_json,[]),finishOptions:parseJSON(a.finish_options_json,[]),anchorTypes:parseJSON(a.anchor_types_json,[])})),
  roomTemplates:templates.results.map((t:any)=>({key:t.template_key,label:t.label,widthCm:t.width_cm,heightCm:t.height_cm,depthCm:t.depth_cm,description:t.description}))
 };
}
const err=(code:string,status:number)=>Response.json({error:{code}},{status});
async function readLimited(request:Request){
 const reader=request.body?.getReader();if(!reader)throw Error('invalid');const decoder=new TextDecoder();let size=0,raw='';
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>750000){await reader.cancel();throw Error('too_large');}raw+=decoder.decode(value,{stream:true});}
 return JSON.parse(raw+decoder.decode());
}
async function verifiedToolsProfile(db:DB,userId:string,profileId:string){
 const p=await db.prepare("SELECT id FROM product_profiles WHERE id=? AND user_id=? AND product='tools' AND status='active'").bind(profileId,userId).all();
 return p.results.length===1;
}
export async function studioRoute(request:Request,env:Env){
 if(!['GET','POST'].includes(request.method))return err('method_not_allowed',405);
 if(!env.SECURITY)return err('security_service_unavailable',503);
 const token=request.headers.get('authorization');if(!token?.startsWith('Bearer '))return err('not_authenticated',401);
 let identity:Response;
 try{identity=await env.SECURITY.fetch(new Request('https://middleware.internal/v1/auth/me',{headers:{authorization:token,accept:'application/json'}}));}catch{return err('security_service_unavailable',503);}
 if(!identity.ok)return err(identity.status===401?'not_authenticated':identity.status===403?'forbidden':'security_service_unavailable',identity.status===401||identity.status===403?identity.status:503);
 const u=(await identity.json().catch(()=>({})))?.user;
 if(!u||u.product!=='tools'||u.account_status!=='active'||typeof u.id!=='string'||!u.id||typeof u.profile_id!=='string'||!u.profile_id)return err('forbidden',403);
 if(!env.CORE_DB)return err('studio_database_unavailable',503);
 try{
  if(!await verifiedToolsProfile(env.CORE_DB,u.id,u.profile_id))return err('forbidden',403);
  if(request.method==='GET'){
   const [workspace,catalogue]=await Promise.all([readWorkspace(env.CORE_DB,u.id,u.profile_id),readCatalogue(env.CORE_DB)]);
   if(workspace.profileMismatch)return err('profile_mismatch',403);
   return Response.json({data:{...workspace,catalogue}});
  }
  if(!request.headers.get('content-type')?.includes('application/json'))return err('invalid_content_type',400);
  let body;try{body=await readLimited(request);}catch(e){return err((e as Error).message==='too_large'?'payload_too_large':'invalid_json',400);}
  if(!validateWorkspace(body))return err('invalid_workspace',400);
  const clean={revision:body.revision,studios:body.studios.map((s:any)=>({id:s.id,name:s.name.trim(),style:s.sceneStyle??s.style,sceneStyle:s.sceneStyle??s.style,room:normalizeRoom(s.room),roomTemplate:s.roomTemplate??null,archivedAt:s.archivedAt??null,locations:s.locations.map((l:string)=>l.trim()),furniture:s.furniture.map((f:any)=>({id:f.id,kind:f.kind,name:f.name.trim(),color:f.color,catalogKey:f.catalogKey??null,xCm:f.xCm,yCm:f.yCm,widthCm:f.widthCm,heightCm:f.heightCm,depthCm:f.depthCm??1,finishKey:f.finishKey??null,finishColor:f.finishColor??null,scaleStatus:f.scaleStatus??'unknown',x:f.x,y:f.y,w:f.w,h:f.h})),zones:(s.zones??[]).map((z:any)=>({id:z.id,type:z.type,functionKey:z.functionKey??null,name:z.name.trim(),color:z.color,xCm:z.xCm,yCm:z.yCm,widthCm:z.widthCm,heightCm:z.heightCm})),decor:(s.decor??[]).map((d:any)=>({id:d.id,catalogKey:d.catalogKey??null,kind:d.kind,name:d.name.trim(),surface:d.surface,color:d.color,finishKey:d.finishKey??null,xCm:d.xCm,yCm:d.yCm,widthCm:d.widthCm,heightCm:d.heightCm,depthCm:d.depthCm??1}))})),items:body.items.map((i:any)=>({id:i.id,studioId:i.studioId,productId:i.productId??null,name:i.name.trim(),brand:i.brand,category:i.category,serial:i.serial,location:i.location,condition:i.condition,status:i.status,ports:i.ports,placement:i.placement??null,widthCm:i.widthCm??null,heightCm:i.heightCm??null,depthCm:i.depthCm??null,dimensionsStatus:i.dimensionsStatus??'unknown',dimensionsSourceUrl:i.dimensionsSourceUrl??null,dimensionsSourceName:i.dimensionsSourceName??null,sceneImageUrl:i.sceneImageUrl??null,sceneImageKind:i.sceneImageKind??null,acquiredAt:i.acquiredAt??null,purchasePriceMinor:i.purchasePriceMinor??null,purchaseCurrency:i.purchaseCurrency??null,supplier:i.supplier??'',invoiceReference:i.invoiceReference??'',warrantyExpiresAt:i.warrantyExpiresAt??null,archivedAt:i.archivedAt??null}))};
  const productIds=[...new Set(clean.items.map((i:any)=>i.productId).filter(Boolean))];
  if(productIds.length){
   const rows=await env.CORE_DB.prepare("SELECT id,brand,model,category_key,dimensions_json,dimensions_status,dimensions_source_url,dimensions_source_name,scene_image_url,scene_image_kind,scene_image_review_status FROM tool_catalog_products WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(productIds)).all();
   const byId=new Map(rows.results.map((p:any)=>[p.id,p]));
   for(const item of clean.items){if(!item.productId)continue;const p:any=byId.get(item.productId);if(!p)return err('unknown_catalogue_product',400);item.name=p.model;item.brand=p.brand;item.category=p.category_key;if(item.dimensionsStatus==='unknown'&&p.dimensions_status!=='unknown'){const d=parseJSON(p.dimensions_json,{});item.widthCm=d.widthCm??null;item.heightCm=d.heightCm??null;item.depthCm=d.depthCm??null;item.dimensionsStatus=p.dimensions_status;item.dimensionsSourceUrl=p.dimensions_source_url;item.dimensionsSourceName=p.dimensions_source_name;}if(!item.sceneImageUrl&&p.scene_image_review_status==='front_verified'){item.sceneImageUrl=p.scene_image_url;item.sceneImageKind=p.scene_image_kind??'photo';}}
  }
  const catalogKeys=[...new Set([...clean.studios.flatMap((s:any)=>[...s.furniture.map((f:any)=>f.catalogKey),...s.decor.map((d:any)=>d.catalogKey)]).filter(Boolean))];
  if(catalogKeys.length){
   const rows=await env.CORE_DB.prepare("SELECT catalog_key,asset_type,kind,label,default_width_cm,default_height_cm,default_depth_cm FROM tool_studio_scene_catalog WHERE is_active=1 AND catalog_key IN (SELECT value FROM json_each(?))").bind(JSON.stringify(catalogKeys)).all();
   const byKey=new Map(rows.results.map((a:any)=>[a.catalog_key,a]));
   for(const s of clean.studios){
    for(const f of s.furniture){if(!f.catalogKey)continue;const a:any=byKey.get(f.catalogKey);if(!a||a.asset_type!=='furniture')return err('unknown_scene_asset',400);f.kind=a.kind;f.name=a.label;if(f.scaleStatus==='unknown'){f.widthCm=a.default_width_cm;f.heightCm=a.default_height_cm;f.depthCm=a.default_depth_cm;f.scaleStatus='manufacturer';}}
    for(const d of s.decor){if(!d.catalogKey)continue;const a:any=byKey.get(d.catalogKey);if(!a||a.asset_type!=='decor')return err('unknown_scene_asset',400);d.kind=a.kind;d.name=a.label;d.surface=d.surface||'wall';d.widthCm=d.widthCm||a.default_width_cm;d.heightCm=d.heightCm||a.default_height_cm;d.depthCm=d.depthCm||a.default_depth_cm;}
   }
  }
  const templateKeys=[...new Set(clean.studios.map((s:any)=>s.roomTemplate).filter(Boolean))];
  if(templateKeys.length){const rows=await env.CORE_DB.prepare("SELECT template_key FROM tool_studio_room_templates WHERE is_active=1 AND template_key IN (SELECT value FROM json_each(?))").bind(JSON.stringify(templateKeys)).all();const found=new Set(rows.results.map((x:any)=>x.template_key));if(templateKeys.some(k=>!found.has(k)))return err('unknown_room_template',400);}
  if(!validateWorkspace(clean))return err('invalid_workspace',400);
  if(!await saveWorkspace(env.CORE_DB,u.id,u.profile_id,clean))return err('revision_conflict',409);
  return Response.json({data:{revision:clean.revision+1}});
 }catch{return err('studio_database_unavailable',503);}
}
