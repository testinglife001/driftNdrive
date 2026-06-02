chrome.runtime.onMessage.addListener((msg) => {

    if (msg.action === "SHOW_POST_ASSISTANT") {
        showAssistant(msg.payload);
    }
});

function showAssistant(data) {

    const existing =
        document.getElementById("auto-assistant");

    if (existing) existing.remove();

    const auto = data.automobile;

    const panel = document.createElement("div");

    panel.id = "auto-assistant";

    panel.style.position = "fixed";
    panel.style.top = "20px";
    panel.style.right = "20px";
    panel.style.width = "400px";
    panel.style.height = "600px";
    panel.style.background = "#fff";
    panel.style.zIndex = "999999";
    panel.style.border = "1px solid #ccc";
    panel.style.padding = "15px";
    panel.style.overflow = "auto";

    panel.innerHTML = `
        <h3>${auto.title}</h3>

        <p>
            ${auto.description}
        </p>

        <button id="copy-post">
            Copy Listing Text
        </button>
    `;

    document.body.appendChild(panel);

    document
        .getElementById("copy-post")
        .onclick = async () => {

            await navigator.clipboard.writeText(
                auto.group_post_text ||
                auto.description
            );

            alert("Copied");
        };
}