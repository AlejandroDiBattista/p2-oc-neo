import { requirePageUser } from "@/lib/page-auth";
import { PageHeader } from "@/components/ui-kit";
import { NuevaVenta } from "@/components/nueva-venta";
export default async function NuevaVentaPage() { await requirePageUser(); return (<><PageHeader title="Nueva venta" description="Comprador, ítems y forma de pago." /><NuevaVenta /></>); }
