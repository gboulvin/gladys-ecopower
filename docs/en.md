# Ecopower

Dynamic electricity prices of the Belgian market (Flemish cooperative Ecopower), as a Gladys device, scene triggers and a dashboard widget.

## How it works

Ecopower's dynamic tariff follows the Belgian day-ahead market. Ecopower does not publish a public API, so the integration reads the public **ENTSO-E** day-ahead prices and computes **indicative** prices: `(spot price x factor + margin) x (1 + VAT)`. They are **not your invoice**: set the factor, margin and VAT from your Ecopower contract. The service is Belgium only and needs an Internet connection (cloud).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Ecopower** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Create a free account on the [ENTSO-E Transparency Platform](https://transparency.entsoe.eu/), then ask for a Web API token by email (see their guide). The token appears under **My Account Settings**.
2. In the **Configuration** tab, paste the token and set the VAT, the spot price factor, the margin and the injection fee (c€/kWh), and the "cheap" threshold. Save, then click **Test the connection**.

## Usage

Add the **Ecopower tariff** device from the discovery tab. Its three features (EUR/kWh, history kept) are the consumption price now, the injection price now and the price of the next hour. Prices are fetched from ENTSO-E when needed (about every 6 hours, and from 1:30 pm until tomorrow's prices are out); nothing is stored on disk.

## Scenes and dashboards

**Triggers** (fired once per change, never at startup):

- _Market price turns negative_: variables `price`, `spot_price`.
- _A cheap period starts_: the consumption price drops to the threshold or below.
- _Tomorrow's prices are published_: variables `min_price`, `max_price`, `average_price`, `cheapest_start`.

**Actions:**

- _Refresh the prices_: outputs `slots`, `current_price`.
- _Find the cheapest window_: input duration and horizon; outputs `found`, `start`, `end`, `average_price`. Use `found` as a condition.

**Widget** _Electricity prices_: live price and next hour, a 24 h chart, the cheapest two hours and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-ecopower/issues).
