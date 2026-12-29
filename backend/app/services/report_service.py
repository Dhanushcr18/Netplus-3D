import csv
import io
from datetime import datetime, timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


def generate_csv_report(report_data: dict) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Smart Campus Network Management System - Performance Report"])
    writer.writerow(["Generated At", report_data["generated_at"]])
    writer.writerow(["Monitoring Mode", report_data["monitoring_mode"]])
    writer.writerow(["Date Range", f"{report_data['start_date']} to {report_data['end_date']}"])
    writer.writerow([])

    writer.writerow(["SUMMARY"])
    summary = report_data["summary"]
    for k, v in summary.items():
        writer.writerow([k.replace("_", " ").title(), v])
    writer.writerow([])

    writer.writerow(["DEVICES"])
    writer.writerow(["Name", "Hostname", "IP Address", "Type", "Location", "Status", "Latency (ms)", "Packet Loss (%)", "Packet Loss Reason", "Last Seen"])
    for d in report_data["devices"]:
        writer.writerow([
            d["name"],
            d["hostname"],
            d["ip_address"],
            d["device_type"],
            d["location"],
            d["status"],
            d["last_latency_ms"] if d["last_latency_ms"] is not None else "N/A",
            d["last_packet_loss"] if d["last_packet_loss"] is not None else "N/A",
            d.get("packet_loss_reason", "N/A"),
            d["last_seen"] or "Never",
        ])
    writer.writerow([])

    writer.writerow(["ALERTS"])
    writer.writerow(["Title", "Device", "Severity", "Status", "Description", "Timestamp"])
    for a in report_data["alerts"]:
        writer.writerow([a["title"], a["device_name"], a["severity"], a["status"], a["description"], a["timestamp"]])

    return output.getvalue()


def generate_pdf_report(report_data: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=0.55 * inch,
        leftMargin=0.55 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleCustom",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=6,
    )
    subtitle_style = ParagraphStyle(
        "SubCustom",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionCustom",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#0369a1"),
        spaceBefore=12,
        spaceAfter=6,
    )

    elements = [
        Paragraph("Smart Campus Network Management System", title_style),
        Paragraph(
            f"Network Performance & Availability Report • Mode: {report_data['monitoring_mode'].upper()} "
            f"• Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            subtitle_style,
        ),
    ]

    # Summary Table
    summary = report_data["summary"]
    elements.append(Paragraph("Executive Summary", section_style))
    summary_rows = [
        ["Metric", "Value", "Metric", "Value"],
        ["Total Devices", str(summary["total_devices"]), "Network Availability", f"{summary['availability_percent']}%"],
        ["Online Devices", str(summary["online_devices"]), "Average Latency", f"{summary['avg_latency_ms']} ms"],
        ["Offline Devices", str(summary["offline_devices"]), "Total Alerts", str(summary["total_alerts"])],
        ["Avg Upload", f"{summary['avg_upload_kbps']} kbps", "Avg Download", f"{summary['avg_download_kbps']} kbps"],
    ]
    st = Table(summary_rows, colWidths=[1.8 * inch, 1.4 * inch, 1.9 * inch, 1.6 * inch])
    st.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(st)
    elements.append(Spacer(1, 10))

    # Device Inventory Table
    elements.append(Paragraph("Device Status & Latency", section_style))
    dev_rows = [["Device", "IP Address", "Type", "Status", "Latency", "Loss", "Loss Reason"]]
    for d in report_data["devices"][:30]:
        dev_rows.append([
            d["name"][:22],
            d["ip_address"],
            d["device_type"],
            d["status"].upper(),
            f"{d['last_latency_ms']} ms" if d["last_latency_ms"] is not None else "N/A",
            f"{d['last_packet_loss']}%" if d["last_packet_loss"] is not None else "N/A",
            (d.get("packet_loss_reason") or "N/A")[:34],
        ])
    dt = Table(dev_rows, colWidths=[1.45 * inch, 1.0 * inch, 0.78 * inch, 0.68 * inch, 0.65 * inch, 0.52 * inch, 1.62 * inch])
    dt.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0284c7")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    elements.append(dt)
    elements.append(Spacer(1, 10))

    # Alerts Table
    elements.append(Paragraph("Network Alerts", section_style))
    alert_rows = [["Severity", "Title", "Device", "Status"]]
    for a in report_data["alerts"][:20]:
        alert_rows.append([
            a["severity"].upper(),
            a["title"][:42],
            a["device_name"][:22],
            a["status"].upper(),
        ])
    if len(alert_rows) == 1:
        alert_rows.append(["INFO", "No alerts recorded in this period.", "-", "-"])
    at = Table(alert_rows, colWidths=[0.9 * inch, 3.0 * inch, 1.65 * inch, 1.15 * inch])
    at.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    elements.append(at)

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
