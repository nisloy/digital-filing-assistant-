"""Builds administrator PDF reports with reportlab.

Every report has the Digital Filing Assistant logo and name, the report title,
who generated it and when, the period covered, page numbers, and the sections
the admin picked.
"""
from datetime import date, datetime
from xml.sax.saxutils import escape

from reportlab.graphics.charts.barcharts import HorizontalBarChart, VerticalBarChart
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (KeepTogether, ListFlowable, ListItem, Paragraph, SimpleDocTemplate, Spacer, Table,
                                TableStyle)

from app.services.report_data import human_size

SYSTEM_NAME = "Digital Filing Assistant"
NAVY = colors.HexColor("#0A2A5E")
NAVY_LIGHT = colors.HexColor("#E8EEF7")
ZEBRA = colors.HexColor("#F5F8FC")
GRID = colors.HexColor("#D5DEEB")
MUTED = colors.HexColor("#5A6A8A")
RED = colors.HexColor("#B3261E")

# Section id -> (title, short description). Order here is the order in the PDF.
SECTIONS = {
    "summary":    ("Executive summary", "Key figures and highlights for the period."),
    "users":      ("User accounts", "Every account, its status, role and documents."),
    "top_users":  ("Most active users", "Accounts with the most documents uploaded."),
    "categories": ("Documents by category", "How uploaded documents are spread across categories."),
    "file_types": ("File types", "Formats of the uploaded files."),
    "timeline":   ("Upload activity", "Number of documents uploaded over time."),
    "expiry":     ("Expiry & compliance", "Documents that have expired or expire soon."),
    "ai_usage":   ("AI usage", "How many uploads were read by AI versus filed manually."),
    "storage":    ("Storage usage", "Disk space used by uploaded files, per account."),
}

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm

_styles = getSampleStyleSheet()
STYLE = {
    "title": ParagraphStyle("title", parent=_styles["Title"], fontName="Helvetica-Bold", fontSize=24,
                            leading=29, textColor=NAVY, alignment=TA_LEFT, spaceAfter=4),
    "subtitle": ParagraphStyle("subtitle", parent=_styles["Normal"], fontSize=11, leading=15, textColor=MUTED),
    "h2": ParagraphStyle("h2", parent=_styles["Heading2"], fontName="Helvetica-Bold", fontSize=15, leading=19,
                         textColor=NAVY, spaceBefore=14, spaceAfter=2),
    "desc": ParagraphStyle("desc", parent=_styles["Normal"], fontSize=9.5, leading=13, textColor=MUTED, spaceAfter=8),
    "body": ParagraphStyle("body", parent=_styles["Normal"], fontSize=10, leading=14, textColor=colors.black),
    "cell": ParagraphStyle("cell", parent=_styles["Normal"], fontSize=8.5, leading=11),
    "cell_head": ParagraphStyle("cell_head", parent=_styles["Normal"], fontName="Helvetica-Bold", fontSize=8.5,
                                leading=11, textColor=colors.white),
    "tile_value": ParagraphStyle("tile_value", parent=_styles["Normal"], fontName="Helvetica-Bold", fontSize=18,
                                 leading=22, textColor=NAVY),
    "tile_label": ParagraphStyle("tile_label", parent=_styles["Normal"], fontSize=8, leading=10, textColor=MUTED),
    "empty": ParagraphStyle("empty", parent=_styles["Normal"], fontSize=10, leading=14, textColor=MUTED,
                            fontName="Helvetica-Oblique"),
}


# ---------------- logo, header, footer ----------------

def draw_logo(c, x, y, size, inverse=False):
    """The Filing Assistant 'FA' badge: rounded square with FA in the middle."""
    c.saveState()
    c.setFillColor(colors.white if inverse else NAVY)
    c.roundRect(x, y, size, size, size * 0.2, stroke=0, fill=1)
    c.setFillColor(NAVY if inverse else colors.white)
    c.setFont("Helvetica-Bold", size * 0.42)
    c.drawCentredString(x + size / 2, y + size * 0.32, "FA")
    c.restoreState()


