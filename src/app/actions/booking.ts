"use server";

import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { bookingPayloadSchema, escapeHtml, singleLine } from "@/lib/bookingSchema";

const OWNER_EMAIL = "denteq.ec@gmail.com";
const GENERIC_ERROR = "No pudimos registrar tu solicitud. Inténtalo de nuevo o escríbenos por WhatsApp.";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function submitBooking(input: unknown) {
  try {
    // Honeypot: si un bot llenó el campo oculto, fingimos éxito sin hacer nada.
    if (
      typeof input === "object" &&
      input !== null &&
      "botField" in input &&
      (input as { botField?: unknown }).botField
    ) {
      console.log("Bot detected via honeypot, ignoring submission.");
      return { success: true };
    }

    // Validación en el servidor: no confiamos en la validación del navegador.
    const parsed = bookingPayloadSchema.safeParse(input);
    if (!parsed.success) {
      console.warn("Invalid booking payload:", parsed.error.issues.map((i) => i.path.join(".")));
      return { success: false, error: "Revisa los datos del formulario e inténtalo de nuevo." };
    }
    const data = parsed.data;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return { success: false, error: GENERIC_ERROR };
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Guardar en Supabase
    const { error: insertError } = await supabase
      .from("bookings")
      .insert([
        {
          first_name: data.firstName,
          last_name: data.lastName,
          email: data.email,
          phone: data.phone,
          city: data.city,
          main_street: data.mainStreet,
          cross_street: `${data.crossStreet} | Ref: ${data.reference}`,
          house_number: data.houseNumber,
          business_hours: data.businessHours,
          pickup_date: data.pickupDate,
          // La columna meeting_time es NOT NULL en la tabla original; guardamos la fecha de envío.
          meeting_time: new Date().toISOString(),
          question: data.question,
          language: data.language || "es",
          status: "pending",
        },
      ])
      .select()
      .single();

    if (insertError) {
      console.error("Supabase insert error:", insertError);
      return { success: false, error: GENERIC_ERROR };
    }

    // Texto del usuario ya escapado para insertarlo en HTML.
    const h = {
      firstName: escapeHtml(data.firstName),
      lastName: escapeHtml(data.lastName),
      email: escapeHtml(data.email),
      phone: escapeHtml(data.phone),
      city: escapeHtml(data.city),
      mainStreet: escapeHtml(data.mainStreet),
      crossStreet: escapeHtml(data.crossStreet),
      reference: escapeHtml(data.reference),
      houseNumber: escapeHtml(data.houseNumber),
      businessHours: escapeHtml(data.businessHours),
      pickupDate: escapeHtml(data.pickupDate),
      question: escapeHtml(data.question),
    };

    // Enviar correos
    try {
      if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        // 1. Correo al Doctor (Confirmación)
        await transporter.sendMail({
          from: `"Denteq" <${OWNER_EMAIL}>`,
          replyTo: OWNER_EMAIL,
          to: data.email,
          subject: "Hemos recibido tu solicitud de recolección - Denteq",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #0A0F24;">¡Hola Dr./Dra. ${h.lastName}!</h2>
              <p>Hemos recibido correctamente tu solicitud para recolectar tus piezas de mano.</p>
              <p>Nuestro equipo revisará la información y <strong>te llamaremos muy pronto al ${h.phone}</strong> para coordinar los detalles exactos con el servicio de courier.</p>
              <p>Gracias por confiar en Denteq.</p>
            </div>
          `,
        });

        const attachments = [];
        if (data.image) {
          attachments.push({
            filename: "pieza_adjunta.jpg",
            content: data.image.split(",")[1],
            encoding: "base64",
            contentType: "image/jpeg",
          });
        }

        // 2. Correo al Dueño (Tío Kevin)
        await transporter.sendMail({
          from: `"Denteq System" <${OWNER_EMAIL}>`,
          replyTo: OWNER_EMAIL,
          to: OWNER_EMAIL,
          subject: singleLine(`NUEVA RECOLECCIÓN: ${data.firstName} ${data.lastName} - ${data.city}`),
          html: `
            <div style="font-family: Arial, sans-serif;">
              <h2>Nueva Solicitud de Recolección de Piezas</h2>
              <p>Tienes un nuevo cliente que ha solicitado el courier gratuito:</p>
              <table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%;">
                <tr><td><strong>Nombre:</strong></td><td>${h.firstName} ${h.lastName}</td></tr>
                <tr><td><strong>Teléfono:</strong></td><td>${h.phone}</td></tr>
                <tr><td><strong>Email:</strong></td><td>${h.email}</td></tr>
                <tr><td><strong>Ciudad:</strong></td><td>${h.city}</td></tr>
                <tr><td><strong>Calle Principal:</strong></td><td>${h.mainStreet}</td></tr>
                <tr><td><strong>Calle Transversal:</strong></td><td>${h.crossStreet}</td></tr>
                <tr><td><strong>Referencia:</strong></td><td>${h.reference}</td></tr>
                <tr><td><strong>Nro. Casa/Consultorio:</strong></td><td>${h.houseNumber}</td></tr>
                <tr><td><strong>Horario de Atención:</strong></td><td>${h.businessHours}</td></tr>
                <tr><td><strong>Día Preferido:</strong></td><td>${h.pickupDate}</td></tr>
                <tr><td><strong>Problema/Piezas:</strong></td><td>${h.question}</td></tr>
                ${data.image ? '<tr><td colspan="2"><strong>Se adjuntó una imagen de la pieza en este correo.</strong></td></tr>' : ""}
              </table>
              <br/>
              <p><strong>Acción requerida:</strong> Llama al doctor para confirmar los datos y avísale al courier.</p>
            </div>
          `,
          attachments: attachments.length > 0 ? attachments : undefined,
        });
      } else {
        console.warn("Gmail credentials not provided, skipping email.");
      }
    } catch (e) {
      console.error("Email sending failed", e);
    }

    return { success: true };
  } catch (err) {
    console.error("Action error:", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
