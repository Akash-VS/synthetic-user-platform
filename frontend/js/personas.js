
/* ==========================================
   PERSONAFORGE - PERSONA MANAGEMENT
   Connected to actual FastAPI persona APIs
========================================== */

const API_BASE = window.API_BASE_URL || "http://127.0.0.1:8000";

let personas = [];
let selectedPersona = null;

const grid = document.getElementById("personasGrid");
const emptyState = document.getElementById("emptyState");
const errorState = document.getElementById("errorState");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const sortFilter = document.getElementById("sortFilter");

// ------------------------------------------
// API HELPER
// ------------------------------------------

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        }
    });

    const text = await response.text();
    let data = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = text;
    }

    if (!response.ok) {
        const detail = typeof data === "object"
            ? data.detail || data.message
            : data;

        throw new Error(
            typeof detail === "string"
                ? detail
                : `API request failed (${response.status})`
        );
    }

    return normalizeResponse(data);
}

// Handles JSON returned directly or JSON serialized as a string.
function normalizeResponse(data) {
    if (typeof data === "string") {
        try {
            return JSON.parse(data);
        } catch {
            return data;
        }
    }
    return data;
}

function getPersonasFromResponse(data) {
    if (Array.isArray(data)) return data;

    if (typeof data === "string") {
        const parsed = normalizeResponse(data);
        if (parsed !== data) return getPersonasFromResponse(parsed);
    }

    if (data && typeof data === "object") {
        if (Array.isArray(data.personas)) return data.personas;
        if (Array.isArray(data.data)) return data.data;
        if (Array.isArray(data.results)) return data.results;
        if (Array.isArray(data.items)) return data.items;
    }

    return [];
}

// ------------------------------------------
// HELPERS
// ------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getId(persona) {
    return persona.id ?? persona.persona_id ?? persona._id;
}

function getName(persona) {
    return persona.name ?? persona.persona_name ?? "Synthetic Persona";
}

function getRole(persona) {
    return persona.role ?? persona.occupation ?? persona.profession ?? "Role not specified";
}

function getExperience(persona) {
    return persona.experience_level ??
        persona.experience ??
        "Not specified";
}

function getStatus(persona) {
    return String(
        persona.persona_status ?? persona.status ?? "active"
    ).toLowerCase();
}

function getBio(persona) {
    return persona.bio ?? persona.description ?? persona.goal ?? "";
}

function getArrayText(value) {
    if (Array.isArray(value)) return value.join(", ");
    return value ?? "";
}

function toArray(value) {
    if (Array.isArray(value)) return value;
    if (!value) return [];

    return String(value)
        .split(/[\n,]/)
        .map(item => item.trim())
        .filter(Boolean);
}

function formatDate(value) {
    if (!value) return "Recently created";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recently created";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");

    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 3500);
}

function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
    document.body.style.overflow = "hidden";
}

function closeModal(id) {
    document.getElementById(id).classList.add("hidden");

    if (!document.querySelector(".modal-overlay:not(.hidden)")) {
        document.body.style.overflow = "";
    }
}

// ------------------------------------------
// BACKEND HEALTH
// ------------------------------------------

async function checkBackend() {
    const indicator = document.getElementById("apiIndicator");
    const status = document.getElementById("apiStatus");

    try {
        await apiRequest("/health");
        indicator.className = "status-indicator online";
        status.textContent = "API Connected";
    } catch {
        indicator.className = "status-indicator offline";
        status.textContent = "API Offline";
    }
}

// ------------------------------------------
// GET ALL PERSONAS
// GET /api/personas?limit=100&offset=0
// ------------------------------------------

async function loadPersonas() {
    grid.innerHTML = `
        <div class="loading-state">
            <div class="loader"></div>
            <p>Loading personas...</p>
        </div>
    `;

    emptyState.classList.add("hidden");
    errorState.classList.add("hidden");

    try {
        const response = await apiRequest(
            "/api/personas?limit=100&offset=0"
        );

        personas = getPersonasFromResponse(response);

        updateStatistics();
        renderPersonas();

    } catch (error) {
        console.error("Loading personas failed:", error);

        grid.innerHTML = "";
        errorState.classList.remove("hidden");

        document.getElementById("errorMessage").textContent =
            error.message;
    }
}

