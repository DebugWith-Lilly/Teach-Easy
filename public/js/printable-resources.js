import { auth } from "./firebase.js";
import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

/* TEACH-EASY — PRINTABLE RESOURCES
   Defensive DOM checks prevent null.innerHTML errors if an outdated page is loaded.
*/

const $ = id => document.getElementById(id);

const requiredIds = [
    "teacherName", "currentDate", "menuToggle", "sidebar", "sidebarOverlay", "logoutBtn",
    "toast", "toastMessage", "documentInput", "uploadArea", "uploadedFile", "fileName", "fileSize",
    "removeFile", "extractStatus", "statusSpinner", "extractTitle", "extractMessage", "uploadError",
    "sectionPanel", "resourceSubject", "resourceGrade", "lessonTitle", "topicList", "topicCount",
    "topicHelp", "coveredCount", "generateButton", "previewPanel", "previewDescription",
    "documentPreview", "downloadButton", "editSectionsButton", "newUploadButton"
];

function validatePage() {
    const missing = requiredIds.filter(id => !$(id));

    if (missing.length) {
        console.error("Printable Resources: missing HTML elements:", missing);

        const message = $("uploadError");

        if (message) {
            message.textContent =
                `This page is missing required elements: ${missing.join(", ")}. Please replace printable-resources.html with the matching version and refresh.`;

            message.classList.remove("hidden");
        }

        return false;
    }

    return true;
}

if (!validatePage()) {
    throw new Error(
        "Printable Resources could not start because required HTML elements are missing."
    );
}

let uploadedText = "";
let currentFile = null;
let topics = [];
let generatedResource = null;
let toastTimer = null;
let uploadToken = 0;


/* --------------------------------------------------
   TOPIC LIBRARY
-------------------------------------------------- */

