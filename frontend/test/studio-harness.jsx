import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import StudioWorkspace from '../src/StudioWorkspace.jsx';

// In-memory fixture only. It tests the UI contract and does not connect to production Core.
const fixture={revision:0,studios:[],items:[],movements:[]};
const products=[
 {id:'33333333-3333-4333-8333-333333333333',legacyKey:'focusrite-scarlett-2i2-4th',brand:'Focusrite',model:'Scarlett 2i2 4th Gen',category:'interfaces',sceneImage:'/assets/products/focusrite-scarlett-2i2-4th.png',dimensions:{widthCm:18,heightCm:4.75},dimensionsStatus:'manufacturer',specs:{},sources:[]},

 {id:'11111111-1111-4111-8111-111111111111',legacyKey:'focusrite-scarlett-18i20-4th',brand:'Focusrite',model:'Scarlett 18i20 4th Gen',category:'interfaces',image:null,sceneImage:null,sceneImageKind:null,dimensions:{widthCm:44.2,heightCm:4.655,depthCm:25.973},dimensionsStatus:'manufacturer',specs:{},sources:[]},
 {id:'22222222-2222-4222-8222-222222222222',legacyKey:'shure-sm58',brand:'Shure',model:'SM58',category:'microphones',image:null,sceneImage:null,sceneImageKind:null,dimensions:{widthCm:5.4,heightCm:16.2,depthCm:5.4},dimensionsStatus:'manufacturer',specs:{Type:'Dynamique',Connectique:'XLR 3 broches'},sources:[]}
];
const furniture=[
 ['gear4music-3-tier-desk-black','desk','Bureau studio 3 niveaux Gear4music',152,96,55],
 ['gear4music-8u-rack-black','rack','Rack 19 pouces',60,90,55],
 ['bludot-needwant-shelf','shelf','Étagère',100,140,35],
 ['km-omega-pro-18820','stand','Support clavier',120,75,45]
].map(([key,kind,label,w,h,d],i)=>({id:'f-'+key,catalogKey:key,assetType:'furniture',kind,label,defaultWidthCm:w,defaultHeightCm:h,defaultDepthCm:d,imageUrl:null,imageSourceUrl:null,imageSourceName:null,imageKind:'illustration',imageStatus:'fallback',frontViewStatus:'front',rightsStatus:'not_applicable',surface:'object',styleTags:[],finishOptions:['Bois naturel','Noir'],anchorTypes:['floor']}))
const decor=[
 ['rug','rug','Tapis',200,120,'floor'],
 ['wood','wood_slats','Parement bois',240,150,'wall'],
 ['panel','acoustic_panel','Panneau acoustique',60,60,'wall'],
 ['led','led_bar','Barre LED',120,4,'wall'],
 ['mount','wall_mount','Support mural',15,70,'wall'],
 ['cloud','ceiling_cloud','Cloud acoustique',180,100,'ceiling'],
 ['window','window','Fenêtre',120,100,'wall'],
 ['diffuser','diffuser','Diffuseur',60,60,'wall']
].map(([key,kind,label,w,h,surface])=>({id:'d-'+key,catalogKey:key,assetType:'decor',kind,label,defaultWidthCm:w,defaultHeightCm:h,defaultDepthCm:2,imageUrl:null,imageSourceUrl:null,imageSourceName:null,imageKind:'illustration',imageStatus:'fallback',frontViewStatus:'front',rightsStatus:'not_applicable',surface,styleTags:[],finishOptions:['Naturel'],anchorTypes:[]}));
const catalogue={
 categories:[{id:'interfaces',name:'Interfaces'},{id:'microphones',name:'Microphones'}],
 products,sceneCatalog:[...furniture,...decor],
 roomTemplates:[
  {key:'compact',label:'Compact',widthCm:280,heightCm:230,depthCm:280,description:'Fixture compact'},
  {key:'standard',label:'Standard',widthCm:400,heightCm:250,depthCm:350,description:'Fixture standard'},
  {key:'spacious',label:'Spacieux',widthCm:550,heightCm:280,depthCm:450,description:'Fixture spacieux'}
 ]
};
let snapshot=structuredClone(fixture);
window.__studioFixtureState=()=>structuredClone(snapshot);
const identity={
 account:{id:'test-account',email:'studio-test@example.invalid'},busy:false,
 async studioRequest(method,body){
  if(method==='GET')return {...structuredClone(snapshot),catalogue};
  snapshot={...structuredClone(body),revision:body.revision+1};
  return {revision:snapshot.revision};
 }
};
function Harness(){
 const [key,setKey]=useState(0);
 return <><button type="button" onClick={()=>setKey(k=>k+1)}>Recharger le test</button><StudioWorkspace key={key} identity={identity} locale="fr" onSnapshot={(state)=>{window.__studioUiState=state;}}/></>;
}
createRoot(document.getElementById('root')).render(<Harness/>);
