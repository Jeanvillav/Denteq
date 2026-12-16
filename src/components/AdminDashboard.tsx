"use client";

import { useCallback, useEffect, useState } from "react";
import { getAllBookings, updateBookingStatus, type Booking, type BookingStatus } from "@/app/actions/admin";
import { logoutAdmin } from "@/app/actions/auth";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { isSameDay } from "date-fns";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("es-EC", {
    timeZone: "America/Guayaquil",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AdminDashboard() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    const res = await getAllBookings();
    if (res.success) {
      setBookings(res.bookings);
      setError("");
    } else {
      setError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    getAllBookings().then((res) => {
      if (!active) return;
      if (res.success) setBookings(res.bookings);
      else setError(res.error);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleStatusChange(id: string, newStatus: BookingStatus) {
    setUpdatingId(id);
    const res = await updateBookingStatus(id, newStatus);
    if (res.success) {
      await loadBookings();
    } else {
      setError(res.error || "No se pudo actualizar el estado.");
    }
    setUpdatingId(null);
  }

  async function handleLogout() {
    await logoutAdmin();
    window.location.reload();
  }

  const filteredBookings = selectedDate
    ? bookings.filter((b) => isSameDay(new Date(b.created_at), selectedDate))
    : bookings;

  return (
    <div className="min-h-screen bg-[#F9F9F9] p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap gap-4 justify-between items-center mb-8">
          <h1 className="text-4xl font-serif text-[#141B4D]">Solicitudes de recolección</h1>
          <div className="flex gap-4 items-center">
            {selectedDate && (
              <button
                onClick={() => setSelectedDate(null)}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                Ver todas
              </button>
            )}
            <button
              onClick={handleLogout}
              className="text-sm font-medium text-gray-600 hover:underline"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Calendario */}
          <div className="w-full lg:w-[350px] shrink-0">
            <div className="bg-white p-4 rounded-xl shadow-lg border border-gray-100">
              <h2 className="text-xl font-serif text-[#141B4D] mb-4">Filtrar por fecha de solicitud</h2>
              <Calendar
                onChange={(val) => setSelectedDate(val as Date)}
                value={selectedDate}
                className="w-full border-0 shadow-sm rounded-lg"
              />
              <div className="mt-4 text-sm text-gray-500">
                {selectedDate ? (
                  <p>
                    Solicitudes del: <strong className="text-[#141B4D]">{selectedDate.toLocaleDateString("es-EC")}</strong>
                  </p>
                ) : (
                  <p>Mostrando todas las solicitudes.</p>
                )}
              </div>
            </div>
          </div>

          {/* Tabla */}
          <div className="flex-1 bg-white rounded-xl shadow-lg overflow-x-auto border border-gray-100">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-[#141B4D] text-white">
                  <th className="p-4 border-b">Recibida</th>
                  <th className="p-4 border-b">Doctor</th>
                  <th className="p-4 border-b">Dirección</th>
                  <th className="p-4 border-b">Recolección</th>
                  <th className="p-4 border-b">Problema / Piezas</th>
                  <th className="p-4 border-b">Estado</th>
                  <th className="p-4 border-b text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-500">Cargando solicitudes...</td>
                  </tr>
                ) : filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-500">
                      {selectedDate ? "No hay solicitudes en esta fecha." : "No hay solicitudes."}
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((booking) => (
                    <tr key={booking.id} className="hover:bg-gray-50 border-b last:border-0 align-top">
                      <td className="p-4 text-sm text-gray-700 whitespace-nowrap">{formatDate(booking.created_at)}</td>
                      <td className="p-4">
                        <p className="font-bold text-[#141B4D]">{booking.first_name} {booking.last_name}</p>
                        <p className="text-gray-700 text-sm">{booking.email}</p>
                        <p className="text-gray-500 text-sm">{booking.phone}</p>
                      </td>
                      <td className="p-4 text-sm text-gray-700">
                        <p className="font-semibold">{booking.city}</p>
                        <p>{booking.main_street}{booking.house_number ? ` ${booking.house_number}` : ""}</p>
                        <p className="text-gray-500">{booking.cross_street}</p>
                      </td>
                      <td className="p-4 text-sm text-gray-700">
                        <p>{booking.pickup_date}</p>
                        <p className="text-gray-500">Horario: {booking.business_hours}</p>
                      </td>
                      <td className="p-4 text-sm text-gray-700 max-w-[260px] whitespace-pre-wrap break-words">
                        {booking.question}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            STATUS_STYLES[booking.status] ?? "bg-gray-200 text-gray-800"
                          }`}
                        >
                          {STATUS_LABELS[booking.status] ?? booking.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-2 items-stretch">
                          {booking.status !== "confirmed" && (
                            <button
                              onClick={() => handleStatusChange(booking.id, "confirmed")}
                              disabled={updatingId === booking.id}
                              className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
                            >
                              Confirmar
                            </button>
                          )}
                          {booking.status !== "cancelled" && (
                            <button
                              onClick={() => handleStatusChange(booking.id, "cancelled")}
                              disabled={updatingId === booking.id}
                              className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                          )}
                          {booking.status !== "pending" && (
                            <button
                              onClick={() => handleStatusChange(booking.id, "pending")}
                              disabled={updatingId === booking.id}
                              className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-3 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-50"
                            >
                              Volver a pendiente
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
