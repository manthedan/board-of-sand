# sc-strip.py out x y w h cols a.png b.png ... : the same crop of many stills, side by side
import sys; from PIL import Image
o,x,y,w,h,c=sys.argv[1],*map(int,sys.argv[2:7]); f=sys.argv[7:]; W=Image.new('RGB',(w*c,h*((len(f)+c-1)//c)))
for i,p in enumerate(f): W.paste(Image.open(p).crop((x,y,x+w,y+h)),((i%c)*w,(i//c)*h))
W.save(o)
