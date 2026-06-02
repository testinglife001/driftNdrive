let automobileData = null;

// Add dynamic URL input fields
document.getElementById('addUrlBtn').addEventListener('click', () => {
    const container = document.getElementById('urlContainer');
    const newRow = document.createElement('div');
    newRow.className = 'input-row';
    newRow.innerHTML = `<input type="text" class="group-url" placeholder="https://facebook.com/groups/...">`;
    container.appendChild(newRow);
});

// Fetch automobile details from Django
document.getElementById('fetchBtn').addEventListener('click', async () => {
    const id = document.getElementById('autoId').value;
    const status = document.getElementById('status');
    if (!id) return alert("Enter ID");

    try {
        status.innerText = "Fetching...";
        const response = await fetch(`http://localhost:8000/api/automobile/${id}/automation-data/?mode=group_post`);
        const data = await response.json();
        
        automobileData = data.payload;
        document.getElementById('preview').style.display = 'block';
        document.getElementById('preview').innerText = `Ready: ${data.automobile.title}`;
        document.getElementById('postBtn').disabled = false;
        status.innerText = "Data loaded successfully.";
    } catch (err) {
        status.innerText = "Error fetching data.";
        console.error(err);
    }
});

// Trigger the background posting process
document.getElementById('postBtn').addEventListener('click', () => {
    const urls = Array.from(document.querySelectorAll('.group-url'))
                      .map(input => input.value)
                      .filter(url => url.includes('facebook.com'));

    if (urls.length === 0) return alert("Enter valid Group URLs");

    chrome.runtime.sendMessage({
        action: "START_POSTING",
        urls: urls,
        data: automobileData
    });
    
    document.getElementById('status').innerText = "Posting initiated in new tabs...";
});