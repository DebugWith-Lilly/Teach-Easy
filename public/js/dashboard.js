
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


// ELEMENTS

const logoutBtn = document.getElementById("logoutBtn");
const teacherName = document.getElementById("teacherName");
const profileAvatar = document.getElementById("profileAvatar");

const currentDate = document.getElementById("currentDate");
const heroGreeting = document.getElementById("heroGreeting");

const uploadBtn = document.getElementById("uploadBtn");
const fileInput = document.getElementById("fileInput");

const downloadScheduleBtn = document.getElementById("downloadScheduleBtn");

const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toastMessage");

const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");


// LUCIDE ICONS

if (window.lucide) {
    window.lucide.createIcons();
}


// AUTHENTICATION

onAuthStateChanged(auth, (user) => {

    if (!user) {
        window.location.replace("index.html");
        return;
    }

    let name = "Teacher";

    if (user.displayName) {
        name = user.displayName;
    } else if (user.email) {
        name = user.email
            .split("@")[0]
            .replace(/[._-]/g, " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());
    }

    if (teacherName) {
        teacherName.textContent = name;
    }

    if (profileAvatar) {
        profileAvatar.textContent = name.charAt(0).toUpperCase();
    }

    if (heroGreeting) {
        heroGreeting.textContent =
            `WELCOME BACK, ${name.split(" ")[0].toUpperCase()}`;
    }

});


// DATE

function updateDate() {

    if (!currentDate) return;

    const today = new Date();

    currentDate.textContent = today.toLocaleDateString("en-ZA", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });

}

updateDate();


// TOAST NOTIFICATIONS

let toastTimer;

function showToast(message) {

    if (!toast || !toastMessage) return;

    toastMessage.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3200);

}


// UPLOAD RESOURCES

if (uploadBtn && fileInput) {

    uploadBtn.addEventListener("click", () => {
        fileInput.click();
    });

    fileInput.addEventListener("change", () => {

        const file = fileInput.files[0];

        if (!file) return;

        showToast(`${file.name} selected successfully.`);

    });

}


// DOWNLOAD HOME SCHEDULE

if (downloadScheduleBtn) {

    downloadScheduleBtn.addEventListener("click", () => {

        const schedule = `
TEACH-EASY
HOME LEARNING SCHEDULE

Learner Name: __________________________

Week: __________________________________


MONDAY
Lesson: ________________________________
Homework: ______________________________


TUESDAY
Lesson: ________________________________
Homework: ______________________________


WEDNESDAY
Lesson: ________________________________
Homework: ______________________________


THURSDAY
Lesson: ________________________________
Homework: ______________________________


FRIDAY
Lesson: ________________________________
Homework: ______________________________


HOME LEARNING ROUTINE

Morning:
________________________________________

Afternoon:
________________________________________

Evening:
________________________________________

Break / Rest Time:
________________________________________


REMEMBER

Take breaks, stay organised and celebrate progress!


TEACH-EASY
Plan. Teach. Support. Thrive.
        `.trim();

        const blob = new Blob([schedule], {
            type: "text/plain;charset=utf-8"
        });

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "Teach-Easy-Home-Schedule.txt";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        showToast("Home schedule downloaded successfully.");

    });

}


// LOG OUT

if (logoutBtn) {

    logoutBtn.addEventListener("click", async () => {

        logoutBtn.disabled = true;

        try {

            await signOut(auth);

            window.location.replace("index.html");

        } catch (error) {

            console.error("Logout error:", error);

            showToast("Unable to sign out. Please try again.");

            logoutBtn.disabled = false;

        }

    });

}


// MOBILE SIDEBAR

function closeSidebar() {

    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");

}

if (menuToggle) {

    menuToggle.addEventListener("click", () => {

        sidebar?.classList.toggle("open");
        sidebarOverlay?.classList.toggle("show");

    });

}

if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", closeSidebar);
}

document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", closeSidebar);
});
