// ═══════════════════════════════════════════════════════════
// leaderboard.js  —  Spark Invite Leaderboard
// NO CLOUD FUNCTIONS NEEDED — runs entirely on free Spark plan
//
// SETUP:
//  1. Replace firebaseConfig with yours (Firebase Console →
//     Project Settings → Your Apps)
//  2. Replace CHAT_ID with your Telegram group chat ID
//     (found in Combot dashboard URL)
//  3. Replace COMBOT_API_KEY with your Combot API key
//     (combot.org → account settings → API)
//  4. Add to index.html at bottom of <body>:
//       <script type="module" src="/js/leaderboard.js"></script>
// ═══════════════════════════════════════════════════════════

import { initializeApp }             from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection,
         doc, setDoc, updateDoc,
         onSnapshot, query, orderBy,
         serverTimestamp, getDoc }   from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ── ❶ YOUR FIREBASE CONFIG ───────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyCIACQDNrnToxsLULoUmbhIGq7LgDyuzjM",
  authDomain:        "spark-leaderboard.firebaseapp.com",
  projectId:         "spark-leaderboard",
  storageBucket:     "spark-leaderboard.firebasestorage.app",
  messagingSenderId: "544979859695",
  appId:             "1:544979859695:web:2eeb618a6f9c57231ac31a"
};

// ── ❷ YOUR TELEGRAM CHAT ID ──────────────────────────────
// Found in Combot dashboard URL: combot.org/chat/-1001234567890
const CHAT_ID = "-1003919479785";

// ── ❸ YOUR COMBOT API KEY ────────────────────────────────
// Found at combot.org → top-right menu → API
const COMBOT_API_KEY = "ee948aea-77d6-4049-85c4-1f92eccec599";

// How often to refresh counts while the page is open (ms)
const POLL_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes

// ─────────────────────────────────────────────────────────
const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ── DOM refs ──────────────────────────────────────────────
const form       = document.getElementById('lbForm');
const usernameEl = document.getElementById('lbUsername');
const linkEl     = document.getElementById('lbInviteLink');
const submitBtn  = document.getElementById('lbSubmitBtn');
const submitText = document.getElementById('lbSubmitText');
const formMsg    = document.getElementById('lbFormMsg');
const tableBody  = document.getElementById('lbTableBody');
const podiumEl   = document.getElementById('lbPodium');
const updateTime = document.getElementById('lbUpdateTime');

// ── Helpers ───────────────────────────────────────────────
function extractLinkCode(raw) {
  const clean = raw.trim().replace(/^https?:\/\//, '').replace(/^t\.me\//, '');
  if (clean.startsWith('joinchat/')) return clean.replace('joinchat/', '');
  return clean;
}

function sanitizeUsername(u) {
  return u.trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
}

function showMsg(text, type) {
  formMsg.textContent = text;
  formMsg.className   = `lb-form-msg ${type}`;
}

function avatarInitial(username) {
  return username ? username[0].toUpperCase() : '?';
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function timeNow() {
  const now = new Date();
  return `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
}

// ── Fetch invite count from Combot ────────────────────────
async function fetchInviteCount(linkCode) {
  try {
    const url = `https://api.combot.org/v5/getInviteLinkDetails`
      + `?api_key=${COMBOT_API_KEY}`
      + `&chat_id=${CHAT_ID}`
      + `&link_code=${encodeURIComponent(linkCode)}`
      + `&limit=1`;

    const res  = await fetch(url);
    const data = await res.json();

    if (!data.ok) {
      console.warn(`Combot API error for ${linkCode}:`, data.description);
      return null;
    }

    return data.total ?? (data.joins ? data.joins.length : 0);
  } catch (err) {
    console.error('Combot fetch error:', err);
    return null;
  }
}

// ── Sync all users' counts from Combot → Firestore ───────
async function syncAllCounts() {
  updateTime.textContent = 'Updating…';

  const snapshot = await new Promise((resolve) => {
    const q = query(collection(db, 'leaderboard'), orderBy('inviteCount', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      unsub();
      resolve(snap);
    });
  });

  if (snapshot.empty) {
    updateTime.textContent = `Updated ${timeNow()}`;
    return;
  }

  const users = snapshot.docs.map(d => ({ docId: d.id, ...d.data() }));

  await Promise.all(users.map(async (user) => {
    if (!user.linkCode) return;

    const count = await fetchInviteCount(user.linkCode);
    if (count === null) return;

    if (count !== user.inviteCount) {
      try {
        await updateDoc(doc(db, 'leaderboard', user.docId), {
          inviteCount: count,
          lastUpdated: serverTimestamp()
        });
      } catch (err) {
        console.error(`Failed to update ${user.username}:`, err);
      }
    }
  }));

  updateTime.textContent = `Updated ${timeNow()}`;
}

// ── Register form ─────────────────────────────────────────
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = sanitizeUsername(usernameEl.value);
  const rawLink  = linkEl.value.trim();
  const linkCode = extractLinkCode(rawLink);

  if (!username || username.length < 3) {
    return showMsg('Please enter a valid Telegram username (min 3 chars).', 'error');
  }
  if (!linkCode) {
    return showMsg('Please enter a valid Combot invite link.', 'error');
  }

  submitBtn.disabled     = true;
  submitText.textContent = 'Registering…';
  showMsg('', '');

  try {
    const docRef   = doc(db, 'leaderboard', username);
    const existing = await getDoc(docRef);

    if (existing.exists()) {
      showMsg(`@${username} is already registered! Your invites are being tracked.`, 'success');
      return;
    }

    // Fetch their current count right away so they appear immediately
    const initialCount = await fetchInviteCount(linkCode) ?? 0;

    await setDoc(docRef, {
      username,
      linkCode,
      inviteCount:  initialCount,
      registeredAt: serverTimestamp(),
      lastUpdated:  serverTimestamp(),
      chatId:       CHAT_ID
    });

    showMsg(`✅ @${username} registered with ${initialCount} invite${initialCount !== 1 ? 's' : ''}! You're on the board.`, 'success');
    form.reset();

  } catch (err) {
    console.error('Registration error:', err);
    showMsg('Something went wrong. Please try again.', 'error');
  } finally {
    submitBtn.disabled     = false;
    submitText.textContent = 'Join the Race';
  }
});

