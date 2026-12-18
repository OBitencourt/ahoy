/** @param {string} value */
export function foldSearch(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** @param {{title: string, description: string, category: string, city: string}} item */
export function catalogSearchText({ title, description, category, city }) {
  return foldSearch([title, description, category, city].join(" "));
}
