
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyCtbQ3L-Whq4zKixh0mGMVU6nyqb2ooDMw",
    authDomain: "teach-easy-47bd3.firebaseapp.com",
    projectId: "teach-easy-47bd3",
    storageBucket: "teach-easy-47bd3.firebasestorage.app",
    messagingSenderId: "798401392378",
    appId: "1:798401392378:web:4bc2514116966731862343",
    measurementId: "G-YLNLLMRCBY"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
