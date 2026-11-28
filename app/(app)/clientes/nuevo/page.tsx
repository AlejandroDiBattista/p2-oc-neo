import { requirePageUser } from "@/lib/page-auth"; import { PageHeader } from "@/components/ui-kit"; import { ClienteForm } from "@/components/cliente-form";
export default async function NuevoCliente(){ await requirePageUser(); return (<><PageHeader title="Nuevo cliente"/><ClienteForm/></>); }
