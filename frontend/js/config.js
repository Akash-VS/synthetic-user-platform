/* PERSONAFORGE API CONFIGURATION */

const API_BASE_URL = (
    window.PERSONAFORGE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");


/* COMMON API REQUEST FUNCTION */

async function apiRequest(endpoint, options = {}) {
    let response;

    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });
    } catch (error) {
        throw new Error(
            "Cannot connect to the backend. Make sure FastAPI is running and CORS is configured."
        );
    }

    const responseText = await response.text();
    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = responseText;
        }
    }

    if (!response.ok) {
        const detail = data?.detail;

        let message;

        if (typeof detail === "string") {
            message = detail;
        } else if (Array.isArray(detail)) {
            message = detail.map(item => item.msg || JSON.stringify(item)).join("; ");
        } else {
            message = `API request failed (${response.status})`;
        }

        throw new Error(message);
    }

    return data;
}


/* COMMON HELPERS */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function getPersonaId(persona) {
    return persona?.persona_id ?? persona?.id;
}

function getPersonaStatus(persona) {
    return String(
        persona?.persona_status ?? persona?.status ?? "active"
    ).toLowerCase();
}

function getPersonaList(data) {
    if (Array.isArray(data)) return data;

    for (const key of ["personas", "items", "results", "data"]) {
        if (Array.isArray(data?.[key])) return data[key];
    }

    return [];
}

function parsePersonaValues(value) {
    if (Array.isArray(value)) return value;

    if (value === null || value === undefined || value === "") {
        return [];
    }

    if (typeof value === "object") {
        return [JSON.stringify(value)];
    }

    return String(value)
        .split(/[,;\n]/)
        .map(item => item.trim())
        .filter(Boolean);
}

function formatPersonaValue(value) {
    if (value === null || value === undefined || value === "") {
        return "Not provided";
    }

    if (Array.isArray(value)) {
        return value.map(formatPersonaValue).join(", ");
    }

    if (typeof value === "object") {
        return JSON.stringify(value, null, 2);
    }

    return String(value);
}