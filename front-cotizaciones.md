# Requerimientos e Integración Frontend: Módulo de Cotizaciones — Venus

Este documento describe detalladamente todos los cambios, vistas, componentes e integraciones necesarios en el **Frontend** para dar soporte al nuevo módulo y flujo de **Cotizaciones**.

---

## 1. Resumen de Cambios en Frontend

| Área / Vista | Componente | Acción Requerida |
| :--- | :--- | :--- |
| **Ventana de Facturación** | Botón secundario | Agregar botón **"Emitir Cotización"** junto al botón "Emitir Factura". |
| **Navegación / Menú Principal** | Nueva Pestaña / Submenú | Añadir la sección **"Cotizaciones"** dentro del módulo de Facturación/Ventas. |
| **Módulo de Cotizaciones** | Tabla / Listado | Vista de cotizaciones registradas con filtros (estado, fechas, búsqueda por cliente). |
| **Módulo de Cotizaciones** | Acciones por fila | Botones: **"Cargar en Editor" / "Editar"**, **"Emitir Factura"**, **"Eliminar"**. |
| **Ventana de Facturación / Editor** | Modal de Alerta Inteligente | Si al cargar o emitir una cotización un producto de stock ya no está disponible, mostrar modal para **convertirlo a Encargo** manteniendo todos sus parámetros. |

---

## 2. Cambios en la Ventana de Facturación

### 2.1 Botón "Emitir Cotización"
Actualmente la ventana de facturación permite configurar:
- Selección de Cliente (Registrado de BD o Venta Rápida con nombre/apellido/teléfono).
- Ítems seleccionados (Encargos de catálogo / personalizados o Productos de Stock).
- Opciones de Entrega (Retiro en tienda o A domicilio con dirección).
- Opciones de Garantía y Pagos.

**Comportamiento del botón "Emitir Cotización":**
1. Recoge exactamente el mismo objeto JSON que se envía para crear facturas (`FacturaCreateIn`).
2. Realiza la llamada HTTP:
   ```http
   POST /api/v1/cotizaciones
   Authorization: Bearer <TOKEN>
   Content-Type: application/json
   ```
3. Muestra notificación de éxito (Toast: *"Cotización guardada exitosamente con ID: L-cot-xxxx"*).
4. Limpia el formulario o redirige a la sección de Cotizaciones según la preferencia del usuario.
5. **No afecta inventario** ni dispara órdenes de producción.

---

## 3. Nueva Sección: Vista de Cotizaciones

### 3.1 Listado de Cotizaciones
- **Endpoint consumido:** `GET /api/v1/cotizaciones?search=&estado=pendiente&limit=50&offset=0`
- **Columnas de la tabla:**
  1. **ID Cotización** (ej: `L-cot-8a9b2c`).
  2. **Fecha de Creación** (formateada localmente).
  3. **Cliente** (Nombre y apellido, o cliente rápido).
  4. **Total Presupuestado** (RD$ / Moneda configurada).
  5. **Cantidad de Ítems** (ej: `3 ítems`).
  6. **Estado** (Badge visual: `Pendiente` en amarillo/azul, `Facturada` en verde, `Cancelada` en gris).
  7. **Acciones:**
     - 👁️ **Cargar en Editor / Modificar**: Abre la ventana de facturación pre-llenada con los datos de esta cotización.
     - ⚡ **Emitir Factura Directa**: Intenta facturar inmediatamente.
     - 🗑️ **Eliminar**: Confirma y elimina la cotización (`DELETE /api/v1/cotizaciones/{id}`).

---

## 4. Flujo de Carga e Hidratación en el Editor de Facturas

Cuando el usuario hace clic en **"Cargar en Editor"** sobre una cotización:

