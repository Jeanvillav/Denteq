-- Estructura de referencia de la tabla `bookings` que usa el código actual.
-- Útil para crear una base nueva; la base de producción puede tener columnas
-- heredadas adicionales (zoom_link, reminder_30m_sent, *_step, etc.).

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT,
    main_street TEXT,
    cross_street TEXT,          -- "Calle transversal | Ref: referencia"
    house_number TEXT,
    business_hours TEXT,        -- "08:00 a 17:00"
    pickup_date TEXT,           -- Día preferido de recolección
    question TEXT,              -- Problema / piezas
    language VARCHAR(2) DEFAULT 'es',
    meeting_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), -- Heredada; hoy guarda la fecha de envío
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'no-show', 'no-sale')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS activado sin políticas públicas: solo el backend (service_role) lee y escribe.
-- El formulario inserta desde el servidor con SUPABASE_SERVICE_ROLE_KEY,
-- así que no hace falta permitir INSERT al rol anon.
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
