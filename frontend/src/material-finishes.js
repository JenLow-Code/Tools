// Explicit families: never merge products based on name similarity alone.
export const MATERIAL_FINISH_FAMILIES = [
  {id:"millenium-sd-180",model:"SD-180 StudioDesk",variants:[
    {id:"millenium-sd-180-b-studiodesk",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}},
    {id:"millenium-sd-180-n-studiodesk",color:"#b49370",labels:{fr:"Naturel",en:"Natural",de:"Natur",pt:"Natural"}}
  ]},
  {id:"millenium-sd-120",model:"SD-120 StudioDesk",variants:[
    {id:"millenium-sd-120-c-studiodesk",color:"#98482f",labels:{fr:"Bois rouge",en:"Reddish wood",de:"Rötliches Holz",pt:"Madeira avermelhada"}},
    {id:"millenium-sd-120-b-studiodesk",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}}
  ]},
  {id:"thomann-studio-table-xl-mkii",model:"Studio Table XL MKII",variants:[
    {id:"thomann-studio-table-xl-mkii-wood",color:"#735038",labels:{fr:"Bois",en:"Wood",de:"Holz",pt:"Madeira"}},
    {id:"thomann-studio-table-xl-mkii-black",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}}
  ]}
];
const families=new Map(MATERIAL_FINISH_FAMILIES.flatMap(f=>f.variants.map(v=>[v.id,f])));
export const finishFamily=id=>families.get(id);
export const finishLabel=(variant,locale)=>variant.labels[locale]||variant.labels.en;
export function groupMaterialFinishes(products){
  const groups=new Map();
  for(const p of products){
    const family=finishFamily(p.id);
    const id=family?.id||p.id;
    if(!groups.has(id))groups.set(id,{id,model:family?.model||p.model,family,products:[]});
    groups.get(id).products.push(p);
  }
  return [...groups.values()];
}
export function selectedFinish(group,selection){
  return group.products.find(p=>p.id===selection[group.id])||group.products[0];
}