1. El frontend consulta: `GET /api/v1/cotizaciones/{id}`.
2. La API responde con:
   - `datos`: Objeto JSON idéntico al formulario de facturación.
   - `items_verificacion_stock`: Lista en tiempo real que indica si cada ítem de stock en la cotización sigue disponible en el almacén:
     ```json
     [
       {
         "stock_id": "L-stk-101",
         "nombre": "Sillón Nórdico",
         "cantidad_cotizada": 2,
         "cantidad_disponible": 0,
         "existe": false,
         "suficiente": false
       }
     ]
     ```
3. El frontend puebla todos los campos del formulario de facturación:
   - Cliente seleccionado o campos de venta rápida.
   - Ítems en la grilla con sus cantidades, telas, materiales, descripciones, subtotales e imágenes.
   - Checkbox de entrega a domicilio y dirección.
   - Selección de garantía.
4. El formulario almacena en memoria el `cotizacion_id_activa = "{id}"` para saber que se está trabajando sobre una cotización existente.

---

## 5. Modal de Conversión de Stock a Encargo

### 5.1 ¿Cuándo debe activarse?
- **Escenario A (Al cargar la cotización):** Si `items_verificacion_stock` contiene algún ítem con `suficiente: false`.
- **Escenario B (Al presionar Emitir Factura):** Si el backend retorna un error `409 Conflict` indicando que el stock se agotó recientemente.

### 5.2 Comportamiento de la Interfaz:
Muestra un cuadro de diálogo modal:
> **Stock No Disponible**
> El producto en stock **"[Nombre del Ítem]"** ya no cuenta con existencias suficientes en almacén (Disponible: 0, Requerido: 2).
> 
> ¿Deseas convertir este ítem en un **Encargo de Fabricación Personalizado** manteniendo todos sus parámetros (tela, material, catálogo, precio y diseño)?
> 
> `[ Convertir a Encargo ]`   `[ Quitar Ítem ]`   `[ Cancelar ]`

### 5.3 Acción al presionar "Convertir a Encargo":
1. El ítem en el estado local del frontend cambia de `tipo: "stock"` a `tipo: "encargo"`.
2. Se remueve la propiedad `stock_id` (o se asigna `null`).
3. Se conservan intactos: `catalogo_id`, `nombre`, `tela` / `color`, `material`, `descripcion`, `subtotal`, `image_id` e `imagenes_apoyo`.
4. El ítem pasa a mostrarse en la interfaz como un encargo listo para enviar a la cola de trabajos una vez que se emita la factura.

---

## 6. Emisión de Factura desde Cotización

Cuando el usuario decide facturar la cotización:
- **Endpoint consumido:** `POST /api/v1/cotizaciones/{id}/emitir-factura`
- **Request Body (Opcional - para overrides):**
  ```json
  {
    "monto_pagado": 15000.0,
    "pago_parcial": 1,
    "entrega_domicilio": true,
    "direccion_entrega": "Calle Las Palmas #45, Santo Domingo"
  }
  ```
- **Respuesta Exitosa (201 Created):**
  Retorna la factura creada con sus ítems y asignación a `cola_trabajos`.
  El frontend puede mostrar la opción de descargar factura en PDF/PNG y actualizar el estado de la cotización a `Facturada`.

---

## 7. Resumen de Endpoints Disponibles para Frontend

```http
# 1. Crear cotización
POST /api/v1/cotizaciones
Body: FacturaCreateIn

# 2. Listar cotizaciones con filtros
GET /api/v1/cotizaciones?search={texto}&estado={pendiente|facturada}&limit=50&offset=0

# 3. Obtener cotización completa con estado de stock en tiempo real
GET /api/v1/cotizaciones/{id}

# 4. Actualizar/Guardar cambios en cotización
PUT /api/v1/cotizaciones/{id}
Body: CotizacionUpdateIn

# 5. Eliminar cotización
DELETE /api/v1/cotizaciones/{id}

# 6. Convertir cotización a factura
POST /api/v1/cotizaciones/{id}/emitir-factura
Body (opcional): CotizacionEmitirFacturaIn
```
