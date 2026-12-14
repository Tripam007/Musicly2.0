// Musicly Feedback & Review DB (LocalStorage + Cloud Firestore Sync)
import { firestore } from '../firebase';
import { collection, doc, setDoc, getDocs, deleteDoc, onSnapshot } from 'firebase/firestore';

const STORAGE_KEY = 'musicly_user_feedback';
const DELETED_KEY = 'musicly_deleted_feedback_ids';

function getDeletedFeedbackIds() {
  try {
    const raw = localStorage.getItem(DELETED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function addDeletedFeedbackId(id) {
  if (!id) return;
  try {
    const set = getDeletedFeedbackIds();
    set.add(id);
    localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(set).slice(-200)));
  } catch {}
}

function getLocalFeedbackList() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const deleted = getDeletedFeedbackIds();
    return (Array.isArray(parsed) ? parsed : [])
      .filter((item) => item && item.id && !deleted.has(item.id))
      .sort((a, b) => (b.createdAt || b.timestamp || 0) - (a.createdAt || a.timestamp || 0));
  } catch {
    return [];
  }
}

/**
 * Submit user review / feedback
 * Works for both logged-in users and anonymous/guest users.
 * Persists to LocalStorage and Firestore with safety timeout.
 */
export async function submitFeedback({ rating, comments, user, guestName, guestEmail }) {
  const feedbackId = `fb_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`;
  
  const record = {
    id: feedbackId,
    rating: Number(rating) || 5,
    comments: (comments || '').trim(),
    userId: user?.uid || null,
    userEmail: user?.email || (guestEmail || '').trim() || null,
    userName: user?.displayName || (guestName || '').trim() || (user ? 'Musicly Member' : 'Anonymous Listener'),
    isAnonymous: !user || !!user.isAnonymous,
    createdAt: Date.now(),
    createdDate: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown'
  };

  // 1. Save to LocalStorage immediately (0ms, offline-first)
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    const updated = [record, ...existing.filter(item => item.id !== record.id)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('musicly_feedback_changed', { detail: { feedbacks: updated } }));
    }
  } catch (err) {
    console.warn('Notice saving feedback to localStorage:', err);
  }

  // 2. Persist to Firestore if online
  if (firestore) {
    try {
      const docRef = doc(firestore, 'feedback', record.id);
      const firestorePromise = setDoc(docRef, record);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Firestore timeout')), 2500)
      );
      await Promise.race([firestorePromise, timeoutPromise]);
    } catch (err) {
      console.warn('Firestore feedback sync notice (saved locally):', err.message);
    }
  }

  return { success: true, record };
}

/**
 * Load saved feedback (from local storage + Firestore)
 */
export async function loadSavedFeedback() {
  const localData = getLocalFeedbackList();
  const deleted = getDeletedFeedbackIds();

  if (firestore) {
    try {
      const colRef = collection(firestore, 'feedback');
      const firestorePromise = getDocs(colRef);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Firestore timeout')), 4000)
      );
      const snapshot = await Promise.race([firestorePromise, timeoutPromise]);
      if (snapshot) {
        const cloudData = [];
        snapshot.forEach((docSnap) => {
          if (!deleted.has(docSnap.id)) {
            cloudData.push({ id: docSnap.id, ...docSnap.data() });
          }
        });
        const mergedMap = new Map();
        [...localData, ...cloudData].forEach((item) => {
          if (item && item.id && !deleted.has(item.id)) {
            mergedMap.set(item.id, item);
          }
        });
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => (b.createdAt || b.timestamp || 0) - (a.createdAt || a.timestamp || 0)
        );
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch (e) {}
        return merged;
      }
    } catch (e) {
      // Graceful fallback to localData
    }
  }

  return localData;
}

/**
 * Real-time listener for listener feedback & ratings
 */
export function subscribeFeedback(callback) {
  if (typeof callback !== 'function') return () => {};
  let unsubFirestore = null;

  if (firestore) {
    try {
      const colRef = collection(firestore, 'feedback');
      unsubFirestore = onSnapshot(colRef, (snapshot) => {
        const deleted = getDeletedFeedbackIds();
        const localData = getLocalFeedbackList();
        const cloudData = [];
        const cloudIds = new Set();
        snapshot.forEach((docSnap) => {
          cloudIds.add(docSnap.id);
          if (!deleted.has(docSnap.id)) {
            cloudData.push({ id: docSnap.id, ...docSnap.data() });
          }
        });

        // Push any unsynced local feedback up to Firestore so it appears across all devices
        localData.forEach((localItem) => {
          if (localItem?.id && !cloudIds.has(localItem.id) && !deleted.has(localItem.id)) {
            try {
              setDoc(doc(firestore, 'feedback', localItem.id), localItem).catch(() => {});
            } catch {}
          }
        });

        const mergedMap = new Map();
        [...localData, ...cloudData].forEach((item) => {
          if (item && item.id && !deleted.has(item.id)) {
            mergedMap.set(item.id, item);
          }
        });
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => (b.createdAt || b.timestamp || 0) - (a.createdAt || a.timestamp || 0)
        );
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch (e) {}
        callback(merged);
      }, (err) => {
        console.warn('Firestore feedback real-time subscription notice:', err?.message || err);
      });
    } catch (err) {
      console.warn('Failed to attach feedback listener:', err);
    }
  }

  const handleLocal = (e) => {
    const list = e?.detail?.feedbacks;
    if (Array.isArray(list)) {
      callback([...list].sort((a, b) => (b.createdAt || b.timestamp || 0) - (a.createdAt || a.timestamp || 0)));
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('musicly_feedback_changed', handleLocal);
  }

  return () => {
    if (unsubFirestore) {
      try { unsubFirestore(); } catch {}
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('musicly_feedback_changed', handleLocal);
    }
  };
}

/**
 * Delete a feedback entry (local storage + Firestore)
 */
export async function deleteFeedback(feedbackId) {
  addDeletedFeedbackId(feedbackId);
  // 1. Remove from LocalStorage
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const existing = JSON.parse(raw);
      const updated = existing.filter(item => item.id !== feedbackId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('musicly_feedback_changed', { detail: { feedbacks: updated } }));
      }
    }
  } catch (err) {
    console.warn('Notice deleting feedback locally:', err);
  }

  // 2. Remove from Firestore
  if (firestore) {
    try {
      const docRef = doc(firestore, 'feedback', feedbackId);
      const firestorePromise = deleteDoc(docRef);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Firestore timeout')), 2500)
      );
      await Promise.race([firestorePromise, timeoutPromise]);
    } catch (err) {
      console.warn('Notice deleting feedback from cloud:', err);
    }
  }

  return true;
}
