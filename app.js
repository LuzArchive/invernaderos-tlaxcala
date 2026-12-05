// ---------- Configuración ----------
const TIPOS = {
  jitomate: { nombre: "Jitomate", color: "#d93a2b" },
  durazno:  { nombre: "Durazno",  color: "#ff9a62" },
  otro:     { nombre: "Otro",     color: "#3f8f3a" },
};

const $ = (id) => document.getElementById(id);
const conteo = Object.fromEntries(Object.keys(TIPOS).map((k) => [k, 0]));
let esAdmin = false;

// ---------- Mapa base ----------
const map = L.map("map", { zoomControl: false }).setView([19.4, -98.15], 9);
L.control.zoom({ position: "topright" }).addTo(map);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

// ---------- Contorno de Tlaxcala ----------
async function cargarContorno() {
  try {
    const res = await fetch("data/tlaxcala.geojson");
    if (!res.ok) throw new Error("No se encontró tlaxcala.geojson");
    const geo = await res.json();
    const capa = L.geoJSON(geo, {
      style: { color: "#1f5a2e", weight: 2.5, fillColor: "#3f8f3a", fillOpacity: 0.08 },
      interactive: false,
    }).addTo(map);
    capa.bringToBack();
    const izquierda = window.innerWidth > 760 ? 380 : 20;
    map.fitBounds(capa.getBounds(), { paddingTopLeft: [izquierda, 30], paddingBottomRight: [30, 30] });
  } catch (err) {
    console.warn("Contorno no disponible:", err.message);
  }
}

// ---------- Capas y filtros ----------
const capas = {};
for (const [clave, t] of Object.entries(TIPOS)) {
  capas[clave] = L.layerGroup().addTo(map);

  $("filtros").insertAdjacentHTML("beforeend", `
    <label class="chip" style="--c:${t.color}">
      <input type="checkbox" data-tipo="${clave}" checked>
      <span class="chip-c">
        <i class="dot"></i><b>${t.nombre}</b><em id="n-${clave}">0</em>
      </span>
    </label>`);

  $("tipo").insertAdjacentHTML("beforeend", `<option value="${clave}">${t.nombre}</option>`);
}

$("filtros").addEventListener("change", (e) => {
  const capa = capas[e.target.dataset.tipo];
  if (!capa) return;
  e.target.checked ? capa.addTo(map) : map.removeLayer(capa);
});

// ---------- Marcadores ----------
function escapeHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function actualizarConteo() {
  let total = 0;
  for (const clave of Object.keys(TIPOS)) {
    $("n-" + clave).textContent = conteo[clave];
    total += conteo[clave];
  }
  $("total").textContent =
    total === 0 ? "Aún no hay invernaderos registrados"
    : total === 1 ? "1 invernadero registrado"
    : `${total} invernaderos registrados`;
}

