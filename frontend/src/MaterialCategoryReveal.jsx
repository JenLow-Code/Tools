import React,{useLayoutEffect,useRef} from "react";
import {categoryOverviewScale,categoryRevealScale} from "./material-category-reveal.js";

export default function MaterialCategoryReveal({title,search,children}){
  const section=useRef(null);
  useLayoutEffect(()=>{
    const el=section.current;
    const grid=el.querySelector(".material-category-directory");
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile=window.matchMedia("(max-width:600px)");
    const tablet=window.matchMedia("(max-width:1150px)");
    let frame=0;
    const update=()=>{
      frame=0;
      const root=document.scrollingElement||document.documentElement;
      const y=Math.max(0,window.scrollY);
      const viewportHeight=window.innerHeight;
      const compactScale=mobile.matches ? .9 : tablet.matches ? .78 : categoryOverviewScale({
        viewportWidth:document.documentElement.clientWidth,viewportHeight,
        gridTop:grid.getBoundingClientRect().top+y,
        gridWidth:grid.offsetWidth,gridHeight:grid.offsetHeight
      });
      el.style.setProperty("--material-directory-compact",compactScale.toFixed(5));
      const scale=categoryRevealScale({
        scrollY:y,sectionTop:el.getBoundingClientRect().top+y,
        viewportHeight,maxScroll:Math.max(0,root.scrollHeight-viewportHeight),
        compactScale,
        reducedMotion:motion.matches
      });
      el.style.setProperty("--material-directory-scale",scale.toFixed(5));
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    update();
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule,{passive:true});
    window.addEventListener("pageshow",schedule);
    motion.addEventListener("change",schedule);
    const observer=new ResizeObserver(schedule);
    observer.observe(el);
    observer.observe(grid);
    if(el.previousElementSibling)observer.observe(el.previousElementSibling);
    const hero=el.parentElement?.querySelector(".page-hero");
    if(hero)observer.observe(hero);
    return ()=>{
      if(frame)cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      window.removeEventListener("pageshow",schedule);
      motion.removeEventListener("change",schedule);
    };
  },[]);
  return <section ref={section} id="equipment-list" className="material-category-home" aria-labelledby="material-home-heading">
    <h2 id="material-home-heading">{title}</h2>
    {search}
    <div className="material-category-directory">{children}</div>
  </section>;
}
