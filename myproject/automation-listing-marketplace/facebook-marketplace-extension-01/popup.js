const startBtn = document.getElementById("startBtn");
const status = document.getElementById("status");

startBtn.addEventListener("click", async () => {

    const automobileId = document.getElementById("autoId").value;

    if (!automobileId) {
        alert("Enter automobile ID");
        return;
    }

    status.innerText = "Fetching automobile data...";

    try {

        const response = await fetch(
            `http://127.0.0.1:8000/api/automobile/${automobileId}/marketplace-extension-data/`
        );

        const automobile = await response.json();

        chrome.runtime.sendMessage({
            action: "START_AUTOMATION",
            automobile
        });

        status.innerText = "Automation started";

    } catch (err) {

        console.error(err);

        status.innerText = "Failed";
    }
});