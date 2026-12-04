// Explicit families: never merge products based on name similarity alone.
export const MATERIAL_FINISH_FAMILIES = [
  {id:"millenium-sd-180",model:"SD-180 StudioDesk",variants:[
    {id:"millenium-sd-180-b-studiodesk",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}},
    {id:"millenium-sd-180-n-studiodesk",color:"#b49370",labels:{fr:"Naturel",en:"Natural",de:"Natur",pt:"Natural"}}
  ]},
  {id:"millenium-sd-120",model:"SD-120 StudioDesk",variants:[
    {id:"millenium-sd-120-c-studiodesk",color:"#98482f",labels:{fr:"Bois rouge",en:"Reddish wood",de:"Rötliches Holz",pt:"Madeira avermelhada"}},
    {id:"millenium-sd-120-b-studiodesk",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}},
    {"id":"millenium-sd-120-w-studiodesk","color":"#f5f5f4","labels":{"fr":"Blanc","en":"White","de":"Weiß","pt":"Branco"}}
  ]},
  {id:"thomann-studio-table-xl-mkii",model:"Studio Table XL MKII",variants:[
    {id:"thomann-studio-table-xl-mkii-wood",color:"#735038",labels:{fr:"Bois",en:"Wood",de:"Holz",pt:"Madeira"}},
    {id:"thomann-studio-table-xl-mkii-black",color:"#28292b",labels:{fr:"Noir",en:"Black",de:"Schwarz",pt:"Preto"}}
  ]},
  {"id":"thomann-studio-table-l","model":"Studio Table L","variants":[{"id":"thomann-studio-table-l-wood","color":"#735038","labels":{"fr":"Bois","en":"Wood","de":"Holz","pt":"Madeira"}},{"id":"thomann-studio-table-l-black","color":"#28292b","labels":{"fr":"Noir","en":"Black","de":"Schwarz","pt":"Preto"}}]},
  {"id":"thomann-creative-desk-159","model":"Creative Desk 159","variants":[{"id":"thomann-creative-desk-159-oak","color":"#b99365","labels":{"fr":"Chêne","en":"Oak","de":"Eiche","pt":"Carvalho"}},{"id":"thomann-creative-desk-159-black","color":"#28292b","labels":{"fr":"Noir","en":"Black","de":"Schwarz","pt":"Preto"}}]},
  {"id":"wavebone-headquarter","model":"Headquarter Studio Desk","variants":[{"id":"wavebone-headquarter-wood","color":"#735038","labels":{"fr":"Bois","en":"Wood","de":"Holz","pt":"Madeira"}},{"id":"wavebone-headquarter-black","color":"#28292b","labels":{"fr":"Noir","en":"Black","de":"Schwarz","pt":"Preto"}},{"id":"wavebone-headquarter-woodgrain","color":"#e4d5b9","labels":{"fr":"Bois clair","en":"Light wood","de":"Helles Holz","pt":"Madeira clara"}},{"id":"wavebone-headquarter-white","color":"#f5f5f4","labels":{"fr":"Blanc","en":"White","de":"Weiß","pt":"Branco"}}]},
  {"id":"on-stage-ws7500","model":"WS7500","variants":[{"id":"on-stage-ws7500b","color":"#28292b","labels":{"fr":"Noir","en":"Black","de":"Schwarz","pt":"Preto"}},{"id":"on-stage-ws7500rb","color":"#91482e","labels":{"fr":"Bois de rose","en":"Rosewood","de":"Palisander","pt":"Pau-rosa"}},{"id":"on-stage-ws7500w","color":"#f5f5f4","labels":{"fr":"Blanc","en":"White","de":"Weiß","pt":"Branco"}}]},
  {"id":"zaor-onda-mkii-angled","model":"ONDA MKII Angled","variants":[{"id":"zaor-onda-mkii-angled-black","color":"#28292b","labels":{"fr":"Noir","en":"Black","de":"Schwarz","pt":"Preto"}},{"id":"zaor-onda-mkii-angled-cherry","color":"#a65024","labels":{"fr":"Cerisier et noir","en":"Cherry and black","de":"Kirschholz und Schwarz","pt":"Cerejeira e preto"}},{"id":"zaor-onda-mkii-angled-oak","color":"#c5a171","labels":{"fr":"Chêne et noir","en":"Oak and black","de":"Eiche und Schwarz","pt":"Carvalho e preto"}},{"id":"zaor-onda-mkii-angled-grey","color":"#9b9b97","labels":{"fr":"Gris et noir","en":"Grey and black","de":"Grau und Schwarz","pt":"Cinzento e preto"}}]}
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
