import type { APIRoute } from "astro";
import { confirm } from "@/server/reservations/api";
import { services } from "@/server/services";

export const prerender = false;

export const POST: APIRoute = ({ request, params }) =>
  confirm(request, services, params.codigo ?? "");
