export const MAX_COMPARE=6;
const KEY="jenlow-tools-navigation-v1";
const PAGES=["studio","equipment","news","market","tools"];
export function normalizeNavigation(value){
  const v=value&&typeof value==="object"?value:{};
  return {page:PAGES.includes(v.page)?v.page:"studio",studioId:typeof v.studioId==="string"?v.studioId:null,studioOpen:v.studioOpen===true,exploreTab:v.exploreTab==="compare"?"compare":"browse",compareIds:Array.isArray(v.compareIds)?[...new Set(v.compareIds.filter(id=>typeof id==="string"&&id.length>0))].slice(0,MAX_COMPARE):[]};
}
export function readNavigation(storage){
  try{return normalizeNavigation(JSON.parse((storage??globalThis.localStorage).getItem(KEY)||"null"));}catch{return normalizeNavigation(null);}
}
export function saveNavigation(value,storage){
  try{(storage??globalThis.localStorage).setItem(KEY,JSON.stringify(normalizeNavigation(value)));}catch{}
}
export function toggleCompared(ids,id){
  if(ids.includes(id))return ids.filter(x=>x!==id);
  return ids.length<MAX_COMPARE?[...ids,id]:ids;
}
