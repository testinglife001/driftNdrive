function sleep(ms) {

    return new Promise(
      resolve => setTimeout(resolve, ms)
    );
}

function log(message) {

    console.log(
      "[Publisher]",
      message
    );
}

function safeJsonParse(text) {

    try {

        return JSON.parse(text);

    } catch {

        return null;
    }
}