"""Derive a transparent navbar mark from the original JenLow artwork."""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
src = root / "public/assets/brand/logo-hardware.png"
dst = src.with_name("logo-hardware-transparent.png")
rgb = np.asarray(Image.open(src).convert("RGB"), dtype=np.float32)
# Navy matte and blue/cyan artwork are separated by their blue-red contrast.
# Preserve opaque source pixels; unmatte partially covered edge pixels.
bg = np.median(np.concatenate([rgb[:24].reshape(-1,3), rgb[-24:].reshape(-1,3), rgb[:,:24].reshape(-1,3), rgb[:,-24:].reshape(-1,3)]), axis=0)
delta = rgb[:,:,2] - rgb[:,:,0]
low = max(35.0, float(bg[2]-bg[0])+20.0)
alpha = np.clip((delta-low)/(180.0-low),0,1)
a = alpha[:,:,None]
fg = np.clip((rgb-(1-a)*bg)/np.maximum(a,1e-6),0,255)
rgba = np.concatenate([fg,a*255],axis=2).round().astype(np.uint8)
rgba[rgba[:,:,3]==0,:3] = 0
mark = Image.fromarray(rgba,"RGBA")
bounds = mark.getchannel("A").getbbox()
assert bounds and all((bounds[0]>0,bounds[1]>0,bounds[2]<mark.width,bounds[3]<mark.height))
mark = mark.crop(bounds)
mark.thumbnail((208,208),Image.Resampling.LANCZOS)
out = Image.new("RGBA",(256,256),(0,0,0,0))
out.paste(mark,((256-mark.width)//2,(256-mark.height)//2))
out.save(dst,optimize=True)
check = np.asarray(Image.open(dst))
assert np.all(check[[0,-1],:,3]==0) and np.all(check[:,[0,-1],3]==0)
assert np.count_nonzero(check[:,:,3]==255)>1000
assert np.count_nonzero(check[:,:,3]==0)>20000
print("Transparent original mark:", bounds, "->", dst.name, out.size)
