import { $, setStatus, safeTrim } from "./dom.js";
import { randomSalt, sha256Hex } from "./crypto.js";
import {
  loadUsers,
  saveUsers,
  getCurrentUser,
  setSessionEmail,
  clearSession,
  getFavorites,
  addFavorite,
  removeFavorite,
} from "./storage.js";
import {
  fetchWeatherNow,
  fetchForecastForDateXHR,
  fetchPopToday,
  fmtWeatherCode,
} from "./weather.js";
// "-"
function formatMaybe(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return "-";
  return String(v);
}
//zrównywanie nazw miast 
function normalizeCityKey(city) {
  return safeTrim(city).toLowerCase();
}

//dodanie z ulubionych
function fillCompareNext(city) {
  const ids = ["#cmp1", "#cmp2", "#cmp3", "#cmp4"];
  //wyszukiwanie wolnego pola
  for (const id of ids) {
    const el = $(id);
    if (!safeTrim(el.value)) {
      el.value = city;
      location.hash = "#porownanie";
      return;
    }
  }
  //podmiana ostatniej zmiennej
  $("#cmp4").value = city;
  location.hash = "#porownanie";
}
//wyświetlanie listy ulubionych
function renderFavorites() {
  //lista
  const favList = $("#favList");
  //powiadomienia
  const favStatus = $("#favStatus");
  //wyczyszczenie listy
  favList.innerHTML = "";
  //sprawdza status
  const user = getCurrentUser();
  if (!user) {
    setStatus(favStatus, "Zaloguj się, aby używać ulubionych.", false);
    return;
  }
  // zmiana statusu
  setStatus(favStatus, "", true);
  //pobranie listy ulubionych
  const favs = getFavorites(user.email);
  //list jeśli nie mamy ulubionego miasta
  if (favs.length === 0) {
    const li = document.createElement("li");
    li.className = "muted";
    li.textContent = "Brak ulubionych. Dodaj pierwsze miasto powyżej.";
    favList.appendChild(li);
    return;
  }
  //tworzenie listy ulubionych
  favs.forEach((city) => {
    //wiersz
    const li = document.createElement("li");
    li.className = "fav-item";
    //Nazwa miasta
    const left = document.createElement("div");
    left.className = "fav-name";
    left.textContent = city;
    //miasta na przyciski
    const actions = document.createElement("div");
    actions.className = "fav-actions";
    //przycisk do porównania
    const btnUseCompare = document.createElement("button");
    btnUseCompare.type = "button";
    btnUseCompare.className = "btn small secondary";
    btnUseCompare.textContent = "Do porównania";
    btnUseCompare.addEventListener("click", () => fillCompareNext(city));
    //przycisk do pogody
    const btnUseWeather = document.createElement("button");
    btnUseWeather.type = "button";
    btnUseWeather.className = "btn small";
    btnUseWeather.textContent = "Do pogody";
    btnUseWeather.addEventListener("click", () => {
      $("#weatherCity").value = city;
      $("#forecastCity").value = city;
      location.hash = "#pogoda";
    });
    //przycisk do usuwania z ulubionych
    const btnRemove = document.createElement("button");
    btnRemove.type = "button";
    btnRemove.className = "btn small danger";
    btnRemove.textContent = "Usuń";
    btnRemove.addEventListener("click", () => {
      const u = getCurrentUser();
      if (!u) return;
      removeFavorite(u.email, city);
      renderFavorites();
    });

    actions.append(btnUseCompare, btnUseWeather, btnRemove);
    li.append(left, actions);
    favList.appendChild(li);
  });
}