function agregarMarcador(inv) {
  const clave = TIPOS[inv.tipo] ? inv.tipo : "otro";
  const t = TIPOS[clave];

  const icono = L.divIcon({
    className: "pin-wrap",
    html: `<span class="pin" style="--c:${t.color}"></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });

  const marcador = L.marker([inv.lat, inv.lng], { icon: icono, title: inv.nombre })
    .bindPopup(`
      <span class="popup-nombre">${escapeHtml(inv.nombre)}</span>
      <span class="popup-tipo" style="--c:${t.color}"><i></i>${t.nombre}</span>
      <span class="popup-dir">${escapeHtml(inv.direccion)}</span>`)
    .addTo(capas[clave]);

  conteo[clave]++;
  actualizarConteo();
  return marcador;
}

async function cargarInvernaderos() {
  try {
    const res = await fetch("/api/invernaderos");
    if (!res.ok) throw new Error("Error al leer la API");
    (await res.json()).forEach(agregarMarcador);
  } catch (err) {
    console.error("Invernaderos:", err);
    $("total").textContent = "No se pudieron cargar los invernaderos";
  }
}

// ---------- Mensajes ----------
function mensaje(texto, esError = false) {
  const el = $("msg");
  el.textContent = texto;
  el.classList.toggle("error", esError);
}

// ---------- Sesión de administrador ----------
function ponerAdmin(valor) {
  esAdmin = valor;
  $("admin-abierto").hidden = !valor;
  $("admin-cerrado").hidden = valor;
}

async function revisarSesion() {
  try {
    const res = await fetch("/api/auth");
    ponerAdmin((await res.json()).admin === true);
  } catch {
    ponerAdmin(false);
  }
}

const dialogo = $("login");

$("btn-login").addEventListener("click", () => {
  $("login-error").textContent = "";
  $("password").value = "";
  dialogo.showModal();
  $("password").focus();
});

$("login-cancelar").addEventListener("click", () => dialogo.close());

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "Verificando…";
  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("password").value }),
    });
    if (res.status === 401) {
      $("login-error").textContent = "Contraseña incorrecta. Intenta de nuevo.";
      return;
    }
    if (!res.ok) {
      $("login-error").textContent = "No se pudo iniciar sesión. Revisa la configuración del servidor.";
      return;
    }
    dialogo.close();
    ponerAdmin(true);
    mensaje("Sesión iniciada.");
  } catch {
    $("login-error").textContent = "Sin conexión con el servidor.";
  }
});

$("btn-logout").addEventListener("click", async () => {
  await fetch("/api/auth", { method: "DELETE" }).catch(() => {});
  ponerAdmin(false);
  mensaje("Sesión cerrada.");
});

// ---------- Coordenadas directas (ej. 19.3125, -98.2417) ----------
function leerCoordenadas(texto) {
  const m = texto.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  return m ? { lat: +m[1], lng: +m[2] } : null;
}

// ---------- Dirección → coordenadas (Nominatim) ----------
async function geocodificar(direccion) {
  const url = "https://nominatim.openstreetmap.org/search?" + new URLSearchParams({
    format: "json", limit: 1, countrycodes: "mx",
    viewbox: "-98.75,19.75,-97.6,19.08", bounded: 1,
    q: `${direccion}, Tlaxcala, México`,
  });
  const res = await (await fetch(url)).json();
  return res[0] ? { lat: +res[0].lat, lng: +res[0].lon } : null;
}

// ---------- Formulario: agregar invernadero ----------
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  mensaje("Buscando ubicación…");

  const direccion = $("direccion").value.trim();
  let coords;
  try {
    coords = leerCoordenadas(direccion) || await geocodificar(direccion);
  } catch {
    mensaje("No se pudo consultar el buscador de direcciones. Intenta de nuevo.", true);
    return;
  }
  if (!coords) {
    mensaje("No encontramos esa dirección. Prueba con la localidad o el municipio.", true);
    return;
  }

  try {
    const res = await fetch("/api/invernaderos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: $("nombre").value.trim(),
        tipo: $("tipo").value,
        direccion,
        lat: coords.lat,
        lng: coords.lng,
      }),
    });

    if (res.status === 401) {
      ponerAdmin(false);
      mensaje("Tu sesión terminó. Inicia sesión de nuevo.", true);
      return;
    }
    if (res.status === 400) {
      mensaje("Datos inválidos. Revisa que la ubicación esté dentro de Tlaxcala.", true);
      return;
    }
    if (!res.ok) throw new Error("No se pudo guardar");

    const nuevo = await res.json();
    const marcador = agregarMarcador(nuevo);
    map.flyTo([nuevo.lat, nuevo.lng], 14);
    marcador.openPopup();
    mensaje("Invernadero guardado.");
    form.reset();
  } catch (err) {
    console.error(err);
    mensaje("No se pudo guardar el invernadero.", true);
  }
});

// ---------- Plegar panel ----------
$("plegar").addEventListener("click", () => {
  const panel = $("panel");
  const plegado = panel.classList.toggle("plegado");
  $("plegar").setAttribute("aria-expanded", String(!plegado));
  $("plegar").setAttribute("aria-label", plegado ? "Mostrar panel" : "Ocultar panel");
});

// ---------- Inicio ----------
cargarContorno();
cargarInvernaderos();
revisarSesion();