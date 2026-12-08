
/* =====================================================
   PERSONAFORGE — WORKSPACE DASHBOARD
===================================================== */

const API_BASE_URL = "http://127.0.0.1:8000";

let personaChart = null;
let dashboardData = {
    personas: [],
    reports: []
};


/* =====================================================
   API HELPER
===================================================== */

async function apiRequest(endpoint) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`);

    if (!response.ok) {
        throw new Error(`API error ${response.status}`);
    }

    return response.json();
}


/* Handle different common API response formats */
function extractArray(data, possibleKeys = []) {

    if (Array.isArray(data)) {
        return data;
    }

    for (const key of possibleKeys) {
        if (Array.isArray(data?.[key])) {
            return data[key];
        }
    }

    return [];
}


/* =====================================================
   LOAD DASHBOARD
===================================================== */

async function loadDashboard() {

    const refreshButton = document.getElementById("refreshDashboard");

    refreshButton?.classList.add("refreshing");

    await Promise.allSettled([
        checkBackend(),
        loadPersonas(),
        loadReports()
    ]);

    renderStatistics();
    renderRecentPersonas();
    renderPersonaChart();

    refreshButton?.classList.remove("refreshing");

    if (window.lucide) {
        lucide.createIcons();
    }
}


/* =====================================================
   BACKEND HEALTH
===================================================== */

async function checkBackend() {

    const status = document.getElementById("backendStatus");
    const systemStatus = document.getElementById("systemStatus");
    const description = document.getElementById("systemDescription");
    const apiStatus = document.getElementById("apiStatusText");

    try {

        await apiRequest("/health");

        if (status) status.textContent = "Online";
        if (systemStatus) systemStatus.textContent = "Online";
        if (description) description.textContent = "Backend responding";
        if (apiStatus) apiStatus.textContent = "Connected";

        setStatusColor(systemStatus, "#159b7b");

    } catch (error) {

        if (status) status.textContent = "Offline";
        if (systemStatus) systemStatus.textContent = "Offline";
        if (description) description.textContent = "Cannot reach backend";
        if (apiStatus) apiStatus.textContent = "Disconnected";

        setStatusColor(systemStatus, "#e05c64");

        showToast("Backend unavailable. Start your FastAPI server.");

    }
}


function setStatusColor(element, color) {
    if (element) element.style.color = color;
}


/* =====================================================
   PERSONA DATA
===================================================== */

async function loadPersonas() {

    const serviceStatus = document.getElementById("personaServiceText");

    try {

        const data = await apiRequest("/api/personas");

        dashboardData.personas = extractArray(
            data,
            ["personas", "items", "results", "data"]
        );

        if (serviceStatus) {
            serviceStatus.textContent = "Connected";
        }

    } catch (error) {

        dashboardData.personas = [];

        if (serviceStatus) {
            serviceStatus.textContent = "Unavailable";
        }

        console.error("Persona loading failed:", error);

    }
}


/* =====================================================
   REPORT DATA
===================================================== */

async function loadReports() {

    const serviceStatus = document.getElementById("reportServiceText");

    try {

        const data = await apiRequest("/api/reports/");

        dashboardData.reports = extractArray(
            data,
            ["reports", "items", "results", "data"]
        );

        if (serviceStatus) {
            serviceStatus.textContent = "Connected";
        }

    } catch (error) {

        dashboardData.reports = [];

        if (serviceStatus) {
            serviceStatus.textContent = "Unavailable";
        }

        console.error("Report loading failed:", error);

    }
}


/* =====================================================
   NORMALIZE PERSONA FIELDS
===================================================== */

function getPersonaName(persona) {

    return persona.persona_name
        || persona.name
        || persona.full_name
        || persona.user_name
        || `Persona ${persona.persona_id ?? persona.id ?? ""}`;
}


function getPersonaProfession(persona) {

    return persona.profession
        || persona.occupation
        || persona.job_title
        || persona.career
        || "Not specified";
}


function getPersonaExperience(persona) {

    return persona.experience_level
        || persona.experience
        || persona.expertise_level
        || "Not specified";
}


function getPersonaStatus(persona) {

    return String(persona.persona_status || persona.status || "active")
        .toLowerCase();
}


/* =====================================================
   STATISTICS
===================================================== */

function renderStatistics() {

    const personas = dashboardData.personas;
    const reports = dashboardData.reports;

    const active = personas.filter(persona =>
        getPersonaStatus(persona) === "active"
    );

    const archived = personas.filter(persona =>
        getPersonaStatus(persona) === "archived"
    );

    document.getElementById("totalPersonas").textContent =
        personas.length;

    document.getElementById("totalReports").textContent =
        reports.length;

    document.getElementById("totalActivePersonas").textContent =
        active.length;

    document.getElementById("systemStatus").textContent =
        document.getElementById("backendStatus")?.textContent === "Online"
            ? "Online"
            : "Offline";
}


/* =====================================================
   RECENT PERSONAS TABLE
===================================================== */

function renderRecentPersonas() {

    const table = document.getElementById("recentPersonas");

    if (!table) return;

    const recent = [...dashboardData.personas]
        .sort((a, b) => {
            const aId = Number(a.persona_id ?? a.id ?? 0);
            const bId = Number(b.persona_id ?? b.id ?? 0);
            return bId - aId;
        })
        .slice(0, 5);

    if (recent.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    No personas found. Generate your first synthetic persona.
                </td>
            </tr>
        `;

        return;
    }

    table.innerHTML = recent.map(persona => {

        const name = getPersonaName(persona);
        const profession = getPersonaProfession(persona);
        const experience = getPersonaExperience(persona);
        const status = getPersonaStatus(persona);
        const id = persona.persona_id ?? persona.id;

        const initial = name.charAt(0).toUpperCase();

        const statusClass = status === "archived"
            ? "archived"
            : "";

        return `
            <tr>
                <td>
                    <div class="person-cell">
                        <div class="person-mini-avatar">${escapeHTML(initial)}</div>
                        ${escapeHTML(name)}
                    </div>
                </td>

                <td>${escapeHTML(profession)}</td>
                <td>${escapeHTML(experience)}</td>

                <td>
                    <span class="status-pill ${statusClass}">
                        ${escapeHTML(status)}
                    </span>
                </td>

                <td>
                    <span class="view-profile">
                        ${id ? `#${escapeHTML(String(id))}` : "Available"}
                    </span>
                </td>
            </tr>
        `;

    }).join("");

}


/* Prevent backend values from becoming HTML */
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);

}


/* =====================================================
   PERSONA CHART
===================================================== */

function renderPersonaChart() {

    const canvas = document.getElementById("personaChart");

    if (!canvas || !window.Chart) return;

    const active = dashboardData.personas.filter(persona =>
        getPersonaStatus(persona) === "active"
    ).length;

    const archived = dashboardData.personas.filter(persona =>
        getPersonaStatus(persona) === "archived"
    ).length;

    if (personaChart) {
        personaChart.destroy();
    }

    personaChart = new Chart(canvas, {

        type: "doughnut",

        data: {
            labels: ["Active personas", "Archived personas"],

            datasets: [{
                data: [active, archived],
                backgroundColor: ["#0b9fc6", "#a991e5"],
                borderWidth: 0,
                hoverOffset: 7
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "76%",

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    backgroundColor: "#10243c",
                    padding: 12,
                    displayColors: true
                }
            }
        }

    });

}


/* =====================================================
   SIDEBAR
===================================================== */

function initializeSidebar() {

    const sidebar = document.getElementById("sidebar");
    const toggle = document.getElementById("menuToggle");

    toggle?.addEventListener("click", () => {
        sidebar?.classList.toggle("open");
    });

    document.addEventListener("click", event => {

        if (
            window.innerWidth <= 700 &&
            sidebar?.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !toggle?.contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }

    });

}


/* =====================================================
   NAVIGATION PLACEHOLDERS
===================================================== */

function initializeNavigation() {

    document.querySelectorAll("[data-page]").forEach(link => {

        link.addEventListener("click", event => {

            event.preventDefault();

            const page = link.dataset.page;

            showToast(`${formatPageName(page)} module is coming next.`);

            document.getElementById("sidebar")?.classList.remove("open");

        });

    });

}


function formatPageName(value) {

    return String(value || "")
        .split("-")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

}


/* =====================================================
   TOAST
===================================================== */

let toastTimeout;

function showToast(message) {

    const toast = document.getElementById("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);

}


/* =====================================================
   REFRESH BUTTON
===================================================== */

function initializeRefresh() {

    document.getElementById("refreshDashboard")
        ?.addEventListener("click", loadDashboard);

}


/* =====================================================
   INITIALIZE
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("year").textContent =
        new Date().getFullYear();

    initializeSidebar();
    initializeNavigation();
    initializeRefresh();

    if (window.lucide) {
        lucide.createIcons();
    }

    loadDashboard();

});