// ── Render podium (top 3) ─────────────────────────────────
function renderPodium(users) {
  if (!users.length) { podiumEl.innerHTML = ''; return; }

  const ordered = [users[1], users[0], users[2]].filter(Boolean);
  const crowns  = { 1: '👑', 2: '🥈', 3: '🥉' };

  podiumEl.innerHTML = ordered.map((u, i) => {
    const rank = users[1] ? [2, 1, 3][i] : i + 1;
    return `
      <div class="lb-podium-card rank-${rank}">
        <div class="lb-podium-rank-badge">${rank}</div>
        ${rank === 1 ? `<div class="lb-podium-crown">${crowns[1]}</div>` : ''}
        <div class="lb-podium-avatar">${avatarInitial(u.username)}</div>
        <div class="lb-podium-name">@${u.username}</div>
        <div class="lb-podium-count">${u.inviteCount}</div>
        <div class="lb-podium-count-label">invites</div>
      </div>
    `;
  }).join('');
}

// ── Render full table ─────────────────────────────────────
function renderTable(users) {
  if (!users.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="4">
          <div class="lb-empty">
            No entries yet. Be the first to register and start inviting! 🚀
          </div>
        </td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = users.map((u, i) => {
    const rank      = i + 1;
    const isTop3    = rank <= 3 ? 'top3' : '';
    const rankLabel = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
    return `
      <tr>
        <td class="lb-rank-cell ${isTop3}">${rankLabel}</td>
        <td>
          <div class="lb-user-cell">
            <div class="lb-user-avatar">${avatarInitial(u.username)}</div>
            <span class="lb-username">@${u.username}</span>
          </div>
        </td>
        <td class="lb-invite-count">${u.inviteCount}</td>
        <td class="lb-join-date">${formatDate(u.registeredAt)}</td>
      </tr>
    `;
  }).join('');
}

// ── Real-time listener (Firestore → UI) ───────────────────
const q = query(
  collection(db, 'leaderboard'),
  orderBy('inviteCount', 'desc')
);

onSnapshot(q, (snapshot) => {
  const users = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  renderPodium(users);
  renderTable(users);
}, (err) => {
  console.error('Leaderboard listener error:', err);
  tableBody.innerHTML = `
    <tr><td colspan="4" style="text-align:center;padding:32px;color:#e05a5a;">
      Failed to load leaderboard. Please refresh.
    </td></tr>`;
});

// ── Poll Combot on load + every 2 minutes ─────────────────
// Small delay on first load so Firestore listener is ready
setTimeout(() => {
  syncAllCounts();
  setInterval(syncAllCounts, POLL_INTERVAL_MS);
}, 2000);
