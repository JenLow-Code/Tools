import {MATERIAL_CATEGORY_ORDER} from "./material-images.js";
import {ALL_MATERIAL_PRODUCTS} from "./material-search.js";
const materialRoutes=[...MATERIAL_CATEGORY_ORDER,ALL_MATERIAL_PRODUCTS];
export const MAX_COMPARE=6;
const KEY="jenlow-tools-navigation-v1";
const PAGES=["studio","equipment","news","market","tools"];
export function normalizeNavigation(value){
  const v=value&&typeof value==="object"?value:{};
  return {page:PAGES.includes(v.page)?v.page:"studio",studioId:typeof v.studioId==="string"?v.studioId:null,studioOpen:v.studioOpen===true,exploreTab:v.exploreTab==="compare"?"compare":"browse",compareIds:Array.isArray(v.compareIds)?[...new Set(v.compareIds.filter(id=>typeof id==="string"&&id.length>0))].slice(0,MAX_COMPARE):[],trayCollapsed:v.trayCollapsed===true,...(materialRoutes.includes(v.materialCategory)?{materialCategory:v.materialCategory}:{})};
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

// The URL takes precedence over local storage for explicit deep links.
export function routeFromPath(path,fallback){
  const v=normalizeNavigation(fallback);
  const parts=String(path||"/").split("/").filter(Boolean);
  if(!parts.length)return v;
  const [page,detail]=parts;
  if(!PAGES.includes(page))return {...v,page:"studio",studioOpen:false};
  if(page==="equipment"){const {materialCategory,...rest}=v;return {...rest,page,exploreTab:detail==="compare"?"compare":"browse",...(materialRoutes.includes(detail)?{materialCategory:detail}:{})};}
  if(page==="studio"){
    let id=null;
    try{id=detail&&detail!=="workspace"?decodeURIComponent(detail):null;}catch{}
    return {...v,page,studioOpen:!!detail,studioId:id??v.studioId};
  }
  return {...v,page};
}
export function pathForNavigation(value){
  const v=normalizeNavigation(value);
  if(v.page==="equipment"&&v.exploreTab==="compare")return "/equipment/compare";
  if(v.page==="equipment"&&v.materialCategory)return "/equipment/"+v.materialCategory;
  if(v.page==="studio"&&v.studioOpen)return "/studio/"+(v.studioId?encodeURIComponent(v.studioId):"workspace");
  return "/"+v.page;
}
