#!/usr/bin/env python3
"""Export the current RU/EN #source-brief to dated one-page PDF handouts.

Run from Python with lxml and ReportLab; Noto Sans and DejaVu Sans Bold TTF files are required.
Example: python tools/export-source-brief.py --date 20270102
The printable overview is sourced from the actual published HTML, not a
separately maintained copy. The PDF is a dated snapshot of that text.
"""
import argparse
from html import escape
from pathlib import Path
from urllib.parse import urljoin

from lxml import html
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

BASE = "https://step3dlab.github.io/vr_anapa/mobot-lab/"
INK = "#17324B"
BLUE = "#225984"
MUTED = "#53687B"
LINE = "#C8D9E6"
PANEL = "#F2F6FA"
WHITE = "#FFFFFF"

def one(node, cls):
    return node.xpath(f'.//*[contains(concat(" ",normalize-space(@class)," "), " {cls} ")]')[0]

def content(node):
    return " ".join(node.text_content().split())

def style(name, size, lead, color=INK, bold=False):
    return ParagraphStyle(name, fontName="NotoBold" if bold else "Noto",
                          fontSize=size, leading=lead, alignment=TA_LEFT,
                          textColor=colors.HexColor(color), spaceAfter=0)

def block(canvas, text, x, top, width, typ):
    p = Paragraph(text, typ)
    _, h = p.wrap(width, 1200)
    p.drawOn(canvas, x, top-h)
    return top-h

def link_markup(text, target):
    return f'<link href="{escape(target, quote=True)}" color="{BLUE}"><u>{escape(text)}</u></link>'

