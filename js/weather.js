export function fmtWeatherCode(code) {
  const map = new Map([
    [0, "Bezchmurnie"],
    [1, "Głównie bezchmurnie"],
    [2, "Częściowo pochmurno"],
    [3, "Pochmurno"],
    [45, "Mgła"],
    [48, "Mgła osadzająca szadź"],

    [51, "Mżawka: słaba"],
    [53, "Mżawka: umiarkowana"],
    [55, "Mżawka: silna"],
    [56, "Marznąca mżawka: słaba"],
    [57, "Marznąca mżawka: silna"],

    [61, "Deszcz: słaby"],
    [63, "Deszcz: umiarkowany"],
    [65, "Deszcz: silny"],
    [66, "Marznący deszcz: słaby"],
    [67, "Marznący deszcz: silny"],

    [71, "Śnieg: słaby"],
    [73, "Śnieg: umiarkowany"],
    [75, "Śnieg: silny"],
    [77, "Śnieg ziarnisty"],

    [80, "Przelotne opady: słabe"],
    [81, "Przelotne opady: umiarkowane"],
    [82, "Przelotne opady: silne"],

    [85, "Przelotny śnieg: słaby"],
    [86, "Przelotny śnieg: silny"],

    [95, "Burza"],
    [96, "Burza z gradem: słaba"],
    [99, "Burza z gradem: silna"],
  ]);
  //string na numer
  return map.get(Number(code)) ?? `Kod: ${code}`;
}
//pobieranie JSONa z url-a
function xhrGetJson(url) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    //żądanie
    xhr.open("GET", url, true);
    xhr.responseType = "json";

    xhr.onload = () => {
      //sprawdzamy status
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.response);
      } else {
        reject(new Error(`XHR status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Błąd sieci (XHR)"));
    xhr.send();
  });
}
//znalezienie współrzędnych miasta Fetch
async function geocodeFetch(city) {
  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}` +
    `&count=1&language=pl&format=json`;

  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) throw new Error("Błąd geocoding(Open-Meteo).");
  const geo = await geoRes.json();
  //sprawdzenie czy zostały wysłane wyniki
  if (!geo.results?.length) throw new Error("Nie znaleziono miasta.");
  //zwraca obiekt
  return geo.results[0];
}
//znalezienie współrzędnych miasta ajax
async function geocodeXHR(city) {
  const geoUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}` +
    `&count=1&language=pl&format=json`;
  //wysyła zapytanie
  const geo = await xhrGetJson(geoUrl);
  if (!geo.results?.length) throw new Error("Nie znaleziono miasta.");
  return geo.results[0];
}
//aktualna pogoda dla miasta
export async function fetchWeatherNow(city) {
  //pobiera współrzędne
  const place = await geocodeFetch(city);
  //wyciąga pola latitude, longitude, name, country
  const { latitude, longitude, name, country } = place;
  //url do prognozy
  const wxUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;

  const wxRes = await fetch(wxUrl);
  if (!wxRes.ok) throw new Error("Błąd pobierania pogody.");
  const wx = await wxRes.json();
  //obecna prognoza
  const c = wx.current;
  return {
    place: `${name}, ${country}`,
    cityName: name,
    time: c.time,
    temp: c.temperature_2m,
    wind: c.wind_speed_10m,
    code: c.weather_code,
    latitude,
    longitude,
  };
}
//pobieranie pogody na dany dziń ajax
export async function fetchForecastForDateXHR(city, dateISO) {
  const place = await geocodeXHR(city);
  //wyciąga pola latitude, longitude, name, country
  const { latitude, longitude, name, country } = place;

  const dailyUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&timezone=auto`;
  //pobiera json
  const daily = await xhrGetJson(dailyUrl);
  //lista dostępnych dni
  const times = daily.daily?.time;
  if (!times?.length) throw new Error("Brak danych prognozy dziennej.");
  //wyszukuje podany dzień w liście 
  const idx = times.indexOf(dateISO);
  if (idx === -1) {
    throw new Error(`Brak prognozy dla tej daty. Zakres: ${times[0]} - ${times[times.length - 1]}.`);
  }

  return {
    place: `${name}, ${country}`,
    cityName: name,
    date: dateISO,
    minT: daily.daily.temperature_2m_min?.[idx],
    maxT: daily.daily.temperature_2m_max?.[idx],
    pop: daily.daily.precipitation_probability_max?.[idx],
    code: daily.daily.weather_code?.[idx],
    latitude,
    longitude,
  };
}
//zwraca maksymalne opady % dla dnia(porównanie)
export async function fetchPopToday(city) {
  const place = await geocodeFetch(city);
  const { latitude, longitude } = place;

  const dailyUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&daily=precipitation_probability_max&timezone=auto`;

  const res = await fetch(dailyUrl);
  if (!res.ok) return null;
  const data = await res.json();
  return data.daily?.precipitation_probability_max?.[0] ?? null;
}
