
import { auth } from "./firebase.js";
import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ==========================================
   ELEMENTS
========================================== */

const el = {
    documentInput: document.getElementById("documentInput"),
    uploadArea: document.getElementById("uploadArea"),
    uploadedFile: document.getElementById("uploadedFile"),
    fileName: document.getElementById("fileName"),
    fileSize: document.getElementById("fileSize"),
    removeFile: document.getElementById("removeFile"),

    extractStatus: document.getElementById("extractStatus"),
    extractMessage: document.getElementById("extractMessage"),
    documentExtract: document.getElementById("documentExtract"),
    extractSummary: document.getElementById("extractSummary"),

    gradeSelect: document.getElementById("gradeSelect"),
    subjectSelect: document.getElementById("subjectSelect"),
    topicInput: document.getElementById("topicInput"),
    questionCount: document.getElementById("questionCount"),
    difficultySelect: document.getElementById("difficultySelect"),

    generateButton: document.getElementById("generateButton"),
    regenerateButton: document.getElementById("regenerateButton"),
    printButton: document.getElementById("printButton"),

    previewSection: document.getElementById("previewSection"),
    emptyPreview: document.getElementById("emptyPreview"),
    testPaper: document.getElementById("testPaper"),

    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toastMessage"),

    currentDate: document.getElementById("currentDate"),
    teacherName: document.getElementById("teacherName"),

    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebarOverlay"),
    menuToggle: document.getElementById("menuToggle"),
    logoutBtn: document.getElementById("logoutBtn")
};


/* ==========================================
   STATE
========================================== */

let currentUser = null;
let selectedFile = null;
let extractedText = "";
let generatedPaper = null;


/* ==========================================
   PDF.JS SETUP
========================================== */

if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}


/* ==========================================
   UTILITIES
========================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showToast(message) {
    el.toastMessage.textContent = message;
    el.toast.classList.add("show");

    setTimeout(() => {
        el.toast.classList.remove("show");
    }, 3000);
}

function formatFileSize(bytes) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getToday() {
    return new Intl.DateTimeFormat("en-ZA", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}


/* ==========================================
   FILE UPLOAD
========================================== */

el.uploadArea.addEventListener("click", () => {
    el.documentInput.click();
});

el.documentInput.addEventListener("change", event => {
    const file = event.target.files?.[0];

    if (file) {
        handleFile(file);
    }
});

el.uploadArea.addEventListener("dragover", event => {
    event.preventDefault();
    el.uploadArea.classList.add("drag-over");
});

el.uploadArea.addEventListener("dragleave", () => {
    el.uploadArea.classList.remove("drag-over");
});

el.uploadArea.addEventListener("drop", event => {
    event.preventDefault();
    el.uploadArea.classList.remove("drag-over");

    const file = event.dataTransfer.files?.[0];

    if (file) {
        handleFile(file);
    }
});

async function handleFile(file) {
    const isPDF =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

    if (!isPDF) {
        showToast("Please upload a PDF document.");
        return;
    }

    if (file.size > 20 * 1024 * 1024) {
        showToast("Your PDF must be smaller than 20 MB.");
        return;
    }

    selectedFile = file;
    extractedText = "";
    generatedPaper = null;

    el.fileName.textContent = file.name;
    el.fileSize.textContent = formatFileSize(file.size);

    el.uploadedFile.hidden = false;
    el.documentExtract.hidden = true;
    el.previewSection.hidden = true;
    el.emptyPreview.hidden = false;

    el.extractStatus.hidden = false;
    el.extractMessage.textContent = "Reading your PDF document...";

    el.generateButton.disabled = true;

    try {
        await extractPDFText(file);

        if (!extractedText.trim()) {
            throw new Error(
                "No readable text was found. This PDF may contain scanned images."
            );
        }

        detectSubjectAndTopic(file.name, extractedText);

        el.extractStatus.hidden = true;
        el.documentExtract.hidden = false;

        el.extractSummary.textContent =
            `${extractedText.trim().split(/\s+/).length.toLocaleString()} words extracted from your document.`;

        el.generateButton.disabled = false;

        showToast("Your document is ready!");

    } catch (error) {
        console.error("PDF extraction failed:", error);

        el.extractStatus.hidden = true;
        el.documentExtract.hidden = true;

        showToast(error.message || "Could not read this PDF.");

        selectedFile = null;
        el.uploadedFile.hidden = true;
        el.generateButton.disabled = true;
    }
}


