<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme-title-dark.webp" />
  <img src="docs/images/readme-title-light.webp" alt="Casora: a calm dashboard for Home Assistant, room by room. Sets itself up. Visual studio. No YAML." />
</picture>

[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FSH1FT-W%2Fcasora%2Fmain%2Fcustom_components%2Fcasora%2Fmanifest.json&query=%24.version&label=version&style=flat-square&color=94603B&labelColor=3A322B)](https://github.com/SH1FT-W/casora/releases/latest)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.9%2B-94603B?style=flat-square&labelColor=3A322B&logo=homeassistant&logoColor=white)](https://www.home-assistant.io)
[![Marketplace](https://img.shields.io/badge/Marketplace-default-94603B?style=flat-square&labelColor=3A322B)](https://hacs.xyz)

<a href="https://sh1ft-w.github.io/casora"><b>Website</b></a>&emsp;<a href="#get-started">Get started</a>&emsp;<a href="#using-it">Using it</a>&emsp;<a href="#studio">Studio</a>&emsp;<a href="CHANGELOG.md">Changelog</a>

</div>

<br/>

A calm, photo-backed dashboard for Home Assistant that **sets itself up**. Casora reads your device registry, puts every device into its room and builds a layout each for desktop, wall tablet and phone. You shape the rest in **Casora Studio**, a visual editor in the sidebar. No YAML.

Casora builds on two cards from the Marketplace, **UI eXtension (UIX)** and **button-card**, and needs dashboards in storage mode, the default.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/casora-desktop-dark.webp" />
    <img src="docs/images/casora-desktop-light.webp" alt="The Casora home view on a desktop display: the house photo, weather, the badges for security, climate, lighting and energy, and the device tiles." />
  </picture>
</p>

<a id="what-a-tap-shows-you"></a>
## What you get

Every popup puts the one thing you opened it for in the middle, usually a large dial, with scenes and modes as round buttons around it and lists beside it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme-popups-dark.webp" />
    <img src="docs/images/readme-popups-light.webp" alt="Three Casora popups: floor heating on a phone, the blinds on a desktop display and lighting on a phone, each with its dial and the list beside or below it." />
  </picture>
  <br/><sub>Heating and lighting on the phone, blinds on the desktop: one dial each.</sub>
</p>

| You have | The popup puts first |
|:--|:--|
| Lights and light groups | Brightness on a dial, Warm, Neutral, Cold and Color, every room with its switch |
| Thermostats and heating | Temperature on a dial, or − and + |
| Blinds and covers | Position on a dial, Open and Close around it |
| Fans, air purifiers, media players | A dial as well, the volume for media, and songs with a seek bar |
| Room climate | Temperature, humidity or air quality, and when to open or close a window |
| Washer, dryer, dishwasher, 3D printer, robot vacuum and mower, coffee machine, car, e-bike | How far, and when it is done |
| Alarm, doors and windows, locks, batteries, updates | A ring in pieces, green when all is well |
| Weather | Today's low to high on the ring, the next hours and 7 days |
| Plants | Soil moisture on the dial, and what the plant needs in plain words |
| Car fuel | When to refuel, and the cheapest station nearby on a map |
| Cameras, doorbells, Frigate, calendar, waste collection, football, lists | Their picture or table |

Anything else gets the **Universal tile** or an **own badge**, each with a popup you assemble, or any Home Assistant card as a custom tile. More devices come as Community cards (see [Good to know](#good-to-know)).

**New in 26.11:** popups rebuilt around one dial, a search for rooms, devices and scenes, export and import of whole dashboards, twelve screensavers for wall tablets, four new designs, new tiles and community cards (heat pump, CO detector, Smart Meter, Smart Heating Control), and Casora is in the Marketplace. Every change in the [changelog](CHANGELOG.md).

<a id="get-started"></a><a id="install"></a><a id="set-up"></a>
## Get started

[![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=SH1FT-W&repository=casora&category=integration)

You need **Home Assistant 2026.9** or newer, [UI eXtension](https://github.com/Lint-Free-Technology/uix) (the successor to card-mod; use it instead of card-mod, not both) and [button-card](https://github.com/custom-cards/button-card). An **AI task** in Home Assistant is optional, for the AI features.

1. **Install it.** Search for **Casora** under **Settings > Marketplace** (called HACS before Home Assistant 2026.11), download it together with **UI eXtension** and **button-card** if you don't have them yet, and restart Home Assistant.
2. **Add the integrations.** Under **Settings > Devices & services > Add integration** add **Casora**, and **UI eXtension** if it isn't added yet. UIX does nothing until it is added there.
3. **Open Casora Studio** in the sidebar. It checks the requirements and links you to anything missing.
4. **Pick a look and your rooms.** The setup assistant asks for the design, the font and which rooms get a page. Your Home Assistant areas are the starting point.
5. **Fill your rooms.** Automatically, with AI (which also places devices without a room and names tiles, after a cost estimate) or empty. A preview shows what goes where before anything is created.

Casora creates its helpers and registers its dashboard resources itself; nothing is written into your configuration. Updates arrive through the Marketplace. Step by step in the [guide](docs/guide.md#the-setup-assistant).

<details>
<summary>Install by hand</summary>

1. Download the [latest release](https://github.com/SH1FT-W/casora/releases) and copy its `custom_components/casora` folder into `/config/custom_components/`.
2. Install UIX and button-card if you don't have them yet, then restart Home Assistant.

To update, replace the folder with the new release and restart. New versions show up under **Settings > Updates**.

</details>

<details>
<summary>Coming from Hemma</summary>

Casora finds your Hemma dashboards, Hemma 1 (YAML) and Hemma 2 (Hemma Studio), and carries over rooms, tiles, the phone layout and your own cards.

1. **Make a backup** in Home Assistant, just to be safe.
2. **Install Casora** and open the Studio. It lists everything that will move.
3. **Choose** for each tile you changed: keep yours, take Casora's, or let AI merge the two.

Casora builds a new dashboard next to your old one and saves a copy of the original first. Your own JS modules, customised popups and folders your automations write to are kept as they are. More in the [guide](docs/guide.md#moving-from-hemma).

</details>

<a id="using-it"></a>
## Using it

| You do | Casora does |
|:--|:--|
| Tap the icon of a tile | Switches the device |
| Tap the rest of the tile | Opens its popup |
| Press and hold a tile (right-click on desktop) | A quick menu at the tile: the main action, brightness, position, temperature or volume, timers like "off in 30 minutes", history, the device and Edit tile |
| Pull down on Home (phone), Cmd+K or Ctrl+K (desktop) | Searches rooms, devices and scenes; switch or start them right in the list |
| Open the bell | What needs attention: open doors, low batteries, finished appliances, updates and Home Assistant's notifications |

Unlock and Open door always ask before they act; the alarm asks before it turns off (not during its entry countdown) and before it arms (always in the quick menu, from the popup when something is open, which Casora names). Any other tile can ask too.

<a id="studio"></a>
## Studio

Rooms, tiles, badges and popups, changed in place with a live preview for desktop, tablet and phone. Tap anything in the preview to change it beside it, press and hold to try the real popup.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/casora-studio-dark.webp" />
    <img src="docs/images/casora-studio-light.webp" alt="Casora Studio: the home view in the live preview, with the switches for desktop, tablet and phone, light and dark, and a tile slot to add." />
  </picture>
</p>

- **Nothing is written until you click Save.** A draft survives a reload, and every save becomes a version: 30 per dashboard, each one can be previewed and restored.
- **New devices find their place.** The device assistant spots what is new and suggests room and tile.
- **Export and import.** Save a dashboard as a file, with photos and settings if you like. On import Casora shows a preview, maps missing devices and asks before it replaces anything.
- **Seven designs,** each light and dark: **Casora** (warm linen), **Casora Nebel** (cool gray with a teal accent), **Casora Glas** (frosted glass over your room photos, opaque in performance mode for older tablets), **Casora Salbei** (sage green), **Casora Marine** (sand and navy blue), **Casora Dämmerung** (gray lilac with a coral accent) and **Casora Farbe** (tiles that are on glow in the color of their device).
- **Screensavers for wall tablets.** Twelve of them, from sky, word clock and weather to cameras and the month calendar, under **Settings › Screensaver**; they can take turns and move a few pixels against burn-in.

<details>
<summary>More pictures</summary>
<br/>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme-screens-dark.webp" />
    <img src="docs/images/readme-screens-light.webp" alt="Casora on three screens side by side: a bathroom on a desktop display, the home view on a wall tablet and the phone layout." />
  </picture>
  <br/><sub>Desktop, wall tablet and phone, each with its own layout.</sub>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/design-casora-dark.webp" /><img src="docs/images/design-casora-light.webp" width="32%" alt="The Casora design: warm linen tiles on a desktop display and a phone." /></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/design-nebel-dark.webp" /><img src="docs/images/design-nebel-light.webp" width="32%" alt="The Casora Nebel design: cool grey tiles with a petrol accent." /></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/design-glas-dark.webp" /><img src="docs/images/design-glas-light.webp" width="32%" alt="The Casora Glas design: frosted glass tiles over the room photo." /></picture>
<br/><sub>Casora, Casora Nebel and Casora Glas.</sub>
</p>

</details>

## Your data

- **No cloud.** Casora runs inside your Home Assistant: no account, no analytics, no telemetry. Dashboards, versions and settings are part of its regular backups.
- **AI only if you ask.** With an AI task set up, Casora can place and name devices and adds helpers such as an energy, heating and ventilation coach, camera descriptions or a plant doctor. They run on your own provider, show a cost estimate first and all start switched off.
- **Online only for what you use:** AI, integration logos from `brands.home-assistant.io`, the check for new Casora releases on GitHub and, if you use them, fuel prices, chargers nearby, the football table and the status of your card requests. The full list is in the [guide](docs/guide.md#privacy-in-detail).

<a id="good-to-know"></a>
## Good to know

- **Community cards** (Frigate camera, Reolink doorbell, Velair thermostat, Smart Heating Control, chart, pet tracker, Bring! shopping list, kettle, area map, CO detector, Smart Meter, TV remote) ship with Casora but only appear in **Add a tile** once you add them under **Community** in the Studio. Nothing is downloaded from outside your Home Assistant.
- **Missing a card?** Request it in the Studio under **Community > Request a card**. Casora prepares a GitHub issue without entity names, rooms or places, shows you the text and you submit it yourself. The Studio then shows where it stands.
- **After an update** Casora brings your dashboards up to its new templates and saves a version first. Templates you changed yourself stay as they are. It never restarts Home Assistant on its own.
- **Versions** are `YY.M.N`: year, month and the number of the release in that month. The jump from 1.6.0 was intended.

<details>
<summary>Troubleshooting</summary>

- **Something old after an update.** Open the dashboard in Casora Studio and click **Save**; that brings in the current templates.
- **A tile says "Device missing".** The device behind it no longer exists in Home Assistant. See the [guide](docs/guide.md#when-a-device-is-missing).
- **Layout looks wrong on one device.** Open the dashboard there with `?casora_diag` added to the address (or tap the page title five times quickly) and copy the display diagnosis.

When you open an [issue](https://github.com/SH1FT-W/casora/issues), add the diagnostics from the Studio (**⋯ > Help > Copy diagnostics**): versions and counts only, no names. More answers in the [FAQ](docs/guide.md#faq-and-troubleshooting).

</details>

<details>
<summary>Documentation</summary>

- [Guide](docs/guide.md): setup assistant, Studio, looks, moving from Hemma, rewind, AI features, FAQ, actions
- [Advanced YAML](docs/ADVANCED.md): tuning Casora dashboards by hand (installing without the integration is not supported)
- [Contributing](docs/contributing.md): pull requests and screenshots
- [Changelog](CHANGELOG.md), also in [German](CHANGELOG.de.md)

</details>

<details>
<summary>Thanks</summary>

Casora gets better with every bug report, every idea and every pull request. A big thank you to:

- [**@stalakerob**](https://github.com/stalakerob): the most reports of all. The chart card and its heatmap, the Universal tile, own badges with their own popups, the energy flow, entity lists, Frigate streams, the room search, the volume step, the room climate per room type with its own comfort rules and a popup for the garden, "show when" for own badges, and the sharp look at Casora's battery use.
- [**@Westerloer**](https://github.com/Westerloer): navigation, energy, blinds, climate, network, the history, the weather warnings, new lamps in the lights overview and energy over longer periods, always with clear steps to reproduce.
- [**@srsly88**](https://github.com/srsly88): from the very first issue on. Fuel prices, plants, waste and the phone layout, the smoke detector list and the UniFi network popup, and a sharp eye on every corner of the new popups.
- [**@ejetzass**](https://github.com/ejetzass): the most pull requests of all. Camera alerts, the 12-hour clock in the Studio, doorbell times, the white tone in mixed rooms, Reolink visitor doorbells, a wall tablet that closes popups when idle, keyboard focus in popups, a whole series of screensaver ideas (moon on the sky arc, calmer burn-in wander, two calendar weeks, the day line), faster tests and a sturdier test setup, each with a test that proves it.
- [**@Birdy2019**](https://github.com/Birdy2019): the security badge, blinds and gates that count as closed, the update badge, the date under the clock, swiping between rooms, the waste bin you confirm as put out, the media tile and the rooms in the menu bar.
- [**@vitidron**](https://github.com/vitidron): tireless testing of the Reolink doorbell, plus the Tractive, dishwasher and script button wishes, the Blinds badge that stays on Home and the climate module.
- [**@andreasgoetzke**](https://github.com/andreasgoetzke): the feels-like temperature, the weather curves and the e-bike live battery.
- [**@chrischtili**](https://github.com/chrischtili): copying whole dashboards, scripts on a tile and the Bring! shopping list.
- [**@gekberlin**](https://github.com/gekberlin): the thermostat and Velair extensions, the calendar card, the wish for clear robot vacuum errors, the Smart Heating Control card and a layout for small 4 to 7 inch displays.
- [**@daxy01**](https://github.com/daxy01): the Scenes badge on the phone's Home and the report that kept family phones from being locked out by a scene check meant for admins only.
- [**@DarkWing982**](https://github.com/DarkWing982): finding the German words left in other languages, together with @daxy01.
- [**@Strako80**](https://github.com/Strako80): smoke, water and motion detectors under Security and wrong energy values.
- [**@domemshur**](https://github.com/domemshur): the Music Assistant wish and the category headings in phone rooms.
- [**@Tokisuve**](https://github.com/Tokisuve): the smart meter card wish for electricity and gas.
- [**@WhiteFawkes**](https://github.com/WhiteFawkes), [**@customstudioyandexru**](https://github.com/customstudioyandexru), [**@dnestico**](https://github.com/dnestico): the Studio undo, the kettle card, Cyrillic room names and the wish that started the Frigate card.

</details>

## License

[MIT](LICENSE). Casora is built on [Hemma](https://github.com/willsanderson/Hemma) by [Will Sanderson](https://github.com/willsanderson), which grew out of [Homio](https://github.com/iamtherufus/Homio) by [@iamtherufus](https://github.com/iamtherufus); the original Hemma copyright notice is kept. Thank you both.

<sub>Casora is an independent project and is not affiliated with Home Assistant or Nabu Casa.</sub>

<br/>

<div align="center">
<a href="https://sh1ft-w.github.io"><img src="https://sh1ft-w.github.io/readme/footer.png" width="640" alt="All SH1FT-W projects"></a>
<br/>
<sub>More open source for Home Assistant and the Mac at <a href="https://sh1ft-w.github.io">sh1ft-w.github.io</a></sub>
<br/>
<sub>Like this project? <a href="https://buymeacoffee.com/sh1ft_w">Buy me a coffee</a></sub>
</div>
