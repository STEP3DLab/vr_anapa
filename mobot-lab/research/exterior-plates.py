"""Paired model-only renders, identical archived pose, camera, crop and size."""
from pathlib import Path
import sys, json
from PIL import Image, ImageDraw

lab=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1])
for frame,versions,patches in [
    ('F6',('v18','v19'),[((158,193,439,707),'suspension'),((682,327,957,449),'mast'),((263,625,347,698),'eye')]),
    ('M02',('v18','v19'),[((98,46,257,322),'suspension'),((362,142,580,260),'mast'),((114,277,176,331),'eye')]),
    ('F9',('v18','v19'),[((141,65,349,495),'suspension'),((388,401,685,548),'mast')]),
    ('S04',('v31','v32'),[((849,22,919,158),'head'),((720,440,975,605),'pan')]),
    ('S06',('v31','v32'),[((42,14,112,150),'head'),((638,431,867,596),'pan')])
]:
    columns=[]
    for version in versions:
        img=Image.open(source/f'{version}-lab-{frame}.ppm').convert('RGB')
        tiles=[]
        for box,_ in patches:
            im=img.crop(box)
            # Preserve the entire source rectangle and use exactly the same
            # factor for each matching pair. Small features remain inspectable.
            s=min(380/im.width,355/im.height)
            tiles.append(im.resize((round(im.width*s),round(im.height*s)),Image.Resampling.LANCZOS))
        col=Image.new('RGB',(390,sum(t.height+6 for t in tiles)),(239,238,233))
        y=0
        for tile in tiles:
            col.paste(tile,((390-tile.width)//2,y));y+=tile.height+6
        columns.append(col)
        if version==versions[1] and frame in ('F6','S04'):
            img.thumbnail((760,570),Image.Resampling.LANCZOS)
            year=1986 if frame=='F6' else 1987
            img.save(lab/'media/posters'/f'{year}-{version}.webp',quality=92,method=6)
    out=Image.new('RGB',(784,columns[0].height),'#39474c');out.paste(columns[0]);out.paste(columns[1],(394,0))
    out.save(lab/'media/compare'/f'exterior-{frame.lower()}.webp',quality=94,method=6)

# Fifth-point controls on two independent native images. Draw only measured
# marks and model projections, with identical image coordinates in each row.
marks=json.loads((lab/'research/exterior-marks.json').read_text())['cheekPlane']
results=json.loads((lab/'research/exterior-results.json').read_text())['models']
proof=Image.new('RGB',(644,314),'#39474c')
for row,frame in enumerate(('S05','S08')):
    observed=marks[frame]
    for col,version in enumerate(('v31-lab','v32-lab')):
        tile=Image.new('RGB',(320,155),'#eeede8')
        draw=ImageDraw.Draw(tile)
        cx,cy=179,77
        point=lambda p:(cx+(p[0]-observed['blade'][0])*4,cy+(p[1]-observed['blade'][1])*4)
        tip=point(observed['tip'])
        candidate=point(results[version][frame]['bladeInCheek']['projected'])
        radius=4*observed['readPx'][-1]
        draw.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),outline='#968263',width=1)
        draw.line((tip,candidate),fill='#345b68',width=2)
        for u,v in [tip,candidate]:draw.ellipse((u-3,v-3,u+3,v+3),fill='#254c58')
        draw.line((cx-7,cy,cx+7,cy),fill='#ab552c',width=2)
        draw.line((cx,cy-7,cx,cy+7),fill='#ab552c',width=2)
        draw.text((10,9),frame+'  '+version,fill='#253a41')
        proof.paste(tile,(col*324,row*159))
proof.save(lab/'media/compare/exterior-blade-control.webp',lossless=True)