const topicLibrary = {

    History: {

        "Grade 6": [

            [
                "The Rise of Hitler",
                ["hitler", "rise of hitler", "nazi party", "adolf hitler"],
                "Adolf Hitler became Chancellor of Germany in 1933. He used propaganda, fear and political power to establish a dictatorship under the Nazi Party."
            ],

            [
                "The Soviet Union",
                ["soviet", "ussr", "stalin", "russia"],
                "The Soviet Union was a large country formed after the Russian Revolution. It became a communist state and was later led by Joseph Stalin."
            ],

            [
                "The Treaty of Versailles",
                ["treaty of versailles", "versailles", "world war one", "world war i"],
                "The Treaty of Versailles was signed in 1919 after World War I. Germany had to accept responsibility for the war, pay reparations and give up territory."
            ],

            [
                "Nazi Germany",
                ["nazi germany", "nazism", "nazi government", "third reich"],
                "Nazi Germany was a dictatorship controlled by Adolf Hitler and the Nazi Party. The government used propaganda, censorship and violence to control people."
            ],

            [
                "World War II",
                ["world war ii", "second world war", "1939", "1945"],
                "World War II began in 1939 when Germany invaded Poland. Many countries became involved in the conflict, which ended in 1945."
            ],

            [
                "Propaganda and Control",
                ["propaganda", "goebbels", "censorship", "media"],
                "Propaganda is information designed to influence what people think. The Nazi government used posters, radio, newspapers and speeches to spread its ideas."
            ],

            [
                "Life in Nazi Germany",
                ["life in nazi germany", "children", "youth", "schools"],
                "The Nazi government tried to control everyday life, including schools, youth groups and the media. People who opposed the government faced persecution."
            ]
        ],

        default: [

            [
                "Understanding the Past",
                ["history", "past", "historical"],
                "History helps us understand people, places and events from the past. We use evidence such as photographs, documents and objects to learn what happened."
            ],

            [
                "Important Historical Events",
                ["event", "events", "war", "revolution"],
                "Historical events are important things that happened in the past. They can change communities, countries and the way people live."
            ],

            [
                "Historical Leaders",
                ["leader", "leaders", "president", "king"],
                "Historical leaders influenced the decisions and events of their time. Studying their actions helps us understand how leadership can affect society."
            ],

            [
                "Causes and Consequences",
                ["cause", "consequence", "result", "impact"],
                "Historical events often happen because of several causes. Their consequences are the changes or results that follow."
            ]
        ]
    },


    English: {

        "Grade 3": [

            [
                "What Is Poetry?",
                ["poetry", "poem", "poems"],
                "A poem is a special kind of writing that uses carefully chosen words to share feelings, ideas or tell a story."
            ],

            [
                "Rhyming Words",
                ["rhyme", "rhyming"],
                "Rhyming words have the same or similar ending sounds. For example, cat and hat rhyme because they end with the same sound."
            ],

            [
                "Stanzas",
                ["stanza", "stanzas", "verse"],
                "A stanza is a group of lines in a poem. It is like a paragraph in a story and helps organise the poem's ideas."
            ],

            [
                "Rhythm in Poetry",
                ["rhythm", "beat", "syllable"],
                "Rhythm is the pattern of sounds and beats in a poem. Reading a poem aloud can help you hear its rhythm."
            ],

            [
                "Alliteration",
                ["alliteration"],
                "Alliteration happens when nearby words begin with the same sound. For example, 'Peter picked purple flowers' uses the 'p' sound."
            ],

            [
                "Describing Words",
                ["adjective", "adjectives", "describing words"],
                "Describing words help us imagine people, places and things. Words such as bright, tiny, beautiful and soft make writing more interesting."
            ],

            [
                "Reading a Poem Aloud",
                ["read aloud", "expression", "reading"],
                "When reading a poem aloud, use a clear voice and pay attention to punctuation."
            ]
        ],

        default: [

            [
                "Reading and Understanding",
                ["reading", "comprehension"],
                "Reading helps us learn new information and understand stories. Think about what is happening and who the story is about."
            ],

            [
                "Nouns",
                ["noun", "nouns"],
                "A noun is a naming word. It names a person, place, animal or thing, such as teacher, school, dog or book."
            ],

            [
                "Verbs",
                ["verb", "verbs"],
                "A verb is an action word. Words such as run, jump, read and write tell us what someone or something does."
            ],

            [
                "Adjectives",
                ["adjective", "adjectives"],
                "An adjective describes a noun and gives us more information about it."
            ],

            [
                "Punctuation",
                ["punctuation", "full stop", "comma"],
                "Punctuation marks help make writing clear. A full stop ends a sentence, while a question mark shows a question."
            ]
        ]
    },


    Mathematics: {

        "Grade 6": [

            [
                "Understanding Fractions",
                ["fraction", "fractions"],
                "A fraction represents part of a whole. One half means that something has been divided into two equal parts and one part is being considered."
            ],

            [
                "Numerators and Denominators",
                ["numerator", "denominator"],
                "The numerator is the top number and tells us how many parts we have. The denominator is the bottom number and tells us how many equal parts make up the whole."
            ],

            [
                "Equivalent Fractions",
                ["equivalent fraction", "equivalent fractions"],
                "Equivalent fractions have different numbers but represent the same amount. For example, one half is equal to two quarters."
            ],

            [
                "Comparing Fractions",
                ["compare fractions", "comparing fractions", "greater than", "less than"],
                "Comparing fractions helps us decide which fraction is larger or smaller. We can use common denominators or pictures to help."
            ],

            [
                "Adding Fractions",
                ["adding fractions", "addition of fractions", "add fractions"],
                "To add fractions with the same denominator, add the numerators and keep the denominator the same."
            ],

            [
                "Subtracting Fractions",
                ["subtracting fractions", "subtraction of fractions", "subtract fractions"],
                "To subtract fractions with the same denominator, subtract the numerators and keep the denominator the same."
            ],

            [
                "Mixed Numbers",
                ["mixed number", "mixed numbers"],
                "A mixed number contains a whole number and a fraction. For example, one and one half means one whole and one half more."
            ],

            [
                "Fractions of a Whole",
                ["fraction of a whole", "part of a whole"],
                "Fractions can show equal parts of objects, groups or amounts."
            ]
        ],

        default: [

            [
                "Number Patterns",
                ["number pattern", "number patterns", "sequence"],
                "A number pattern follows a rule. Each number changes in a particular way, such as adding two or subtracting five."
            ],

            [
                "Addition and Subtraction",
                ["addition", "subtraction", "add", "subtract"],
                "Addition combines amounts, while subtraction takes one amount away from another."
            ],

            [
                "Multiplication",
                ["multiplication", "multiply", "times tables"],
                "Multiplication is a quick way of adding equal groups."
            ],

            [
                "Division",
                ["division", "divide"],
                "Division means sharing an amount into equal groups."
            ],

            [
                "Fractions",
                ["fraction", "fractions"],
                "A fraction represents part of a whole. The denominator tells us how many equal parts there are."
            ]
        ]
    },


    "Natural Sciences": {

        default: [

            [
                "Living and Non-living Things",
                ["living", "non-living"],
                "Living things grow, need energy and carry out life processes. Non-living things do not carry out these life processes."
            ],

            [
                "Plants and Their Parts",
                ["plant", "plants", "roots", "leaves"],
                "Roots take in water, stems support the plant and leaves help it make food."
            ],

            [
                "Habitats",
                ["habitat", "habitats"],
                "A habitat is the natural home of a living thing. Different animals and plants need different conditions to survive."
            ],

            [
                "The Environment",
                ["environment", "pollution"],
                "The environment includes the living and non-living things around us."
            ]
        ]
    },


    "Social Sciences": {

        default: [

            [
                "Maps and Directions",
                ["map", "maps", "directions"],
                "Maps show us where places are and help us understand the world around us."
            ],

            [
                "Weather and Climate",
                ["weather", "climate"],
                "Weather describes conditions over a short period. Climate describes usual weather patterns over a much longer time."
            ],

            [
                "People and Places",
                ["people", "places", "community"],
                "People live in different places and communities. Their surroundings can influence how they travel, work and live."
            ],

            [
                "Natural Features",
                ["mountain", "river", "ocean", "landform"],
                "Natural features include mountains, rivers, valleys and oceans."
            ]
        ]
    }

};


