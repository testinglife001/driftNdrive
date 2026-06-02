// popup.js - UI Logic and API Integration
const API_BASE = "http://your-django-api-url.com/api/automobiles/";

document.getElementById('add-url').addEventListener('click', () => {
    const container = document.getElementById('url-container');
    const input = document.createElement('div');
    input.className = 'group-input';
    input.innerHTML = `<input type="text" class="fb-url" placeholder="https://facebook.com/groups/...">`;
    container.appendChild(input);
});

document.getElementById('fetch-data').addEventListener('click', async () => {
    const carId = document.getElementById('car-id').value;
    const detailsDiv = document.getElementById('car-details');
    
    try {
        const response = await fetch(`${API_BASE}${carId}/`);
        const data = await response.json();
        // Store car data in local storage for content script access
        chrome.storage.local.set({ activeListing: data });
        detailsDiv.innerText = `Ready: ${data.make} ${data.model} - $${data.price}`;
    } catch (err) {
        detailsDiv.innerText = "Error fetching data. Check ID/API.";
    }
});

document.getElementById('start-post').addEventListener('click', () => {
    const urls = Array.from(document.querySelectorAll('.fb-url'))
                      .map(input => input.value)
                      .filter(url => url.includes('facebook.com'));
    
    if (urls.length === 0) return alert("Please enter at least one valid group URL.");

    chrome.runtime.sendMessage({ action: "START_POSTING", urls });
});