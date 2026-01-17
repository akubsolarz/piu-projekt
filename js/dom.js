export const $ = (sel) => document.querySelector(sel);

export function setStatus(el, msg, ok = true) {
  el.textContent = msg;
  el.style.color = ok ? "#064e3a" : "#961414";
}

export function safeTrim(s) {
  return String(s ?? "").trim();
}