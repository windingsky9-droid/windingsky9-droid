"""Cut the person out of the head-and-shoulders portrait, locally:
MediaPipe's selfie multiclass model gives a coarse person/hair/skin map, then closed-form
matting (pymatting) refines the hair edges. Nothing leaves this machine."""
import numpy as np, cv2, mediapipe as mp
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision
from PIL import Image
from pymatting import estimate_alpha_cf, estimate_foreground_ml

src = np.array(Image.open("portrait.jpg").convert("RGB"))
H, W = src.shape[:2]
seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
    base_options=mpt.BaseOptions(model_asset_path="selfie_multiclass.tflite"),
    output_category_mask=True, output_confidence_masks=True))
res = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=src))
conf = [m.numpy_view().astype(np.float32).reshape(H, W) for m in res.confidence_masks]
print("classes", len(conf), [round(float(c.mean()), 3) for c in conf])
person = 1.0 - conf[0]
# trimap: sure foreground, sure background, and a band in between for the matting to solve
fg = cv2.erode((person > 0.85).astype(np.uint8), np.ones((9, 9), np.uint8))
bg = cv2.erode((person < 0.15).astype(np.uint8), np.ones((15, 15), np.uint8))
tri = np.full((H, W), 0.5, np.float64); tri[fg > 0] = 1.0; tri[bg > 0] = 0.0
img = src.astype(np.float64) / 255.0
alpha = estimate_alpha_cf(img, tri)
fgc = estimate_foreground_ml(img, alpha)
np.save("alpha.npy", alpha.astype(np.float32)); np.save("fg.npy", fgc.astype(np.float32))
np.save("skin.npy", (conf[2] + conf[3]).astype(np.float32)); np.save("face.npy", conf[3].astype(np.float32))
np.save("hair.npy", conf[1].astype(np.float32))
# check image: cutout over magenta, and the trimap
chk = (fgc * alpha[..., None] + np.array([1.0, 0.0, 1.0]) * (1 - alpha[..., None]))
row = np.concatenate([chk, np.repeat(tri[..., None], 3, 2)], 1)
Image.fromarray((np.clip(row, 0, 1) * 255).astype(np.uint8)).resize((768, 384)).save("check_cutout.jpg", quality=88)
print("ok", alpha.min(), alpha.max(), float((alpha > 0.5).mean()))
