
import os
import time
import statistics
import requests


API_URL = os.getenv(
    "API_URL",
    "http://127.0.0.1:8000"
)

SIMULATION_ENDPOINT = (
    f"{API_URL}/api/simulations/multi-user"
)

# Replace with persona IDs that exist and are active in your database.
PERSONA_IDS = [13]

NUMBER_OF_RUNS = 3

PAYLOAD = {
    "persona_ids": PERSONA_IDS,
    "product": {
        "product_name": "Performance Test Product",
        "product_description": (
            "A sample product used for backend performance testing."
        ),
        "features": [
            {
                "name": "Navigation",
                "description": "Main product navigation."
            },
            {
                "name": "Dashboard",
                "description": "Product dashboard and analytics."
            }
        ]
    },
    "task": (
        "Evaluate the product features and explain usability "
        "problems and possible improvements."
    )
}


def run_benchmark():

    durations = []
    successes = 0
    failures = []

    print("\nStarting simulation performance benchmark...")
    print(f"Number of runs: {NUMBER_OF_RUNS}")
    print(f"Number of personas: {len(PERSONA_IDS)}")

    for run_number in range(1, NUMBER_OF_RUNS + 1):

        start_time = time.perf_counter()

        try:
            response = requests.post(
                SIMULATION_ENDPOINT,
                json=PAYLOAD,
                timeout=300
            )

            duration = time.perf_counter() - start_time

            durations.append(duration)

            if response.status_code in (200, 201):
                successes += 1
                print(
                    f"Run {run_number}: SUCCESS "
                    f"| {duration:.2f} seconds"
                )
            else:
                failures.append({
                    "run": run_number,
                    "status": response.status_code,
                    "message": response.text[:500]
                })

                print(
                    f"Run {run_number}: FAILED "
                    f"| HTTP {response.status_code}"
                )

        except requests.RequestException as error:

            duration = time.perf_counter() - start_time

            failures.append({
                "run": run_number,
                "error": str(error)
            })

            print(f"Run {run_number}: ERROR | {error}")

    print("\n========== BENCHMARK RESULTS ==========")

    print(f"Total runs: {NUMBER_OF_RUNS}")
    print(f"Successful runs: {successes}")
    print(f"Failed runs: {len(failures)}")

    if durations:
        print(
            f"Average execution time: "
            f"{statistics.mean(durations):.2f} seconds"
        )

        print(
            f"Minimum execution time: "
            f"{min(durations):.2f} seconds"
        )

        print(
            f"Maximum execution time: "
            f"{max(durations):.2f} seconds"
        )

    print(
        f"Success rate: "
        f"{(successes / NUMBER_OF_RUNS) * 100:.2f}%"
    )

    if failures:
        print("\nFailures:")
        for failure in failures:
            print(failure)


if __name__ == "__main__":
    run_benchmark()
