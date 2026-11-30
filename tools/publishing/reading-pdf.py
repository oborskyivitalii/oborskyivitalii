# SPDX-License-Identifier: Apache-2.0
"""Render the compact reading PDF from the native publisher AST.

Promoted from the reviewed ReportLab reading adapter retained in
review/issue-169/r10 and review/issue-213. Input is one JSON document on
stdin, written by reading-pdf.cjs; nothing is fetched from the network.
"""

import io
import json
import sys
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from PIL import Image as PilImage
from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

rl_config.invariant = 1
INK = colors.HexColor('#172d3c')
HEAD = colors.HexColor('#102f45')
MUTED = colors.HexColor('#526574')
LINK = '#096887'
# Bitstream Vera, the design DejaVu extends, ships inside the pinned ReportLab
# wheel, so the bytes do not depend on fonts installed on the host.
FONTS = Path(rl_config.__file__).resolve().parent / 'fonts'
FACES = [
    ('Body', 'Vera.ttf'),
    ('Bold', 'VeraBd.ttf'),
    ('Italic', 'VeraIt.ttf'),
    ('BoldItalic', 'VeraBI.ttf'),
]
HERO_WIDTH = 260
FIGURE_WIDTH = 460
HERO_PIXELS = 1040


def register_fonts(text):
    for name, file in FACES:
        font = TTFont(name, str(FONTS / file))
        missing = sorted(
            {char for char in text if ord(char) > 31 and ord(char) not in font.face.charToGlyph}
        )
        if missing:
            raise ValueError(
                file + ' lacks glyphs: ' + ' '.join(f'U+{ord(c):04X}' for c in missing)
            )
        pdfmetrics.registerFont(font)
    pdfmetrics.registerFontFamily(
        'Body', normal='Body', bold='Bold', italic='Italic', boldItalic='BoldItalic'
    )


def text_of(node):
    return node.get('value', '') + ''.join(text_of(child) for child in node.get('children', []))


def style(name, **values):
    base = {
        'fontName': 'Body',
        'bulletFontName': 'Body',
        'fontSize': 10.0,
        'leading': 12.4,
        'textColor': INK,
    }
    base.update(values)
    return ParagraphStyle(name, **base)


STYLES = {
    'body': style('body', spaceAfter=1.0, allowWidows=0, allowOrphans=0),
    'h1': style(
        'h1',
        fontName='Bold',
        fontSize=22,
        leading=26,
        spaceAfter=7,
        textColor=HEAD,
        keepWithNext=True,
    ),
    'h2': style(
        'h2',
        fontName='Bold',
        fontSize=15,
        leading=19,
        spaceBefore=7,
        spaceAfter=5,
        textColor=HEAD,
        keepWithNext=True,
    ),
    'h3': style(
        'h3',
        fontName='Bold',
        fontSize=11.5,
        leading=15,
        spaceBefore=5,
        spaceAfter=3,
        textColor=HEAD,
        keepWithNext=True,
    ),
    'subtitle': style('subtitle', fontName='Italic', fontSize=10.2, leading=14, spaceAfter=6),
    'byline': style('byline', fontSize=8.6, leading=12, spaceAfter=8),
    'caption': style(
        'caption', fontName='Italic', fontSize=8, leading=10.2, spaceAfter=5, textColor=MUTED
    ),
    'quote': style(
        'quote',
        fontName='Italic',
        leftIndent=16,
        rightIndent=10,
        spaceBefore=3,
        spaceAfter=4,
        textColor=HEAD,
    ),
    'item': style('item', leftIndent=14, bulletIndent=3, spaceAfter=1.5),
    'reference': style('reference', fontSize=9.1, leading=11.4, spaceAfter=2),
}


def inline(node):
    kind = node['type']
    if kind == 'text':
        return escape(node['value'])
    if kind == 'inlineCode':
        return escape(node['value'])
    if kind == 'break':
        return '<br/>'
    content = ''.join(inline(child) for child in node.get('children', []))
    if kind == 'strong':
        return '<b>' + content + '</b>'
    if kind == 'emphasis':
        return '<i>' + content + '</i>'
    if kind == 'delete':
        return '<strike>' + content + '</strike>'
    if kind == 'link':
        return (
            '<link href=' + quoteattr(node['url']) + ' color="' + LINK + '">' + content + '</link>'
        )
    if kind in ('paragraph', 'heading', 'tableCell'):
        return content
    raise ValueError('Unsupported inline AST node: ' + kind)


def item_text(item):
    blocks = []
    for child in item.get('children', []):
        if child['type'] != 'paragraph':
            raise ValueError('List items accept paragraphs only')
        blocks.append(inline(child))
    return '<br/>'.join(blocks)