/* ==========================================
   EXTRACT PDF TEXT
========================================== */

async function extractPDFText(file) {
    if (!window.pdfjsLib) {
        throw new Error("The PDF reader could not load. Refresh the page.");
    }

    const arrayBuffer = await file.arrayBuffer();

    const pdf = await window.pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer)
    }).promise;

    const pages = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        el.extractMessage.textContent =
            `Reading page ${pageNumber} of ${pdf.numPages}...`;

        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();

        const pageText = content.items
            .map(item => item.str)
            .join(" ");

        pages.push(pageText);
    }

    extractedText = pages.join("\n\n").slice(0, 50000);
}


/* ==========================================
   DETECT SUBJECT AND TOPIC
========================================== */

function detectSubjectAndTopic(filename, text) {
    const content = `${filename} ${text}`.toLowerCase();

    const subjectRules = [
        {
            subject: "Mathematics",
            words: [
                "fraction", "numerator", "denominator",
                "equivalent fraction", "decimal", "percentage"
            ]
        },
        {
            subject: "History",
            words: [
                "nazi", "hitler", "holocaust",
                "weimar", "germany", "world war"
            ]
        },
        {
            subject: "English",
            words: [
                "poetry", "poem", "rhyme",
                "stanza", "metaphor", "verse"
            ]
        }
    ];

    let detectedSubject = null;

    for (const rule of subjectRules) {
        if (rule.words.some(word => content.includes(word))) {
            detectedSubject = rule.subject;
            break;
        }
    }

    if (detectedSubject) {
        el.subjectSelect.value = detectedSubject;
    }

    const topicRules = [
        {
            subject: "Mathematics",
            word: "fraction",
            topic: "Fractions"
        },
        {
            subject: "History",
            word: "nazi",
            topic: "The Rise of the Nazis"
        },
        {
            subject: "English",
            word: "poetry",
            topic: "Poetry"
        }
    ];

    const matchedTopic = topicRules.find(rule =>
        content.includes(rule.word)
    );

    if (matchedTopic) {
        el.topicInput.value = matchedTopic.topic;
    } else if (detectedSubject) {
        el.topicInput.value = detectedSubject;
    }
}


/* ==========================================
   REMOVE UPLOAD
========================================== */

el.removeFile.addEventListener("click", () => {
    selectedFile = null;
    extractedText = "";
    generatedPaper = null;

    el.documentInput.value = "";
    el.uploadedFile.hidden = true;
    el.documentExtract.hidden = true;
    el.extractStatus.hidden = true;

    el.generateButton.disabled = true;
    el.previewSection.hidden = true;
    el.emptyPreview.hidden = false;

    showToast("Document removed.");
});


/* ==========================================
   QUESTION BANKS
========================================== */

