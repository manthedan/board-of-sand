#!/bin/sh
# tools/sc-crop.sh hash out x y w h [js] : a big still and a crop of it
node tools/look.mjs "$1" "shots/$2.png" 2200 1500 1 "$7" && python3 -c "
from PIL import Image
im=Image.open('shots/$2.png').crop(($3,$4,$3+$5,$4+$6)); im.save('shots/$2-c.png')"
