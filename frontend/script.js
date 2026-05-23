const BASE_URL = "http://127.0.0.1:8000";
let selectedScheme = "";
let token = localStorage.getItem("auth_token") || "";
let selectedCard = null;
let isSubmitting = false; // Prevents double-clicks and double-history entries

// 1. Auto login if token exists
window.onload = async function () {
    if (token) {
        const isValid = await validateToken();
        if (isValid) {
            const loginSection = document.getElementById("loginSection");
            const mainContent = document.getElementById("mainContent");
            if (loginSection) loginSection.style.display = "none";
            if (mainContent) mainContent.style.display = "block";
        } else {
            handleUnauthorized(false);
        }
    } else {
        setAuthView("login");
    }
};

// 2. Navigation Functions
function setAuthView(view) {
    const authCardWrap = document.getElementById("authCardWrap");
    const showRegisterView = view === "register";

    if (authCardWrap) authCardWrap.classList.toggle("is-register", showRegisterView);
}

function showRegister() {
    setAuthView("register");
}

function showLogin() {
    setAuthView("login");
}

function handleUnauthorized(showAlert = true) {
    token = "";
    localStorage.removeItem("auth_token");
    const mainContent = document.getElementById("mainContent");
    const loginSection = document.getElementById("loginSection");
    if (mainContent) mainContent.style.display = "none";
    if (loginSection) loginSection.style.display = "block";
    setAuthView("login");
    if (showAlert) alert("Session expired or invalid token. Please login again.");
}

async function validateToken() {
    const authToken = localStorage.getItem("auth_token");
    if (!authToken) return false;
    try {
        const response = await fetch(`${BASE_URL}/history`, {
            method: "GET",
            headers: { "Authorization": "Bearer " + authToken }
        });
        return response.ok;
    } catch (_) {
        return false;
    }
}

// 3. Authentication
async function officerRegister() {
    const username = document.getElementById("regUser").value;
    const password = document.getElementById("regPass").value;

    if (!username || !password) {
        alert("Enter Username and Password!");
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (response.ok) {
            alert("✅ Registered Successfully! Now Login.");
            showLogin();
        } else {
            alert("❌ Failed: " + (data.detail || "Error"));
        }
    } catch (e) {
        alert("❌ Error connecting to server.");
    }
}

