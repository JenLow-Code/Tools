// A reversible, scroll-linked scale. Reach full size by the time the directory
// enters the upper third of the viewport, or at the bottom of short pages.
export function categoryRevealScale({scrollY,sectionTop,viewportHeight,maxScroll,compactScale=.68,reducedMotion=false}){
  if(reducedMotion||maxScroll<=1)return 1;
  const end=Math.max(1,Math.min(maxScroll,sectionTop-viewportHeight*.32));
  const p=Math.max(0,Math.min(1,scrollY/end));
  const eased=p*p*(3-2*p);
  return compactScale+(1-compactScale)*eased;
}
