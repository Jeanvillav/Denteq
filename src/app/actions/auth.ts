"use server";

import { cookies } from "next/headers";
import { timingSafeEqual } from "crypto";
import jwt from "jsonwebtoken";

const COOKIE_NAME = "admin_token";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 1 semana

// Clave para firmar la sesión. Se recomienda definir ADMIN_SESSION_SECRET;
// si no existe, se usa ADMIN_PASSWORD como respaldo.
function getSessionSecret(): string | null {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || null;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function loginAdmin(password: string) {
  const correctPassword = process.env.ADMIN_PASSWORD;
  const secret = getSessionSecret();

  if (!correctPassword || !secret) {
    console.error("ADMIN_PASSWORD no está configurada; el acceso admin está deshabilitado.");
    return { success: false, error: "El acceso de administrador no está configurado." };
  }

  if (typeof password !== "string" || !safeEqual(password, correctPassword)) {
    return { success: false, error: "Contraseña incorrecta" };
  }

  const token = jwt.sign({ role: "admin" }, secret, {
    algorithm: "HS256",
    expiresIn: SESSION_DURATION_SECONDS,
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: SESSION_DURATION_SECONDS,
    path: "/",
  });
  return { success: true };
}

export async function logoutAdmin() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  return { success: true };
}

export async function checkAuth(): Promise<boolean> {
  // Leer cookies primero: así /admin siempre se renderiza por petición.
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = getSessionSecret();
  if (!token || !secret) return false;

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof payload === "object" && payload !== null && payload.role === "admin";
  } catch {
    return false;
  }
}
