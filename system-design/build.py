"""Build the PDF, Markdown and editable SVG/Mermaid diagrams.

Requires Python 3 and reportlab. Run from any directory with: python build.py
"""
from pathlib import Path
from html import escape
import math
import re
import json
import copy
import os
import reportlab
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer,
                               PageBreak, Table, TableStyle, KeepTogether)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.graphics.shapes import Drawing, Rect, Line, PolyLine, Polygon, String
from reportlab.graphics import renderSVG
from diagram_specs import DIAGRAMS

# Embed fonts to avoid viewer-specific substitution. AASPAAS_FONT_DIR can point
# to an installed Liberation font folder on another machine.
font_dir=Path(os.environ.get('AASPAAS_FONT_DIR','/Users/deepak/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/Resources/fonts/truetype'))
fallback=Path(reportlab.__file__).resolve().parent/'fonts'
for name,filename,alternate in [('AaspaasSans','LiberationSans-Regular.ttf','Vera.ttf'),('AaspaasSansBold','LiberationSans-Bold.ttf','VeraBd.ttf'),('AaspaasMono','LiberationMono-Regular.ttf','Vera.ttf')]:
    file=font_dir/filename
    if not file.exists():file=fallback/alternate
    pdfmetrics.registerFont(TTFont(name,str(file)))
pdfmetrics.registerFontFamily('AaspaasSans',normal='AaspaasSans',bold='AaspaasSansBold',italic='AaspaasSans',boldItalic='AaspaasSansBold')
pdfmetrics.registerFontFamily('AaspaasMono',normal='AaspaasMono',bold='AaspaasMono',italic='AaspaasMono',boldItalic='AaspaasMono')

BASE=Path(__file__).resolve().parent
OUT=BASE/'output'/'pdf'
DIAG=BASE/'diagrams'
OUT.mkdir(parents=True,exist_ok=True)
DIAG.mkdir(exist_ok=True)
INK=colors.HexColor('#242B2C')
RUST=colors.HexColor('#B34629')
SUB=colors.HexColor('#5D6764')
LINE=colors.HexColor('#D9DEDA')
PAPER=colors.HexColor('#FAF8F5')

def wrapped(text,width,font='AaspaasSans',size=9):
    lines=[]
    from reportlab.pdfbase.pdfmetrics import stringWidth
    for explicit in text.split('\n'):
        words=explicit.split();line=''
        for word in words:
            trial=(line+' '+word).strip()
            if stringWidth(trial,font,size)>width and line:
                lines.append(line);line=word
            else:line=trial
        lines.append(line)
    return lines

def arrow(d,points,height,label='',label_pos=None,dashed=False):
    points=[(x,height-y) for x,y in points]
    flat=[v for pt in points for v in pt]
    kw=dict(strokeColor=SUB,strokeWidth=.9,fillColor=None)
    if dashed:kw['strokeDashArray']=[3,2]
    d.add(PolyLine(flat,**kw))
    end=points[-1]
    prior=next((p for p in reversed(points[:-1]) if p!=end),points[0])
    a=math.atan2(end[1]-prior[1],end[0]-prior[0]);n=5
    tip=[end[0],end[1],end[0]-n*math.cos(a-.45),end[1]-n*math.sin(a-.45),end[0]-n*math.cos(a+.45),end[1]-n*math.sin(a+.45)]
    d.add(Polygon(tip,fillColor=SUB,strokeColor=SUB,strokeWidth=.4))
    if label:
        x,y=label_pos if label_pos else ((points[0][0]+end[0])/2,height-(points[0][1]+end[1])/2)
        y=height-y
        from reportlab.pdfbase.pdfmetrics import stringWidth
        w=stringWidth(label,'AaspaasSans',8.2)
        d.add(Rect(x-w/2-3,y-3,w+6,12,fillColor=colors.white,strokeColor=None))
        d.add(String(x,y,label,fontName='AaspaasSans',fontSize=8.2,fillColor=SUB,textAnchor='middle'))