const questionBanks = {

    Mathematics: {
        Fractions: [
            {
                question: "Write the fraction represented by 3 parts out of 8 equal parts.",
                marks: 1,
                lines: 1
            },
            {
                question: "Identify the numerator and denominator in the fraction 5/9.",
                marks: 2,
                lines: 2
            },
            {
                question: "Complete the equivalent fraction: 1/2 = ___ / 8.",
                marks: 1,
                lines: 1
            },
            {
                question: "Simplify the fraction 6/12.",
                marks: 2,
                lines: 2
            },
            {
                question: "Which fraction is larger: 2/5 or 4/5? Explain your answer.",
                marks: 2,
                lines: 2
            },
            {
                question: "Calculate: 1/4 + 2/4.",
                marks: 2,
                lines: 2
            },
            {
                question: "Calculate: 5/6 - 2/6.",
                marks: 2,
                lines: 2
            },
            {
                question: "A pizza is divided into 8 equal slices. Thabo eats 3 slices. What fraction is left?",
                marks: 2,
                lines: 2
            },
            {
                question: "Arrange these fractions from smallest to largest: 1/4, 3/4, 2/4.",
                marks: 3,
                lines: 2
            },
            {
                question: "Explain what an equivalent fraction is. Give one example.",
                marks: 3,
                lines: 3
            },
            {
                question: "Calculate: 2/8 + 3/8.",
                marks: 2,
                lines: 2
            },
            {
                question: "What fraction of an hour is 15 minutes?",
                marks: 2,
                lines: 2
            },
            {
                question: "Convert 3/4 into an equivalent fraction with a denominator of 12.",
                marks: 2,
                lines: 2
            },
            {
                question: "A cake is divided into 10 equal pieces. Four pieces are eaten. Write the fraction eaten and the fraction remaining.",
                marks: 3,
                lines: 3
            },
            {
                question: "Explain the difference between a proper fraction and an improper fraction.",
                marks: 3,
                lines: 3
            },
            {
                question: "Calculate: 3/5 + 1/5.",
                marks: 2,
                lines: 2
            },
            {
                question: "Simplify 8/16 and explain your method.",
                marks: 2,
                lines: 2
            },
            {
                question: "A learner completes 6 out of 10 questions. What fraction of the test has been completed?",
                marks: 2,
                lines: 2
            },
            {
                question: "Find an equivalent fraction for 2/3 by multiplying the numerator and denominator by 4.",
                marks: 2,
                lines: 2
            },
            {
                question: "Explain how you would compare two fractions with the same denominator.",
                marks: 3,
                lines: 3
            }
        ]
    },

    History: {
        "The Rise of the Nazis": [
            {
                question: "Who was Adolf Hitler?",
                marks: 2,
                lines: 2
            },
            {
                question: "What was the Weimar Republic?",
                marks: 2,
                lines: 2
            },
            {
                question: "Name one problem Germany experienced after World War I.",
                marks: 2,
                lines: 2
            },
            {
                question: "Explain how economic hardship affected ordinary German citizens.",
                marks: 3,
                lines: 3
            },
            {
                question: "What was the Nazi Party?",
                marks: 2,
                lines: 2
            },
            {
                question: "How did Nazi propaganda influence public opinion?",
                marks: 3,
                lines: 3
            },
            {
                question: "What role did unemployment and the Great Depression play in the growth of Nazi support?",
                marks: 3,
                lines: 3
            },
            {
                question: "Explain what dictatorship means.",
                marks: 2,
                lines: 2
            },
            {
                question: "Give one example of how the Nazi government restricted freedom.",
                marks: 2,
                lines: 2
            },
            {
                question: "Why is it important to study propaganda and its influence on society?",
                marks: 3,
                lines: 3
            },
            {
                question: "What happened to democracy in Germany as Nazi power increased?",
                marks: 3,
                lines: 3
            },
            {
                question: "Explain the meaning of antisemitism.",
                marks: 2,
                lines: 2
            },
            {
                question: "How did Nazi racial ideology lead to persecution?",
                marks: 3,
                lines: 3
            },
            {
                question: "Name two groups targeted by Nazi persecution.",
                marks: 2,
                lines: 2
            },
            {
                question: "Why should historical sources about Nazi Germany be examined critically?",
                marks: 3,
                lines: 3
            },
            {
                question: "Describe one way the Nazis used mass communication to spread their messages.",
                marks: 2,
                lines: 2
            },
            {
                question: "What is the difference between a fact and propaganda?",
                marks: 3,
                lines: 3
            },
            {
                question: "Explain why the protection of human rights is important.",
                marks: 2,
                lines: 2
            },
            {
                question: "Give one consequence of the Nazi dictatorship for German society.",
                marks: 2,
                lines: 2
            },
            {
                question: "Write a short paragraph explaining two factors that contributed to the rise of Nazism.",
                marks: 5,
                lines: 5
            }
        ]
    },

    English: {
        Poetry: [
            {
                question: "What is a poem?",
                marks: 2,
                lines: 2
            },
            {
                question: "What is a stanza?",
                marks: 2,
                lines: 2
            },
            {
                question: "Identify two words that rhyme: light, tree, night, book.",
                marks: 2,
                lines: 1
            },
            {
                question: "Write two words that rhyme with 'cat'.",
                marks: 2,
                lines: 1
            },
            {
                question: "How many lines are there in a four-line stanza?",
                marks: 1,
                lines: 1
            },
            {
                question: "Read this line: 'The little bird sings in the tree.' What is the bird doing?",
                marks: 1,
                lines: 1
            },
            {
                question: "What is a rhyming word?",
                marks: 2,
                lines: 2
            },
            {
                question: "Write a sentence using the word 'sunshine'.",
                marks: 2,
                lines: 2
            },
            {
                question: "Create two lines of poetry that rhyme.",
                marks: 3,
                lines: 3
            },
            {
                question: "Why do poets use descriptive words?",
                marks: 2,
                lines: 2
            },
            {
                question: "Identify the rhyming words in this pair: play and day.",
                marks: 1,
                lines: 1
            },
            {
                question: "What is the title of a poem?",
                marks: 1,
                lines: 1
            },
            {
                question: "Write three words that describe a rainy day.",
                marks: 3,
                lines: 2
            },
            {
                question: "Read this line: 'The stars are shining bright.' What can you see in your imagination?",
                marks: 2,
                lines: 2
            },
            {
                question: "Write a short four-line poem about your favourite animal.",
                marks: 4,
                lines: 5
            },
            {
                question: "What is the difference between a line and a stanza in a poem?",
                marks: 2,
                lines: 2
            },
            {
                question: "Complete the rhyme: The sun is bright, the moon is ____.",
                marks: 1,
                lines: 1
            },
            {
                question: "Circle the word that rhymes with 'cake': ball, lake, dog.",
                marks: 1,
                lines: 1
            },
            {
                question: "Describe how a poem can make a reader feel.",
                marks: 2,
                lines: 2
            },
            {
                question: "Write a short poem using at least two pairs of rhyming words.",
                marks: 4,
                lines: 5
            }
        ]
    }
};


