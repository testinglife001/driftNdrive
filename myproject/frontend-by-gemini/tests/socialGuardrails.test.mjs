import test from "node:test";
import assert from "node:assert/strict";
import {
  canPublishFromPost,
  canQueueRetryOrPublish,
  validateBulkTransition,
} from "../src/pages/social/guardrails.js";

test("validateBulkTransition blocks illegal status moves", () => {
  const posts = [
    { id: 1, status: "draft" },
    { id: 2, status: "draft" },
  ];
  const { targets, invalid, locked } = validateBulkTransition(posts, "draft", "approved");
  assert.equal(targets.length, 2);
  assert.equal(invalid.length, 2);
  assert.equal(locked.length, 0);
});

test("validateBulkTransition detects processing lock", () => {
  const posts = [
    { id: 1, status: "processing", publish_lock_token: "abc" },
  ];
  const { locked } = validateBulkTransition(posts, "processing", "published");
  assert.equal(locked.length, 1);
});

test("canPublishFromPost allows only approved/scheduled and rejects lock", () => {
  assert.equal(canPublishFromPost({ status: "approved" }).allowed, true);
  assert.equal(canPublishFromPost({ status: "scheduled" }).allowed, true);
  assert.equal(canPublishFromPost({ status: "draft" }).allowed, false);
  assert.equal(
    canPublishFromPost({ status: "processing", publish_lock_token: "x" }).reason,
    "Post is already processing.",
  );
});

test("canQueueRetryOrPublish enforces eligibility set", () => {
  assert.equal(canQueueRetryOrPublish({ status: "failed" }).allowed, true);
  assert.equal(canQueueRetryOrPublish({ status: "approved" }).allowed, true);
  assert.equal(canQueueRetryOrPublish({ status: "draft" }).allowed, false);
});

