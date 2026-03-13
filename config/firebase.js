// config/firebase.js - Firebase Admin SDK for real-time GPS
const admin = require("firebase-admin");
require("dotenv").config();

let db = null;

try {
  // Initialize without service account (uses database URL directly)
  // For production: download serviceAccountKey.json from Firebase Console
  if (!admin.apps.length) {
    admin.initializeApp({
      databaseURL: process.env.FIREBASE_DATABASE_URL,
    });
  }
  db = admin.database();
  console.log("✅ Firebase Admin connected");
} catch (err) {
  console.warn("⚠️  Firebase Admin not connected:", err.message);
  console.warn("   GPS real-time features will use MySQL only.");
}

module.exports = { admin, db };
