import type { APIRoute } from "astro";
import { listPieces } from "@/server/reservations/api";
import { services } from "@/server/services";

export const prerender = false;

export const GET: APIRoute = ({ request }) => listPieces(request, services);
