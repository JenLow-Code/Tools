// Evidence-backed capability profiles; absent values mean unknown, never false.
const VERIFIED={
 'focusrite-scarlett-2i2-4th':{micIn:true,phantom48:true,lineOut:['TRS'],headphoneOut:['jack6'],instrumentIn:true,micInputCount:2,lineOutputCount:2,headphoneOutputCount:1,source:'https://userguides.focusrite.com/hc/en-gb/articles/19640392541202-Scarlett-2i2-4th-Gen-Specifications'},
 'focusrite-scarlett-18i20-4th':{micIn:true,phantom48:true,lineOut:['TRS'],headphoneOut:['jack6'],instrumentIn:true,micInputCount:8,lineOutputCount:10,headphoneOutputCount:2,digitalOut:['ADAT','SPDIF_COAX','MIDI_DIN'],digitalIn:['ADAT','SPDIF_COAX','MIDI_DIN'],source:'https://userguides.focusrite.com/hc/en-gb/articles/21616107507218-Scarlett-18i20-4th-Gen-Specifications'},
 'audient-id4-mkii':{micIn:true,phantom48:true,instrumentIn:true,lineOut:['TRS'],headphoneOut:['jack3','jack6'],micInputCount:1,lineOutputCount:2,source:'https://docs.audient.com/id4/hardware-connections/'},
 'audient-id14-mkii':{micIn:true,phantom48:true,instrumentIn:true,lineOut:['TRS'],headphoneOut:['jack3','jack6'],micInputCount:2,lineOutputCount:4,digitalIn:['ADAT','SPDIF_OPTICAL'],source:'https://docs.audient.com/id14/front-panel/'},
 'ssl-2-plus-mkii':{micIn:true,phantom48:true,instrumentIn:true,lineOut:['TRS'],headphoneOut:['jack6'],micInputCount:2,lineOutputCount:4,headphoneOutputCount:2,digitalIn:['MIDI_DIN'],digitalOut:['MIDI_DIN'],source:'https://www.solidstatelogic.com/products/ssl-2-plus-mkii'},
 'lewitt-connect-2':{micIn:true,phantom48:true,instrumentIn:true,micInputCount:1,source:'https://www.lewitt-audio.com/connect-2'}
};
export function productPorts(product){if(!product)return {};const s=product.specs||{},c=product.category,connection=s.Connectique||s.Connexions||'',out={};if(VERIFIED[product.legacyKey||product.id]){const {source,...p}=VERIFIED[product.legacyKey||product.id];return p;}
 if(c==='microphones'&&/XLR/i.test(connection)){out.micOut=true;if(/48\s*V|P48/i.test(connection+' '+(s.Alimentation||'')))out.phantomRequired=true;else if(/^Dynamique/i.test(s.Type||''))out.phantomRequired=false;}
 if(c==='monitoring'&&/bi-amplifi|tri-amplifi|actives?|amplifiée/i.test(s.Architecture||'')&&!/ensemble|système|une enceinte amplifiée/i.test(s.Architecture||'')){out.active=true;out.lineIn=['XLR','TRS','RCA'].filter(x=>new RegExp(x,'i').test(connection));if(!out.lineIn.length)delete out.lineIn;}
 if(c==='casques'&&/Jack 3,5 mm/i.test(connection))out.headphoneIn=/adaptateur 6,3 mm/i.test(connection)?['jack3','jack6']:['jack3'];
 return out;
}
export function evidence(product){return VERIFIED[product?.legacyKey||product?.id]?.source||product?.sources?.[0]?.url||null;}
const result=(status,rule,detail,accessories=[])=>({status,rule,detail,accessories});
const known=(p,k)=>Object.hasOwn(p,k);
export function assess(a,b){
 let x=a.ports||{},y=b.ports||{};
 if((known(y,'micOut')&&known(x,'micIn'))||(known(y,'instrumentOut')&&known(x,'instrumentIn'))||(known(y,'lineOut')&&known(x,'lineIn'))||(known(y,'headphoneOut')&&known(x,'headphoneIn'))||(known(y,'digitalOut')&&known(x,'digitalIn'))||(known(y,'videoOut')&&known(x,'videoIn'))) [x,y]=[y,x];
 if(known(x,'micOut')&&known(y,'micIn')){
  if(!x.micOut||!y.micIn)return result('incompatible','Microphone XLR','Pas de liaison XLR micro directe déclarée.');
  if(x.phantomRequired===true&&y.phantom48===false)return result('incompatible','Microphone XLR','Le micro exige 48 V, indisponible sur cette entrée.',['Préampli / alimentation fantôme adaptée']);
  if(x.phantomRequired===true&&y.phantom48===true)return result('compatible','Microphone XLR','Entrée micro XLR et 48 V disponibles. Activer le 48 V uniquement conformément aux manuels.',['Câble XLR symétrique']);
  if(x.phantomRequired===false)return result('compatible','Microphone XLR','Connexion micro XLR possible sans alimentation fantôme; gain et niveau restent à vérifier.',['Câble XLR symétrique']);
  return result('unknown','Microphone XLR','Alimentation requise ou disponible non documentée.');
 }
 if(known(x,'instrumentOut')&&known(y,'instrumentIn'))return x.instrumentOut&&y.instrumentIn?result('compatible','Instrument / Hi-Z','Entrée instrument haute impédance disponible; niveau à vérifier.',['Câble instrument TS']):result('incompatible','Instrument / Hi-Z','Pas de connexion instrument directe documentée.');
 if(Array.isArray(x.lineOut)&&Array.isArray(y.lineIn)){
  if(y.active!==true)return result(y.active===false?'incompatible':'unknown','Sortie ligne / enceinte','Amplification nécessaire ou non documentée.',['Amplificateur adapté']);
  const pairs=x.lineOut.flatMap(o=>y.lineIn.map(i=>[o,i]));const pair=pairs.find(([o,i])=>o===i&&o!=='RCA')||pairs.find(([o,i])=>['TRS','XLR','RCA'].includes(o)&&['TRS','XLR','RCA'].includes(i));
  if(!pair)return result('incompatible','Sortie ligne / enceinte','Aucun connecteur analogique compatible déclaré.');
  return result(pair.includes('RCA')?'conditional':'compatible','Sortie ligne / enceinte','Liaison analogique de niveau ligne possible; vérifier niveaux et câblage, puis calibrer.',['Câble '+pair.join(' → ')+(pair.includes('RCA')?' (asymétrique)':' symétrique')]);
 }
 if(Array.isArray(x.headphoneOut)&&Array.isArray(y.headphoneIn)){if(!x.headphoneOut.length||!y.headphoneIn.length)return result('incompatible','Casque','Sortie ou entrée casque absente.');const same=x.headphoneOut.find(k=>y.headphoneIn.includes(k));return same?result('compatible','Casque','Connectique casque compatible; impédance et puissance non évaluées.') :result('conditional','Casque','Adaptateur jack nécessaire; vérifier puissance et impédance.',['Adaptateur jack adapté']);}
 for(const [out,inp,label] of [['digitalOut','digitalIn','Numérique / MIDI'],['videoOut','videoIn','Écran vidéo']]){if(Array.isArray(x[out])&&Array.isArray(y[inp])){const same=x[out].find(p=>y[inp].includes(p));if(!same)return result('incompatible',label,'Aucun protocole ou connecteur commun documenté. Un convertisseur peut être nécessaire.');return result('conditional',label,'Liaison '+same+' possible; vérifier '+(label==='Écran vidéo'?'résolution, fréquence et version du port.':'sens, fréquence, synchronisation ou configuration MIDI selon le protocole.'),['Câble '+same]);}}
 return result('unknown','Données manquantes','Aucune liaison documentée dans ce moteur; renseigner les ports et consulter les manuels.');
}
export function complements(item,products,owned=new Set()){return products.filter(p=>!owned.has(p.id)&&p.id!==item.productId).map(p=>({product:p,...assess(item,{ports:productPorts(p)})})).filter(p=>p.status==='compatible').slice(0,6);}

export function assessBundle(hub,devices){const links=devices.map(item=>({item,...assess(hub,item)}));const ports=hub.ports||{},micCount=devices.filter(i=>i.ports?.micOut===true).length;const known=typeof ports.micInputCount==='number';return {links,micCount,micCapacity:known?ports.micInputCount:null,micStatus:!micCount?'not_applicable':!known?'unknown':micCount>ports.micInputCount?'incompatible':'compatible'};}
export function isManual(item,product){const a=item.ports||{},b=productPorts(product);const keys=new Set([...Object.keys(a),...Object.keys(b)]);return !product||[...keys].some(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));}