//Min i Max temp
function highlightExtremes(rows) {
  //listy liczb temperatur i opadów 
  const temps = rows.map((r) => r.temp).filter((x) => typeof x === "number" && !Number.isNaN(x));
  const pops = rows.map((r) => r.popToday).filter((x) => typeof x === "number" && !Number.isNaN(x));
  //MIN/MAX temperatury
  if (temps.length) {
    const maxT = Math.max(...temps);
    const minT = Math.min(...temps);
    rows.forEach((r) => {
      const tempCell = r.tr.querySelector("[data-col='temp']");
      if (!tempCell) return;
      if (r.temp === maxT) tempCell.classList.add("bad-hot");
      if (r.temp === minT) tempCell.classList.add("bad-cold");
    });
  }
  //największe opady
  if (pops.length) {
    const maxP = Math.max(...pops);
    rows.forEach((r) => {
      const popCell = r.tr.querySelector("[data-col='pop']");
      if (!popCell) return;
      if (r.popToday === maxP && maxP !== 0) popCell.classList.add("bad-rain");
    });
  }
}
//pobieranie danych do tabeli comp
async function runCompare(cities) {
  const tbody = $("#cmpBody");
  //zmiana statusu
  const status = $("#cmpStatus");
  //czyścimy tabele
  tbody.innerHTML = "";
  setStatus(status, "Pobieram dane");
  //pobiera aktualną pogode do porównania
  const tasks = cities.map(async (city) => {
    const [now, popToday] = await Promise.all([
      fetchWeatherNow(city),
      fetchPopToday(city).catch(() => null),
    ]);

    return {
      place: now.place,
      temp: now.temp,
      wind: now.wind,
      code: now.code,
      popToday,
    };
  });
  
  const results = await Promise.allSettled(tasks);
  //pusta tabela do podświetlenia
  const rendered = [];
  //tworzenie tabeli porównanie
  results.forEach((res, i) => {
    const city = cities[i];
    const tr = document.createElement("tr");
    //tworzenie tabeli porównanie error
    if (res.status === "rejected") {
      tr.innerHTML = `
        <td><strong>${city}</strong></td>
        <td colspan="4">Błąd: ${res.reason?.message ?? "nieznany"}</td>
      `;
      tbody.appendChild(tr);
      return;
    }
    //tworzenie tabeli porównanie powodzenie
    const r = res.value;
    tr.innerHTML = `
      <td><strong>${r.place}</strong></td>
      <td data-col="temp">${formatMaybe(r.temp)}</td>
      <td>${formatMaybe(r.wind)}</td>
      <td>${fmtWeatherCode(r.code)}</td>
      <td data-col="pop">${formatMaybe(r.popToday)}</td>
    `;
    tbody.appendChild(tr);
    rendered.push({ tr, temp: r.temp, popToday: r.popToday });
  });

  highlightExtremes(rendered);
  setStatus(status, "Gotowe", true);
}


