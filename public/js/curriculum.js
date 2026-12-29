
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* =====================================
   ELEMENTS AND STATE
===================================== */

const $ = id => document.getElementById(id);

let subjects = [];
let storageKey = "";
let selectedSubjectId = null;
let toastTimer = null;


/* =====================================
   HELPERS
===================================== */

function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

function showToast(message) {
    $("toastMessage").textContent = message;
    $("toast").classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("toast").classList.remove("show");
    }, 3000);
}

function showError(message) {
    $("pageError").textContent = message;
    $("pageError").hidden = false;
}

function clearError() {
    $("pageError").hidden = true;
    $("pageError").textContent = "";
}

function updateDate() {
    $("currentDate").textContent = new Intl.DateTimeFormat("en-ZA", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}

function updateProfile(user) {
    const displayName = user.displayName ||
        user.email?.split("@")[0] ||
        "Teacher";

    const formattedName = displayName
        .split(/[._-]/)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");

    $("teacherName").textContent = formattedName;
}


/* =====================================
   MOBILE SIDEBAR
===================================== */

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
    $("sidebarOverlay").classList.toggle("show");
});

$("sidebarOverlay").addEventListener("click", () => {
    $("sidebar").classList.remove("open");
    $("sidebarOverlay").classList.remove("show");
});


/* =====================================
   LOGOUT
===================================== */

$("logoutBtn").addEventListener("click", async () => {
    try {
        await signOut(auth);
        window.location.href = "index.html";
    } catch (error) {
        console.error(error);
        showToast("Unable to log out. Please try again.");
    }
});


/* =====================================
   SUBJECT STORAGE
===================================== */

function normaliseSubjects(data) {
    if (!Array.isArray(data)) return [];

    return data.map(subject => ({
        id: subject.id || makeId(),
        name: String(subject.name || "Untitled Subject"),
        grade: String(subject.grade || ""),
        description: String(subject.description || ""),
        materials: Array.isArray(subject.materials)
            ? subject.materials
                .filter(item => item && item.image)
                .map(item => ({
                    id: item.id || makeId(),
                    name: item.name || "Teaching material",
                    image: item.image
                }))
            : []
    }));
}

function loadSubjects() {
    try {
        const saved = localStorage.getItem(storageKey);

        if (saved) {
            subjects = normaliseSubjects(JSON.parse(saved));
        } else {
            const oldSaved = localStorage.getItem("teachEasyCurriculum");

            if (oldSaved) {
                subjects = normaliseSubjects(JSON.parse(oldSaved));

                if (saveSubjects()) {
                    localStorage.removeItem("teachEasyCurriculum");
                }
            } else {
                subjects = [];
            }
        }
    } catch (error) {
        console.error("Could not load curriculum:", error);
        subjects = [];
        showError("Your saved curriculum could not be loaded.");
    }

    renderSubjects();
}

function saveSubjects() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(subjects));
        return true;
    } catch (error) {
        console.error("Could not save curriculum:", error);
        showError("Your browser storage is full. Try removing some large images.");
        return false;
    }
}


/* =====================================
   COUNTS
===================================== */

function updateCounts() {
    const totalMaterials = subjects.reduce(
        (total, subject) => total + subject.materials.length,
        0
    );

    $("subjectCount").textContent = subjects.length;
    $("materialCount").textContent = totalMaterials;
}


/* =====================================
   SUBJECT RENDERING
===================================== */

function createMaterialGallery(subject) {
    if (!subject.materials.length) {
        return `
            <div class="material-empty">
                <i data-lucide="image"></i>
                No pictures uploaded yet.
            </div>
        `;
    }

    return `
        <div class="material-gallery">
            ${subject.materials.map(material => `
                <div class="material-item">
                    <img
                        src="${material.image}"
                        alt="${escapeHTML(material.name)}"
                        data-preview-image="${material.id}"
                    >

                    <button
                        class="material-remove"
                        type="button"
                        data-remove-material="${material.id}"
                        aria-label="Remove image"
                        title="Remove image"
                    >
                        <i data-lucide="x"></i>
                    </button>
                </div>
            `).join("")}
        </div>
    `;
}

