// Firebase web config. These values identify the project; they are public by design and not secret.
// Access is protected by the database security rules (database.rules.json)
// and by restricting this key to the site's address in Google Cloud.
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCLyfl1k3KB3Fmu6Y7ZmVp5N302dokwbYw',
  authDomain: 'ai-pd-nadav.firebaseapp.com',
  databaseURL: 'https://ai-pd-nadav-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'ai-pd-nadav',
  appId: '1:174456346504:web:f8c074e7f32a293f650c3d'
};

// Optional: reCAPTCHA v3 site key for Firebase App Check (invisible bot protection)
window.APPCHECK_SITE_KEY = '6LeWyEcuAAAAAF3ccVPkaWqlQG3FF0l-YSfCeACY'; // public site key (not a secret)