/* --------------------------------------------------
   GENERAL HELPERS
-------------------------------------------------- */

function showToast(message) {
    $("toastMessage").textContent = message;
    $("toast").classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $("toast").classList.remove("show");
    }, 3000);
}

function showError(message) {
    $("uploadError").textContent = message;
    $("uploadError").classList.remove("hidden");
}

function clearError() {
    $("uploadError").textContent = "";
    $("uploadError").classList.add("hidden");
}

function refreshIcons() {
    if (
        window.lucide &&
        typeof window.lucide.createIcons === "function"
    ) {
        window.lucide.createIcons();
    }
}

function formatFileSize(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}


/* --------------------------------------------------
   FIREBASE AUTHENTICATION
-------------------------------------------------- */

onAuthStateChanged(auth, user => {

    if (!user) {
        window.location.href = "index.html";
        return;
    }

    $("teacherName").textContent =
        user.displayName ||
        user.email?.split("@")[0] ||
        "Teacher";
});


/* --------------------------------------------------
   DATE
-------------------------------------------------- */

$("currentDate").textContent = new Intl.DateTimeFormat("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
}).format(new Date());


/* --------------------------------------------------
   SIDEBAR
-------------------------------------------------- */

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
    $("sidebarOverlay").classList.toggle("show");
});

function closeSidebar() {
    $("sidebar").classList.remove("open");
    $("sidebarOverlay").classList.remove("show");
}

