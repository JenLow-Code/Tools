export function validMaterialReview(r){
 return !!r&&Number.isFinite(r.rating)&&r.rating>=1&&r.rating<=5&&Number.isSafeInteger(r.count)&&r.count>0&&typeof r.seller==="string"&&r.seller.length>0&&/^https:\/\//.test(r.url||"")&&/^\d{4}-\d{2}-\d{2}$/.test(r.checkedAt||"")&&["indexed","direct"].includes(r.method);
}
// A fixed neutral prior prevents tiny samples from dominating the ranking.
// Display the merchant's raw rating, never this adjusted score.
export const weightedReviewScore=r=>validMaterialReview(r)?(r.rating*r.count+4*20)/(r.count+20):null;

// A search index is historical evidence, not a current merchant verification.
export function currentMaterialReview(r,now=new Date()){
 if(!validMaterialReview(r)||r.method!=="direct")return false;
 const observed=Date.parse(r.checkedAt+"T00:00:00Z");
 if(!Number.isFinite(observed)||new Date(observed).toISOString().slice(0,10)!==r.checkedAt)return false;
 const today=Date.parse(now.toISOString().slice(0,10)+"T00:00:00Z");
 return observed<=today&&today-observed<=7*86400000;
}
