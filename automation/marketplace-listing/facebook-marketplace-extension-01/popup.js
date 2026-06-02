// popup.js — drives popup.html

const DJANGO_BASE = "http://localhost:8000/api";

async function loadListings() {
  const token = (await chrome.storage.local.get('authToken')).authToken;
  if (!token) { showLogin(); return; }

  const res = await fetch(`${DJANGO_BASE}/listings/?status=active`, {
    headers: { 'Authorization': `Token ${token}` }
  });
  const data = await res.json();
  renderListings(data.results);
}

function renderListings(listings) {
  const list = document.getElementById('listing-list');
  list.innerHTML = listings.map(l => `
    <div class="listing-row" data-id="${l.id}">
      <img src="${l.thumbnail}" width="48" height="48">
      <div class="listing-info">
        <strong>${l.title}</strong>
        <span>৳ ${l.price.toLocaleString()}</span>
      </div>
      <button class="post-btn" data-id="${l.id}">Post ↗</button>
    </div>
  `).join('');

  list.querySelectorAll('.post-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      // Rate limit gate: last post must be >= 30 min ago
      const { lastPosted } = await chrome.storage.local.get('lastPosted');
      if (lastPosted && Date.now() - lastPosted < 30 * 60 * 1000) {
        alert("Wait 30 min between posts to stay within FB limits.");
        return;
      }
      const token = (await chrome.storage.local.get('authToken')).authToken;
      chrome.runtime.sendMessage({
        action: 'POST_LISTING',
        listingId: btn.dataset.id,
        authToken: token
      });
      await chrome.storage.local.set({ lastPosted: Date.now() });
    });
  });
}

document.addEventListener('DOMContentLoaded', loadListings);