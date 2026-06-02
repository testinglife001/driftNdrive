// utils/rate-limiter.js

class ActionRateLimiter {
  constructor(config = {}) {
    this.minIntervalMs = config.minIntervalMs || 3000;
    this.maxDailyActions = config.maxDailyActions || 25;
    this.actions = [];
    this.loadState();
  }

  async loadState() {
    const result = await chrome.storage.local.get("rateLimiterActions");
    if (result.rateLimiterActions) {
      this.actions = result.rateLimiterActions;
    }
  }

  async saveState() {
    await chrome.storage.local.set({
      rateLimiterActions: this.actions,
    });
  }

  canPerformAction() {
    const now = Date.now();
    const todayStart = new Date().setHours(0, 0, 0, 0);

    // Clean old actions
    this.actions = this.actions.filter((t) => t > todayStart);

    // Check daily limit
    if (this.actions.length >= this.maxDailyActions) {
      return {
        allowed: false,
        reason: "daily_limit",
        message: `Daily limit of ${this.maxDailyActions} listings reached. Try again tomorrow.`,
      };
    }

    // Check minimum interval
    const lastAction = this.actions[this.actions.length - 1];
    if (lastAction && now - lastAction < this.minIntervalMs) {
      const waitMs = this.minIntervalMs - (now - lastAction);
      return {
        allowed: false,
        reason: "interval",
        message: `Please wait ${Math.ceil(waitMs / 1000)} seconds before next action.`,
        waitMs,
      };
    }

    return { allowed: true };
  }

  async recordAction() {
    this.actions.push(Date.now());
    await this.saveState();
  }

  getStats() {
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const todayActions = this.actions.filter((t) => t > todayStart);
    return {
      actionsToday: todayActions.length,
      remainingToday: this.maxDailyActions - todayActions.length,
      lastAction: todayActions.length
        ? new Date(todayActions[todayActions.length - 1])
        : null,
    };
  }
}

// Expose to content script scope
window.ActionRateLimiter = ActionRateLimiter;