async function officerLogin() {
    const username = document.getElementById("loginUser").value;
    const password = document.getElementById("loginPass").value;

    try {
        const response = await fetch(`${BASE_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();

        if (data.access_token) {
            token = data.access_token;
            localStorage.setItem("auth_token", token);
            const loginSection = document.getElementById("loginSection");
            const mainContent = document.getElementById("mainContent");
            if (loginSection) loginSection.style.display = "none";
            if (mainContent) mainContent.style.display = "block";
        } else {
            alert("❌ Login Failed: " + (data.detail || "Invalid Credentials"));
        }
    } catch (e) {
        alert("❌ Server Error.");
    }
}

// 4. Scheme Selection
function selectScheme(scheme, active, cardElement) {
    if (!active) {
        document.getElementById("comingSoonModal").style.display = "block";
        document.getElementById("modalTitle").innerText = scheme + " - Coming Soon 🚧";
        return;
    }

    if (selectedCard) selectedCard.classList.remove("selected-scheme");
    cardElement.classList.add("selected-scheme");
    selectedCard = cardElement;
    selectedScheme = scheme;

    document.getElementById("schemeStatus").innerText = "Selected: " + scheme;
    document.getElementById("formSection").style.display = "block";

    ["scholarshipFields", "pensionFields", "raithuFields", "arogyaFields"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = "none";
    });

    if (scheme === "Scholarship") document.getElementById("scholarshipFields").style.display = "block";
    if (scheme === "Aasara_Pension") document.getElementById("pensionFields").style.display = "block";
    if (scheme === "Raithu_Bandhu") document.getElementById("raithuFields").style.display = "block";
    if (scheme === "Arogya_Sri") document.getElementById("arogyaFields").style.display = "block";
}

// 5. THE MAIN SUBMISSION LOGIC (Corrected & Safe)
async function submitForm(event) {
    if (isSubmitting) return; // Stop if already processing
    
    // Prevent browser default behavior
    if (event) event.preventDefault();

    const authToken = localStorage.getItem("auth_token");
    if (!authToken) {
        handleUnauthorized(true);
        return;
    }

    if (!selectedScheme) {
        alert("Please select a scheme first!");
        return;
    }

    // Lock the button
    isSubmitting = true;
    const btn = document.getElementById("checkBtn");
    if (btn) btn.innerText = "Processing... Wait";

    const payload = {
        scheme: selectedScheme,
        name: document.getElementById("name")?.value || "Unknown",
        income: Number(document.getElementById("income")?.value) || 0,
        age: Number(document.getElementById("age")?.value) || 0,
        attendance: Number(document.getElementById("attendance")?.value) || 0,
        marks: Number(document.getElementById("marks")?.value) || 0,
        land_document_present: Number(document.getElementById("landdoc")?.value) || 0,
        medical_certificate_present: Number(document.getElementById("meddoc")?.value) || 0
    };

    try {
        const response = await fetch(`${BASE_URL}/predict-form`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + authToken
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.status === 401) {
            handleUnauthorized(true);
            return;
        }

        if (response.ok) {
            showResult(data.result, data.application_id || "ID_PENDING");
            
            // Handle SHAP image if exists
            if (data.shap_url) {
                const shapImg = document.getElementById("shapGraph");
                if (shapImg) shapImg.src = `${BASE_URL}${data.shap_url}`;
                document.getElementById("shapSection").style.display = "block";
            } else {
                const shapImg = document.getElementById("shapGraph");
                if (shapImg) shapImg.src = "";
                document.getElementById("shapSection").style.display = "none";
            }
        } else {
            alert("Error: " + (data.detail || "Server rejected the request"));
        }
    } catch (error) {
        console.error("Fetch Error:", error);
        alert("Could not connect to backend server.");
    } finally {
        // Unlock button
        isSubmitting = false;
        if (btn) btn.innerText = "Check Eligibility";
    }
}

// 6. UI Result Handling
function showResult(r, appId) {
    const resultSection = document.getElementById("resultSection");
    const tbody = document.getElementById("resultsBody");

    if (!resultSection || !tbody) return;

    resultSection.style.display = "block";
    const statusClass = r.decision === "Approved" ? "status-approved" : "status-rejected";
    const nextStepCell = (r.decision === "Approved" && r.next_step_link)
        ? `<button type="button" class="submit" style="width:auto; height:auto; padding:8px; font-size:14px; background:#0f7b0f;" onclick="proceedToScheme('${r.next_step_link}')">Proceed</button>`
        : "-";

    tbody.innerHTML = `
        <tr>
            <td>${r.name || "N/A"}</td>
            <td class="${statusClass}">${r.decision || "N/A"}</td>
            <td>${r.reason || "N/A"}</td>
            <td>${nextStepCell}</td>
            <td>
                <button type="button" class="submit" style="width:auto; height:auto; padding:8px; font-size:14px;" onclick="downloadReceipt('${appId}')">
                    Download
                </button>
            </td>
        </tr>
    `;
    
    resultSection.scrollIntoView({ behavior: 'smooth' });
}

// 7. History and Receipts
async function viewHistory() {
    const authToken = localStorage.getItem("auth_token");
    if (!authToken) return alert("Please login first!");

    try {
        const response = await fetch(`${BASE_URL}/history`, {
            headers: { "Authorization": "Bearer " + authToken }
        });

        if (response.status === 401) {
            handleUnauthorized(true);
            return;
        }

        const data = await response.json();
        const apps = data.applications || [];
        const tbody = document.getElementById("historyBody");
        if (!tbody) return;
        
        tbody.innerHTML = "";
        if (apps.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8">No Applications Found</td></tr>`;
        } else {
            apps.forEach(app => {
                const sClass = app.decision === "Approved" ? "status-approved" : "status-rejected";
                const nextStepCell = (app.decision === "Approved" && app.next_step_link)
                    ? `<button type="button" onclick="proceedToScheme('${app.next_step_link}')">Proceed</button>`
                    : "-";
                tbody.innerHTML += `
                    <tr>
                        <td>${app.name || "-"}</td>
                        <td>${app.scheme || "-"}</td>
                        <td class="${sClass}">${app.decision || "-"}</td>
                        <td>${app.confidence ? app.confidence + "%" : "-"}</td>
                        <td>${app.reason || "-"}</td>
                        <td>${app.timestamp || "-"}</td>
                        <td>${nextStepCell}</td>
                        <td><button type="button" onclick="downloadReceipt('${app._id}')">PDF</button></td>
                    </tr>`;
            });
        }
        document.getElementById("historySection").style.display = "block";
        document.getElementById("historySection").scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
        alert("Error loading history.");
    }
}

async function downloadReceipt(id) {
    const authToken = localStorage.getItem("auth_token");
    if (!authToken) {
        handleUnauthorized(true);
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/receipt/${id}`, {
            method: "GET",
            headers: {
                "Authorization": "Bearer " + authToken
            }
        });

        if (!response.ok) {
            if (response.status === 401) {
                handleUnauthorized(true);
                return;
            }
            let message = "Failed to download receipt.";
            try {
                const err = await response.json();
                if (err && err.detail) message = err.detail;
            } catch (_) {}
            alert("Error: " + message);
            return;
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `receipt_${id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    } catch (error) {
        console.error("Receipt download error:", error);
        alert("Could not download receipt. Please try again.");
    }
}

function proceedToScheme(url) {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
}

function logoutOfficer() {
    handleUnauthorized(false);
}

function closeModal() {
    document.getElementById("comingSoonModal").style.display = "none";
}

function togglePassword(inputId, toggleBtn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";

    const icon = toggleBtn?.querySelector(".material-icons");
    if (icon) {
        icon.textContent = isPassword ? "visibility_off" : "visibility";
    }
}

// 8. Event Listener (Ensures button works after page loads)
document.addEventListener("DOMContentLoaded", function() {
    // Defensive guard: prevent browser form submit navigation anywhere on the page.
    window.addEventListener("submit", function (event) {
        event.preventDefault();
        event.stopPropagation();
    }, true);

    const checkBtn = document.getElementById("checkBtn");
    if (!checkBtn) return;

    // Defensive normalization in case stale HTML still has inline handlers.
    checkBtn.setAttribute("type", "button");
    checkBtn.removeAttribute("onclick");

    checkBtn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        submitForm(event);
    });
});
