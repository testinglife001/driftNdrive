const groupId = "1494416699026734";
const permalinkRe = new RegExp(
    `"permalink_url":"(https:\\\\/\\\\/www\\\\.facebook\\\\.com\\\\/groups\\\\/${groupId}\\\\/posts\\\\/[^"]+)"`,
    "g"
);

const text = '"permalink_url":"https:\\/\\/www.facebook.com\\/groups\\/1494416699026734\\/posts\\/1497316248736779\\/"';
console.log("Regex:", permalinkRe);
console.log("Match:", text.match(permalinkRe));

const permalinkRe2 = new RegExp(
    `"permalink_url":"(https:\\/\\/www\\.facebook\\.com\\/groups\\/${groupId}\\/posts\\/[^"]+)"`,
    "g"
);
console.log("Regex 2:", permalinkRe2);
console.log("Match 2:", text.match(permalinkRe2));

const permalinkRe3 = new RegExp(
    `"permalink_url":"(https[:\\\\/]+www\\.facebook\\.com[:\\\\/]+groups[:\\\\/]+${groupId}[:\\\\/]+posts[:\\\\/]+[^"]+)"`,
    "g"
);
console.log("Regex 3:", permalinkRe3);
console.log("Match 3:", text.match(permalinkRe3));
