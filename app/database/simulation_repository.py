
import json
import uuid

from datetime import datetime, timezone

from app.database.connection import get_connection


def initialize_simulation_tables():
    """
    Create database tables for multi-user experiments
    and individual simulation results.
    """

    with get_connection() as connection:

        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS simulation_experiments (
                simulation_id TEXT PRIMARY KEY,
                product_name TEXT NOT NULL,
                product_description TEXT,
                task TEXT,
                total_users INTEGER DEFAULT 0,
                average_satisfaction REAL DEFAULT 0,
                summary TEXT,
                created_at TEXT NOT NULL
            )
            """
        )

        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS simulation_results (
                result_id INTEGER PRIMARY KEY AUTOINCREMENT,
                simulation_id TEXT NOT NULL,
                persona_id INTEGER NOT NULL,
                persona_name TEXT,
                result_json TEXT NOT NULL,

                FOREIGN KEY (simulation_id)
                    REFERENCES simulation_experiments(simulation_id)
            )
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS
            idx_simulation_results_simulation_id
            ON simulation_results(simulation_id)
            """
        )



def save_experiment(product_name, product_description, task):
    simulation_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO simulation_experiments (
                simulation_id,
                product_name,
                product_description,
                task,
                total_users,
                average_satisfaction,
                summary,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                simulation_id,
                product_name,
                product_description,
                task,
                0,
                0,
                "",
                created_at,
            ),
        )

    return simulation_id


def save_simulation_result(
    simulation_id: str,
    result,
):
    """
    Save one persona's simulation result as JSON.
    """

    result_data = result.model_dump()

    with get_connection() as connection:

        connection.execute(
            """
            INSERT INTO simulation_results (
                simulation_id,
                persona_id,
                persona_name,
                result_json
            )
            VALUES (?, ?, ?, ?)
            """,
            (
                simulation_id,
                result_data["persona_id"],
                result_data["persona_name"],
                json.dumps(result_data, ensure_ascii=False),
            ),
        )


def update_experiment_summary(
    simulation_id: str,
    total_users: int,
    average_satisfaction: float,
    summary: str,
):
    """
    Update the experiment after all users have completed testing.
    """

    with get_connection() as connection:

        connection.execute(
            """
            UPDATE simulation_experiments
            SET total_users = ?,
                average_satisfaction = ?,
                summary = ?
            WHERE simulation_id = ?
            """,
            (
                total_users,
                average_satisfaction,
                summary,
                simulation_id,
            ),
        )


def get_experiment(simulation_id: str):
    """
    Retrieve experiment information and all its user results.
    """

    with get_connection() as connection:

        experiment = connection.execute(
            """
            SELECT *
            FROM simulation_experiments
            WHERE simulation_id = ?
            """,
            (simulation_id,),
        ).fetchone()

        if experiment is None:
            return None

        results = connection.execute(
            """
            SELECT result_json
            FROM simulation_results
            WHERE simulation_id = ?
            ORDER BY result_id
            """,
            (simulation_id,),
        ).fetchall()

    experiment_data = dict(experiment)

    experiment_data["results"] = [
        json.loads(row["result_json"])
        for row in results
    ]

    return experiment_data