// ------------------------------------------
// STATISTICS
// ------------------------------------------

function updateStatistics() {
    const active = personas.filter(p => getStatus(p) === "active");
    const archived = personas.filter(p => getStatus(p) === "archived");

    document.getElementById("totalPersonas").textContent = personas.length;
    document.getElementById("activePersonas").textContent = active.length;
    document.getElementById("archivedPersonas").textContent = archived.length;

    const fields = [
        "role", "experience_level", "skills",
        "goals", "preferences", "challenges", "working_style"
    ];

    let completed = 0;

    personas.forEach(persona => {
        fields.forEach(field => {
            const value = persona[field];
            if (
                value !== undefined &&
                value !== null &&
                value !== "" &&
                (!Array.isArray(value) || value.length > 0)
            ) {
                completed++;
            }
        });
    });

    const possible = personas.length * fields.length;
    const coverage = possible
        ? Math.round((completed / possible) * 100)
        : 0;

    document.getElementById("profileCoverage").textContent = `${coverage}%`;
}

// ------------------------------------------
// RENDER PERSONA CARDS
// ------------------------------------------

function renderPersonas() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;
    const selectedSort = sortFilter.value;

    let filtered = personas.filter(persona => {
        const status = getStatus(persona);

        const matchesStatus =
            selectedStatus === "all" || status === selectedStatus;

        const searchText = [
            getName(persona),
            getRole(persona),
            getExperience(persona),
            getBio(persona)
        ].join(" ").toLowerCase();

        return matchesStatus && searchText.includes(query);
    });

    if (selectedSort === "name") {
        filtered.sort((a, b) => getName(a).localeCompare(getName(b)));
    } else if (selectedSort === "newest") {
        filtered.sort((a, b) =>
            new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );
    } else if (selectedSort === "oldest") {
        filtered.sort((a, b) =>
            new Date(a.created_at || 0) - new Date(b.created_at || 0)
        );
    }

    if (!filtered.length) {
        grid.innerHTML = "";
        emptyState.classList.remove("hidden");
        return;
    }

    emptyState.classList.add("hidden");

    grid.innerHTML = filtered.map(persona => {
        const id = getId(persona);
        const name = getName(persona);
        const status = getStatus(persona);

        const lifecycleAction = status === "archived"
            ? `<button class="card-action" data-action="restore" data-id="${escapeHTML(id)}">Restore</button>`
            : `<button class="card-action danger" data-action="archive" data-id="${escapeHTML(id)}">Archive</button>`;

        return `
            <article class="persona-card">
                <div class="persona-card-top">
                    <div class="persona-avatar">
                        ${escapeHTML(name.charAt(0).toUpperCase())}
                    </div>
                    <span class="persona-status ${escapeHTML(status)}">
                        ${escapeHTML(status)}
                    </span>
                </div>

                <h3>${escapeHTML(name)}</h3>
                <p class="persona-role">${escapeHTML(getRole(persona))}</p>

                <div class="persona-meta">
                    <span>${escapeHTML(getExperience(persona))}</span>
                </div>

                <p class="persona-description">
                    ${escapeHTML(getBio(persona) || "No description available.")}
                </p>

                <div class="persona-card-footer">
                    <span class="persona-date">
                        ${formatDate(persona.created_at)}
                    </span>

                    <div class="card-actions">
                        <button class="card-action"
                            data-action="view" data-id="${escapeHTML(id)}">
                            View
                        </button>

                        <button class="card-action"
                            data-action="edit" data-id="${escapeHTML(id)}">
                            Edit
                        </button>

                        ${lifecycleAction}
                    </div>
                </div>
            </article>
        `;
    }).join("");
}

// ------------------------------------------
// CREATE PERSONA
// POST /api/personas/generate
//
// Actual request schema:
// {
//   role: string,
//   experience: string,
//   goal: string
// }
// ------------------------------------------