function renderSubjects() {
    const grid = $("subjectGrid");
    const emptyState = $("emptyState");
    const noResults = $("noResults");

    const searchTerm = $("subjectSearch").value.trim().toLowerCase();

    updateCounts();

    const filteredSubjects = subjects.filter(subject =>
        subject.name.toLowerCase().includes(searchTerm) ||
        subject.grade.toLowerCase().includes(searchTerm)
    );

    if (subjects.length === 0) {
        grid.innerHTML = "";
        emptyState.hidden = false;
        noResults.hidden = true;
        refreshIcons();
        return;
    }

    emptyState.hidden = true;

    if (filteredSubjects.length === 0) {
        grid.innerHTML = "";
        noResults.hidden = false;
        refreshIcons();
        return;
    }

    noResults.hidden = true;

    grid.innerHTML = filteredSubjects.map(subject => `
        <article class="subject-card" data-subject-id="${subject.id}">
            <div class="subject-card-header">
                <div class="subject-card-title">
                    <span class="subject-grade">${escapeHTML(subject.grade)}</span>
                    <h3>${escapeHTML(subject.name)}</h3>

                    ${
                        subject.description
                            ? `<p class="subject-description">${escapeHTML(subject.description)}</p>`
                            : ""
                    }
                </div>

                <button
                    class="subject-delete"
                    type="button"
                    data-delete-subject="${subject.id}"
                    aria-label="Delete subject"
                    title="Delete subject"
                >
                    <i data-lucide="trash-2"></i>
                </button>
            </div>

            <div class="subject-divider"></div>

            <div class="material-heading">
                <strong>Teaching Materials</strong>
                <span>${subject.materials.length} IMAGE(S)</span>
            </div>

            ${createMaterialGallery(subject)}

            <button
                class="upload-material-button"
                type="button"
                data-upload-subject="${subject.id}"
            >
                <i data-lucide="cloud-upload"></i>
                Upload Pictures
            </button>
        </article>
    `).join("");

    refreshIcons();
}


/* =====================================
   SUBJECT MODAL
===================================== */

function openSubjectModal() {
    $("subjectModal").classList.add("show");
    $("subjectModal").setAttribute("aria-hidden", "false");
    $("subjectName").focus();
}

function closeSubjectModal() {
    $("subjectModal").classList.remove("show");
    $("subjectModal").setAttribute("aria-hidden", "true");
    $("subjectForm").reset();
}

$("openSubjectModal").addEventListener("click", openSubjectModal);
$("emptyAddBtn").addEventListener("click", openSubjectModal);
$("closeSubjectModal").addEventListener("click", closeSubjectModal);
$("cancelSubject").addEventListener("click", closeSubjectModal);

$("subjectModal").addEventListener("click", event => {
    if (event.target === $("subjectModal")) closeSubjectModal();
});

$("subjectForm").addEventListener("submit", event => {
    event.preventDefault();
    clearError();

    const name = $("subjectName").value.trim();
    const grade = $("subjectGrade").value;
    const description = $("subjectDescription").value.trim();

    if (!name || !grade) {
        showToast("Please complete the required fields.");
        return;
    }

    const duplicate = subjects.some(subject =>
        subject.name.toLowerCase() === name.toLowerCase() &&
        subject.grade === grade
    );

    if (duplicate) {
        showToast("This subject already exists.");
        return;
    }

    const newSubject = {
        id: makeId(),
        name,
        grade,
        description,
        materials: []
    };

    subjects.push(newSubject);

    if (!saveSubjects()) {
        subjects.pop();
        return;
    }

    closeSubjectModal();
    renderSubjects();
    showToast("Subject added successfully!");
});

$("subjectSearch").addEventListener("input", renderSubjects);


/* =====================================
   IMAGE COMPRESSION
===================================== */

function compressImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = event => {
            const image = new Image();

            image.onload = () => {
                const maxWidth = 1200;
                const maxHeight = 1200;

                const ratio = Math.min(
                    maxWidth / image.width,
                    maxHeight / image.height,
                    1
                );

                const width = Math.round(image.width * ratio);
                const height = Math.round(image.height * ratio);

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext("2d");
                context.drawImage(image, 0, 0, width, height);

                resolve(canvas.toDataURL("image/jpeg", 0.78));
            };

            image.onerror = () => reject(
                new Error("This image could not be opened.")
            );

            image.src = event.target.result;
        };

        reader.onerror = () => reject(
            new Error("This image could not be read.")
        );

        reader.readAsDataURL(file);
    });
}


