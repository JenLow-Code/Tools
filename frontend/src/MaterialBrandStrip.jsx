import React, {useState} from "react";
import {Pause, Play} from "lucide-react";
import {catalogueBrands} from "./material-brands.js";
import "./material-brand-strip.css";

const labels = {
  fr: ["Marques du catalogue","Mettre le défilement en pause","Reprendre le défilement"],
  en: ["Catalogue brands","Pause scrolling","Resume scrolling"],
  de: ["Marken im Katalog","Laufband anhalten","Laufband fortsetzen"],
  pt: ["Marcas do catálogo","Pausar a deslocação","Retomar a deslocação"],
};

export default function MaterialBrandStrip({products,locale}) {
  const [paused,setPaused] = useState(false);
  const brands = catalogueBrands(products,locale);
  const [name,pause,resume] = labels[locale] || labels.en;
  if (!brands.length) return null;
  const group = duplicate => (
    <ul className="material-brand-group" aria-hidden={duplicate || undefined}>
      {brands.map(brand => <li key={brand}>{brand}</li>)}
    </ul>
  );
  return (
    <section className="material-brand-strip" aria-label={name} data-paused={paused}
      style={{"--brand-duration": Math.max(25,brands.length*2.2)+"s"}}>
      <div className="material-brand-window">
        <div className="material-brand-track">{group(false)}{group(true)}</div>
      </div>
      <button className="material-brand-toggle" type="button"
        aria-label={paused?resume:pause} title={paused?resume:pause}
        onClick={()=>setPaused(v=>!v)}>
        {paused?<Play size={15} aria-hidden="true"/>:<Pause size={15} aria-hidden="true"/>}
      </button>
    </section>
  );
}
