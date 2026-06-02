export function randomDelay(min = 800, max = 2000) {

    return new Promise(resolve => {

        const delay = Math.floor(
            Math.random() * (max - min + 1) + min
        );

        setTimeout(resolve, delay);
    });
}

export async function humanType(element, text) {

    element.focus();

    for (let char of text) {

        element.value += char;

        element.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        await randomDelay(40, 120);
    }
}