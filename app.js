const TIPOS = {
  jitomate: { nombre: "Jitomate", color: "#e53935" },
  durazno:  { nombre: "Durazno",  color: "#fb8c00" },
  otro:     { nombre: "Otro",     color: "#1e88e5" },
};
const LS_KEY = "invernaderos_nuevos";

const map = L.map("map").setView([19.4, -98.15], 9);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

const capas = {};
for (const [clave, t] of Object.entries(TIPOS)) {
  capas[clave] = L.layerGroup().addTo(map);

  document.getElementById("filtros").insertAdjacentHTML("beforeend", `
    <label class="filtro">
      <input type="checkbox" data-tipo="${clave}" checked>
      <span class="dot" style="background:${t.color}"></span> ${t.nombre}
    </label>`);
  document.getElementById("tipo").insertAdjacentHTML("beforeend",
    `<option value="${clave}">${t.nombre}</option>`);
}

document.getElementById("filtros").addEventListener("change", (e) => {
  const capa = capas[e.target.dataset.tipo];
  e.target.checked ? capa.addTo(map) : map.removeLayer(capa);
});

function agregarMarcador(inv) {
  const t = TIPOS[inv.tipo] || TIPOS.otro;
  L.circleMarker([inv.lat, inv.lng], {
    radius: 9, color: "#fff", weight: 2, fillColor: t.color, fillOpacity: 0.95,
  })
    .bindPopup(`<b>${inv.nombre}</b><br>${t.nombre}<br>${inv.direccion}`)
    .addTo(capas[inv.tipo] || capas.otro);
}

async function cargar() {
  const base = await (await fetch("data/invernaderos.json")).json();
  const locales = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
  [...base, ...locales].forEach(agregarMarcador);
}

async function geocodificar(direccion) {
  // Limitado a Tlaxcala con un viewbox
  const url = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({
    format: "json", limit: 1, countrycodes: "mx",
    viewbox: "-98.75,19.75,-97.6,19.08", bounded: 1,
    q: `${direccion}, Tlaxcala, México`,
  });
  const res = await (await fetch(url)).json();
  return res[0] ? { lat: +res[0].lat, lng: +res[0].lon } : null;
}

document.getElementById("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("msg");
  msg.textContent = "Buscando dirección...";
  const direccion = document.getElementById("direccion").value;
  const coords = await geocodificar(direccion);
  if (!coords) { msg.textContent = "No se encontró la dirección. Intenta con la localidad o el municipio."; return; }

  const nuevo = {
    id: Date.now(),
    nombre: document.getElementById("nombre").value,
    tipo: document.getElementById("tipo").value,
    direccion, ...coords,
  };
  const locales = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
  localStorage.setItem(LS_KEY, JSON.stringify([...locales, nuevo]));
  agregarMarcador(nuevo);
  map.flyTo([nuevo.lat, nuevo.lng], 14);
  msg.textContent = "Invernadero agregado.";
  e.target.reset();
});

cargar();