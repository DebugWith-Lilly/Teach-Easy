import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ==========================================
   CONFIGURATION
========================================== */

const STORAGE_PREFIX = "teachEasyLessonPlanner_";
const DB_NAME = "TeachEasyPlannerFiles";
const DB_VERSION = 1;
const STORE_NAME = "pdfFiles";
const MAX_FILE_SIZE = 20 * 1024 * 1024;

let currentUser = null;
let documents = [];
let activeDocumentId = null;
let pendingDocument = null;
let activeFilter = "all";
let pdfLibrary = null;
let toastTimer = null;


/* ==========================================
   ELEMENTS
========================================== */

const $ = id => document.getElementById(id);

const el = {
    sidebar: $("sidebar"),
    sidebarOverlay: $("sidebarOverlay"),
    menuToggle: $("menuToggle"),
    logoutBtn: $("logoutBtn"),

    currentDate: $("currentDate"),
    teacherName: $("teacherName"),

    uploadDocumentButton: $("uploadDocumentButton"),
    browseFilesButton: $("browseFilesButton"),
    uploadDropzone: $("uploadDropzone"),
    pdfInput: $("pdfInput"),

    documentCount: $("documentCount"),
    lessonCount: $("lessonCount"),
    resourceCount: $("resourceCount"),
    documentSectionCount: $("documentSectionCount"),

    documentGrid: $("documentGrid"),
    documentEmptyState: $("documentEmptyState"),

    subjectTabs: $("subjectTabs"),
    scheduleContainer: $("scheduleContainer"),
    scheduleEmptyState: $("scheduleEmptyState"),

    resourceContainer: $("resourceContainer"),
    resourceEmptyState: $("resourceEmptyState"),

    documentModal: $("documentModal"),
    modalHeading: $("modalHeading"),
    closeDocumentModal: $("closeDocumentModal"),
    cancelDocumentButton: $("cancelDocumentButton"),
    saveDocumentButton: $("saveDocumentButton"),
    deleteDocumentButton: $("deleteDocumentButton"),

    documentName: $("documentName"),
    documentSubject: $("documentSubject"),
    documentFileInfo: $("documentFileInfo"),
    pdfPreviewCanvas: $("pdfPreviewCanvas"),

    plannerToast: $("plannerToast")
};


/* ==========================================
   HELPERS
========================================== */

function makeId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatSize(bytes = 0) {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value) {
    return new Intl.DateTimeFormat("en-ZA", {
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(new Date(value));
}

function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

function showToast(message, type = "success") {
    el.plannerToast.textContent = message;
    el.plannerToast.classList.toggle("error", type === "error");
    el.plannerToast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.plannerToast.classList.remove("show");
    }, 3500);
}

function storageKey() {
    return `${STORAGE_PREFIX}${currentUser.uid}`;
}

function updateCurrentDate() {
    el.currentDate.textContent = new Intl.DateTimeFormat("en-ZA", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(new Date());
}


/* ==========================================
   INDEXEDDB
   Stores actual PDF files
========================================== */

function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = event => {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, {
                    keyPath: "id"
                });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function storePDF(id, blob) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");

        transaction.objectStore(STORE_NAME).put({
            id,
            blob
        });

        transaction.oncomplete = () => {
            database.close();
            resolve();
        };

        transaction.onerror = () => {
            const error = transaction.error;
            database.close();
            reject(error);
        };

        transaction.onabort = () => {
            const error = transaction.error;
            database.close();
            reject(error);
        };
    });
}

async function retrievePDF(id) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).get(id);

        request.onsuccess = () => {
            const result = request.result;
            database.close();
            resolve(result?.blob || null);
        };

        request.onerror = () => {
            const error = request.error;
            database.close();
            reject(error);
        };
    });
}

async function removePDF(id) {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");

        transaction.objectStore(STORE_NAME).delete(id);

        transaction.oncomplete = () => {
            database.close();
            resolve();
        };

        transaction.onerror = () => {
            const error = transaction.error;
            database.close();
            reject(error);
        };
    });
}


/* ==========================================
   PDF.JS
========================================== */

