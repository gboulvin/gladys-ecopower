# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.0] - 2026-12-02

### Added

- First version of the Ecopower integration, created from the Gladys JavaScript template.
- Tariff device: consumption price, injection price and next-hour price in EUR/kWh, from the ENTSO-E Belgian day-ahead prices (indicative: factor, margin and VAT are configurable).
- Scene triggers: market price turns negative, a cheap period starts, tomorrow's prices are published.
- Scene actions: refresh the prices, find the cheapest window.
- Dashboard widget with live prices, a 24 h chart, the cheapest two hours and a refresh button.
- "Test the connection" button in the configuration, manifest texts and documentation in English, French, German and Spanish.

### Changed

- Declared as a cloud, Belgium-only integration (`countries: ["BE"]`, Gladys 5.3.0 or later).

### Removed

- The template's demonstration devices, weather provider and demo scene entries.

[Unreleased]: https://github.com/gboulvin/gladys-ecopower/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-ecopower/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-ecopower/releases/tag/v1.1.0