def draw_graph(spec):
    h=spec['height'];d=Drawing(500,h)
    nodes={b['id']:b for b in spec['boxes']}
    for r in spec.get('regions',[]):
        d.add(Rect(r['x'],h-r['y']-r['h'],r['w'],r['h'],rx=5,ry=5,fillColor=colors.white,strokeColor=LINE,strokeWidth=1,strokeDashArray=[3,3]))
        d.add(String(r['x']+10,h-r['y']-12,r['label'],fontName='AaspaasSans',fontSize=8,fillColor=SUB))
    def anchor(s):
        id,side=s.split(':');b=nodes[id];x,y,w,bh=b['x'],b['y'],b['w'],b['h']
        return {'N':(x+w/2,y),'S':(x+w/2,y+bh),'W':(x,y+bh/2),'E':(x+w,y+bh/2)}[side]
    for e in spec.get('edges',[]):
        arrow(d,e['points'] or [anchor(e['a']),anchor(e['b'])],h,e['label'],e['label_pos'],e['dashed'])
    for b in spec['boxes']:
        x,y,w,bh=b['x'],b['y'],b['w'],b['h']
        d.add(Rect(x,h-y-bh,w,bh,rx=5,ry=5,fillColor=colors.HexColor('#F8EEE7') if b['accent'] else PAPER,strokeColor=RUST if b['accent'] else LINE,strokeWidth=.9))
        lines=wrapped(b['label'],w-14,size=9)
        lead=11.4
        top=h-y-bh/2+(len(lines)-1)*lead/2-3
        for i,line in enumerate(lines):
            d.add(String(x+w/2,top-i*lead,line,fontName='AaspaasSansBold' if i==0 else 'AaspaasSans',fontSize=9,fillColor=INK,textAnchor='middle'))
    return d

def draw_sequence(spec):
    actors=spec['actors'];events=spec['events'];h=65+len(events)*28
    d=Drawing(500,h);xs=[55+i*(390/(len(actors)-1)) for i in range(len(actors))]
    for i,name in enumerate(actors):
        x=xs[i]
        d.add(Line(x,h-40,x,5,strokeColor=LINE,strokeWidth=.8,strokeDashArray=[3,3]))
        d.add(Rect(x-51,h-36,102,32,rx=4,ry=4,fillColor=PAPER,strokeColor=LINE,strokeWidth=.8))
        d.add(String(x,h-23,name,fontName='AaspaasSansBold',fontSize=9.2,textAnchor='middle',fillColor=INK))
    for i,(a,b,label) in enumerate(events):
        y=65+i*28
        arrow(d,[(xs[a],y),(xs[b],y)],h)
        width=max(abs(xs[b]-xs[a])-12,110)
        lines=wrapped(label,width,size=8.1)
        lx=(xs[a]+xs[b])/2
        for j,line in enumerate(lines):
            ty=h-y+5+(len(lines)-j-1)*9
            from reportlab.pdfbase.pdfmetrics import stringWidth
            tw=stringWidth(line,'AaspaasSans',8.1)
            d.add(Rect(lx-tw/2-2,ty-1,tw+4,9,fillColor=colors.white,strokeColor=None))
            d.add(String(lx,ty,line,fontName='AaspaasSans',fontSize=8.1,textAnchor='middle',fillColor=INK))
    return d

DRAWINGS={}
for spec in DIAGRAMS:
    visual=copy.deepcopy(spec)
    if spec['id'] in ['04-identity-er','05-community-er','10-growth']:
        factor=.82 if spec['id']=='04-identity-er' else .72
        visual['height']*=factor
        for b in visual['boxes']:
            b['y']*=factor;b['h']*=factor
        for e in visual.get('edges',[]):
            if e['points']:e['points']=[[x,y*factor] for x,y in e['points']]
            if e['label_pos']:e['label_pos'][1]*=factor
    drawing=draw_sequence(visual) if spec.get('kind')=='sequence' else draw_graph(visual)
    DRAWINGS[spec['id']]=drawing
    renderSVG.drawToFile(drawing,str(DIAG/(spec['id']+'.svg')))
    (DIAG/(spec['id']+'.mmd')).write_text(spec['mermaid'].strip()+'\n')
