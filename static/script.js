
const form = document.getElementById("studentForm");
const tableBody = document.getElementById("studentTable");
const messageBox = document.getElementById("message");

const recordIdInput = document.getElementById("recordId");
const formTitle = document.getElementById("formTitle");
const saveButton = document.getElementById("saveButton");
const cancelEditButton = document.getElementById("cancelEdit");

const totalCount = document.getElementById("totalCount");
const tableStatus = document.getElementById("tableStatus");
const searchInput = document.getElementById("searchInput");

let students = [];

// Show success or error messages
function showMessage(message, type = "success") {
    messageBox.textContent = message;
    messageBox.className = `message ${type}`;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    setTimeout(() => {
        messageBox.classList.add("hidden");
    }, 5000);
}

// Escape text before displaying it in the table
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[char]));
}

// Send requests to Flask
async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.error || `Request failed (${response.status})`
        );
    }

    return data;
}

// READ: Load all student records
async function loadStudents() {
    tableStatus.textContent = "Loading student records...";

    try {
        students = await apiRequest("/api/students");
        renderStudents();

    } catch (error) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    ${escapeHtml(error.message)}
                </td>
            </tr>
        `;

        totalCount.textContent = "—";
        tableStatus.textContent =
            "Could not load records. Check your database settings.";

        showMessage(error.message, "error");
    }
}

// Display records in the table
function renderStudents() {
    const search = searchInput.value.trim().toLowerCase();

    const filteredStudents = students.filter(student =>
        String(student.name).toLowerCase().includes(search) ||
        String(student.student_id).toLowerCase().includes(search)
    );

    totalCount.textContent = students.length;

    tableStatus.textContent =
        `${filteredStudents.length} record(s) shown`;

    if (filteredStudents.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    No student records found.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = filteredStudents.map(student => `
        <tr>
            <td>${escapeHtml(student.student_id)}</td>
            <td>${escapeHtml(student.name)}</td>
            <td>${escapeHtml(student.program)}</td>
            <td>${escapeHtml(student.year)}</td>
            <td>${escapeHtml(student.section)}</td>

            <td class="action-cell">
                <div class="action-buttons">

                    <button
                        class="btn edit-btn"
                        type="button"
                        data-edit="${student.id}">
                        Edit
                    </button>

                    <button
                        class="btn delete-btn"
                        type="button"
                        data-delete="${student.id}">
                        Delete
                    </button>

                </div>
            </td>
        </tr>
    `).join("");
}

// Get information from the form
function getFormData() {
    return {
        student_id: document.getElementById("student_id").value.trim(),
        name: document.getElementById("name").value.trim(),
        program: document.getElementById("program").value.trim(),
        year: document.getElementById("year").value,
        section: document.getElementById("section").value.trim()
    };
}

// Clear the form and return to Add mode
function resetForm() {
    form.reset();

    recordIdInput.value = "";

    formTitle.textContent = "Add a student";
    saveButton.textContent = "Save Student";

    cancelEditButton.classList.add("hidden");
}

// CREATE and UPDATE
form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const student = getFormData();

    // Check that all fields are completed
    if (Object.values(student).some(value => !String(value).trim())) {
        showMessage("Please complete all fields.", "error");
        return;
    }

    const id = recordIdInput.value;

    // If ID exists, update. Otherwise, create.
    const url = id
        ? `/api/students/${id}`
        : "/api/students";

    const method = id ? "PUT" : "POST";

    saveButton.disabled = true;

    try {
        const result = await apiRequest(url, {
            method: method,
            body: JSON.stringify(student)
        });

        showMessage(result.message || "Saved successfully.");

        resetForm();

        await loadStudents();

    } catch (error) {
        showMessage(error.message, "error");

    } finally {
        saveButton.disabled = false;
    }
});

// EDIT and DELETE buttons
tableBody.addEventListener("click", async function(event) {

    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");

    // UPDATE: Get the selected record for editing
    if (editButton) {
        const id = editButton.dataset.edit;

        try {
            const student = await apiRequest(
                `/api/students/${id}`
            );

            recordIdInput.value = student.id;

            document.getElementById("student_id").value =
                student.student_id;

            document.getElementById("name").value =
                student.name;

            document.getElementById("program").value =
                student.program;

            document.getElementById("year").value =
                student.year;

            document.getElementById("section").value =
                student.section;

            formTitle.textContent = "Update student";
            saveButton.textContent = "Save Changes";

            cancelEditButton.classList.remove("hidden");

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        } catch (error) {
            showMessage(error.message, "error");
        }
    }

    // DELETE: Remove selected record
    if (deleteButton) {
        const id = deleteButton.dataset.delete;

        const student = students.find(
            item => String(item.id) === String(id)
        );

        const studentLabel = student
            ? `${student.name} (${student.student_id})`
            : "this student";

        const confirmed = confirm(
            `Are you sure you want to delete ${studentLabel}?`
        );

        if (!confirmed) {
            return;
        }

        deleteButton.disabled = true;

        try {
            const result = await apiRequest(
                `/api/students/${id}`,
                {
                    method: "DELETE"
                }
            );

            showMessage(
                result.message || "Student deleted successfully."
            );

            await loadStudents();

        } catch (error) {
            showMessage(error.message, "error");
            deleteButton.disabled = false;
        }
    }
});

// Cancel editing
cancelEditButton.addEventListener("click", resetForm);

// Clear form
document.getElementById("clearForm").addEventListener(
    "click",
    function() {
        setTimeout(resetForm, 0);
    }
);

// Search records
searchInput.addEventListener("input", renderStudents);

// Refresh table
document.getElementById("refreshButton").addEventListener(
    "click",
    loadStudents
);

// Load records when the page opens
loadStudents();