def hero_image(asset):
    with PilImage.open(asset['file']) as source:
        image = source.convert('RGB')
        if image.width > HERO_PIXELS:
            height = round(image.height * HERO_PIXELS / image.width)
            image = image.resize((HERO_PIXELS, height), PilImage.Resampling.LANCZOS)
        buffer = io.BytesIO()
        image.save(buffer, 'JPEG', quality=86, optimize=True)
    buffer.seek(0)
    return buffer


def figure(asset, hero):
    width = HERO_WIDTH if hero else FIGURE_WIDTH
    height = width * asset['height'] / asset['width']
    source = hero_image(asset) if hero else asset['file']
    group = [Spacer(1, 3), Image(source, width=width, height=height)]
    if hero:
        group.append(Spacer(1, 8))
    else:
        group.extend([Spacer(1, 4), Paragraph(escape(asset['caption']), STYLES['caption'])])
    return KeepTogether(group)


def table(node, frame_width):
    rows = [
        [Paragraph(inline(cell), STYLES['reference']) for cell in row['children']]
        for row in node['children']
    ]
    columns = len(rows[0])
    result = Table(rows, colWidths=[frame_width / columns] * columns, repeatRows=1, hAlign='LEFT')
    result.setStyle(
        TableStyle(
            [
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e9f0f4')),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#bac9d2')),
                ('LEFTPADDING', (0, 0), (-1, -1), 5),
                ('RIGHTPADDING', (0, 0), (-1, -1), 5),
                ('TOPPADDING', (0, 0), (-1, -1), 5),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ]
        )
    )
    return [result, Spacer(1, 6)]


def furniture(node, index):
    # Title furniture follows the leading H1: an italic-only subtitle, then a byline.
    children = node['children']
    if index == 1 and len(children) == 1 and children[0]['type'] == 'emphasis':
        return 'subtitle'
    if index in (1, 2) and '·' in text_of(node):
        return 'byline'
    return 'body'


def story(spec, frame_width):
    assets = {asset['id']: asset for asset in spec['assets']}
    flow = []
    references = False
    hero_seen = False
    for index, node in enumerate(spec['tree']['children']):
        kind = node['type']
        if kind == 'heading':
            references = node.get('id') in spec['referenceSections']
            level = 'h1' if node['depth'] == 1 else 'h2' if node['depth'] == 2 else 'h3'
            flow.append(Paragraph(inline(node), STYLES[level]))
        elif (
            kind == 'paragraph'
            and len(node['children']) == 1
            and node['children'][0]['type'] == 'image'
        ):
            asset = assets[node['children'][0]['assetId']]
            hero = asset['id'] == spec['heroAssetId'] and not hero_seen
            hero_seen = hero_seen or hero
            flow.append(figure(asset, hero))
        elif kind == 'paragraph':
            name = furniture(node, index)
            flow.append(Paragraph(inline(node), STYLES[name]))
        elif kind == 'blockquote':
            for child in node['children']:
                flow.append(Paragraph(inline(child), STYLES['quote']))
        elif kind == 'list':
            name = 'reference' if references else 'item'
            start = node.get('start') or 1
            for offset, item in enumerate(node['children']):
                marker = str(start + offset) + '.' if node.get('ordered') else '•'
                if references:
                    flow.append(Paragraph(marker + ' ' + item_text(item), STYLES[name]))
                else:
                    flow.append(Paragraph(item_text(item), STYLES[name], bulletText=marker))
        elif kind == 'table':
            flow.extend(table(node, frame_width))
        elif kind == 'thematicBreak':
            flow.append(Spacer(1, 8))
        else:
            raise ValueError('Unsupported block AST node: ' + kind)
    return flow


def render(spec):
    register_fonts(
        text_of(spec['tree']) + spec['footer'] + ''.join(a['caption'] for a in spec['assets'])
    )
    margins = {'rightMargin': 34, 'leftMargin': 34, 'topMargin': 30, 'bottomMargin': 36}
    footer_text = spec['footer']

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont('Body', 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(44, 29, footer_text)
        canvas.drawRightString(A4[0] - 44, 29, str(doc.page))
        canvas.restoreState()

    document = SimpleDocTemplate(
        spec['output'],
        pagesize=A4,
        pageCompression=1,
        title=spec['title'],
        author=spec['author'],
        subject=spec['subject'],
        creator='reading-pdf',
        **margins,
    )
    frame_width = A4[0] - margins['leftMargin'] - margins['rightMargin']
    document.build(story(spec, frame_width), onFirstPage=footer, onLaterPages=footer)


if __name__ == '__main__':
    render(json.loads(sys.stdin.read()))
