# Integración PlacetoPay WebCheckout — Tienda Demo (Node.js)

Aplicación web desarrollada en **Node.js** y **Express** como solución a la prueba técnica de **Analista de Implementación PlacetoPay**. Implementa una tienda con catálogo, carrito de compras y formulario del pagador integrada con **PlacetoPay WebCheckout** (`https://checkout-test.placetopay.com`) para crear sesiones de pago y consultar su estado final (`APPROVED`, `PENDING` y `REJECTED`).

## Arquitectura y flujo transaccional

1. **Catálogo y carrito (`src/public/index.html`):** el usuario selecciona productos, ajusta cantidades, calcula el total en `COP` y diligencia los datos básicos del pagador.
2. **Creación de sesión (`POST /api/checkout` -> `POST /api/session`):** el backend genera el objeto de autenticación dinámica (`auth`: `login`, `seed`, `nonce` en Base64 y `tranKey` calculado como `Base64(SHA-256(nonce_crudo + seed + secretKey))`), construye la orden y solicita `processUrl` y `requestId` a PlacetoPay.
3. **Redirección y retorno (`src/public/retorno.html`):** el comprador es redirigido a `processUrl` para completar la transacción en el entorno de pruebas y, al regresar a `returnUrl`, el backend consulta `POST /api/session/{requestId}` para obtener el estado actualizado.

## Parámetros mínimos requeridos en `POST /api/session`

* **`auth`:** `login`, `tranKey`, `nonce` y `seed` (ISO 8601).
* **`payment`:** `reference` (identificador único de la orden), `description` y `amount` (`currency` como `"COP"` y `total` numérico).
* **`expiration`:** fecha/hora de expiración en formato ISO 8601 (al menos 5 minutos en el futuro).
* **`returnUrl`:** URL de retorno a la tienda tras finalizar o salir del checkout.
* **`ipAddress` y `userAgent`:** dirección IP y agente de usuario del cliente.

## Comunicación asertiva de resultados al cliente

* **Aprobado (`APPROVED`):**
  > *"Tu pago fue aprobado exitosamente. Hemos confirmado tu orden y procederemos con el alistamiento y despacho de tus productos."*
* **Pendiente (`PENDING`):**
  > *"Tu pago se encuentra pendiente de confirmación por parte de la entidad financiera. Por favor no realices un nuevo pago todavía; puedes usar el botón **Actualizar estado** en unos minutos para verificar el resultado definitivo."*
* **Rechazado (`REJECTED`):**
  > *"Tu transacción fue rechazada o cancelada y no se realizó ningún cobro. Puedes verificar los datos de tu medio de pago o intentarlo nuevamente desde la tienda."*

## Ejecución local

1. Clona el repositorio y entra en la carpeta del proyecto.
2. Instala las dependencias:
   ```bash
   npm install
   ```
3. Crea tu archivo `.env` a partir de `.env.example` y configura tus credenciales de prueba (nunca subas `.env` ni expongas `PLACETOPAY_SECRET_KEY` en el código):
   ```bash
   cp .env.example .env
   ```
4. Inicia el servidor:
   ```bash
   node src/server.js
   ```
5. Abre `http://localhost:3000` en el navegador.

## Evidencias y documentación

* **Flujo aprobado:** `evidencias/aprobado/`
* **Flujo pendiente:** `evidencias/pendiente/`
* **Flujo rechazado:** `evidencias/rechazado/`
* **Peticiones y respuestas (sanitizadas):** `evidencias/peticiones/`
* **Documentación adicional:** `docs/comunicacion-y-parametros.md`