document.getElementById("openCreateModal").addEventListener("click", () => {
    document.getElementById("createPersonaForm").reset();
    openModal("createModal");
});

document.getElementById("emptyCreateButton").addEventListener("click", () => {
    document.getElementById("createPersonaForm").reset();
    openModal("createModal");
});

document.getElementById("createPersonaForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = document.getElementById("createSubmitButton");

    const payload = {
        role: document.getElementById("personaRole").value.trim(),
        experience: document.getElementById("personaExperience").value.trim(),
        goal: document.getElementById("personaGoal").value.trim()
    };

    if (!payload.role || !payload.experience || !payload.goal) {
        showToast("Please complete all required fields.", "error");
        return;
    }

    button.disabled = true;
    button.textContent = "Generating...";

    try {
        const result = await apiRequest("/api/personas/generate", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        console.log("Persona generation response:", result);

        closeModal("createModal");
        event.target.reset();

        showToast("Persona generation request completed.");
        await loadPersonas();

    } catch (error) {
        console.error("Persona generation failed:", error);
        showToast(error.message || "Persona generation failed.", "error");
    } finally {
        button.disabled = false;
        button.textContent = "Generate Persona";
    }
});

// ------------------------------------------
// GET SINGLE PERSONA
// GET /api/personas/{persona_id}
// ------------------------------------------

async function viewPersona(persona) {
    const id = getId(persona);

    selectedPersona = persona;
    document.getElementById("detailsName").textContent = "Loading persona...";
    document.getElementById("detailsContent").innerHTML = `
        <div class="loading-state">
            <div class="loader"></div>
            <p>Loading profile details...</p>
        </div>
    `;

    openModal("detailsModal");

    try {
        const result = await apiRequest(
            `/api/personas/${encodeURIComponent(id)}`
        );

        const detail = result && typeof result === "object" ? result : persona;
        selectedPersona = detail;

        document.getElementById("detailsName").textContent = getName(detail);

        document.getElementById("detailsContent").innerHTML = `
            <div class="detail-information">
                <div>
                    <small>Persona ID</small>
                    <strong>${escapeHTML(id)}</strong>
                </div>
                <div>
                    <small>Role</small>
                    <strong>${escapeHTML(getRole(detail))}</strong>
                </div>
                <div>
                    <small>Experience</small>
                    <strong>${escapeHTML(getExperience(detail))}</strong>
                </div>
                <div>
                    <small>Status</small>
                    <strong>${escapeHTML(getStatus(detail))}</strong>
                </div>
            </div>

            ${detailBlock("Skills", detail.skills)}
            ${detailBlock("Goals", detail.goals)}
            ${detailBlock("Preferences", detail.preferences)}
            ${detailBlock("Challenges", detail.challenges)}
            ${detailBlock("Working Style", detail.working_style)}
        `;

    } catch (error) {
        console.error("Get persona failed:", error);

        document.getElementById("detailsName").textContent = getName(persona);
        document.getElementById("detailsContent").innerHTML = `
            <p>Could not load full persona details: ${escapeHTML(error.message)}</p>
        `;
    }
}

function detailBlock(title, value) {
    const text = getArrayText(value);

    return `
        <div class="detail-block">
            <h4>${escapeHTML(title)}</h4>
            <p>${escapeHTML(text || "Not provided.")}</p>
        </div>
    `;
}

document.getElementById("detailsEditButton").addEventListener("click", () => {
    if (!selectedPersona) return;

    closeModal("detailsModal");
    editPersona(selectedPersona);
});

// ------------------------------------------
// EDIT PERSONA
// PATCH /api/personas/{persona_id}
//
// Actual request schema:
// role, experience_level, skills[], goals[],
// preferences[], challenges[], working_style
// ------------------------------------------

