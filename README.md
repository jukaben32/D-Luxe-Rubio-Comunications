# D' Luxe Rubio Comunications

Tienda responsive para venta de telefonos nuevos/usados y reparaciones, con una vista administrativa de demostracion.

## Incluye

- Catalogo publico con filtros por estado.
- Acciones de contacto por WhatsApp (enlace directo; sustituye el numero de ejemplo en `index.html`).
- Vistas de ejemplo para inventario, clientes y ordenes.
- Funciones serverless en `/api` para consultar productos, recibir solicitudes de reparacion y validar el webhook de WhatsApp.
- Esquema PostgreSQL inicial para Neon en `sql/schema.sql`.

## Preparar Neon

1. Crea un proyecto Neon dedicado a esta tienda.
2. Copia la cadena de conexion **pooled** del branch principal y guardala como `DATABASE_URL` en las variables de entorno de Vercel.
3. Ejecuta `sql/schema.sql` una vez en el SQL Editor del proyecto Neon.
4. No agregues la cadena a archivos del repositorio ni a variables publicas del navegador.

## Preparar Meta WhatsApp Cloud API

En la configuracion del proyecto de Vercel define, cuando tengas la app de Meta:

- `WHATSAPP_VERIFY_TOKEN`: valor aleatorio que tambien ingresaras al configurar el webhook de Meta.
- `WHATSAPP_APP_SECRET`: secreto de la app de Meta, usado para comprobar firmas.
- `WHATSAPP_ACCESS_TOKEN`: token de acceso del sistema/empresa.
- `WHATSAPP_PHONE_NUMBER_ID`: identificador del numero de WhatsApp Business.

Webhook callback: `https://TU-DOMINIO/api/whatsapp/webhook`

La implementacion actual permite la verificacion GET y valida la firma de las notificaciones POST antes de guardar mensajes entrantes. Aun hay que seleccionar los campos de webhook en Meta y conectar el flujo de respuestas/salidas. Nunca publiques tokens en el frontend.

## Desarrollo y despliegue

El sitio raiz es estatico y las funciones `api/*.js` se ejecutan en Vercel. Conecta el repositorio a Vercel desde el proyecto; no se requiere comando de build para servir `index.html`.

## Antes de usarlo con clientes

El dashboard es una maqueta de interfaz: no tiene autenticacion ni escribe inventario/ventas. No lo uses como panel privado de produccion hasta agregar autenticacion, autorizacion por rol y persistencia. Las APIs de productos y reparaciones ya tienen una base de conexion con Neon, pero necesitan variables de entorno y tablas creadas antes de funcionar.