$("sidebarOverlay").addEventListener("click", closeSidebar);

$("logoutBtn").addEventListener("click", async () => {

    try {
        await signOut(auth);
        window.location.href = "index.html";

    } catch (error) {
        console.error(error);
        showToast("Unable to log out. Please try again.");
    }
});

refreshIcons();


/* --------------------------------------------------
   UPLOAD EVENTS
-------------------------------------------------- */

$("documentInput").addEventListener("change", event => {

    const file = event.target.files?.[0];

    if (file) {
        handleUpload(file);
    }
});

$("uploadArea").addEventListener("dragover", event => {
    event.preventDefault();
    $("uploadArea").classList.add("drag-over");
});

$("uploadArea").addEventListener("dragleave", () => {
    $("uploadArea").classList.remove("drag-over");
});

$("uploadArea").addEventListener("drop", event => {

    event.preventDefault();

    $("uploadArea").classList.remove("drag-over");

    const file = event.dataTransfer?.files?.[0];

    if (file) {
        handleUpload(file);
    }
});

$("removeFile").addEventListener("click", resetPage);


/* --------------------------------------------------
   HANDLE PDF UPLOAD
-------------------------------------------------- */

async function handleUpload(file) {

    const thisUpload = ++uploadToken;

    clearError();

    if (
        !file ||
        (
            file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")
        )
    ) {
        showError("Please upload a PDF document.");
        return;
    }

    if (file.size > 20 * 1024 * 1024) {
        showError("Please upload a PDF smaller than 20 MB.");
        return;
    }

    currentFile = file;
    uploadedText = "";
    generatedResource = null;

    $("fileName").textContent = file.name;
    $("fileSize").textContent = formatFileSize(file.size);

    $("uploadedFile").classList.remove("hidden");
    $("extractStatus").classList.remove("hidden");

    $("statusSpinner").classList.remove("done");

    $("extractTitle").textContent = "Reading your class material...";
    $("extractMessage").textContent = "Identifying the subject and possible topics.";

    $("sectionPanel").classList.add("hidden");
    $("previewPanel").classList.add("hidden");

    try {

        const text = await extractPdfText(file);

        if (thisUpload !== uploadToken) {
            return;
        }

        if (!text.trim()) {
            throw new Error(
                "No selectable text was found. This PDF may be scanned or image-only. Please use a text-based PDF."
            );
        }

        uploadedText = text;

        detectSubjectAndGrade(file.name + " " + text);

        loadTopics();

        $("statusSpinner").classList.add("done");

        $("extractTitle").textContent = "Your material has been read!";

        $("extractMessage").textContent =
            "Check the suggested topics below and choose your lesson details.";

        $("sectionPanel").classList.remove("hidden");

        $("sectionPanel").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        showToast("Your class material is ready.");

    } catch (error) {

        if (thisUpload !== uploadToken) {
            return;
        }

        console.error("PDF upload failed:", error);

        $("extractTitle").textContent = "Unable to read this document";

        $("extractMessage").textContent =
            error?.message ||
            "Something went wrong while reading the PDF.";

        showError(
            error?.message ||
            "Something went wrong while reading the PDF."
        );
    }
}


/* --------------------------------------------------
   EXTRACT PDF TEXT
-------------------------------------------------- */

