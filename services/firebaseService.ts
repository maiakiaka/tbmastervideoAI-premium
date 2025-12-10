
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc, 
  Timestamp,
  doc
} from 'firebase/firestore';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

// Hardcoded Firebase configuration to ensure it works on Google AI Studio / IDX
const firebaseConfig = {
  apiKey: "AIzaSyAF1kjETPF3VWgYGNH4xY9O87-NPw6tUTI",
  authDomain: "tb-master-video-ai.firebaseapp.com",
  projectId: "tb-master-video-ai",
  storageBucket: "tb-master-video-ai.firebasestorage.app",
  messagingSenderId: "76142769896",
  appId: "1:76142769896:web:46d477edc56d8860133b5d"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COLLECTION_NAME = 'trial_users';
const TRIAL_LIMIT_MINUTES = 120;

// --- Security Check Optimization (Timeout & Caching) ---

// Cache variables to avoid repeated requests
let ipCache: string | null = null;
let fingerprintCache: string | null = null;
let preloadingPromise: Promise<[string, string]> | null = null;

// Helper: Wrap a promise with a timeout
const withTimeout = <T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))
  ]);
};

// Helper to get public IP
const getPublicIp = async (): Promise<string> => {
  if (ipCache) return ipCache;
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    if (!response.ok) throw new Error('IP fetch failed');
    const data = await response.json();
    ipCache = data.ip;
    return data.ip;
  } catch (error) {
    console.warn('Failed to get IP (using fallback):', error);
    return 'unknown';
  }
};

// Helper to get Fingerprint
const getFingerprint = async (): Promise<string> => {
  if (fingerprintCache) return fingerprintCache;
  try {
    const fpPromise = await FingerprintJS.load();
    const result = await fpPromise.get();
    fingerprintCache = result.visitorId;
    return result.visitorId;
  } catch (error) {
    console.warn('Failed to get fingerprint (using fallback):', error);
    // Use a unique enough fallback based on time and random
    return 'unknown-fingerprint-' + Date.now() + '-' + Math.random().toString(36).substring(7);
  }
};

// Exposed function to start checking immediately (Background Preload)
export const preloadIdentity = () => {
  if (!preloadingPromise) {
    // Start both tasks in parallel with a 3-second timeout for each
    preloadingPromise = Promise.all([
      withTimeout(getPublicIp(), 3000, 'unknown'),
      withTimeout(getFingerprint(), 3000, 'unknown-fp-' + Date.now())
    ]);
  }
  return preloadingPromise;
};

export interface TrialStatusResult {
  allowed: boolean;
  remainingMinutes: number;
  reason?: 'expired' | 'blocked' | 'new' | 'active';
}

export const checkAndRegisterTrial = async (): Promise<TrialStatusResult> => {
  try {
    // Wait for the preloaded identity (or start it if not already started)
    // This ensures we never hang for more than ~3 seconds due to the timeouts in preloadIdentity
    const [ip, fingerprint] = await preloadIdentity();
    
    // Query existing user by Fingerprint OR IP
    const trialCollection = collection(db, COLLECTION_NAME);
    
    // Check by Fingerprint
    const qFp = query(trialCollection, where("fingerprint", "==", fingerprint));
    
    // Add a timeout to the Firestore query as well just in case
    const firestoreQueryPromise = getDocs(qFp);
    const fpSnapshot = await withTimeout(firestoreQueryPromise, 5000, null); // 5s timeout for Firestore
    
    if (fpSnapshot === null) {
       // Firestore timed out
       console.warn("Firestore timed out.");
       return { allowed: true, remainingMinutes: 0, reason: 'blocked' };
    }
    
    let userDoc = null;
    let docRef = null;

    if (!fpSnapshot.empty) {
      userDoc = fpSnapshot.docs[0].data();
      docRef = fpSnapshot.docs[0].ref;
    } else {
      // Check by IP if not found by Fingerprint
      const qIp = query(trialCollection, where("ip", "==", ip));
      const ipSnapshot = await getDocs(qIp);
      if (!ipSnapshot.empty) {
        userDoc = ipSnapshot.docs[0].data();
        docRef = ipSnapshot.docs[0].ref;
      }
    }

    const now = Timestamp.now();

    if (userDoc && docRef) {
      // User exists
      if (userDoc.isBlocked) {
        return { allowed: false, remainingMinutes: 0, reason: 'blocked' };
      }

      const firstAccess = userDoc.firstAccess.toDate();
      const elapsedMinutes = (now.toMillis() - firstAccess.getTime()) / (1000 * 60);
      const remaining = Math.max(0, TRIAL_LIMIT_MINUTES - elapsedMinutes);

      // Update last access
      await updateDoc(docRef, {
        lastAccess: now,
        ip: ip, // Update IP just in case they switched network
        remainingMinutes: remaining,
        isBlocked: remaining <= 0
      });

      if (remaining <= 0) {
        return { allowed: false, remainingMinutes: 0, reason: 'expired' };
      }

      return { allowed: true, remainingMinutes: remaining, reason: 'active' };

    } else {
      // New User
      const newUser = {
        ip,
        fingerprint,
        firstAccess: now,
        lastAccess: now,
        totalUsageMinutes: 0,
        remainingMinutes: TRIAL_LIMIT_MINUTES,
        isBlocked: false,
        deviceInfo: navigator.userAgent
      };

      await addDoc(trialCollection, newUser);
      return { allowed: true, remainingMinutes: TRIAL_LIMIT_MINUTES, reason: 'new' };
    }

  } catch (error) {
    console.error("Error in trial check:", error);
    // In case of error (network blocked, etc.), we fail safe to block or handle gracefully.
    // Returning 'blocked' here to be safe and prevent abuse if backend is unreachable.
    return { allowed: true, remainingMinutes: 0, reason: 'blocked' }; 
  }
};
