// browser-extension-prospector/content.js
console.log("%c[Prospector] Starting initialization...", "color: #00ff00; font-weight: bold; font-size: 14px;");

const BUY_KEYWORDS = [
  "need", "needed", "looking", "want", "buy", "urgent", "urgently", "required",
  "price", "budget", "purchase", "searching", "seller", "sellers", "lagbe", "chai", "kinbo", "nibo",
  "dorkar", "kintu", "khujchi", "fixed", "limited", "contact"
];

const CAR_MODELS = [
  "toyota", "honda", "axio", "fielder", "prado", "premio", "aqua", "corolla", "allion",
  "car", "vehicle", "suv", "sedan", "hybrid", "gari", "gaari", "mitsubishi", "nissan"
];

const sentPosts = new Set(); // Local deduplication

function hasBuyerIntent(text) {
  const lower = (text || "").toLowerCase();
  
  // Basic sanity check to avoid obvious ads/news
  if (lower.includes("facebook") && lower.split("facebook").length > 5) return false;
  
  const hasBuy = BUY_KEYWORDS.some((k) => lower.includes(k));
  const hasCar = CAR_MODELS.some((m) => lower.includes(m));
  
  // Specific phrases that strongly indicate intent
  const phrases = [
      "want to buy", "looking for", "need a", "need an", "required car", "urgent car"
  ];
  const hasPhrase = phrases.some(p => lower.includes(p));
  
  return (hasBuy && hasCar) || (hasPhrase && hasCar);
}

function sendToBackend(rawText, postUrl) {
    if (sentPosts.has(postUrl)) return;
    sentPosts.add(postUrl);

    console.log("%c[Prospector] Sending lead to backend:", "color: #00acee", postUrl);
    // Use 127.0.0.1 for local backend
    fetch("http://127.0.0.1:8000/api/prospects/ingest/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
            raw_text: rawText, 
            post_url: postUrl, 
            group_name: window.location.href 
        }),
    })
    .then(async (res) => {
        const text = await res.text();
        try {
            const data = JSON.parse(text);
            if (res.ok) {
                console.log("%c[Prospector] Lead Sent Successfully:", "color: #00ff00", data);
            } else {
                console.error("[Prospector] Backend Response (HTTP " + res.status + "):", JSON.stringify(data));
            }
        } catch (e) {
            console.error("[Prospector] Backend Error: Received non-JSON response (HTTP " + res.status + "):", text.substring(0, 200));
        }
    })
    .catch(err => console.error("[Prospector] Network/CORS Error: Failed to fetch (is backend running?):", err));
}

function processAllPosts() {
    const selectors = [
        'div[role="article"]', 
        'div[data-testid="post_container"]',
        'div[data-ad-preview="message"]',
        'div[aria-posinset]',
        'div.x1y1z121',
        'div[class*="x1y1z121"]',
        'div[data-testid="fbfeed_story"]'
    ];
    
    const posts = Array.from(document.querySelectorAll(selectors.join(',')));
    
    posts.forEach(post => {
        try {
            if (!post) return;
            
            // Defensively get text
            const bodyTextNode = post.querySelector('div[dir="auto"], div[style*="text-align"]');
            const text = (bodyTextNode ? bodyTextNode.innerText : post.innerText) || "";
            
            if (!text || text.length < 15) return;

            if (hasBuyerIntent(text)) {
                // Ensure we have a URL to deduplicate against
                let url = (link && link.href) ? (link.href.startsWith("http") ? link.href : window.location.origin + link.href) : null;
                
                // If permalink is missing, create a stable hash based on content + group context
                if (!url) {
                    const textHash = btoa(unescape(encodeURIComponent(text.trim()))).slice(0, 32).replace(/[^a-zA-Z0-9]/g, "");
                    url = window.location.href.split('?')[0].split('#')[0] + "?post_id=" + textHash;
                }

                // Deduplicate ONLY if we successfully generated a URL
                if (url && !sentPosts.has(url)) {
                    console.log("%c[Prospector] 🔥 Detected Buyer Intent Post:", "color: #ff9900; font-weight: bold;");
                    console.log(text.slice(0, 150) + "...");
                    sendToBackend(text, url);
                }
            }
        } catch (e) {
            console.error("[Prospector] Error processing post node:", e);
        }
    });
}

// 1. Mutation Observer for real-time detection
const observer = new MutationObserver((mutations) => {
    processAllPosts();
});

observer.observe(document.body, { childList: true, subtree: true });

// 2. Periodic scan to catch anything missed by Observer
setInterval(processAllPosts, 3000);

// Initial scan
processAllPosts();

console.log("%c[Prospector] Active and Aggressively observing Facebook...", "color: #00ff00; font-weight: bold; font-size: 14px;");
