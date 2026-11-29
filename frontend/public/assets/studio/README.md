# Mon Studio photo assets

Use an eye-level, straight-on photograph of the exact model for each catalogue
product that can be placed in the scene. Remove the background completely,
including visible gaps inside the silhouette, and keep the product details and
original aspect ratio. Export a tightly cropped PNG or WebP with real alpha.

Put new equipment cutouts in `frontend/public/assets/studio/equipment/` using
a lowercase slug. In the catalogue record, point `scene_image_url` to that
asset, record the photo source, and set `scene_image_kind` to `photo`. Set
`scene_image_review_status` to `front_verified` after checking the model,
angle, transparency and image quality. Record verified dimensions for scale.
Select and place the model in Mon Studio to verify the result.

Room backdrops are separate from product images. Furniture has its own cutout
library. Objects awaiting a reviewed photo display a missing-photo label.