async function extractPdfText(file) {

    if (!window.pdfjsLib) {
        throw new Error(
            "The PDF reader did not load. Check your internet connection, refresh the page and try again."
        );
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    const buffer = await file.arrayBuffer();

    const pdf = await window.pdfjsLib.getDocument({
        data: new Uint8Array(buffer)
    }).promise;

    let extracted = "";

    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {

        const page = await pdf.getPage(pageNo);

        const content = await page.getTextContent();

        extracted += " " + content.items
            .map(item => item.str || "")
            .join(" ");
    }

    return extracted.replace(/\s+/g, " ").trim();
}


/* --------------------------------------------------
   DETECT SUBJECT AND GRADE
-------------------------------------------------- */

function detectSubjectAndGrade(text) {

    const combined = text.toLowerCase();

    const gradeMatch = combined.match(
        /\bgrade[\s_-]*(1[0-2]|[1-9])\b/i
    );

    if (gradeMatch) {
        $("resourceGrade").value = `Grade ${gradeMatch[1]}`;
    }

    const patterns = [

        [
            "History",
            ["hitler", "nazi", "soviet", "world war", "versailles", "historical"]
        ],

        [
            "Mathematics",
            ["fraction", "numerator", "denominator", "multiplication", "division", "equation"]
        ],

        [
            "English",
            ["poetry", "poem", "stanza", "rhyming", "grammar", "noun", "verb"]
        ],

        [
            "Natural Sciences",
            ["photosynthesis", "ecosystem", "habitat", "plants", "matter", "energy"]
        ],

        [
            "Social Sciences",
            ["geography", "climate", "continent", "population", "landform", "map"]
        ]
    ];

    let best = "";
    let bestScore = 0;

    for (const [subject, words] of patterns) {

        const score = words.reduce(
            (n, word) => n + (combined.includes(word) ? 1 : 0),
            0
        );

        if (score > bestScore) {
            best = subject;
            bestScore = score;
        }
    }

    if (best) {
        $("resourceSubject").value = best;
    }

    const name = currentFile?.name
        .replace(/\.pdf$/i, "")
        .replace(/[_-]+/g, " ")
        .trim();

    if (name && name.length < 65) {
        $("lessonTitle").value = name;
    }
}


/* --------------------------------------------------
   SUBJECT AND GRADE CHANGES
-------------------------------------------------- */

$("resourceSubject").addEventListener("change", loadTopics);
$("resourceGrade").addEventListener("change", loadTopics);


/* --------------------------------------------------
   LOAD TOPICS
-------------------------------------------------- */

function loadTopics() {

    const subject = $("resourceSubject").value;
    const grade = $("resourceGrade").value;

    if (!subject || !grade) {
        $("topicList").replaceChildren();
        $("sectionPanel").classList.add("hidden");
        return;
    }

    const source = topicLibrary[subject];

    let selected = source
        ? (
            source[grade] ||
            source.default ||
            source["Grade 6"] ||
            source["Grade 3"] ||
            []
        )
        : [

            [
                "Introduction to the Topic",
                [],
                "This section introduces the main ideas of the lesson. Read the material carefully and look out for important words and examples."
            ],

            [
                "Important Ideas",
                [],
                "This section focuses on the main information learners should understand."
            ],

            [
                "Key Terms and Definitions",
                [],
                "Key terms are important words used in a subject. Learning what these words mean can make the lesson easier to understand."
            ],

            [
                "Examples and Applications",
                [],
                "Examples help explain how a concept works. Look at the examples in your class material and think about what they demonstrate."
            ]
        ];

    topics = selected.map(([title, keywords, summary]) => ({
        title,
        keywords,
        summary,
        covered: false
    }));

    const documentText = uploadedText.toLowerCase();

    topics.sort((a, b) => {

        const aMatch = a.keywords.some(word =>
            documentText.includes(word)
        );

        const bMatch = b.keywords.some(word =>
            documentText.includes(word)
        );

        return Number(bMatch) - Number(aMatch);
    });

    renderTopics();

    $("sectionPanel").classList.remove("hidden");
    $("previewPanel").classList.add("hidden");
}


/* --------------------------------------------------
   RENDER TOPIC CHECKLIST
-------------------------------------------------- */

function renderTopics() {

    const container = $("topicList");

    if (!container) {
        showError(
            "The topic checklist area is missing from this page. Please refresh and check that the latest HTML was deployed."
        );
        return;
    }

    container.replaceChildren();

    topics.forEach(topic => {

        const label = document.createElement("label");
        label.className = "topic-card";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "topic-checkbox";
        checkbox.checked = topic.covered;

        const copy = document.createElement("div");
        copy.className = "topic-copy";

        const title = document.createElement("strong");
        title.textContent = topic.title;

        const summary = document.createElement("p");
        summary.textContent = topic.summary;

        const badge = document.createElement("span");
        badge.className = "topic-badge";

        badge.textContent = topic.covered
            ? "Covered"
            : "Not covered";

        copy.append(title, summary);
        label.append(checkbox, copy, badge);

        label.classList.toggle("is-covered", topic.covered);

        checkbox.addEventListener("change", () => {

            topic.covered = checkbox.checked;

            label.classList.toggle(
                "is-covered",
                topic.covered
            );

            badge.textContent = topic.covered
                ? "Covered"
                : "Not covered";

            updateCoverage();

            $("previewPanel").classList.add("hidden");
        });

        container.appendChild(label);
    });

    $("topicCount").textContent =
        `${topics.length} topics suggested`;

    updateCoverage();

    refreshIcons();
}


/* --------------------------------------------------
   UPDATE TOPIC COUNTER
-------------------------------------------------- */

function updateCoverage() {

    const covered = topics.filter(
        topic => topic.covered
    ).length;

    const remaining = topics.length - covered;

    $("coveredCount").textContent = covered;

    $("topicHelp").textContent =
        `${remaining} topic${remaining === 1 ? "" : "s"} will be included in the take-home notes.`;
}


/* --------------------------------------------------
   GENERATE RESOURCE
-------------------------------------------------- */

$("generateButton").addEventListener("click", generateResource);

function generateResource() {

    const subject = $("resourceSubject").value;
    const grade = $("resourceGrade").value;

    const title = $("lessonTitle").value.trim() ||
        `${subject} Reading Notes`;

    if (!currentFile || !uploadedText) {
        return showToast("Please upload your class material first.");
    }

    if (!subject || !grade) {
        return showToast("Please select a subject and grade.");
    }

    const uncovered = topics.filter(
        topic => !topic.covered
    );

    if (!uncovered.length) {
        return showToast(
            "All topics are marked as covered. Nothing remains for pre-reading."
        );
    }

    generatedResource = {
        subject,
        grade,
        title,
        topics: uncovered.map(({ title, summary }) => ({
            title,
            summary
        }))
    };

    renderPreview(generatedResource);

    $("previewPanel").classList.remove("hidden");

    $("previewPanel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    showToast("Your take-home reading notes are ready!");
}


/* --------------------------------------------------
   SAFE HTML
-------------------------------------------------- */

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[ch]));
}


