import {
  configuracionCompleta, passwordCorrecta, crearToken,
  esAdmin, cookieSesion, cookieBorrar,
} from "../lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // ¿Hay sesión activa?
  if (req.method === "GET") {
    return res.status(200).json({ admin: esAdmin(req) });
  }

  // Iniciar sesión
  if (req.method === "POST") {
    if (!configuracionCompleta()) {
      return res.status(500).json({ error: "Faltan ADMIN_PASSWORD o AUTH_SECRET en el servidor" });
    }
    const { password } = req.body || {};
    if (!passwordCorrecta(password)) {
      await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
      return res.status(401).json({ error: "Contraseña incorrecta" });
    }
    res.setHeader("Set-Cookie", cookieSesion(crearToken()));
    return res.status(200).json({ admin: true });
  }

  // Cerrar sesión
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", cookieBorrar());
    return res.status(200).json({ admin: false });
  }

  res.status(405).json({ error: "Método no permitido" });
}