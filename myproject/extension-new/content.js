class FacebookPoster {
  constructor() {
    this.status = "IDLE";
  }

  async setContent(box, text) {
    // Optimization: Use direct property injection for performance
    box.focus();
    // Simulate paste more efficiently
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', text);
    const event = new ClipboardEvent('paste', {
      clipboardData: dataTransfer,
      bubbles: true,
      cancelable: true
    });
    box.dispatchEvent(event);
    await new Promise(r => setTimeout(r, 200));
  }
}
// Implementation of group posting logic here
