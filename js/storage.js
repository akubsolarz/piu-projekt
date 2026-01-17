const KEYS = {
  users: "travel_users_v1",
  session: "travel_session_v1",
};
//ładowanie użytkowników z localstorage
export function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem(KEYS.users)) ?? {};
  } catch {
    return {};
  }
}
//zapisuje użytkowników w localstorage
export function saveUsers(users) {
  localStorage.setItem(KEYS.users, JSON.stringify(users));
}
//sprawdza czy ktoś jest zalogowany
export function getSessionEmail() {
  try {
    return JSON.parse(localStorage.getItem(KEYS.session))?.email ?? null;
  } catch {
    return null;
  }
}
//zapisuje informacje o zalogowaniu użytkownika
export function setSessionEmail(email) {
  localStorage.setItem(KEYS.session, JSON.stringify({ email }));
}
//usuwa informacje o zalogowaniu użytkownika
export function clearSession() {
  localStorage.removeItem(KEYS.session);
}
//zwraca aktualnie zalogowanego użytkownika
export function getCurrentUser() {
  const email = getSessionEmail();
  if (!email) return null;
  const users = loadUsers();
  return users[email] ? { email, ...users[email] } : null;
}

//Favorites
function norm(city) {
  return String(city ?? "").trim().toLowerCase();
}
//pilnuje bay ulubione były tablicą 
function ensureFavArray(u) {
  if (!u.favorites) u.favorites = [];
  if (!Array.isArray(u.favorites)) u.favorites = [];
}
//pobiera listę ulubionych miast użytkownika
export function getFavorites(email) {
  const users = loadUsers();
  const u = users[email];
  if (!u) return [];
  ensureFavArray(u);
  return u.favorites;
}
//zapisuje nową listę miast użytkownika
export function setFavorites(email, favorites) {
  const users = loadUsers();
  if (!users[email]) return;
  users[email].favorites = favorites;
  saveUsers(users);
}
//dodaje miasto do ulubionych
export function addFavorite(email, city) {
  const c = String(city ?? "").trim();
  if (!c) return { ok: false, msg: "Wpisz nazwę miasta." };

  const favs = getFavorites(email);
  const key = norm(c);

  if (favs.some((x) => norm(x) === key)) {
    return { ok: false, msg: "To miasto już jest w ulubionych." };
  }

  const next = [...favs, c].sort((a, b) => a.localeCompare(b, "pl"));
  setFavorites(email, next);
  return { ok: true, msg: "Dodano do ulubionych" };
}
//usuwa miasto z ulubionych
export function removeFavorite(email, city) {
  const favs = getFavorites(email);
  const key = norm(city);
  setFavorites(email, favs.filter((x) => norm(x) !== key));
}
