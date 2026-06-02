import assert from "node:assert/strict";
import {
  canPublishFromPost,
  canQueueRetryOrPublish,
  validateBulkTransition,
} from "../src/pages/social/guardrails.js";

const checks = [];

checks.push(() => {
  const posts = [{ id: 1, status: "draft" }, { id: 2, status: "draft" }];
  const { targets, invalid } = validateBulkTransition(posts, "draft", "approved");
  assert.equal(targets.length, 2);
  assert.equal(invalid.length, 2);
});

checks.push(() => {
  const posts = [{ id: 1, status: "processing", publish_lock_token: "abc" }];
  const { locked } = validateBulkTransition(posts, "processing", "published");
  assert.equal(locked.length, 1);
});

checks.push(() => {
  assert.equal(canPublishFromPost({ status: "approved" }).allowed, true);
  assert.equal(canPublishFromPost({ status: "scheduled" }).allowed, true);
  assert.equal(canPublishFromPost({ status: "draft" }).allowed, false);
});

checks.push(() => {
  assert.equal(canQueueRetryOrPublish({ status: "failed" }).allowed, true);
  assert.equal(canQueueRetryOrPublish({ status: "approved" }).allowed, true);
  assert.equal(canQueueRetryOrPublish({ status: "draft" }).allowed, false);
});

checks.forEach((fn) => fn());
console.log(`Guardrail checks passed: ${checks.length}`);

