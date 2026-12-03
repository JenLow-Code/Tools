import React from "react";
import {ArrowUpRight} from "lucide-react";
import {materialPrice,displayPrice,isPriceStale} from "./material-prices.js";
import {useT} from "./i18n.jsx";
const UNIT={single:"per unit",pair:"per pair",bundle:"per bundle",license:"per license"};
export default function MaterialPrice({product}) {
  const {t,locale}=useT();
  const offer=materialPrice(product.id);
  if (!offer) return null;
  const stale=isPriceStale(offer);
  const indexed=offer.reviewMethod==="direct_page_indexed";
  const label=offer.status==="free"?"Free":offer.amount==null?"Price unconfirmed":null;
  const shipping=offer.delivery==="digital"?"Digital download":offer.delivery==="free"?"Free delivery (mainland France)":"Shipping to be confirmed";
  const status=stale?"Price needs refreshing":indexed?"Indicative price (indexed page)":offer.status==="listed"?"Availability to confirm":offer.status==="unverified"?"No confirmed offer in EUR":offer.status==="free"?"Official download":offer.availableOfferCount>1?"Lowest verified available price":"Price observed at seller";
  return <div className="material-price" data-price-status={offer.status}>
    <div className="material-price-top">
      <div className="material-price-value">
        <span className="material-price-kicker">{t(status)}</span>
        <strong>{label?t(label):displayPrice(offer,locale)}</strong>
        {offer.amount>0&&<span className="material-price-unit">{t(UNIT[offer.unit])}</span>}
      </div>
      <a className="material-buy-link" href={offer.url} target="_blank" rel="noopener noreferrer" aria-label={t("Where to buy")+" — "+product.brand+" "+product.model}>
        {t("Where to buy")} <ArrowUpRight size={15} aria-hidden="true"/>
      </a>
    </div>
    <div className="material-price-meta">
      <span>{offer.seller}{offer.linkType==="comparison"?" · "+t("Comparison source"):""}</span>
      {offer.amount!==null&&<span>{t(shipping)}</span>}
      <span>{t("Checked {date}",{date:new Intl.DateTimeFormat(locale,{dateStyle:"short",...(offer.observedAt?{timeStyle:"short"}:{}),timeZone:"Europe/Paris"}).format(new Date(offer.observedAt||offer.checkedAt))})}</span>{offer.verifiedOfferCount>0&&<span>{t("{n} verified offers",{n:offer.verifiedOfferCount})}</span>}
      {offer.sourceUrl!==offer.url&&<a href={offer.sourceUrl} target="_blank" rel="noopener noreferrer">{t("Price source")} ↗</a>}
      {offer.deliverySource&&offer.delivery==="unknown"&&<a href={offer.deliverySource} target="_blank" rel="noopener noreferrer">{t("Delivery terms")} ↗</a>}
    </div>
  </div>;
}
