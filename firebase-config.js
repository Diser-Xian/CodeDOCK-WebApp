// Import the functions you need from the SDKs you need//

// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD7mProS9QENcO-_PKrtgmpAOrbYajwkco",
  authDomain: "studysync-9848b.firebaseapp.com",
  projectId: "studysync-9848b",
  storageBucket: "studysync-9848b.firebasestorage.app",
  messagingSenderId: "806245934671",
  appId: "1:806245934671:web:08189bd94e08fa71966c3a"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore database
const db = getFirestore(app);


// Log to confirm it's working
console.log('🔥 Firebase initialized:', app.name);
console.log('📊 Firestore initialized:', db.type);


// Export db so other files can use it
export { db };