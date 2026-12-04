import reviews from "./material-reviews.json";
import {validMaterialReview} from "./material-review-utils.js";
export const materialReview=id=>validMaterialReview(reviews[id])?reviews[id]:null;
