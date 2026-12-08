
/* ============================================
   PERSONAFORGE - WEBSITE RESEARCH
   Website analysis, feature selection,
   persona selection and website simulation.
============================================ */

(() => {
    "use strict";

    const API_BASE = (
        window.API_BASE_URL || "http://127.0.0.1:8000"
    ).replace(/\/$/, "");

    const state = {
        analysis: null,
        features: [],
        selectedFeatureIds: new Set(),
        personas: [],
        selectedPersonaIds: new Set(),
        simulation: null,
        mode: "single"
    };

    const $ = (id) => document.getElementById(id);

    function parsePossibleJSON(value) {
        if (typeof value !== "string") return value;

        try {
            return JSON.parse(value);
        } catch {
            return value;
        }
    }

    function normalizeObject(value) {
        const parsed = parsePossibleJSON(value);

        if (typeof parsed === "string") {
            return { message: parsed };
        }

        return parsed && typeof parsed === "object" ? parsed : {};
    }

    function showMessage(id, message, type = "info") {
        const element = $(id);
        if (!element) return;

        element.textContent = message;
        element.className = `message ${type}`;
    }

    function clearMessage(id) {
        const element = $(id);
        if (!element) return;

        element.textContent = "";
        element.className = "message";
    }

    function showToast(message) {
        const toast = $("toast");
        toast.textContent = message;
        toast.classList.add("show");

        window.clearTimeout(showToast.timer);
        showToast.timer = window.setTimeout(() => {
            toast.classList.remove("show");
        }, 3000);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function safeArray(value) {
        return Array.isArray(value) ? value : [];
    }

    async function apiRequest(path, options = {}) {
        const response = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...(options.headers || {})
            }
        });

        const rawText = await response.text();
        let data = rawText;

        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch {
            data = rawText;
        }

        if (!response.ok) {
            const detail = normalizeObject(data);
            let message = detail.detail || detail.message || rawText;

            if (Array.isArray(message)) {
                message = message.map(item => item.msg || JSON.stringify(item)).join("; ");
            }

            if (typeof message === "object") {
                message = JSON.stringify(message);
            }

            throw new Error(message || `Request failed (${response.status})`);
        }

        return normalizeObject(data);
    }

    function setButtonLoading(button, loading, loadingText = "Please wait...") {
        if (!button) return;

        if (loading) {
            button.dataset.originalText = button.textContent;
            button.textContent = loadingText;
            button.disabled = true;
        } else {
            button.textContent = button.dataset.originalText || button.textContent;
            button.disabled = false;
        }
    }

    function setApiStatus(online) {
        const dotIds = ["apiDot", "topApiDot"];

        dotIds.forEach(id => {
            $(id).classList.toggle("online", online);
            $(id).classList.toggle("offline", !online);
        });

        $("apiStatus").textContent = online ? "Backend Connected" : "Backend Offline";
        $("topApiStatus").textContent = online ? "API Connected" : "API Offline";
    }

    async function checkAPI() {
        try {
            await apiRequest("/health");
            setApiStatus(true);
        } catch {
            setApiStatus(false);
        }
    }

    function updateWorkflow(currentStep) {
        document.querySelectorAll(".workflow-step").forEach(step => {
            const number = Number(step.dataset.step);

            step.classList.toggle("active", number === currentStep);
            step.classList.toggle("completed", number < currentStep);
        });
    }

    function scrollToSection(id) {
        $(id).scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    /* =========================================
       STEP 1 - WEBSITE ANALYSIS
    ========================================= */

    async function analyzeWebsite(event) {
        event.preventDefault();

        const url = $("websiteUrl").value.trim();

        if (!url) {
            showMessage("analysisMessage", "Please enter a website URL.", "error");
            return;
        }

        try {
            new URL(url);
        } catch {
            showMessage("analysisMessage", "Please enter a valid URL including https:// or http://.", "error");
            return;
        }

        const button = $("analyzeBtn");
        setButtonLoading(button, true, "Analyzing website...");
        showMessage("analysisMessage", "Inspecting the website and identifying features. This may take some time.", "info");

        $("analysisOverview").hidden = true;
        $("websiteDetails").hidden = true;

        $("featureList").innerHTML = '<div class="empty-state">Analyzing website...</div>';
        $("continueToConfigBtn").disabled = true;

        state.analysis = null;
        state.features = [];
        state.selectedFeatureIds.clear();
        state.selectedPersonaIds.clear();
        state.simulation = null;

        try {
            /*
              Automatic Website Analysis:
              POST /api/websites/analyze

              Request:
              {
                website_url: "https://example.com/"
              }

              Response includes:
              analysis_id, website_name, pages, features,
              total_pages_discovered, overall_observations.
            */

            const result = await apiRequest("/api/websites/analyze", {
                method: "POST",
                body: JSON.stringify({
                    website_url: url
                })
            });

            if (!result.analysis_id) {
                throw new Error("The analysis response did not contain an analysis_id. Please check the backend response.");
            }

            state.analysis = result;
            state.features = safeArray(result.features);

            renderAnalysis(result);
            renderFeatures();

            showMessage(
                "analysisMessage",
                `Website analysis completed. Found ${state.features.length} features.`,
                "success"
            );

            updateWorkflow(2);
            scrollToSection("featuresSection");

        } catch (error) {
            $("featureList").innerHTML = '<div class="empty-state">Website analysis failed. Try again.</div>';

            showMessage(
                "analysisMessage",
                error.message || "Unable to analyze website.",
                "error"
            );
        } finally {
            setButtonLoading(button, false);
            button.disabled = false;
        }
    }

    function renderAnalysis(data) {
        $("analysisOverview").hidden = false;
        $("websiteDetails").hidden = false;

        $("websiteName").textContent = data.website_name || data.page_title || "Website";
        $("pageCount").textContent = data.total_pages_discovered ?? safeArray(data.pages).length;
        $("featureCount").textContent = data.total_features_identified ?? safeArray(data.features).length;
        $("analysisId").textContent = data.analysis_id;

        const pages = safeArray(data.pages);

        $("discoveredPages").innerHTML = pages.length
            ? pages.map(page => `
                <div>↗ <a href="${escapeHTML(page)}" target="_blank" rel="noopener noreferrer">${escapeHTML(page)}</a></div>
            `).join("")
            : "<div>No pages were returned.</div>";

        const observations = safeArray(data.overall_observations);

        $("websiteObservations").innerHTML = observations.length
            ? observations.map(item => `<div>• ${escapeHTML(item)}</div>`).join("")
            : "<div>No observations were returned.</div>";
    }

    /* =========================================
       STEP 2 - FEATURE SELECTION
    ========================================= */

    function renderFeatures() {
        const container = $("featureList");

        if (!state.features.length) {
            container.innerHTML = '<div class="empty-state">No features were identified for this website.</div>';
            updateFeatureSelection();
            return;
        }

        container.innerHTML = state.features.map((feature, index) => {
            const id = String(feature.feature_id);
            const checked = state.selectedFeatureIds.has(id);

            return `
                <article class="feature-card ${checked ? "selected" : ""}" data-feature-card="${escapeHTML(id)}">
                    <div class="feature-card-top">
                        <input
                            type="checkbox"
                            class="feature-checkbox"
                            data-feature-id="${escapeHTML(id)}"
                            ${checked ? "checked" : ""}
                            aria-label="Select ${escapeHTML(feature.feature_name)}"
                        >
                        <div>
                            <strong>${escapeHTML(feature.feature_name || `Feature ${index + 1}`)}</strong>
                            <p>${escapeHTML(feature.description || "No description provided.")}</p>
                        </div>
                    </div>

                    <div class="feature-meta">
                        <span>${escapeHTML(feature.category || "Uncategorized")}</span>
                        <span>Confidence: ${escapeHTML(feature.confidence || "Not specified")}</span>
                    </div>

                    <div class="feature-extra">
                        <div><strong>Page:</strong> ${escapeHTML(feature.page_url || "Not specified")}</div>
                        <div><strong>Evidence:</strong> ${escapeHTML(safeArray(feature.evidence).join(", ") || "Not specified")}</div>
                        <div><strong>Suggested tasks:</strong> ${escapeHTML(safeArray(feature.suggested_tasks).join("; ") || "Not specified")}</div>
                        ${safeArray(feature.limitations).length
                            ? `<div><strong>Limitations:</strong> ${escapeHTML(feature.limitations.join("; "))}</div>`
                            : ""}
                    </div>
                </article>
            `;
        }).join("");

        container.querySelectorAll(".feature-checkbox").forEach(checkbox => {
            checkbox.addEventListener("change", () => {
                const id = checkbox.dataset.featureId;

                if (checkbox.checked) {
                    if (state.selectedFeatureIds.size >= 20) {
                        checkbox.checked = false;
                        showMessage("featureMessage", "You can select a maximum of 20 features.", "error");
                        return;
                    }

                    state.selectedFeatureIds.add(id);
                } else {
                    state.selectedFeatureIds.delete(id);
                }

                checkbox.closest(".feature-card").classList.toggle("selected", checkbox.checked);
                clearMessage("featureMessage");
                updateFeatureSelection();
            });
        });

        updateFeatureSelection();
    }

    function updateFeatureSelection() {
        const count = state.selectedFeatureIds.size;

        $("selectedFeatureCount").textContent = `${count} feature${count === 1 ? "" : "s"} selected`;
        $("configFeatureCount").textContent = count;

        $("continueToConfigBtn").disabled = !state.analysis || count < 1 || count > 20;

        $("featureList").querySelectorAll(".feature-checkbox").forEach(checkbox => {
            checkbox.checked = state.selectedFeatureIds.has(checkbox.dataset.featureId);
        });
    }

    function selectAllFeatures() {
        if (!state.features.length) return;

        state.selectedFeatureIds.clear();

        state.features.slice(0, 20).forEach(feature => {
            state.selectedFeatureIds.add(String(feature.feature_id));
        });

        if (state.features.length > 20) {
            showMessage("featureMessage", "Only the first 20 features were selected because the API allows a maximum of 20.", "info");
        } else {
            clearMessage("featureMessage");
        }

        renderFeatures();
    }

    function clearFeatures() {
        state.selectedFeatureIds.clear();
        clearMessage("featureMessage");
        renderFeatures();
    }

    /* =========================================
       STEP 3 - PERSONA CONFIGURATION
    ========================================= */

    function extractPersonaArray(data) {
        if (Array.isArray(data)) return data;

        const possibleKeys = [
            "personas",
            "items",
            "results",
            "data"
        ];

        for (const key of possibleKeys) {
            if (Array.isArray(data[key])) return data[key];
        }

        return [];
    }

    function getPersonaId(persona) {
        return persona.persona_id ?? persona.id ?? persona.user_id ?? null;
    }

    function getPersonaName(persona) {
        return persona.persona_name
            ?? persona.name
            ?? persona.role
            ?? `Persona ${getPersonaId(persona)}`;
    }

    async function loadPersonas() {
        const container = $("personaList");
        container.innerHTML = '<div class="empty-state">Loading personas...</div>';

        try {
            const data = await apiRequest("/api/personas?limit=100&offset=0");
            const personas = extractPersonaArray(data);

            state.personas = personas.filter(persona => {
                const id = Number(getPersonaId(persona));
                return Number.isInteger(id) && id > 0;
            });

            renderPersonas();

        } catch (error) {
            container.innerHTML = `
                <div class="empty-state">
                    Unable to load personas automatically.
                    You can enter Persona IDs manually below.
                    <br><br>${escapeHTML(error.message)}
                </div>
            `;
        }
    }

    function renderPersonas() {
        const container = $("personaList");

        if (!state.personas.length) {
            container.innerHTML = `
                <div class="empty-state">
                    No personas were returned by the API.
                    Enter your Persona IDs manually below.
                </div>
            `;
            updateConfigurationSummary();
            return;
        }

        container.innerHTML = state.personas.map(persona => {
            const id = Number(getPersonaId(persona));
            const name = getPersonaName(persona);
            const role = persona.role || persona.occupation || "Synthetic persona";
            const checked = state.selectedPersonaIds.has(id);

            return `
                <label class="persona-option ${checked ? "selected" : ""}">
                    <input
                        type="checkbox"
                        class="persona-checkbox"
                        value="${id}"
                        ${checked ? "checked" : ""}
                    >
                    <span>
                        <strong>${escapeHTML(name)}</strong>
                        <small>ID: ${id} · ${escapeHTML(role)}</small>
                    </span>
                </label>
            `;
        }).join("");

        container.querySelectorAll(".persona-checkbox").forEach(checkbox => {
            checkbox.addEventListener("change", () => {
                const id = Number(checkbox.value);

                if (state.mode === "single" && checkbox.checked) {
                    state.selectedPersonaIds.clear();
                }

                if (checkbox.checked) {
                    if (state.selectedPersonaIds.size >= 50) {
                        checkbox.checked = false;
                        showMessage("configurationMessage", "A maximum of 50 personas can be selected.", "error");
                        return;
                    }

                    state.selectedPersonaIds.add(id);
                } else {
                    state.selectedPersonaIds.delete(id);
                }

                renderPersonas();
                updateConfigurationSummary();
            });
        });

        updateConfigurationSummary();
    }

    function parseManualPersonaIds() {
        const raw = $("manualPersonaIds").value.trim();

        if (!raw) return [];

        const parts = raw.split(",").map(value => value.trim());

        if (parts.some(value => !/^\d+$/.test(value) || Number(value) < 1)) {
            throw new Error("Enter valid positive numeric Persona IDs separated by commas.");
        }

        return [...new Set(parts.map(Number))];
    }

    function getSelectedPersonaIds() {
        const manualIds = parseManualPersonaIds();

        if (manualIds.length) {
            return manualIds;
        }

        return [...state.selectedPersonaIds];
    }

    function updateConfigurationSummary() {
        $("configPersonaCount").textContent = state.selectedPersonaIds.size;
        $("configFeatureCount").textContent = state.selectedFeatureIds.size;
        $("configMode").textContent = state.mode === "single" ? "Single User" : "Multiple Users";

        const count = state.selectedPersonaIds.size;
        $("runSimulationBtn").disabled = (
            !state.analysis ||
            state.selectedFeatureIds.size < 1 ||
            count < 1 ||
            (state.mode === "single" && count > 1)
        );
    }

    function setSimulationMode(mode) {
        state.mode = mode;

        $("singleModeCard").classList.toggle("selected", mode === "single");
        $("multiModeCard").classList.toggle("selected", mode === "multiple");

        if (mode === "single" && state.selectedPersonaIds.size > 1) {
            const firstId = [...state.selectedPersonaIds][0];
            state.selectedPersonaIds.clear();
            state.selectedPersonaIds.add(firstId);
        }

        $("manualPersonaIds").value = "";
        clearMessage("configurationMessage");

        renderPersonas();
        updateConfigurationSummary();
    }

    function validateConfiguration() {
        if (!state.analysis?.analysis_id) {
            throw new Error("Please analyze a website first.");
        }

        const featureIds = [...state.selectedFeatureIds];

        if (featureIds.length < 1 || featureIds.length > 20) {
            throw new Error("Select between 1 and 20 features.");
        }

        const personaIds = getSelectedPersonaIds();

        if (!personaIds.length || personaIds.length > 50) {
            throw new Error("Select between 1 and 50 personas.");
        }

        if (state.mode === "single" && personaIds.length !== 1) {
            throw new Error("Single-user mode requires exactly one persona.");
        }

        if (state.mode === "multiple" && personaIds.length < 2) {
            throw new Error("Multiple-user mode requires at least two personas.");
        }

        const task = $("simulationTask").value.trim();

        if (task.length < 5 || task.length > 1000) {
            throw new Error("The simulation task must contain between 5 and 1000 characters.");
        }

        return {
            analysis_id: Number(state.analysis.analysis_id),
            selected_feature_ids: featureIds,
            persona_ids: personaIds,
            task
        };
    }

    /* =========================================
       STEP 4 - WEBSITE SIMULATION
    ========================================= */

    async function runSimulation() {
        const button = $("runSimulationBtn");

        let payload;

        try {
            payload = validateConfiguration();
        } catch (error) {
            showMessage("configurationMessage", error.message, "error");
            return;
        }

        setButtonLoading(button, true, "Running simulation...");
        showMessage("configurationMessage", "Synthetic users are evaluating the selected website features...", "info");

        try {
            /*
              POST /api/websites/simulate

              Exact request:
              {
                analysis_id: number,
                selected_feature_ids: string[],
                persona_ids: number[],
                task: string
              }

              One persona ID = single-user simulation.
              Multiple persona IDs = multi-user simulation.
            */

            const result = await apiRequest("/api/websites/simulate", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            state.simulation = result;

            renderSimulationResults(result);

            showMessage("configurationMessage", "Simulation completed successfully.", "success");
            updateWorkflow(4);
            scrollToSection("resultsSection");
            showToast("Simulation completed successfully.");

        } catch (error) {
            showMessage(
                "configurationMessage",
                error.message || "Simulation failed.",
                "error"
            );
        } finally {
            setButtonLoading(button, false);
            updateConfigurationSummary();
        }
    }

    /* =========================================
       RESULTS RENDERING
    ========================================= */

    function renderSimulationResults(data) {
        $("resultSimulationId").textContent = data.simulation_id || "-";
        $("resultProductName").textContent = data.product_name || "-";
        $("resultTotalUsers").textContent = data.total_users ?? safeArray(data.results).length;

        const satisfaction = Number(data.average_satisfaction);

        $("resultSatisfaction").textContent = Number.isFinite(satisfaction)
            ? `${satisfaction.toFixed(1)} / 5`
            : "-";

        $("simulationSummary").textContent = data.summary || "No summary was provided.";

        renderFeatureEvaluations(safeArray(data.results));
        renderUserJourneys(safeArray(data.results));

        renderStringList("commonProblems", safeArray(data.common_problems));
        renderStringList("commonSuggestions", safeArray(data.common_suggestions));

        const feedback = $("feedbackAnalysis");
        feedback.innerHTML = "";

        const analysis = data.feedback_analysis || {};

        if (Object.keys(analysis).length) {
            const pre = document.createElement("pre");
            pre.textContent = JSON.stringify(analysis, null, 2);
            feedback.appendChild(pre);
        } else {
            feedback.textContent = "No additional feedback analysis was returned.";
        }
    }

    function renderFeatureEvaluations(results) {
        const container = $("featureEvaluations");

        if (!results.length) {
            container.innerHTML = '<div class="empty-state">No user results were returned.</div>';
            return;
        }

        container.innerHTML = results.map(user => {
            const evaluations = safeArray(user.feature_evaluations);

            return `
                <article class="user-result-card">
                    <h4>${escapeHTML(user.persona_name || `Persona ${user.persona_id}`)} · ID ${escapeHTML(user.persona_id)}</h4>
                    ${evaluations.length ? evaluations.map(item => `
                        <div class="evaluation-item">
                            <p><strong>${escapeHTML(item.feature_name)}</strong></p>
                            <p>Rating: <span class="rating">${escapeHTML(item.rating)} / 5</span></p>
                            <p><strong>Experience:</strong> ${escapeHTML(item.experience)}</p>
                            ${item.problem ? `<p><strong>Problem:</strong> ${escapeHTML(item.problem)}</p>` : ""}
                            ${item.suggestion ? `<p><strong>Suggestion:</strong> ${escapeHTML(item.suggestion)}</p>` : ""}
                        </div>
                        <hr>
                    `).join("") : "<p>No feature evaluations returned.</p>"}
                    <p><strong>Overall satisfaction:</strong> ${escapeHTML(user.overall_satisfaction)} / 5</p>
                    <p><strong>Purchase decision:</strong> ${escapeHTML(user.purchase_decision)}</p>
                    <p><strong>Feedback:</strong> ${escapeHTML(user.feedback)}</p>
                    ${renderListHTML("Main problems", safeArray(user.main_problems))}
                    ${renderListHTML("Suggestions", safeArray(user.suggestions))}
                </article>
            `;
        }).join("");
    }

    function renderUserJourneys(results) {
        const container = $("userJourneys");

        if (!results.length) {
            container.innerHTML = '<div class="empty-state">No journey data returned.</div>';
            return;
        }

        container.innerHTML = results.map(user => {
            const journey = safeArray(user.journey);

            return `
                <article class="user-result-card">
                    <h4>${escapeHTML(user.persona_name || `Persona ${user.persona_id}`)} · Journey</h4>
                    ${journey.length ? `
                        <ol>
                            ${journey.map(step => `
                                <li>
                                    <p><strong>Step ${escapeHTML(step.step_number)}:</strong> ${escapeHTML(step.action)}</p>
                                    <p><strong>Decision:</strong> ${escapeHTML(step.decision)}</p>
                                    <p><strong>Reason:</strong> ${escapeHTML(step.reason)}</p>
                                    <p><strong>Difficulty:</strong> ${escapeHTML(step.difficulty || "none")}</p>
                                </li>
                            `).join("")}
                        </ol>
                    ` : "<p>No journey steps returned.</p>"}
                </article>
            `;
        }).join("");
    }

    function renderListHTML(title, items) {
        if (!items.length) return "";

        return `
            <p><strong>${escapeHTML(title)}:</strong></p>
            <ul>${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
        `;
    }

    function renderStringList(elementId, items) {
        const container = $(elementId);

        if (!items.length) {
            container.innerHTML = "<div>No items returned.</div>";
            return;
        }

        container.innerHTML = items.map(item => `
            <div>• ${escapeHTML(item)}</div>
        `).join("");
    }

    /* =========================================
       RESET WORKFLOW
    ========================================= */

    function resetResearch() {
        state.analysis = null;
        state.features = [];
        state.selectedFeatureIds.clear();
        state.selectedPersonaIds.clear();
        state.simulation = null;

        $("websiteForm").reset();
        $("analysisOverview").hidden = true;
        $("websiteDetails").hidden = true;

        $("featureList").innerHTML = '<div class="empty-state">Analyze a website to discover its features.</div>';
        $("personaList").innerHTML = '<div class="empty-state">Load personas to begin.</div>';

        $("selectedFeatureCount").textContent = "0 features selected";
        $("configFeatureCount").textContent = "0";
        $("configPersonaCount").textContent = "0";

        $("manualPersonaIds").value = "";
        $("simulationTask").value = "Explore the product and evaluate its selected features.";

        $("featureEvaluations").innerHTML = "";
        $("userJourneys").innerHTML = "";
        $("commonProblems").innerHTML = "";
        $("commonSuggestions").innerHTML = "";
        $("feedbackAnalysis").textContent = "No feedback analysis available.";

        $("resultSimulationId").textContent = "-";
        $("resultProductName").textContent = "-";
        $("resultTotalUsers").textContent = "0";
        $("resultSatisfaction").textContent = "-";
        $("simulationSummary").textContent = "No simulation has been completed yet.";

        clearMessage("analysisMessage");
        clearMessage("featureMessage");
        clearMessage("configurationMessage");

        updateWorkflow(1);
        updateFeatureSelection();
        updateConfigurationSummary();

        scrollToSection("analysisSection");
    }

    /* =========================================
       EVENT LISTENERS
    ========================================= */

    function initialize() {
        $("currentYear").textContent = new Date().getFullYear();

        $("websiteForm").addEventListener("submit", analyzeWebsite);

        $("selectAllBtn").addEventListener("click", selectAllFeatures);
        $("clearFeaturesBtn").addEventListener("click", clearFeatures);

        $("continueToConfigBtn").addEventListener("click", async () => {
            if (!state.selectedFeatureIds.size) return;

            updateWorkflow(3);
            scrollToSection("configurationSection");

            await loadPersonas();
        });

        $("refreshPersonasBtn").addEventListener("click", loadPersonas);

        document.querySelectorAll('input[name="simulationMode"]').forEach(radio => {
            radio.addEventListener("change", () => {
                if (radio.checked) {
                    setSimulationMode(radio.value);
                }
            });
        });

        $("manualPersonaIds").addEventListener("input", () => {
            clearMessage("configurationMessage");
            updateConfigurationSummary();
        });

        $("runSimulationBtn").addEventListener("click", runSimulation);

        $("backToFeaturesBtn").addEventListener("click", () => {
            updateWorkflow(2);
            scrollToSection("featuresSection");
        });

        $("newResearchBtn").addEventListener("click", resetResearch);

        checkAPI();
    }

    document.addEventListener("DOMContentLoaded", initialize);
})();