(DIAG/'index.json').write_text(json.dumps([{k:v for k,v in s.items() if k in ['id','title']} for s in DIAGRAMS],indent=2))

content=(BASE/'content.md').read_text()
md=content
for spec in DIAGRAMS:
    marker='<!-- diagram:'+spec['id']+' -->'
    md=md.replace(marker,'**'+spec['title']+'**\n\n```mermaid\n'+spec['mermaid'].strip()+'\n```\n\n[Editable SVG](diagrams/'+spec['id']+'.svg)')
(BASE/'aaspaas-system-design.md').write_text(md)

PAGE_W,PAGE_H=A4
M=48;WIDTH=PAGE_W-2*M
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='KTitle',fontName='AaspaasSansBold',fontSize=32,leading=36,textColor=colors.black,spaceAfter=15))
styles.add(ParagraphStyle(name='KSub',fontName='AaspaasSans',fontSize=14,leading=19,textColor=SUB,spaceAfter=8))
styles.add(ParagraphStyle(name='KMeta',fontName='AaspaasSans',fontSize=9.2,leading=13,textColor=SUB,spaceAfter=23))
styles.add(ParagraphStyle(name='KHeading',fontName='AaspaasSansBold',fontSize=21,leading=26,textColor=colors.black,spaceAfter=17,keepWithNext=True))
styles.add(ParagraphStyle(name='KNav',parent=styles['KHeading']))
styles.add(ParagraphStyle(name='KBody',fontName='AaspaasSans',fontSize=10.4,leading=14.4,textColor=INK,spaceAfter=9,splitLongWords=True))
styles.add(ParagraphStyle(name='KBullet',parent=styles['KBody'],leftIndent=12,firstLineIndent=-9,spaceAfter=7))
styles.add(ParagraphStyle(name='KCaption',fontName='AaspaasSansBold',fontSize=9.8,leading=13,textColor=INK,spaceAfter=10,keepWithNext=True))
styles.add(ParagraphStyle(name='KCell',fontName='AaspaasSans',fontSize=9.2,leading=12.5,textColor=INK,spaceAfter=0,splitLongWords=True))
styles.add(ParagraphStyle(name='KCellHead',parent=styles['KCell'],fontName='AaspaasSansBold',textColor=colors.white))
styles.add(ParagraphStyle(name='KRef',parent=styles['KBody'],fontSize=9.2,leading=13.3,spaceAfter=10,wordWrap='CJK'))

def markup(s):
    s=escape(s)
    s=re.sub(r'`([^`]+)`',lambda m:'<font name="AaspaasMono" size="9">'+m[1]+'</font>',s)
    s=re.sub(r'\*\*([^*]+)\*\*',r'<b>\1</b>',s)
    s=re.sub(r'(https://[^\s]+)',r'<link href="\1" color="#B34629">\1</link>',s)
    return s

class Book(BaseDocTemplate):
    def afterFlowable(self,f):
        if isinstance(f,Paragraph) and f.style.name=='KHeading':
            text=f.getPlainText();key='chapter-'+text[:2]
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text,key,level=0,closed=False)
            self.notify('TOCEntry',(0,text,self.page,key))

def page_art(c,doc):
    c.saveState()
    if doc.page>1:
        c.setFont('AaspaasSans',8);c.setFillColor(SUB)
        c.drawString(M,PAGE_H-28,'AASPAAS  /  SYSTEM DESIGN')
    c.setFont('AaspaasSans',8);c.setFillColor(SUB)
    c.drawString(M,27,'Proposed architecture  |  Version 1.0  |  25 October 2026')
    c.drawRightString(PAGE_W-M,27,str(doc.page))
    c.restoreState()

