/* ==========================================
   PERSONAFORGE - MILESTONE 2
   RESEARCH LAB API INTEGRATION
========================================== */

(() => {
    "use strict";

    const API_BASE = (
        window.API_BASE_URL || "http://127.0.0.1:8000"
    ).replace(/\/$/, "");

    document.addEventListener("DOMContentLoaded", () => {
        initializeSidebar();
        checkBackend();
        initializePersonaLoader();
        initializePsychologicalProfile();
        initializeInterview();
        initializeSurvey();
        initializeMemories();
        initializeConsistencyValidation();
        initializeValidationReport();
    });

    /* ======================================
       COMMON FUNCTIONS
    ====================================== */

    function getPersonaId() {
        const input = document.getElementById("personaId");
        const raw = input.value.trim();
        const id = Number(raw);

        if (!raw || !Number.isInteger(id) || id <= 0) {
            showToast("Enter a valid Persona ID from Milestone 1.", "error");
            input.focus();
            return null;
        }

        return id;
    }

    async function apiRequest(endpoint, options = {}) {
        const headers = {
            ...(options.headers || {})
        };

        if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers
        });

        const responseText = await response.text();

        let result = responseText;

        if (responseText) {
            try {
                result = JSON.parse(responseText);
            } catch {
                // Keep plain-text responses unchanged.
            }
        }

        if (!response.ok) {
            let message = `Request failed (${response.status})`;

            if (typeof result === "string" && result.trim()) {
                message = result;
            } else if (result && result.detail) {
                message = typeof result.detail === "string"
                    ? result.detail
                    : JSON.stringify(result.detail);
            }

            throw new Error(message);
        }

        return result;
    }

    function displayResult(elementId, data) {
        const container = document.getElementById(elementId);

        if (!container) return;

        const output = container.querySelector(".result-content");

        if (!output) return;

        output.textContent = typeof data === "string"
            ? data
            : JSON.stringify(data, null, 2);

        container.classList.remove("hidden");
    }

    function hideResult(elementId) {
        document.getElementById(elementId)?.classList.add("hidden");
    }

    function setLoading(button, loading, originalText) {
        button.disabled = loading;

        button.textContent = loading
            ? "Please wait..."
            : originalText;
    }

    function showToast(message, type = "success") {
        const container = document.getElementById("toastContainer");

        const toast = document.createElement("div");

        toast.className = `toast ${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 4000);
    }

    /* ======================================
       BACKEND CONNECTION
       GET /health
    ====================================== */

    async function checkBackend() {
        const indicator = document.getElementById("apiIndicator");
        const status = document.getElementById("apiStatus");

        try {
            await apiRequest("/health");

            indicator.className = "status-indicator online";
            status.textContent = "API Connected";

        } catch (error) {
            indicator.className = "status-indicator offline";
            status.textContent = "API Disconnected";

            console.error("Backend connection:", error);
        }
    }

    /* ======================================
       SIDEBAR
    ====================================== */

    function initializeSidebar() {
        const toggle = document.getElementById("menuToggle");
        const sidebar = document.getElementById("sidebar");

        toggle?.addEventListener("click", () => {
            sidebar.classList.toggle("open");
        });
    }

    /* ======================================
       LOAD PERSONA
       GET /api/personas/{persona_id}
    ====================================== */

    function initializePersonaLoader() {
        const button = document.getElementById("loadPersonaButton");

        button.addEventListener("click", async () => {
            const personaId = getPersonaId();

            if (!personaId) return;

            setLoading(button, true, "Load Persona");

            try {
                await apiRequest(
                    `/api/personas/${personaId}`
                );

                const info = document.getElementById("personaInfo");

                info.textContent =
                    `Persona ID ${personaId} loaded successfully.`;

                info.classList.remove("hidden");

                showToast("Persona loaded successfully.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(button, false, "Load Persona");
            }
        });
    }

    /* ======================================
       1. PSYCHOLOGICAL PROFILE

       POST /api/personas/{persona_id}/psychological-profile

       No request body.
    ====================================== */

    function initializePsychologicalProfile() {
        const button = document.getElementById("profileAction");

        const originalText =
            "✦ Generate Psychological Profile";

        button.addEventListener("click", async () => {
            const personaId = getPersonaId();

            if (!personaId) return;

            hideResult("profileResult");

            setLoading(button, true, originalText);

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/psychological-profile`,
                    {
                        method: "POST"
                    }
                );

                displayResult("profileResult", result);

                showToast("Psychological profile generated.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(button, false, originalText);
            }
        });
    }

    /* ======================================
       2. SYNTHETIC INTERVIEW

       POST /api/personas/{persona_id}/interview

       Request body:
       {
           "question": "string"
       }
    ====================================== */

    function initializeInterview() {
        const form = document.getElementById("interviewForm");

        const button = document.getElementById("interviewAction");

        const originalText = "Generate Interview Response";

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            const personaId = getPersonaId();

            if (!personaId) return;

            const question = document
                .getElementById("interviewQuestion")
                .value.trim();

            if (!question) {
                showToast("Enter an interview question.", "error");
                return;
            }

            hideResult("interviewResult");

            setLoading(button, true, originalText);

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/interview`,
                    {
                        method: "POST",

                        body: JSON.stringify({
                            question: question
                        })
                    }
                );

                displayResult("interviewResult", result);

                showToast("Interview response generated.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(button, false, originalText);
            }
        });
    }

    /* ======================================
       3. SYNTHETIC SURVEY

       POST /api/personas/{persona_id}/survey

       Request body:
       {
           "questions": [
               {
                   "question": "string",
                   "question_type": "text",
                   "options": ["string"]
               }
           ]
       }
    ====================================== */

    function initializeSurvey() {
        const form = document.getElementById("surveyForm");

        const button = document.getElementById("surveyAction");

        const questionsContainer =
            document.getElementById("surveyQuestions");

        const addButton =
            document.getElementById("addSurveyQuestion");

        addButton.addEventListener("click", () => {
            const questionCount =
                questionsContainer.querySelectorAll(
                    ".survey-question"
                ).length;

            const wrapper = document.createElement("div");

            wrapper.className = "survey-question";

            const header = document.createElement("div");

            header.className = "survey-question-header";

            const title = document.createElement("label");

            title.textContent = `Question ${questionCount + 1} *`;

            const removeButton = document.createElement("button");

            removeButton.type = "button";
            removeButton.className = "remove-question";
            removeButton.textContent = "Remove";

            removeButton.addEventListener("click", () => {
                wrapper.remove();
                updateSurveyNumbers();
            });

            header.append(title, removeButton);

            const question = document.createElement("textarea");

            question.className = "survey-question-text";
            question.rows = 3;
            question.required = true;
            question.placeholder = "Enter survey question...";

            const typeLabel = document.createElement("label");

            typeLabel.textContent = "Question Type";

            const typeSelect = document.createElement("select");

            typeSelect.className = "survey-question-type";

            const textOption = document.createElement("option");

            textOption.value = "text";
            textOption.textContent = "Text";

            typeSelect.appendChild(textOption);

            const optionsLabel = document.createElement("label");

            optionsLabel.textContent =
                "Options (comma-separated, if applicable)";

            const optionsInput = document.createElement("input");

            optionsInput.className = "survey-question-options";

            optionsInput.placeholder =
                "Option 1, Option 2, Option 3";

            wrapper.append(
                header,
                question,
                typeLabel,
                typeSelect,
                optionsLabel,
                optionsInput
            );

            questionsContainer.appendChild(wrapper);
        });

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            const personaId = getPersonaId();

            if (!personaId) return;

            const questionBlocks =
                questionsContainer.querySelectorAll(".survey-question");

            const questions = [];

            for (const block of questionBlocks) {
                const question = block
                    .querySelector(".survey-question-text")
                    .value.trim();

                const question_type = block
                    .querySelector(".survey-question-type")
                    .value;

                const rawOptions = block
                    .querySelector(".survey-question-options")
                    .value.trim();

                if (!question) {
                    showToast(
                        "Please fill in every survey question.",
                        "error"
                    );
                    return;
                }

                const options = rawOptions
                    ? rawOptions
                        .split(",")
                        .map(option => option.trim())
                        .filter(Boolean)
                    : [];

                questions.push({
                    question: question,
                    question_type: question_type,
                    options: options
                });
            }

            if (questions.length === 0) {
                showToast("Add at least one survey question.", "error");
                return;
            }

            hideResult("surveyResult");

            setLoading(
                button,
                true,
                "Generate Survey Responses"
            );

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/survey`,
                    {
                        method: "POST",

                        body: JSON.stringify({
                            questions: questions
                        })
                    }
                );

                displayResult("surveyResult", result);

                showToast("Survey responses generated.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(
                    button,
                    false,
                    "Generate Survey Responses"
                );
            }
        });
    }

    function updateSurveyNumbers() {
        const blocks = document.querySelectorAll(
            "#surveyQuestions .survey-question"
        );

        blocks.forEach((block, index) => {
            const label = block.querySelector(
                ".survey-question-header label"
            );

            if (label) {
                label.textContent = `Question ${index + 1} *`;
            }
        });
    }

    /* ======================================
       4. VIEW PERSONA MEMORIES

       GET /api/personas/{persona_id}/memories

       Query:
       limit = 20
    ====================================== */

    function initializeMemories() {
        const loadButton =
            document.getElementById("loadMemoriesButton");

        loadButton.addEventListener("click", async () => {
            const personaId = getPersonaId();

            if (!personaId) return;

            const limit = Number(
                document.getElementById("memoryLimit").value
            );

            if (
                !Number.isInteger(limit) ||
                limit < 1 ||
                limit > 200
            ) {
                showToast(
                    "Memory limit must be between 1 and 200.",
                    "error"
                );
                return;
            }

            hideResult("memoryResult");

            setLoading(loadButton, true, "View Memories");

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/memories?limit=${limit}`
                );

                displayResult("memoryResult", result);

                showToast("Memories retrieved successfully.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(loadButton, false, "View Memories");
            }
        });

        initializeCreateMemory();
    }

    /* ======================================
       5. CREATE PERSONA MEMORY

       POST /api/personas/{persona_id}/memories

       Request body:
       {
           "memory_type": "string",
           "content": "string",
           "source_id": 1
       }
    ====================================== */

    function initializeCreateMemory() {
        const form = document.getElementById("memoryForm");

        const button = document.getElementById("saveMemoryButton");

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            const personaId = getPersonaId();

            if (!personaId) return;

            const memory_type = document
                .getElementById("memoryType")
                .value.trim();

            const content = document
                .getElementById("memoryContent")
                .value.trim();

            const sourceRaw = document
                .getElementById("memorySourceId")
                .value.trim();

            const source_id = Number(sourceRaw);

            if (
                !memory_type ||
                !content ||
                !sourceRaw ||
                !Number.isInteger(source_id) ||
                source_id <= 0
            ) {
                showToast(
                    "Enter valid memory type, content, and source ID.",
                    "error"
                );
                return;
            }

            setLoading(button, true, "Save Memory");

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/memories`,
                    {
                        method: "POST",

                        body: JSON.stringify({
                            memory_type: memory_type,
                            content: content,
                            source_id: source_id
                        })
                    }
                );

                displayResult("memoryResult", result);

                form.reset();

                showToast("Memory saved successfully.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(button, false, "Save Memory");
            }
        });
    }

    /* ======================================
       6. CONSISTENCY VALIDATION

       POST /api/personas/{persona_id}/validate-consistency

       Request body:
       {
           "response": "string",
           "response_type": "general"
       }
    ====================================== */

    function initializeConsistencyValidation() {
        const form = document.getElementById("validationForm");

        const button = document.getElementById("validateAction");

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            const personaId = getPersonaId();

            if (!personaId) return;

            const response = document
                .getElementById("validationResponse")
                .value.trim();

            const response_type = document
                .getElementById("responseType")
                .value.trim();

            if (!response || !response_type) {
                showToast(
                    "Enter both response and response type.",
                    "error"
                );
                return;
            }

            hideResult("validationResult");

            setLoading(
                button,
                true,
                "Validate Consistency"
            );

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/validate-consistency`,
                    {
                        method: "POST",

                        body: JSON.stringify({
                            response: response,
                            response_type: response_type
                        })
                    }
                );

                displayResult("validationResult", result);

                showToast("Consistency validation completed.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(
                    button,
                    false,
                    "Validate Consistency"
                );
            }
        });
    }

    /* ======================================
       7. VALIDATION REPORT

       GET /api/personas/{persona_id}/validation-report
    ====================================== */

    function initializeValidationReport() {
        const button = document.getElementById("reportAction");

        button.addEventListener("click", async () => {
            const personaId = getPersonaId();

            if (!personaId) return;

            hideResult("reportResult");

            setLoading(
                button,
                true,
                "View Validation Report"
            );

            try {
                const result = await apiRequest(
                    `/api/personas/${personaId}/validation-report`
                );

                displayResult("reportResult", result);

                showToast("Validation report retrieved.");

            } catch (error) {
                showToast(error.message, "error");

            } finally {
                setLoading(
                    button,
                    false,
                    "View Validation Report"
                );
            }
        });
    }

})();