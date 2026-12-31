import type { APIRoute } from "astro";
import { createReservation } from "@/server/reservations/api";
import { services } from "@/server/services";

export const prerender = false;

export const POST: APIRoute = ({ request, clientAddress }) =>
  createReservation(request, services, clientAddress);
