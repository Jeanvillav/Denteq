"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { checkAuth } from "./auth";

export type BookingStatus = "pending" | "confirmed" | "cancelled";
const ALLOWED_STATUSES: BookingStatus[] = ["pending", "confirmed", "cancelled"];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Booking = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city: string | null;
  main_street: string | null;
  cross_street: string | null;
  house_number: string | null;
  business_hours: string | null;
  pickup_date: string | null;
  question: string | null;
  status: string;
  created_at: string;
};

function getSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Faltan las credenciales de Supabase en el servidor.");
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

export async function getAllBookings(): Promise<
  { success: true; bookings: Booking[] } | { success: false; error: string }
> {
  if (!(await checkAuth())) return { success: false, error: "No autorizado" };

  try {
    const { data, error } = await getSupabase()
      .from("bookings")
      .select(
        "id, first_name, last_name, email, phone, city, main_street, cross_street, house_number, business_hours, pickup_date, question, status, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch Error:", error);
      return { success: false, error: "No se pudieron cargar las solicitudes." };
    }

    return { success: true, bookings: (data ?? []) as Booking[] };
  } catch (err) {
    console.error("getAllBookings error:", err);
    return { success: false, error: "No se pudieron cargar las solicitudes." };
  }
}

export async function updateBookingStatus(id: string, newStatus: BookingStatus) {
  if (!(await checkAuth())) return { success: false, error: "No autorizado" };

  if (typeof id !== "string" || !UUID_REGEX.test(id) || !ALLOWED_STATUSES.includes(newStatus)) {
    return { success: false, error: "Datos no válidos" };
  }

  try {
    const { error } = await getSupabase()
      .from("bookings")
      .update({ status: newStatus })
      .eq("id", id);

    if (error) {
      console.error("Update Error:", error);
      return { success: false, error: "No se pudo actualizar el estado." };
    }

    revalidatePath("/admin");
    return { success: true };
  } catch (err) {
    console.error("updateBookingStatus error:", err);
    return { success: false, error: "No se pudo actualizar el estado." };
  }
}
