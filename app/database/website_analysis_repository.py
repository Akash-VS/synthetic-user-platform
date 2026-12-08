import json

from app.database.connection import get_connection


def initialize_website_analysis_table():
    """Create the website analysis table if it doesn't exist."""

    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS website_analyses (
                analysis_id INTEGER PRIMARY KEY AUTOINCREMENT,
                website_url TEXT NOT NULL,
                website_name TEXT NOT NULL,
                analysis_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


def save_website_analysis(analysis_data: dict):
    """Save website analysis results and return its ID."""

    initialize_website_analysis_table()

    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO website_analyses (
                website_url,
                website_name,
                analysis_json
            )
            VALUES (?, ?, ?)
            """,
            (
                analysis_data["website_url"],
                analysis_data["website_name"],
                json.dumps(analysis_data),
            ),
        )

        return cursor.lastrowid


def get_website_analysis(analysis_id: int):
    """Retrieve a previously saved website analysis."""

    initialize_website_analysis_table()

    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT analysis_json
            FROM website_analyses
            WHERE analysis_id = ?
            """,
            (analysis_id,),
        ).fetchone()

    if row is None:
        return None

    return json.loads(row["analysis_json"])