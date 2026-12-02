# Ecopower

Precios dinámicos de la electricidad del mercado belga (cooperativa flamenca Ecopower), como dispositivo de Gladys, disparadores de escena y widget de panel.

## Funcionamiento

La tarifa dinámica de Ecopower sigue el mercado belga day-ahead. Ecopower no ofrece una API pública, así que la integración lee los precios day-ahead públicos de **ENTSO-E** y calcula precios **orientativos**: `(precio spot x factor + margen) x (1 + IVA)`. **No es su factura**: ajuste el factor, el margen y el IVA según su contrato de Ecopower. El servicio solo es válido en Bélgica y requiere conexión a Internet (nube).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Ecopower** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Cree una cuenta gratuita en la [plataforma de transparencia de ENTSO-E](https://transparency.entsoe.eu/) y solicite por correo un token de API web (vea su guía). El token aparece en **My Account Settings**.
2. En la pestaña **Configuración**, pegue el token y ajuste el IVA, el factor del precio spot, el margen, el coste de inyección (c€/kWh) y el umbral «barato». Guarde y pulse **Probar la conexión**.

## Uso

Añada el dispositivo **Ecopower tariff** desde la pestaña de descubrimiento. Sus tres valores (EUR/kWh, historial conservado) son el precio de consumo actual, el precio de inyección actual y el precio de la hora siguiente. Los precios se piden a ENTSO-E cuando hace falta (cada 6 horas aproximadamente, y desde las 13:30 hasta que salgan los de mañana); no se guarda nada en disco.

## Escenas y paneles

**Disparadores** (uno por cambio, nunca al arrancar):

- _El precio de mercado se vuelve negativo_: variables `price`, `spot_price`.
- _Empieza un periodo barato_: el precio de consumo baja al umbral o por debajo.
- _Se publican los precios de mañana_: variables `min_price`, `max_price`, `average_price`, `cheapest_start`.

**Acciones:**

- _Actualizar los precios_: salidas `slots`, `current_price`.
- _Encontrar la franja más barata_: entrada duración y horizonte; salidas `found`, `start`, `end`, `average_price`. Use `found` como condición.

**Widget** _Precios de la electricidad_: precio actual y de la hora siguiente en directo, curva de 24 h, dos horas más baratas y botón de actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-ecopower/issues).
