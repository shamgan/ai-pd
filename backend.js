// Two interchangeable backends with the same API:
//  - FirebaseBackend: the real one (Realtime Database + anonymous / Google sign-in)
//  - DemoBackend (?demo): runs in one browser, tabs talk through BroadcastChannel, for testing
(function () {
  const ADMIN_EMAIL = 'shamgan5@gmail.com';

  class DemoBackend {
    constructor() {
      this.ch = new BroadcastChannel('aipd-demo');
      this.key = 'aipd-demo-db';
      this.subs = [];
      this.ch.onmessage = () => this._emit();
      window.addEventListener('storage', (e) => { if (e.key === this.key) this._emit(); });
    }
    _db() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return {}; } }
    _save(db) { localStorage.setItem(this.key, JSON.stringify(db)); this.ch.postMessage(1); this._emit(); }
    _emit() { const db = this._db(); this.subs.forEach((f) => f(db)); }
    _sub(f) { this.subs.push(f); f(this._db()); }
    async init(wantHost) {
      let uid = sessionStorage.getItem('aipd-demo-uid');
      if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('aipd-demo-uid', uid); }
      this.uid = uid; this.isAdmin = !!wantHost;
      if (!wantHost) { const db = this._db(); db.presence = db.presence || {}; db.presence[uid] = Date.now(); this._save(db); }
      return { uid, isAdmin: this.isAdmin, email: this.isAdmin ? ADMIN_EMAIL : null };
    }
    prepareAdmin() { return Promise.resolve(); }
    async signInAdmin() { this.isAdmin = true; return true; }
    async signOut() { this.isAdmin = false; }
    onState(cb) { this._sub((db) => cb(db.state || { index: 0, ended: false })); }
    async setState(patch) { const db = this._db(); db.state = Object.assign(db.state || { index: 0, ended: false }, patch); this._save(db); }
    onResponses(cb) { this._sub((db) => cb(db.responses || {})); }
    async submit(item, v) { const db = this._db(); db.responses = db.responses || {}; db.responses[item] = db.responses[item] || {}; db.responses[item][this.uid] = { v, t: Date.now() }; this._save(db); }
    async submitAttendance(name) { const db = this._db(); db.attendance = db.attendance || {}; db.attendance[this.uid] = { name, t: Date.now() }; this._save(db); }
    async getAttendance() { return this._db().attendance || {}; }
    onContent(cb) { this._sub((db) => cb(db.content || {})); }
    async setContent(k, v) { const db = this._db(); db.content = db.content || {}; if (v === null) delete db.content[k]; else db.content[k] = v; this._save(db); }
    onPresence(cb) { this._sub((db) => cb(Object.keys(db.presence || {}).length)); }
    async reset() { const db = this._db(); db.responses = {}; db.attendance = {}; db.presence = {}; db.state = { index: 0, ended: false }; this._save(db); }
  }

  class FirebaseBackend {
    constructor(config) {
      firebase.initializeApp(config);
      // App Check: invisible bot protection (reCAPTCHA Enterprise / Fraud Defense), active when a site key is configured
      if (window.APPCHECK_SITE_KEY && firebase.appCheck) {
        if (/[?&]host/.test(location.search)) document.documentElement.classList.add('is-host');
        firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(window.APPCHECK_SITE_KEY), true);
      }
      this.auth = firebase.auth();
      // the presenter's session is kept only for this tab, so closing it signs out on shared computers
      this.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(() => {});
      this.db = firebase.database();
    }
    _ref(p) { return this.db.ref(p); }
    async init(wantHost) {
      const user = await new Promise((res) => {
        const off = this.auth.onAuthStateChanged((u) => { off(); res(u); });
      });
      let u = user;
      if (wantHost && u && u.isAnonymous) { await this.auth.signOut(); u = null; }
      if (!wantHost && u && !u.isAnonymous) { await this.auth.signOut(); u = null; }
      if (!u && !wantHost) {
        await this.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        u = (await this.auth.signInAnonymously()).user;
      }
      this.uid = u ? u.uid : null;
      this.email = u && !u.isAnonymous ? u.email : null;
      this.isAdmin = !!(u && !u.isAnonymous && u.emailVerified && this.email === ADMIN_EMAIL);
      if (this.uid && !this.isAdmin && !wantHost) this._presence();
      return { uid: this.uid, isAdmin: this.isAdmin, email: this.email };
    }
    _presence() {
      // Participants only (the presenter is not counted). Re-registers itself if the list was cleared by a reset.
      const me = this._ref('presence/' + this.uid); this._me = me; let connected = false;
      this._ref('.info/connected').on('value', (s) => {
        connected = s.val() === true;
        if (connected) { me.onDisconnect().remove(); me.set(firebase.database.ServerValue.TIMESTAMP); }
      });
      me.on('value', (s) => { if (!s.exists() && connected && this._me === me) me.set(firebase.database.ServerValue.TIMESTAMP); });
    }
    async signOut() { if (this._me) { const m = this._me; this._me = null; m.off(); await m.remove().catch(() => {}); } await this.auth.signOut(); }
    prepareAdmin() { return this.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); }
    async signInAdmin() {
      // Called straight from the tap, with no await before the popup, so phones don't block it
      const prov = new firebase.auth.GoogleAuthProvider();
      prov.setCustomParameters({ login_hint: ADMIN_EMAIL, prompt: 'select_account' });
      let r;
      try { r = await this.auth.signInWithPopup(prov); }
      catch (e) {
        if (e && e.code === 'auth/popup-blocked') { await this.auth.signInWithRedirect(prov); return false; }
        throw e;
      }
      this.uid = r.user.uid; this.email = r.user.email; this.isAdmin = this.email === ADMIN_EMAIL && r.user.emailVerified;
      if (!this.isAdmin) { await this.auth.signOut(); return false; }
      return this.isAdmin;
    }
    onState(cb) { this._ref('state').on('value', (s) => cb(s.val() || { index: 0, ended: false })); }
    setState(patch) { return this._ref('state').update(patch); }
    onResponses(cb) { this._ref('responses').on('value', (s) => cb(s.val() || {})); }
    submit(item, v) { return this._ref('responses/' + item + '/' + this.uid).set({ v, t: firebase.database.ServerValue.TIMESTAMP }); }
    submitAttendance(name) { return this._ref('attendance/' + this.uid).set({ name, t: firebase.database.ServerValue.TIMESTAMP }); }
    async getAttendance() { const s = await this._ref('attendance').get(); return s.val() || {}; }
    onContent(cb) { this._ref('content').on('value', (s) => cb(s.val() || {})); }
    setContent(k, v) { return this._ref('content/' + k).set(v); }
    onPresence(cb) { this._ref('presence').on('value', (s) => cb(s.numChildren())); }
    async reset() { await this._ref().update({ responses: null, attendance: null, state: { index: 0, ended: false } }); await this._ref('presence').remove().catch(() => {}); }
  }

  window.makeBackend = function () {
    const demo = new URLSearchParams(location.search).has('demo');
    if (demo) return new DemoBackend();
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || cfg.apiKey.startsWith('PASTE')) return null;
    return new FirebaseBackend(cfg);
  };
})();
