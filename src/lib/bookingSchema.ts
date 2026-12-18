import * as z from "zod";

// Campos comunes del formulario de recolección (cliente y servidor).
const baseFields = {
  firstName: z.string().trim().min(2, "El nombre es requerido").max(80),
  lastName: z.string().trim().min(2, "El apellido es requerido").max(80),
  email: z.string().trim().email("Por favor ingresa un correo válido").max(254),
  phone: z.string({ error: "Por favor ingresa un teléfono válido" }).trim().min(10, "Por favor ingresa un teléfono válido").max(20),
  city: z.string().trim().min(2, "La ciudad es requerida").max(80),
  mainStreet: z.string().trim().min(2, "La calle principal es requerida").max(150),
  crossStreet: z.string().trim().min(2, "La calle transversal es requerida").max(150),
  houseNumber: z.string().trim().min(1, "El número de casa/consultorio es requerido").max(40),
  reference: z.string().trim().min(2, "Por favor incluye una referencia").max(300),
  pickupDate: z.string().trim().min(2, "Por favor selecciona un día de recolección").max(80),
  question: z.string().trim().min(2, "Por favor detalla el problema o las piezas").max(2000),
  botField: z.string().optional(),
  termsAccepted: z.literal(true, {
    message: "Debes aceptar los términos y condiciones",
  }),
};

// Esquema del formulario en el navegador.
export const pickupFormSchema = z.object({
  ...baseFields,
  openTime: z.string().min(1, "Apertura requerida").max(10),
  closeTime: z.string().min(1, "Cierre requerido").max(10),
});

export type PickupFormData = z.infer<typeof pickupFormSchema>;

// Imagen opcional comprimida en el navegador (JPEG en base64). ~2 MB de texto como máximo.
const MAX_IMAGE_DATA_URL_LENGTH = 2_000_000;
const imageDataUrl = z
  .string()
  .max(MAX_IMAGE_DATA_URL_LENGTH, "La imagen es demasiado grande")
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/, "Formato de imagen no válido");

// Esquema que valida el servidor antes de guardar o enviar correos.
export const bookingPayloadSchema = z.object({
  ...baseFields,
  businessHours: z.string().trim().min(1).max(40),
  image: imageDataUrl.nullable().optional(),
  language: z.enum(["es", "en"]).optional(),
});

export type BookingPayload = z.infer<typeof bookingPayloadSchema>;

// Escapa texto del usuario antes de insertarlo en HTML (correos).
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Elimina saltos de línea para usar texto del usuario en asuntos de correo.
export function singleLine(value: unknown): string {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}