async function getPDFLibrary() {
    if (pdfLibrary) return pdfLibrary;

    pdfLibrary = await import(
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs"
    );

    pdfLibrary.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

    return pdfLibrary;
}

async function analysePDF(blob) {
    const library = await getPDFLibrary();

    const buffer = await blob.arrayBuffer();

    const pdf = await library.getDocument({
        data: new Uint8Array(buffer)
    }).promise;

    const firstPage = await pdf.getPage(1);

    const viewport = firstPage.getViewport({
        scale: 1.35
    });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await firstPage.render({
        canvasContext: context,
        viewport
    }).promise;

    const previewImage = canvas.toDataURL("image/jpeg", 0.7);

    let extractedText = "";

    const pageLimit = Math.min(pdf.numPages, 30);

    for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();

        extractedText += " " + content.items
            .map(item => item.str || "")
            .join(" ");
    }

    return {
        previewImage,
        extractedText: extractedText.trim().slice(0, 30000),
        pageCount: pdf.numPages
    };
}

async function drawPreview(blob) {
    const canvas = el.pdfPreviewCanvas;
    const context = canvas.getContext("2d");

    canvas.width = 1;
    canvas.height = 1;
    context.clearRect(0, 0, 1, 1);

    if (!blob) {
        showToast("The PDF file could not be found.", "error");
        return;
    }

    try {
        const library = await getPDFLibrary();
        const buffer = await blob.arrayBuffer();

        const pdf = await library.getDocument({
            data: new Uint8Array(buffer)
        }).promise;

        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 1.2 });

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({
            canvasContext: context,
            viewport
        }).promise;

    } catch (error) {
        console.error("Preview error:", error);
        showToast("Could not display the PDF preview.", "error");
    }
}


/* ==========================================
   LOCAL STORAGE
========================================== */

function loadDocuments() {
    try {
        const saved = localStorage.getItem(storageKey());
        documents = saved ? JSON.parse(saved) : [];

        if (!Array.isArray(documents)) {
            documents = [];
        }

    } catch (error) {
        console.error("Loading documents failed:", error);
        documents = [];
        showToast("Could not load saved materials.", "error");
    }
}

function saveDocuments() {
    try {
        localStorage.setItem(
            storageKey(),
            JSON.stringify(documents)
        );

        return true;

    } catch (error) {
        console.error("Saving documents failed:", error);

        showToast(
            "Could not save. Your browser storage may be full.",
            "error"
        );

        return false;
    }
}


/* ==========================================
   LESSON GENERATION
========================================== */

