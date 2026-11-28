import { requirePageUser } from "@/lib/page-auth"; import { PageHeader } from "@/components/ui-kit"; import { Chat } from "@/components/chat/Chat";
export default async function ChatPage(){ await requirePageUser(); return (<><PageHeader title="Chat" description="Asistente con acceso a todas las funciones vía MCP." /><Chat /></>); }
