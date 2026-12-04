// Separate series by merchant, exact configuration and URL. Never bridge missing days.
export function priceSeries(rows){
 const groups=new Map();
 for(const p of rows){
  const key=JSON.stringify([p.seller,p.url,p.unit,p.brand,p.model]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(p);
 }
 return [...groups.values()].map(g=>g.sort((a,b)=>a.checkedAt.localeCompare(b.checkedAt)));
}
export function consecutiveSegments(rows){
 const segments=[];
 for(const p of rows){
  const last=segments.at(-1)?.at(-1);
  if(!last||Date.parse(p.checkedAt)-Date.parse(last.checkedAt)!==86400000)segments.push([p]);
  else segments.at(-1).push(p);
 }
 return segments;
}
