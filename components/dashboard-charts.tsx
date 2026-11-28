"use client";
import { Bar, Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from "chart.js";
ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);
import { money } from "@/lib/format";

export function VentasDiariasChart({ data }: { data: { fecha: string; importe: number }[] }) {
  return (<Bar data={{
    labels: data.map((d) => d.fecha.slice(8, 10) + "/" + d.fecha.slice(5, 7)),
    datasets: [{ label: "Ventas", data: data.map((d) => d.importe / 100), backgroundColor: "hsl(221.2 83.2% 53.3%)" }],
  }} options={{ responsive: true, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(Math.round((c.parsed.y ?? 0) * 100)) } } }, scales: { y: { beginAtZero: true } } }} />);
}

export function PorFormaChart({ data }: { data: { forma: string; importe: number }[] }) {
  const labels: Record<string, string> = { contado: "Contado", tarjeta: "Tarjeta", cuenta_corriente: "Cuenta corriente" };
  return (<Doughnut data={{
    labels: data.map((d) => labels[d.forma] ?? d.forma),
    datasets: [{ data: data.map((d) => d.importe / 100), backgroundColor: ["#22c55e", "#3b82f6", "#f59e0b"] }],
  }} options={{ responsive: true, plugins: { tooltip: { callbacks: { label: (c) => money(Math.round((c.parsed ?? 0) * 100)) } } } }} />);
}
