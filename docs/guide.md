# Casora guide

Everything the [README](../README.md) leaves out: setting up, the Studio, moving from Hemma, the AI features, troubleshooting and the actions Casora adds to Home Assistant.

**Contents**

- [Install](#install)
- [The setup assistant](#the-setup-assistant)
- [Working in Casora Studio](#working-in-casora-studio)
- [Looks and fonts](#looks-and-fonts)
- [Screensaver](#screensaver)
- [What Casora recognises](#what-casora-recognises)
- [Moving from Hemma](#moving-from-hemma)
- [Removing Hemma](#removing-hemma)
- [Using the dashboard](#using-the-dashboard)
- [Community cards](#community-cards)
- [When a device is missing](#when-a-device-is-missing)
- [Rewind: going back to an earlier version](#rewind-going-back-to-an-earlier-version)
- [Updates](#updates)
- [AI features (optional)](#ai-features-optional)
- [Set up with your own assistant over MCP](#set-up-with-your-own-assistant-over-mcp)
- [Let an AI change Casora Studio settings](#let-an-ai-change-casora-studio-settings)
- [Use your own assistant for Casora's AI features](#use-your-own-assistant-for-casoras-ai-features)
- [Privacy in detail](#privacy-in-detail)
- [FAQ and troubleshooting](#faq-and-troubleshooting)
- [Actions](#actions)

## Install

You need **Home Assistant 2026.9** or newer with dashboards in storage mode (the default), plus two frontend cards from the Marketplace:

| | |
|---|---|
| [**UI eXtension (UIX)**](https://github.com/Lint-Free-Technology/uix) | Required. The successor to card-mod. After downloading, restart and add it under Settings → Devices & services → Add integration → **UI eXtension**. Use it instead of card-mod, not both. |
| [**button-card**](https://github.com/custom-cards/button-card) | Required. |
| An **AI task** in Home Assistant | Optional, for the [AI features](#ai-features-optional). |

1. Open the **Marketplace** (Settings → Marketplace; called HACS before Home Assistant 2026.11) and search for **Casora**. The button in the [README](../README.md#install) opens it in one click.
2. **Download Casora**, together with UIX and button-card if you don't have them yet, then **restart Home Assistant** once.
3. **Add the integrations** under Settings → Devices & services → Add integration: **Casora**, and **UI eXtension** if it isn't added yet. UIX does nothing until it is added there.
4. **Open Casora Studio** in the sidebar.

Casora checks the requirements when you first open the Studio and links you to anything missing. Casora creates its helpers and registers its dashboard resources itself; its actions and designs come with the integration, so nothing is written into your configuration.

**Without the Marketplace:** download the [latest release](https://github.com/SH1FT-W/casora/releases), copy its `custom_components/casora` folder into `/config/custom_components/`, restart and add the integration. New versions then show up under Settings → Updates in Home Assistant, and you install them the same way.

## The setup assistant

The first time you open Casora Studio, it greets you with a short welcome. The setup assistant then walks you through these pages. **Back** works on every page, and nothing is created until the end.

1. **Choose your look.** *Casora* is the default: warm linen, soft shadows and big round corners. *Casora Nebel* is the same design in cool gray with a teal accent, *Casora Glas* puts frosted glass over your room photos, and *Casora Salbei*, *Casora Marine*, *Casora Dämmerung* and *Casora Farbe* recolor Casora. The look is applied the moment you pick it. More in [Looks and fonts](#looks-and-fonts).
2. **Choose your font.** *Inter* is Casora's font. *Hanken Grotesk* is a little rounder, and *System font* uses the device's own (SF Pro on Apple devices). Each option shows a large specimen.
3. **Smooth on every screen.** *Automatic* lets each device choose for itself, *All effects* keeps glass, blur and depth everywhere, and *Reduced effects* uses clear panels for older tablets. With *Automatic*, older wall tablets switch to reduced effects on their own.
4. **Existing dashboard found.** This page only appears if Casora finds something to bring along: a Hemma dashboard (*Take over from Hemma*, see [Moving from Hemma](#moving-from-hemma)) or a Casora dashboard in YAML (*Import YAML dashboard*). Each is shown as a live preview. *Start from scratch* continues with the steps below.
5. **Choose your rooms.** Each room gets its own page, and *Home* is always included. The list comes from your Home Assistant areas. If you have none yet, Casora suggests a few to start with. You also name the dashboard here.
6. **Fill your rooms.**
   - **Set up automatically:** your devices go into their rooms, sorted and grouped.
   - **✦ Set up with AI:** like automatic, but AI also places devices that have no room and gives tiles clear names. Casora shows a cost estimate first.
   - **Start empty:** the rooms stay empty and you add tiles yourself in the Studio.
7. **Check.** A preview shows what goes where. Untick anything you don't want before it is created.
8. **Your dashboard is ready.** A summary shows the look and whether a phone layout was made. From here you can turn on **Use as default dashboard** (it then opens first in the browser and in the app, and phones switch to the phone layout by themselves) and start editing.

You can run the assistant again at any time from the Studio's ⋯ menu (**Setup assistant…**).

## Working in Casora Studio

Everything after the first setup happens in the Studio: rooms and room photos, tiles and their fields, badges, popups, scenes and the phone layout. The preview is the editor: click a title, badge or tile in the live preview and its settings open beside it (on a phone, tap it and they open in a sheet from below). The preview switches between desktop, tablet and phone.

- **The toolbar** has **Rooms** (switch, add and arrange rooms), **Content** (everything in the open room, including what the preview doesn't show right now), **+** (add a tile), **Settings** and **Community**. On a phone the bar at the bottom has **Rooms**, **Content**, **+**, **Look & feel** and **Settings**. **Search…** (⌘K or Ctrl+K) finds rooms, tiles, devices, settings and actions.
- **Nothing is written until you save.** **Save** keeps the Studio open, **Done** saves and opens the dashboard. An unsaved draft survives a reload, and leaving asks before anything is discarded. The clock next to Undo opens [Rewind](#rewind-going-back-to-an-earlier-version).
- **The dashboard's name** at the top opens the dashboard menu: switch to another dashboard or create one, and for this dashboard **Rename…**, **Icon…**, **Open on phone…**, **Phone layout** and **Delete…**.
- **The ⋯ menu** contains **Move from Hemma…**, **Device assistant…**, **Import from YAML…**, **Setup assistant…**, **Studio tour**, **Keyboard shortcuts** and **Help…**. On a phone it also holds **Community cards…**.

**Settings** opens a start page with a search and nine tiles. Each tile shows its settings right away, each with a short sentence on what it does; rarely needed ones sit under **Advanced** at the end of the tile. Entries marked *Only this dashboard* change only the dashboard you are editing; everything else applies to all your Casora dashboards.

| Tile | What you set there |
|---|---|
| **Look & feel** | The design of all dashboards, and this dashboard's clock and font. Advanced: the top bar and badges. |
| **Tapping & tablet** | What holding a tile and tapping a badge do, when busy tiles move to the front, going back to Home on a wall tablet and its battery (off by default: a small battery at the top right and a bell entry when it runs low; from Fully Kiosk Browser, or a battery sensor you pick). Advanced: Home Assistant's own popups and plain panels for slow devices. |
| **Screensaver** | What a wall tablet shows when nobody touches it: which screensaver, after how long, and the photos, cameras and calendars it uses. See [Screensaver](#screensaver). |
| **Phone** | The dashboard on the phone (search, room groups, room photo, tile size) and Live Activities on the phone's lock screen. |
| **Bell & messages** | What the bell shows on this dashboard, ventilation push notifications, an alarm push for smoke, gas, CO and water detectors, and a push for new versions. Advanced: wording and exceptions for all dashboards (zone wording, mailbox, doors and windows with two sensors, appliance care). |
| **Home & devices** | One block per topic, folded until you open it: **Security** (smoke, water and motion detectors, which blinds and gates count as open at night), **Doors and windows** (group, rename or hide them), **Batteries** (the ones the bell should not warn about), **Scenes** (the scene buttons of this dashboard and scenes never to offer), **Music and players**, **Waste collection** (your names for the bins), **Cameras** (per camera, the sensors and events that count as a detection), **Calendars** (the ones the calendar tiles show), **Other devices** and **Room climate** (how each room's temperature and humidity are rated). |
| **Weather, power & fuel** | This dashboard's weather source and chart values, outdoor temperature and humidity, your electricity price and fuel prices for the car popup. Leave the price empty and Casora uses the grid price from Home Assistant's Energy dashboard. |
| **AI** | Which AI Casora uses, hints for the AI and a schedule for each AI feature. |
| **Updates & setup** | The installed version and every version with its release notes (see [Updates](#updates)), and how Casora fills a new dashboard. Advanced: Hemma dashboards and [removing Hemma](#removing-hemma). |

The AI, outdoor and electricity price settings and the ventilation, alarm and version pushes are also in Home Assistant under Settings → Devices & services → Casora → **Configure**.

## Looks and fonts

| Look | What it is |
|---|---|
| **Casora** | The default. Warm linen and sand, large corners, soft shadows, in light and dark. Home Assistant's theme picker in your profile lists it under the same name. |
| **Casora Nebel** | The same design in cool light gray with a teal accent. |
| **Casora Glas** | Casora with frosted glass over your room photos, in light and dark. In performance mode the glass surfaces turn opaque. |
| **Casora Salbei** | Casora in sage green with a forest green accent. |
| **Casora Marine** | Warm sand with navy blue; at night deep blue with sand gold. |
| **Casora Dämmerung** | Gray lilac with a coral accent. |
| **Casora Farbe** | Tiles that are on glow in the color of their device, a soft color wash. |

All designs follow Home Assistant's light and dark mode. You can change the look later in the Studio under **Settings › Look & feel › Design**; it applies to all dashboards at once. The legacy looks Hemma 2 and Hemma 1 were removed in 26.10.31; if you used one, Casora switches you to *Casora Glas* once and tells you.

The font is **Inter** in every look. You can switch to Hanken Grotesk or the system font per dashboard under **Settings › Look & feel › Font**. With **Own font** you upload fonts you hold a licence for there as well (for example Gilroy, with **Upload font**). Casora doesn't ship commercial fonts itself.

## Screensaver

On a wall tablet Casora can show a screensaver after a time without a touch; a touch brings the dashboard back. Set it up in the Studio under **Settings › Screensaver**: **Start the screensaver** (off, or after 1 to 30 minutes) and which one. It only starts on tablets; a phone, even held sideways, never gets one. The picture next to the settings shows what it looks like.

| Screensaver | What it shows |
|---|---|
| **Sky** | A sky that follows the sun and the weather, with the time; at night the moon in its current phase |
| **Landscapes** | Drawn landscapes, nothing is loaded from outside |
| **Photos** | This dashboard's room photos (pick which ones below the preview) |
| **Word clock** | The time in words |
| **Clock** | A large clock face with a sweeping second hand, or the time in big digits (**Clock shows**); 12 or 24 hours as Home Assistant is set |
| **Weather** | The temperature large, the next days and the curve of the coming hours (needs a weather source) |
| **Day line** | Today's appointments standing on a line through the day |
| **Week** | Seven days with their appointments |
| **Music** | What is playing, with the cover (only while something plays), and large buttons for play/pause, next and previous track and volume, as far as the player offers them. They control the player without waking the dashboard; a player paused there stays on the screensaver |
| **Energy flow** | How power flows between solar, house, grid and battery (needs energy set up) |
| **House at rest** | The time, who is home and what asks for attention; calm in the middle when nothing does |
| **Cameras** | A grid of snapshots; tap one for the live picture |
| **Calendar** | The month like a wall calendar, or **Two weeks** with the time of every appointment |

**One after the other** lets them take turns; below the preview you pick which ones, and the cameras and calendars they use. Ones with nothing to show (no camera, no music playing) are skipped; picked alone, such a one shows the sky. **Cover color** gives the calm screensavers a soft tint of the playing cover. **Burn-in protection** (on by default) moves the content a few pixels now and then, so nothing burns into the display; an LCD does not need it.

## What Casora recognises

3D printers (Bambu Lab), washing machines and dryers (from the maker's integration such as Home Connect, Miele, SmartThings or LG ThinQ, from WashData, or from a smart plug), dishwashers (Home Connect), fridges and freezers (Liebherr, Home Connect), coffee machines (Home Connect, Miele, De'Longhi, Jura, Melitta, La Marzocco, Philips or a smart plug), robot vacuums (Roborock, Dreame, Ecovacs, iRobot Roomba), robot lawn mowers (Husqvarna Automower, Gardena, Worx Landroid, Segway Navimow, Ecovacs GOAT, Mammotion), underfloor heating, home batteries (Anker Solix), cars (recognised by their values, so any integration works, including EVs with battery level), waste collection, calendars and your network (UniFi, FRITZ!Box, TP-Link, ASUS, Netgear, MikroTik, OpenWrt …) are found through the device registry. Each gets its own tile and popup.

The washer and dryer popup shows progress, finish time, program and phase. When a run is over it says *Done · laundry inside* until you tap **Unloaded**, and it lists recent runs with stats per program.

**Security in the room.** By default a room shows one security badge. Under Studio → room → **Badges → Separate security badges**, locks, the alarm, door and window contacts and cameras get badges of their own, green when all is well, orange or red when something is open or unlocked.

A new dashboard sorts devices into their rooms (lights, then heating, air, blinds, media and appliances), groups a room once it has two or more lights, blinds or locks, and puts your favourites on Home.

Casora ships room photos for 31 room types, by day and by night, for rooms without photos of their own. It follows Home Assistant's language: English, German, Spanish, French, Italian, Dutch, Polish, Portuguese and Norwegian.

**Known limits.** The e-bike tile is for bikes with the Bosch Smart System and reads the Bosch eBike integration (Marketplace: Xunil99/ha-bosch-ebike); other e-bikes show no values. The aquarium tile is not found automatically: add it in the Studio and pick the light, light profile, dosing pump buttons and sensors in its advanced fields.

## Moving from Hemma

Moving feels like an update, and you won't lose anything you built.

1. **Make a Home Assistant backup** (Settings → System → Backups), just to be safe.
2. **Install Casora** as described [above](#install) and restart. Hemma can stay installed for now.
3. **Open Casora Studio.** It finds your Hemma dashboards, both Hemma 1 (YAML) and Hemma 2 (Hemma Studio), including renamed ones, and shows what will move across. A YAML dashboard Home Assistant can't read is listed with a note instead of being skipped silently.
4. **Decide what to do with tiles you changed yourself.** Casora compares your templates against fingerprints of every original Hemma template. For each tile type you changed, you choose **Mine** (keep your version), **Casora** (use Casora's version) or **AI** (carry your changes over to Casora's version, with a preview before you accept). *All mine*, *All Casora* and *All with AI* decide for every tile at once. Nothing is replaced without asking you.
5. Click **Move to Casora.**

**What comes along:** rooms, tiles, badges and the phone layout, one to one. Your own additions stay yours: JS modules you load yourself keep loading, customised popups are recognised, a tile you chose **Mine** for becomes a tile type of its own (Casora's tile keeps getting updates next to it), and folders your automations write to stay where they are. Switches, aquariums and doorbells become Studio tiles, the weather of the overview is added to rooms without weather of their own, and your Hemma helper values (for example the thermostat mode) are carried over. Room photos from `www/hemma` are copied to `/config/casora_photos` (served only to logged-in users), icons to `www/casora`.

**What stays:** Casora builds a **new** dashboard next to your old one, called *My Home* or after the original. It saves a copy of the original to `/config/casora_sicherungen/` and leaves your Hemma dashboard untouched. When you're happy, the last page offers to **hide the old dashboard in the sidebar** (it stays saved under Settings → Dashboards) and to **remove Hemma**.

You can start the move again at any time from the ⋯ menu (**Move from Hemma…**). Dashboards that have already moved aren't offered again.

## Removing Hemma

Casora replaces Hemma. Once your dashboards have moved, Hemma is no longer needed, and running both loads their scripts twice. Casora can remove it for you.

1. In the Studio open **Settings › Updates & setup** and open **Advanced**. The **Hemma** group appears as long as Hemma or its leftovers are there. (The move assistant also offers **Remove Hemma afterwards…** on its last page.)
2. Click **Remove Hemma…**. A list shows exactly what goes and what stays:
   - **The Hemma integration**, removed through the Marketplace (so the Marketplace doesn't install it again) or by deleting `custom_components/hemma`.
   - **Hemma's dashboard resources.** If they are set up in YAML, Casora tells you which lines to remove from `configuration.yaml` yourself.
   - **Hemma dashboards** you tick. Dashboards set up in YAML stay.
   - **Hemma's helpers, scripts and automations**, recognised by where they came from, not by name. Their values move to the Casora helpers first, and your own entries in the same files stay.
   - **The Hemma theme.** If it was your default, Casora takes over.
   - **Old files in `www/hemma`**, only when no dashboard uses them any more and everything has been copied over to Casora.
3. Casora saves a backup to `/config/casora_sicherungen/` first. If the backup fails, nothing is removed.
4. **Restart Home Assistant** when asked. Casora never restarts on its own.

**After the restart, Casora checks.** The Studio confirms *Hemma is completely removed* and shows where the backup is. If something is still there, for example a loaded integration or a leftover helper, it lists what is left and offers **Remove the Rest**.

## Using the dashboard

- **Tap** the icon of a tile to switch the device, tap the rest of the tile to open its popup.
- **Press and hold** a tile and a small menu opens right at the tile (a bottom sheet on phones). At the top sits the main action (turn off, unlock, pause …), below it quick controls for the device: brightness and colour, cover position, temperature, volume and tracks, target humidity or fan speed. **History**, **Device** and **Edit tile** (jumps to the tile in the Studio) follow. On desktop a right-click opens the same menu; on the keyboard use Shift+F10 or the context-menu key. In the Studio under **Settings › Tapping & tablet › Hold and sort tiles**, "Hold on tiles" lets you choose the quick menu, the popup or Home Assistant's dialog instead for the whole dashboard; a single tile can differ under **Visibility, ask first & hold**.
- **Timers.** In the quick menu, "Turn off in" or "Turn on for" 15 min, 30 min, 1 h or 2 h is available for lights, switches, fans, air purifiers, humidifiers, heating and media players. While a timer runs, the tile shows a ring with a clock in the top corner that empties over time. Timers survive a restart and are dropped when you switch the device by hand first. Automations can use the [actions](#actions) `casora.set_timer` and `casora.cancel_timer`.
- **Casora pages instead of Home Assistant's dialog.** A reading (temperature, power …) opens its chart with 24 h, 7 days or 30 days, highest, lowest and average value. A door or window contact shows when it was open. A device opens its device page with everything that belongs to it and "Open in Home Assistant" for the rest. All of them have ‹ back to where you came from.
- **Ask first.** Unlock and "Open door" always ask before they act. The alarm asks before it turns off, except during its countdown after someone comes in. Arming always asks in the quick menu; from the popup it asks only when it finds something open or unlocked, and names it. Codes are asked masked. Any other tile can ask too: turn it on in the Studio in the tile's settings under **Visibility, ask first & hold**.
- **The bell** collects what needs attention, such as open doors, low batteries, finished appliances and updates. It also shows Home Assistant's notifications, so a script or automation can put a message there with `persistent_notification.create`; Home Assistant's own notices appear too. Tap one to read the whole message and delete it; swiping it away in the bell dismisses it in Home Assistant as well. With the Pulse integration, its problems show up in the bell too. What the bell shows is set per dashboard under **Settings › Bell & messages › Bell on this dashboard** (switch off **Home Assistant notifications** there if you don't want them).

## Community cards

Cards for devices that not every home has ship with Casora but stay out of **Add a tile** until you add them. In the Studio, open **Community** in the toolbar; on a phone choose **Community cards…** in the **⋯** menu.

- **Add a card.** Every card has a preview of its tile and popup; tap it to see both large. Once added, the card appears in **Add a tile** for all your dashboards. Removing a card asks whether tiles that use it stay or go.
- **Request a card.** Choose **Request a card…**, describe the device and what the tile and popup should show, and pick a few example entities. Casora prepares a GitHub issue with the kind of device, units, device classes and attribute names, but without entity names, rooms or places, and shows you the exact text first. You submit it on GitHub yourself. **Your requests** shows where each one stands: Open, Question (with the answer), In progress, Built or Declined.
- **Available now:** Frigate camera, Reolink doorbell, Velair thermostat, Smart Heating Control, chart, pet tracker (Tractive), Bring! shopping list, kettle, area map (persons and zones, large in the popup), CO detector, Smart Meter (electricity and gas cost) and TV remote (with the Firemote card in the popup when it is installed). The robot lawn mower and the coffee machine started as community cards and are regular tiles now. Nothing is downloaded from outside your Home Assistant: new cards come with a Casora release. If a card is ever retired, it disappears from **Add a tile** first while existing tiles keep working.
- **Talking at the Reolink doorbell** is an experiment: turn on **Talk (experiment)** in the tile's settings. It needs HTTPS and the doorbell connected in your network (RTSP), and not every doorbell accepts it. With Home Assistant 2026.11 and its two-way audio (a Labs preview), Casora talks through Home Assistant's own player.

## When a device is missing

If a tile's device no longer exists in Home Assistant (renamed, re-paired or removed), the tile shows **Device missing** instead of *Off* or nothing at all. Its popup says the same and points you to the Studio, and the Studio marks the tile in its tile list and preview.

Open the tile in Casora Studio, choose the device again and click **Save**.

## Rewind: going back to an earlier version

Every save becomes a version. Casora keeps the last **30 versions** of each dashboard in `/config/casora_versionen/`. Moves, imports and template updates are kept as entries of their own.

1. In the Studio, click the clock next to Undo, or search for **Rewind** (*Zeitreise* in German).
2. Pick an earlier version. A short summary lists what actually changed, and the preview shows it.
3. Click **Restore This Version** to go back to it, or **Back to Now** to leave everything as it is.

## Updates

New versions arrive through the **Marketplace** like any other integration: install the update and restart Home Assistant. In the Studio, an **Update** button appears in the toolbar when a new version is there, and **Settings › Updates & setup › Updates** shows the installed version and all versions with their release notes. Without the Marketplace, Casora looks for new releases on GitHub and lists them under Settings → Updates.

**Beta versions.** With the Marketplace, open the beta in the version list under **Settings › Updates & setup › Updates** in the Studio and tap **Install**; the Marketplace downloads it. You can also open Casora in the Marketplace, choose ⋮ › **Redownload** and pick the beta in the version list. Without the Marketplace, turn on **Beta versions** on the same Updates page so betas show up under Settings → Updates too. Betas can have bugs. Casora never installs anything by itself: the Studio's **Install** button asks the Marketplace, so updates always go through the Marketplace (or a manual download).

After an update, Casora brings your dashboards up to its new templates when Home Assistant starts. It only touches templates you haven't changed yourself, and it saves a version first, so a notification tells you which dashboards were updated and that you can undo it with [Rewind](#rewind-going-back-to-an-earlier-version).

What's new in each version is shown once in the Studio and listed in the [changelog](../CHANGELOG.md).

**Version numbers.** Since October 2026 Casora counts year.month.number: 26.10.31 is the 31st release of October 2026. Every release gets the next number; there are no separate patch or minor versions. The jump from 1.6.0 to 26.10.31 was intended, the Marketplace and the Casora update treat it as a normal update.

## AI features (optional)

Casora can use an AI **you have already set up in Home Assistant** (Settings → AI tasks). Casora has no account, no server and no API key of its own. Without an AI task, these features stay off and everything else works as usual.

**In the Studio**

- **Set up with AI:** AI places devices that have no room and names tiles.
- **Moving from Hemma:** AI carries your own tile changes over to Casora's templates, and you can preview the result before you accept it.
- **Custom cards in popups:** AI adapts a card you paste in to Casora's look.
- **Device assistant:** describe a device in a sentence and AI helps fill in the rest.

**On the dashboard** (set up in the Studio under **Settings › AI**, or in Home Assistant under Settings → Devices & services → Casora → **Configure**)

| Feature | What it does |
|---|---|
| **Energy coach** | Gives you a weekly look at your consumption, with concrete tips and what they would save at your electricity price. |
| **Heating coach** | Reviews heating times and set points, and warns about heating while a window is open. |
| **Ventilation coach** | Watches CO₂ and humidity in each room and tells you when to open a window, and when not to. It can also send push notifications to devices you pick. |
| **Camera description** | Describes what a camera sees in one sentence. A camera that is off or offline isn't described. |
| **Plant doctor** | Diagnoses a plant from seven days of sensor readings and tells you what to do next. |
| **Aquarium doctor** | Assesses an aquarium from seven days of temperature, equipment, light and leak sensor. |
| **Bike check** | Assesses an e-bike: service, wear by mileage and battery care. |
| **Update check** | Reads the release notes of pending updates and checks them against *your* setup before you install anything. |
| **Recipe of the week** | Suggests a seasonal recipe and adds its ingredients to your shopping list if you ask. |

The aquarium doctor and the bike check start from the aquarium and e-bike popups. Their button only appears when an AI task is set up, or when your own assistant answers (see [Use your own assistant for Casora's AI features](#use-your-own-assistant-for-casoras-ai-features)).

**Schedules.** In the Studio under **Settings › AI › Automatic runs**, each feature gets its own schedule: **Off** (the AI only runs when you tap a button in a popup), **Automatic** or a day and time you pick. Automatic means the energy coach on Sundays at 18:00, the heating coach on Mondays at 07:00 (heating season only), the ventilation coach on Saturdays at 10:00 and the recipe on Mondays at 06:00. The update check runs daily or only when you ask. On a new install every schedule starts **Off**; an upgrade keeps what you had. AI answers in your Home Assistant language. **Hints for the AI** are added to every review, for example *"The bedroom window is tilted on purpose."*

> [!IMPORTANT]
> **AI costs money.** AI calls run on your own provider account and API key, and your provider bills you for them. Before each AI step in the Studio, Casora shows an estimate based on list prices, and you can continue or cancel. The estimate is only a guide; your provider's bill is what counts. Casora picks a suitable model itself (a Sonnet-class model rather than an Opus-class one). If your current AI isn't strong enough, Casora can set up a separate *Casora AI* task with a stronger model, and your existing AI stays as it is. Nothing runs on a schedule unless you give that feature a schedule.

## Set up with your own assistant over MCP

Casora's **Set up with AI** needs an AI task in Home Assistant. If you already talk to Home Assistant through your own assistant over MCP, it can do the same groundwork without a second AI account.

You need an MCP server that can **call Home Assistant actions**, for example [ha-mcp](https://github.com/homeassistant-ai/ha-mcp). Home Assistant's official *Model Context Protocol Server* integration only offers the Assist API, which cannot call `casora.setup_overview`. The action reads every dashboard, so the MCP server has to sign in as an administrator.

1. **Ask Casora what is missing.** `casora.setup_overview` only reads and changes nothing:

   ```yaml
   action: casora.setup_overview
   ```

   The answer (shortened):

   ```json
   {
     "rooms": [{"area_id": "kitchen", "name": "Kitchen", "floor": "Ground floor"}],
     "unassigned_devices": [{"device_id": "8f3c…", "name": "Kitchen ceiling lamp", "suggested_area": "Kitchen"}],
     "devices_without_tile": [{"device_id": "2b71…", "name": "Radiator", "area": "Living room",
                               "main_entity": "climate.radiator", "suggested_tile": "thermostat"}],
     "dashboards": ["casora-home"]
   }
   ```

   - `rooms`: your Home Assistant areas with their floor.
   - `unassigned_devices`: devices without an area. `suggested_area` appears when Casora has a hint: the area of the device's entities, or an area named in the device name.
   - `devices_without_tile`: devices that are on no tile of a Casora dashboard yet, with the entity a tile would use and the tile type Casora suggests (`light`, `thermostat`, `cover`, `casora_washer` …). Casora Studio may suggest more than this list: coffee machines, kettles and Community cards are only found there.
   - `dashboards`: your Casora dashboards.
2. **Let your assistant sort devices into areas.** That is Home Assistant's own job, so the assistant uses Home Assistant's tools for it (with ha-mcp, for example, the tool that updates a device). Check its suggestions before you confirm them.
3. **Fill the rooms.** Run the setup assistant (or **⋯ › Setup assistant…**) and choose **Set up automatically**: devices now land in the right rooms. Later, the Studio's device assistant adds new devices to an existing dashboard.
4. **Propose a layout.** Your assistant can also say which device goes on a tile in which room, and what the tile is called. `casora.setup_plan` checks the proposal and answers with a preview. It changes no dashboard:

   ```yaml
   action: casora.setup_plan
   data:
     dashboard: casora-home        # optional: the only (or first) Casora dashboard
     rooms:
       - area_id: living_room
         devices:
           - device_id: 2b71…
             name: Heating          # optional: the tile name (default: the device name)
           - device_id: 77d0…
             tile: casora_switch    # optional: the tile type (default: Casora's suggestion)
       - area_id: kitchen
         devices:
           - device_id: 8f3c…
   ```

   The answer (shortened):

   ```json
   {
     "plan_id": "c0ffee…",
     "dashboard": "casora-home",
     "rooms": [{"area_id": "living_room", "area": "Living room", "tiles": [
       {"device_id": "2b71…", "device": "Radiator", "main_entity": "climate.radiator", "tile": "thermostat", "name": "Heating"},
       {"device_id": "77d0…", "device": "Plug 3", "main_entity": "switch.plug_3", "tile": "casora_switch", "name": "Plug 3"}]}],
     "skipped": [{"device_id": "8f3c…", "area_id": "kitchen", "reason": "already_on_tile",
                  "detail": "The device is already on a tile of this dashboard."}],
     "tiles": 2,
     "next": "Nothing is changed yet. Open the Casora Studio: …"
   }
   ```

   - `skipped` lists what cannot go on a tile, with a reason: `unknown_area`, `unknown_device`, `duplicate`, `entity_in_plan` (another device of the plan brings the same entity), `already_on_tile`, `no_main_entity` (nothing Casora can put on a tile), `unknown_tile`, `tile_does_not_fit` (the device has nothing for that tile type).
   - Tile types you can name: `light`, `thermostat`, `fbh` (floor heating), `media`, `fan`, `air_purifier`, `cover`, `lock`, `vacuum`, `humidifier`, `casora_camera`, `casora_alarm`, `casora_lawn_mower`, `casora_switch`, and the appliances `casora_washer`, `casora_dryer`, `casora_dishwasher`, `casora_oven`, `casora_fridge`, `casora_3d_printer` (only when Casora recognises the device as one). Leave `tile` out and Casora picks, as in `suggested_tile`.
   - One tile per device. A lamp with two channels gets one tile here; the device assistant in the Studio offers both.
   - The valid part is kept as **the** pending suggestion (one at a time). A new call replaces it; a call with nothing valid removes it.
5. **Open the Studio, check, apply, save.** The Studio shows *Suggestion from your assistant: 3 devices in 2 rooms* above the preview. **Review** opens the device assistant with exactly these tiles: change a room or tile type, or untick a device, then **Add**. The tiles are an ordinary unsaved change: look at them in the preview and **Save** (or undo). **Discard** drops the suggestion. A room only gets tiles when the dashboard has a room named like the area; otherwise the device shows up under *Not in a room yet*.

Renaming tiles that are already on a dashboard is not part of this: the names in a proposal are for the new tiles.

## Let an AI change Casora Studio settings

Your AI can read and change a Casora dashboard's settings for you: the screensaver, the clock, the bell, the phone layout, the hold menu, the washer reminder and the other settings of the Studio's **Settings** page. You say what you want, for example *"Don't wake the tablet while the TV is playing, and hide the laundry reminder after four hours"*, and the AI finds the right settings.

The AI never saves anything. It leaves a proposal; the next time you open that dashboard in Casora Studio, the changes are filled in and the Studio says so. Check them, then press **Save settings**, or discard them. An untouched proposal is dropped after a day.

It works with any AI that can use Home Assistant's **Casora** API:

- **Home Assistant's Assist with an LLM** (for example OpenAI or Anthropic): in the conversation agent's options, tick **Casora** under the APIs it may use.
- **Your own assistant over MCP** (for example Claude): add Home Assistant's own *Model Context Protocol Server* integration and choose the **Casora** API there. Your assistant then has the tools `casora_studio_read` and `casora_studio_propose`.

Only administrators can do this, like in the Studio itself. Whole-home settings (the ones that apply to every dashboard) and adding tiles or rooms are not part of it yet.

## Use your own assistant for Casora's AI features

The dashboard's AI features (coaches, camera description, plant and aquarium doctor, bike check, update check, recipe of the week) can be answered by your own assistant over MCP instead of an AI task. MCP only works one way: your assistant calls Home Assistant, Home Assistant cannot call your assistant. So Casora leaves the work as a job, and your assistant picks it up when you ask it to. You need the same kind of MCP server as above (one that can call actions, signed in as an administrator, for example [ha-mcp](https://github.com/homeassistant-ai/ha-mcp)).

1. **Choose your assistant.** In the Studio under **Settings › AI › Which AI**, set **Who answers** to **Your own assistant (MCP)**. In Home Assistant's own options dialog (Devices & services → Casora → **Configure**) it is the entry **Your own assistant (MCP)** in the AI menus. The AI features then show up even without an AI task.
2. **Use a feature as usual.** Tap, for example, the plant doctor's button in a plant's popup. Casora gathers the plant's readings, writes the instructions and leaves a job. The popup says *Waiting for your assistant…*, and Casora fires the event `casora_ai_job` (`job_id`, `task_name`, `pending`), which an automation can use to remind you.
3. **Ask your assistant:** *"Do Casora's open AI jobs."* It reads them with `casora.ai_jobs`:

   ```json
   {
     "jobs": [{
       "job_id": "3f9c2a71b0de",
       "task_name": "Casora Pflanzen-Doktor Ficus",
       "instructions": "Du bist ein erfahrener Pflanzenpfleger. … Antworte auf Englisch, knapp. …",
       "fields": {
         "zustand": {"type": "one of", "required": true, "options": ["gut", "beobachten", "handeln"]},
         "fazit": {"type": "text", "required": true},
         "punkte": {"type": "text list", "required": false},
         "tipps": {"type": "text list", "required": false}
       },
       "attachments": [],
       "created": "2026-11-07T09:12:03+00:00",
       "expires": "2026-11-07T15:12:03+00:00"
     }],
     "how": "Do each job as its instructions say, then call casora.ai_answer …"
   }
   ```

   It does the job and answers with `casora.ai_answer`:

   ```yaml
   action: casora.ai_answer
   data:
     job_id: 3f9c2a71b0de
     data:
       zustand: beobachten
       fazit: The soil dries out within two days.
       tipps: ["Water a little more often, about 200 ml."]
   ```

   Casora checks the answer against the fields (required fields, the allowed choices) and returns `{"ok": true}`, or `{"ok": false, "errors": [...]}` so your assistant can correct it. The popup then shows the result as if an AI task had written it. A job your assistant cannot do goes away with `casora.ai_cancel` (`job_id`). After answering, it should read the jobs once more: the update check asks about one update at a time.
4. **Camera images.** A camera job has an attachment with `camera_entity` (for example `camera.front_door`). Your assistant fetches the current image itself with its camera tool (ha-mcp: the camera image tool) and describes it.

Good to know:

- **Jobs live in memory only.** A restart of Home Assistant drops all open jobs, and the feature shows that its job was lost. Saving Casora's settings keeps them.
- **Time limit.** A job waits up to 6 hours. Without an answer it goes, and the feature says *Your assistant did not answer in time*. Scheduled runs (for example the energy coach on Sundays) leave a job too, so ask your assistant within those hours.
- **Up to 20 open jobs.** Tapping the same button twice while its job is open does not add a second one.
- **The answer language** is the one the instructions name (your Home Assistant language), as with an AI task.
- **Casora Studio's own AI steps** (*Set up with AI*, moving from Hemma, adapting cards, own tile types) wait in the browser for an answer, so they still need an AI task. Without one, the setup assistant points you to [Set up with your own assistant over MCP](#set-up-with-your-own-assistant-over-mcp).

## Privacy in detail

Casora runs entirely inside your Home Assistant. It has no cloud service, no account, no analytics and no telemetry. The only times it contacts anything outside your home are:

- **AI features**, if you turn them on. Requests go through Home Assistant's own AI task integration to the provider **you** configured. They include only the data that feature needs, for example a camera image when you ask for a description, or your consumption figures for the energy coach. With your own assistant over MCP, Casora sends nothing: your assistant reads the job and decides where it goes.
- **Integration logos** in the updates popup are loaded from `brands.home-assistant.io`, the same source Home Assistant uses.
- **New releases** are looked up on GitHub (`api.github.com`) so they can show under Settings › Updates & setup › Updates. Nothing about your home is sent.
- **Community card requests:** the status under **Your requests** is looked up on GitHub by the request's number. You submit the request yourself on GitHub.
- **Fuel prices**, if you enter your own Tankerkönig key: Casora asks Tankerkönig for the stations within your radius around the car or your home. With Home Assistant's Tankerkönig integration instead, Casora only reads its sensors. The browser loads the station logos from the brands' websites, Wikimedia or Google's favicon service.
- **Chargers nearby**, if you enter your own Open Charge Map key: Casora asks Open Charge Map for the public chargers within your radius around the car or your home, only when a car window asks for them and at most every 30 minutes per place. A tap on a charger opens its place in Apple Maps on iPhone and iPad, in Google Maps everywhere else.
- **Football tile:** the popup loads the league table and form from ESPN, the same source the Team Tracker integration uses.

Updates come through the Marketplace or the GitHub release page. Ventilation push notifications, alarm pushes for hazard detectors and pushes about new Casora versions go only to the devices you select. Your own room photos are stored in `/config/casora_photos` and are served only to logged-in users. Dashboards, versions (`/config/casora_versionen/`), backups (`/config/casora_sicherungen/`) and your settings stay on your Home Assistant instance and are included in its regular backups.

## FAQ and troubleshooting

**My dashboard doesn't show what's new after an update.**
Casora updates unchanged templates by itself when Home Assistant starts. If something is still old, open the dashboard in Casora Studio and click **Save**: this brings in Casora's current templates. Templates you changed yourself are left as they are, and the Studio log tells you which ones.

**A tile says "Device missing".**
The device behind it no longer exists in Home Assistant. See [When a device is missing](#when-a-device-is-missing).

**I can't hide my old Hemma dashboard.**
Dashboards defined in `configuration.yaml` (YAML mode) can't be hidden from the Studio. Set `show_in_sidebar: false` for that dashboard in your YAML instead. Dashboards stored in Home Assistant can be hidden with one click.

**Hemma is still listed after I removed it.**
Restart Home Assistant if you haven't yet. After the restart the Studio shows what is left and offers **Remove the Rest**. Anything set up in YAML (resources, helper files) has to be removed from those files by hand; Casora names the lines.

**A tile or popup looks unstyled.**
UIX or button-card is probably missing, UIX was downloaded but never added under Settings → Devices & services, or card-mod is installed alongside UIX. Open Casora Studio: it checks the requirements and links you to anything missing. Then reload the browser. If you're using the Companion app, clear the frontend cache.

**The look isn't quite right.**
Check the design in the Studio under **Settings › Look & feel › Design**; it applies to all dashboards. If your Home Assistant profile picks another theme, that choice wins in that browser: pick a Casora design there or go back to the default.

**A chart says "No data".**
Casora draws its charts itself from Home Assistant's history, so the sensor has to be recorded (Recorder). Charts over 7 or 30 days and the daily bars use long-term statistics, which a sensor only has with a state class.

**I made a change I regret.**
Use [Rewind](#rewind-going-back-to-an-earlier-version): click the clock next to Undo, pick an earlier version and click **Restore This Version**.

**Casora's helpers are missing.**
Run the `casora.einrichten` action (Developer tools → Actions); Casora also runs it at every start. It creates whatever helper is missing, leaves existing helpers alone and reports anything it couldn't create.

**I upgraded from an older Casora that used `packages/casora_helpers.yaml` and `themes/casora/`.**
You can keep them, because Casora leaves existing helpers alone. You can also delete both and restart: Casora creates the missing helpers itself and no longer needs a theme file.

**I had picked Plus Jakarta Sans.**
It was removed in 1.0.1. Dashboards that used it now get Inter.

**Reporting a problem.**
In the Studio, open ⋯ → **Help…** → **Copy diagnostics…**. Casora shows a short summary and copies it: the Casora and Home Assistant versions, language, theme, device, and per entity domain how many entities there are, how many are diagnostic, hidden or disabled, and how many the Studio's lists and tile suggestions offer. It contains no entity names, rooms, people, addresses or URLs. Paste it into your [GitHub issue](https://github.com/SH1FT-W/casora/issues); it often answers the first questions right away.

**Reporting a display problem (something sits wrong, overlaps or has the wrong size).**
Open the display diagnosis on the device that shows the problem, not on your computer: add `?casora_diag` to the dashboard's address (for example `…/dashboard-casora/home?casora_diag`), or tap the page title (the room name or greeting at the top) five times quickly. A sheet shows what the screen looks like to Casora: screen and window size, pixel ratio, text zoom (Android font size, Fully Kiosk), which layout Casora picked, the measured heights of the title, badge rows and first tile row, and whether they overlap. It also shows the browser's user agent, nothing else: no entity names, rooms, people or addresses, and no admin rights are needed. Press **Copy** and paste it into the issue.

**Can I still write YAML by hand?**
Yes. Casora writes ordinary Lovelace dashboards, so custom templates, hand-built views and per-card overrides keep working. See [ADVANCED.md](ADVANCED.md).

## Actions

Casora adds these actions to Home Assistant (Developer tools → Actions).

| Action | Purpose |
|---|---|
| `casora.energie_coach`, `casora.heizungs_coach`, `casora.lueftungs_coach` | Run a coach now |
| `casora.kamera_beschreiben` | Describe a camera image |
| `casora.pflanzen_doktor` | Diagnose a plant |
| `casora.aquarium_doktor` | Assess an aquarium (the aquarium popup passes its sensors) |
| `casora.ebike_check` | Check an e-bike: service, wear and battery care (the e-bike popup passes its entities) |
| `casora.update_pruefen`, `casora.update_bestaetigen` | Check a pending update, or mark it as reviewed |
| `casora.rezept_neu`, `casora.rezept_auf_liste` | Get a new recipe of the week, or add its ingredients to the shopping list |
| `casora.einrichten` | Create missing helpers again (Casora also does this at every start) |
| `casora.umstellen` | Rename existing Hemma dashboards to Casora names (with a backup) |
| `casora.setup_overview` | Read only: rooms, devices without an area and devices without a Casora tile, with a suggested tile type. For your own assistant over MCP, see [Set up with your own assistant over MCP](#set-up-with-your-own-assistant-over-mcp) |
| `casora.setup_plan` | Read only: checks a proposed layout (device, room, tile type and name) and answers with a preview; changes no dashboard. See [Set up with your own assistant over MCP](#set-up-with-your-own-assistant-over-mcp) |
| `casora.ai_generate` | Like `ai_task.generate_data`, but falls back to the first AI task when none is chosen. Used by Casora's AI steps |
| `casora.ai_jobs`, `casora.ai_answer`, `casora.ai_cancel` | Read only / answer / drop the AI jobs that wait for your own assistant (admins, with a response). See [Use your own assistant for Casora's AI features](#use-your-own-assistant-for-casoras-ai-features) |
| `casora.light_smart_toggle`, `casora.thermostat_overlay_toggle`, `casora.actions_overlay_toggle`, `casora.restart_toggle` | Used by Casora's tiles: turn a light group back on with the lamps that were on, open a tile's thermostat or action controls, restart a device after a confirming tap |
| `casora.set_timer`, `casora.cancel_timer` | Turn an entity off or on after 1–1440 minutes (the hold menu's timers), or remove that timer. `set_timer` can return `entity_id`, `at` and `start` |

When a timer ends, Casora fires the event `casora_timer_finished` with `entity_id`, `action` and `reason`: `expired` (time is up, after switching), `manual` (someone switched the entity by hand first) or `cancelled` (`cancel_timer`, or the entity was removed). Replacing a timer with a new `set_timer` fires nothing. Use it as an event trigger in automations.
