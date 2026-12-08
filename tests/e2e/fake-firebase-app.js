// Stand-in for firebase-app.js during browser tests. The real SDK is never loaded,
// so a test can never read from or write to the real Firestore.
export function initializeApp(options) {
  return { options };
}
