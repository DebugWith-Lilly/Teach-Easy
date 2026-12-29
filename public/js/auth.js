import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
    sendPasswordResetEmail,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


// =====================================
// ELEMENTS
// =====================================

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const rememberMe = document.getElementById("rememberMe");

const loginButton = document.getElementById("loginButton");
const togglePassword = document.getElementById("togglePassword");
const forgotPassword = document.getElementById("forgotPassword");
const googleLogin = document.getElementById("googleLogin");

const loginMessage = document.getElementById("loginMessage");


// =====================================
// MESSAGE HANDLING
// =====================================

function showMessage(message, type = "error") {

    loginMessage.textContent = message;
    loginMessage.className = "login-message " + type;

}


// =====================================
// FIREBASE ERROR MESSAGES
// =====================================

function getFirebaseError(error) {

    switch (error.code) {

        case "auth/invalid-email":
            return "Please enter a valid email address.";

        case "auth/user-not-found":
        case "auth/invalid-credential":
        case "auth/wrong-password":
            return "Incorrect email or password.";

        case "auth/too-many-requests":
            return "Too many attempts. Please try again later.";

        case "auth/network-request-failed":
            return "Network error. Please check your internet connection.";

        case "auth/popup-closed-by-user":
            return "Google sign-in was cancelled.";

        case "auth/popup-blocked":
            return "Your browser blocked the Google sign-in popup.";

        case "auth/unauthorized-domain":
            return "This website domain is not authorised in Firebase.";

        case "auth/operation-not-allowed":
            return "This sign-in method is not enabled in Firebase.";

        default:
            console.error("Firebase authentication error:", error);
            return "Something went wrong. Please try again.";

    }

}


// =====================================
// PASSWORD VISIBILITY
// =====================================

togglePassword.addEventListener("click", () => {

    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";

    togglePassword.setAttribute(
        "aria-label",
        isPassword ? "Hide password" : "Show password"
    );

});


// =====================================
// EMAIL AND PASSWORD LOGIN
// =====================================

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {

        showMessage("Please enter your email and password.");
        return;

    }

    loginButton.disabled = true;
    loginButton.querySelector("span").textContent = "Signing in...";

    showMessage("");

    try {

        const persistence = rememberMe.checked
            ? browserLocalPersistence
            : browserSessionPersistence;

        await setPersistence(auth, persistence);

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        showMessage("Login successful! Redirecting...", "success");

        window.location.replace("dashboard.html");

    } catch (error) {

        showMessage(getFirebaseError(error));

        loginButton.disabled = false;
        loginButton.querySelector("span").textContent = "Log In";

    }

});


// =====================================
// FORGOT PASSWORD
// =====================================

forgotPassword.addEventListener("click", async () => {

    const email = emailInput.value.trim();

    if (!email) {

        showMessage("Enter your email address first.");

        emailInput.focus();

        return;

    }

    forgotPassword.disabled = true;

    try {

        await sendPasswordResetEmail(auth, email);

        showMessage(
            "Password reset instructions have been sent. Check your email.",
            "success"
        );

    } catch (error) {

        showMessage(getFirebaseError(error));

    } finally {

        forgotPassword.disabled = false;

    }

});


// =====================================
// GOOGLE LOGIN
// =====================================

googleLogin.addEventListener("click", async () => {

    googleLogin.disabled = true;

    showMessage("");

    try {

        await setPersistence(
            auth,
            browserLocalPersistence
        );

        const provider = new GoogleAuthProvider();

        await signInWithPopup(auth, provider);

        showMessage("Login successful! Redirecting...", "success");

        window.location.replace("dashboard.html");

    } catch (error) {

        showMessage(getFirebaseError(error));

        googleLogin.disabled = false;

    }

});


// =====================================
// INITIALISATION
// =====================================

console.log("Teach-Easy authentication loaded successfully.");