class NumberedCanvas(rl_canvas.Canvas):
    """Draws 'Page X of Y' once the total page count is known."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_pages = []

    def showPage(self):
        self._saved_pages.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved_pages)
        for state in self._saved_pages:
            self.__dict__.update(state)
            self.setFont("Helvetica", 8)
            self.setFillColor(MUTED)
            self.drawRightString(PAGE_W - MARGIN, 10 * mm, f"Page {self._pageNumber} of {total}")
            super().showPage()
        super().save()


def _make_page_decorators(title):
    def first_page(c, doc):
        # Navy banner with logo and system name
        band_h = 30 * mm
        c.saveState()
        c.setFillColor(NAVY)
        c.rect(0, PAGE_H - band_h, PAGE_W, band_h, stroke=0, fill=1)
        draw_logo(c, MARGIN, PAGE_H - band_h + 7 * mm, 16 * mm, inverse=True)
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 16)
        c.drawString(MARGIN + 21 * mm, PAGE_H - band_h + 16.5 * mm, SYSTEM_NAME)
        c.setFont("Helvetica", 10)
        c.drawString(MARGIN + 21 * mm, PAGE_H - band_h + 10 * mm, "Administrator Report")
        c.restoreState()
        _footer(c)

    def later_pages(c, doc):
        c.saveState()
        draw_logo(c, MARGIN, PAGE_H - 14 * mm, 7 * mm)
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 9.5)
        c.drawString(MARGIN + 9.5 * mm, PAGE_H - 11.6 * mm, SYSTEM_NAME)
        c.setFont("Helvetica", 9)
        c.setFillColor(MUTED)
        short = title if len(title) <= 60 else title[:57] + "..."
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - 11.6 * mm, short)
        c.setStrokeColor(GRID)
        c.line(MARGIN, PAGE_H - 16.5 * mm, PAGE_W - MARGIN, PAGE_H - 16.5 * mm)
        c.restoreState()
        _footer(c)

    return first_page, later_pages


def _footer(c):
    c.saveState()
    c.setStrokeColor(GRID)
    c.line(MARGIN, 14 * mm, PAGE_W - MARGIN, 14 * mm)
    c.setFont("Helvetica", 8)
    c.setFillColor(MUTED)
    c.drawString(MARGIN, 10 * mm, "Confidential - contains personal data. For administrators only.")
    c.restoreState()


# ---------------- building blocks ----------------

def _p(text, style="cell"):
    return Paragraph(escape(str(text)) if text is not None else "-", STYLE[style])


def _fmt_date(value):
    if not value:
        return "-"
    try:
        return datetime.fromisoformat(str(value)).strftime("%d %b %Y")
    except ValueError:
        return str(value)


def _table(header, rows, col_widths):
    data = [[_p(h, "cell_head") for h in header]] + [[_p(c) for c in r] for r in rows]
    t = Table(data, colWidths=col_widths, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, GRID),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style.append(("BACKGROUND", (0, i), (-1, i), ZEBRA))
    t.setStyle(TableStyle(style))
    return t


def _empty(text="No data for this period."):
    return Paragraph(escape(text), STYLE["empty"])


def _stat_tiles(items, per_row=4):
    width = (PAGE_W - 2 * MARGIN) / per_row
    rows, row = [], []
    for (value, label) in items:
        row.append([Paragraph(escape(str(value)), STYLE["tile_value"]), Paragraph(escape(label), STYLE["tile_label"])])
        if len(row) == per_row:
            rows.append(row)
            row = []
    if row:
        row += [""] * (per_row - len(row))
        rows.append(row)
    t = Table(rows, colWidths=[width] * per_row)
    style = [("VALIGN", (0, 0), (-1, -1), "TOP"),
             ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
             ("LEFTPADDING", (0, 0), (-1, -1), 8)]
    for r in range(len(rows)):
        for col in range(per_row):
            if rows[r][col] != "":
                style.append(("BACKGROUND", (col, r), (col, r), NAVY_LIGHT))
                style.append(("BOX", (col, r), (col, r), 2, colors.white))
    t.setStyle(TableStyle(style))
    return t


def _hbar_chart(items, max_items=12):
    """Horizontal bars, one navy series, values labelled at the bar ends."""
    items = items[:max_items]
    if not items:
        return _empty()
    labels = [i["label"] if len(i["label"]) <= 28 else i["label"][:26] + "..." for i in items][::-1]
    values = [i["count"] for i in items][::-1]
    bar_h = 16
    height = len(items) * bar_h + 20
    width = PAGE_W - 2 * MARGIN
    d = Drawing(width, height)
    chart = HorizontalBarChart()
    chart.x, chart.y = 130, 10
    chart.width, chart.height = width - 175, height - 20
    chart.data = [values]
    chart.categoryAxis.categoryNames = labels
    chart.categoryAxis.labels.fontName = "Helvetica"
    chart.categoryAxis.labels.fontSize = 8
    chart.categoryAxis.labels.dx = -4
    chart.categoryAxis.strokeColor = GRID
    chart.categoryAxis.visibleTicks = 0
    chart.valueAxis.visible = 0
    chart.valueAxis.valueMin = 0
    chart.valueAxis.valueMax = max(values) * 1.12 if max(values) else 1
    chart.bars[0].fillColor = NAVY
    chart.bars[0].strokeColor = None
    chart.barSpacing = 3
    chart.groupSpacing = 4
    chart.barLabelFormat = "%d"
    chart.barLabels.fontName = "Helvetica-Bold"
    chart.barLabels.fontSize = 8
    chart.barLabels.nudge = 9
    d.add(chart)
    return d


def _vbar_chart(points, unit):
    if not points or not any(p["count"] for p in points):
        return _empty("No uploads in this period.")
    width = PAGE_W - 2 * MARGIN
    height = 150
    d = Drawing(width, height)
    chart = VerticalBarChart()
    chart.x, chart.y = 30, 28
    chart.width, chart.height = width - 40, height - 45
    values = [p["count"] for p in points]
    chart.data = [values]
    step = max(1, len(points) // 10)
    names = []
    for i, p in enumerate(points):
        if i % step:
            names.append("")
        elif unit == "day":
            names.append(datetime.fromisoformat(p["label"]).strftime("%d %b"))
        else:
            names.append(datetime.strptime(p["label"], "%Y-%m").strftime("%b %Y"))
    chart.categoryAxis.categoryNames = names
    chart.categoryAxis.labels.fontSize = 7
    chart.categoryAxis.labels.angle = 0
    chart.categoryAxis.strokeColor = GRID
    chart.categoryAxis.visibleTicks = 0
    chart.valueAxis.valueMin = 0
    top = max(values)
    chart.valueAxis.valueMax = max(1, top + (1 if top < 5 else top // 5))
    chart.valueAxis.valueStep = max(1, chart.valueAxis.valueMax // 4)
    chart.valueAxis.labels.fontSize = 7
    chart.valueAxis.strokeColor = GRID
    chart.valueAxis.visibleGrid = 1
    chart.valueAxis.gridStrokeColor = colors.HexColor("#EEF2F8")
    chart.bars[0].fillColor = NAVY
    chart.bars[0].strokeColor = None
    chart.barSpacing = 1
    chart.groupSpacing = 2 if len(points) > 20 else 6
    d.add(chart)
    d.add(String(0, height - 8, "Documents", fontName="Helvetica", fontSize=7, fillColor=MUTED))
    return d


def _bullets(lines):
    return ListFlowable([ListItem(Paragraph(line, STYLE["body"]), leftIndent=12) for line in lines],
                        bulletType="bullet", start="•", leftIndent=12)


# ---------------- sections ----------------

def _section_summary(s, notes):
    o = s["overview"]
    tiles = [
        (o["users_total"], "Total users"),
        (o["users_active"], "Active users"),
        (o["new_users"], f"New users {o['new_users_label']}"),
        (o["admins"], "Administrators"),
        (o["documents_total"], "Documents"),
        (o["documents_archived"], "Archived documents"),
        (o["expired"], "Expired documents"),
        (o["expiring_soon"], "Expiring within 30 days"),
    ]
    out = [_stat_tiles(tiles), Spacer(1, 8)]
    lines = []
    if s["categories"]:
        top = s["categories"][0]
        lines.append(f"Most common category: <b>{escape(top['label'])}</b> ({top['count']} document{'s' if top['count'] != 1 else ''}).")
    if o["documents_total"]:
        pct = round(100 * o["ai_processed"] / o["documents_total"])
        lines.append(f"AI read <b>{pct}%</b> of uploaded documents ({o['ai_processed']} of {o['documents_total']}).")
        lines.append(f"Storage used by uploaded files: <b>{human_size(o['storage_bytes'])}</b>.")
    if o["expired"] or o["expiring_soon"]:
        lines.append(f"<font color='#B3261E'><b>{o['expired']}</b> expired and <b>{o['expiring_soon']}</b> expiring within 30 days</font> - users should be reminded to renew them.")
    if o["users_deactivated"]:
        lines.append(f"{o['users_deactivated']} account{'s are' if o['users_deactivated'] != 1 else ' is'} deactivated.")
    if not lines:
        lines.append("No documents were uploaded in this period.")
    out.append(_bullets(lines))
    if notes:
        out += [Spacer(1, 8), Paragraph("<b>Administrator notes</b>", STYLE["body"]),
                Paragraph(escape(notes).replace("\n", "<br/>"), STYLE["body"])]
    return out


def _section_users(s):
    if not s["users"]:
        return [_empty("There are no user accounts.")]
    rows = [[u["full_name"], u["email"], _fmt_date(u["created_at"]),
             "Active" if u["is_active"] else "Deactivated", "Admin" if u["is_admin"] else "User",
             u["documents"]] for u in s["users"]]
    w = PAGE_W - 2 * MARGIN
    return [_table(["Name", "Email", "Joined", "Status", "Role", "Docs"], rows,
                   [w * .22, w * .32, w * .14, w * .13, w * .09, w * .10])]


def _section_top_users(s):
    top = sorted([u for u in s["users"] if u["documents"]], key=lambda u: -u["documents"])[:10]
    if not top:
        return [_empty()]
    rows = [[i + 1, u["full_name"], u["documents"], human_size(u["storage_bytes"]), _fmt_date(u["last_upload"])]
            for i, u in enumerate(top)]
    w = PAGE_W - 2 * MARGIN
    return [_hbar_chart([{"label": u["full_name"], "count": u["documents"]} for u in top]), Spacer(1, 6),
            _table(["#", "Name", "Documents", "Storage", "Last upload"], rows,
                   [w * .07, w * .38, w * .17, w * .18, w * .20])]


def _pct(part, total):
    if not total:
        return "0%"
    value = round(100 * part / total, 1)
    return f"{value:.0f}%" if value == int(value) else f"{value:.1f}%"


def _count_table(items, label_header):
    total = sum(i["count"] for i in items)
    rows = [[i["label"], i["count"], _pct(i["count"], total)] for i in items]
    w = PAGE_W - 2 * MARGIN
    return _table([label_header, "Documents", "Share"], rows, [w * .6, w * .2, w * .2])


def _section_categories(s):
    if not s["categories"]:
        return [_empty()]
    return [_hbar_chart(s["categories"]), Spacer(1, 6), _count_table(s["categories"], "Category")]


def _section_file_types(s):
    if not s["file_types"]:
        return [_empty()]
    return [_hbar_chart(s["file_types"]), Spacer(1, 6), _count_table(s["file_types"], "File type")]


def _section_timeline(s):
    tl = s["timeline"]
    unit = "day" if tl["unit"] == "day" else "month"
    total = sum(p["count"] for p in tl["points"])
    busiest = max(tl["points"], key=lambda p: p["count"]) if tl["points"] else None
    text = f"From {_fmt_date(tl['start'])} to {_fmt_date(tl['end'])}, shown per {unit}: <b>{total}</b> upload{'s' if total != 1 else ''}."
    if busiest and busiest["count"]:
        label = _fmt_date(busiest["label"]) if unit == "day" else datetime.strptime(busiest["label"], "%Y-%m").strftime("%B %Y")
        text += f" Busiest {unit}: <b>{label}</b> ({busiest['count']})."
    return [Paragraph(text, STYLE["body"]), Spacer(1, 6), _vbar_chart(tl["points"], tl["unit"])]


def _section_expiry(s):
    out = [_count_table(s["expiry"], "Status")]
    urgent = [d for d in s["documents"] if d["status"] in ("Expired", "Expiring within 30 days")]
    urgent.sort(key=lambda d: d["expiration_date"] or "")
    if urgent:
        w = PAGE_W - 2 * MARGIN
        rows = [[d["owner"], d["category"], _fmt_date(d["expiration_date"]),
                 "Expired" if d["status"] == "Expired" else "Expiring soon"] for d in urgent]
        out += [Spacer(1, 10), Paragraph("<b>Documents needing action</b> (by owner and category)", STYLE["body"]),
                Spacer(1, 4),
                _table(["Owner", "Category", "Expiry date", "Status"], rows, [w * .34, w * .26, w * .2, w * .2])]
    else:
        out += [Spacer(1, 6), Paragraph("No documents have expired or expire within 30 days.", STYLE["body"])]
    return out


def _section_ai_usage(s):
    o = s["overview"]
    if not o["documents_total"]:
        return [_empty()]
    items = [{"label": "Read by AI", "count": o["ai_processed"]}, {"label": "Filed without AI", "count": o["manual"]}]
    return [_hbar_chart(items), Spacer(1, 6), _count_table(items, "Method"),
            Spacer(1, 6), Paragraph("Documents read by AI were sent to Google Gemini to extract their details. "
                                    "Documents filed without AI never left the server.", STYLE["desc"])]


def _section_storage(s):
    users = sorted([u for u in s["users"] if u["storage_bytes"]], key=lambda u: -u["storage_bytes"])
    total = s["overview"]["storage_bytes"]
    out = [Paragraph(f"Total storage used by uploaded files: <b>{human_size(total)}</b>.", STYLE["body"]), Spacer(1, 6)]
    if not users:
        return out + [_empty()]
    w = PAGE_W - 2 * MARGIN
    rows = [[u["full_name"], u["documents"], human_size(u["storage_bytes"]),
             _pct(u["storage_bytes"], total)] for u in users]
    return out + [_table(["Account", "Documents", "Storage", "Share"], rows, [w * .46, w * .18, w * .18, w * .18])]


BUILDERS = {
    "users": _section_users, "top_users": _section_top_users, "categories": _section_categories,
    "file_types": _section_file_types, "timeline": _section_timeline, "expiry": _section_expiry,
    "ai_usage": _section_ai_usage, "storage": _section_storage,
}


# ---------------- main entry ----------------

def build_report_pdf(path, title, sections, stats, generated_by, date_from: date | None, date_to: date | None, notes=""):
    first_page, later_pages = _make_page_decorators(title)
    doc = SimpleDocTemplate(path, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN,
                            topMargin=24 * mm, bottomMargin=20 * mm, title=title, author=SYSTEM_NAME,
                            subject="Administrator report", creator=SYSTEM_NAME)

    if date_from or date_to:
        period = f"{_fmt_date(date_from.isoformat()) if date_from else 'the beginning'} to " \
                 f"{_fmt_date(date_to.isoformat()) if date_to else 'today'}"
    else:
        period = "All time"
    chosen = [sid for sid in SECTIONS if sid in sections]

    story = [Spacer(1, 14 * mm),
             Paragraph(escape(title), STYLE["title"]),
             Paragraph(f"Generated on {datetime.now().strftime('%d %B %Y at %H:%M')} by {escape(generated_by)}",
                       STYLE["subtitle"]),
             Spacer(1, 8)]

    meta = [["Period covered", period],
            ["Sections", ", ".join(SECTIONS[s][0] for s in chosen)],
            ["Note", "Document counts cover documents uploaded in the period. User lists include all accounts."]]
    w = PAGE_W - 2 * MARGIN
    meta_t = Table([[_p(k, "cell"), _p(v, "cell")] for k, v in meta], colWidths=[w * .22, w * .78])
    meta_t.setStyle(TableStyle([("BACKGROUND", (0, 0), (0, -1), NAVY_LIGHT), ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                                ("BOX", (0, 0), (-1, -1), 0.5, GRID), ("INNERGRID", (0, 0), (-1, -1), 0.5, GRID),
                                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    story += [meta_t, Spacer(1, 4)]

    for n, sid in enumerate(chosen, start=1):
        sec_title, sec_desc = SECTIONS[sid]
        heading = [Paragraph(f"{n}. {escape(sec_title)}", STYLE["h2"]), Paragraph(escape(sec_desc), STYLE["desc"])]
        body = _section_summary(stats, notes) if sid == "summary" else BUILDERS[sid](stats)
        # keep heading with the first block of the section
        story.append(KeepTogether(heading + body[:1]))
        story += body[1:]

    doc.build(story, onFirstPage=first_page, onLaterPages=later_pages, canvasmaker=NumberedCanvas)
