import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
// Use the named database if provided, otherwise default
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
export const auth = getAuth(app);

// Test connection with retry logic
async function testConnection(retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      // Attempt to fetch a test document to verify connection
      await getDocFromServer(doc(db, 'test', 'connection'));
      console.log("Firestore connection verified.");
      return; // Success
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn(`Firestore connection attempt ${i + 1} failed: Client is offline. Retrying...`);
        if (i === retries - 1) {
          console.error("Firestore Error: The client is offline after multiple attempts. Please check your Firebase configuration or network connection.");
        }
        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1)));
      } else {
        console.error("Firestore connection test failed with non-offline error:", error);
        return; // Don't retry for other errors
      }
    }
  }
}
testConnection();