/* --------------------------------------------------
   PREVIEW RESOURCE
-------------------------------------------------- */

function renderPreview(resource) {

    const topicHTML = resource.topics.map((topic, index) => `
        <div class="print-topic">
            <h3>${index + 1}. ${escapeHTML(topic.title)}</h3>
            <p>${escapeHTML(topic.summary)}</p>
        </div>
    `).join("");

    $("previewDescription").textContent =
        `${resource.grade} · ${resource.subject} · ${resource.topics.length} topics to read`;

    $("documentPreview").innerHTML = `
        <div class="print-page">

            <div class="print-brand">
                <strong>TEACH-EASY</strong>
                <span>LEARNING TOGETHER</span>
            </div>

            <h2>${escapeHTML(resource.title)}</h2>

            <p class="print-subtitle">
                TAKE-HOME READING NOTES · ${escapeHTML(resource.subject)}
            </p>

            <div class="print-student-details">
                <div>Name: </div>
                <div>Date: </div>
                <div>Grade: ${escapeHTML(resource.grade)}</div>
                <div>Subject: ${escapeHTML(resource.subject)}</div>
            </div>

            <div class="print-intro">
                <strong>Let's get ready for our next lesson!</strong><br>
                These are the topics we still need to explore.
                Read each short explanation at your own pace.
                You do not need to memorise everything — just get familiar with the ideas.
            </div>

            ${topicHTML}

            <div class="print-reminders">
                <h3>A LITTLE REMINDER FOR YOU!</h3>

                <p>• Enjoy a nourishing meal, such as mielie meal porridge, as part of your daily routine.</p>

                <p>• Take some time to rest or have a little nap if you need one.</p>

                <p>• Find a quiet and comfortable place when you are ready to read.</p>

                <p>• Take your time. You can read a little at a time!</p>
            </div>

            <div class="print-footer">
                <span>TEACH-EASY · SUPPORTING EVERY LEARNER</span>
                <span>KEEP LEARNING!</span>
            </div>

        </div>
    `;
}


