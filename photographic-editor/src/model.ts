export type Category = 'keyboards'|'pianos'|'drums'|'speakers'|'amplifiers'|'guitars'|'mixers'|'studio'|'furniture';
export type PhotoAsset = Readonly<{id:string; label:string; category:Category; uri:string; sourceUrl:string; kind:'photo'; view:'front'; rights:'cleared'; widthCm:number; heightCm:number; depthCm?:number}>;
export type SceneObject = Readonly<{id:string; assetId:string; widthCm:number; heightCm:number; depthCm?:number; xCm:number; yCm:number; scale:number; rotationDeg:number; z:number}>;
export type Layout = Readonly<{version:1; widthCm:number; heightCm:number; objects:readonly SceneObject[]}>;
const positive=(n:number)=>Number.isFinite(n)&&n>0;
export const isPhotoAsset=(a:PhotoAsset)=>a.kind==='photo'&&a.view==='front'&&a.rights==='cleared'&&/^https:\/\//.test(a.uri)&&positive(a.widthCm)&&positive(a.heightCm);
export function validateLayout(v:Layout):Layout {
 if(v.version!==1||!positive(v.widthCm)||!positive(v.heightCm)||!Array.isArray(v.objects)) throw Error('invalid_layout');
 const ids=new Set<string>();
 for(const o of v.objects){if(!o.id||!o.assetId||ids.has(o.id)||![o.xCm,o.yCm,o.rotationDeg,o.z].every(Number.isFinite)||!positive(o.widthCm)||!positive(o.heightCm)||(o.depthCm!==undefined&&!positive(o.depthCm))||!positive(o.scale)||!Number.isInteger(o.z))throw Error('invalid_object');ids.add(o.id);}
 return v;
}
export function add(l:Layout,a:PhotoAsset,id:string,xCm:number,yCm:number):Layout{
 if(!isPhotoAsset(a)||l.objects.some(o=>o.id===id)||!Number.isFinite(xCm)||!Number.isFinite(yCm))throw Error('invalid_photo_or_position');
 return {...l,objects:[...l.objects,{id,assetId:a.id,widthCm:a.widthCm,heightCm:a.heightCm,...(a.depthCm===undefined?{}:{depthCm:a.depthCm}),xCm,yCm,scale:1,rotationDeg:0,z:Math.max(0,...l.objects.map(o=>o.z))+1}]};
}
export function edit(l:Layout,id:string,patch:Partial<Pick<SceneObject,'xCm'|'yCm'|'scale'|'rotationDeg'>>):Layout{
 return validateLayout({...l,objects:l.objects.map(o=>o.id===id?{...o,...patch}:o)});
}
export function remove(l:Layout,id:string):Layout{return {...l,objects:l.objects.filter(o=>o.id!==id)};}
export function duplicate(l:Layout,id:string,newId:string):Layout{
 const o=l.objects.find(o=>o.id===id);if(!o||l.objects.some(o=>o.id===newId))return l;
 return {...l,objects:[...l.objects,{...o,id:newId,xCm:o.xCm+5,yCm:o.yCm+5,z:Math.max(...l.objects.map(x=>x.z),0)+1}]};
}
export function layer(l:Layout,id:string,front:boolean):Layout{
 const sorted=l.objects.slice().sort((a,b)=>a.z-b.z),o=sorted.find(x=>x.id===id);if(!o)return l;
 const others=sorted.filter(x=>x.id!==id);return {...l,objects:(front?[...others,o]:[o,...others]).map((x,z)=>({...x,z}))};
}
export function hit(l:Layout,assets:ReadonlyMap<string,PhotoAsset>,x:number,y:number):SceneObject|undefined{
 return l.objects.slice().sort((a,b)=>b.z-a.z).find(o=>{
 const a=assets.get(o.assetId);if(!a||!isPhotoAsset(a))return false;
 const r=-o.rotationDeg*Math.PI/180,dx=x-o.xCm,dy=y-o.yCm;
 return Math.abs(dx*Math.cos(r)-dy*Math.sin(r))<=o.widthCm*o.scale/2&&Math.abs(dx*Math.sin(r)+dy*Math.cos(r))<=o.heightCm*o.scale/2;
 });
}
export interface LayoutRepository{load():Promise<Layout>;save(layout:Layout):Promise<void>;}
