document.getElementById('startBtn').addEventListener('click', () => {
    const autoId = document.getElementById('autoId').value;
    const urls = document.getElementById('groupUrls').value.split('\n').filter(url => url.trim() !== '');
    const statusDiv = document.getElementById('status');

    if (!autoId || urls.length === 0) {
        statusDiv.innerText = "Please provide ID and at least one URL.";
        return;
    }

    statusDiv.innerText = "Starting batch...";
    chrome.runtime.sendMessage({
        action: "start_batch_posting",
        autoId: autoId,
        groups: urls
    });
});

chrome.runtime.onMessage.addListener((request) => {
    if (request.type === "STATUS") {
        document.getElementById('status').innerText = request.message;
    }
});