/* ==========================================
   TOPIC MATCHING
========================================== */

function getQuestionBank(subject, topic) {
    const subjectBanks = questionBanks[subject];

    if (!subjectBanks) {
        return null;
    }

    const topicLower = topic.toLowerCase();

    const matchedKey = Object.keys(subjectBanks).find(key =>
        topicLower.includes(key.toLowerCase()) ||
        key.toLowerCase().includes(topicLower)
    );

    return matchedKey ? subjectBanks[matchedKey] : null;
}


/* ==========================================
   GENERATE TEST
========================================== */

function generateTest() {
    if (!selectedFile || !extractedText.trim()) {
        showToast("Please upload a readable PDF first.");
        return;
    }

    const grade = el.gradeSelect.value;
    const subject = el.subjectSelect.value;
    const topic = el.topicInput.value.trim();

    const numberOfQuestions = Number(el.questionCount.value);
    const difficulty = el.difficultySelect.value;

    if (!topic) {
        showToast("Please enter a lesson topic.");
        el.topicInput.focus();
        return;
    }

    const bank = getQuestionBank(subject, topic);

    if (!bank) {
        showToast("There is no question template for that subject and topic yet.");
        return;
    }

    const questions = bank.slice(0, numberOfQuestions);

    if (questions.length < numberOfQuestions) {
        showToast("There are not enough questions in this topic bank.");
        return;
    }

    const preparedQuestions = questions.map((question, index) => {
        const adjusted = adjustQuestion(question, difficulty);

        return {
            number: index + 1,
            ...adjusted
        };
    });

    const totalMarks = preparedQuestions.reduce(
        (total, question) => total + question.marks,
        0
    );

    generatedPaper = {
        grade,
        subject,
        topic,
        difficulty,
        questions: preparedQuestions,
        totalMarks,
        date: getToday(),
        sourceFile: selectedFile.name
    };

    renderTestPaper();

    el.previewSection.hidden = false;
    el.emptyPreview.hidden = true;

    el.previewSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    showToast("Your test preview is ready!");
}

