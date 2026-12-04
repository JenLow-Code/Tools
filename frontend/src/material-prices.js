import prices from "./material-prices.json";
export const materialPrice = id => Object.hasOwn(prices,id) ? prices[id] : null;
export function isPriceStale(price, now = Date.now()) {
  const observed = Date.parse(price?.observedAt ?? price?.checkedAt ?? "");
  return !Number.isFinite(observed) || now-observed > 48*3600000;
}
export function displayPrice(price, locale="fr") {
  if (!price || price.amount == null) return null;
  return new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",minimumFractionDigits:0,maximumFractionDigits:2}).format(price.amount);
}
