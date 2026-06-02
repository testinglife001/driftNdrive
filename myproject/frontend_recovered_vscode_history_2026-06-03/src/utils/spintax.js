export const hasSpintax = (text) => {
  return text.includes("{") && text.includes("}") && text.includes("|");
};

const findMatchingBrace = (text, start) => {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === "{") depth += 1;
    if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
};

const splitOptions = (text) => {
  const options = [];
  let current = "";
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "{") {
      depth += 1;
      current += ch;
    } else if (ch === "}") {
      depth -= 1;
      current += ch;
    } else if (ch === "|" && depth === 0) {
      options.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  options.push(current);
  return options;
};

export const expandSpintax = (text) => {
  const start = text.indexOf("{");
  if (start === -1) return text;
  const end = findMatchingBrace(text, start);
  if (end === -1) return text;
  const inner = text.slice(start + 1, end);
  const options = splitOptions(inner);
  const pick = options[Math.floor(Math.random() * options.length)].trim();
  const replaced = text.slice(0, start) + pick + text.slice(end + 1);
  return expandSpintax(replaced);
};

export const generateVariationsLocal = (text, count = 5, maxAttempts = 200) => {
  if (!text) return [];
  const variations = [];
  const seen = new Set();
  let attempts = 0;
  while (variations.length < count && attempts < maxAttempts) {
    attempts += 1;
    const candidate = expandSpintax(text);
    if (!seen.has(candidate)) {
      seen.add(candidate);
      variations.push(candidate);
    }
  }
  return variations;
};