const templates = {
    Mathematics: {
        topics: [
            {
                words: ["factorisation", "factorising", "factors"],
                title: "Factorisation",
                activity: "Introduce common factors, demonstrate worked examples and allow learners to practise."
            },
            {
                words: ["algebra", "equations", "variables"],
                title: "Algebra and equations",
                activity: "Review algebraic expressions and solve guided equations before independent practice."
            },
            {
                words: ["fraction", "fractions"],
                title: "Fractions",
                activity: "Revise equivalent fractions and practise operations using worked examples."
            },
            {
                words: ["geometry", "angles", "triangles"],
                title: "Geometry",
                activity: "Explore geometric properties and complete diagram-based questions."
            },
            {
                words: ["percentage", "percentages"],
                title: "Percentages",
                activity: "Connect percentages to everyday examples and practise calculations."
            },
            {
                words: ["ratio", "proportion"],
                title: "Ratio and proportion",
                activity: "Compare quantities and solve practical ratio problems."
            },
            {
                words: ["graphs", "coordinates", "functions"],
                title: "Graphs and functions",
                activity: "Interpret graphs, identify patterns and complete plotting exercises."
            },
            {
                words: ["measurement", "perimeter", "area", "volume"],
                title: "Measurement",
                activity: "Review measurement formulas and solve practical application questions."
            }
        ],
        fallback: [
            ["Number concepts", "Review key number concepts and complete guided examples."],
            ["Problem-solving", "Work through examples before learners attempt similar problems independently."],
            ["Practice and revision", "Complete a short revision activity and identify areas needing support."]
        ],
        resources: [
            ["Practice worksheet", "A printable worksheet with graduated questions, from basic examples to more challenging problems.", "file-text"],
            ["Formula and concept sheet", "A quick-reference sheet containing important formulas and worked examples.", "calculator"],
            ["Challenge cards", "Short problem-solving cards for individual work or small-group activities.", "layers"]
        ]
    },

    English: {
        topics: [
            {
                words: ["comprehension", "reading", "passage"],
                title: "Reading comprehension",
                activity: "Read a passage together, identify key ideas and answer comprehension questions."
            },
            {
                words: ["grammar", "nouns", "verbs", "adjectives"],
                title: "Grammar and language",
                activity: "Introduce language rules and practise identifying them in example sentences."
            },
            {
                words: ["punctuation", "capital letters"],
                title: "Punctuation",
                activity: "Review punctuation rules and correct sentences with missing or incorrect punctuation."
            },
            {
                words: ["writing", "essay", "paragraph"],
                title: "Writing skills",
                activity: "Plan a short piece of writing, develop a paragraph and review sentence structure."
            },
            {
                words: ["spelling", "vocabulary", "words"],
                title: "Spelling and vocabulary",
                activity: "Explore new vocabulary, practise spelling and use new words in sentences."
            },
            {
                words: ["poetry", "poem", "figurative"],
                title: "Poetry and language",
                activity: "Explore poetic language, identify literary devices and discuss meaning."
            },
            {
                words: ["listening", "speaking", "oral"],
                title: "Listening and speaking",
                activity: "Use a short discussion or speaking activity to practise communication skills."
            }
        ],
        fallback: [
            ["Reading and understanding", "Read a short text and discuss its main ideas."],
            ["Language practice", "Review important language concepts through guided examples."],
            ["Writing and revision", "Complete a short writing activity and review the key concepts."]
        ],
        resources: [
            ["Comprehension worksheet", "A reading passage with questions that test understanding and interpretation.", "book-open"],
            ["Vocabulary cards", "Printable vocabulary cards with definitions and example sentences.", "layers"],
            ["Writing activity sheet", "A structured writing page with prompts and planning space.", "file-text"]
        ]
    },

    History: {
        topics: [
            {
                words: ["timeline", "chronology", "dates"],
                title: "Historical timelines",
                activity: "Identify important dates and events, then arrange them in chronological order."
            },
            {
                words: ["cause", "causes", "reason"],
                title: "Causes of historical events",
                activity: "Explore factors behind an event and discuss how different causes contributed."
            },
            {
                words: ["consequence", "consequences", "impact", "effects"],
                title: "Historical consequences",
                activity: "Examine the effects of an event and compare short-term and long-term consequences."
            },
            {
                words: ["source", "sources", "primary", "secondary"],
                title: "Historical source analysis",
                activity: "Study historical sources and consider their purpose, context and reliability."
            },
            {
                words: ["colonial", "colonialism", "independence"],
                title: "Colonialism and independence",
                activity: "Explore the historical context, key developments and perspectives of the period."
            },
            {
                words: ["revolution", "war", "conflict"],
                title: "Conflict and change",
                activity: "Discuss the background of a conflict and examine the changes that followed."
            },
            {
                words: ["leadership", "leaders", "movement"],
                title: "Historical leaders and movements",
                activity: "Explore important individuals and movements and evaluate their influence."
            }
        ],
        fallback: [
            ["Historical background", "Introduce the historical period and establish important context."],
            ["Key events and people", "Explore major events, individuals and developments."],
            ["Discussion and source work", "Analyse historical information and discuss different perspectives."]
        ],
        resources: [
            ["Timeline worksheet", "A printable timeline for learners to arrange and label important events.", "calendar-days"],
            ["Source analysis sheet", "A structured worksheet for analysing historical sources and evidence.", "file-search"],
            ["Revision summary", "A concise revision sheet covering key events, people, dates and concepts.", "book-open"]
        ]
    }
};

