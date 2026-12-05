import { createHmac, timingSafeEqual } from "node:crypto";

const DURACION = 8 * 60 * 60; // 8 horas, en segundos

function firmar(valor) {
  return createHmac("sha256", process.env.AUTH_SECRET).update(valor).digest("hex");
}

export function configuracionCompleta() {
  return Boolean(process.env.AUTH_SECRET && process.env.ADMIN_PASSWORD);
}

export function passwordCorrecta(intento) {
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real || typeof intento !== "string") return false;
  // Se comparan hashes del mismo largo para evitar filtrar información por tiempo
  const a = createHmac("sha256", "cmp").update(intento).digest();
  const b = createHmac("sha256", "cmp").update(real).digest();
  return timingSafeEqual(a, b);
}

export function crearToken() {
  const exp = Math.floor(Date.now() / 1000) + DURACION;
  return `${exp}.${firmar(String(exp))}`;
}

function tokenValido(token) {
  if (!token || !process.env.AUTH_SECRET) return false;
  const [exp, firma] = token.split(".");
  if (!exp || !firma) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  const esperada = Buffer.from(firmar(exp));
  const recibida = Buffer.from(firma);
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

function leerCookie(req, nombre) {
  const cookies = req.headers.cookie || "";
  for (const par of cookies.split(";")) {
    const [clave, ...resto] = par.trim().split("=");
    if (clave === nombre) return resto.join("=");
  }
  return null;
}

export function esAdmin(req) {
  return tokenValido(leerCookie(req, "sesion"));
}

export function cookieSesion(token) {
  return `sesion=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${DURACION}`;
}

export function cookieBorrar() {
  return "sesion=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";
}