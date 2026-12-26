/* ============================================================================
 * ChepieMove Vault — Two-Door Cryptographic Authentication & 4-Day Token Engine
 * - Uses Web Crypto API (PBKDF2-HMAC-SHA256, 250,000 iterations + HMAC-SHA256)
 * - Sequential Dual-Gate proof: Door 1 MUST succeed before Door 2 can derive master key
 * - Zero plaintext passcodes in source or storage
 * - Signed 4-day (96h) session token with automatic expiry & brute-force cooldown
 * ============================================================================ */
(function (global) {
  'use strict';

  const TOKEN_STORAGE_KEY = 'cm_vlt_session_v1';
  const GUARD_STORAGE_KEY = 'cm_vlt_guard_v1';
  const TOKEN_TTL_MS = 4 * 24 * 60 * 60 * 1000; // Strictly 4 days (96 hours)
  const DOOR1_EPHEMERAL_MS = 2 * 60 * 1000; // Door 1 unlock expires in 2 min if Door 2 isn't completed

  // Precomputed PBKDF2-HMAC-SHA256 (250,000 iterations) salts & double-hashed verifiers
  const AUTH_CFG = Object.freeze({
    iterations: 250000,
    salt1: 'mHdtzp46QGykIlv/2FbF0A==',
    v1: 'A+ANVOZy/1fdKxd6sZWjVtGxCBrsEtAafMPLIt9PC0I=',
    salt2: 'jnVsTpXUp+TRMLYXkkO65A==',
    v2: 'NzmXb7hWaGfzZ7URglzKNU4H+W8NdC3/iq6D2OhWqes=',
    keyCheck: '3kxj66GB7j1zFOd+FmkG0JXxXUTFrxr2sSsQw8g39rc=',
  });

  const subtle =
    (global.crypto && global.crypto.subtle) ||
    (typeof require !== 'undefined' ? require('crypto').webcrypto.subtle : null);
  const getRandomValues = (arr) => {
    if (global.crypto && global.crypto.getRandomValues) {
      return global.crypto.getRandomValues(arr);
    }
    if (typeof require !== 'undefined') {
      return require('crypto').webcrypto.getRandomValues(arr);
    }
    throw new Error('Secure Web Crypto API unavailable');
  };

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  // In-memory ephemeral state for sequential Door 1 -> Door 2 handshake
  let ephemeralDoor1Key = null;
  let ephemeralDoor1Exp = 0;

  // Fallback in-memory storage for headless tests if localStorage is absent
  const memStore = new Map();
  function storageGet(key) {
    try {
      if (global.localStorage) return global.localStorage.getItem(key);
    } catch (_) {}
    return memStore.has(key) ? memStore.get(key) : null;
  }
  function storageSet(key, val) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, val);
        return;
      }
    } catch (_) {}
    memStore.set(key, val);
  }
  function storageRemove(key) {
    try {
      if (global.localStorage) {
        global.localStorage.removeItem(key);
        return;
      }
    } catch (_) {}
    memStore.delete(key);
  }

  function b64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const bin = global.atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64Url(bytes) {
    let b64;
    if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(bytes).toString('base64');
    } else {
      let s = '';
      for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
      b64 = global.btoa(s);
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function b64UrlToBytes(str) {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    return b64ToBytes(padded);
  }

  function constantTimeEqual(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) {
      diff |= a[i] ^ b[i];
    }
    return diff === 0;
  }

  function concatBytes(...chunks) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }

  async function sha256(bytes) {
    const buf = await subtle.digest('SHA-256', bytes);
    return new Uint8Array(buf);
  }

  async function pbkdf2Derive(secretStr, saltB64, iterations) {
    const keyMaterial = await subtle.importKey(
      'raw',
      encoder.encode(String(secretStr || '').trim()),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const bits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: b64ToBytes(saltB64),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return new Uint8Array(bits);
  }

  async function hmacSign(keyBytes, messageStr) {
    const cryptoKey = await subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sig = await subtle.sign('HMAC', cryptoKey, encoder.encode(messageStr));
    return new Uint8Array(sig);
  }

  async function hmacVerify(keyBytes, messageStr, sigBytes) {
    const cryptoKey = await subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    return subtle.verify('HMAC', cryptoKey, sigBytes, encoder.encode(messageStr));
  }

  async function computeDeviceFingerprint() {
    const nav = global.navigator || {};
    const scr = global.screen || {};
    const raw = [
      nav.userAgent || 'ua',
      nav.language || 'en',
      String(nav.hardwareConcurrency || 0),
      String(scr.colorDepth || 24),
      global.location ? global.location.origin : 'local',
    ].join('|');
    const digest = await sha256(encoder.encode('cm-fp:' + raw));
    return bytesToB64Url(digest.slice(0, 12));
  }

  function getGuardState() {
    try {
      const raw = storageGet(GUARD_STORAGE_KEY);
      if (!raw) return { fails: 0, lockedUntil: 0 };
      const parsed = JSON.parse(raw);
      return {
        fails: Number(parsed.fails) || 0,
        lockedUntil: Number(parsed.lockedUntil) || 0,
      };
    } catch (_) {
      return { fails: 0, lockedUntil: 0 };
    }
  }

  function checkLockout(nowMs = Date.now()) {
    const st = getGuardState();
    if (st.lockedUntil > nowMs) {
      return {
        locked: true,
        retryAfterSec: Math.ceil((st.lockedUntil - nowMs) / 1000),
        fails: st.fails,
      };
    }
    return { locked: false, retryAfterSec: 0, fails: st.fails };
  }

  function recordFailure(nowMs = Date.now()) {
    const st = getGuardState();
    const fails = st.fails + 1;
    let lockedUntil = 0;
    if (fails >= 8) {
      lockedUntil = nowMs + 120 * 1000;
    } else if (fails >= 5) {
      lockedUntil = nowMs + 30 * 1000;
    }
    storageSet(GUARD_STORAGE_KEY, JSON.stringify({ fails, lockedUntil }));
    return {
      fails,
      locked: lockedUntil > nowMs,
      retryAfterSec: lockedUntil > nowMs ? Math.ceil((lockedUntil - nowMs) / 1000) : 0,
      remainingBeforeLock: fails < 5 ? 5 - fails : 0,
    };
  }

  function clearGuard() {
    storageRemove(GUARD_STORAGE_KEY);
  }

  function startGateSession() {
    ephemeralDoor1Key = null;
    ephemeralDoor1Exp = 0;
  }

  async function verifyDoor1(code, nowMs = Date.now()) {
    const lock = checkLockout(nowMs);
    if (lock.locked) {
      return { ok: false, locked: true, retryAfterSec: lock.retryAfterSec };
    }
    const clean = String(code || '').trim();
    if (!clean) {
      return { ok: false, error: 'Enter Gate 1 passcode' };
    }

    const dk1 = await pbkdf2Derive(clean, AUTH_CFG.salt1, AUTH_CFG.iterations);
    const v1 = await sha256(concatBytes(encoder.encode('door1-verify:'), dk1));
    const expected = b64ToBytes(AUTH_CFG.v1);

    if (!constantTimeEqual(v1, expected)) {
      ephemeralDoor1Key = null;
      ephemeralDoor1Exp = 0;
      const failInfo = recordFailure(nowMs);
      return {
        ok: false,
        locked: failInfo.locked,
        retryAfterSec: failInfo.retryAfterSec,
        remainingBeforeLock: failInfo.remainingBeforeLock,
      };
    }

    clearGuard();
    ephemeralDoor1Key = dk1;
    ephemeralDoor1Exp = nowMs + DOOR1_EPHEMERAL_MS;
    return { ok: true };
  }

  async function verifyDoor2(code, nowMs = Date.now()) {
    const lock = checkLockout(nowMs);
    if (lock.locked) {
      return { ok: false, locked: true, retryAfterSec: lock.retryAfterSec };
    }
    if (!ephemeralDoor1Key || nowMs > ephemeralDoor1Exp) {
      ephemeralDoor1Key = null;
      ephemeralDoor1Exp = 0;
      return { ok: false, needsDoor1: true };
    }
    const clean = String(code || '').trim();
    if (!clean) {
      return { ok: false, error: 'Enter Gate 2 passcode' };
    }

    const dk2 = await pbkdf2Derive(clean, AUTH_CFG.salt2, AUTH_CFG.iterations);
    const v2 = await sha256(concatBytes(encoder.encode('door2-verify:'), dk2));
    const expected2 = b64ToBytes(AUTH_CFG.v2);

    if (!constantTimeEqual(v2, expected2)) {
      const failInfo = recordFailure(nowMs);
      return {
        ok: false,
        locked: failInfo.locked,
        retryAfterSec: failInfo.retryAfterSec,
        remainingBeforeLock: failInfo.remainingBeforeLock,
      };
    }

    // Derive master vault key strictly from BOTH Door 1 and Door 2 derived keys
    const masterKey = await sha256(
      concatBytes(encoder.encode('chepiemove-vault-v1:'), ephemeralDoor1Key, dk2)
    );
    const check = await sha256(concatBytes(encoder.encode('vault-key-check:'), masterKey));
    if (!constantTimeEqual(check, b64ToBytes(AUTH_CFG.keyCheck))) {
      ephemeralDoor1Key = null;
      ephemeralDoor1Exp = 0;
      return { ok: false, needsDoor1: true };
    }

    // Clear ephemeral Door 1 key and failure guard
    ephemeralDoor1Key = null;
    ephemeralDoor1Exp = 0;
    clearGuard();

    // Mint signed 4-day session token
    const session = await mintSessionToken(masterKey, nowMs);
    return { ok: true, session };
  }

  async function mintSessionToken(masterKey, nowMs = Date.now()) {
    const nonce = new Uint8Array(12);
    getRandomValues(nonce);
    const fp = await computeDeviceFingerprint();

    const header = { alg: 'HS256', typ: 'CMVLT', v: 1 };
    const payload = {
      sub: 'owner',
      gates: [1, 2],
      iat: nowMs,
      exp: nowMs + TOKEN_TTL_MS,
      jti: bytesToB64Url(nonce),
      fp,
    };

    const headerB64 = bytesToB64Url(encoder.encode(JSON.stringify(header)));
    const payloadB64 = bytesToB64Url(encoder.encode(JSON.stringify(payload)));
    const signingInput = `${headerB64}.${payloadB64}`;
    const sigBytes = await hmacSign(masterKey, signingInput);
    const token = `${signingInput}.${bytesToB64Url(sigBytes)}`;

    const envelope = {
      token,
      k: bytesToB64Url(masterKey),
    };
    storageSet(TOKEN_STORAGE_KEY, JSON.stringify(envelope));
    return {
      token,
      iat: payload.iat,
      exp: payload.exp,
      remainingMs: payload.exp - nowMs,
    };
  }

  async function validateSession(nowMs = Date.now()) {
    const raw = storageGet(TOKEN_STORAGE_KEY);
    if (!raw) return { valid: false, reason: 'missing' };

    try {
      const envelope = JSON.parse(raw);
      if (!envelope || typeof envelope.token !== 'string' || typeof envelope.k !== 'string') {
        revokeSession();
        return { valid: false, reason: 'malformed' };
      }

      const masterKey = b64UrlToBytes(envelope.k);
      if (masterKey.length !== 32) {
        revokeSession();
        return { valid: false, reason: 'invalid-key' };
      }

      // 1) Verify masterKey genuinely proves BOTH Door 1 + Door 2 were solved
      const check = await sha256(concatBytes(encoder.encode('vault-key-check:'), masterKey));
      if (!constantTimeEqual(check, b64ToBytes(AUTH_CFG.keyCheck))) {
        revokeSession();
        return { valid: false, reason: 'invalid-key' };
      }

      // 2) Verify compact JWT-style structure and HMAC-SHA256 signature
      const parts = envelope.token.split('.');
      if (parts.length !== 3) {
        revokeSession();
        return { valid: false, reason: 'malformed-token' };
      }
      const [headerB64, payloadB64, sigB64] = parts;
      const signingInput = `${headerB64}.${payloadB64}`;
      const sigBytes = b64UrlToBytes(sigB64);

      const sigValid = await hmacVerify(masterKey, signingInput, sigBytes);
      if (!sigValid) {
        revokeSession();
        return { valid: false, reason: 'invalid-signature' };
      }

      // 3) Verify header, dual-gate claim, device binding, and strict 4-day TTL
      const header = JSON.parse(decoder.decode(b64UrlToBytes(headerB64)));
      const payload = JSON.parse(decoder.decode(b64UrlToBytes(payloadB64)));

      if (!header || header.alg !== 'HS256' || header.typ !== 'CMVLT' || header.v !== 1) {
        revokeSession();
        return { valid: false, reason: 'invalid-header' };
      }
      if (
        !payload ||
        !Array.isArray(payload.gates) ||
        payload.gates.length !== 2 ||
        payload.gates[0] !== 1 ||
        payload.gates[1] !== 2
      ) {
        revokeSession();
        return { valid: false, reason: 'incomplete-gates' };
      }
      if (
        typeof payload.iat !== 'number' ||
        typeof payload.exp !== 'number' ||
        payload.exp <= payload.iat ||
        payload.exp - payload.iat > TOKEN_TTL_MS
      ) {
        revokeSession();
        return { valid: false, reason: 'invalid-ttl' };
      }
      if (nowMs >= payload.exp) {
        revokeSession();
        return { valid: false, reason: 'expired' };
      }

      const fp = await computeDeviceFingerprint();
      if (payload.fp !== fp) {
        revokeSession();
        return { valid: false, reason: 'device-mismatch' };
      }

      return {
        valid: true,
        iat: payload.iat,
        exp: payload.exp,
        remainingMs: payload.exp - nowMs,
      };
    } catch (_) {
      revokeSession();
      return { valid: false, reason: 'corrupt' };
    }
  }

  function revokeSession() {
    storageRemove(TOKEN_STORAGE_KEY);
    ephemeralDoor1Key = null;
    ephemeralDoor1Exp = 0;
  }

  function formatRemaining(remainingMs) {
    const ms = Math.max(0, Number(remainingMs) || 0);
    const totalHours = Math.floor(ms / (60 * 60 * 1000));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days > 0) return `${days}d ${hours}h left`;
    const mins = Math.max(1, Math.floor(ms / (60 * 1000)));
    return hours > 0 ? `${hours}h left` : `${mins}m left`;
  }

  const ChepieVaultAuth = {
    TOKEN_TTL_MS,
    TOKEN_STORAGE_KEY,
    startGateSession,
    verifyDoor1,
    verifyDoor2,
    validateSession,
    revokeSession,
    checkLockout,
    formatRemaining,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ChepieVaultAuth;
  }
  global.ChepieVaultAuth = ChepieVaultAuth;
})(typeof window !== 'undefined' ? window : globalThis);
