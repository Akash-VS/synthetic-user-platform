const API_BASE = (
    window.API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

const $ = (id) => document.getElementById(id);

let reports = [];

document.addEventListener("DOMContentLoaded", () => {
    checkAPI();
    loadReports();

    $("refreshBtn").addEventListener("click", refreshDashboard);
    $("loadReportsBtn").addEventListener("click", loadReports);
    $("generateReportBtn").addEventListener("click", generateReport);
    $("evaluateBtn").addEventListener("click", evaluateConsistency);
});

async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        }
    });

    if (!response.ok) {
        let message = `Request failed (${response.status})`;

        try {
            const error = await response.json();
            message = error.detail
                ? (typeof error.detail === "string"
                    ? error.detail
                    : JSON.stringify(error.detail))
                : message;
        } catch (_) {
            // Keep the default error message.
        }

        throw new Error(message);
    }

    return response;
}

async function checkAPI() {
    const status = $("apiStatus");

    try {
        await apiRequest("/health");
        status.textContent = "API Connected";
        status.previousElementSibling.style.background = "#27c77b";
    } catch (error) {
        status.textContent = "API Unavailable";
        status.previousElementSibling.style.background = "#e45b5b";
    }
}

function showMessage(message, type = "success") {
    const box = $("globalMessage");

    box.textContent = message;
    box.className = `message ${type}`;
}

function clearMessage() {
    $("globalMessage").className = "message hidden";
}

function extractList(data) {
    if (Array.isArray(data)) return data;

    if (typeof data === "string") {
        try {
            return extractList(JSON.parse(data));
        } catch (_) {
            return [];
        }
    }

    if (data && typeof data === "object") {
        for (const key of ["reports", "items", "results", "data"]) {
            if (Array.isArray(data[key])) return data[key];
        }
    }

    return [];
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString();
}

function formatNumber(value, digits = 1) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(digits) : "—";
}

// --------------------------------------------------
// REPORT HISTORY AND DASHBOARD METRICS
// --------------------------------------------------

async function loadReports() {
    clearMessage();

    $("reportsTable").innerHTML = `
        <tr><td colspan="7" class="empty-cell">Loading reports...</td></tr>
    `;

    try {
        const response = await apiRequest("/api/reports/?limit=100&offset=0");
        const data = await response.json();

        reports = extractList(data);

        renderReports();
        updateDashboardMetrics();

    } catch (error) {
        $("reportsTable").innerHTML = `
            <tr><td colspan="7" class="empty-cell">
                Could not load reports: ${escapeHTML(error.message)}
            </td></tr>
        `;

        showMessage(error.message, "error");
    }
}

function renderReports() {
    const tbody = $("reportsTable");

    if (!reports.length) {
        tbody.innerHTML = `
            <tr><td colspan="7" class="empty-cell">
                No research reports found. Generate your first report above.
            </td></tr>
        `;
        return;
    }

    tbody.innerHTML = reports.map(report => {
        const id = Number(report.report_id);

        return `
            <tr>
                <td>#${escapeHTML(report.report_id ?? "—")}</td>
                <td>${escapeHTML(report.product_name ?? "—")}</td>
                <td>${escapeHTML(report.simulation_id ?? "—")}</td>
                <td>${escapeHTML(report.total_users ?? "—")}</td>
                <td>${report.average_satisfaction == null
                    ? "—"
                    : `${formatNumber(report.average_satisfaction)}/5`}</td>
                <td>${escapeHTML(formatDate(report.created_at))}</td>
                <td>
                    ${Number.isInteger(id) && id > 0 ? `
                        <a class="table-action"
                           href="${API_BASE}/api/reports/${id}/json"
                           target="_blank"
                           rel="noopener">JSON</a>

                        <a class="table-action"
                           href="${API_BASE}/api/reports/${id}/pdf"
                           target="_blank"
                           rel="noopener">PDF</a>
                    ` : "—"}
                </td>
            </tr>
        `;
    }).join("");
}

function updateDashboardMetrics() {
    $("totalReports").textContent = reports.length;

    const users = reports.reduce(
        (sum, report) => sum + (Number(report.total_users) || 0),
        0
    );

    $("totalUsers").textContent = users;

    const satisfactionValues = reports
        .map(report => report.average_satisfaction)
        .filter(value => value !== null && value !== undefined)
        .map(Number)
        .filter(Number.isFinite);

    const average = satisfactionValues.length
        ? satisfactionValues.reduce((sum, value) => sum + value, 0) /
          satisfactionValues.length
        : null;

    $("averageSatisfaction").textContent =
        average === null ? "—" : `${average.toFixed(1)}/5`;
}

async function refreshDashboard() {
    await Promise.all([
        checkAPI(),
        loadReports()
    ]);
}

// --------------------------------------------------
// REPORT GENERATION
// --------------------------------------------------

