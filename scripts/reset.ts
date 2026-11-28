/* eslint-disable no-console */
import { db } from "../lib/db";
import * as schema from "../lib/db/schema";
async function main(){ for (const t of [schema.movimientosCuenta, schema.movimientosStock, schema.pagos, schema.facturaItems, schema.facturas, schema.clientes, schema.productos, schema.categorias, schema.usuarios]) await db.delete(t); console.log("reset OK"); }
main().catch((e)=>{console.error(e);process.exit(1);});
