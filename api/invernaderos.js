import { neon } from "@neondatabase/serverless";
import { esAdmin } from "../lib/auth.js";

const sql = neon(process.env.DATABASE_URL);
const TIPOS = ["jitomate", "durazno", "otro"];

// Rango aproximado de Tlaxcala, para rechazar puntos fuera del estado
const LAT = [19.0, 19.8];
const LNG = [-98.8, -97.5];

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const filas = await sql`
        SELECT id, nombre, tipo, direccion, lat, lng FROM invernaderos ORDER BY id`;
      return res.status(200).json(filas);
    }

    if (req.method === "POST") {
      if (!esAdmin(req)) {
        return res.status(401).json({ error: "Se requiere iniciar sesión" });
      }

      const { nombre, tipo, direccion, lat, lng } = req.body || {};
      const valido =
        typeof nombre === "string" && nombre.trim() && nombre.length <= 120 &&
        TIPOS.includes(tipo) &&
        typeof direccion === "string" && direccion.length <= 250 &&
        typeof lat === "number" && lat >= LAT[0] && lat <= LAT[1] &&
        typeof lng === "number" && lng >= LNG[0] && lng <= LNG[1];

      if (!valido) return res.status(400).json({ error: "Datos inválidos" });

      const [fila] = await sql`
        INSERT INTO invernaderos (nombre, tipo, direccion, lat, lng)
        VALUES (${nombre.trim()}, ${tipo}, ${direccion}, ${lat}, ${lng})
        RETURNING id, nombre, tipo, direccion, lat, lng`;
      return res.status(201).json(fila);
    }

    res.status(405).json({ error: "Método no permitido" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error del servidor" });
  }
}