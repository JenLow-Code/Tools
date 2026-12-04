import reviews from "./material-reviews.json";
import {currentMaterialReview} from "./material-review-utils.js";
export const materialReview=id=>currentMaterialReview(reviews[id])?reviews[id]:null;
