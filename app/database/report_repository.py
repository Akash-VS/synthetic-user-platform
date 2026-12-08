
import json

from app.database.connection import get_connection


def initialize_report_table():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS generated_reports (
                report_id INTEGER PRIMARY KEY AUTOINCREMENT,
                simulation_id TEXT NOT NULL,
                product_name TEXT NOT NULL,
                report_json TEXT NOT NULL,
                pdf_path TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def save_report(simulation_id, product_name, report_data, pdf_path):
    initialize_report_table()

    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO generated_reports
            (simulation_id, product_name, report_json, pdf_path)
            VALUES (?, ?, ?, ?)
            """,
            (
                str(simulation_id),
                product_name,
                json.dumps(report_data),
                str(pdf_path)
            )
        )

        return cursor.lastrowid


def get_report(report_id):
    initialize_report_table()

    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT *
            FROM generated_reports
            WHERE report_id = ?
            """,
            (report_id,)
        ).fetchone()

    if row is None:
        return None

    return dict(row)


def list_reports(limit=50, offset=0):
    initialize_report_table()

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT report_id, simulation_id, product_name, created_at
            FROM generated_reports
            ORDER BY report_id DESC
            LIMIT ? OFFSET ?
            """,
            (limit, offset)
        ).fetchall()

    return [dict(row) for row in rows]
