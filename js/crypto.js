//rejestr
export function randomSalt(len = 16) {
  const bytes = new Uint8Array(len);
  //tabela 0-255 
  crypto.getRandomValues(bytes);
  //zmienna z przeglądarki 
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  //dla karzdego b zmienia liczbę na zapis szyfrowany (0-ff)
}

export async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  //zmiana z stringa na liczby na bajty
  const hash = await crypto.subtle.digest("SHA-256", enc);

  const arr = Array.from(new Uint8Array(hash));
  //zmiana unit8 na array
  return arr.map((b) => b.toString(16).padStart(2, "0")).join("");

}