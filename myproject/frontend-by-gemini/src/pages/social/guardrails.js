export const ALLOWED_TRANSITIONS = {
  draft: new Set(["draft", "review"]),
  review: new Set(["review", "approved", "draft"]),
  approved: new Set(["approved", "scheduled", "published"]),
  scheduled: new Set(["scheduled", "published"]),
  processing: new Set(["processing", "published", "failed"]),
  failed: new Set(["failed", "draft", "review"]),
  published: new Set(["published"]),
};

export function validateBulkTransition(posts, fromStatus, toStatus) {
  const targets = (posts || []).filter((post) => post.status === fromStatus);
  const invalid = targets.filter((post) => !ALLOWED_TRANSITIONS[post.status]?.has(toStatus));
  const locked = targets.filter((post) => post.status === "processing" && !!post.publish_lock_token);
  return { targets, invalid, locked };
}

export function canPublishFromPost(post) {
  if (!post) return { allowed: false, reason: "Post not found." };
  if (post.status === "processing" && post.publish_lock_token) {
    return { allowed: false, reason: "Post is already processing." };
  }
  if (!["approved", "scheduled"].includes(post.status)) {
    return { allowed: false, reason: "Only approved or scheduled posts can be published." };
  }
  return { allowed: true, reason: "" };
}

export function canQueueRetryOrPublish(post) {
  if (!post) return { allowed: false, reason: "Post not found." };
  if (post.status === "processing" && post.publish_lock_token) {
    return { allowed: false, reason: "Post is already processing." };
  }
  if (!["failed", "scheduled", "approved"].includes(post.status)) {
    return { allowed: false, reason: "Post is not eligible for retry/publish." };
  }
  return { allowed: true, reason: "" };
}

