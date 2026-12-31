import type { APIRoute } from "astro";
import { cancel } from "@/server/reservations/api";
import { services } from "@/server/services";

export const prerender = false;

export const DELETE: APIRoute = ({ request, params }) =>
  cancel(request, services, params.codigo ?? "");
