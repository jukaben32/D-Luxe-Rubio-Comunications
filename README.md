# D' Luxe Rubio Comunications

Sitio público y panel privado para venta de teléfonos nuevos/usados, reparaciones y ventas de mostrador.

## Funciones

- Catálogo público que lee los productos publicados desde Neon.
- Filtros de teléfonos nuevos/usados y consultas por WhatsApp cuando el número está configurado.
- Panel privado en `/admin.html` con resumen, productos, cola de reparaciones, ventas, clientes y ajustes.
- Alta, edición y publicación/ocultado de teléfonos. Publicar un producto lo muestra en la landing si tiene stock.
- Registro de cobros de productos de inventario con precio cobrado y método de pago; el trigger de Neon descuenta inventario.
- Cobros de reparaciones, piezas y servicios con descripción, cantidad, precio, cliente, método de pago y referencia opcional de comprobante.
- Historial interno de caja. La referencia NCF/e-CF se guarda como dato; el panel no emite comprobantes fiscales.
- Actualización de estados de reparaciones y registro de nuevos pedidos desde el formulario público.

## Variables de entorno en Vercel

`DATABASE_URL` ya está conectada desde Neon. Para habilitar el login del panel, agrega también en el proyecto de Vercel:

- `ADMIN_PASSWORD`: una contraseña larga y exclusiva para este panel.
- `ADMIN_SESSION_SECRET`: secreto aleatorio de al menos 32 bytes. Puedes generarlo en tu terminal con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

Aplica ambos valores a **Production, Preview y Development** y vuelve a desplegar. No los pongas en el HTML, el repositorio ni el chat. El panel usa una cookie firmada, HTTP-only, SameSite Strict y con expiración de ocho horas. Las operaciones de productos, ventas, clientes, ajustes y reparaciones administrativas exigen una sesión válida. Para cerrar el acceso, cambia `ADMIN_PASSWORD` o `ADMIN_SESSION_SECRET` en Vercel y despliega de nuevo.

Si no se configuran las dos variables, `/admin.html` mostrará la guía de configuración y no aceptará escrituras.

## Esquema de Neon

El proyecto de producción ya contiene las tablas `ajustes`, `productos`, `clientes`, `reparaciones`, `ventas` y la vista `resumen_panel`. La app consume el esquema existente descrito en la documentación de despliegue de Neon. `sql/schema.sql` es el archivo de arranque histórico del prototipo y **no debe ejecutarse en el proyecto Neon actual**. Mantén la copia canónica del esquema/funciones de producción junto al proyecto Neon.

## WhatsApp Business

En Vercel, cuando la app de Meta esté lista, define:

- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`

Callback de webhook: `https://d-luxe-rubio-comunications.vercel.app/api/whatsapp/webhook`.

El endpoint valida la verificación GET y la firma HMAC de notificaciones POST. Para guardar o responder mensajes falta definir el historial de conversaciones y el flujo de envío con Meta; las credenciales solo deben vivir en Vercel. El botón de WhatsApp público se activa cuando guardes el número real en **Panel → Ajustes**.

## Despliegue

Vercel despliega desde la rama `main`; no se requiere paso de build para servir los archivos estáticos. Las funciones bajo `api/` se ejecutan como funciones Node.js de Vercel.