doc=Book(str(OUT/'aaspaas-system-design.pdf'),pagesize=A4,leftMargin=M,rightMargin=M,topMargin=48,bottomMargin=45,title='Aaspaas System Design',author='Aaspaas',subject='Low cost community application architecture and implementation guide')
doc.addPageTemplates(PageTemplate(id='main',frames=[Frame(M,45,WIDTH,PAGE_H-93,leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)],onPage=page_art))

def make_table(rows):
    headers=rows[0];cols=len(headers)
    if cols==5:weights=[.27,.105,.18,.21,.235]
    elif cols==3:weights=[.23,.34,.43]
    elif headers[0]=='Method and route':weights=[.55,.45]
    else:weights=[.32,.68]
    data=[[Paragraph(markup(cell),styles['KCellHead' if i==0 else 'KCell']) for cell in row] for i,row in enumerate(rows)]
    t=Table(data,colWidths=[WIDTH*w for w in weights],repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),INK),('VALIGN',(0,0),(-1,-1),'MIDDLE'),
        ('GRID',(0,0),(-1,-1),.45,LINE),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),
        ('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,PAPER])]))
    return t

story=[];lines=content.splitlines();i=0;first=True;toc_added=False
while i<len(lines):
    line=lines[i].strip()
    if not line:i+=1;continue
    if line.startswith('# '):story.append(Paragraph(markup(line[2:]),styles['KTitle']));i+=1;continue
    if line.startswith('Learning guide'):
        story.append(Paragraph(line,styles['KSub']));i+=1;continue
    if line.startswith('Version 1.0'):
        story.append(Paragraph(line,styles['KMeta']));i+=1;continue
    if line.startswith('## '):
        if not first:
            story.append(PageBreak())
            if not toc_added:
                story.append(Paragraph('Contents',styles['KNav']))
                toc=TableOfContents();toc.levelStyles=[ParagraphStyle(name='KTOC',fontName='AaspaasSans',fontSize=10.6,leading=17.6,leftIndent=0,firstLineIndent=0,textColor=INK,spaceAfter=4)]
                story.append(toc);story.append(PageBreak());toc_added=True
        first=False;story.append(Paragraph(markup(line[3:]),styles['KHeading']));i+=1;continue
    if line.startswith('<!-- diagram:'):
        id=line[len('<!-- diagram:'):].split(' -->')[0]
        spec=next(s for s in DIAGRAMS if s['id']==id)
        drawing=DRAWINGS[id]
        ratio=min(1,WIDTH/drawing.width)
        drawing.scale(ratio,ratio);drawing.width*=ratio;drawing.height*=ratio
        story.append(KeepTogether([Paragraph(spec['title'],styles['KCaption']),drawing,Spacer(1,14)]));i+=1;continue
    if line.startswith('|'):
        rows=[]
        while i<len(lines) and lines[i].strip().startswith('|'):
            cells=[x.strip() for x in lines[i].strip().strip('|').split('|')]
            if not all(re.fullmatch(r':?-+:?',c.replace(' ','')) for c in cells):rows.append(cells)
            i+=1
        story.append(make_table(rows));story.append(Spacer(1,13));continue
    if line.startswith('- '):
        isref=bool(re.match(r'- R\d+ ',line))
        story.append(Paragraph(('' if isref else '&#8226; ')+markup(line[2:]),styles['KRef' if isref else 'KBullet']));i+=1;continue
    parts=[line];i+=1
    while i<len(lines) and lines[i].strip() and not lines[i].lstrip().startswith(('#','|','- ','<!--')):
        parts.append(lines[i].strip());i+=1
    story.append(Paragraph(markup(' '.join(parts)),styles['KBody']))

doc.multiBuild(story)
print('PDF:',OUT/'aaspaas-system-design.pdf')
print('Markdown:',BASE/'aaspaas-system-design.md')
print('Diagrams:',len(DIAGRAMS))
