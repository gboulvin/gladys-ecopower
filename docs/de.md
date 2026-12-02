# Ecopower

Dynamische Strompreise des belgischen Marktes (flämische Genossenschaft Ecopower) als Gladys-Gerät, Szenen-Auslöser und Dashboard-Widget.

## Funktionsweise

Der dynamische Tarif von Ecopower folgt dem belgischen Day-Ahead-Markt. Ecopower bietet keine öffentliche API, daher liest die Integration die öffentlichen Day-Ahead-Preise von **ENTSO-E** und berechnet **Richtpreise**: `(Spotpreis x Faktor + Marge) x (1 + MwSt.)`. Das ist **nicht Ihre Rechnung**: Stellen Sie Faktor, Marge und MwSt. gemäß Ihrem Ecopower-Vertrag ein. Der Dienst gilt nur für Belgien und braucht eine Internetverbindung (Cloud).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Ecopower** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Legen Sie ein kostenloses Konto auf der [ENTSO-E-Transparenzplattform](https://transparency.entsoe.eu/) an und fordern Sie per E-Mail ein Web-API-Token an (siehe deren Anleitung). Das Token steht unter **My Account Settings**.
2. Fügen Sie im Tab **Konfiguration** das Token ein und stellen Sie MwSt., Spotpreis-Faktor, Marge, Einspeisegebühr (c€/kWh) und die Schwelle „günstig“ ein. Speichern Sie und klicken Sie auf **Verbindung testen**.

## Verwendung

Fügen Sie das Gerät **Ecopower tariff** über den Discovery-Tab hinzu. Seine drei Werte (EUR/kWh, Verlauf wird gespeichert) sind der aktuelle Verbrauchspreis, der aktuelle Einspeisepreis und der Preis der nächsten Stunde. Die Preise werden bei Bedarf von ENTSO-E geholt (etwa alle 6 Stunden und ab 13:30 Uhr, bis die Preise von morgen da sind); auf der Festplatte wird nichts gespeichert.

## Szenen und Dashboards

**Auslöser** (einmal pro Änderung, nie beim Start):

- _Marktpreis wird negativ_: Variablen `price`, `spot_price`.
- _Ein günstiger Zeitraum beginnt_: Der Verbrauchspreis fällt auf die Schwelle oder darunter.
- _Die Preise von morgen sind veröffentlicht_: Variablen `min_price`, `max_price`, `average_price`, `cheapest_start`.

**Aktionen:**

- _Preise aktualisieren_: Ausgaben `slots`, `current_price`.
- _Günstigstes Zeitfenster finden_: Eingabe Dauer und Horizont; Ausgaben `found`, `start`, `end`, `average_price`. Verwenden Sie `found` als Bedingung.

**Widget** _Strompreise_: aktueller Preis und nächste Stunde live, 24-h-Kurve, günstigste zwei Stunden und eine Aktualisieren-Taste.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-ecopower/issues).