function adjustQuestion(question, difficulty) {
    const result = { ...question };

    if (difficulty === "Easy") {
        result.lines = Math.max(1, result.lines - 1);
    }

    if (difficulty === "Challenging") {
        result.lines = result.lines + 1;
    }

    return result;
}

el.generateButton.addEventListener("click", generateTest);
el.regenerateButton.addEventListener("click", generateTest);


/* ==========================================
   RENDER TEST PAPER
========================================== */

function renderTestPaper() {
    if (!generatedPaper) return;

    const paper = generatedPaper;

    const questionHTML = paper.questions.map(question => `
        <div class="paper-question">
            <div class="paper-question-title">
                ${question.number}. ${escapeHTML(question.question)}
                <span class="paper-marks">(${question.marks})</span>
            </div>

            <div class="answer-lines">
                ${Array.from(
                    { length: question.lines },
                    () => '<div class="answer-line"></div>'
                ).join("")}
            </div>
        </div>
    `).join("");

    el.testPaper.innerHTML = `
        <div class="paper-brand">TEACH-EASY</div>

        <div class="paper-title">
            ${escapeHTML(paper.subject.toUpperCase())} TEST
        </div>

        <div class="paper-topic">
            ${escapeHTML(paper.topic)}
        </div>

        <div class="paper-rule"></div>

        <div class="paper-details">
            <div><strong>NAME:</strong></div>
            <div><strong>DATE:</strong> ${escapeHTML(paper.date)}</div>
            <div><strong>GRADE:</strong> ${escapeHTML(paper.grade)}</div>
            <div><strong>TIME:</strong> __________________</div>
        </div>

        <div class="paper-instructions">
            <strong>INSTRUCTIONS</strong>
            1. Read each question carefully.<br>
            2. Answer all questions in the spaces provided.<br>
            3. Write neatly and show your working where necessary.<br>
            4. Check your answers before submitting.
        </div>

        <div class="paper-section-title">
            SECTION A: ${escapeHTML(paper.topic)}
        </div>

        ${questionHTML}

        <div class="paper-total">
            TOTAL: ${paper.totalMarks} MARKS
        </div>

        <div class="paper-end">
            END OF TEST
        </div>
    `;

    document.getElementById("previewPageCount").textContent =
        `${paper.questions.length} questions · ${paper.totalMarks} marks`;
}


/* ==========================================
   PRINT / SAVE AS PDF
========================================== */

el.printButton.addEventListener("click", () => {
    if (!generatedPaper) {
        showToast("Generate a test before downloading.");
        return;
    }

    window.print();
});


/* ==========================================
   SUBJECT / TOPIC CHANGES
========================================== */

el.subjectSelect.addEventListener("change", () => {
    const defaults = {
        Mathematics: "Fractions",
        History: "The Rise of the Nazis",
        English: "Poetry",
        Geography: "Geography",
        "Natural Sciences": "Natural Sciences",
        "Life Skills": "Life Skills",
        Other: ""
    };

    el.topicInput.value = defaults[el.subjectSelect.value] || "";
});


/* ==========================================
   MOBILE SIDEBAR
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
   AUTHENTICATION
========================================== */

onAuthStateChanged(auth, user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    currentUser = user;

    el.teacherName.textContent =
        user.displayName ||
        user.email?.split("@")[0] ||
        "Teacher";
});

el.logoutBtn.addEventListener("click", async () => {
    try {
        await signOut(auth);
        window.location.href = "index.html";
    } catch (error) {
        console.error("Logout error:", error);
        showToast("Could not log out. Please try again.");
    }
});


/* ==========================================
   DATE & ICONS
========================================== */

el.currentDate.textContent =
    new Intl.DateTimeFormat("en-ZA", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());

if (window.lucide) {
    window.lucide.createIcons();
}
