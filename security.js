/* Admin account security (user 2026-11-28):
   - password rules: at least 12 characters, not a common or guessable password, not the person's name, email or the spa's name,
     and either 16+ characters (a passphrase) or a mix of three kinds of character;
   - password reset: an owner creates a one-time reset code for someone (valid 48 hours); they enter it with a new password.
     The code unlocks a copy of their sign-in that only it can open, so nobody (owners included) ever sees a password;
   - fingerprint / face sign-in (passkeys with the PRF extension: Windows Hello, Touch ID, Face ID, Android): the device
     produces a secret only after the person unlocks it, and that secret opens a copy of their sign-in kept in the vault;
   - the protected owner account (Grimmitt Games): no one else can remove, rename, reset or replace it.
   Everything here runs in the browser against the encrypted sign-in vault (vault.json); nothing is sent anywhere else. */
(function (root) {
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u8 => { let s = ''; new Uint8Array(u8).forEach(c => s += String.fromCharCode(c)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64url = u8 => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64url = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const norm = e => String(e || '').trim().toLowerCase();

  // ---------- password rules ----------
  const COMMON = ('password passw0rd password1 password12 password123 password1234 qwerty qwerty123 qwertyuiop 123456 1234567 12345678 123456789 1234567890 ' +
    '111111 000000 abc123 abcdef abcd1234 letmein letmein123 welcome welcome1 welcome123 admin admin123 administrator iloveyou monkey dragon football ' +
    'baseball sunshine princess master shadow superman trustno1 hello123 freedom whatever starwars changeme changeme123 secret secret123 ' +
    'summer summer2025 summer2026 winter winter2025 winter2026 spring autumn london chelsea arsenal liverpool manchester ' +
    'spa spa123 spaday cottage yorkcottage yorkcottagespa bozeat relax relaxation massage wellness therapist').split(' ');
  const SEQ = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiopasdfghjklzxcvbnm'];
  function passwordProblem(pass, ctx = {}) {
    const p = String(pass || ''), low = p.toLowerCase(), squash = low.replace(/[^a-z0-9]/g, '');
    if (p.length < 12) return 'Use at least 12 characters';
    if (p.length > 128) return 'Use 128 characters or fewer';
    if (/^\s|\s$/.test(p)) return 'Don’t start or end with a space';
    if (COMMON.some(w => squash === w || squash.replace(/\d+$/, '') === w || (w.length >= 6 && squash.includes(w) && squash.length - w.length < 6))) return 'That password is too common or easy to guess';
    if (/(.)\1{3,}/.test(p)) return 'Avoid repeating the same character';
    if (SEQ.some(s => { for (let i = 0; i + 5 <= s.length; i++) if (low.includes(s.slice(i, i + 5)) || low.includes([...s.slice(i, i + 5)].reverse().join(''))) return true; return false; })) return 'Avoid runs like “abcde” or “12345”';
    const em = norm(ctx.email), local = em.split('@')[0].replace(/[^a-z0-9]/g, '');
    if (local.length >= 4 && squash.includes(local)) return 'Don’t use your email address in your password';
    const names = String(ctx.name || '').toLowerCase().split(/[^a-z]+/).filter(n => n.length >= 4);
    if (names.some(n => squash.includes(n))) return 'Don’t use your name in your password';
    const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length;
    if (p.length < 16 && kinds < 3) return 'Mix at least three of: lower case, capitals, numbers and symbols (or use 16+ characters, like three random words)';
    return '';
  }
  // 0..4 for the strength bar
  function passwordScore(pass, ctx) {
    const p = String(pass || ''); if (!p) return 0; if (passwordProblem(p, ctx)) return p.length >= 8 ? 1 : 0;
    const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length;
    return p.length >= 20 || (p.length >= 16 && kinds >= 3) ? 4 : p.length >= 14 || kinds === 4 ? 3 : 2;
  }
  const RULES_TEXT = 'At least 12 characters. Use three random words (16+ characters), or mix capitals, numbers and symbols. Not your name, email or a common password.';

  // a live strength bar under a password field
  function meter(input, ctxFn) {
    if (!input || input.dataset.meter) return; input.dataset.meter = 1;
    const box = document.createElement('div'); box.className = 'pw-meter'; box.innerHTML = '<span class="pw-bar"><i></i></span><span class="pw-msg small muted"></span>';
    input.insertAdjacentElement('afterend', box);
    const LABEL = ['Too weak', 'Too weak', 'Good', 'Strong', 'Very strong'];
    const up = () => { const c = (ctxFn && ctxFn()) || {}, sc = passwordScore(input.value, c), why = input.value ? passwordProblem(input.value, c) : '';
      box.querySelector('i').style.width = (sc / 4 * 100) + '%'; box.dataset.score = sc;
      box.querySelector('.pw-msg').textContent = !input.value ? RULES_TEXT : why || LABEL[sc]; };
    input.addEventListener('input', up); up();
  }

  // ---------- reset codes ----------
  const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(16)); let s = ''; r.forEach(b => s += CODE_ABC[b % 31]); return s.match(/.{4}/g).join('-'); };
  const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').match(/.{1,4}/g)?.join('-') || '';

  // ---------- fingerprint / face sign-in (passkeys + PRF) ----------
  const bioSupported = () => !!(root.PublicKeyCredential && navigator.credentials && root.isSecureContext);
  async function bioAvailable() { try { return bioSupported() && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; } }
  // AES key from the device's PRF secret
  async function prfKey(secret, salt) {
    const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode('york-cottage-admin-biometric-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const rpId = () => location.hostname;
  // local hint: which accounts set up fingerprint sign-in on this device (no secrets)
  const HINT = 'yc-admin-bio';
  const hints = () => { try { return JSON.parse(localStorage.getItem(HINT) || '[]'); } catch (e) { return []; } };
  const setHints = h => { try { localStorage.setItem(HINT, JSON.stringify(h)); } catch (e) {} };

  // create a passkey for the signed-in user and keep their sign-in, locked with its secret, in the vault
  async function bioCreate({ userId, email, name, secret }) {
    if (!(await bioAvailable())) throw new Error('This device doesn’t have fingerprint or face unlock set up');
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { name: 'York Cottage Spa Management System', id: rpId() }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: email, displayName: name || email },
      challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000,
      extensions: { prf: { eval: { first: salt } } } } });
    if (!cred) throw new Error('Set-up was cancelled');
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    if (!ext.prf || ext.prf.enabled === false) throw new Error('This device or browser can’t do fingerprint sign-in for the York Cottage Spa Management System yet. Try the latest Chrome, Edge or Safari.');
    let out = ext.prf.results && ext.prf.results.first;
    if (!out) {   // some devices only give the secret when it's used, so use it once now
      const a = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: rpId(), allowCredentials: [{ type: 'public-key', id: cred.rawId }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: salt } } } } });
      const e2 = a && a.getClientExtensionResults ? a.getClientExtensionResults() : {}; out = e2.prf && e2.prf.results && e2.prf.results.first;
      if (!out) throw new Error('This device didn’t return the secret needed for fingerprint sign-in. Try the latest Chrome, Edge or Safari.');
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await prfKey(out, salt), te.encode(JSON.stringify({ ...secret, email: norm(email) }))));
    const entry = { cred: b64url(cred.rawId), salt: b64(salt), iv: b64(iv), ct: b64(ct), added: new Date().toISOString(), device: deviceName() };
    setHints([...hints().filter(h => h.cred !== entry.cred), { cred: entry.cred, user: userId, name: name || '', rp: rpId() }]);
    return entry;
  }
  // ask the device; returns { userId, sec } for the matching vault entry
  async function bioGet(vault) {
    const all = []; (vault.users || []).forEach(u => (u.bio || []).forEach(x => all.push({ u, x })));
    if (!all.length) throw new Error('No one has set up fingerprint or face sign-in yet');
    const mine = hints().filter(h => h.rp === rpId()), pick = mine.length ? all.filter(a => mine.some(h => h.cred === a.x.cred)) : all;
    const list = (pick.length ? pick : all);
    const byCred = {}; list.forEach(a => byCred[a.x.cred] = { first: unb64(a.x.salt) });
    const a = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: rpId(), userVerification: 'required', timeout: 60000,
      allowCredentials: list.map(a => ({ type: 'public-key', id: unb64url(a.x.cred) })), extensions: { prf: { evalByCredential: byCred } } } });
    if (!a) throw new Error('Cancelled');
    const id = b64url(a.rawId), hit = all.find(z => z.x.cred === id); if (!hit) throw new Error('That fingerprint sign-in has been removed. Sign in with your password.');
    const ext = a.getClientExtensionResults ? a.getClientExtensionResults() : {}, out = ext.prf && ext.prf.results && ext.prf.results.first;
    if (!out) throw new Error('This device didn’t return its secret. Sign in with your password.');
    let sec; try { sec = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(hit.x.iv) }, await prfKey(out, unb64(hit.x.salt)), unb64(hit.x.ct)))); }
    catch (e) { throw new Error('That fingerprint sign-in no longer works. Sign in with your password and set it up again.'); }
    return { user: hit.u, entry: hit.x, sec };
  }
  function deviceName() { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : 'This device'; }

  root.YCSecurity = { passwordProblem, passwordScore, meter, RULES_TEXT, newCode, cleanCode, bioSupported, bioAvailable, bioCreate, bioGet, hints, setHints, rpId };
})(this);