export function initUI() {
  //status + przyciski login/logout
  const userStatus = $("#userStatus");
  const btnLogout = $("#btnLogout");
  const btnlogin = $("#btnlogin");

  //rejestr + login
  const registerForm = $("#registerForm");
  const loginForm = $("#loginForm");
  //komunikaty login/logout
  const regStatus = $("#regStatus");
  const logStatus = $("#logStatus");

  //dodaj miasto do ulubionych
  const favInput = $("#favInput");
  const favAddBtn = $("#favAddBtn");
  //komunikaty ulubione
  const favStatus = $("#favStatus");

  //pobiera formularz aktualna pogoda
  const weatherForm = $("#weatherForm");
  //miasto z formularza
  const weatherCity = $("#weatherCity");
  //komunikaty pogoda
  const weatherStatus = $("#weatherStatus");
  //wynik pogody
  const weatherOut = $("#weatherOut");

  //pobiera formularz prognoza
  const forecastForm = $("#forecastForm");
  //pobieranie danych z formularza prognoza 
  //miasto
  const forecastCity = $("#forecastCity");
  //data
  const forecastDate = $("#forecastDate");
  //komunikaty prognoza 
  const forecastStatus = $("#forecastStatus");
  //wyniki prognozy
  const forecastOut = $("#forecastOut");
  
  //pobiera formularz porównanie miast
  const compareForm = $("#compareForm");
  //komunikat porównanie
  const cmpStatus = $("#cmpStatus");

  //data dzisiejsza> prognoza 
  const todayISO = new Date().toISOString().slice(0, 10);
  forecastDate.min = todayISO;
  if (!forecastDate.value) forecastDate.value = todayISO;

  //odświerzanie interfejsów po zalogowaniu/wylogowaniu
  function refreshUserUI() {
    const user = getCurrentUser();

    if (user) {
      userStatus.textContent = `Zalogowany: ${user.email}`;
      btnLogout.hidden = false;
      btnlogin.textContent = "Konto";
    } else {
      userStatus.textContent = "Niezalogowany";
      btnLogout.hidden = true;
      btnlogin.textContent = "Logowanie";
    }

    renderFavorites();
  }
  //przyciski do logowania/wylogowania
  btnlogin.addEventListener("click", () => (location.hash = "#login"));

  btnLogout.addEventListener("click", () => {
    clearSession();
    setStatus(favStatus, "Wylogowano", true);
    refreshUserUI();
  });
  //rejestracja konta
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = safeTrim($("#regEmail").value).toLowerCase();
    const pass = safeTrim($("#regPass").value);

    if (!email || !pass) return setStatus(regStatus, "Uzupełnij email i hasło.", false);
    if (pass.length < 6) return setStatus(regStatus, "Hasło min. 6 znaków.", false);

    const users = loadUsers();
    if (users[email]) return setStatus(regStatus, "Taki email już istnieje.", false);

    const salt = randomSalt(16);
    const hash = await sha256Hex(`${salt}:${pass}`);

    users[email] = { salt, hash, favorites: [], createdAt: new Date().toISOString() };
    saveUsers(users);

    setStatus(regStatus, "Konto utworzone Możesz się zalogować.", true);
    $("#logEmail").value = email;
    $("#regPass").value = "";
  });
  //logowanie
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = safeTrim($("#logEmail").value).toLowerCase();
    const pass = safeTrim($("#logPass").value);

    const users = loadUsers();
    const u = users[email];
    if (!u) return setStatus(logStatus, "Nie ma takiego konta.", false);

    const check = await sha256Hex(`${u.salt}:${pass}`);
    if (check !== u.hash) return setStatus(logStatus, "Błędne hasło.", false);

    setSessionEmail(email);
    $("#logPass").value = "";
    setStatus(logStatus, "Zalogowano", true);
    refreshUserUI();
    location.hash = "#ulubione";
  });
  //dodaj do ulubionych przycisk
  favAddBtn.addEventListener("click", () => {
    const user = getCurrentUser();
    if (!user) return setStatus(favStatus, "Zaloguj się, aby dodawać ulubione.", false);

    const city = safeTrim(favInput.value);
    const res = addFavorite(user.email, city);
    setStatus(favStatus, res.msg, res.ok);
    if (res.ok) favInput.value = "";
    renderFavorites();
  });
  //aktualna pogoda mechanizm
  weatherForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    weatherOut.textContent = "";
    setStatus(weatherStatus, "Pobieram dane");

    try {
      const city = safeTrim(weatherCity.value);
      const w = await fetchWeatherNow(city);

      setStatus(weatherStatus, "dane pobrane", true);
      weatherOut.textContent =
        `Miejsce: ${w.place}\n` +
        `Czas: ${w.time}\n` +
        `Temperatura: ${w.temp}C\n` +
        `Wiatr: ${w.wind} km/h\n` +
        `Warunki: ${fmtWeatherCode(w.code)}\n`;
    } catch (err) {
      setStatus(weatherStatus, `Błąd: ${err.message}`, false);
    }
  });
  //prognoza pogody mechanizm
  forecastForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    forecastOut.textContent = "";
    setStatus(forecastStatus, "Pobieram prognozę (AJAX)");

    try {
      const city = safeTrim(forecastCity.value);
      const dateISO = forecastDate.value;
      if (!dateISO) throw new Error("Wybierz datę.");

      const f = await fetchForecastForDateXHR(city, dateISO);

      setStatus(forecastStatus, "prognoza pobrana", true);
      forecastOut.textContent =
        `Miejsce: ${f.place}\n` +
        `Data: ${f.date}\n` +
        `Min: ${f.minT} C\n` +
        `Max: ${f.maxT} C\n` +
        `Szansa opadów: ${f.pop}%\n` +
        `Warunki: ${fmtWeatherCode(f.code)}\n`;
    } catch (err) {
      setStatus(forecastStatus, `Błąd: ${err.message}`, false);
    }
  });
  // porównanie mechanizm
  compareForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = [safeTrim($("#cmp1").value), safeTrim($("#cmp2").value), safeTrim($("#cmp3").value), safeTrim($("#cmp4").value)]
      .filter(Boolean);

    if (raw.length < 2) return setStatus(cmpStatus, "Wpisz co najmniej 2 miasta.", false);
    if (raw.length > 4) return setStatus(cmpStatus, "Maksymalnie 4 miasta.", false);

    // remove duplicates
    const seen = new Set();
    const uniq = [];
    for (const c of raw) {
      const k = normalizeCityKey(c);
      if (!seen.has(k)) {
        seen.add(k);
        uniq.push(c);
      }
    }
    try {
      await runCompare(uniq);
    } catch (err) {
      setStatus(cmpStatus, `Błąd: ${err.message}`, false);
    }
  });

  refreshUserUI();
}
