// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD__dglevRNQxtdLbjhV2khl7ZKBxjI2DY",
  authDomain: "aqic-teacher-app.firebaseapp.com",
  projectId: "aqic-teacher-app",
  storageBucket: "aqic-teacher-app.firebasestorage.app",
  messagingSenderId: "584406785304",
  appId: "1:584406785304:web:4ef77fc3786936cb2e526d",
  measurementId: "G-KEESTNJHTW"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