function generateSchedule(subject, extractedText = "") {
    const template = templates[subject];
    const text = extractedText.toLowerCase();

    const matched = template.topics.filter(topic =>
        topic.words.some(word => text.includes(word))
    );

    const topics = matched.length
        ? matched.map(topic => ({
            title: topic.title,
            activity: topic.activity
        }))
        : template.fallback.map(topic => ({
            title: topic[0],
            activity: topic[1]
        }));

    const sessions = [];

    topics.slice(0, 8).forEach((topic, index) => {
        sessions.push({
            type: "lesson",
            time: `Session ${index + 1}`,
            title: topic.title,
            activity: topic.activity,
            duration: 20
        });

        if (index < topics.length - 1) {
            sessions.push({
                type: "break",
                time: "Break",
                title: "Stretch and reset",
                activity: "Give learners time to stand, stretch and reset before the next session.",
                duration: 5
            });
        }
    });

    return sessions;
}

function generateResources(subject) {
    return templates[subject].resources.map(resource => ({
        id: makeId(),
        title: resource[0],
        description: resource[1],
        icon: resource[2],
        subject
    }));
}


/* ==========================================
   STATISTICS
========================================== */

function updateStatistics() {
    const lessons = documents.reduce((total, item) => {
        return total + (item.schedule || []).filter(
            session => session.type === "lesson"
        ).length;
    }, 0);

    const resources = documents.reduce((total, item) => {
        return total + (item.resources || []).length;
    }, 0);

    el.documentCount.textContent = documents.length;
    el.lessonCount.textContent = lessons;
    el.resourceCount.textContent = resources;

    el.documentSectionCount.textContent =
        `${documents.length} ${documents.length === 1 ? "material" : "materials"}`;
}


/* ==========================================
   DOCUMENT CARDS
========================================== */

function renderDocuments() {
    el.documentGrid.innerHTML = "";

    el.documentEmptyState.classList.toggle(
        "show",
        documents.length === 0
    );

    documents.forEach(item => {
        const card = document.createElement("article");
        card.className = "document-card";

        const preview = item.previewImage
            ? `<img src="${item.previewImage}" alt="PDF preview">`
            : `<div class="thumbnail-placeholder"><i data-lucide="file-text"></i></div>`;

        card.innerHTML = `
            <div class="document-thumbnail">
                ${preview}
            </div>

            <div class="document-card-body">

                <h3>${escapeHTML(item.name)}</h3>

                <span class="subject-badge">
                    ${escapeHTML(item.subject)}
                </span>

                <div class="document-meta">
                    <span>
                        <i data-lucide="file"></i>
                        ${escapeHTML(item.fileName)}
                    </span>

                    <span>
                        <i data-lucide="calendar"></i>
                        ${formatDate(item.createdAt)}
                    </span>
                </div>

                <div class="document-card-actions">

                    <button type="button" data-action="edit" data-id="${item.id}">
                        <i data-lucide="pencil"></i>
                        Edit material
                    </button>

                    <button type="button" data-action="delete" data-id="${item.id}">
                        <i data-lucide="trash-2"></i>
                        Delete
                    </button>

                </div>

            </div>
        `;

        el.documentGrid.appendChild(card);
    });

    refreshIcons();
}


/* ==========================================
   LESSON SCHEDULE
========================================== */