def generate(root, language, date, font_path, symbol_font):
    page = "archive-search.html" if language == "ru" else "archive-search-en.html"
    node = html.parse(str(root / page)).getroot().xpath('//*[@id="source-brief"]')[0]
    url = BASE + page + "#source-brief"
    display_date = content(one(node,"brief-date"))
    from datetime import datetime
    expected = datetime.strptime(date, "%Y%m%d")
    if language == "ru":
        assert display_date == expected.strftime("%d.%m.%Y"), "Date differs from HTML"
    else:
        assert display_date == f"{expected.day} {expected.strftime('%B %Y')}", "Date differs from HTML"
    output = root / "downloads" / f"mobot-source-brief-{date}-{language}.pdf"
    pdfmetrics.registerFont(TTFont("Noto", str(font_path / "NotoSans-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("NotoBold", str(font_path / "NotoSans-Bold.ttf")))
    # Noto Sans (base distribution) lacks the ≥ glyph; use an embedded
    # fallback instead of allowing the lower-bound qualifier to disappear.
    pdfmetrics.registerFont(TTFont("SymbolBold", str(symbol_font)))
    c = Canvas(str(output), pagesize=A4, pageCompression=1, invariant=1)
    c.setTitle(content(node.xpath('.//h2')[0])+" · Mobot Lab · "+display_date)
    c.setAuthor("RGSU Technopark · Mobot Lab")
    c.setSubject("Historical museum reconstruction — source evidence and limitations")
    width, height = A4
    m=34
    w=width-2*m
    c.setFillColor(colors.HexColor(INK))
    c.rect(0,height-8,width,8,fill=1,stroke=0)
    t=height-34
    t=block(c,escape(content(one(node,"kicker"))),m,t,w-100,style("kicker",10.5,13,BLUE,True))
    c.setFillColor(colors.HexColor(MUTED));c.setFont("Noto",9)
    c.drawRightString(width-m,t+3,display_date)
    t-=10
    t=block(c,escape(content(node.xpath('.//h2')[0])),m,t,w,style("title",20,25,INK,True))-8
    t=block(c,escape(content(one(node,"brief-intro"))),m,t,w,style("intro",10.6,15,MUTED))-16

    # Four numeric cards, one row. Measure the tallest label so that
    # different translations cannot collide.
    stats=one(node,"brief-stats").xpath('./div')
    assert len(stats)==4
    gap=8; sw=(w-3*gap)/4
    label_style=style("label",9,12,MUTED)
    ph=40+max(Paragraph(escape(content(stat.xpath("./span")[0])),label_style).wrap(sw-18,1000)[1] for stat in stats)
    for i,stat in enumerate(stats):
        x=m+i*(sw+gap)
        c.setStrokeColor(colors.HexColor(LINE));c.setFillColor(colors.HexColor(PANEL))
        c.roundRect(x,t-ph,sw,ph,6,fill=1,stroke=1)
        number=escape(content(stat.xpath('./b')[0])).replace("≥",'<font name="SymbolBold">≥</font>')
        y=block(c,number,x+9,t-8,sw-18,style("number",19,23,BLUE,True))-1
        y=block(c,escape(content(stat.xpath('./span')[0])),x+9,y,sw-18,label_style)
        assert y>=t-ph+5, f"Metric {i} overflows"
    t-=ph+18

    # Two columns with matched heights for each row. Source record links are
    # absolute HTTPS targets so they work in the downloaded PDF away from site.
    facts=one(node,"brief-evidence").xpath('./li')
    assert len(facts)==4
    cw=(w-12)/2
    s_kind=style("kind",9.5,12,BLUE,True)
    s_title=style("cardtitle",12,15.7,INK,True)
    s_body=style("cardtext",11,15.4,INK)
    s_link=style("record",10,13,BLUE,True)
    for row in range(2):
        pieces=[]
        for fact in facts[2*row:2*row+2]:
            a=fact.xpath('./a')[0]
            texts=[(escape(content(one(fact,"brief-kind"))),s_kind),
                   (escape(content(fact.xpath('./h3')[0])),s_title),
                   (escape(content(fact.xpath('./p')[0])),s_body),
                   (link_markup(content(a),urljoin(BASE,a.attrib["href"])),s_link)]
            pieces.append(texts)
        cardh=max(sum(Paragraph(v,s).wrap(cw-24,2000)[1] for v,s in p)+40 for p in pieces)
        for k,p in enumerate(pieces):
            x=m+k*(cw+12)
            c.setFillColor(colors.HexColor(WHITE));c.setStrokeColor(colors.HexColor(LINE))
            c.roundRect(x,t-cardh,cw,cardh,7,fill=1,stroke=1)
            y=t-10
            for value,typ in p:
                y=block(c,value,x+12,y,cw-24,typ)-6
            assert y>=t-cardh+2, "Card overflow"
        t-=cardh+10
    t-=3
    boundary=one(node,"brief-boundary")
    a=boundary.xpath('./a')[0]
    note=escape(content(boundary).removesuffix(content(a)).strip())+" "+link_markup(content(a),urljoin(BASE,a.attrib["href"]))
    note_s=style("caveat",10.5,14.8,INK)
    nh=Paragraph(note,note_s).wrap(w-28,1000)[1]+24
    c.setFillColor(colors.HexColor(PANEL));c.roundRect(m,t-nh,w,nh,5,fill=1,stroke=0)
    c.setFillColor(colors.HexColor(BLUE));c.rect(m,t-nh,3,nh,fill=1,stroke=0)
    block(c,note,m+14,t-12,w-28,note_s)
    t-=nh+12
    t=block(c,escape(content(one(node,"brief-next"))),m,t,w,style("next",10.5,14.8,INK))-10

    # QR and source text are redundant ways to reopen the exact online brief.
    rule_y=96
    assert t>=rule_y+5, f"Footer collision ({language}: {t})"
    c.setStrokeColor(colors.HexColor(LINE));c.line(m,rule_y,width-m,rule_y)
    qr=QrCodeWidget(url)
    b=qr.getBounds();size=70;scale=size/(b[2]-b[0])
    drawing=Drawing(size,size,transform=[scale,0,0,scale,0,0]);drawing.add(qr)
    renderPDF.draw(drawing,c,width-m-size,24)
    c.linkURL(url,(width-m-size,24,width-m,94),relative=0)
    footer_title="Открыть справку и источники" if language=="ru" else "Open the evidence brief and sources"
    y=block(c,link_markup(footer_title,url),m,rule_y-10,w-82,style("foot",9.7,12,BLUE,True))-4
    block(c,escape(url.removeprefix("https://")),m,y,w-86,style("url",8,10,MUTED))
    c.setFillColor(colors.HexColor(MUTED));c.setFont("Noto",8)
    c.drawString(m,20,"RGSU TECHNOPARK  /  MOBOT LAB     ·     1 / 1")
    c.showPage();c.save()
    print(output, "footer clearance:",round(t-rule_y,1))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--date", required=True, help="Snapshot date YYYYMMDD; must match both HTML pages")
    parser.add_argument("--fonts", type=Path, default=Path("/usr/share/fonts/truetype/noto"))
    parser.add_argument("--symbol-font", type=Path, default=Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    (root/"downloads").mkdir(exist_ok=True)
    for language in ("ru","en"):
        generate(root,language,args.date,args.fonts,args.symbol_font)

if __name__=="__main__":
    main()