/* =====================================
   SUBJECT CARD ACTIONS
===================================== */

$("subjectGrid").addEventListener("click", event => {
    const uploadButton = event.target.closest("[data-upload-subject]");

    if (uploadButton) {
        selectedSubjectId = uploadButton.dataset.uploadSubject;
        $("materialInput").click();
        return;
    }

    const deleteButton = event.target.closest("[data-delete-subject]");

    if (deleteButton) {
        const subjectId = deleteButton.dataset.deleteSubject;
        const subject = subjects.find(item => item.id === subjectId);

        if (!subject) return;

        if (!confirm(`Delete ${subject.name} and all its uploaded pictures?`)) {
            return;
        }

        const oldSubjects = subjects;
        subjects = subjects.filter(item => item.id !== subjectId);

        if (!saveSubjects()) {
            subjects = oldSubjects;
            return;
        }

        renderSubjects();
        showToast("Subject deleted.");
        return;
    }

    const removeButton = event.target.closest("[data-remove-material]");

    if (removeButton) {
        const materialId = removeButton.dataset.removeMaterial;
        const subjectId = removeButton.closest("[data-subject-id]")?.dataset.subjectId;
        const subject = subjects.find(item => item.id === subjectId);

        if (!subject) return;

        const oldMaterials = subject.materials;
        subject.materials = subject.materials.filter(
            item => item.id !== materialId
        );

        if (!saveSubjects()) {
            subject.materials = oldMaterials;
            return;
        }

        renderSubjects();
        showToast("Picture removed.");
        return;
    }

    const image = event.target.closest("[data-preview-image]");

    if (image) {
        const materialId = image.dataset.previewImage;
        const subjectId = image.closest("[data-subject-id]")?.dataset.subjectId;
        const subject = subjects.find(item => item.id === subjectId);
        const material = subject?.materials.find(
            item => item.id === materialId
        );

        if (!material) return;

        const previewWindow = window.open("", "_blank");

        if (!previewWindow) {
            showToast("Please allow pop-ups to preview your image.");
            return;
        }

        previewWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${escapeHTML(material.name)}</title>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                    body {
                        margin: 0;
                        min-height: 100vh;
                        display: grid;
                        place-items: center;
                        background: #0B2C59;
                    }
                    img {
                        max-width: 95%;
                        max-height: 95vh;
                        object-fit: contain;
                    }
                </style>
            </head>
            <body>
                <img src="${material.image}" alt="Teaching material">
            </body>
            </html>
        `);

        previewWindow.document.close();
    }
});


/* =====================================
   IMAGE UPLOAD
===================================== */

$("materialInput").addEventListener("change", async event => {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    clearError();

    const subject = subjects.find(
        item => item.id === selectedSubjectId
    );

    if (!subject) {
        showToast("Please select a subject first.");
        event.target.value = "";
        return;
    }

    const validFiles = files.filter(file => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            showToast("Only JPG, PNG and WEBP images are supported.");
            return false;
        }

        if (file.size > 10 * 1024 * 1024) {
            showToast("Each image must be smaller than 10MB.");
            return false;
        }

        return true;
    });

    if (!validFiles.length) {
        event.target.value = "";
        return;
    }

    const oldMaterials = [...subject.materials];

    try {
        showToast("Uploading your pictures...");

        for (const file of validFiles) {
            const compressedImage = await compressImage(file);

            subject.materials.push({
                id: makeId(),
                name: file.name,
                image: compressedImage
            });
        }

        if (!saveSubjects()) {
            subject.materials = oldMaterials;
            return;
        }

        renderSubjects();
        showToast("Pictures uploaded successfully!");

    } catch (error) {
        console.error("Image upload error:", error);
        subject.materials = oldMaterials;
        showToast("Could not upload your pictures.");
    }

    event.target.value = "";
});


/* =====================================
   FIREBASE AUTHENTICATION
===================================== */

onAuthStateChanged(auth, user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    updateProfile(user);

    storageKey = `teachEasyCurriculum_${user.uid}`;

    loadSubjects();
});


/* =====================================
   INITIALISE
===================================== */

updateDate();
refreshIcons();
