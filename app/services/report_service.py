
import json
import re

from pathlib import Path
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak
)

from app.database.report_repository import save_report


REPORT_DIR = Path("generated_reports")
REPORT_DIR.mkdir(parents=True, exist_ok=True)


def safe_filename(value):
    value = re.sub(r"[^a-zA-Z0-9_-]", "_", str(value))
    return value[:60] or "simulation"


def create_report_data(simulation):
    results = simulation.get("results", [])
    feedback_analysis = simulation.get("feedback_analysis", {})

    feature_evaluations = []

    for user in results:
        for evaluation in user.get("feature_evaluations", []):
            feature_evaluations.append({
                "persona_name": user.get("persona_name", "Unknown"),
                "feature_name": evaluation.get("feature_name"),
                "rating": evaluation.get("rating"),
                "experience": evaluation.get("experience", ""),
                "problem": evaluation.get("problem", ""),
                "suggestion": evaluation.get("suggestion", "")
            })

    report = {
        "report_title": "Synthetic User Research Report",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "simulation_id": str(simulation.get("simulation_id", "")),
        "product_name": simulation.get("product_name", "Unknown"),
        "total_users": simulation.get("total_users", len(results)),
        "average_satisfaction": simulation.get(
            "average_satisfaction"
        ),
        "summary": simulation.get("summary", ""),
        "feature_evaluations": feature_evaluations,
        "common_problems": simulation.get("common_problems", []),
        "common_suggestions": simulation.get("common_suggestions", []),
        "feedback_analysis": feedback_analysis,
        "persona_results": results
    }

    return report


def generate_pdf(report, output_path):
    document = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        rightMargin=45,
        leftMargin=45,
        topMargin=45,
        bottomMargin=45
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        fontSize=21,
        leading=27,
        spaceAfter=18
    )

    heading_style = ParagraphStyle(
        "ReportHeading",
        parent=styles["Heading2"],
        fontSize=14,
        spaceBefore=15,
        spaceAfter=8
    )

    body_style = styles["BodyText"]

    story = []

    def add_text(value):
        # Escape text before inserting it into ReportLab Paragraph markup.
        from xml.sax.saxutils import escape
        return Paragraph(escape(str(value or "")), body_style)

    story.append(Paragraph(
        "Synthetic User Research Report",
        title_style
    ))

    story.append(add_text(
        f"Product: {report['product_name']}"
    ))
    story.append(add_text(
        f"Simulation ID: {report['simulation_id']}"
    ))
    story.append(add_text(
        f"Generated at: {report['generated_at']}"
    ))

    story.append(Spacer(1, 15))

    story.append(Paragraph("Executive Summary", heading_style))
    story.append(add_text(report["summary"]))

    story.append(Spacer(1, 10))

    story.append(Paragraph("Overall Results", heading_style))

    metrics = [
        ["Metric", "Value"],
        ["Total synthetic users", str(report["total_users"])],
        [
            "Average satisfaction",
            str(report["average_satisfaction"])
        ],
        [
            "Feature evaluations",
            str(len(report["feature_evaluations"]))
        ]
    ]

    table = Table(metrics, colWidths=[3 * inch, 2 * inch])

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#243B64")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(table)

    story.append(Paragraph("Feature Evaluations", heading_style))

    for evaluation in report["feature_evaluations"]:
        story.append(Paragraph(
            str(evaluation["feature_name"]),
            styles["Heading3"]
        ))

        story.append(add_text(
            f"Persona: {evaluation['persona_name']}"
        ))
        story.append(add_text(
            f"Rating: {evaluation['rating']}/5"
        ))
        story.append(add_text(
            f"Experience: {evaluation['experience']}"
        ))
        story.append(add_text(
            f"Problem: {evaluation['problem']}"
        ))
        story.append(add_text(
            f"Suggestion: {evaluation['suggestion']}"
        ))
        story.append(Spacer(1, 8))

    story.append(Paragraph("Common Problems", heading_style))

    for problem in report["common_problems"]:
        if isinstance(problem, dict):
            problem = problem.get("problem", str(problem))
        story.append(add_text(f"- {problem}"))

    story.append(Paragraph("Common Suggestions", heading_style))

    for suggestion in report["common_suggestions"]:
        if isinstance(suggestion, dict):
            suggestion = suggestion.get("suggestion", str(suggestion))
        story.append(add_text(f"- {suggestion}"))

    story.append(Spacer(1, 15))

    story.append(add_text(
        "Note: These findings are generated from synthetic users "
        "and should not be treated as actual human research results."
    ))

    document.build(story)


def generate_research_report(simulation):
    report = create_report_data(simulation)

    simulation_id = report["simulation_id"]

    if not simulation_id:
        raise ValueError("Simulation ID is missing.")

    filename = safe_filename(simulation_id)

    json_path = REPORT_DIR / f"{filename}.json"
    pdf_path = REPORT_DIR / f"{filename}.pdf"

    with open(json_path, "w", encoding="utf-8") as file:
        json.dump(report, file, indent=4, ensure_ascii=False)

    generate_pdf(report, pdf_path)

    report_id = save_report(
        simulation_id=simulation_id,
        product_name=report["product_name"],
        report_data=report,
        pdf_path=pdf_path
    )

    return {
        "report_id": report_id,
        "simulation_id": simulation_id,
        "product_name": report["product_name"],
        "report_json_url": f"/api/reports/{report_id}/json",
        "report_pdf_url": f"/api/reports/{report_id}/pdf",
        "message": "Research report generated successfully."
    }