async function generateReport() {
    clearMessage();

    const button = $("generateReportBtn");
    const output = $("generatedReport");

    let simulationResult;

    try {
        simulationResult = JSON.parse($("simulationJson").value.trim());
    } catch (_) {
        showMessage("Please enter valid simulation result JSON.", "error");
        return;
    }

    if (
        !simulationResult ||
        typeof simulationResult !== "object" ||
        Array.isArray(simulationResult) ||
        !simulationResult.simulation_id ||
        !simulationResult.product_name
    ) {
        showMessage(
            "The JSON must contain simulation_id and product_name.",
            "error"
        );
        return;
    }

    button.disabled = true;
    button.textContent = "Generating...";

    try {
        const response = await apiRequest("/api/reports/generate", {
            method: "POST",
            body: JSON.stringify({
                simulation_result: simulationResult
            })
        });

        const report = await response.json();

        output.classList.remove("hidden");
        output.innerHTML = `
            <h3>Report Generated Successfully</h3>
            <p><strong>Report ID:</strong> ${escapeHTML(report.report_id)}</p>
            <p><strong>Product:</strong> ${escapeHTML(report.product_name)}</p>
            <p><strong>Simulation ID:</strong> ${escapeHTML(report.simulation_id)}</p>
            <p>${escapeHTML(report.message || "Research report generated.")}</p>

            <div class="report-links">
                <a href="${safeAPIPath(report.report_json_url)}"
                   target="_blank" rel="noopener">Download JSON Report ↗</a>

                <a href="${safeAPIPath(report.report_pdf_url)}"
                   target="_blank" rel="noopener">Download PDF Report ↗</a>
            </div>
        `;

        showMessage("Research report generated successfully.", "success");
        await loadReports();

    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Generate Report";
    }
}

function safeAPIPath(path) {
    if (typeof path !== "string" || !path.startsWith("/api/")) {
        return "#";
    }

    return `${API_BASE}${path}`;
}

// --------------------------------------------------
// PERSONA CONSISTENCY EVALUATION
// --------------------------------------------------

async function evaluateConsistency() {
    clearMessage();

    const personaId = Number($("evalPersonaId").value);
    const riskTolerance = $("riskTolerance").value.trim();
    const decisionStyle = $("decisionStyle").value.trim();
    const experienceLevel = $("experienceLevel").value.trim();

    const responses = $("evaluationResponses").value
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean)
        .map(experience => ({ experience }));

    if (!Number.isInteger(personaId) || personaId < 1) {
        showMessage("Enter a valid Persona ID.", "error");
        return;
    }

    if (!riskTolerance || !decisionStyle || !experienceLevel) {
        showMessage("Complete all three persona profile fields.", "error");
        return;
    }

    if (!responses.length) {
        showMessage("Enter at least one simulated response.", "error");
        return;
    }

    const button = $("evaluateBtn");
    button.disabled = true;
    button.textContent = "Evaluating...";

    try {
        const payload = {
            persona_id: personaId,
            persona_profile: {
                risk_tolerance: riskTolerance,
                decision_style: decisionStyle,
                experience_level: experienceLevel
            },
            responses
        };

        const response = await apiRequest(
            "/api/evaluations/persona-consistency",
            {
                method: "POST",
                body: JSON.stringify(payload)
            }
        );

        const result = await response.json();

        renderConsistencyResult(result);

        $("consistencyScore").textContent =
            `${formatNumber(result.consistency_score, 0)}%`;

        showMessage("Persona consistency evaluation completed.", "success");

    } catch (error) {
        showMessage(error.message, "error");
    } finally {
        button.disabled = false;
        button.textContent = "Evaluate Consistency";
    }
}

function renderConsistencyResult(result) {
    const container = $("consistencyResult");
    container.classList.remove("hidden");

    const issues = Array.isArray(result.issues) ? result.issues : [];
    const limitations = Array.isArray(result.limitations)
        ? result.limitations
        : [];

    const checks = result.checks && typeof result.checks === "object"
        ? result.checks
        : {};

    const checkHTML = Object.entries(checks).map(([name, check]) => {
        const passed = check && check.passed === true;

        return `
            <li>
                <strong>${escapeHTML(name.replaceAll("_", " "))}:</strong>
                ${passed ? "Passed" : "Needs review"}
                ${check && check.profile_value
                    ? ` — Profile: ${escapeHTML(check.profile_value)}`
                    : ""}
                ${check && check.evidence_count !== undefined
                    ? ` — Evidence count: ${escapeHTML(check.evidence_count)}`
                    : ""}
            </li>
        `;
    }).join("");

    container.innerHTML = `
        <h3>Consistency Evaluation Result</h3>

        <div class="result-score">
            ${escapeHTML(result.consistency_score ?? "—")}%
        </div>

        <p><strong>Consistency Level:</strong>
            ${escapeHTML(result.consistency_level ?? "—")}
        </p>

        <p><strong>Persona ID:</strong>
            ${escapeHTML(result.persona_id ?? "—")}
        </p>

        <p><strong>Total Responses:</strong>
            ${escapeHTML(result.total_responses ?? "—")}
        </p>

        <h3>Evaluation Checks</h3>
        <ul>${checkHTML || "<li>No detailed checks returned.</li>"}</ul>

        <h3>Issues</h3>
        <ul>
            ${issues.length
                ? issues.map(item => `<li>${escapeHTML(item)}</li>`).join("")
                : "<li>No issues reported.</li>"}
        </ul>

        <h3>Limitations</h3>
        <ul>
            ${limitations.length
                ? limitations.map(item => `<li>${escapeHTML(item)}</li>`).join("")
                : "<li>No limitations returned.</li>"}
        </ul>

        <details>
            <summary>View complete API response</summary>
            <pre>${escapeHTML(JSON.stringify(result, null, 2))}</pre>
        </details>
    `;
}

// --------------------------------------------------
// SAFE OUTPUT
// --------------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}