function editPersona(persona) {
    selectedPersona = persona;

    document.getElementById("editPersonaId").value = getId(persona);
    document.getElementById("editRole").value = persona.role ?? "";
    document.getElementById("editExperience").value =
        persona.experience_level ?? "";

    document.getElementById("editSkills").value =
        getArrayText(persona.skills);

    document.getElementById("editGoals").value =
        getArrayText(persona.goals);

    document.getElementById("editPreferences").value =
        getArrayText(persona.preferences);

    document.getElementById("editChallenges").value =
        getArrayText(persona.challenges);

    document.getElementById("editWorkingStyle").value =
        persona.working_style ?? "";

    openModal("editModal");
}

document.getElementById("editPersonaForm").addEventListener("submit", async event => {
    event.preventDefault();

    const id = document.getElementById("editPersonaId").value;
    const button = document.getElementById("editSubmitButton");

    const payload = {
        role: document.getElementById("editRole").value.trim(),
        experience_level: document.getElementById("editExperience").value.trim(),
        skills: toArray(document.getElementById("editSkills").value),
        goals: toArray(document.getElementById("editGoals").value),
        preferences: toArray(document.getElementById("editPreferences").value),
        challenges: toArray(document.getElementById("editChallenges").value),
        working_style: document.getElementById("editWorkingStyle").value.trim()
    };

    button.disabled = true;
    button.textContent = "Saving...";

    try {
        await apiRequest(`/api/personas/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify(payload)
        });

        closeModal("editModal");
        showToast("Persona updated successfully.");
        await loadPersonas();

    } catch (error) {
        console.error("Persona update failed:", error);
        showToast(error.message || "Could not update persona.", "error");
    } finally {
        button.disabled = false;
        button.textContent = "Save Changes";
    }
});

// ------------------------------------------
// ARCHIVE PERSONA
// PATCH /api/personas/{persona_id}/archive
// ------------------------------------------

async function archivePersona(id) {
    if (!confirm("Are you sure you want to archive this persona?")) return;

    try {
        await apiRequest(
            `/api/personas/${encodeURIComponent(id)}/archive`,
            { method: "PATCH" }
        );

        showToast("Persona archived successfully.");
        await loadPersonas();

    } catch (error) {
        console.error("Archive failed:", error);
        showToast(error.message || "Could not archive persona.", "error");
    }
}

// ------------------------------------------
// RESTORE PERSONA
// PATCH /api/personas/{persona_id}/restore
// ------------------------------------------

async function restorePersona(id) {
    try {
        await apiRequest(
            `/api/personas/${encodeURIComponent(id)}/restore`,
            { method: "PATCH" }
        );

        showToast("Persona restored successfully.");
        await loadPersonas();

    } catch (error) {
        console.error("Restore failed:", error);
        showToast(error.message || "Could not restore persona.", "error");
    }
}

// ------------------------------------------
// CARD ACTIONS
// ------------------------------------------

grid.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const persona = personas.find(
        item => String(getId(item)) === String(id)
    );

    if (!persona) return;

    switch (button.dataset.action) {
        case "view":
            viewPersona(persona);
            break;

        case "edit":
            editPersona(persona);
            break;

        case "archive":
            archivePersona(id);
            break;

        case "restore":
            restorePersona(id);
            break;
    }
});

// ------------------------------------------
// SEARCH, FILTER, SORT
// ------------------------------------------

searchInput.addEventListener("input", renderPersonas);
statusFilter.addEventListener("change", renderPersonas);
sortFilter.addEventListener("change", renderPersonas);

document.getElementById("refreshButton").addEventListener("click", async () => {
    await loadPersonas();
    showToast("Persona library refreshed.");
});

document.getElementById("retryButton").addEventListener("click", loadPersonas);

// ------------------------------------------
// MODAL CONTROLS
// ------------------------------------------

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
        closeModal(button.dataset.close);
    });
});

document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            closeModal(overlay.id);
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay:not(.hidden)")
            .forEach(modal => closeModal(modal.id));
    }
});

// ------------------------------------------
// MOBILE SIDEBAR
// ------------------------------------------

document.getElementById("menuToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});

// ------------------------------------------
// INITIALIZE
// ------------------------------------------

checkBackend();
loadPersonas();