function renderSchedule() {
    el.scheduleContainer.innerHTML = "";

    const filtered = activeFilter === "all"
        ? documents
        : documents.filter(item => item.subject === activeFilter);

    const hasSchedule = filtered.some(
        item => item.schedule && item.schedule.length
    );

    el.scheduleEmptyState.classList.toggle("show", !hasSchedule);

    filtered.forEach(item => {
        if (!item.schedule?.length) return;

        const section = document.createElement("article");
        section.className = "schedule-document";

        const rows = item.schedule.map(session => {
            if (session.type === "break") {
                return `
                    <tr class="schedule-break-row">
                        <td>${escapeHTML(session.time)}</td>
                        <td>
                            <span class="schedule-break-label">
                                <i data-lucide="coffee"></i>
                                ${escapeHTML(session.title)}
                            </span>
                        </td>
                        <td>${escapeHTML(session.activity)}</td>
                        <td class="duration-cell">${session.duration} min</td>
                    </tr>
                `;
            }

            return `
                <tr>
                    <td>${escapeHTML(session.time)}</td>
                    <td>${escapeHTML(session.title)}</td>
                    <td>${escapeHTML(session.activity)}</td>
                    <td class="duration-cell">${session.duration} min</td>
                </tr>
            `;
        }).join("");

        const sessionCount = item.schedule.filter(
            session => session.type === "lesson"
        ).length;

        section.innerHTML = `
            <div class="schedule-document-header">
                <div>
                    <h3>${escapeHTML(item.name)}</h3>
                    <p>${sessionCount} suggested learning sessions</p>
                </div>

                <span class="schedule-subject">
                    ${escapeHTML(item.subject)}
                </span>
            </div>

            <div class="schedule-table-wrap">
                <table class="schedule-table">
                    <thead>
                        <tr>
                            <th>SESSION</th>
                            <th>TOPIC</th>
                            <th>ACTIVITY</th>
                            <th>DURATION</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;

        el.scheduleContainer.appendChild(section);
    });

    refreshIcons();
}


/* ==========================================
   PRINTABLE RESOURCES
========================================== */

function renderResources() {
    el.resourceContainer.innerHTML = "";

    const filtered = activeFilter === "all"
        ? documents
        : documents.filter(item => item.subject === activeFilter);

    const resources = filtered.flatMap(item =>
        (item.resources || []).map(resource => ({
            ...resource,
            documentName: item.name
        }))
    );

    el.resourceEmptyState.classList.toggle(
        "show",
        resources.length === 0
    );

    resources.forEach(resource => {
        const card = document.createElement("article");
        card.className = "resource-card";

        card.innerHTML = `
            <div class="resource-icon">
                <i data-lucide="${escapeHTML(resource.icon)}"></i>
            </div>

            <div>
                <h3>${escapeHTML(resource.title)}</h3>
                <p>${escapeHTML(resource.description)}</p>

                <span class="resource-subject">
                    ${escapeHTML(resource.subject)} · ${escapeHTML(resource.documentName)}
                </span>
            </div>
        `;

        el.resourceContainer.appendChild(card);
    });

    refreshIcons();
}


/* ==========================================
   RENDER ALL
========================================== */

function renderAll() {
    updateStatistics();
    renderDocuments();
    renderSchedule();
    renderResources();
}


/* ==========================================
   MODAL
========================================== */

function showModal() {
    el.documentModal.classList.add("show");
    refreshIcons();
}

function closeModal() {
    el.documentModal.classList.remove("show");
    activeDocumentId = null;
    pendingDocument = null;
}

function fillFileInformation(item) {
    el.documentFileInfo.innerHTML = `
        <strong>File:</strong> ${escapeHTML(item.fileName)}<br>
        <strong>Size:</strong> ${formatSize(item.fileSize)}<br>
        <strong>Pages:</strong> ${item.pageCount || "Unknown"}<br>
        <strong>Uploaded:</strong> ${formatDate(item.createdAt)}
    `;
}

async function openNewDocument(item, blob) {
    pendingDocument = item;
    activeDocumentId = null;

    el.modalHeading.textContent = "Save your material";
    el.documentName.value = item.name;
    el.documentSubject.value = item.subject;

    fillFileInformation(item);

    el.deleteDocumentButton.style.display = "none";
    el.saveDocumentButton.innerHTML = `
        <i data-lucide="save"></i>
        Save material
    `;

    showModal();
    await drawPreview(blob);
}

async function openExistingDocument(item) {
    try {
        const blob = await retrievePDF(item.id);

        if (!blob) {
            showToast("The original PDF could not be found.", "error");
            return;
        }

        pendingDocument = null;
        activeDocumentId = item.id;

        el.modalHeading.textContent = "Edit your material";
        el.documentName.value = item.name;
        el.documentSubject.value = item.subject;

        fillFileInformation(item);

        el.deleteDocumentButton.style.display = "inline-flex";
        el.saveDocumentButton.innerHTML = `
            <i data-lucide="save"></i>
            Save changes
        `;

        showModal();
        await drawPreview(blob);

    } catch (error) {
        console.error("Could not open document:", error);
        showToast("Could not open this document.", "error");
    }
}


/* ==========================================
   UPLOAD
========================================== */

async function handleUpload(file) {
    if (!file) return;

    if (
        file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")
    ) {
        showToast("Please choose a PDF file.", "error");
        return;
    }

    if (file.size > MAX_FILE_SIZE) {
        showToast("Your PDF must be smaller than 20 MB.", "error");
        return;
    }

    el.browseFilesButton.disabled = true;
    el.browseFilesButton.textContent = "Reading PDF...";

    try {
        const blob = new Blob([file], {
            type: "application/pdf"
        });

        const analysis = await analysePDF(blob);

        const item = {
            id: makeId(),
            name: file.name.replace(/\.pdf$/i, ""),
            fileName: file.name,
            fileSize: file.size,
            subject: "Mathematics",
            createdAt: new Date().toISOString(),
            previewImage: analysis.previewImage,
            extractedText: analysis.extractedText,
            pageCount: analysis.pageCount,
            schedule: [],
            resources: []
        };

        // Store the actual PDF first.
        await storePDF(item.id, blob);

        await openNewDocument(item, blob);

    } catch (error) {
        console.error("PDF upload error:", error);

        showToast(
            "Could not read this PDF. Please try another file.",
            "error"
        );

    } finally {
        el.browseFilesButton.disabled = false;
        el.browseFilesButton.innerHTML = `
            <i data-lucide="folder-open"></i>
            Browse PDF files
        `;

        el.pdfInput.value = "";
        refreshIcons();
    }
}


/* ==========================================
   SAVE DOCUMENT — FIXED
========================================== */

async function saveCurrentDocument() {
    const name = el.documentName.value.trim();
    const subject = el.documentSubject.value;

    if (!name) {
        showToast("Please enter a document name.", "error");
        el.documentName.focus();
        return;
    }

    if (!templates[subject]) {
        showToast("Please select a valid subject.", "error");
        return;
    }

    if (!pendingDocument && !activeDocumentId) {
        showToast("No document is selected. Please upload a PDF again.", "error");
        return;
    }

    const button = el.saveDocumentButton;

    button.disabled = true;
    button.textContent = "Saving...";

    try {
        let updatedDocuments;

        if (pendingDocument) {
            // NEW DOCUMENT
            const newDocument = {
                ...pendingDocument,
                name,
                subject,
                schedule: generateSchedule(
                    subject,
                    pendingDocument.extractedText
                ),
                resources: generateResources(subject)
            };

            updatedDocuments = [
                newDocument,
                ...documents
            ];

        } else {
            // EXISTING DOCUMENT
            const existing = documents.find(
                item => item.id === activeDocumentId
            );

            if (!existing) {
                throw new Error("The selected document no longer exists.");
            }

            const subjectChanged = existing.subject !== subject;

            const updatedDocument = {
                ...existing,
                name,
                subject
            };

            if (subjectChanged || !existing.schedule?.length) {
                updatedDocument.schedule = generateSchedule(
                    subject,
                    existing.extractedText
                );

                updatedDocument.resources = generateResources(subject);
            }

            updatedDocuments = documents.map(item =>
                item.id === activeDocumentId
                    ? updatedDocument
                    : item
            );
        }

        // Save first, then update the displayed data.
        localStorage.setItem(
            storageKey(),
            JSON.stringify(updatedDocuments)
        );

        documents = updatedDocuments;

        pendingDocument = null;
        activeDocumentId = null;

        renderAll();
        closeModal();

        showToast("Saved successfully! Your lesson plan is ready.");

    } catch (error) {
        console.error("SAVE ERROR:", error);

        showToast(
            error.message || "Something went wrong while saving. Please try again.",
            "error"
        );

    } finally {
        button.disabled = false;

        button.innerHTML = `
            <i data-lucide="save"></i>
            Save changes
        `;

        refreshIcons();
    }
}


/* ==========================================
   DELETE DOCUMENT
========================================== */

async function deleteDocument(id) {
    const item = documents.find(documentItem => documentItem.id === id);

    if (!item) return;

    const confirmed = confirm(
        `Are you sure you want to delete "${item.name}" and its lesson plan?`
    );

    if (!confirmed) return;

    try {
        const updatedDocuments = documents.filter(
            documentItem => documentItem.id !== id
        );

        // Persist metadata before updating the screen.
        localStorage.setItem(
            storageKey(),
            JSON.stringify(updatedDocuments)
        );

        // Remove the actual PDF.
        await removePDF(id);

        documents = updatedDocuments;

        if (activeDocumentId === id) {
            closeModal();
        }

        renderAll();
        showToast("Material deleted successfully.");

    } catch (error) {
        console.error("Delete error:", error);
        showToast("Could not delete this document.", "error");
    }
}


/* ==========================================
   DOCUMENT CARD BUTTONS
========================================== */

el.documentGrid.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "delete") {
        await deleteDocument(id);
    }

    if (action === "edit") {
        const item = documents.find(documentItem => documentItem.id === id);

        if (item) {
            await openExistingDocument(item);
        }
    }
});


/* ==========================================
   SUBJECT FILTERS
========================================== */

el.subjectTabs.addEventListener("click", event => {
    const button = event.target.closest(".subject-tab");

    if (!button) return;

    activeFilter = button.dataset.subject;

    el.subjectTabs.querySelectorAll(".subject-tab").forEach(tab => {
        tab.classList.toggle("active", tab === button);
    });

    renderSchedule();
    renderResources();
});


/* ==========================================
   UPLOAD BUTTONS
========================================== */

el.uploadDocumentButton.addEventListener("click", () => {
    el.pdfInput.click();
});

el.browseFilesButton.addEventListener("click", event => {
    event.stopPropagation();
    el.pdfInput.click();
});

el.uploadDropzone.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    el.pdfInput.click();
});

el.pdfInput.addEventListener("change", event => {
    handleUpload(event.target.files[0]);
});


/* ==========================================
   DRAG AND DROP
========================================== */

el.uploadDropzone.addEventListener("dragover", event => {
    event.preventDefault();
    el.uploadDropzone.classList.add("drag-over");
});

el.uploadDropzone.addEventListener("dragleave", event => {
    if (!el.uploadDropzone.contains(event.relatedTarget)) {
        el.uploadDropzone.classList.remove("drag-over");
    }
});

el.uploadDropzone.addEventListener("drop", event => {
    event.preventDefault();
    el.uploadDropzone.classList.remove("drag-over");

    handleUpload(event.dataTransfer.files[0]);
});


/* ==========================================
   MODAL EVENTS
========================================== */

el.closeDocumentModal.addEventListener("click", closeModal);
el.cancelDocumentButton.addEventListener("click", closeModal);

el.saveDocumentButton.addEventListener("click", saveCurrentDocument);

el.deleteDocumentButton.addEventListener("click", async () => {
    if (activeDocumentId) {
        await deleteDocument(activeDocumentId);
    }
});

el.documentModal.addEventListener("click", event => {
    if (event.target === el.documentModal) {
        closeModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeModal();
    }
});


/* ==========================================
   MOBILE SIDEBAR
   Same IDs as dashboard.js
========================================== */

function closeSidebar() {
    el.sidebar.classList.remove("open");
    el.sidebarOverlay.classList.remove("show");
}

el.menuToggle.addEventListener("click", () => {
    el.sidebar.classList.toggle("open");
    el.sidebarOverlay.classList.toggle("show");
});

el.sidebarOverlay.addEventListener("click", closeSidebar);


/* ==========================================
   LOGOUT
========================================== */

el.logoutBtn.addEventListener("click", async () => {
    try {
        await signOut(auth);
        window.location.href = "./index.html";
    } catch (error) {
        console.error("Logout error:", error);
        showToast("Could not log out. Please try again.", "error");
    }
});


/* ==========================================
   FIREBASE AUTH
========================================== */

onAuthStateChanged(auth, user => {
    if (!user) {
        window.location.href = "./index.html";
        return;
    }

    currentUser = user

    el.teacherName.textContent =
        user.displayName ||
        user.email?.split("@")[0] ||
        "Teacher";

    updateCurrentDate();
    loadDocuments();
    renderAll();
    refreshIcons();
});