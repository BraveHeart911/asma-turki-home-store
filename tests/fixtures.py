"""Anonymous fixtures drawn by code: a floor plan (PNG and a two-page PDF), a wall photo and a sofa photo. Nobody's home."""
from PIL import Image,ImageDraw
import os
o=os.environ.get('FX','/tmp/')
p=Image.new('RGB',(1200,900),'#fff'); d=ImageDraw.Draw(p); d.rectangle((100,100,600,800),outline='#111',width=8); d.rectangle((600,100,1100,800),outline='#111',width=8); d.line((100,850,600,850),fill='#111',width=3); d.text((330,860),'500 cm',fill='#111'); p.save(o+'plan.png')
q=Image.new('RGB',(1200,900),'#fff'); ImageDraw.Draw(q).text((500,430),'page 2',fill='#111'); p.save(o+'plan.pdf',save_all=True,append_images=[q],resolution=100)
r=Image.new('RGB',(1200,1600),'#d9cfc4'); d=ImageDraw.Draw(r); d.rectangle((0,1300,1200,1600),fill='#8d7f72'); d.rectangle((500,500,710,797),fill='#fff',outline='#bbb'); r.save(o+'room.jpg',quality=90)
s=Image.new('RGB',(1600,1200),'#cfc7bd'); d=ImageDraw.Draw(s); d.rectangle((0,950,1600,1200),fill='#9a8b7d'); d.rounded_rectangle((240,420,1360,800),40,fill='#7f8b8d'); d.rounded_rectangle((200,640,1400,960),30,fill='#6d797b'); d.rounded_rectangle((300,640,1300,760),20,fill='#8d999b'); s.save(o+'sofa.jpg',quality=90)
