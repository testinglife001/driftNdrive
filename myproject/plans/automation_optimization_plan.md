# Optimization Plan: Facebook & Marketplace Automation

## 1. Problem Analysis
The current automation system is fragile due to:
- **Direct DOM Interaction:** Reliance on hardcoded selectors that break with Facebook's frequent UI updates.
- **Typing Latency:** The "typing" simulation is too slow and unreliable for large text blocks, causing React state mismatch.
- **Marketplace Complexity:** Form filling for vehicles (dropdowns, image uploads) requires robust state management and precise handling of dynamic React elements.
- **Feedback Loop:** Lack of a centralized queue management and structured feedback between the browser and Django.

## 2. Proposed Solution
- **Shift to "Message-Driven" Automation:** Use a cleaner communication protocol between the browser extension and Django, leveraging `chrome.storage` as a bridge.
- **Robust DOM Piercing:** Adopt an "Attribute-based" selection strategy using ARIA labels and data-test-IDs that are more stable than CSS classes.
- **State-Driven Workflow:** Implement a robust state machine in `content.js` to handle retry logic, human-like delay management, and verification.
- **Efficient Django API:** Introduce asynchronous queues and precise callback validation to track listing status.

## 3. Implementation Plan
### Phase 1: Browser Extension (UI & Logic)
- **`manifest.json`:** Update to V3 with defined service worker permissions.
- **`background.js`:** Orchestrator to manage messaging between Django and content scripts.
- **`content.js`:** Modularized content script with:
    - **`FacebookPoster`:** Robust class for post automation.
    - **`MarketplacePoster`:** Dedicated class for vehicle forms.
- **`popup.html/js`:** User interface for triggering manual overrides and checking status.

### Phase 2: Django Backend
- **`models.py`:** Refine `MarketplaceListing` and `Automobile` models to handle status, error logs, and audit trails.
- **`serializers.py`:** Ensure data is sanitized and efficiently delivered to the browser.
- **`views.py`:** Create API endpoints for:
    - Listing status retrieval.
    - Automation task triggering.
    - Callback validation from the extension.

## 4. Verification & Testing
- **Unit Testing:** Validate serializer data mapping.
- **Integration Testing:** Test the browser-extension to Django communication loop.
- **Smoke Testing:** Perform manual triggered automation for 1 listing and 1 group post.
