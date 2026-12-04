// The ticker follows the approved public catalogue, not a second brand registry.
export function catalogueBrands(products, locale="fr") {
  const unique = new Map();
  for (const product of products) {
    for (const raw of String(product.brand ?? "").split(/\s*\/\s*/)) {
      const name = raw.trim();
      if (!name) continue;
      const label = /^hedd(?: audio)?$/i.test(name) ? "HEDD Audio" : name;
      const key = label.normalize("NFKC").toLowerCase();
      if (!unique.has(key)) unique.set(key, label);
    }
  }
  return [...unique.values()].sort(new Intl.Collator(locale,{sensitivity:"base",numeric:true}).compare);
}
