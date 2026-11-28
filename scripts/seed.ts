/* eslint-disable no-console */
// Datos iniciales (sección 8 + 10.7): crea facturas y pagos CON LOS MISMOS SERVICIOS que usa la app.
import { db } from "../lib/db";
import * as schema from "../lib/db/schema";
import { crearUsuario } from "../lib/services/usuarios";
import { crearCategoria } from "../lib/services/categorias";
import { crearProducto } from "../lib/services/productos";
import { crearCliente } from "../lib/services/clientes";
import { crearFactura } from "../lib/services/facturas";
import { registrarPago } from "../lib/services/pagos";
import type { AuthUser } from "../lib/auth";

const AR = -3 * 60 * 60 * 1000;
function dayKey(ms: number) { return new Date(ms + AR).toISOString().slice(0, 10); }
function dayStart(key: string) { return Date.parse(key + "T00:00:00-03:00"); }

async function main() {
  // limpiar (orden FK)
  for (const t of [schema.movimientosCuenta, schema.movimientosStock, schema.pagos, schema.facturaItems, schema.facturas, schema.clientes, schema.productos, schema.categorias, schema.usuarios]) {
    await db.delete(t);
  }
  // reiniciar ids autoincrement
  try { await db.$client.execute("DELETE FROM sqlite_sequence"); } catch { /* sin tabla sqlite_sequence */ }

  // ---- usuarios: 1 por rol (RF-U3) ----
  const seedAdmin: AuthUser = { id: 1, nombre: "Admin", email: "admin@ferreteria.test", rol: "admin", activo: true };
  const admin = await crearUsuario(seedAdmin, { nombre: "Laura Méndez", email: "admin@ferreteria.test", rol: "admin", password: "admin1234" });
  const vendedor = await crearUsuario(seedAdmin, { nombre: "Pablo Ruiz", email: "vendedor@ferreteria.test", rol: "vendedor", password: "vendedor1234" });
  const adminUser: AuthUser = { id: admin.id, nombre: admin.nombre, email: admin.email, rol: "admin", activo: true };
  const vendUser: AuthUser = { id: vendedor.id, nombre: vendedor.nombre, email: vendedor.email, rol: "vendedor", activo: true };
  void vendUser;

  // ---- 5 categorías ----
  const catNombres = ["Herramientas", "Electricidad", "Plomería", "Construcción", "Ferretería"];
  const cats = [] as { id: number; nombre: string }[];
  for (const nombre of catNombres) { const c = await crearCategoria(adminUser, { nombre }); cats.push({ id: c.id, nombre: c.nombre }); }

  // ---- 30 productos (stock inicial como ingreso) ----
  const codigos = ["HE-001","HE-002","HE-003","HE-004","HE-005","EL-001","EL-002","EL-003","EL-004","EL-005","PL-001","PL-002","PL-003","PL-004","PL-005","CO-001","CO-002","CO-003","CO-004","CO-005","FE-001","FE-002","FE-003","FE-004","FE-005","HE-006","EL-006","PL-006","CO-006","FE-006"];
  const descs = ["Martillo carpintero 500 g","Destornillador plano","Destornillador Phillips","Pinza universal","Taladro percutor","Cable eléctrico 2.5 mm","Cinta aisladora 20 m","Lámpara LED 12 W","Interruptor simple","Enchufe doble","Caño PVC 1/2","Llave de paso","Cinta Teflón","Codo PVC 90°","Pegamento PVC","Cemento 25 kg","Arena fina","Cal hidratada","Ladrillo común","Malla de hierro","Tornillo 4x40","Tuerca M8","Arandela","Clavo 2 pulgadas","Candado","Serrucho","Ficha Wago","Térmica diferencial","Sifón","Silicón"];
  const precios = [1250000,250000,280000,420000,8900000,32000,190000,450000,180000,150000,210000,380000,95000,120000,450000,180000,95000,75000,5500,1200000,8000,5000,3000,4500,350000,2400000,95000,650000,180000,320000];
  const prods: { id: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const p = await crearProducto(adminUser, {
      codigo: codigos[i], descripcion: descs[i], categoriaId: cats[i % cats.length].id,
      precio: precios[i], stockMinimo: 5, stockInicial: 500,
    });
    prods.push({ id: p.id });
  }

  // ---- 10 clientes ----
  const clientesData = [
    { tipoDoc:"DNI", nroDoc:"28.456.123", nombre:"Mariana López", domicilio:"Las Heras 455", telefono:"381 455-2210", email:"mariana.lopez@correo.test", cuentaCorriente:true, limiteCredito:400000000 },
    { tipoDoc:"CUIT", nroDoc:"20-28456123-4", nombre:"Constructora Norte SA", domicilio:"Av. Belgrano 1000", telefono:"381 400-1000", email:"compras@norte.test", cuentaCorriente:true, limiteCredito:200000000 },
    { tipoDoc:"DNI", nroDoc:"35111222", nombre:"Juan Pérez", cuentaCorriente:true },
    { tipoDoc:"DNI", nroDoc:"30111333", nombre:"Ana Gómez", cuentaCorriente:false },
    { tipoDoc:"CUIT", nroDoc:"27-30111333-9", nombre:"Ferretería Sur SRL", cuentaCorriente:true, limiteCredito:1000000000 },
    { tipoDoc:"DNI", nroDoc:"32111444", nombre:"Lucía Fernández", cuentaCorriente:true, limiteCredito:100000000 },
    { tipoDoc:"DNI", nroDoc:"33111555", nombre:"Carlos Ruiz", cuentaCorriente:false },
    { tipoDoc:"CUIT", nroDoc:"30-33111555-1", nombre:"Electricidad Total", cuentaCorriente:true },
    { tipoDoc:"DNI", nroDoc:"34111666", nombre:"Sofía Díaz", cuentaCorriente:true, limiteCredito:100000000 },
    { tipoDoc:"DNI", nroDoc:"29111777", nombre:"Martín Sosa", cuentaCorriente:false },
  ];
  const clientes: { id: number; cuentaCorriente: boolean }[] = [];
  for (const c of clientesData) { const r = await crearCliente(adminUser, c); clientes.push({ id: r.id, cuentaCorriente: r.cuentaCorriente }); }

  // ---- 50 facturas en los últimos 30 días, con los mismos servicios ----
  const hoyKey = dayKey(Date.now());
  const hoyIni = dayStart(hoyKey);
  const formas = ["contado", "tarjeta", "cuenta_corriente"] as const;
  for (let i = 0; i < 50; i++) {
    const diasAtras = Math.floor((i / 50) * 29); // 0..29 repartidos
    const key = new Date(hoyIni); key.setUTCDate(key.getUTCDate() - (29 - diasAtras));
    const fecha = dayStart(dayKey(key.getTime())) + (10 + (i % 8)) * 3600 * 1000; // hora del día
    const nItems = 1 + (i % 3);
    const items = [] as { productoId: number; cantidad: number }[];
    for (let k = 0; k < nItems; k++) items.push({ productoId: prods[(i + k) % prods.length].id, cantidad: 1 + ((i + k) % 3) });

    let pago;
    const clienteCC = clientes.find((c) => c.cuentaCorriente);
    const forma = formas[i % 3];
    let clienteId: number | null = null;
    if (forma === "cuenta_corriente") {
      const cc = clientes.filter((c) => c.cuentaCorriente)[i % clientes.filter((c) => c.cuentaCorriente).length];
      clienteId = (cc ?? clienteCC)?.id ?? null;
      if (clienteId == null) { /* sin cliente CC -> contado */ pago = { forma: "contado" as const }; }
      else pago = { forma: "cuenta_corriente" as const };
    } else if (forma === "tarjeta") {
      if (i % 4 === 0) clienteId = clientes[i % clientes.length].id;
      pago = { forma: "tarjeta" as const, tarjeta: { tipo: i % 2 ? "credito" as const : "debito" as const, marca: ["Visa","Mastercard","Naranja"][i % 3], ultimos4: String(1000 + (i % 8999)).padStart(4, "0").slice(-4) } };
    } else {
      if (i % 5 === 0) clienteId = clientes[i % clientes.length].id;
      pago = { forma: "contado" as const };
    }
    const usuario = i % 2 ? vendUser : adminUser;
    await crearFactura(usuario, { clienteId, items, pago }, { fecha });
  }

  // ---- pagos a cuenta corriente (con los mismos servicios) ----
  for (const c of clientes.filter((x) => x.cuentaCorriente)) {
    // pago parcial del 50% si tiene deuda
    const { saldoCliente } = await import("../lib/services/clientes");
    const saldo = await saldoCliente(c.id);
    if (saldo > 0) {
      const importe = Math.floor(saldo / 2);
      if (importe > 0) await registrarPago(adminUser, c.id, { importe, medio: "transferencia", observacion: "Pago parcial" }, { fecha: Date.now() });
    }
  }

  console.log("Seed OK:", { usuarios: 2, categorias: cats.length, productos: prods.length, clientes: clientes.length, facturas: 50 });
}

main().catch((e) => { console.error(e); process.exit(1); });