/* --------------------------------------------------
   DOWNLOAD PDF
-------------------------------------------------- */

$("downloadButton").addEventListener("click", downloadPDF);

function downloadPDF() {

    if (!generatedResource) {
        return showToast("Generate your reading notes first.");
    }

    if (!window.jspdf?.jsPDF) {
        return showToast(
            "The PDF generator did not load. Check your connection and refresh."
        );
    }

    try {

        const { jsPDF } = window.jspdf;

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4"
        });

        const W = 210;
        const margin = 19;
        const contentWidth = W - margin * 2;

        let y = 20;
        let pageNumber = 1;


        function footer() {

            pdf.setDrawColor(175);
            pdf.line(margin, 282, W - margin, 282);

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(7);
            pdf.setTextColor(100);

            pdf.text(
                "TEACH-EASY · SUPPORTING EVERY LEARNER",
                margin,
                288
            );

            pdf.text(
                `PAGE ${pageNumber}`,
                W - margin,
                288,
                { align: "right" }
            );
        }


        function newPage() {

            footer();

            pdf.addPage();

            pageNumber++;

            y = 20;
        }


        function ensureSpace(height) {

            if (y + height > 273) {
                newPage();
            }
        }


        function paragraph(text, size = 9.5, lineHeight = 5) {

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(size);
            pdf.setTextColor(40);

            pdf.splitTextToSize(text, contentWidth).forEach(line => {

                if (y + lineHeight > 273) {
                    newPage();
                }

                pdf.text(line, margin, y);

                y += lineHeight;
            });
        }


        /* HEADER */

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(17);
        pdf.setTextColor(11, 44, 89);

        pdf.text("TEACH-EASY", margin, y);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.setTextColor(100);

        pdf.text(
            "LEARNING TOGETHER",
            W - margin,
            y,
            { align: "right" }
        );

        y += 5;

        pdf.setDrawColor(11, 44, 89);
        pdf.setLineWidth(.7);
        pdf.line(margin, y, W - margin, y);

        y += 13;


        /* TITLE */

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(18);
        pdf.setTextColor(20);

        pdf.splitTextToSize(
            generatedResource.title,
            contentWidth
        ).forEach(line => {

            ensureSpace(9);

            pdf.text(line, margin, y);

            y += 9;
        });


        /* RESOURCE DETAILS */

        y += 1;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(80);

        pdf.text(
            `TAKE-HOME READING NOTES  |  ${generatedResource.subject.toUpperCase()}`,
            margin,
            y
        );

        y += 12;

        pdf.setFontSize(9);
        pdf.setTextColor(30);

        pdf.text(
            "Name: __________________________________",
            margin,
            y
        );

        pdf.text(
            "Date: __________________",
            118,
            y
        );

        y += 9;

        pdf.text(
            `Grade: ${generatedResource.grade}`,
            margin,
            y
        );

        pdf.text(
            `Subject: ${generatedResource.subject}`,
            118,
            y
        );

        y += 12;


        /* INTRODUCTION */

        const intro =
            "Let's get ready for our next lesson! These are the topics we still need to explore. Read each short explanation at your own pace. You do not need to memorise everything — just get familiar with the ideas.";

        const introLines = pdf.splitTextToSize(
            intro,
            contentWidth - 10
        );

        const introHeight = introLines.length * 5 + 10;

        ensureSpace(introHeight);

        pdf.setFillColor(245);

        pdf.rect(
            margin,
            y,
            contentWidth,
            introHeight,
            "F"
        );

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        pdf.setTextColor(35);

        let iy = y + 7;

        introLines.forEach(line => {

            pdf.text(line, margin + 5, iy);

            iy += 5;
        });

        y += introHeight + 12;


        /* TOPIC SECTIONS */

        generatedResource.topics.forEach((topic, index) => {

            const headingLines = pdf.splitTextToSize(
                `${index + 1}. ${topic.title}`,
                contentWidth
            );

            const bodyLines = pdf.splitTextToSize(
                topic.summary,
                contentWidth
            );

            ensureSpace(
                headingLines.length * 6 +
                bodyLines.length * 5 +
                12
            );

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(11);
            pdf.setTextColor(20);

            headingLines.forEach(line => {

                if (y + 7 > 273) {
                    newPage();
                }

                pdf.text(line, margin, y);

                y += 6;
            });

            y += 2;

            paragraph(topic.summary, 9.5, 5);

            y += 9;
        });


        /* STUDENT REMINDERS */

        const reminders = [

            "Enjoy a nourishing meal, such as mielie meal porridge, as part of your daily routine.",

            "Take some time to rest or have a little nap if you need one.",

            "Find a quiet and comfortable place when you are ready to read.",

            "Take your time. You can read a little at a time!"
        ];

        const reminderLines = reminders.map(item =>
            pdf.splitTextToSize("- " + item, contentWidth - 10)
        );

        const reminderHeight =
            18 +
            reminderLines.reduce(
                (sum, lines) => sum + lines.length * 5 + 2,
                0
            );

        ensureSpace(reminderHeight);

        pdf.setDrawColor(40);
        pdf.setLineWidth(.5);

        pdf.rect(
            margin,
            y,
            contentWidth,
            reminderHeight
        );

        y += 9;

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.setTextColor(20);

        pdf.text(
            "A LITTLE REMINDER FOR YOU!",
            margin + 5,
            y
        );

        y += 8;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8.5);

        reminderLines.forEach(lines => {

            lines.forEach(line => {

                pdf.text(line, margin + 5, y);

                y += 5;
            });

            y += 2;
        });


        /* FINAL FOOTER */

        footer();

        const filename = generatedResource.title
            .replace(/[^a-z0-9-_ ]/gi, "")
            .trim()
            .replace(/\s+/g, "-")
            .toLowerCase();

        pdf.save(
            `${filename || "take-home-reading-notes"}.pdf`
        );

        showToast("Your PDF has been downloaded!");

    } catch (error) {

        console.error("PDF generation failed:", error);

        showToast("Could not create the PDF. Please try again.");
    }
}


/* --------------------------------------------------
   PREVIEW BUTTONS
-------------------------------------------------- */

$("editSectionsButton").addEventListener("click", () => {

    $("previewPanel").classList.add("hidden");

    $("sectionPanel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

$("newUploadButton").addEventListener("click", resetPage);


/* --------------------------------------------------
   RESET PAGE
-------------------------------------------------- */

function resetPage() {

    uploadToken++;

    currentFile = null;
    uploadedText = "";
    topics = [];
    generatedResource = null;

    $("documentInput").value = "";

    $("uploadedFile").classList.add("hidden");
    $("extractStatus").classList.add("hidden");
    $("sectionPanel").classList.add("hidden");
    $("previewPanel").classList.add("hidden");

    $("resourceSubject").value = "";
    $("resourceGrade").value = "";
    $("lessonTitle").value = "";

    $("topicList").replaceChildren();
    $("documentPreview").replaceChildren();

    clearError();

    $("uploadArea").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}