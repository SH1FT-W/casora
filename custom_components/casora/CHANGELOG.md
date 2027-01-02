# Changelog

Casora grew out of [Hemma](https://github.com/willsanderson/Hemma) 2.1.2 (MIT) and has been
developed independently since 26.09.2026. Hemma's earlier entries are in the Git history.
The German version is in [CHANGELOG.de.md](CHANGELOG.de.md).

## 27.1.3 – 02.01.2027

### Fixed
- **Settings:** The waste calendar, the "Your turn" sensor, the mailbox, a player's volume and the fields that read "Automatic" can be emptied again with ×.
- **Line under the greeting:** When several events fall on one day, the line names them together, for example "Today Public holiday, Wedding anniversary". Before, only the event from the calendar listed first showed. The day's next timed event now shows next to an all-day one.

## 27.1.2 – 01.01.2027

### Fixed
- **Restart required:** From Home Assistant 2027.1 on, the Marketplace reports a pending restart in a different way. Casora reads it now, so "Restart required" still shows after an update.
- **TV remote:** Casora finds the matching Android Debug Bridge player for Firemote again. Home Assistant now keeps a separate device per integration, so Casora compares the MAC address, then maker and model. With two TVs of the same model, pick the player in Studio.

## 27.1.1 – 01.01.2027

### Fixed
- **Home Assistant 2027.1:** Home Assistant stores its energy settings in a new format. The electricity price from the Energy dashboard, the Solar Tip and the Energy coach read it now; without this update they would find no sources there.

## 26.12.50 – 31.12.2026

### New
- **Studio, tile list:** When the phone also shows the automatic "Cameras" tile, the list now says so and leads to its cameras in the Security badge.

### Fixed
- **Phone, "Cameras" tile:** Casora no longer adds the automatic tile where all of these cameras already have a tile of their own. A camera tile with a condition, for example "only when I am away", now stays hidden as set.

## 26.12.49 – 31.12.2026

### Changed
- **Dishwasher, washer and dryer popup:** "Cancel program" now sits under the ring. For the dishwasher the forecast for energy and water moved to the top of the right column.

### Fixed
- **Home Assistant Operating System update:** The updates popup shows what is new again, not only the note that a reboot is required. The AI check reads these changes too.
- **Dishwasher with Home Connect Direct:** Faults and care reminders from the device's message sensor show in the popup again.
- **View only tiles:** The menu on touch and hold no longer offers device controls or messages. Links, cameras and history stay.
- **Player position:** The position line no longer jumps away under your finger when you hold it shortly after previous or next.
- **Energy tile:** The tile no longer comes back as active below its limit after the reading was lost.
- **Phone:** Tiles no longer jump on loading when the header is hidden or the "Now playing" list appears.
- **Tablet:** Tiles no longer jump on loading when the theme or the sidebar arrives late.

## 26.12.48 – 31.12.2026

### Fixed
- **Large clock on a tablet:** With the clock set to "Large" it is level with the room bar again, as on a computer, instead of sitting a little lower.

## 26.12.47 – 31.12.2026

### Fixed
- **Media row (#475, #495):** It opens again on Home after you visited a room with the same photo, and it comes back when you close a badge row while music plays. Thanks to @ejetzass.
- **Player (#486):** When you drag the position in a song and hold, it stays under your finger. Thanks to @ejetzass.
- **Media library (#482):** If a song cannot be played, you get one message instead of two. Thanks to @ejetzass.
- **Cameras screensaver (#496):** Tapping a camera shows its live picture again instead of a black screen, and a tap anywhere takes you back to the cameras. Thanks to @ejetzass.
- **Energy tile (#484):** Sensors in kW, MW, GW or mW now light the tile up at the right power. Thanks to @ejetzass.
- **History lists (#491):** The dots stand in one line, also with "Yesterday" or AM and PM. Thanks to @ejetzass.
- **Updates (#490):** A running check says "running for 5 min" instead of "running since 5 min ago". Thanks to @ejetzass.
- **12 or 24 hours (#483, #492):** The automatic runs in the Studio follow the time format in your profile, and the clock in a room no longer shows an error while the page loads. Thanks to @ejetzass.

## 26.12.46 – 26.12.2026

### Improved
- **Media library (#481):** Tap a song in an album or playlist and the music plays on from there to the end (Music Assistant, Home Assistant 2026.11 or newer). Thanks to @ejetzass.
- **Media library (#480):** Search results say whether they are a song, album, artist, playlist or podcast. Thanks to @ejetzass.
- **12 or 24 hours (#476):** The remaining times on the dashboard now follow the time format in your Home Assistant profile. Thanks to @ejetzass.

### Fixed
- **"For how long" (#477):** After 36 hours it says "for 1 day" instead of "for 2 days", and the network popup shows minutes in the first hour instead of 0 hours. Thanks to @ejetzass.
- **Studio (#478):** "Last checked" and the scenes preview count hours and days like the dashboard. Thanks to @ejetzass.

## 26.12.45 – 26.12.2026

### Improved
- **Page load (#472):** The tiles show as soon as they are built and sorted. On the phone the page waits for Now playing, so nothing below it jumps down any more. Thanks to @ejetzass.
- **Now playing (#470):** A speaker that is in Home Assistant through Sonos and through Music Assistant shows only once, in the media badge too. Thanks to @ejetzass.

### Fixed
- **Mower popup (#474):** Four texts at the dial are no longer cut off on the phone in French, Italian, Norwegian and Slovak. Thanks to @ejetzass.

## 26.12.44 – 26.12.2026

### New
- **Details on running tiles (#425):** Washing machine, dryer and dishwasher now show state, program, time left and end taking turns in one line, on small phone tiles too. Under Studio › Settings › Tapping & tablet you can choose several lines or only the state instead, for the whole dashboard or per tile.
- **Move music to another speaker (#464):** "Move here" in the player popup sends the playing music to another speaker (Music Assistant). Thanks to @ejetzass.
- **Animate room changes (#455):** A new switch in the Studio under Tapping & tablet. Switched off, the room is there at once. Thanks to @ejetzass.

### Improved
- **First load (#460):** If you use Casora in another language than German, no German text flashes up while it loads. Thanks to @ejetzass.
- **Faster page load (#467):** Casora no longer copies the card templates again for every card. Thanks to @ejetzass.
- **Media library (#463):** Going back keeps the search, its results and the place in the list. Thanks to @ejetzass.
- **Relative times (#466):** "5 min ago", "yesterday" and the like follow the same rules everywhere. Thanks to @ejetzass.

### Fixed
- **Dishwasher:** When it is paused or needs your help, the tile says exactly that, no longer the phase it stopped in.
- **Thermostat dial (#461):** With a large font on an Android phone, "Target temperature" is no longer cut off.
- **Now playing (#469):** In designs without the Casora look, a tap on the only or the last card on the phone opens its popup again. Games and Discord now open the game popup on the phone and in the wave menu, no longer a player with "Volume 0 %". Thanks to @ejetzass.
- **Mower popup (#468):** The next start is no longer cut off in the dial; it stands in full in the row below. Thanks to @ejetzass.
- **Pet popup (#450):** The marker on the map has its round background again. Thanks to @ejetzass.
- **Gaming tile (#465):** Slovak and Norwegian now use the right word for a video game. Thanks to @ejetzass.

## 26.12.43 – 25.12.2026

### New
- **Player popup (#440):** keys for shuffle and repeat, for players that support them. An active key is filled with color. Thanks to @ejetzass.

### Fixed
- **Now playing (#462):** a tap on a player opens that player's own popup everywhere, with the media library. On Home it opened the media list, and on the phone and in the now playing menu a popup without the library. Thanks to @ejetzass.

## 26.12.42 – 25.12.2026

### Improved
- **Agenda tile (#454):** a narrow tile shows the whole start time instead of cutting it off. Thanks to @ejetzass.
- **Relative times (#441)** in the person and camera popups and in seven tiles count like the bell: rounded hours and calendar days. Thanks to @ejetzass.
- **Studio times (#452)** follow the 12 or 24 hour setting of your profile. Thanks to @ejetzass.
- **Media library (#437)** says "Loading…" while a search runs, and tells you when the library does not respond. Thanks to @ejetzass.
- **Under the hood:** clean-up and more reliable tests (#443, #444, #445, #453, #457, #458). Thanks to @ejetzass.

### Fixed
- **Fahrenheit (#461):** the thermostat popup showed °C although Home Assistant is set to Fahrenheit. The limits, the step and the start temperature of a thermostat that reports none now fit Fahrenheit too, and the aquarium tile shows the unit of its sensors. Thanks to @domemshur.
- **Phone (#459):** no empty band above the title on the iPhone when the bottom bar loads late. Thanks to @ejetzass.
- **Person popup (#442):** the marker on the map has its round background again. Thanks to @ejetzass.
- **Units:** the energy tile reads milliwatts (#448), and the weather on the room photo reads wind in Beaufort (#447). Thanks to @ejetzass.
- **Charts (#446):** on the days the clock changes, every bar of the 24 hour view is one real hour. Thanks to @ejetzass.
- **Layout (#451):** cards stay in place when the list has not changed. Thanks to @ejetzass.
- **Translations:** no German words left in the switch and network popups (#456) and on the pet tile (#439), "match" instead of "game" in the football popup (#438), and the Studio preview uses the same words as the dashboard (#449). Thanks to @ejetzass.

## 26.12.41 – 23.12.2026

**Happy holidays!** Thank you for an amazing year, for every issue, idea and pull request. In the new year we really get going again, with lots of new ideas. We wish you happy holidays and a great start to the new year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### New
- **Washing machine, dryer and dishwasher (#425):** while a program runs, the tile also shows the program, the phase, the time left and when it is done. At rest it stays as calm as before. Thanks to @andreasgoetzke.
- **Big camera picture (#399):** zoom with two fingers or the mouse wheel, and drag to move the picture. A double tap or double click switches between close up and the whole picture. Thanks to @carsten862.

### Improved
- **Short dates follow the dashboard language (#435)** in the to-do list, the greeting line and football. Thanks to @ejetzass.
- **Low battery (#434):** lawn mower, doorbell, pet and weather station follow the limit set in the Studio. Thanks to @ejetzass.
- **Screensavers:** a calendar has the same color everywhere (#432), and in the Day line a plate grows into the free space on its right, so less text is cut off (#431). Thanks to @ejetzass.
- **Waste check, waste tile and meal plan (#428)** follow Home Assistant's live calendar updates. Thanks to @ejetzass.

### Fixed
- **Doorbell (#399):** a camera named "Doorbell" no longer says "Someone rang" on mere motion, on the tile, the badge and the bell. Thanks to @carsten862.
- **Camera popup (#399):** the big view shows the whole picture instead of cutting it off at the top and bottom, a click on the doorbell's picture opens it big too, and on the phone a tap on the picture no longer leads back to the overview.
- **Network (#426):** sensors in kB/s, MB/s or other units are converted. Tile, popup and chart all show Mbit/s now. Thanks to @carsten862.
- **Bell (#427):** a single camera detection opens on tap, and "3 batteries low" opens the battery overview even without a battery tile on the dashboard. Thanks to @carsten862.
- **Energy flow (#429):** the lines also move at 5 watts and less. Thanks to @carsten862.
- **Chart (#430):** 7 and 30 days of a meter add up exactly the days of the bars. Thanks to @ejetzass.
- **Pollen warning (#433):** only the pollen sensors are sorted. Thanks to @ejetzass.

## 26.12.40 – 23.12.2026

**Happy holidays!** Thank you for an amazing year, for every issue, idea and pull request. In the new year we really get going again, with lots of new ideas. We wish you happy holidays and a great start to the new year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Fixed
- **Phone bar and room bar in dark mode:** the symbol of the page you are on (Home, the open room) is white again like all the others. Since 26.12.38 it was black. This applies to every Casora design; in Casora Salbei, Marine, Dämmerung and Farbe the circle behind it is a little deeper, so the white stays easy to see.

## 26.12.39 – 23.12.2026

**Happy holidays!** Thank you for an amazing year, for every issue, idea and pull request. For this update we used Casora the way you do: on the phone, at the wall tablet, only with the keyboard and in the Studio for the first time. Most of what follows comes from that. In the new year we really get going again, with lots of new ideas. We wish you happy holidays and a great start to the new year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### Improved
- **Screensavers, all thirteen looked over** on tablets lying and standing, by day and night, in several languages:
  - A new minute changes only the digits instead of building the whole picture again, and one screensaver now fades softly into the next. The next room photo is fetched in advance.
  - **Calendar:** a standing tablet lists the next four appointments below the month. How many more a day has stands beside its number.
  - **Week:** every day says how many more appointments it has, appointments over several days stand on each of them, and each calendar has its colour.
  - **Music:** larger cover on a tall tablet. **Cameras:** wider pictures on a standing tablet.
  - Quiet grey text is easier to read from a distance.

### Fixed
- **Screensaver Sky:** sun and moon are round on every screen, and the times below are readable by day.
- **Screensaver Calendar:** titles are no longer cut off at the line below.
- **Screensaver Day line:** no more "Nothing more today" above an appointment that is still to come.
- **Screensaver Weather:** the clock is there on a standing tablet too.
- **Screensaver Week:** no more "0 pickups", and long day names no longer run into the number (French, Portuguese).
- **Screensaver House at rest:** a long list no longer reaches the lower edge, and the number of things counts all of them.
- **Screensaver Energy and Cameras:** clock and heading line up with the rest.

## 26.12.38 – 22.12.2026

**Happy holidays!** Thank you for an amazing year, for every issue, idea and pull request. For this update we used Casora the way you do: on the phone, at the wall tablet, only with the keyboard and in the Studio for the first time. Most of what follows comes from that. In the new year we really get going again, with lots of new ideas. We wish you happy holidays and a great start to the new year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### New
- **Wall tablet (#337):** clock and date can be large, and the room bar can be switched off for a tablet that stays in one room. Studio: Settings, Look. Thanks to @KBringloe.
- **Universal tile (#337):** the large status can be switched off, and a text of your own can stand below it, for example how long the state has lasted. Thanks to @KBringloe.
- **Tampering (#369):** if a doorbell, window sensor, keypad or lock reports tampering, the bell shows it. Phones chosen under "Alarm on the phone" get an ordinary message. Thanks to @carsten862.
- **Vibration at windows (#369):** if a window sensor also reports vibration, it counts under Security like motion, only while nobody is home. The switch for motion sensors turns it on. Thanks to @carsten862.
- **Media library:** choose music in the player's popup, no longer only continue it. “Media library” opens the playlists, albums and radio stations of the speaker, with covers, search and queue. It appears on every player that Home Assistant can browse, for example Sonos, Music Assistant or Plex.
- **Calendars show their own icon (#423):** a calendar with an icon in Home Assistant shows it in its color instead of the dot, in the calendar popup and in the Day line screensaver. Thanks to @ejetzass.
- **Coffee machine on a smart plug (#421):** the coffee machine tile has a new optional field "Smart plug". When it is set, the tile switches the plug instead of the machine. Thanks to @ejetzass.
- **Works with the keyboard:** badges, the bell, the menu and the controls in popups can be reached with Tab and used with Enter or Space, and screen readers get their names.
- **Appointments arrive at once (#420):** calendar popup, Agenda tile, greeting and screensavers follow Home Assistant's live calendar updates instead of asking every five minutes. Thanks to @ejetzass.

### Improved
- **All designs easier to read:** buttons in Home Assistant's own pages, today in its calendar, switches on active tiles and "Remove all" in the bell now stand out in every design, light and dark. In Casora Dämmerung and Casora Farbe an alarm no longer looks like the accent color, Casora Marine keeps its warm sand by day, and Casora Glas is calmer over dark photos.
- **Lock:** its view lists the lock's own warnings: tampering, vibration and problems (#369).
- **Bell:** a smoke, water or gas alarm that is over now also shows when no dashboard was open at the time, with start and end.
- **After a restart:** popups say that Home Assistant is starting instead of asking you to assign the device again.

### Fixed
- **Time zones (#356):** heating plans, charts, daily counts, due dates and matchdays follow Home Assistant's time zone, even if the browser or tablet is set to another one. Displayed times and "yesterday" follow the time zone in your user profile, also in the Studio. Frigate recordings keep the browser's time zone. Thanks to @ejetzass.
- **Player on Home (#373):** a player started by a scene now shows up right away, also when something else is already playing or the scenes row is open. Before, it often appeared only after switching to a room and back. A playback list you closed opens again when the same music is started anew.
- **Studio, phone layout overwritten:** if the phone dashboard was changed somewhere else, for example in Home Assistant's own editor, saving in the Studio replaced that change without asking. Now the Studio asks first, as it already did for the desktop dashboard.
- **Studio, failed save:** "Save failed" disappeared after a second and "Change applied" took its place. The error now stays until you act, and Cmd/Ctrl+S also saves what you typed just before.
- **Studio on the phone:** the preview shows the room you are editing, a tap on the title or the weather opens its settings, and the short tour no longer closes the tile you came to edit. The temperature is the same as on the dashboard.
- **Second and third alarm system:** their badges opened "Doors & windows"; they now open the alarm.
- **Thermostat:** if Home Assistant refuses the new temperature, the tile goes back to the real one.
- **Timers and recipes:** starting and stopping timers respects the permissions of the signed-in user.
- **Tiles stay put:** after a tap the tiles keep their order for a few seconds, in the row and in rooms on the phone, so the next tap no longer hits a neighbour.
- **Name on the phone:** a long name on Home no longer runs into the weather.
- **Calendar in your language (#419):** the week view shows weekdays in the dashboard's language, and times follow the 12-hour clock if your profile uses it. Thanks to @ejetzass.
- **Energy (#424, #356):** day, week and month begin at midnight in Home Assistant's home, also on a device in another time zone. Thanks to @ejetzass.
- **Photos screensaver (#422):** the room photo no longer jumps back every minute. Thanks to @ejetzass.
- **Smaller things:** new coffee machine tiles are named after the machine, results of past football matches follow your language, hints in the Studio are easier to read, and animations respect "Reduce motion".

### Performance
- **Studio:** on slower devices the Studio froze for several seconds after opening; that search is gone.
- **Dashboard:** the check for weather warnings and the calendar take far less computing time, which helps wall tablets and phones most.

## 26.12.37 – 20.12.2026

**Happy holidays!** One more present before the end of the year: this update brings five new things, and everything from 26.12.36 is listed below too, in case you skipped it. Thank you for an amazing year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### New
- **Screensaver while someone is in the room:** under Screensaver › "Wake on" there is a new choice "When someone is in the room": "Show the screensaver". While the room sensor sees someone, the screensaver runs; a touch, or the new sensor "Wake when someone comes close" (for example the camera motion sensor of the Home Assistant app on the tablet), shows the dashboard. With nobody in the room the display goes dark: Fully Kiosk turns the screen off, an iPad shows black.
- **"Not when" for waking:** a player or switch holds the wake sensor back, for example while a film plays. A touch still wakes the tablet.
- **Laundry still inside:** you choose how long the washer and dryer tile reminds you to unload: until "Unloaded" (as before), 2, 4 or 8 hours, or never.
- **Let an AI set up the Studio:** the "Casora" API in Home Assistant now has two tools, `casora_studio_read` and `casora_studio_propose`. An AI in Assist, or your own assistant over Home Assistant's MCP server, reads a dashboard's settings and proposes changes. They appear in the Studio as a draft; nothing is saved until you press "Save settings". Admins only. See the [guide](https://github.com/SH1FT-W/casora/blob/main/docs/guide.md#let-an-ai-change-casora-studio-settings).
- **Release notes for Home Assistant:** the updates popup showed "No release notes" for Home Assistant Core, Supervisor and the Operating System, because Home Assistant only links to its blog for them. Casora now reads their release notes from GitHub, tidied up, with the changes to the integrations you use first. The AI update check gets them too.

**Also in this update, from 26.12.36:**
- **Agenda tile counts down (#413):** less than two hours before the next appointment the tile says "in 40 min"; a running appointment shows how long it has left. Thanks to @ejetzass.
- **Calendar (#412):** the calendar popup, Agenda tile, greeting and screensavers share one store of events. Thanks to @ejetzass.
- **Waste tile (#356, #415):** "today" and "tomorrow" follow the time zone of Home Assistant's home. Thanks to @ejetzass.
- **Bell (#417):** messages like "Front door locked", "… jammed" and "… finished" now follow the language of your profile.
- **Calendar dates (#416):** weekdays and dates appear in your language. Thanks to @ejetzass.
- **Chart (#414):** screen readers read the value once the data arrives. Thanks to @ejetzass.

## 26.12.36 – 20.12.2026

**Happy holidays!** This is the last big update of 2026. Thank you for an amazing year, for every issue, idea and pull request. In the new year we really get going again, with lots of new ideas. We wish you happy holidays and a great start to the new year!

![Happy holidays from Casora](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.12.36-holidays.webp)

### New
- **Agenda tile counts down (#413):** when the next appointment is less than two hours away, the tile says "in 40 min" instead of the time; a running appointment shows how long it has left. The Day line uses the same words. Thanks to @ejetzass.

### Changed
- **Calendar (#412):** the calendar popup, the Agenda tile, the greeting and the screensavers share one store of events, so each calendar is asked once instead of once per view. Thanks to @ejetzass.
- **Waste tile (#356, #415):** "today" and "tomorrow" follow the time zone of Home Assistant's home, also on a device in another zone. Thanks to @ejetzass.

### Fixed
- **Bell (#417):** messages like "Front door locked", "… jammed" and "… finished" appeared in German in every language. They now follow the language of your profile.
- **Calendar dates (#416):** weekdays and dates in the agenda popup, the Agenda tile and the "Next up" lines appeared in German in every language. Thanks to @ejetzass.
- **Chart (#414):** screen readers kept the loading text instead of the value once the data arrived. Thanks to @ejetzass.

## 26.12.35 – 18.12.2026

### New
- **Rooms instead of favorites on the phone (#410):** a switch in the Studio under Phone. Home then lists every room with up to four tiles, in the order of the room menu, like Apple Home. A tap on the name opens the room.
- **Own timer lengths in the quick menu (#411):** in the Studio under "Hold and sort tiles" you set up to four lengths, e.g. 1h, 2h, 4h, 8h. Empty keeps 15 and 30 minutes, 1 and 2 hours.

## 26.12.34 – 17.12.2026

### New
- **System tile, popup and badge:** one tile for the health of your Home Assistant: open updates, repairs (admins only), low batteries, devices offline for more than an hour and the last backup, plus disk, processor and memory if you use System Monitor. Every section can be switched off in the Studio. The badge counts repairs and updates and hides when there is nothing to do.
- **"Only on detection" for every camera (#399):** the choice under "Refresh image" is now there for camera and Frigate tiles too, not only for the doorbell.

### Changed
- **Updates (#379):** the Updates tile, badge and popup show updates only. Home Assistant's repairs are in the new System tile.
- **Doorbell tile (#399):** two minutes after a ring the tile says again who is at the door, instead of the ring for ten minutes.

### Fixed
- **Cameras in the security badge (#399):** the line stayed "Quiet" although the camera detected a person, a pet or motion. It now shows what the camera's own sensors detect, e.g. for Reolink. The same goes for the "Cameras" tile on the phone.
- **Gear in the cameras popup (#399):** opened from the security badge, it always led to the first camera. It now opens the security badge in the Studio.
- **Calendar popup (#405):** days and all-day appointments follow the time zone set in the profile. Thanks to @ejetzass.
- **Energy badge of a room (#408):** solar, battery and grid sources and statistic values such as peak or average no longer count as consumers. Thanks to @ejetzass.
- **Day line (#401):** the bands of all-day appointments keep their distance from the heading and the plates. Thanks to @ejetzass.
- **Translations (#406, #407):** the empty shopping list in the recipe popup and seven more lines appeared in German in every language. Thanks to @ejetzass.
- **Popup head:** the energy popup could say "Off" because it took the word of the tile that opened it.

## 26.12.33 – 15.12.2026

### New
- **Own names for entities in popups (#402):** every entity you add under "Entities in popup" gets a name field in the Studio. The popup row and the page it opens show that name, empty keeps the name from Home Assistant. Own badges now show the entities added to their popup too.
- **Doorbell picture "Only on detection" (#399):** a new choice under "Refresh image" on the doorbell tile. Like "Never" it does not fetch pictures on a timer, but it fetches one new picture when someone rings or the doorbell detects a person or motion. Good for battery doorbells.
- **Day line: all-day and multi-day appointments (#401):** the Day line screensaver shows them as bands above the line. Thanks to @ejetzass.

### Fixed
- **Camera popup on the phone (#399):** "Recordings" ran past the edge of the events plate and the page could be pushed sideways. The time is shortened now, the link stays whole.
- **Doorbell motion and person (#399):** the pages of a device with several motion sensors were all titled with the device name. They name the sensor now, e.g. "Doorbell person".
- **Light popup main switch (#403):** in a room without a light group it turned on only the first lamp. It turns on all lamps of the room. Thanks to @ejetzass.
- **Heating schedule (#400):** "today", "now" and the active slot follow Home Assistant's time zone. Thanks to @ejetzass.
- **12/24-hour clock (#397):** Tanken, the lock popup and the hours in charts follow the profile's setting. Thanks to @ejetzass.
- **Screen readers (#404):** the label of the popup's header switch is translated.

## 26.12.32 – 14.12.2026

### New
- **Weather station (#383):** your own weather station gets a tile and a popup, whatever the brand. The tile shows temperature and wind with a needle that follows the wind, when it rains the rain comes first, in strong gusts the gusts. The popup has a compass, the rain of the last 24 hours hour by hour, the week and the month, the readings and their history. Add it in the Studio as "Weather station", its sensors are found on their own. Values your station does not measure are left out.

### Fixed
- **History of an unavailable sensor:** the number above the curve said "Now" although it was the last known value. It says "Last" there.
- **Status line on tiles:** a line that was a tiny bit too wide ended in "…" instead of using its short form.

## 26.12.31 – 14.12.2026

### New
- **Chargers nearby without a car (#375):** the list of charging stations has its own tile now, for example for visitors. Add "Chargers nearby" in the Studio. The tile says how many there are around your home, a tap opens the same list as in the car popup. As before it needs your own key for Open Charge Map. Whether a charger is free right now is not part of that data.
- **A badge opens a tile's popup (#376):** your own badges have a new choice under "On tap": "Popup of a tile". Pick the tile, and the badge opens its popup, with its own content too. Moving or editing the tile changes nothing about that.
- **Slovak (#395):** Casora speaks a tenth language. Thanks to @Hardo12.

### Improved
- **Plainer words (#389):** the light popup names the white tone ("Warm") instead of 3000 K, and dates behind "since" are written with a short month name. Thanks to @ejetzass.

### Fixed
- **Rooms with Cyrillic or Greek names on the phone (#396):** only the first room opened and error cards appeared. Every room opens again, dashboards do not have to be saved again.
- **Progress dot in the media popup:** in the large view the dot was cut off at the very start and end of the bar.
- **Arming without a code (#390):** if the alarm panel asks for a code, the popup with the keypad opens instead of nothing happening. Panels with a default code in Home Assistant still arm directly. Thanks to @ejetzass.
- **Room temperature for the climate badge (#393):** the suggestion now goes by what Home Assistant says about a sensor, not by words in its name. Thanks to @ejetzass.
- **Charging stations on the phone:** long text in the recommendation wraps, and the time of the data follows the time zone you chose for the dashboard.

## 26.12.30 – 13.12.2026

### New
- **Games large in the media popup:** when a game with a picture is running on a PlayStation, Xbox or Nintendo, the picture now fills the whole width at the top of the popup, as it does for films and music. Until now it sat small inside an empty volume ring. Without a picture or when switched off, the quiet disc with the console's symbol stays.

### Fixed
- **One shared rule for 12 or 24 hours (#394):** the bell, the kitchen timer, the charts, the screensaver and media now decide in one place how the time is written, instead of each with its own copy. Nothing looks different, but future corrections apply everywhere. Thanks to @ejetzass.

## 26.12.29 – 13.12.2026

### New
- **Media popup like in the cinema:** when a film, a series or music with a cover is playing, the cover fills the whole width at the top of the popup instead of sitting small and round in the disc. Below it are the title, the progress, the keys, a volume bar and the sources. Without a cover and for game consoles the round view stays. The view is chosen when the popup opens, so the keys do not move while it is open.

### Fixed
- **Alarm popup shows the panel you tapped (#391):** a tile for an alarm panel other than Alarmo still opened the popup for Alarmo, and without Alarmo it said "unavailable". The popup now shows the tile's own panel. If you want Alarmo there, choose it in the Studio in the field for the popup's alarm panel. Thanks to @ejetzass.
- **Solar tip counts batteries correctly (#392):** when a battery without a power sensor fed the grid at night, the tip took that for surplus solar power. A tip also stayed on when the Energy settings no longer named a source. In return, the power sensor of the grid connection is now enough, the solar system itself no longer needs one. If a grid connection or battery has no power sensor in the Energy settings, the tip no longer appears in most homes; add the sensor there. Thanks to @ejetzass.

## 26.12.28 – 13.12.2026

### Fixed
- **Only the kitchen timers you picked (#381):** if the Kitchen timer tile lists certain timers, the screensaver, the bell and the finished popup now follow that choice too. Until now the screensaver showed every visible timer, including those used by automations, and when one ran out it ended the screensaver, opened the popup and rang the bell. Without a choice everything stays as it was.
- **Sidebar in phone browsers (#382):** in Safari and other browsers a swipe from the edge switches apps or pages, so Home Assistant's sidebar was out of reach. The "⋯" menu has the "Home Assistant" entry again there, and it opens the sidebar. It does not show in the Home Assistant app, in kiosk mode or while the sidebar is on screen.
- **Calendar popup in the right time zone (#388):** the popup now requests events by the days of the time zone set in Home Assistant. With a browser in another time zone, events at the edge of the range could be missing. Thanks to @ejetzass.

## 26.12.27 – 12.12.2026

### Fixed
- **Screensaver with a bright strip at the edge:** with landscapes and photos, a thin undimmed strip could show along one or two edges of the screen. The dark shade behind the clock moved along when the content wanders a few pixels against burn-in. It now always covers the whole picture.

## 26.12.26 – 12.12.2026

### New
- **Text size per device (#359):** a wall tablet can show Casora in larger text. Switch on "Text size control on the dashboard" in the Studio under Settings › General › Speed, then an "Aa" button appears in the room header on tablets and desktops. It offers Normal, Larger and Largest (100, 115 and 130 %). The choice is kept in the browser of that device, so other devices keep their own size. Greeting, badges and popups grow with it; tiles grow to 115 % at most, the header and Home Assistant's own dialogs keep their size. Off by default. Thanks to ejetzass.
- **Own waste bin types in the Studio (#342):** under Settings › Home & devices › Waste collection you can now add your own bin types: the words a pickup title must contain, a color and an icon. They are checked before Casora's built-in table, so a bin your town names differently gets the right color and icon on the waste tile and in the waste popup. Thanks to ejetzass.

### Fixed
- **CO₂ sensor as air quality (#384):** with a CO₂ sensor in ppm picked as the room's air quality, the badge showed only the bare number and its tap opened the climate popup with the temperature, with no CO₂ anywhere. The badge now rates the reading in words and color (up to 1000 ppm excellent, up to 1500 moderate, up to 2000 poor, above very bad), and the popup opens with the CO₂ reading in the dial and its history. The same holds for a particle, VOC, NO₂ or CO sensor picked there. Reported by carsten862.

## 26.12.25 – 12.12.2026

### Improved
- **Cookidoo button opens the recipe:** when Claude's recipe idea comes with a Cookidoo recipe, the green button in the Recipes popup now reads "Open recipe in Cookidoo" and opens that recipe in the Cookidoo app; where the app is missing or does not take the link, the recipe opens on cookidoo.de. The separate "Open recipe" button is gone. Without a known recipe the button opens the Cookidoo shopping list as before. The reason under the idea now only says why the dish fits, no longer whether a link was found.

## 26.12.24 – 11.12.2026

### New
- **Alarm push for smoke, gas, CO and water (#377):** Casora can now send a critical push to your phones when a smoke, gas, CO or water detector goes off or an alarm panel triggers. It arrives right away, sounds even in Do Not Disturb (iPhone: allow critical alerts for the Home Assistant app; Android: alarm channel) and names the room, e.g. "Smoke detected: Kitchen". Tapping it opens the Casora dashboard. When the detector is back to normal for a minute, an all-clear such as "Smoke cleared: Kitchen, 11:05 to 11:09" replaces the alarm on the lock screen. One alarm per detector, no repeats, and a restart of Home Assistant with a detector that is already on does not alarm again. Pick the phones under Studio, Settings, Bell & messages, Alarm on the phone; nothing selected means off.
- **Ended alarms stay in the bell (#377):** when a smoke, gas, CO or water detector or an alarm system calms down again, the bell keeps an entry with start and end, for example "Smoke detected, 11:05 to 11:09" under the detector's name, in a calm colour instead of red. It stays, also after reloading the page, until you swipe it away or use "Remove all". While the alarm lasts, only the live entry is shown. The entries are kept in the browser for up to 30 days.

### Fixed
- **Bell without a dot for a repeated alarm (#377):** when a smoke, gas, CO or water detector or an alarm system went off again within two hours of an earlier alarm, the bell listed the alarm but showed no dot, because the new alarm took the time of the first one, which was already read. Every new alarm now counts as new. An alarm that lasts through a restart of Home Assistant stays read.

## 26.12.23 – 11.12.2026

### New
- **HA repairs in the Updates popup and the bell (#379):** open repairs from Home Assistant, such as the alert "Update Home Assistant Core to address orjson vulnerabilities", now appear in the Updates popup as their own group "Repairs", the critical ones first, and each one as an entry in the bell, critical repairs and errors highlighted. Tapping one opens the repairs page in Home Assistant. Every open repair counts on the Updates tile and badge. Ignored repairs stay hidden, and an entry disappears once the repair is fixed or ignored. The bell's new category "Repairs" can be turned off under Studio, Settings, Notifications. Only administrators see repairs, as in Home Assistant.

## 26.12.22 – 11.12.2026

### Fixed
- **Sensor history in the colour of the moment (#377):** a window, presence or smoke sensor opened from its security badge drew every past entry and the bar in the colour of its state right now, so the same opening turned red or green after the fact, next to a green ring. Every entry now keeps the colour of its own state: an open window, door or garage in orange, smoke, gas, CO and water in red, motion and presence in neutral teal. The ring uses the same colour while the sensor is active, so an open window no longer looks fine. Presence and motion badges in Security show their own symbol instead of a door.

## 26.12.21 – 10.12.2026

### Fixed
- **Energy popup dimmed and not tappable (#308):** when the house power sensor was unavailable for a moment, the whole energy flow was dimmed and its circles could not be tapped. The flow now stays live as long as any of its sensors has a value, and the large number shows the house value from the flow. Only when nothing has a value is the popup shown as offline.
- **Energy flow dots beside the lines (#308):** on narrow phones such as the iPhone SE, and in Safari with zoom, the moving dots ran next to their lines. They now stay on the lines at every size.

## 26.12.20 – 10.12.2026

### Improved
- **Weather effects per room (#374):** "Weather effects on the dashboard" is now a choice: Off, Home only or Everywhere. Each room has its own switch "Weather effect in this room" under Appearance, so with "Home only" you can add a room (a terrace, the garden) and with "Everywhere" leave one out. Existing dashboards keep what they had. On the phone only Home shows the effect, as before.
- **Covers with a frame:** an album cover with a solid border baked in on all four sides is shown without that border, so the rounded corners no longer look clipped. This applies to media tiles, popups, the room header, the media badge, Now Playing on the phone and the music screensaver. Covers without such a border are shown exactly as before.

### Fixed
- **Album colour the same in every browser:** the tint taken from a cover could differ between Safari and Chrome, most visibly on covers with fine patterns or dark borders. Now Playing and the screensaver now sample the cover the same way everywhere, and large covers are sampled faster.

## 26.12.19 – 10.12.2026

### Improved
- **Waste calendars in the greeting (#368):** a calendar whose events are mostly bin collections counts as a Waste calendar even when it is not set in the Waste settings, so the greeting line skips it. The Studio marks such a calendar in the calendar list. Thanks to @ejetzass.

### Fixed
- **Separate security badges (#369):** a motion, occupancy, presence, tamper, vibration or safety sensor in a security slot now speaks by its kind ("Detected", "OK", "Tampered") instead of "Closed", the same on the dashboard and in the Studio preview.
- **Studio (#369):** a click on an own badge in the preview opens the editor at that badge.

## 26.12.18 – 09.12.2026

### New
- **Kitchen timer:** timers from Home Assistant (timer helpers) get their own tile with a large countdown and ring, a popup with a dial to set the time and quick buttons, and a done state. A finished timer ends the screensaver, opens its popup, plays a short tone (can be turned off) and shows in the bell; "OK" clears it on every device. While a timer runs, the screensaver shows it at the top.
- **Clean rooms:** in the robot vacuum popup you pick one or more rooms and start them together (Home Assistant 2026.3 or newer, rooms assigned to the robot in Home Assistant). The tile shows the room being cleaned, Stop sends the robot home, and the bell says "Living room vacuumed".
- **Warnings and pollen on Home:** warnings from DWD and NINA (and GeoSphere Austria) share one line under the greeting and on the screensaver; a NINA copy of a DWD warning shows once. Pollen appear from "moderate" for the types you pick in the Studio. Tapping opens the full text.

### Improved
- **Day line on the screensaver (#364):** appointments show in the color of their calendar, in day and night, on a neutral line, and an appointment that runs past the window's edge ends square there. Thanks to @ejetzass.

### Changed
- **"Offline" for unavailable devices (#370, #362):** device rows, search and the lights popup now say "Offline" for a device that cannot be reached, like the count in the popup's header. Thanks to @ejetzass.

### Fixed
- **NINA warnings since Home Assistant 2026.11:** the weather warning tile and the bell showed a NINA warning only as a general warning of the lowest level. They read headline and level again.

### Quality
- **Screensaver kinds (#371):** a listed screensaver kind can bring its own drawing, so a new kind needs no change to the screensaver core. Nothing changes on screen. Thanks to @ejetzass.

## 26.12.17 – 07.12.2026

### New
- **Own bin types for the waste tile (#366):** your own entries (words, color, icon) are checked before the built-in bin table, so a collection like "Textile" gets its own color and icon on the tile and in the popup. They are cleaned when saved and go along when a dashboard is shared. Editing them in the Studio follows. Thanks to @ejetzass.

### Improved
- **Readable dim text (#367):** the dim sub-line color of Dämmerung (dark) and Salbei (dark and light) now reaches 4.5:1 contrast. Thanks to @ejetzass.

## 26.12.16 – 07.12.2026

### Fixed
- **Lights popup (#363):** a lamp that is unavailable is no longer switched or dimmed from the popup. Its page shows "Unavailable" with an inert dial, and the room dial only drives the lamps that work. Thanks to @ejetzass.

### Quality
- **Display zone check (#365):** a test now fails when new code reads dates or times in the browser's zone instead of the display zone. Thanks to @ejetzass.

## 26.12.15 – 07.12.2026

### Improved
- **Light tiles with several lamps (#361):** a tile is offline only when every lamp of its list is, and then says "All offline"; with one lamp out it shows the count, for example "3 on · 1 offline". A tap on its icon or its switch now switches the whole list like the light badge: if any lamp is on, all go off, else all go on. Thanks to @ejetzass.

### Fixed
- **People popup on the phone (#358):** with at least one person in the people badge, the popup dropped every device tracker, also the ones that stand for other people. Now only trackers that belong to a listed person are left out.
- **Security:** the phone check on the User-Agent no longer slows down on a crafted header, and the Studio opens only dashboards on the same host.

## 26.12.14 – 07.12.2026

### Improved
- **Display zone everywhere (#355):** the "since" texts (alarm, person, pet, lock, smart meter, goals, heating, media, switches, contacts), the visit and lock event lists, the heating schedule and the Studio's clock preview now follow the Display zone like the tile and the screensaver. With the profile set to "server" and a tablet in another zone, the heating schedule's "today" is Home Assistant's day. With both zones equal nothing changes. Thanks to @ejetzass.
- **Security covers (#357):** the security covers and the blinds tile now decide "open" by one rule. A blind closing without a position counts as closed in both, and "X of Y open" counts only covers that are available; with all of them unavailable it says "Unavailable". Thanks to @ejetzass.
- **Energy popup:** day, week and month now read the same hours of the statistics, and week and month also say up to which hour ("This week · as of 13:00").
- **Popup columns (#352):** the calendar, football and media columns are built in the same place as all other popup columns; nothing changes on screen. Thanks to @ejetzass.

### Fixed
- **Typing on an Android tablet (#353):** in landscape the on-screen keyboard made the window so low that the dashboard switched to the phone layout and closed the popup. While a text field has focus that no longer happens; turning the tablet still switches. Thanks to @ejetzass.
- **Doorbell on the camera tile (#354):** a plain camera tile missed a ring in the first seconds after loading. It now draws itself once more when the data it needs has arrived. Thanks to @ejetzass.
- **Energy popup, day larger than the week:** a week loaded just before the full hour and a day loaded just after it could show a day larger than its week.

## 26.12.13 – 07.12.2026

### Improved
- **Fan and air purifier popups on a wide screen (#350):** with a short Status list (up to two rows) the popup is one column, 552 wide: dial, history, status, as on the phone. With three or more Status rows it stays two columns. A device with PM2.5 alone no longer gets an empty Status block. Thanks to @ejetzass.

### Fixed
- **Fans and air purifiers without speed (#349):** a device with presets but no speed showed "Off" in its popup while it was on, and offered levels and a slider that Home Assistant refuses. Its popup now shows a status dial with the preset ("Sleep") and the presets beside it. A filter counted in hours reads "718 h" instead of "718 %". Thanks to @ejetzass.

## 26.12.12 – 07.12.2026

### Improved
- **Fuel prices tip (#347):** with a slow price source (the Fuel Prices integration at its 24 h default), the time-of-day tip no longer counts down its learning days and then vanishes without a word: the tile says the prices come in too rarely for a tip. Tankerkönig keeps its tip as before. Thanks to @ejetzass.
- **Popups open faster (#348):** opening a popup no longer searches the whole page about ten times; it only looks inside the popup. Thanks to @ejetzass.
- **Popup columns (#345):** all popup columns are built in one place; nothing changes on screen. Thanks to @ejetzass.
- **Solar and battery in the Studio (#308):** the energy tile's fields say what they do: usually leave them empty, because Home Assistant's energy settings are added up, and a sensor here replaces them. "Battery today" is now "Battery discharged today". For a storage with only separate charge and discharge sensors the hint points to "Two sensors" in Home Assistant's battery settings.

### Fixed
- **Energy pages with several sources (#308):** with the second solar system or battery picked in the chart, reading the chart now shows that source's value; before, the big number stayed on the current total.

## 26.12.11 – 06.12.2026

### Improved
- **Day line headline (#333):** the screensaver's day line says when in plain words: "starts now", "55 min left", "ends in 5 min", "at 18:00", "Tomorrow at 09:00". Appointments that overlap get their own lanes instead of lying on top of each other. Thanks to @ejetzass.
- **Cameras screensaver (#344, #346):** the head says that a tap on a camera opens the live picture and a tap anywhere else opens the dashboard, and the live picture shows "‹ Back to the cameras". Free cells of a grid that is not full show a house and "Dashboard". In the alternating screensaver, a live picture no longer closes onto another kind. Thanks to @ejetzass.
- **Screensaver page in the Studio (#341):** the chips above the preview are now the one control for the kind of screensaver; the second "Screensaver" select is gone. The chips keep the keyboard focus. Thanks to @ejetzass.
- **Waste tile (#340):** auto-setup, the Studio and the tile now use one rule for what counts as a waste source, so auto-setup no longer adds a waste tile that stays empty. A waste calendar hidden in Home Assistant is no longer picked up on its own: name it under Settings › Waste collection and it always counts. Thanks to @ejetzass.
- **Cameras tile on the phone (#339):** when the cameras of the Home security badge are in several rooms, the Cameras tile now sits on Home instead of in the room of the first camera.
- **Fuel prices (#336, #343):** the Studio tile list shows the Fuel prices tile's prices instead of "Not set", and Dutch stations (TinQ, BP, Tango, OK, Argos, Pin & Drive) show their logo. Thanks to @ejetzass.
- **Weather effects:** fog no longer lays a grey veil over the house photo; rain, snow and wind stay.

### Fixed
- **Desktop without hover (#338):** on a wide screen that reports no hover (for example a Windows PC with touch or pen), the dashboard showed no room bar, the clock halfway down the left and the Now Playing card under the sidebar. From 1601 px the desktop layout now always applies.
- **Clamped screensaver headlines (#335):** a headline cut to two lines no longer shows the top of its next line, and letters like g, p and y are no longer cut off. Thanks to @ejetzass.
- **Tap target test (#334):** the test now checks every script, not only the local ones. Thanks to @ejetzass.

## 26.12.10 – 06.12.2026

### Improved
- **Lamps offline in popups (#318):** the light popups and the Studio preview now count lamps the same way as the light badge and tile, and say when lamps are offline, for example "4 of 7 on · 1 offline". Thanks to @ejetzass.

### Fixed
- **Arm warning (#321):** arming the alarm now asks about every open door and window the security badge counts, not only the security devices of the rooms. Doors and windows hidden or excluded in the Studio stay out. Thanks to @ejetzass.
- **Camera history strip (#332):** the strip no longer builds a new time format every minute, which slowly used up memory on wall tablets. A new test checks every timer for this. Thanks to @ejetzass.
- **Tile row on tablets:** right after loading, a row whose tiles all fit could keep two page dots and a faded right edge. The row now measures again once the tiles have slid in.

## 26.12.9 – 06.12.2026

### Improved
- **More readable designs:** all seven designs were measured for contrast, light and dark, on desktop and phone. Secondary text, state text on lit tiles and warning text in popups are darker by day and lighter by night where they were hard to read; Casora Glas got its own secondary text over the photo. In Casora Farbe the tiles keep their bright colours and the text on them turns dark on light colours such as yellow, orange and teal.
- **Symbols always white:** symbols on a coloured circle are white everywhere, in the bell, on tiles, badges and in popups. Where white would be hard to read, the bell uses a deeper shade of the colour. The main button of a popup, such as "Lock" in the lock popup, is white on a deeper accent too.

### Fixed
- **Energy popup consumers (#331):** sensors of an inverter or a battery from the Energy dashboard no longer show up as household consumers, and a consumer list you chose in the Studio is no longer replaced by the automatic search.
- **Agenda tile in the English Studio:** the Studio preview showed the Agenda tile's next appointment in German ("Morgen 11:00").
- **Calendar:** the days of the neighbouring months in the month view were too faint.

## 26.12.8 – 06.12.2026

### New
- **Fuel prices tile without a car (#274, #328):** under Studio › Fuel prices › Nearby you switch on E5, E10 and Diesel, with prices measured from home. A new Fuel prices tile shows them side by side (or the cheapest price and a count when they do not fit), and its popup opens the familiar fuel prices view with a choice of fuel above it. Thanks to @ejetzass.

### Improved
- **Agenda tile in auto-setup (#322):** auto-setup now adds the Agenda tile when the house has a calendar with appointments. Thanks to @ejetzass.
- **Pulse and football tiles in auto-setup (#329):** auto-setup, the Studio and the tiles now decide with the same rule whether there is data. A house with Pulse devices but no problems sensor now gets the Pulse tile, and the Studio offers the Pulse tile only when it would find data. Thanks to @ejetzass.
- **Station logos from the name (#327):** when the source sends no brand, as the Fuel Prices integration does, the brand is read from the station name, so known brands show their logo instead of the pump icon. Thanks to @ejetzass.
- **One search window in the Studio (#289, #325):** adding a tile, the Studio search and the bell's ignore list now share one search window, with the same keys and behaviour everywhere. Thanks to @ejetzass.

### Fixed
- **Station logos in the list (#330):** in the fuel prices station list the logos sat a few pixels off and were cut off. They now fit their place. Thanks to @ejetzass.

## 26.12.7 – 06.12.2026

### New
- **TV remote community card (#269):** a tile for TVs and boxes of Home Assistant's Android TV Remote integration shows on/off and the running app. Its popup hosts the Firemote card when it is installed; otherwise Casora brings its own remote with direction pad, back, home, play/pause, volume and the apps. Add it in the Studio under Community.
- **Clock screensaver:** a new screensaver shows the time as a clock face with a sweeping second hand or in large digits, 12 or 24 hours as Home Assistant is set.
- **Wall tablet battery:** under Studio › Settings › Tapping & tablet › Wall tablet a small battery under the top right capsule shows the wall tablet's charge, from a battery sensor, Fully Kiosk Browser or the Fully Kiosk integration. When it runs low and is not charging, the bell says so. Off by default.

### Improved
- **Room list on tablets and displays (#224):** a tap on Home while Home is already open now opens the room list, like the Rooms button on the phone. On every device the room list is grouped by Home Assistant's floors when rooms sit on more than one floor.
- **Buttons on the music screensaver:** play/pause, next, previous and volume work right on the screensaver without waking the dashboard. A player paused there stays on show for 10 minutes so you can start it again.

### Fixed
- **Several batteries or solar systems (#308):** with more than one battery or solar source, their circles in the energy flow now open the Battery or Solar page instead of the first sensor, and the head of the Battery page shows the batteries' power instead of the house's.

## 26.12.6 – 05.12.2026

### New
- **Calendar filter for the screensavers only (#310, #315):** under Studio › Settings › Calendars a second title filter hides events on the screensavers only; the Agenda tile, the greeting and the calendar popup still show them. Thanks to @ejetzass.

### Improved
- **Tap on a dial's ring (#316):** on touch devices a tap on the ring of a dial, away from the knob, now sets the value there, like a mouse click. A touch at the knob still grabs it, and a tap right after scrolling changes nothing. Thanks to @ejetzass.
- **Screensaver and "since" times in your profile's time zone (#320):** when your Home Assistant profile uses the server's time zone, the screensaver clock, its dates and events and the "since" line of a tile now follow it, like the clock in the top bar. Thanks to @ejetzass.

### Fixed
- **Blinds popup (#317):** the words under the dial ("3 of 5 open") now follow the covers like the heading instead of keeping the count from when the popup opened. Thanks to @ejetzass.
- **Guide and README (#319):** they now say exactly when the alarm asks before arming and disarming. Thanks to @ejetzass.

## 26.12.5 – 05.12.2026

### Fixed
- **Release notes in the update popup:** since Home Assistant 2026.12 the update popup showed "No release notes" for every update, because Home Assistant now delivers the notes in a different format. Casora reads both formats again.
- **Same-named devices in auto-setup (#313):** when two devices in one area shared a name, for example a speaker and a TV both named after the room, auto-setup suggested only one of them. Both are suggested now; one machine seen through two integrations (maker integration and WashData) still appears once. Thanks to @ejetzass.
- **Waste tile in auto-setup (#314):** creating another dashboard left out the waste tile when the waste data set up in the Studio did not match the automatic detection. The calendar and sensors from Casora's waste settings now count as well. Thanks to @ejetzass.

## 26.12.4 – 05.12.2026

### New
- **Moon phase in the Sky screensaver (#305):** at night the moon shows its real phase instead of a full disc, lit on the right while waxing (mirrored south of the equator). Thanks to @ejetzass.
- **Several batteries and solar systems (#308):** every battery and every solar source in Home Assistant's energy settings now counts. The energy flow and the Battery tile show one shared charge level (weighted by capacity when Home Assistant knows it), and the Battery and Solar pages list each one with its power and charge level. The charge level sensor from Home Assistant's energy settings is used first.

### Improved
- **Fuel prices page (#311):** the map is now the page's square centrepiece with the radius circle in its middle, stations without a logo show a pump icon instead of initials, the cheapest stations keep their full name, and long lists open with "Show all". Thanks to @ejetzass.

### Fixed
- **Finger taps in popups (#306, #307):** on touch devices some controls only reacted to a mouse click: the waste popup's "Put out" switch, the add button of the shopping list, the actions of the person popup, the "Device" row of a sensor page, the live picture of a Frigate camera and the camera timeline. They react to a finger tap again, once per tap. Thanks to @ejetzass for the report and the analysis.
- **Fuel prices page header (#312):** while the fuel prices page of the car popup was open, its header could switch back to the car's title and status. It now stays until you go back. Thanks to @ejetzass.
- **Phone header without the bottom bar (#309):** on a phone dashboard without the bottom navigation bar, the capsule with the bell and Assist covered the title and weather. The header now keeps room for it. The display diagnosis reports where the capsule sits and whether it covers anything. Thanks to @Tokisuve.

## 26.12.3 – 04.12.2026

### Fixed
- **Day line headline (#303):** a running appointment was sometimes counted as the next one, and the headline counted down into the minus ("in -12 min"), in other languages in German. It now reads as running ("now · until …"). In the minute an appointment ends, the calendar tile, greeting line and screensavers move on to the next one. Thanks to @ejetzass.
- **Sun before sunrise in the Sky screensaver (#304):** just before sunrise the sun could jump to three quarters of its arc. Day and night now follow the times of the sun, not its state, which Home Assistant changes at a slightly different moment. Thanks to @ejetzass.

### Quality
- The Studio draws its icons from the same table as the dashboards, which makes the Studio about 277 KB smaller (#297). Thanks to @ejetzass.

## 26.12.2 – 04.12.2026

### Fixed
- **Doubled device names:** since Home Assistant 2026.11 an entity you named yourself carries its device name in front, so a thermostat named "Underfloor heating Hallway" on the device "Hallway" read "Hallway Underfloor heating Hallway". Tiles, badges, popup titles and rows, the search, confirmations and notifications show your own name again when it already contains the device name; the room list of a heating group shows the short name ("Hallway"). A name that does not contain the device name stays as Home Assistant gives it ("Hallway Thermostat").
- **Screensaver memory on wall tablets (#302):** the screensaver built new date formats on every redraw, which held memory until the browser freed it late. It now keeps one per language. Thanks to @ejetzass.

### Quality
- The day wording (Today, Tomorrow, weekday, date) is written in one place (#301). Thanks to @ejetzass.

## 26.12.1 – 04.12.2026

### New
- **Sort entity lists by dragging (#279):** the entity chips in the Studio, for example "Entities in popup" in a tile's popup settings, can be dragged into a new order. With a mouse, drag a chip; on a phone or tablet, press and hold a chip until it lifts, then drag it; with the keyboard, focus a chip and press Alt with the left or right arrow key. Lists whose order Casora sets itself (for example the energy list) stay as they are.
- **Timed first for the Agenda tile (#272):** a new switch "Agenda tile: timed events today first" in the Studio settings for calendars. With it on, the Agenda tile shows a running timed appointment first, then a timed appointment later today, and only then a running all-day event. Off by default. Thanks to @ejetzass.
- **Three decimals for Fuel Prices (#285):** prices from the Fuel Prices integration keep their real third decimal everywhere in Tanken, so two stations at 2.082 and 2.079 no longer both read 2.08. Tankerkönig and other sources stay at two decimals. Thanks to @ejetzass.

### Fixed
- **Covers without a position (#266, #281):** a garage door or another cover that only knows open and close got the blind popup with a position wheel, and its buttons sent a position that Home Assistant refused. The popup now shows the state with Open and Close (and Stop, if the cover can stop). In a group of blinds and garage doors, the wheel and the percent buttons only move the blinds that have a position.
- **Lost mouse clicks in popups (#282):** on the desktop, clicks on the mode buttons of a select page (for example Smart Heating Control's Away and Vacation) and on the 24 h / 7 days / 30 days buttons often did nothing, while taps in the app worked. The popup's top section was redrawn on any change in the house; a mouse click that fell on such a redraw was lost. It now only redraws when its own entity changes.
- **Dropdowns in popups (#279):** the open choice list of a select row in a popup (for example a washing machine's program) was see-through and hard to read. It now has the theme's solid background.
- **Room in the Studio's popup preview (#279):** the popup preview in the Studio said "Home" above the title for a tile in a room. It now names the room being edited.
- **Short names start with a capital (#283):** when Casora cuts the room word or a word all names share ("Kitchen cooking" in the Kitchen), the rest kept its lowercase start in English and other languages. It now starts with a capital; names like iPad or eBike stay as they are. Thanks to @ejetzass.
- **Listed doorbell sensor (#276):** a camera's doorbell sensor that you listed as a trigger now reads "Someone rang" on the camera badge and in the bell feed alike. Thanks to @ejetzass.
- **Bell's ignore picker and the sidebar (#296):** the "Which device should the bell ignore?" sheet in the Studio sat half under Home Assistant's docked sidebar. It now starts right of it. Thanks to @ejetzass.
- **Escaping on slow devices (#292):** two fallbacks that only run when Casora's core loads late now show names with <, & or quotes as text. Thanks to @ejetzass.

### Quality
- The Hero settles in a few runs after a tab change instead of about 40 (#284), camera alerts, the map loader and the hold menu's lamp rule each live in one place (#275, #280, #286), unused code and files are gone, including the one-time cleanup of the former self-updater (#290, #295), and several tools and tests for contributors (#277, #278, #291, #298, #299, #300). Thanks to @ejetzass.

## 26.11.39 – 30.11.2026

### Improved
- **Dutch texts (#273):** many Dutch texts that read like word-for-word German are reworded, for example "Zonnestroomtip" instead of "Zonnetip", "Kiepstand" for a tilted window and "Automatische rolluiken". Thanks to @ejetzass.

## 26.11.38 – 30.11.2026

### Fixed
- **Power for media players (#239):** a media player that can be switched on and off (for example an AV receiver) now has the on/off switch in its popup header, on desktop and phone, so it can be switched off while it plays. Which players get it now follows what the player supports, not its device class. A player that is on but idle no longer shows its tile switch as off.

## 26.11.37 – 29.11.2026

### Improved
- **Search on the phone:** the search field glides up from its place under the title, the results hang right under it and reach down to the keyboard, and the page behind is dimmed like the phone's menus. Rows show the tile's own symbol and colour, a second line shows why a match fits (for example another name of the device), and with one or two letters only matches at the start of a word count.

## 26.11.36 – 29.11.2026

### New
- **Fuel prices outside Germany (#262):** Tanken can read its prices from the Fuel Prices integration (ha-fuelprices, HACS), for example in the Netherlands. Casora uses it when neither the Tankerkönig integration nor a Tankerkönig key is set up; the tip for the time of day only counts recent prices. Thanks to @ejetzass.
- **Calendar filter (#198):** in the Studio you can enter words; events whose title contains them no longer show on the Agenda tile, in the greeting and on the screensavers. The calendar popup keeps every event. Thanks to @ejetzass.
- **Screensaver choices in rotation (#258):** cameras, calendars and photos of the screensavers can be chosen in rotation too, each behind a row that shows the current choice. Thanks to @ejetzass.

### Fixed
- **Room bar beside Now Playing (#268):** with a mouse the room bar ran slightly under the round Now Playing button while something played. It now ends with a gap before it. Thanks to @srsly88.

### Changed
- **Badge symbols (#267):** in the Casora design the symbol in a badge's coloured circle is always white, so a header row no longer mixes white and dark symbols. Thanks to @srsly88.
- **Fewer merge conflicts (#263, #265):** the built templates and Studio texts are written with one entry per line instead of one long line, so branches that change different entries merge cleanly. Thanks to @ejetzass.

## 26.11.35 – 29.11.2026

### Fixed
- **Battery cameras (#261):** "Refresh image" on the camera, doorbell and Frigate tiles can be set to "Never". The tile then fetches one picture when it appears and leaves the camera alone afterwards, so a battery doorbell is no longer woken up again and again.
- **Doorbell press on a plain camera tile (#260):** a camera without listed detection triggers shows "Someone rang" after a press of its own doorbell, instead of keeping the usual state. Thanks to @ejetzass.
- **Default tile names in the Studio (#259):** a tile without a device shows its default name in the Studio's language, as the dashboard does. Thanks to @ejetzass.

## 26.11.34 – 28.11.2026

### Fixed
- **Fuel prices map without WebGL2 (#253):** in a browser without WebGL2 (hardware acceleration off, no graphics chip) the map stayed empty and fell back to the simple dot map after a few seconds. Since Home Assistant 2026.10 the map uses a different drawing engine there, which Casora now finds. Thanks to @ejetzass.
- **Doorbell events (#250):** a doorbell event is recognized by its type (device class "doorbell") as well, not only by words like "ding" or "doorbell" in its name. Thanks to @ejetzass.
- **Studio clock preview (#252):** the preview shows the time of the time sensor the same way the dashboard clock does. Thanks to @ejetzass.
- **Assist after a restart (#255):** the sentences that open Casora popups are refreshed once Home Assistant has started, as intended. Thanks to @ejetzass.
- **Wall tablet hints (#256):** the hints of "Return to Home when idle" and "Close popups when idle" say how the two work together: going Home waits while a popup is open, and closing the popup then goes Home too. Thanks to @ejetzass.
- **Dutch (#257):** the Studio calls a popup "venster" everywhere, and a few wordings read less literally. Thanks to @ejetzass.

## 26.11.33 – 27.11.2026

### Fixed
- **French (#248):** Casora addresses you with "tu" throughout, and five texts still said "vous": the hint to tap the rooms, the code field of the alarm, the Studio message when Casora's templates cannot be read, the chart limit and the search hint. They now use "tu" too. Thanks to @ejetzass.

## 26.11.32 – 27.11.2026

Three fixes: custom cards get the tile background, the doorbell buttons work on tablets, and the tablet clock stays.

### Fixed
- **Custom cards (#247):** a card added through "Custom card (YAML)" in the Studio had no background and sat directly on the room photo, while the Casora tiles next to it had their surface. The tile that hosts the card now draws the same surface, corner radius and shadow as every other Casora tile; the card inside stays transparent, so there is no second background. Thanks to @domemshur.
- **Doorbell popup on tablets (#23):** on a touch screen the buttons on and under the live picture (full screen, the camera switch, Listen and Talk) did nothing when tapped, while they worked with a mouse. They now answer a finger like every other button in the popup. Thanks to @vitidron for the patient reports.
- **Clock on portrait tablets:** at some times of day the clock beside the room bar disappeared on a tablet held upright, depending on the digits of the time. It now stays.

## 26.11.31 – 26.11.2026

Hotfix for 26.11.30.

### Fixed
- **Symbols on tiles:** on some devices (for example the Home Assistant app on iPhone) the colored circles of tiles stayed empty, without their symbol. The dark symbol on orange and yellow circles used a color calculation those browsers could not resolve. Tiles show their white symbol again everywhere; badges, popups and the bell keep the dark symbol.

## 26.11.30 – 27.11.2026

Four new things first: the doorbell comes to the front when it rings, the weather moves over the room photo, Assist opens the matching Casora popup, and a wall tablet wakes when someone comes in. Around them, the biggest round of polish Casora has had. Before this release, 20 AI testers clicked through every function on test installations: setup, the Studio and all its settings, phone, tablet and desktop, every tile and popup, security, all languages and the update from older versions. They filed more than 190 findings, and about 150 of them are fixed in this release. On top come seven betas with a card for Smart Heating Control, own badges that show by condition, a room climate chart for the garden, new screensaver choices and the fixes you reported.

### New
- **The doorbell comes to the front:** when the doorbell rings, every open Casora dashboard (wall tablet, desktop, phone) ends the screensaver and opens the doorbell's camera with the live picture; a Reolink doorbell brings its popup with sound, talk and quick replies. Without a touch it closes after a minute and a half, and the dashboard goes back to where it was. A later ring opens it again, a quick second press does not. Nothing opens while someone types or edits, and a doorbell hidden for the signed-in person under "Who sees this?" stays quiet. Studio › Settings › Bell & messages › "Bring the doorbell to the front", on as soon as there is a doorbell with a camera.
- **Weather effects on the dashboard:** rain, snow, fog and wind from the weather move lightly over the room photo of Home and the rooms, on the desktop, the tablet and the phone. Clear or cloudy weather shows nothing, and the room's title stays readable on top. It rests when the device asks for reduced motion, in the performance mode, on a hidden page and while the screensaver shows. Studio › Settings › Look & feel › "Weather effects on the dashboard", on by default.

  ![Rain over the room photo](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.30-photo-weather.webp)

- **Assist opens the matching popup:** ask Assist "Where is it warmest right now?", "Show me the camera at the door" or for the lights of a room, and besides the spoken answer Casora's Assist chat opens the matching popup: a room's climate, the lights of a room or the house, a camera, the weather, security, a device's energy or a room page. It works with Home Assistant's own Assist without an AI model, with sentences in German and English, and with AI agents that have the "Casora" API picked. Casora only uses entities that are exposed to Assist, and only what "Who sees this?" shows that person. Studio › Settings › Look & feel › Top bar and badges (Advanced) › "Assist shows the matching popup", on by default; off on every dashboard also takes Casora's sentences out of Assist.
- **The tablet wakes when you come in:** pick a motion, occupancy or presence sensor under Studio › Settings › Screensaver › "Wake on", and a wall tablet ends its screensaver as soon as the sensor sees someone: by day with Home, at night (22:00 to 5:00) with a dimmed clock. With Fully Kiosk Browser "Turn the screen on" also switches on the screen of the tablet in the sensor's room, at night only dimmed. A tablet someone is using is left alone. Off by default and only on tablets. The sensor is chosen per dashboard, so every tablet that shows this dashboard wakes on the same sensor.
- **Smart Heating Control (#240):** a new community card for the [Smart Heating Control](https://github.com/sandreialexandru/Smart-Heating-Control) integration, one tile per room, named after the room. The tile shows the room temperature and the target ("20.4° · Heating to 21°"). The popup has a dial for the target, "Automatic" to go back to the schedule, the levels (Home, Eco and more) as quick picks, the schedule, the house mode, the current decision and the last 24 hours. "Schedule" shows the week at a glance, switches the day profile and edits a profile's time slots; profile names read as words (Workday, Weekend, Home office). If the integration cannot read its stored schedule, the card shows it read only, so it never overwrites your plan. Thanks to @gekberlin.
- **Own badges with "Show when" (#238):** every own badge gets the condition editor of the tiles (Studio › room › Own badges). Choose all, any or none of the conditions; the badge appears only while they are met and follows the state without a reload, on the desktop and on the phone. Thanks to @stalakerob.
- **Room climate in the garden (#235):** the room climate popup of an outdoor room (garden, terrace, balcony) gets the history chart over 24 hours, 7 or 30 days with the highest and lowest temperature. It takes the house's outdoor sensors and every temperature sensor in that room's Home Assistant area, up to four in one chart with a legend. The tile's new field "More outdoor sensors" adds others, for example a pond or greenhouse sensor. Thanks to @stalakerob.
- **Calendar screensaver, two weeks (#231):** Studio › Settings › Screensaver › "Calendar shows" offers Month (as before) or Two weeks, with this week and the next and the time of every appointment. Thanks to @ejetzass.
- **Close popups when idle (#216):** under Studio › Settings › Tapping & tablet a wall tablet can close an open popup after a while without use (off by default). "Return to Home when idle" now waits while a popup is open. Thanks to @ejetzass.
- **Scenes badge on the phone (#243):** when scenes show as a badge on Home, the new switch "Also show on the phone" puts the Scenes badge into the badge row of the phone's Home as well. The Scenes button at the bottom stays. Off by default. Thanks to @daxy01.
- **Detectors one by one:** Studio › Settings › Home & devices › Security has two switches, "Smoke detectors" (with gas and carbon monoxide) and "Water detectors", and a list "Not counted" that leaves out single detectors everywhere.
- **Burn-in protection as a switch (#230):** the screensaver settings have a "Burn-in protection" switch, on by default. An LCD does not need it. Thanks to @ejetzass.
- **Stop in the blinds popup:** blinds that can stop get a Stop button in their popup, as in the hold menu, for a single blind and for a group.
- **Keyboard in popups (#246):** a tile tap moves the keyboard focus into the popup, Tab stays inside, a long popup scrolls by keyboard and shows a focus ring. Touch and screen readers work as before. Thanks to @ejetzass.
- **Camera detections (#232):** pick, per camera, the sensors and events that count as a detection (Studio › Settings › Home & devices › Cameras › "Camera detections"). When one fires, the camera tile, the Frigate tile and the camera and security badges say the trigger's name with "detected" ("Driveway person detected"), also while the camera records, and the bell gets a row for it; repeated detections of one trigger stack into one row with a count. A ring of the same camera still comes first, and a change right after a Home Assistant restart does not count. Thanks to @ejetzass.

### Improved
- **The phone's back button:** Android's back button or gesture (and the browser's back) now closes an open popup first, goes up one level from a popup's sub page, and leads from a room back to Home. Only then does it leave the dashboard. This also works after Home Assistant's own detail dialog was open.
- **Faster with many rooms:** the phone's Home builds the rooms' headings and tile rows after the page has loaded, in quiet moments or as soon as you open a room. On the desktop a room builds "Now playing" and its folded badge rows only when they show; after a walk through 31 rooms the memory use drops from 231 to 103 MB. Room photos load after the page stands, one after another: 1 picture request instead of 48 in the first three seconds.
- **Less work while idle (#227):** tiles only update when something they show has changed, a tile row no longer checks itself on every state change in the house, a chart with nothing new no longer redraws, and a fridge tile without an entity no longer watches the whole house. In our measurement the dashboard's work dropped by a third to a half. Thanks to @stalakerob.
- **The Studio preview matches the dashboard:** TVs, Apple TV, PlayStation and cameras carry their own icons in the phone preview, a phone room page shows the room's scenes under "Scenes" and "Devices" like the phone, an unlocked lock is orange, blinds say "All open", plants, thermostats and the football club logo look as on the dashboard, an offline device gets the dashed warning rim, badge texts use the dashboard's translation, and "View as" leaves out the rooms that person does not see.
- **Popups say things once and the same way:** the status line in a popup's head stays on one line; the camera tile and its popup name the same state, and a camera that delivers no picture offers "Try again"; the car popup names the lock once; the climate popup says "Humidity good"; the weather says "Partly cloudy" everywhere; the recipe popup shows the meal plan and the shopping list on one plate each; the media popup marks the chosen source, video apps get their own icons and the tile reads "Artist · Title".
- **One rule for colors:** symbols on orange and yellow are dark everywhere (tiles, badges, scenes, bell, popups); open and tilted doors and windows are orange, red only at alarm level; a paused player keeps its device color on the head switch; "1 offline" on the Cameras tile uses the offline warning color; the scene pill in the light design stands out from the room photo; the symbols in the bell settings are pale circles like the other settings lists.
- **Weather from one source:** the room head, the dial, "Now" in the hourly preview and the chart all show the outdoor sensor if there is one, otherwise the weather service. A sensor you picked in the Studio still comes first.
- **Settings in one form:** one save bar per change instead of up to three buttons, "Advanced" looks the same on every page, every row has its title, a sentence below and the field below or the switch on the right, and number fields say what is wrong right at the field.
- **Setup assistant:** the move from existing dashboards counts its own steps ("Move 1 of 3"), "Create dashboard" from the Studio stays a sheet with ✕, Back and Escape and shows its three choices side by side, "Use as Default Dashboard" stands above the preview, a room name that already exists selects that room and says so, with no room picked it says that only Home is created, the welcome counts the Hemma dashboards it found, and "Studio tour" and "Welcome screen" have clearly different names with icons in the Help menu.
- **Day line screensaver (#233):** a running appointment leads ("now · until 19:30"), the line shows 3 hours back and 15 ahead, the color marks what is still to come, appointments close to each other share one plate, and each row has a dot in its calendar's color. Thanks to @ejetzass.
- **Tablets:** at exactly 768 px (a classic iPad upright) the room bar, the clock and the player are there, and on narrow screens the clock sits beside the room bar instead of under it.
- **Badge rows:** an opened badge row is remembered per device, so a tap on one screen no longer opens it on every other screen.

### Fixed
- **Non-admin users locked out of Home Assistant (#244):** the scene tiles asked Home Assistant for every scene's configuration, also in the browser of a user without admin rights. Home Assistant counted the refused requests as failed logins, so with IP ban on, family members' phones got banned. Casora now asks only in an admin's browser. If a device was banned already, remove it from `ip_bans.yaml` and restart Home Assistant once. Thanks to @daxy01 for the detailed report.
- **Weather stations under Security (#220):** a weather station's rain sensor no longer counts as a water detector. Casora recognizes rain sensors by name, by device (weather station, Ecowitt, Davis, Bresser and others) or by a device that also measures wind or rain; real leak sensors keep counting. Thanks to @stalakerob.
- **Phone bar after "back" (#221):** coming back to Casora with Android's back button while a room was open no longer leaves the bar without the bell and the menu. Thanks to @stalakerob.
- **Energy today and this month (#223):** with a meter that counts up forever (for example a Shelly 3-phase meter), the energy popup and the house page showed the meter's total reading. Casora now takes today's and this month's usage from Home Assistant's long-term statistics. Thanks to @Strako80.
- **Network popup with udr7 (#226):** WLAN rows are named after their SSID, the router and switches without client or CPU values (for example Flex Mini) are listed, a PoE port's power cycle button is never taken as "restart device", and only data rates count as throughput. Thanks to @srsly88.
- **Detector lists (#225):** a detector named after its room shows the room only once. Thanks to @srsly88.
- **Doorbells and the bell (#215, #242):** a Reolink visitor doorbell shows "… rang" without a second row on release, and a new entry appears in the open bell right away. Thanks to @ejetzass.
- **Camera alerts (#237):** "Someone rang" and "Motion detected" end on time even when the Time & Date sensor has no value. Thanks to @ejetzass.
- **Screensavers and clocks (#228, #229, #230, #207, #179, #214):** the top bar shows the device clock when `sensor.time` is unavailable, the sky by night labels sunset and the coming sunrise, the burn-in steps no longer fall on the minute change, the Studio clock preview matches the dashboard, and the Studio notice after a template update is translated. Thanks to @ejetzass.
- **Room groups on the phone (#245):** the help of "Group rooms by category on the phone" names the rule (at least four tiles of two kinds), and the Studio's phone preview notes a room that stays without headings. Thanks to @domemshur.
- **Energy screensaver:** the values under the line are centered like the flow above them.
- **Cleanup after a restart:** the one-time cleanup of scripts from earlier versions no longer waits up to two minutes on a freshly started Home Assistant.

From the test round, by area:

- **Studio:**
  - A tile named "Auto" no longer turns into "Automatic", and an emptied tile name goes back to the tile's own name.
  - Renaming a room checks for an empty or duplicate name, like adding one.
  - Undo stays in place when Redo appears, and ⌘Z in an untouched field undoes the last Studio change.
  - The Community window is no longer cut off beside Home Assistant's sidebar.
  - A hidden tile says "Hidden" under visibility, and the visibility summary is readable in full.
  - Deleting a room that is already hidden asks the plain question.
  - The preview no longer stays dimmed after leaving a tile.
  - The device search finds plants.
  - Badges filled from an area count as one change per room, and the change list names settings by their name.
  - On tablets the inspector has its title again; on the phone the "Edited" pill no longer covers the search button.
  - "Who sees this" names light badges that still show a hidden tile's light, with "Hide it there too".
  - The CO detector picture in the community catalog is clean in dark mode.
- **Settings:**
  - Hidden scenes stay off the phone's room pages.
  - "Favorites on Home" can be switched off again.
  - "Set all tiles to Automatic" is translated and answers on a second click.
  - A wrong electricity price or search radius is explained at its field, and the kept value stays visible.
  - The time sensor offers only sensors that show a time, and the clock's suffix field is explained.
  - Turning off the bell shows as a bell change in the change list, and the bell help has no programming terms.
  - One word each for Home, Wall tablet and "None chosen", and hints match their fields.
  - The settings sheet on the phone is opaque in the light design.
  - Saving a setting keeps sections that another Casora version stored, so room types survive a downgrade and the update after it.
  - The screensaver follows the 12-hour clock, the photo screensaver writes room names like the room bar, and the calendar screensaver dims last month's days.
- **Phone:**
  - A room without tiles shows the empty hint instead of a blank page, also an empty favorites row.
  - The ⋯ button is marked while its menu is open.
  - The Rooms button never shows a second house next to Home.
  - Scene names on narrow screens are cut at a sensible place, not mid word.
  - "Reload" in the ⋯ menu no longer reads like a software update (English, French).
  - A new empty dashboard's phone view is called Home.
  - Users without admin rights see "No devices yet" without a link to the Studio.
- **Tiles and popups:**
  - The thermostat tile's switch heats to the dial's target, not to the 5 °C frost guard.
  - A radiator shows its own room's temperature, not the house average.
  - The Home light tile and the light badge give the same count, and unreachable lamps read "Offline", never "All off".
  - The blinds popup no longer says "6 of 6 open" under "Partly open".
  - A speaker popup takes the playing color when playback resumes right after opening.
  - With an alarm code, the code field is no longer covered and says "Enter the code first" when a mode is tapped without one.
  - The air quality popup shows no empty "Unknown" dial, and the air purifier's mode is in words.
  - Fan level 2 sets 66 %, as Home Assistant expects for three speeds; popup and hold menu show the same level, light tone and brightness.
  - A tile without its own icon gets the icon of its device type instead of "?", and the PlayStation icon is visible in the light design.
  - The hold menu shows a timer's time left in full.
  - The waste popup's duty months follow a your-turn sensor, and select pages show their options with the row's word.
  - The media badge's volume ring takes the cover's accent like the player's own popup.
- **Security and cameras:**
  - After an update the security badge never says "All secure" while its count is still missing.
  - A tilted door whose tilt sensor belongs to its contact counts as tilted.
  - An offline camera's timeline says "No data" instead of "No motion today", and the Cameras tile looks offline when every camera is.
  - Home Assistant's own blinds dialog uses Casora's blinds color instead of blue.
  - With the shared bell, the action for users without admin rights reads "Hide for everyone".
  - The light badge on Home leaves out rooms the viewer does not see.
- **Weather and climate:**
  - The warning tile names a warning the same way as the bell.
  - A warning's end time follows the 12/24-hour clock.
- **Languages:**
  - The bell keeps names from Home Assistant as they are in every sentence (zones, vacuums, appliances, plants, alarm).
  - Weather warnings and their time span in the bell and the warning popup are translated.
  - English uses American spelling throughout (color, recognize, canceled).
  - "%" never breaks onto its own line, and the "How do I …?" button says "Open topic".
  - Home Assistant notifications with HTML show clean text, simple formatting stays in the popup, and a long title is readable in full.
  - The "Casora cleaned up" notice names scripts and dashboards by their names.
  - Numbered field names such as "Motion sensor 1" are translated.
- **Update and setup:**
  - The update prompt lists only real news from the notes, without cut sentences, and marks English notes as such.
  - The device assistant counts lamps inside a light group as already used.
  - The setup preview counts only devices without a Home Assistant area as roomless.
- **Docs:** the guide, the README and the website name all seven designs, the screensaver, the nine settings tiles, all eleven community cards and `casora.setup_plan`, with the right settings paths.

## 26.11.29 – 20.11.2026

Redrawn screensavers, smoke and water detectors under Security, waste you can mark as put out, energy over day, week and month, a Smart Meter card, and fixes from three betas.

### New
- **Screensavers redrawn:** all twelve are readable from across the room. Each has one big thing (the time, the temperature, the words, the next appointment or the month) and a colour of its own instead of grey plates, light by day and deep by night. The sky gets stars and the moon at night, the energy flow shows which way the power goes, the house at rest stands in the middle while nothing needs you, and the landscapes have softer light and a crescent moon. 4:3 tablets and portrait have their own sizes.

  ![The redrawn screensavers](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.29-screensavers.webp)

- **Smoke and water detectors under Security (#209):** smoke, water, gas and carbon monoxide detectors count in the security badge on Home and in their room. The badge's popup has its own rows "Smoke detectors" and "Water detectors"; a detector that reports leads the badge in red with its room. Detectors that an integration files as diagnostic entities (for example wM-Bus via wmbusmeters) count too. Motion sensors can be switched on under Studio › Settings › Home & devices › Security and then count only while nobody is home. Thanks to @Strako80.
- **Waste put out (#211):** on the pickup day or the evening before, a tap on the waste tile's icon confirms that the bins are out. The tile and the bell's waste entry rest until the next pickup, on every device and for every account. Thanks to @Birdy2019.
- **Energy per day, week and month (#210):** the house's energy popup shows home consumption, grid import, feed-in and solar production in kWh for today, this week or this month. Thanks to @Westerloer.
- **Community card "Smart Meter" (#208):** today's cost or usage of electricity and gas on the tile; day, week and month as stacked bars in the popup, calculated from the long-term statistics of the daily sensors. Thanks to @Tokisuve.
- **Presets for heating thermostats (#219):** a thermostat that only heats and reports presets gets the "Preset" row in its popup. Thanks to @vitidron.

### Fixed
- **Grouped speakers (#212):** the media popup's "Play together" lists its own speaker too, and every row says "Running" or "Paused". Thanks to @Birdy2019.
- **House light tile (#206):** a hand-made Home light tile counts the lamps of its own list that no room holds, and editing "Popup lights" in the Studio now takes effect. The Studio's popup preview shows what the dashboard shows. Thanks to @Westerloer.
- **Waste bins in Dutch (#218):** "drankenkartons" no longer counts as paper, Dutch bin names (GFT, PMD, groente, tuinafval and more) are recognised, a countdown of 99 means "no pickup known", and the month and date in the waste and calendar popups follow the dashboard language. Thanks to @ejetzass.
- **Translations (#175):** the Updates popup is translated completely. Thanks to @daxy01.
- **Studio (#217):** "Swipe between rooms" no longer shows the same sentence twice. Thanks to @ejetzass.
- **Energy popup:** a closed popup no longer stays in memory, and its two columns stay balanced with the new section.

## 26.11.28 – 18.11.2026

Room climate rated by room type, a clearer security badge, Casora follows renamed entities, undo in the bell and a fully translated interface. Plus many smaller fixes from thirteen betas.

### New
- **Room climate by room type (#202):** temperature and humidity are rated per room, so a bedroom at 21 °C reads "Warm" while a living room at 21 °C is comfortable. Casora detects the type from the room name or the Home Assistant area (living, bedroom, bathroom, kitchen, hallway, cellar, outdoor); change it or the recommended values under Studio › Settings › Home & devices › Room climate. The values follow the German Environment Agency (UBA) and DIN EN 16798-1. In bathrooms and kitchens high humidity only turns red after more than an hour above 70 %. The Room climate popup uses the same words ("Optimal" when both values fit) and shows each room's history over 24 hours, 7 or 30 days with its comfort range. Thanks to Robert for the idea.

  ![The Room climate popup rates each room by its type](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.28-room-climate.webp)

- **Renamed entity IDs (#206):** when you change an entity ID in Home Assistant, Casora follows it in all its dashboards and settings, including scene picks. Before it writes, it saves a version you can restore in Rewind in the Studio (the clock next to Undo). Thanks to Niels for the report.
- **Security badge:** with several findings, the most important one is written out ("Door open", "Lock jammed") and the rest stay as icons. A jammed lock leads and turns the badge red. A disarmed alarm shows as a small shield after the real findings.
- **Undo in the bell:** after "Remove all" the bell stays open with "All notifications removed", an Undo button and a 10 second bar.
- **Weather warnings (#196):** a weather warning tile collects every warning slot of its device on its own ("Gusts · 2 more"), the popup lists every active warning, and the bell shows one line per warning with a green all clear once none is left. Thanks to Niels.
- **Volume step (#194):** Studio › Settings › Home & devices › Now Playing › Volume step offers 1, 2, 5 or 10 %. Thanks to Robert.
- **Energy charts (#195):** the solar, house, grid and battery pages get a 4 h / 24 h switch. Thanks to Niels.
- **Blinds badge always on Home (#199):** a new switch "Always show" under Security keeps the Blinds badge on Home by day too. Thanks to @vitidron.
- **Room bar:** your home page shows as a compact round icon on desktop and tablet, so one more room fits. "All" under Studio › Settings › Look & feel › Room bar brings its name back.
- **Next event and waste with the room name (#189):** the line under the home title also works when the title is the room name.
- **Camera screensaver:** vacuum maps and 3D printer cameras are left out by default; choose Automatic or your own list.
- **Offline tiles:** an unavailable device shows the warning colour, a dashed rim and "Offline · for 2 h".
- **Diagnostics:** the Casora entry in Home Assistant offers a diagnostics download for bug reports, with private data left out.

### Changed
- **One calendar rule:** the calendar tile, the line under the greeting and the screensaver pick the same calendars. The waste calendar no longer counts as the next event in the greeting, so a pickup shows once (#205).
- **Consumption per device:** when the devices measure more than the house meter, the house counts as the larger of the two, so the totals always add up.
- **Touch:** badges, the bell's buttons, the room bar arrows and the page dots reach 44 px on phones and tablets.
- **Home on the phone:** the greeting simply scrolls away; no pill slides over the badges.
- **Popups and wording:** a narrow media popup for simple players, "All off" in the house light popup on the phone, "Ready" and "Target" in the thermostat popup, a warning ring for plants, short effect names, a waste count pill, readable raw values, and your own scene names left as written.
- **Setup:** "Step n of 6" from the start, clearer previews, and a failed setup rolls back its steps so a retry starts clean.
- **Faster:** cards no longer redraw when only moved, and design switches are read once per frame. Home settles about 20 % sooner on a desktop, room changes are about a quarter faster.

### Fixed
- **Translations (#175):** the bell's timeline, menus, search, dialogs, notices and the screensaver are now translated as a whole, the same way tiles and popups are. Thanks to @daxy01.
- **Badges showing markup (#204):** the motion, Discord and Steam badges on phone room pages showed raw markup. Thanks to Robert.
- **Bell on touch:** "Delete" and "Hide for me" in a Home Assistant notification work by tap; the waste entry opens the waste popup.
- **Greeting on the phone (#197):** it gets smaller instead of running into the weather text. Thanks to @ejetzass.
- **Studio undo (#149):** Ctrl+Z after "Split carousel" and in the phone preview undoes as expected. Thanks to WhiteFawkes.
- **Studio phone preview:** the Cameras tile from Home › Security opens Home › Security (#204).
- **White tone in mixed rooms (#183):** Warm, Neutral and Cold reach every lamp that accepts them. Thanks to @ejetzass.
- **Camera alerts (#190), 12-hour clock (#191), doorbell times (#180):** the doorbell and motion line clears without Time & Date, the Studio and screensaver clocks follow the user's 12/24-hour setting, and doorbell times stay current. Thanks to @ejetzass.
- **Energy flow:** the dots no longer pause when new values arrive.
- **Waste names** for two bins on one day are translated.
- **Home Assistant:** no more device registry use that Home Assistant warns about.
- **Hardening:** stricter checks for icon names, picture addresses and proxied images.

## 26.11.27 – 13.11.2026

More screensavers, consumption per device, calmer notifications and tiles that only show. Plus Tumble for washers and dryers.

### New
- **Screensavers:** two new ones, Cameras (a grid of snapshots, tap one for the live picture) and Calendar (the month like a wall calendar, your events as dots). Under "One after the other" you pick which screensavers take turns; ones without data, such as Weather without a weather entity, are skipped, and Music only joins while something plays. "Start screensaver" in the dashboard's ⋯ menu starts one by hand on a tablet, also without a start time. Optionally the screensavers take on a soft tint of the album cover while music plays.

  ![The new Calendar and Cameras screensavers](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.27-screensavers.webp)

- **Consumption per device:** the energy popup has a page "Consumption per device" with day, week and month, stacked bars per device, an average line and the list with each device's share. Tap a device to see it alone. With a known house consumption the total is the house, and the rest shows as "Not recorded". The devices come from Home Assistant's energy settings.

  ![Consumption per device, this week](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.27-energy.webp)

- **Notifications:** repeats from the same source fold into one card with a count; a tap opens the stack as a timeline (time, a coloured dot, the state), clearing clears it. A triggered alarm stays on top while it is going. New in the Studio: hide your own arrivals and departures, and "Cleared for all users", which shares what is cleared between everyone (your earlier clears come along).
- **View only:** each tile's "When tapped" offers Normal, Ask first and View only. A view only tile opens its popup but switches nothing. Existing "Ask before switching" settings carry over.
- **Motion sensors:** "Last seen 11 h ago" instead of "Clear" on the tile, badge and popup ("11 h ago" on narrow phone tiles).
- **Play together:** the media popup of a speaker that can be grouped lists the other speakers of its system; a tap adds or removes one.
- **Camera timeline:** the camera popup shows today's motion, person and doorbell events of the camera's own sensors on a strip from midnight to now.
- **Tumble:** washers and dryers from the Tumble integration are recognised like WashData's: state, "Laundry still inside" with "Unloaded", care with "Done", statistics, and the run's note as programme.

### Changed
- **Phone held sideways:** it no longer counts as a wall tablet, so no screensaver and no return to Home when idle.

### Fixed
- **Empty row on the phone:** an empty Favourites row no longer flashes in and pushes the page down on every state change.
- **Next appointment under the greeting (#189):** only calendars picked under Settings › Home & devices › Calendars count, as on the calendar tile; the screensavers' calendars follow that pick too when they have none of their own. Thanks to @stalakerob.
- **Translations (#175):** the updates popup's AI verdicts ("KI: Unkritisch") and summaries stayed German. Thanks to @daxy01.
- **Solar tip:** a device with "tumble" in its name no longer counts as a dryer.

## 26.11.26 – 13.11.2026

The big November update: screensavers for wall tablets, four new designs, chargers near your electric car, a heat pump tile, Norwegian as the ninth language, a map card, and many fixes from your reports.

### New
- **Screensavers for wall tablets (#171):** after a time without a touch, a wall tablet shows a screensaver instead of the dashboard, and a touch brings the dashboard back. There are ten: Sky, Landscapes, Photos (your room photos), Word clock, Weather, Day line, Week (your calendars and waste pickups), Music, Energy flow and House at rest. "One after the other" changes them every few minutes. Set it up in the Studio under Settings › Screensaver: when it starts (off by default), which one it shows (tap its chip under the preview) and, for Photos, which room photos. Screensavers only start on tablets, never on a phone or a computer.

  ![The ten screensavers on a wall tablet](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.26-screensavers.webp)

- **Four new designs:** Casora Salbei (sage green), Casora Marine (sand with navy, night blue in the dark), Casora Dämmerung (grey lilac with coral) and Casora Farbe (tiles that are on are filled with the colour of their device). Pick them in the Studio under Settings › Look & feel › Design.

  ![Casora Salbei, Marine, Dämmerung and Farbe, light and dark](https://raw.githubusercontent.com/SH1FT-W/casora/main/docs/images/news-26.11.26-designs.webp)

- **Chargers nearby (#168):** the popup of every car with a charge level sensor, plug in hybrids included, gets a row "Chargers". It opens a page with a recommendation from the battery level, the chargers around you by speed, the nearest, fastest and free one, a small map and the list. A tap opens the charger in Apple Maps on iPhone and iPad, in Google Maps elsewhere. Enter a free Open Charge Map key in the Studio under Settings › Weather, power & fuel › Chargers nearby; without a key nothing changes and Casora asks nobody. Data: Open Charge Map (CC BY 4.0), without live availability.
- **Heat pump tile (#132):** the heating's target and whether the pump is working on the tile, for example "Soll 19° · Läuft". The popup has a dial for the target with the programs around it, hot water with its target and a one time charge, the history of the supply temperature and a section for compressor, pumps and frost protection. Only the climate entity is required.
- **Norwegian (Bokmål):** dashboard, Studio, the integration's texts, live activities and push messages. Corrections are very welcome.
- **Map card (#159):** a Community card with the map right on the tile; a tap opens it large. Persons, zones, geo location sources, history and zoom are set in the Studio.
- **Slats for blinds (#173):** blinds that tilt their slats get a row "Slats" in their popup (Close, 25 %, 50 %, 75 %, Open), for one blind and for several. Thanks to @Westerloer.
- **Updates badge (#167):** an optional badge on Home that only appears while updates wait, counts them by kind and opens the list. Studio › Home › Badges. Thanks to @Birdy2019.
- **Date under the clock (#179):** Studio › Time › "Show date" adds the weekday and date in small type under the time. Thanks to @Birdy2019.
- **Next event and waste pickup under the greeting (#157):** switch it on under the Home room's Appearance.
- **Several motion sensors per room (#150):** up to four per room; the navigation dot is on while any of them is.
- **Remove a detected player (#151):** the Now Playing list under Home & Devices can take a player out on every dashboard and bring it back.

### Changed
- **Clock without Time & Date (#172):** Home Assistant no longer adds Time & Date on new installs. On "Automatic" the top bar clock now shows the device's own time, in Home Assistant's time zone when your profile uses server time. Thanks to @ejetzass.
- **Add event (#146):** the button in the calendar popup sits above the day's events.
- **Velair (#170):** "Trend on tile" is offered for the Velair tile too.
- **Swipe between rooms (#186):** the setting moved from the Phone settings to Studio › Settings › Tapping & tablet, since it works on phones and tablets alike. Thanks to @Birdy2019.

### Fixed
- **Blinds count (#177):** a cover within "counts as closed up to" counted as open in "X of Y open"; tile, popup head, dial and phone overview now agree. Thanks to @Birdy2019.
- **Chart popup with several sensors (#178):** the number showed the first sensor's value with another sensor picked. Thanks to @stalakerob.
- **Universal tile on the phone (#158):** a second tile of the same kind on the same device, or without a device, reached the phone layout again, each with its own content.
- **Notifications on the phone (#156):** kinds you turned off in the Studio stay off in the phone's bell too.
- **Sidebar (#154):** live previews in the Studio could leave Home Assistant's sidebar hidden. Casora no longer touches it; if yours is hidden, turn it back on once.
- **Studio › Updates (#153):** "Install" right after a release could fail with "No update available".
- **Security badge (#152):** removing a device no longer leaves a gap in the numbering.
- **LG ThinQ washer and dryer (#162):** progress is worked out from the total and remaining time.
- **Velair (#170):** the next change names the block that really changes something, and thermostats in a Velair 1.9 room group show their group's schedule.
- **Greeting (#157):** hidden calendars, such as the Workday sensor's, no longer appear as the next appointment.
- **Weather card (#169):** fog was "Nebel" in every language. Thanks to @ejetzass for the fix.
- **Translations (#175):** the waste tile and the notification centre had German leftovers. Thanks to @daxy01.
- **Vacuum in error (#185):** its notification "[name] braucht Aufmerksamkeit" stayed German in every other language. Thanks to @DarkWing982.
- **Phone start page in dark mode:** it no longer downloads the day photo it never shows.

## 26.11.25 – 08.11.2026

Settings where you need them, a new Tasks tile, and new events right from the calendar.

### New
- **Tasks tile:** all your to-do lists on one tile. The popup filters by list, sorts by due date, ticks items off and adds new ones with a note and a due date where the list supports them. The filter is per browser.
- **Add an event (#146):** the calendar popup can create events with location and description, in any calendar that accepts them.
- **Tile side panel in tabs:** clicking a tile in the Studio shows Tile, Popup and, where there are shared settings, a tab such as "All blinds". Popup fields are one click away, shared values take effect with "Save settings".
- **Gear in every popup:** admins jump straight to that tile's Popup tab in the Studio. Popups without a tile open their section of the settings.
- **Percent as closed (#145):** under Settings › Home & Devices › Blinds and gates each blind can read as percent closed. Dial, buttons, rows, tile and the hold menu follow. An awning's Extend and Retract swap, and the tile lights up only while it is not fully open. Home Assistant still gets its own position. Open, close and the counts stay as they were.

### Changed
- **Phone bar:** Home, Rooms and Scenes are one segment with a sliding marker, the tools behind it are flat symbols, and the bell's dot uses the alert colour.
- **Home & Devices:** one section per kind of device that opens on its heading, nothing hidden under Advanced. The battery exceptions moved here from the bell, saved values stay.
- **Tile row:** with "Right away" a pointer resting on the row no longer holds the sorting back for good.

### Fixed
- **Long notifications (#147):** the text wraps inside its popup instead of running out on the right.

## 26.11.24 – 08.11.2026

A fix for scenes showing up in the wrong room.

### Fixed
- **Scene in a room it does not belong to (#142):** a room without a Home Assistant area of the same name, such as a "Maintenance" room, took on the area of a few of its tiles and showed that area's scenes. Now an area counts only if more than half of the room's tiles are in it.

## 26.11.23 – 08.11.2026

Air conditioners in the thermostat, windows that count only when you are away, clearer security badges, and a Shade button you can set.

### New
- **Air conditioners in the thermostat popup (#144):** the popup offers the modes the device reports, including Cool, Heat/Cool, Dry and Fan only. Devices that cool also get fan, preset and swing. For a heating that only claims cooling modes, the tile has "Hide cooling".
- **Count a door or window only when away (#141):** in the Studio under Doors and windows. While someone is home such a window stays visible but does not count as unsecured. When everyone is away, or the alarm is armed away, it warns again.
- **Own value per gate (#138):** under Settings › Home & Devices › Advanced › Shutters at night every garage door has its own "Counts as closed up to … %".
- **Settable Shade (#145):** the button in the blinds popup moves to a position you choose, says which, and can be hidden.
- **Cards of your own (#143):** a new guide explains how your own tiles survive updates. You can show them in Discussions now.

### Changed
- **Security badge:** a single finding stands in words ("Window open"). The doors and windows sub-badges count ("All closed", "2 open", "2 tilted"), and doors and windows sit side by side in the usual order.
- **A camera without an alert** now says "Calm" instead of "Secure".
- **Blinds (#145):** the buttons fit the device ("Raise/Lower", "Extend/Retract"), the popup says when they move several covers, and groups that are not fully open read "Partly open".
- **Tile row:** the left and right arrows are gone again in the fade look.
- **Diagnostics (#136):** "Copy diagnostics" now shows batteries and whether the browser still runs old code.

### Fixed
- **Batteries listed twice (#136):** with Battery Notes every device still stood twice in the popup, the filter from 26.11.21 only covered the tile.
- **Unreadable running scene (#142):** in German the scene had a transparent tile with dark text on the phone.
- **Scene in the wrong room (#142):** a scene with an area of its own now shows only there, not in every room where it switches a device.

## 26.11.22 – 07.11.2026

Mealie joins the recipe tile, blinds get their own "counts as closed" value, and a fix for HA's integration check.

### New
- **Mealie in the recipe tile (#140):** with Home Assistant's Mealie integration the recipe tile shows today's dish ("Today · Pumpkin soup") with time, servings and tags. The popup shows the dish with its picture, description and tags, the meal plan of the next 7 days with every meal, the ingredients, the preparation steps and the Mealie shopping list to tick off. Without Mealie the tile stays as it was (Cookidoo, idea of the week).
- **Counts as closed per blind (#138):** in the Studio under Security every picked blind has its own "Counts as closed up to … %" (0–99 %). Empty uses the general value; a blind that moves still counts as open.

### Changed
- **Messages › Appliances to watch (#139):** the field explains what it does: the bell says "… finished" when an appliance goes from running to off, idle or finished; other sensors, such as a temperature, send nothing there.

### Fixed
- **Integration check:** the description of `casora.setup_plan` no longer contains curly braces, which Home Assistant's hassfest read as placeholders.

## 26.11.21 – 07.11.2026

Your own assistant can now propose the setup, the room's energy becomes a ring, and a garage door left ajar for air no longer counts as open.

### New
- **Assistant proposes the setup (#131):** with the new service `casora.setup_plan` your assistant over MCP names devices per room and their names; Casora checks the proposal and the Studio shows it as "Proposal from your assistant". It is applied through the setup assistant and saved only with Save.
- **Your own assistant (MCP) as AI (#131):** a new choice in the AI settings. Plant doctor, coaches, camera, update check and recipes become jobs your assistant picks up with `casora.ai_jobs` and answers with `casora.ai_answer`. Jobs expire after 6 hours and on restart.
- **Room energy as a ring:** the energy popup of a room shows a ring instead of the big number. With power sensors in HA's energy settings it is the room's share of the house; otherwise the ring learns the room's usual range from the last 30 days ("Usually up to 500 W").
- **Closed up to a set position (#138):** in the Studio under Security, "Counts as closed up to … %" lets a garage door or blind left open a crack for air count as closed. While it moves it still counts as open.
- **3D printer:** 7 and 30 days show the consumption per day as bars with the average line.

### Changed
- **Studio:** fields and cards use Casora's corner radii.
- **Charts:** reading a history follows the finger more smoothly; the network chart reads download and upload together.
- **Phone bar:** scenes use the palette icon again.
- **Locks popup:** the room stands below each lock, as with doors and windows.

### Fixed
- **Batteries with Battery Notes (#136):** every device appears only once in the battery popup and tile.
- **Waste tile (#137):** on narrow tiles the days come first ("In 3 d · Bio", "Bio +1" for several bins) and are no longer cut off.
- **Light:** the house light tile counts like Home's light badge and opens the whole house.
- **Thermostat:** dial and history show the same sensor.
- **Contrast:** error text on active tiles, the popup accent and the arrow of tile rows are easier to read in the dark design.
- **Weather:** no "0 % rain" on the start page; the dial's day band fills the whole ring.
- **Plant popup:** the watering line stays in the status line.
- **CO detector (#124):** the popup no longer rebuilds on a new ppm value.

## 26.11.20 – 06.11.2026

A carbon monoxide detector, a design that can keep to Casora alone, and histories that show their value when tapped.

### New
- **Carbon monoxide detector (#124):** a new community tile for CO sensors. The tile shows the ppm, yellow from 30, orange from 50, red from 100. The popup has a ring with the thresholds, the history over 24 h or 7 days, "What to do" for the level and the detector's rows such as battery and self test.
- **Design only on Casora dashboards (#129):** in the Studio under Design you can set the Casora design to apply to Casora dashboards only. Other dashboards then keep Home Assistant's spacing, corners and font.
- **Set up with your own assistant (#131):** the new service `casora.setup_overview` gives an assistant over MCP the overview of the house: rooms, devices without a room and devices without a tile. The guide describes the way, and the setup assistant points to it when no AI task is set up.

### Changed
- **Heating:** the temperature history now sits under the dial.
- **Consistent popups:** every history under a dial shows 24 h, all share the same heading, and the state section is called "State" everywhere.
- **Temperature histories** span at least 1 °C, so an almost flat line no longer looks like a swing.
- **Faster:** tile rows, scenes, the room bar and clocks do less work while loading; the Studio reads settings and histories only once.

### Fixed
- **Tapping a history:** now always shows value and time, also in popups with a dial and in tiles without a tap action, where it did not react at all.
- **Pulse popup (#133):** showed formatting text in the row of critical devices.
- **Highlighted tiles (#134):** the history in an active tile was barely visible; it now takes the tile's colour.
- **Doors and windows in the security popup (#135):** rows carry the sensor's name, with room and device below. A combined sensor without its own room shows the room of its sensors.
- **Dial:** the glow under the active mode ended in a straight edge.

## 26.11.19 – 05.11.2026

A calmer popup head and a lamp that stands on its own.

### Changed
- **A lamp is a lamp (#126):** every single lamp now opens its own page like the thermostat or the blinds: the dial with the brightness, warm, neutral, cool and colour, and its effects if it has any. No list of all lamps and no room scenes any more; "Back" from a list always returns to that list.
- **3D printer:** the "Material" section is now called "Filament".

### Fixed
- **Popup head:** every title now has the room above it, "Home" for popups across rooms; the plant and climate popups showed none. The head always has the same height, so the dial starts at the same place in every popup.

## 26.11.18 – 05.11.2026

A plug and a power history for the 3D printer, a calmer football popup and a history that loads for busy sensors.

### New
- **3D printer with its smart plug (#130):** under the dial the power history with 24 h, 7 days and 30 days, right below it the plug with its switch and the power now. Switching it off asks first, so no print is lost.

### Changed
- **README and project page:** shorter, popups shown as one picture row and a new title picture without the mock window.
- **Football popup:** on tablet and desktop the table now sits on the right, match and form on the left, in the same order as on the phone.

### Fixed
- **History over 7 and 30 days:** sensors that report often (particulate matter, CO2, humidity) kept showing "Loading …" and an empty chart.
- **Updates prompt:** hovering the buttons no longer draws a second frame.

## 26.11.17 – 05.11.2026

A small fix release for the universal tile.

### Fixed
- **Universal tile without a device (#128):** the device is optional, so the popup on the dashboard no longer shows a setup hint without one; values, history and your own cards stand on their own. The hint now only appears in the Studio preview.
- **Remove a device again:** the device field in the Studio now has an ✕ for tiles with an optional device, so a chosen device can be removed again.

## 26.11.16 – 05.11.2026

A small fix release: whole percents for the volume and a calmer updates popup.

### Fixed
- **Volume shown with endless decimals (#127):** the media popup could show "14.000000000000002 %" before it settled on "14 %"; the live value is now always shown as a whole percent.
- **Updates popup:** "Last checked" no longer sticks to the round search button.

## 26.11.15 – 05.11.2026

Casora is in the Marketplace: room energy as a dial, updates grouped by kind and calmer popups for consoles and printers.

### New
- **Room energy as a dial:** a room's energy popup shows its power on a dial that fills with the room's share of the house ("18 % of the house"), live. Without a known house consumption it stays a plate.
- **Updates grouped by kind:** available updates are listed under Home Assistant, Marketplace and Devices, so a device firmware and an integration with the same name no longer look alike.

### Changed
- **Marketplace everywhere:** Casora says Marketplace instead of HACS in every text, and the install steps now start with "search for Casora in the Marketplace".
- **Game consoles:** a console's popup shows the game picture or a console symbol instead of a record, and no volume line while it is off.
- **Glow on every status ring:** Pulse, network and other status rings glow in their colours like the other dials.

### Fixed
- **Room energy title:** shows the room's name instead of "Home".
- **3D printer with the camera off:** shows "Camera off" instead of an error about a missing entity.
- **AI release of updates:** an update the AI review marks as breaking no longer installs from a tap in the list before it is released.

## 26.11.14 – 04.11.2026

A 3D printer popup with real content, light tiles that light up and Home Assistant 2026.11 names.

### Changed
- **3D printer popup:** while printing it shows temperatures (nozzle, bed, chamber with target, heating up), fans in one line, the job with a model preview, start time, plate, objects (incl. skipped) and the speed as a picker; the AMS with every slot (colour, type, remaining) and its humidity as dry, okay or humid. When idle: last print, total print hours, nozzle and plate, firmware hint.

### Fixed
- **Light tile set up by hand (#126):** the tile lights up as soon as one of its popup lamps is on (also without a device of its own), and a lamp opened from the popup keeps its place in the list.
- **AMS humidity:** the humidity index of Bambu Lab printers was read the wrong way round ("replace desiccant" when dry).
- **Names on Home Assistant 2026.11:** entities you renamed yourself keep their short name in Casora (bins, Studio pickers), although 2026.11 puts the device name in front.

## 26.11.13 – 04.11.2026

Calmer tablets, a display diagnosis on every device and no Studio hints in the live dashboard.

### New
- **Display diagnosis:** add `?casora_diag` to a dashboard address or tap the page title five times quickly. Casora shows the screen values of this device (size, pixel density, text zoom, layout, heights of head, badges and tiles, app and browser) with "Copy", ready to paste into an issue. Nothing private is included.

### Changed
- **Short tablet screens (#123):** in landscape up to about 880 px height (e.g. 1280×800, 1024×768) the head with weather, title and badges moves closer to the room bar, so the free space is spread evenly. Larger screens and phones are unchanged. Android's automatic text enlargement no longer makes badge texts different sizes.

- **Update prompt:** the popup announcing a new Casora version shows the release's intro sentence and up to four news items, each with a short line, plus "All changes"; from the next update on.

### Fixed
- **AI on Home Assistant 2026.11:** without a preferred AI task in Home Assistant, Casora's AI features use the first suitable AI task again (2026.11 reports the missing preference differently).
- **Universal tile (#125):** the hint "In the Studio you can add values, history, controls and own cards" shows only in the Studio preview, no longer in the live dashboard.

## 26.11.12 – 04.11.2026

Kitchen and laundry popups with real content, care you can confirm with one tap, a calm light dial and safer sharing.

### New
- **Oven:** a tile type "Oven" in the Studio (also suggested by the device assistant) for Home Connect and Home Connect Local ovens, with its own popup: cavity temperature on the dial, progress and finish time, programme as one row, options (fast preheat, meat probe) and the device in one plate. Start only when remote start is allowed, with a question.
- **Washer and dryer:** the popups show care (due tasks with "Done", the next one in advance), "Laundry still inside" with "Unloaded", statistics (cycles, this month, average energy, time and cost), programmes, and for WashData "Programme not recognised", teaching programmes and recommended settings. Home Connect i-Dos and Miele TwinDos levels are care rows too.
- **Coffee machine care:** due care (descale, filter, brew unit, grounds, milk system, water, beans) can be confirmed as done in the popup, like the vacuum's wear parts.
- **Cookidoo:** the recipe popup has "Open Cookidoo app" again, in Cookidoo green; it opens the app's shopping list on iPhone and Android and cookidoo in the browser elsewhere.
- **Studio AI models:** a recognised model shows "Change model", which opens the AI task in Home Assistant; an unknown one is picked from a menu instead of typed.

### Changed
- **Kettle popup** in the new design: dial with target and water temperature, keep warm and heating in one plate, history.
- **"Tap on badges: Switch" (#119):** a light badge with several lamps opens its lamps on a tap; each lamp switches on a tap. A badge with one lamp still switches directly.
- **Swipe between rooms (#121):** a swipe that starts on the head (title, badges, sub badges, the room bar on the iPad) never changes the room; rooms go round (Home ↔ last room).
- **Pulse status bar:** one continuous bar with soft colour blends instead of separate pieces; short events stay visible.
- **Sharing a dashboard:** importing a .casora file takes data only (rooms, tiles, settings); templates and code from the file are left out, and the preview says so. Casora uses only its own shipped templates; installing without the integration is no longer supported.

### Fixed
- **Light dial:** grabbing the ring no longer makes the value jump, and a lamp update while dragging no longer resets it; between about 63 and 70 % the ring sits exactly on its track. Applies to every dial.
- **Studio (#122):** "Edit tile" while a settings page is open closes the page and opens the editor; unsaved settings stay.
- **Coffee machine:** a care button ("Unit done") no longer shows up as a drink.
- **Oven on other tiles:** an oven on a dishwasher or appliance tile opens the oven popup instead of a list of single cards.
- **Security:** names, titles and texts from Home Assistant are never run as code in tiles and popups and are always escaped in HTML.

## 26.11.11 – 04.11.2026

New Studio settings in eight tiles with one calm layout, and Casora is ready for Home Assistant 2026.11's Marketplace.

### Changed
- **Studio settings in eight tiles:** Look & feel, Tapping & tablet, Phone, Bell & messages, Home & devices, Weather, power & fuel, AI and Updates & setup replace the earlier topics and sub pages. Every setting has a short plain sentence; Live Activities sit under Phone, fuel prices under Weather, power & fuel. Earlier links, the bell and the ⌘K search lead to the right tile. Dashboard settings are part of the tiles and saved with one bar.
- **One layout on every settings page:** headings, sentences, plates and notes line up on one edge on desktop, tablet and phone; "Advanced" opens without a card inside a card, and each section has one heading.

### New
- **Home Assistant 2026.11 Marketplace:** Casora recognises the built-in Marketplace (formerly HACS), so it no longer shows up twice under Updates and "Open in HACS" opens its Marketplace page. Home Assistant 2026.10 with HACS works as before.
- **Restart after Marketplace updates:** updates installed through the Marketplace show "Restart required" again in the bell, the Updates tile and popup.
- **Marketplace first run:** installing a Casora update opens the Marketplace when its first-run warning hasn't been accepted yet.
- **Remove Hemma on 2026.11:** "Remove Hemma" uninstalls Hemma through the Marketplace.
- **Check for updates:** refreshes Marketplace repositories when a GitHub account is connected.

### Fixed
- **Live Activities settings:** while an activity was running, the Phone tile rebuilt itself every few seconds; now only the live block updates.

## 26.11.10 – 03.11.2026

Swipe between rooms, a device assistant that builds only what you tick, smooth popup pages and the community in columns.

### New
- **Swipe between rooms (#114):** one setting "Swipe between rooms" for every touch device (phone, tablet, iPad). Home is the first page: swipe left on Home for the first room, swipe right on the first room to go back Home. The page follows the finger, the neighbours' room photos load ahead and the background crossfades. A row that scrolls sideways keeps the swipe until its end.
- **Device assistant with ticks:** each suggested device has a tick; rooms are folding groups ("Room · 3 of 5", All/None), chips by kind and a search narrow the view. Only ticked devices with a room are built. Parts of a lamp (segments, zones) and devices without a room start unticked; on opening only rooms with ticked devices are expanded.

### Changed
- **Popup pages:** a sub page inside an open popup slides in from the right, ‹ back slides it out; the head crossfades and the sheet's height follows. Back returns to where you were scrolled, a new page starts at the top. With reduced motion there is no slide.
- **Community dialog:** on tablet and desktop the entries show in two columns, three from 1500 px; the phone keeps the list.

### Fixed
- **Studio tablet preview:** the "Tablet" preview of Home cut the tile row at the bottom; the tiles stay whole inside the frame.

## 26.11.9 – 03.11.2026

Tap to switch on badges, a calmer aquarium popup with dosing, a clearer Pulse history and tidier two-column popups.

### New
- **Tap on badges (#119):** in the Studio under Controls › Tiles, "Tap on badges" chooses what a tap on the Lighting badge and its lamp chips does: "Open popup" (as before, hold switches) or "Switch the light" (hold opens the popup). Other badges stay as they are.
- **Dosing in the aquarium popup:** a tank with a dosing pump shows one "Dosing" row ("4 channels · all fine", a warning when a container is below 20 % or lasts less than 7 days). It opens a page per channel with container level, days left and "Dose now" with a chosen volume, after a question. In the Studio, "Dosing pump" fills the fields from the pump; Casora only suggests a pump, it never sets one on its own.

### Changed
- **Aquarium channels:** the light channels are one calm list with a colour dot, the value on the right and a slim track, like the other Casora lists.
- **Pulse history:** the 24 h / 7 / 30 day history is an even ribbon with rounded segments in the state colours; the legend shows from two states up.
- **Two-column popups:** on tablet and desktop, when the right column is much longer, whole sections move under the dial so no big empty block remains; a list is never split. Popups with a long left and a short right side show as one column from their second opening. Light popups keep their layout.
- **Sensor pages:** a sensor page opened from a device list is titled with the device ("Washing machine") instead of the sensor kind ("Pulse status"); the kind stands on the dial.

### Fixed
- **Aquarium dosing missing:** tanks with dosing set up showed no dosing in the current popup.
- **Water temperature chart:** a sensor that toggles between two values drew a zigzag; the chart now uses hourly means like the others, keeps a range of at least 2 °C and skips gaps.
- **Frigate streams on phones (#120):** a tap on a stream button in the Frigate popup was swallowed on Android and iPhone; it switches the stream again.
- **Updates waiting for a restart:** with updates pending, the updates popup now also lists what waits for a restart; "1 new update found" under the dial no longer counts updates that are already installed.

## 26.11.8 – 03.11.2026

Tidied light popups, waste on the phone and fixes from your reports.

### Changed
- **Waste on the phone (#117):** today's pickup comes first, then the bins' next dates and the put-out duty, the calendar last. Tapping a day shows its pickup right under the calendar, without jumping up.
- **House lighting (#118):** when a room has just one lamp, tapping it in the "Lighting" popup opens that lamp directly; back returns to the list. A room badge whose light group holds one lamp opens that lamp too.
- **Light popups, one look everywhere:** however you open them (Home, a room, a room chip, a lamp), the small line names the room and the title says "Lighting", a lamp's page shows the lamp without the room name. The count stands once, in the list heading ("Lamps in this room · 2 of 5 on"), so the dial no longer jumps between pages. Rows are short ("Off", "On · 80 %").
- **Scenes in one button:** beside the dial there is one "Scenes" button with a menu (highlighted while a scene holds) and "Effects" when the lamp has effects; never a third button under the dial.
- **Lamp page switch:** a lamp's page has its own switch at the top right.
- **Light groups in a room:** a group such as "Spots" is one row everywhere, also in the room's own popup.
- **Lamp chips without the room name:** in a room the lamp chips under "Lighting" leave out the room's name ("Floor lamp" instead of "Floor lamp Living room").
- **Home's light badge:** dashboards set up before listed the house group and up to ten of its lights. On opening, the Studio offers to switch the badge to the group alone (or to the rooms when the group holds more than the rooms); save to keep it, the version before stays under Versions. The room order in the "Lighting" popup then follows your Home Assistant light group.

### Fixed
- **Waste tile:** on pickup day the tile and the header say "Today general waste" even when the countdown sensor has already moved on; the date wins.
- **House lighting after setup:** with a light group for the whole house and more than ten lights, rooms were missing from the "Lighting" popup; newly set up dashboards now show all of them.
- **Chart popup:** values, highest/lowest and average keep their decimals instead of jumping between "44.38" and "47.4".
- **Pulse status:** the ring follows the state (green good, yellow watch, orange check, red failed, grey learning) instead of staying green.
- **Esc in a menu:** with the "Scenes" or "Effects" menu open, Esc closes only the menu.

## 26.11.7 – 02.11.2026

Calmer thermostat tiles, a weather popup with history behind every value and fixes from your reports.

### Changed
- **Calmer thermostat and floor heating tiles:** the tile shows only the room reading and the state ("21.4° · Heating", "Ready", "Auto", "Off"), the target is in the popup. Auto counts as on; the icon is grey only when off.
- **Weather details with history:** when your weather station has its own sensors (dew point, gusts, cloud, rain, wind, pressure, visibility …), the rows show their values and › opens the page with their history.
- **Unique names in house popups (#116):** when a shortened device name would appear more than once (for example "Links" in two rooms), Casora puts the room in front: "Wohnzimmer Links", "Schlafzimmer Links". Unique names and room popups stay as they are.

### Fixed
- **Own temperature sensor in the weather chart (#115):** the dial, the temperature curve, the "now" value and the legend all use the sensor chosen in the Studio, also when the felt temperature runs as a second curve.
- **Black ring in the light popup:** when a lamp reports black (for example Govee in a scene or effect), the ring keeps the accent colour; so do the colour wheel and the brightness bar.
- **Only an on/off lamp on:** when the only lamp lit in a room has no dimmer (for example a status LED), the light dial says "On" instead of "Off", like the header.
- **Studio preview:** the popup preview next to the tile editor shows charts, the plant doctor, coaches and other parts that load later, like on the dashboard.
- **Pages opened from house popups:** a blind or lamp opened from a house popup carries its row's name ("Küche") instead of just "Jalousie".
- **Chart popup:** the chart is no longer rebuilt on every new reading (no flicker).

## 26.11.6 – 02.11.2026

Fixes from your reports on 26.11.5, mostly on the phone.

### New
- **Big robot vacuum map (#113):** tap the map in the vacuum popup to see it big; the minimize button, Esc, swipe down or back return.

### Changed
- **Football on the phone (#107):** match and form sit above the table.
- **Confirm says what happens (#108):** questions name the action ("Restart", "Install", "Disarm", "Delete") instead of "Turn on" or "Turn off".
- **Settings menu:** the "Home Assistant" entry is gone (in the app a swipe from the edge opens the sidebar); non-admins see only "Update".
- **Device names in popups:** a shared leading word is cut once per popup, not per list; a device keeps the same name in every list.
- **Sort tiles:** "Right away" is the default again; "After a short pause" and "Only when opening" stay as choices in the Studio.
- **Search for updates:** the moon spins while searching, no extra text.

### Fixed
- **Disarm the alarm (#109):** "Disarm" asks again and turns the alarm off.
- **Closing a popup on the phone (#110):** tapping outside and the close button slide it down like the swipe.
- **Record without artwork (#111):** the note is centred, no spindle hole over it.
- **Cameras (#112):** the back chip "All cameras" is no longer clipped.
- **Blur on the phone:** after a dashboard rebuild (for example saved on another device) or a drag across the close button the page no longer stays blurred and locked.
- **Tilted windows and doors:** head, dial and tile say "tilted" instead of "open".
- **Translations:** 19 phrases per language stayed German (for example "Ø von 8 Lampen", "Regen ab 12 Uhr"); they are translated now.
- **AI update check:** a restart after installing is info, no longer "action needed".
- **Home Assistant 2027.10:** Casora reads a device's config entry the new way; the warning in the log is gone.

## 26.11.5 – 02.11.2026

A big round from your feedback: switches and colour in the popups, a clearer history, a faster start and a calm update prompt.

### New
- **Big camera picture:** tap the camera picture in its popup to see it big over the popup (live view keeps running); the minimize button, Esc, swipe down or back return to the preview.
- **Update prompt on the dashboard:** when a new Casora version is out, admins see one calm popup a few seconds after the dashboard opens, with its highlights and "Install", "Later" (asks again in 24 hours) or "Skip this version". Turn it off per user in the Studio under Updates ("Update prompt on open").
- **Switches in popups (#105):** on/off entities (fridge modes such as SuperFrost, plugs, aquarium gear, thermostat options, camera, doorbell and network switches, device page) show a switch you can tap instead of the text "On"/"Off".
- **Seek in the media popup:** the progress bar has a knob and can be moved (drag, tap or arrow keys) for players that support seeking.
- **Mixed light colours:** in a room with lamps in different colours the ring blends their colours.

### Changed
- **Weather popup on desktop and tablet:** the 48 h outdoor temperature chart sits under the dial, the next hours under the 7 days.
- **3D printer on desktop and tablet:** the camera sits in the left column under the dial, with the AI button below it.
- **More (n) on the dial:** dials with more than four choices call the last moon "More (n)" and its menu lists only the choices that are not already moons; the menu always fits inside the popup.
- **Camera pictures without frame:** camera, doorbell, Frigate and game pictures stand free without the extra frame around them.
- **Faster start:** the optional settings file is only fetched when it exists and is then cached, modules no longer wait for the settings, the phone shows its rooms as soon as the core modules are ready, Casora's core scripts load in parallel with Home Assistant's frontend, the layout script no longer searches the whole page (about half the full page searches on desktop), the phone's start page loads only the photo it shows, and the Studio loads its font once and all scripts from the cache.
- **History page (#104):** active states get a filled dot and idle ones an empty ring, the band only colours the active time, the ring stays empty while off, and every row says how long that state lasted ("for 1 h 32 min"). Applies to lights, switches, doors, motion, persons, locks and other on/off entities.
- **Climate header in words (#103):** the line under "Climate" says the comfort in words in every view (for example "Comfortable · slightly humid") and no longer repeats a reading from the dial or the list.
- **Weather dial:** the ring runs from today's low to today's high, the knob sits at the current temperature.
- **3D printer dial:** the time left with its unit on its own line, one fact and the end time underneath; long units and times no longer run into the ring on any dial.
- **Media colours:** ring, progress bar and play button share one colour from the cover.
- **Light segments:** only one of Warm, Neutral, Cold and Color is highlighted, none while the lamps differ; Warm, Neutral and Cold reach every lamp that is on, colour-only lamps too.
- **People popup:** lists only persons, no device trackers as extra rows.
- **Thermostat popup:** shows the temperature history under the dial, like floor heating.
- **Counts in lower case:** "3 on", "All on", "All off", "2 low".
- **Lists:** popup lists drop a leading word all names share ("Blind Bathroom" and "Blind Kitchen" become "Bathroom" and "Kitchen").
- **Just now:** relative times under one minute say "just now" everywhere.
- **Car popup:** range and tank or battery only in the dial, not again in the list.

### Fixed
- **Player names in the media popup:** a player keeps the same short name in every list of the popup.
- **Alarm popup:** the head shows its time again when the alarm has not changed since Home Assistant started.
- **Times in popups:** Casora's own helpers and Home Assistant's start no longer show up as "since" or "last changed" times; the oldest history row says "Earlier" instead of the start of the 24 h window; the 3D printer head follows the print status like the dial.
- **Scenes on room pages:** rooms show their scenes also on dashboards without a scene row (for example from the setup wizard).
- **Studio: "Done" with unsaved settings:** "Done" and leaving the Studio no longer silently drop unsaved settings; they ask "Save settings?" (Save, Discard, Back).
- **Window, door and lock pages (#106):** no more two different "since" times, the label above the title shows the room instead of repeating the title, and the history and its 24 h figures always end on the current state, also when Home Assistant's history lags behind.
- **AI update check:** it now fetches release notes itself (from the update, its GitHub releases or its changelog page) instead of answering "Unclear" for almost every update; without notes it judges by the version jump.
- **VOC index sensors (#95):** sensors without unit or device class can be picked in the climate badge and are read on the index scale (100 = usual indoor air); CO2, PM and CO sensors without unit are found by their name too.
- **Scenes in the light popup:** a scene is no longer shown as active once a lamp in the room was changed after it.

## 26.11.4 – 01.11.2026

The light popup, reworked from your feedback on 26.11.3.

### New
- **Colour in the light popup:** lamps that support colour get "Color" next to Warm, Neutral and Cold, which opens the colour wheel (rooms and groups: as soon as one lamp supports colour).
- **The ring shows the light:** in colour mode the dial's ring takes the lamp's colour; warm, neutral and cold tint it from amber to blue-white.

### Changed
- **Light groups as one lamp:** a light group inside a room (such as ceiling spots) opens like a single lamp, with one dial for the whole group, instead of being split into its member lamps.
- **The open lamp is marked:** in "Lights in this room" the lamp the dial controls is filled like an active tile.
- **No second state word:** a lamp's popup shows no "On" or "Off" under its name, the dial says it.

### Fixed
- **Single lamps open themselves again:** tapping a lamp in a room's light popup opened the room's popup again instead of the lamp's own.
- **Ending an effect:** a running effect can always be ended with "No effect", also on lamps whose effect list has no off entry (Govee, Tuya scenes); choosing a white tone or colour ends it too.

## 26.11.3 – 01.11.2026

Fixes from your feedback on 26.11.2, above all for iPad and iPhone, and a faster Studio.

### New
- **Movies and series in the media popup:** while a movie or series plays, the cover fills the whole circle instead of a small record; music keeps the record.

### Changed
- **Faster loading:** the Studio checks your dashboards through Home Assistant instead of loading all of them, and translations only come in your language. The Studio opens much faster, the dashboard loads less and redraws less often while starting.
- **"Devices" as a heading:** without grouping, a room with scenes shows "Devices" above the tiles; without scenes there is no heading.
- **Room search:** states in Casora's words ("On", "Ready"), an opaque header, long names wrap, rooms with their icon.
- **Robot vacuum:** the dial shows the whole room ("Kitchen"), "Cleaning" only stands at the top; picking rooms explains itself.

### Fixed
- **iPad and iPhone: dials turn again.** Dials and sliders (thermostat, covers, light …) could not be dragged on the iPad, the page scrolled instead. The knob can now also be grabbed at the ends.
- **Square box behind headings:** "Favourites", "Scenes" and other headings on the phone showed a visible box.
- **Light in a room:** the room badge counts the same lamps as the light tile.
- **HomePod and others:** tile and popup say "Ready" instead of "Idle".
- **iPad and iPhone: − and + at the dial respond again** (underfloor heating and thermostat).
- **Room search on the phone:** tapping now really opens the search (iPhone and Android, #102); the field appears when you pull down on Home, smoothly, and without an empty bubble below it.
- **Room search on the desktop (#102):** finds scenes from the scene menu and the Home badge, the weather (also as "Weather") and devices by their name in Home Assistant, not only by the tile's name.
- **iPhone: the popup no longer moves while turning.** Turning the dial of a single cover or thermostat dragged the whole popup along.
- **Scenes in a room:** on a busy phone a room could open without its scenes until it was opened again.
- **Moon menu:** "All (n)" and "Effects" stay inside the popup and no longer cover the title.
- **Cameras:** "Offline" everywhere instead of "not reachable".
- **Export:** your own room icons come along.

## 26.11.2 – 01.11.2026

Polish for the new popups from 26.11.1, plus three wishes from your feedback. Thanks for everything you reported so far; keep telling us when something is missing in a popup.

### New
- **Vehicle picture (#89):** the car popup shows your car in the middle of the dial. If the integration provides a picture (e.g. BMW CarData), Casora uses it automatically; otherwise upload your own photo in the Studio under the car tile's "Vehicle picture". Without a picture everything stays as before.
- **Sort security:** in the Studio under Security, "Order" lets you drag alarm, doors, gates, locks, windows, covers and cameras into the order you want. It applies to the summary line, sub-badges, phone and popup alike.
- **Sort tiles:** active tiles now move into place after a short calm (30 seconds without input), nothing jumps under your finger. In the Studio under Controls, Tiles: "After a short calm", "Only on opening" or "Immediately".
- **Turn heating groups:** underfloor heating and thermostat groups have a knob on the dial. Turning it sets every room that is on at once.
- **Aquarium light:** the lamp's profiles as moons on the dial, plus "Program ›" (Home Assistant or the lamp's own program).

- **Room search:** on the phone, Home has a search field at the top for rooms, devices and scenes: devices with a switch right in the list, scenes with Start; "kuche" finds "Küche". On the desktop Cmd+K or Ctrl+K opens the same search. Can be turned off in the Studio under Controls, Phone.
- **Export and import a dashboard:** in the Studio via ⋯, "Export …" or "New, Import from file …": save it as a file or pass it on, with photos and settings if you like. On import Casora shows a preview, maps missing devices and asks before replacing; the old state stays in the time travel.
- **Sort climate:** like security, the Studio lets you drag the order of the entries in the climate badge.
- **Light effects:** lamps with effects (e.g. Hue, WLED) get a moon "Effects" with a small menu at the dial in the popup.

### Changed
- **Phone rooms without categories:** rooms list their devices on the phone in one list again, without automatic groups (Light, Climate …). If you want groups, turn them on in the Studio under Design & controls, Phone. No tile takes the full width on the phone any more.
- **AI check on the update page:** "Check now" or "Check again" starts the AI check right on an update's detail page.
- **Headers in words:** every popup says at the top what is going on instead of raw values like "On", "Off" or "0 kWh", and without repeating the dial. For example windows "Bedroom window · since 14:20", calendar "Next: Tomorrow 11:00 · Waste collection", network "2 WiFis on · 66 devices", football the form of the last five matches.
- **Weather:** the dial has a fixed scale from −10 to 35 °C; 10 °C now looks cool, not hot. Today's low and high are marks on the ring. The Studio's "Extra values" (#56) are back in the details.
- **"Home" above groups:** groups across several rooms (covers, locks, windows, lights in the house) say "Home" at the top instead of a single room.
- **Same size dials:** on desktop the dial has the same size in every popup.
- **Bell:** all icons white, green and orange a bit darker for that. Weather warnings only come from the source your weather warning tile shows.
- **Titles:** popups are named like their tile (e.g. "Skimmer" instead of "Universal tile").
- **Same words:** "Auto" and "Sleep" the same everywhere, readings in their colour (temperature orange, humidity blue).

### Fixed
- **Energy:** the tile showed the battery in the wrong direction ("discharging" instead of "charging").
- **Light in a room:** the room chip counted the lamps of the whole house instead of the room's.
- **"Since …" after a restart:** the time Home Assistant started no longer shows as "since".
- **Updates popup:** an update found while the popup is open shows its list right away.
- **YAML import in the Studio:** the name field and "Import" were missing.
- **Bell and Pulse:** Pulse notices count as new even when the outage began before the bell was last opened (with Pulse 26.11 or later).
- **Popups no longer jump:** the locks and media popups moved shortly after opening or when playback started.
- Many small fixes to wording, spacing and translations.

## 26.11.1 – 01.11.2026

The popups are new: calmer, tidier and built the same way everywhere. They show more than the tile, but not everything; settings belong in the Studio. The new popups will keep being refined in the next versions. If something you really need in everyday use is missing, please tell us in an issue. The goal stays to keep the popups clean and not to overload them.

### New
- **New popups with a dial:** every popup has a slim header (room, name, state) and one main thing, usually a large dial.
  - **Turn:** lights (brightness), heating, thermostat and underfloor heating (target temperature with − / +), blinds (position), fan, air purifier, humidifier, Velair, fridge, media (volume, the cover spins as a record in the middle).
  - **Progress:** washing machine, dryer, dishwasher, 3D printer, robot vacuum and mower, coffee machine, kettle, car and e-bike (tank/battery), plant, readings.
  - **Segments:** security, doors and windows, locks, alarm, updates, batteries, presence, Pulse, airing; every item is a segment of the ring, green or red.
  - **Moons:** scenes, modes and programs sit as round buttons around the dial; with more than four, "All (n)" opens a small menu right at the moon.
  - **One history chart**, where it helps, sits under the dial; the right side only holds lists.
  - Camera, doorbell, Frigate, calendar, waste, football and lists keep their picture or table.
- **Weather:** a new popup. The dial shows the temperature between today's low and high, the middle always shows the feels-like temperature (#56), below it the next hours, next to it 7 days and the history with temperature, humidity and pressure.
- **Climate:** the dial follows the badge you tapped: temperature, humidity (with the 40–60 % comfort range) or air quality; for air quality the history shows every reading as a curve to switch between.
- **Recipes (Cookidoo):** today's meal or the idea of the week sits large and fully readable in the popup, next to the meal plan and the shopping list.
- **Shopping list (Bring!, #82):** Casora's own list with Add, ticking off and "Delete completed".
- **Alarm:** every mode of your alarm panel (vacation and bypass too) as moons, "Disarm" always asks first.
- **Help in the Studio:** "How do I …?" with short guides (waste, photo, device, order, phone) and "Show me".
- **Back to Home Assistant:** a new "Home Assistant" entry in the ⋯ menu, kiosk-mode included. In the hold menu, "Device in Home Assistant" opens HA's device page.

### Changed
- **Popups without clutter:** no "More", no "More settings" and no technical values in the popup. What you asked for in issues stays: the internet section of the network popup (#98), shade automation for blinds (#81), schedule and mode for Velair (#32), volumes for the doorbell (#23), mileage for the car (#89), feels-like temperature (#56).
- **The same numbers everywhere:** badge, tile, popup and Studio preview count the same; lights count lamps ("2 On"), locks name every state ("2 unlocked · 1 jammed · 1 offline"), blinds and security agree.
- **Offline instead of gone:** sub-badges whose sensor is missing stay visible, dimmed, with "Offline" (for example "Grid" in energy).
- **Header in words:** the header says what is happening ("Drawing from the grid · Battery ready", "Since 14:42"), the number sits large in the popup; nothing twice.
- **Scenes:** every scene with its own icon.
- **Icons:** dark instead of white on yellow, orange and light green, easier to read.
- **Phone:** tiles no longer jump around while you use them (sorting happens on opening), the bar shows its icons right away, headings on room photos read better, in the Glass design menus and the bell are opaque.
- **Family accounts (no admin):** no maintenance notifications, no Studio hints, no "Edit dashboard"; notifications can only be hidden for yourself.
- **Studio:** waste is found with "waste" or "trash", the waste tile asks for the waste calendar first, the setup assistant remembers its step and choices and suggests a waste tile, scenes are called "Scene", photos upload without asking for a name, new charts ask for the sensor right away, the preview shows the same values as the dashboard, Esc closes the settings.
- **Airing:** a window open for 12 hours or longer reads "Open for long" instead of "Room air good".
- **Chart:** meter resets no longer distort bars, heatmap and totals; plus the highest and lowest hour, day or month.

### Fixed
- **Lock tile:** unlocking with the switch always asks first; with several locks the switch acts on all of them, "jammed" shows.
- **Two Studio windows:** saving over a change made in another window asks first instead of overwriting it silently.
- **Light popup:** a room from the house list opens as its own page with ‹ back.
- **Security:** a doors or windows badge you set yourself replaces Casora's automatic one instead of showing twice.
- **Energy:** the battery shows its own value, not the one of another Solarbank.
- **Air quality:** CO₂ from a VOC sensor (eCO2) counted as "very bad" already at 400 ppm.
- **Segment bars with many options** (for example suction power) wrap neatly as a grid.
- **Room photos:** no more errors while loading missing night photos.
- Many small fixes to wording, contrast, spacing and translations.

## 26.10.69 – 31.10.2026

### New
- **Heatmap for the chart tile (#100):** a third display next to line and bars, one row per day, one column per hour, the colour shows the value. In the Studio under the chart tile's "Display" or in the popup with "Line | Bars | Heatmap". For 24 hours, 7 and 30 days and as a year overview (months × days); meters show the use per hour. Tapping shows value and time, below is the scale with the lowest and highest value; the tile shows the last 7 days as a small grid.

### Changed
- **Network tile and popup (#98):** the device list and Pulse rate a device the same way (its own state first, otherwise Pulse with Pulse's words, "Pulse: Good"); NAS and server platforms no longer show in the device list. When adding the tile the router comes first; after the download sensor, upload, internet status and ping fill in from the same device, and Casora finds provider, connection name and public IP there too (FRITZ!Box, FRITZ!Portal, UPnP, UniFi, Synology). Every entity field of a tile lists the entities of the devices the tile already uses first. Provider, connection name and IP can take their value from an attribute ("Value from").

### Fixed
- **Phone "Now playing" (#101):** the list follows this device's filter and no longer stays empty when another phone or tablet changed the filter; the heading only shows with a player below it.
- **Own entities in popups (#97):** always below the content, no longer covering volume or source on the phone; the popup scrolls as a whole.
- **Media titles:** titles a player sends with HTML codes (for example "&apos;") show the plain character.

## 26.10.68 – 29.10.2026

### Fixed
- **Car tile with BMW CarData (#89):** the total range instead of a plug-in hybrid's electric range, the tank level in % (the litres count as the amount), the high-voltage battery's charge instead of its 100 % target, and the doors and windows by their CarData names.

## 26.10.67 – 29.10.2026

### New
- **Duplicate a tile (#92):** in the Studio, a tile's ⋯ menu has "Duplicate": the copy lands right behind it in the same room, so several lamps or blinds are quick to set up. "Copy to Room…" stays for other rooms.
- **Copy a dashboard (#92):** the dashboard's ⋯ menu in the Studio has "Copy…": a new dashboard with all rooms, tiles and badges, with its phone layout. Links into its own rooms point to the copy; the original stays as it is. Save your changes first.

## 26.10.66 – 29.10.2026

### New
- **Home's climate from the rooms (#96):** without a sensor for the whole home, Home's temperature and humidity are the average of the rooms' sensors (the ones their climate badges use, up to five each). The Studio lists them under the climate badge and says they were chosen automatically; remove one to leave it out.
- **Several humidity sensors:** like temperature, the climate badge takes up to five humidity sensors and shows their average.
- **Carbon monoxide (#95):** the air quality popup takes a CO sensor (Studio: climate badge › CO) with its own limits (good up to 9 ppm, warning from 35 ppm, bad from 100 ppm).

### Fixed
- **Home's climate badge on setup (#96):** a NAS disk temperature ("average disk temperature") is no longer taken for the house temperature; disks, volumes, routers and servers never count as room sensors. A heat pump no longer comes first among Home's thermostats.
- **CO2 limits for CO:** a carbon monoxide sensor got the CO2 limits and always read "good".
- **Studio:** the air quality popup's temperature and humidity fields say that empty means the badge's own sensor.

## 26.10.65 – 29.10.2026

### Fixed
- **WashData 0.5.9:** air fryers and bread makers (WashData makes them "Other" since 0.5.9) and "Generic" devices are no longer taken for a washing machine, neither for tiles nor for live activities. Casora asks WashData for the device type instead of going by the icon alone.

## 26.10.64 – 29.10.2026

### New
- **Scripts, scenes and buttons with one tap (#86, #90):** a tile option "Tap runs it" and a badge of its own run them right away; "With confirmation" (on for new run tiles) asks first. Run tiles and badges read "Ready"/"Running"; own badges get their own "Who sees this?".
- **Community card "Bring! Shopping list" (#82):** works with any to-do list; the tile shows the open items. For now a tap opens Home Assistant's to-do list card.
- **Community card "Kettle" (#87):** for Xiaomi kettles and similar. For now a tap opens Home Assistant's card.
- **Entities in popups (#32, #83):** entities picked in the Studio ("Entities in popup") show below a popup's content, e.g. scripts or sources for a media player.
- **Velair (#32):** the week shows each block's target in its bar; the popup shows Velair's global mode as a row that opens it.
- **"More" tile lists tiles (#59):** a tap opens that tile's own popup with ‹ back to More.

### Changed
- **E-bike tile (#88):** reads the eBike Bridge's live battery; while the bridge reports unknown, the last known battery and odometer stay visible. On the phone the tile shows just the battery.
- **Car tile (#89):** shows the entity it was given, also without lock data.
- **Energy popup (#91):** shows the battery's charge level even without a SoC field.
- **Carousel:** a tile in a large carousel on the phone lays out large; the dots follow the text colour.
- **Phone room pages:** the security and climate badges open their popup (covering that room) as on Home.
- **Glas:** the popup sheet blurs the dashboard behind it.

### Fixed
- **Entity list on the phone (#85):** select, time and date fields can be used again.
- **Energy badge in Safari:** the icon is sized correctly.
- **Energy flow:** running dots no longer jump when the power changes.
- **Security:** a closed door or window group with a member that does not answer says "1 sensor unavailable" instead of "Closed".
- **Popups** always open at the top; the recipe week strip no longer hyphenates; the pet popup has its title; the chart plate casts the same shadow as other cards.
- **Universal tile** has its icon in the Studio's tile picker.
- **Question before opening a lock** says "Open door".

## 26.10.63 – 27.10.2026

### Changed
- **Badges on the phone open a popup:** a tap on a badge on Home no longer filters the page. Security and Climate open an overview with their sub-badges as rows (locks, cameras, doors, windows, blinds / temperature, humidity, blinds last). A row opens that badge's or device's popup with ‹ back and never switches anything. What needs attention (a lock open, a door or window open or tilted, a camera offline, blinds open while they count) shows its icon in the warning colour. Lights and Energy open their own popups; on room pages the group badges still open their sub-row. Without Casora popups the page filters as before.
- **Security badge without entries of its own (desktop and tablet too):** a tap opens the same security overview as on the phone instead of "Doors & windows" directly (#39).
- **Blinds in Climate:** the Climate badge's sub-row on Home has a "Blinds" sub-badge (last, like under Security) that opens the dashboard's blinds tile popup. Studio: climate badge › "Show blinds" (on by default). HA cover groups are never counted as a blind.
- **Climate sub-badges:** Temperature and Humidity take the air quality colours with matching words: green when comfortable (19 to 24 °C, also for °F sensors; 40 to 60 %), orange a little outside (Cool, Warm / Slightly dry, Slightly humid), red beyond (Cold, Hot / Very dry, Very humid).
- **Lighting badge with an HA group (#80):** lights or rooms picked in the badge win over its group; the phone shows just those ("N of M rooms on").
- **Energy sub-popups "House", "Solar", "Grid" and "Battery":** the energy flow of the big energy popup (instead of the bar in House and Solar), when its sources exist.
- **⋯ menu on the phone:** the page behind it dims like for the bell.

### Fixed
- **Popups no longer jump:** the content appears once the status line, charts and columns are in place; headings no longer move after opening. The close control stayed half transparent in Safari.
- **Popups on the phone as tall as their content:** after the light popup every later popup opened full height.
- **Room sub-badge in the light popup:** a room with one nested group listed every lamp as a "room" named after the room.
- **Blinds popup from the sub-badge:** full width like the tile's (names were cut off); a blind's sub-badge under Security wears the blinds icon instead of a door.
- **Energy popups: "today" under 1 kWh in Wh:** a morning's 0.02 kWh of solar read "0 kWh" (and "0 %" solar share) next to the power flowing; now "20 Wh" and "< 1 %".
- **Security badge on Home (#76):** "Doors & windows" also lists the blinds it counts, with "Close" and "Close all".

## 26.10.62 – 26.10.2026

Collects everything from the betas 26.10.62b1 to b6, plus consistent popups.

### New
- **Settings by topic in the Studio:** one "Settings" button opens a start page with a search, six topics (Look & feel, Messages, Home & Devices, Weather & climate, Controls, Extras) and System (Updates). Settings that apply only to this dashboard are marked. The previous Studio is gone.
- **Energy flow (#62):** the energy popup shows the flow like Home Assistant's energy dashboard: grid, solar, home and battery (plus CO₂ when available) with calm moving dots for the direction of the live power. Below, the five biggest consumers and "Show all N".
- **Entity list and "More" tiles (#59):** a tile whose popup lists entities to switch or set right there (switches, times, numbers, choices), from a group (also group helpers), a hand-picked list or a Home Assistant label; and one tile for lists and charts that don't need a tile of their own.
- **Home Assistant notifications in the bell (#70):** messages from `persistent_notification.create` and Home Assistant's own notices show in the bell; swiping one away dismisses it in Home Assistant, tapping it opens the whole text with Delete.
- **Blinds in security (#76):** pick which blinds count for security (Settings › Home & Devices, or from the security badge). An open one shows on Home as "Blinds · N open", by default only from sunset to sunrise, with a popup to close them.
- **Dishwasher (#77):** Home Connect dishwashers are recognised by Home Assistant's keys; Hygiene+ and Intensive zone; the program as one row; delayed start as a time of day.
- **Color wheel in the light popup** and a **Scenes badge in every room**.
- **Hide or rename single doors and windows (#69).**
- **Energy badge back to automatic (#78)** with one button in the Studio.

### Changed
- **Consistent popups:** every popup follows the same pattern: header with room, name and status; at most one main control; sections in a fixed order (controls, state, history, settings); › always opens a sub page with ‹ back; "More settings" with the device info at the end of every device popup; one button style; one width. Two-column popups are symmetric.
- **Pulse popup** reorganised: short status, counts at each section, battery level on the icon.
- **Media popups:** TVs and receivers switch on and off with the switch in the header (the extra row is gone); the play button takes the colour of the cover; the "Open Apple Music" row has the monochrome icon of iOS 27.2.
- **Room energy list (#79):** every consumer of the room is listed, 0 W ones dimmed after the active ones. On the phone the Home energy badge opens the popup.
- **Lighting badge on the phone (#80):** if the badge has its own lights, the phone shows exactly those, like the desktop.
- **Energy:** the sources from Home Assistant's energy dashboard come first (also before Anker Solix), and the share from solar and battery also shows without the tile's solar fields.
- **Electricity price** only from the settings or the energy dashboard; the per-tile price field is gone.
- **Studio:** sections opened from the settings keep their width; the preview no longer flickers when something it doesn't show changes; larger tap areas on the phone; the bell switch is its own row.
- **Tablets in landscape:** when the badges would touch the tiles (for example with an open sub row), the header moves up a little instead of slipping behind the tiles.
- **Doorbell talk (#23):** one session for picture and microphone; with Home Assistant 2026.11 Casora talks through Home Assistant's own player.
- **Diagnostics** include an anonymous energy section.

### Fixed
- **Saving locked after adding your own card (#75).**
- **Shading automation in the blinds popup (#81):** the switch shows its new state at once, without reopening the popup.
- **Charts in popups** are drawn again after going back from a sub page (settings, "Details").
- **Light popup in Firefox (#74):** the last room button was invisible.
- **Weather popup (#67, #68):** values of every curve, chart after ‹ back.
- **Studio "Add a tile" (#71)** and the **first chart sensor's label (#72).**
- **Energy check-up:** kW read as W in the Standard look, negative power in W on badges, empty Home popup with only one house sensor.
- **Smart Sort:** a tile that turned inactive could stay among the active ones.
- Smaller: pet values overlapping on the phone, "526 h" shown in days, "3w ago" written out, "connected" translated, the CO₂ field shows the real default 1800 ppm.

## 26.10.61 – 25.10.2026

Includes everything from 26.10.60 plus three fixes. Coming from 26.10.59 or older, please read the note below first.

**Please read before updating:** this version changes parts of Casora's foundation so that Casora can join the official HACS store. Going back to 26.10.59 afterwards is not supported.

### New
- **Fridge card:** temperature per zone, setpoints as quick choices, SuperCool, SuperFrost, night and party mode, door open and alarms, a 24 h chart per zone. Works with Liebherr (core and HACS), Home Connect (core, local, alt) and any device named like a fridge or freezer; the Studio suggests it by itself.
- **Robot lawn mower and coffee machine are regular device cards:** the Studio suggests them like any other device. The mower reads Husqvarna Automower, Gardena, Worx Landroid, Segway Navimow, Ecovacs GOAT and Mammotion (battery, next start, blades, rain delay, cutting height, zones, park). The coffee machine reads Home Connect (core, local, alt), Miele, De'Longhi, Jura (Bluetooth and Wi-Fi), Melitta, La Marzocco, Philips and a plain smart plug.
- **Velair community card (#32):** a thermostat with the Velair schedule: on/off, the week, today's time slots and editing them. Your regular thermostat is unchanged.
- **Own popup for own badges (#60):** an own badge can open its own popup with values, a 24 h history, controls and your own cards, built in the Studio like the Universal tile.
- **Weather (#56):** the felt temperature as a second curve, and in the Studio you pick which values go into the chart (up to four, e.g. dew point or gusts) and which extra rows the popup shows (dew point, gusts, cloud cover, rain, sun, UV). The felt temperature needs a source that provides it, e.g. Wetter & Warnungen 26.10.10.
- **Frigate stream choice (#61):** pick the stream for the tile and the popup, with the sub stream as default on phones, and switch streams in the popup.
- **Live activities in all eight languages,** and the title shows the device kind ("Robot vacuum") when the device name is only the product name.

### Changed
- **Updates only through HACS:** Casora no longer installs updates itself. The Studio's Install button asks HACS to do it, and a beta is installed straight from its row in the version list. Releases carry a casora.zip, so HACS downloads only the integration instead of the whole repository and the update no longer hangs at 50 %.
- **Private room photos:** your own room photos move from /config/www/casora to /config/casora_photos and are served only to logged-in users through signed links. Saved dashboards keep working.
- **Nothing written into your configuration:** Casora's helper scripts are now Casora actions, and the designs come from the integration itself instead of a file in your themes folder. The Studio's design choice applies at once, shows in your Home Assistant profile and HA's profile theme picker lists the Casora designs. Old Casora scripts and the old theme file are removed once by themselves (only if unused and unchanged), and a notification says what was removed.
- **AI only through Home Assistant's public interface:** Casora calls AI tasks through ai_task and no longer touches other integrations' clients. The model is detected from the device or typed in the Studio.
- **Safer text output:** every name and text is escaped before it reaches the dashboard.
- **Cleanup:** old program backups of the former self-updater (casora_sicherungen/casora_<version>_<time>.zip) are removed, the newest stays. Dashboard backups and the time travel are not touched.

### Fixed
- **Weather warnings in the bell (#66):** tapping one now always opens the warnings popup with the warning text, also without a weather warning tile on the dashboard. Before, without the tile only the sensor's plain popup ("On · since …") opened.
- **Studio on the phone:** device fields with a remove button show only one cross. Before, the cross that clears the value sat doubled next to it.
- **"Open in Home Assistant" on the phone:** the entry on the device page now opens Home Assistant's dialog on the phone too. Before, tapping it did nothing; only the desktop worked.
- **Lighting badge on Home (#64):** tapping it now opens the room badges also when no Home Assistant light group covers the house. Before, the badge counted the rooms' lights but the row stayed hidden.
- **Updates tile and popup:** "Restart pending" now shows reliably and live, also in a popup opened with nothing to update, and "Restart now" only appears once no install is running anymore.
- **3D printer live activity:** a print started right after the previous one now counts from its own start instead of the old job, no longer shows the old 100 % while preparing, and shows the remaining time as soon as the printer knows it.
- **Smoother dashboard in large homes:** badges no longer listen to every entity in the house, and on the phone the room filter no longer redraws about 30 cards on every unrelated change. In a home with 4,700 entities, drawing per state change went from about 14 to 1 ms on desktop and from about 19 to 1 to 4 ms on the phone.
- **Blinds (#63):** tile and popup now count and average the same blinds (“4 of 6 open · Ø 50 %”, “All open · Ø 70 %”); without an own list the tile uses the members of the Home Assistant group.
- **Media badge (#64):** tapping always opens the media popup with the playing devices first; a TV that is only on counts the same in badge and popup.
- **Badges in a new room (#57):** a new room takes the standard badges from the Home Assistant area of the same name, and on the phone a room with only own badges shows its badge row.
- **Chart card on phones (#58):** taps on series, range and line/bar buttons work on phones, the chart is back after “Back”, the chosen series stays, long names end with “…”.
- **Energy (#44):** consumers whose meter is disabled in Home Assistant are no longer listed.
- **Studio froze when adding a fridge tile** in homes with many devices; adding any tile kind takes milliseconds now.
- **Empty room:** the hint “No devices yet, add them in the Studio” no longer flickers.
- **Now playing:** after ⏮ the progress bar jumps back to the start when the same song restarts, and the circles behind ⏮ and ⏭ sit centered on their symbols.
- **Weather warning bell:** the DWD advance warning no longer shows as a current warning, and warning kinds are spelled properly.
- **E-bike, coffee, mower, fridge:** several state and counter fixes from the review of these cards.

## 26.10.60 – 25.10.2026

**Please read before updating:** this version changes parts of Casora's foundation so that Casora can join the official HACS store. Going back to 26.10.59 afterwards is not supported.

### New
- **Fridge card:** temperature per zone, setpoints as quick choices, SuperCool, SuperFrost, night and party mode, door open and alarms, a 24 h chart per zone. Works with Liebherr (core and HACS), Home Connect (core, local, alt) and any device named like a fridge or freezer; the Studio suggests it by itself.
- **Robot lawn mower and coffee machine are regular device cards:** the Studio suggests them like any other device. The mower reads Husqvarna Automower, Gardena, Worx Landroid, Segway Navimow, Ecovacs GOAT and Mammotion (battery, next start, blades, rain delay, cutting height, zones, park). The coffee machine reads Home Connect (core, local, alt), Miele, De'Longhi, Jura (Bluetooth and Wi-Fi), Melitta, La Marzocco, Philips and a plain smart plug.
- **Velair community card (#32):** a thermostat with the Velair schedule: on/off, the week, today's time slots and editing them. Your regular thermostat is unchanged.
- **Own popup for own badges (#60):** an own badge can open its own popup with values, a 24 h history, controls and your own cards, built in the Studio like the Universal tile.
- **Weather (#56):** the felt temperature as a second curve, and in the Studio you pick which values go into the chart (up to four, e.g. dew point or gusts) and which extra rows the popup shows (dew point, gusts, cloud cover, rain, sun, UV). The felt temperature needs a source that provides it, e.g. Wetter & Warnungen 26.10.10.
- **Frigate stream choice (#61):** pick the stream for the tile and the popup, with the sub stream as default on phones, and switch streams in the popup.
- **Live activities in all eight languages,** and the title shows the device kind ("Robot vacuum") when the device name is only the product name.

### Changed
- **Updates only through HACS:** Casora no longer installs updates itself. The Studio's Install button asks HACS to do it, and a beta is installed straight from its row in the version list. Releases carry a casora.zip, so HACS downloads only the integration instead of the whole repository and the update no longer hangs at 50 %.
- **Private room photos:** your own room photos move from /config/www/casora to /config/casora_photos and are served only to logged-in users through signed links. Saved dashboards keep working.
- **Nothing written into your configuration:** Casora's helper scripts are now Casora actions, and the designs come from the integration itself instead of a file in your themes folder. The Studio's design choice applies at once, shows in your Home Assistant profile and HA's profile theme picker lists the Casora designs. Old Casora scripts and the old theme file are removed once by themselves (only if unused and unchanged), and a notification says what was removed.
- **AI only through Home Assistant's public interface:** Casora calls AI tasks through ai_task and no longer touches other integrations' clients. The model is detected from the device or typed in the Studio.
- **Safer text output:** every name and text is escaped before it reaches the dashboard.
- **Cleanup:** old program backups of the former self-updater (casora_sicherungen/casora_<version>_<time>.zip) are removed, the newest stays. Dashboard backups and the time travel are not touched.

### Fixed
- **Lighting badge on Home (#64):** tapping it now opens the room badges also when no Home Assistant light group covers the house. Before, the badge counted the rooms' lights but the row stayed hidden.
- **Updates tile and popup:** "Restart pending" now shows reliably and live, also in a popup opened with nothing to update, and "Restart now" only appears once no install is running anymore.
- **3D printer live activity:** a print started right after the previous one now counts from its own start instead of the old job, no longer shows the old 100 % while preparing, and shows the remaining time as soon as the printer knows it.
- **Smoother dashboard in large homes:** badges no longer listen to every entity in the house, and on the phone the room filter no longer redraws about 30 cards on every unrelated change. In a home with 4,700 entities, drawing per state change went from about 14 to 1 ms on desktop and from about 19 to 1 to 4 ms on the phone.
- **Blinds (#63):** tile and popup now count and average the same blinds (“4 of 6 open · Ø 50 %”, “All open · Ø 70 %”); without an own list the tile uses the members of the Home Assistant group.
- **Media badge (#64):** tapping always opens the media popup with the playing devices first; a TV that is only on counts the same in badge and popup.
- **Badges in a new room (#57):** a new room takes the standard badges from the Home Assistant area of the same name, and on the phone a room with only own badges shows its badge row.
- **Chart card on phones (#58):** taps on series, range and line/bar buttons work on phones, the chart is back after “Back”, the chosen series stays, long names end with “…”.
- **Energy (#44):** consumers whose meter is disabled in Home Assistant are no longer listed.
- **Studio froze when adding a fridge tile** in homes with many devices; adding any tile kind takes milliseconds now.
- **Empty room:** the hint “No devices yet, add them in the Studio” no longer flickers.
- **Now playing:** after ⏮ the progress bar jumps back to the start when the same song restarts, and the circles behind ⏮ and ⏭ sit centered on their symbols.
- **Weather warning bell:** the DWD advance warning no longer shows as a current warning, and warning kinds are spelled properly.
- **E-bike, coffee, mower, fridge:** several state and counter fixes from the review of these cards.

## 26.10.59 – 24.10.2026

### New
- **Chart card (#50):** a Community card with the current value and a 24 h line on the tile; the popup shows Casora's own chart for 24 hours, 7 days, 30 days or a year with up to 4 series, as lines or bars (switch in the popup, default in the Studio: automatic, line or bars; meters such as energy or rainfall get bars per hour, day or month), highest and lowest value with time and the average from Home Assistant's statistics. The Studio also sets the range the popup opens with. Works with any numeric sensor, e.g. CPU load, temperature, power or a meter.
- **Universal tile (#52, forum wish):** a tile with title, icon and any device. In the Studio you assemble its popup from values (up to 8 devices), a 24 h history, the device's own controls and your own cards. A tile of your own finally opens something on tap.
- **Own badges (#53, forum wish):** per room and on Home as many badges as you like, each from a device's state or from a Home Assistant template, with icon, color and tap action. New option “Wrap badges onto more lines” instead of scrolling sideways, on desktop, tablet and phone.
- **Visible in the popup (#54):** for popups that collect their rows themselves (room climate, batteries) the Studio lists every row with a switch, so you can hide what does not belong there.
- **Five new languages:** Casora now also speaks French, Italian, Dutch, Polish and Portuguese (dashboard, Studio, notifications, integration texts). Casora follows the language of your Home Assistant profile; live activities on the phone stay in English for these five for now.
- **Weather warning from DWD (#55):** the Weather warning tile accepts the "current warning level" sensor of the Deutscher Wetterdienst Weather Warnings integration, next to NINA, Meteoalarm and Warnwetter. Tile, popup and the bell read the warnings from its attributes; the Studio suggests the sensor automatically.

### Fixed
- **Room climate in the garden (#54):** a room climate tile in a room showed all indoor rooms. It now follows its room: only that room's values, outdoors only the outside air, and a room without climate sensors says so.
- **Home lights without a light group:** without an “all lights” group in Home Assistant the Home lights badge counted at most 10 lights, the house popup had no room bar and the main switch asked nothing. The badge now follows the rooms and counts every light, the popup shows the rooms, and “Switch off all N lights?” asks first. Existing dashboards are updated when the Studio opens.
- **Rooms with Cyrillic names (#51):** every such room got the same address, so only one of them could be opened. They now get their own address; saved dashboards are repaired when you open the Studio.
- **E-bike tile with the current Bosch eBike integration (forum report):** since version 1.18 the integration names its entities in your Home Assistant language, and Casora only recognized the old English names, so the popup showed nothing but theft and an empty service. Casora now finds the bike by its device and reads every value by key; the service countdown is computed from date and odometer when the integration gives only those. The popup title is the bike's device name.
- **Energy on Home (#44):** a newly switched-on empty energy badge now takes Home Assistant's energy settings too. If you entered devices under “Individual devices” in Home Assistant's Energy dashboard, the popup lists exactly those as consumers instead of the automatic top 5. The battery row shows the charge level (“Charging · 78 %”) when the battery has a percentage sensor.
- **Doorbell, talking (#23):** if the talk connection stays silent for a few seconds, the card ends it and tries once more by itself.
- **Studio phone preview:** a room tile with the same light as the Home lights tile pointed to the Home tile.
- **Meal plan week bar:** in the week the clocks change, Monday showed as a second Sunday.

## 26.10.58 – 23.10.2026

### New
- **Casora in Spanish:** dashboard, Studio and setup are available in Spanish (the language follows Home Assistant).
- **Why it was picked:** In the Studio, a value Casora chose by itself now says why underneath, e.g. “Chosen automatically: the name contains ‘Hausbedarf’.”, “from the Energy dashboard” or “Found automatically on the same device (Home Connect)”, so a wrong pick is easy to spot.
- **Energy from Home Assistant's Energy dashboard:** If you entered power sensors for grid, solar and battery in Home Assistant's Energy dashboard, the energy badge on Home now uses them first. With the grid alone it shows that sensor; with solar or a battery it shows the house consumption as grid + solar + battery. Its popup shows “Where the power comes from” with grid, solar and battery, and the energy popups use these sensors even without sub-badges. An inverter asleep at night counts as 0 W. Only if nothing is entered there does Casora still look for sensors by name. A sensor you picked yourself is never replaced.
- **Copy diagnostics:** Studio → ⋯ → Help → “Copy diagnostics…” collects counts, versions and integrations (no names of devices, rooms or people) for a GitHub issue, and “Report a problem” opens a new issue with a field for it.
- **Miele dishwashers** are detected.

### Fixed
- **Lights added later** in Home Assistant now also appear on the room's Lights badge.
- **First setup:** If you have a doorbell or a coffee machine, “What should go on the dashboard?” offers the matching tile.
- **“Start fresh”:** the filter for status LEDs no longer removes real LED strips.
- **Studio preview:** a room with only a thermostat no longer gets a Climate badge.
- **Coffee tile:** When adding it, only real coffee machines are suggested (also De'Longhi and Krups), no thermometers or plugs.
- **Rooms with Cyrillic names (#51):** every such room got the same address, so only one of them could be opened. Room names in Cyrillic now get their own address; dashboards saved that way are repaired when you open the Studio (save once).
- **Studio phone preview:** a room tile with the same light as the Home lights tile pointed to the Home tile; tapping it opened the wrong tile.
- **Meal plan week bar:** in the week the clocks change, Monday showed as a second Sunday with Sunday's recipe.
- **Doorbell, talking (#23):** the card only switches to the talk connection's sound once real sound comes through it; silence no longer mutes the player. More details for troubleshooting in the browser console.
- **Home Connect from HACS:** Washers, dryers and dishwashers of Home Connect Alt were never detected. Home Connect Alt and Home Connect Local are detected now.
- **Dishwasher suggestions:** The Studio no longer suggests a Home Connect oven or coffee machine as a dishwasher, in any language.
- **A vacuum's second map camera** is no longer suggested as a security camera.
- **Studio fields find what the tile finds:** Dishwasher, washer/dryer (e.g. SmartThings, Miele), vacuum and 3D printer fields in the Studio now use the same detection as their tiles.
- **Live activities for Dreame and Ecovacs vacuums** get area, duration and progress.

## 26.10.57 – 23.10.2026

### Fixed
- **Energy on Home (#44):** The house consumption is never a peak, average or period value (e.g. "grid import peak today", "base load", "surplus last hour" of a PV statistics integration), nor a PV inverter's output: SMA names its current generation "Grid power", Casora now treats it as solar. An electricity meter whose entity ID has no umlaut (`stromzahler`) is recognised. A house sensor Casora picked itself that no longer qualifies is picked again when the Studio opens. Clearing the house sensor in the Studio now shows the sum of the rooms instead of hiding the badge.
- **Energy popup “Where the power comes from”:** SMA “Grid power” counts as solar, the SMA energy meter as grid, an electricity meter (`stromzahler`) as grid.
- **Doorbell: talking (#23):** The talk connection's sound is only used while sound really arrives there; otherwise you keep hearing the player (26.10.56 went silent when the talk connection carried no sound). The browser console shows lines starting with `casora klingel` for diagnosis.

## 26.10.56 – 23.10.2026

### Fixed
- **Doorbell: talking (#23, preliminary fix):** While you listen and talk at the same time, you now hear the doorbell through the talk connection itself, so the sound no longer drops when talking starts. After “End” the player comes back with sound. The microphone no longer adjusts its level automatically, which made the volume jump mid-sentence.
- **Helper scripts not created:** Casora no longer relies on reading the `script: !include scripts.yaml` line in configuration.yaml. It writes its four scripts, reloads scripts and checks whether Home Assistant created them; only if not, and the line really is missing, it puts scripts.yaml back as it was. Keys already in scripts.yaml are not written twice.

## 26.10.55 – 23.10.2026

### Fixed
- **Energy on Home (#44):** Home no longer shows a single device's or room's "total" power sensor as the house consumption. A meter clamp counts as the house sensor even on a single phase (nothing to switch on the device, plus returned energy, voltage with power factor or a meter model), and never as a room's power or a summand. Without a real house sensor (house consumption, grid or meter) Home shows the sum of the rooms, the same values as the room badges, and follows the rooms when they change. A sensor you picked yourself is never replaced. Existing dashboards: open the Studio once and save to correct a wrong pick. The automatic list in the popup is now called “Top 5 consumers”.
- **Security on Home (#39):** Next to cameras, locks or an alarm in the badge, the sub-row now also shows “Doors” and “Windows” with the house's doors and windows; a tap opens the list. Only the kind the badge lists itself is left out, smoke or leak sensors in the badge no longer hide them, and new contacts show up without reloading.
- **Dishwasher with Home Connect from Home Assistant (#48):** Time remaining is calculated from the finish time (was “33:46 h left”). Active and selected program, door, progress and cancel are found automatically; in the Studio the program (select) and door (sensor) can be picked by hand. Program names are readable.
- **AI via OpenRouter or Ollama:** AI tasks of these integrations are recognised (model stored differently, vendor in front), so AI features and AI tile types work with them.
- **Setup notice for helper scripts:** The notice disappears once all helpers and scripts exist and only mentions the `script: !include scripts.yaml` line when it is really missing.

## 26.10.54 – 22.10.2026

### Fixed
- **Player in the Studio preview:** In Casora, Casora Glas and Casora Nebel the preview showed the old player at the wave again whenever nothing was playing on the dashboard, a player had been paused for a while or the dashboard scripts were still loading. It now always shows the dashboard's player. With nothing playing there, wave and player are gone in the preview as well, on the phone “Now Playing” too.

## 26.10.53 – 22.10.2026

### Fixed
- **Security on Home on tablet and desktop (#39):** Without entries of its own, the security badge on Home counted the house's doors and windows only on the phone, on tablet and desktop it was missing. It now shows on every device. Without entries of its own, a tap opens the list of all doors and windows instead of unfolding an empty row or, on the phone, filtering to nothing. The Studio shows in the badge how many doors and windows were found automatically.
- **Back to the light list after “More settings” (#43):** Opening a light from the lighting list, then “More settings” and going back again, the light lost its arrow back to the list. It now stays.

## 26.10.52 – 22.10.2026

### New
- **Pflanzenmonitor Plus:** Casora recognises the plants of Pflanzenmonitor Plus like those of Plant Monitor. The plant tile, the plant popup with readings and limits, the plant doctor, hints in the bell, tile suggestions and the import in the Studio work with both. Ventilation and room climate leave the plant sensors out. With Plant Monitor everything stays as it was.

### Fixed
- **Studio: badges in the phone preview too tall, people badge lower than the others (#41):** In the Casora look the phone preview drew the badges taller than on the phone, and a person's picture was smaller than the colour circles next to it. All badges now have the phone's sizes, and a person's picture is as large as a colour circle, in the desktop preview too.

## 26.10.51 – 22.10.2026

### Fixed
- **Phone: the people badge on Home set the filter instead of opening the popup (#40):** With "Separate people badges" or only one person selected, the badge on the phone showed the name, but a tap switched to the "People" view. The phone now gives every person a badge of their own, as the desktop does, and a tap opens their popup. With two or more people and the switch off, the group badge with the filter stays.
- **Studio: people badge missing from the phone preview (#41):** With "Separate people badges" or only one person, the badge at the top of Home was missing in the phone preview. It now shows there as on the phone. Climate with separate readings also shows as one badge in the phone preview, as on the phone.

## 26.10.50 – 21.10.2026

### Fixed
- **Cover: arrow without function in the detail view (#35):** Tapping a single cover in the covers popup showed that same cover again on the right with a "›", and tapping it only reopened the same popup. The detail view now shows position and presets without that row; with a shading automation set up, the automation sits on the right. This also applies to tiles with a single cover.
- **Lights: first light and lights with a room tile did not open their detail view (#37):** Without a light group in Home Assistant, the first light in the list reopened the same popup, and a light from a room with several lights opened that room's list instead of its detail view. Every light now opens its own detail view. The same applies to cover and lock groups.
- **Lights: a light without a tile of its own opened its badge's room popup (#37):** It now opens its detail view. In the popup of a single light, its own row no longer reopens the same popup.
- **Lock group: a lock row reopened the group:** Every row now opens its lock.
- **Light group with its own tap action opened the device page:** If a tile has a tap action of its own (e.g. "more info"), its row in a list still opens the light popup instead of the device page without controls.
- **Calendar tile showed hidden calendars (#38):** Without calendars chosen in the Studio, calendars hidden in Home Assistant stay out – as in Home Assistant's own calendar.
- **Security: a window or door opened all doors and windows (#39):** A single window or door opens its own page, also from the bell. A badge for a room's doors or windows shows only those, across the full width and titled "Windows" or "Doors".
- **Security on Home without doors and windows (#39):** The badge on Home now counts every door and window in the house.
- **Weather warning always red in the bell:** The bell shows warnings in the tile's colour per level (yellow, orange, red, purple). The tile now also recognises an extreme warning as such.
- **Studio: carousel page lost its tile type and popup:** A page for a device that already has a tile in the room takes over that tile (e.g. underfloor heating with its temperature history).

## 26.10.49 – 21.10.2026

### Fixed
- **Warnings popup looked like a popup inside a popup:** The warning sat as a narrow card in the middle of the wide popup, with a lot of empty space around it. It now uses the full width, and on large screens several warnings sit side by side instead of stacked.

## 26.10.48 – 21.10.2026

### Fixed
- **Thermostat tile said "On" between two numbers:** At the target the tile read "22.2° · On · 22°", and nobody could tell which number was which. It now reads "22.2° · Target 22°", and while heating "22.2° · Heating to 22°". On narrow tiles such as the phone it shortens to "22.2° · Heating" instead of "22.2° +1", so the word stays visible. With a target range it heats to the lower and cools to the upper bound. Both popups now use the same words, and the tile popup no longer shows the raw mode ("cool") for cooling, auto, dry or fan only.
- **Robot vacuum: tank and station warnings for Dreame (#33):** Low or missing clean water, a full or missing dirty water tank, a missing dust bag and low detergent now show in the popup, as they do for Roborock.
- **Robot vacuum: more maintenance items for Dreame (#33):** Wheels, water outlet filter and the onboard dirty water tank, each with its reset button. Parts the robot counts in days show "3 days left" instead of hours.
- **Robot vacuum: hint under the error (#33):** Under the reason the popup also shows the integration's hint, for example Dreame's "The robot may be trapped or stuck".
- **Robot vacuum status words:** Room and zone cleaning, edge cleaning, mapping and remote control now have their own labels for Dreame, and a vacuum returning to its dock reads "Returning" instead of the raw word.

## 26.10.47 – 21.10.2026

### Fixed
- **Calendar tile could not be added (#31):** The calendar tile and its popup existed, but "Add tile" in the Studio did not offer them. Now "Calendar" is in the list. Which calendars it shows, their names and colours are set under Settings → Calendar, and the tile's side panel links there.
- **Hidden badges still showed on the phone:** A badge switched off in the Studio (for example Energy) disappeared on the desktop but stayed on the phone's start page. The start page now follows the desktop's switches and "Who sees this?", right away and without saving again.
- **"Who sees this?" did nothing for the energy badge:** It now applies to the energy badge as it does to the others, on the desktop and on the phone.
- **Studio preview: day and night only changed the photo:** With the switch above the preview, tiles, badges, the bar, the player and the popup preview now change between light and dark too, whatever mode Home Assistant is in.
- **Studio preview showed an old player:** At the wave the preview drew the player as it looked in early October. It now shows what the dashboard shows: the cover stage in the wave's window, and cover strips on the phone.
- **Thermostat tile without its temperature sensor (#32):** The sensor set in the Studio only showed in the popup. The tile now puts the room temperature in front, for example "21.3° · Heating to 24.5°".
- **Heading above your own popup cards (#32):** The heading is taken while you type, not only when you leave the field, so the preview shows it straight away, and it stays above the cards.
- **Robot vacuum showed "error" without a reason (#33):** The popup said "error" and not why. It now says "Error" and puts the reason first, also on the tile, for example Dreame's "The robot is stuck, or cannot go forward" in your Home Assistant language. Without an error nothing extra shows.
- **Robot vacuums beyond Roborock:** The vacuum popup now also finds the progress, cleaned area, cleaning time, do-not-disturb times, mop drying time, cleaning, water and mop modes, auto-empty mode, history, totals, consumables and their reset buttons of Dreame robots, and several of these for Ecovacs and iRobot Roomba. Times are read in the unit the robot reports.
- **Badge order on the phone:** In rows with a second line ("4 set") the icon, switch and arrow are centred again instead of sitting at the top.

### Changed
- **Calendar has its own page in Settings:** The calendars moved from "Home & Devices" to a new page "Calendar", also in the Settings menu and the search.

## 26.10.46 – 20.10.2026

### Fixed
- **Community could not be scrolled:** On phones and smaller screens the Community page was cut off at the top and bottom, so the title, "Request a card…" and "Close" were out of reach. Now the head and "Close" stay in place and only the list of cards scrolls. Other long dialogs in the Studio fit on the screen now too.
- **Community cards without a frame:** The entries of the list sat in an unintended box.
- **Latest change missing from the history:** On the value page of a popup, a state change that had just happened was sometimes missing from "Changes" and "History" until the state changed again. Home Assistant only saves the history after a few seconds; Casora now reloads until the change is there.

### Changed
- **Community on the phone:** In the Studio on a phone there was no way to the Community except at the very bottom of "Add tile". Now "Community cards…" is in the ⋯ menu.
- **"Next steps" removed:** The card with three steps in "Content" is gone.

## 26.10.45 – 20.10.2026

### Fixed
- **OK and Save cut off in Home Assistant's own popups on phones:** Since installing Casora, popups of Home Assistant itself (settings, repairs, adding an integration) started about 110 px too low in the app and in the phone browser, so the buttons at the bottom were off the screen. Casora now only moves popups on the dashboard and in the Studio, and never ones that fill the screen.
- **Removing Casora leaves no scripts behind:** Deleting the integration now also removes its dashboard resources, not only its theme file. Before, the app could keep running the old script until it was reinstalled.

## 26.10.44 – 20.10.2026

### Fixed
- **Pet tracker popup: Light and Sound did not show that they were on (#25):** The Light and Sound buttons read their state from an older snapshot than Live tracking. With the light on in Home Assistant, the button stayed off until something else changed. Now all three buttons show their state right away.
- **Pet tracker popup: Light, Sound and Live tracking did nothing in power saving mode (#25):** Tractive turns these switches off while the tracker saves power, and Home Assistant skips a tap on them without a message. The buttons are now dimmed, with a line below saying why.

## 26.10.43 – 20.10.2026

### Changed
- **The waste popup now shows the month calendar from the start:** "Calendar in the waste popup" (Settings → Home & Devices → Waste collection) is now on by default, also in existing installations. If you don't want it, switch it off there.

### Fixed
- **"Soft" design: three colours of the player and the phone menu had no effect:** The player's progress bar, its active dot and the active text in the phone menu get their intended colour again.
- **Pet tracker tile: the Pet field stayed empty, no tracker found (#25):** Home Assistant marks every tracker (phone, router, Tractive …) as a diagnostic entity, and Casora hid diagnostic entities from device lists. Trackers now show up again in the Pet field, as a suggestion when adding the tile, in "What should go on the dashboard?", in the presence fields of the person badges and in "Complete with AI". Tapping the phone row in the person popup opens the device page again instead of the history, and the device page lists the tracker under "Belongs to it" again.
- **Studio: the device field reads its list again when it opens:** Devices that arrive after the inspector was drawn (e.g. shortly after a restart) now show up without selecting the tile again; typed text is no longer saved as the device.
- **The lights popup of the "Lights" tile on Home was named after the first light's room (#30):** Without a light group covering all lights, the automatically created dashboard showed e.g. "Dressing room" above all the lights of the house. The popup is now called "Lighting", without a room label, and the list says "Lights" instead of "Lights in this room", in existing dashboards too. Room tiles keep their room, and your own popup title still wins.
- **Waste collection with Waste Collection Schedule (#27):** Bins are named without the place in front ("Grüne Tonne" instead of "<place> Grüne Tonne") when the device was renamed to the place in Home Assistant. The tile now counts the days for the default sensors too ("on Thu, 12.11.2026") instead of showing "No data". A configured waste calendar that no longer exists is replaced by the detected one, and an unreachable calendar is no longer fetched again on every redraw. In the Studio, a bin without a name is no longer dropped on save, and the "Calendar in the waste popup" switch also sits in the waste tile's popup settings.
- **Pet tracker card: pet not found in the Pet field (#25):** Home Assistant names the Tractive tracker after its hardware ("Tracker 1A2B3C4D", in Spanish "Rastreador …"), and only a second device behind it carries the pet's name. Searching for the pet's name therefore found nothing. The Studio now shows Tractive trackers by the pet's name (in the Pet field with the tracker below, when adding the tile, in the tile name and in "What should go on the dashboard?"), and searching for the pet's name finds them.

## 26.10.42 – 20.10.2026

### Fixed
- **Pet tracker card showed "Device missing" (#25):** A new pet tracker tile did not pick its Tractive tracker by itself, and the Pet field listed every tracker (phones, routers), while Tractive names its tracker only after the pet. The tile now finds the Tractive tracker on its own, and the Pet field only lists Tractive trackers.
- **Doorbell: listening switched itself off (#23):** While listening, a short reconnect of the stream could turn the Listen button off after a few seconds, and pressing it again showed the button on without any sound. The card now only mutes when the browser really refuses sound, and listening again builds a player with sound.

## 26.10.41 – 19.10.2026

### New
- **Pet tracker card (Tractive):** New Community card from card request #25. The tile shows where your pet is, how far from home and the tracker battery, with "Live" while live tracking runs. The popup has the map, buttons for live tracking, sound and light, the tracker status, today's activity against the daily goal with rest and sleep, and the places of the last days. Add it under Studio → Community cards.

### Fixed
- **Waste calendar without bin sensors (#27):** If Waste Collection Schedule only provides a calendar, Casora now builds the bins from its events (one bin per event title, colour from the kind or a colour word such as "Green bin"). The tile no longer says "No bins found" and the popup shows the pickups.
- **Weather popup showed the dew point as temperature (#28):** With a weather station that also reports the dew point, the temperature tab could show the dew point. Dew point, feels like, heat index, wind chill and daily min/max now only count when there is no real temperature sensor outside.
- **Lights missing after setup:** Lamps behind a hub (Hue bridge, Zigbee, Matter) were skipped when setting up a dashboard and in the Device Assistant. They are found now. A device with several lights (two-channel dimmer, WLED) gets one tile per light, each in the room of its own area, and the light of a ceiling fan or garage door is offered next to it. A lamp whose power sensor is already in the room's energy list is no longer treated as used. The lighting badge now counts all ten lights of a room instead of eight.
- **"What should go on the dashboard?" in the Studio:** Buttons and switches of a robot mower, coffee machine or pet tracker are no longer offered again on their own next to their card. The list no longer breaks when another integration reports its options as text instead of a list.

## 26.10.40 – 19.10.2026

### Fixed
- **Night photo replaced the day photo:** In the Studio, “Upload your own” under a room photo always went to the day slot, so uploading a night photo afterwards overwrote the day photo. The button now asks “Day” or “Night” first and the photo lands exactly there. Clicking or dropping onto a slot works as before.

## 26.10.39 – 18.10.2026

### Fixed
- **No program phase with Home Connect Local** ([#24](https://github.com/SH1FT-W/casora/issues/24)): washers and dryers on `homeconnect_ws` report the phase on their own sensor (`laundry_process_phase` or `dryer_process_phase`). Casora now finds it, so the popup and Live Activity show washing, rinsing, spinning and so on.

## 26.10.38 – 18.10.2026

### Fixed
- **Charts ended at a delayed average:** 7 and 30 day charts (e.g. soil moisture in the plant popup) come from long-term statistics, which lag up to an hour and average six hours. Right after watering the value read 77 % while the line ended near 49 % and the scale stopped at 50. The line now ends at the current value, and the scale follows it.

## 26.10.37 – 18.10.2026

### Fixed
- **Live Activities, robot vacuum:** After cleaning, “done” came twice with a sound and “washing the mop” in between, because the vacuum charges briefly and then washes its mop. Casora now waits until the vacuum has rested in the dock for 90 seconds and sends exactly one “done”. Mop washing, emptying the bin and docking after “done” (also after an HA restart) change nothing, undocking without cleaning and unknown states (e.g. drying) never start an activity.
- **Live Activities, dishwasher:** “Done” disappeared after one minute because Home Connect switches to “ready” shortly after the end. It now stays for the set done duration.
- **Live Activities, washer/dryer:** A short power blip after the end (e.g. anti-crease) caused a loud “running” or a second “done”. Only “running” counts as a new run now.
- **Live Activities, delayed start:** Without a start time from the device the end time was shown. The start time now appears at once and no longer drifts with every update.
- **Live Activities, program ended during an HA restart:** “Done” now comes with a sound instead of silently.
- **Live Activities, stuck activities:** When a device disappears from Home Assistant, its activity ends after 30 minutes. Switching off during a send can no longer be overtaken by the running update.
- **“Done” came up to 10 minutes late** because it waited for the update interval.
- **Pulse popup:** New Pulse reasons (on the air without values, battery value missing, cloud not responding, waiting since restart, reachable) had no text of their own and showed as “Due soon”, e.g. a leak sensor at 91 %. They now have their own text and icon; unknown reasons read “Watch”.

### Changed
- **Calmer Live Activities:** Progress, printer layers and routine printer steps (e.g. filament changes in multi-color prints) follow the interval instead of every change; pause, attention, error and done still go out at once. Several changes of one device within the same second make one update. Resuming after a pause and the start after a delayed start come without a sound.
- **Done duration now 10 instead of 30 minutes** by default. If you want 30, set it per device under Settings › Live Activities (also if you had chosen 30 before, since the default is not stored).

## 26.10.36 – 18.10.2026

### New
- **Coffee machine card for power-based integrations:** Integrations that recognize drinks from a smart plug's power curve (status off/ready/running, last program, learned programs) are now detected, in the Studio and on the tile. The tile shows ready, running and what is due; the popup shows the last drink with its time, care with liters and days (descaling, water filter, brew unit), notes for water tank, beans, grounds and milk system, and statistics for today, in total and per drink. The power switch works from the icon and the hold menu. Drinks are still chosen on the machine.

## 26.10.35 – 17.10.2026

### Fixed
- **Header switch on a single lamp, second try:** 26.10.34 removed it only when the lamp was opened from its badge. Tapping a lamp in a room's light popup still showed the room's switch at the top, and it switched the whole room. Now no single lamp popup has it.

### Changed
- **Back from a lamp to the room:** A lamp opened from a room's light popup has ‹ at the top left and leads back to the room.

## 26.10.34 – 17.10.2026

### Changed
- **Light popup of a single lamp without header switch:** The switch at the top switched the whole room when opened from a room. For a single lamp it is gone, the on/off button in the popup switches it. Groups and rooms keep it.

## 26.10.33 – 17.10.2026

### New
- **Live Activities:** Washer, dryer, dishwasher, robot vacuum and 3D printer report live on your phone's lock screen (iOS Live Activities, Android Live Updates via the Home Assistant app): start, progress, time left, pause, attention, done – no automations needed. Turn it on under Studio › Settings › Live Activities: pick recipients (HA app), enable devices, set done duration, quiet updates and interval per device, "Send a sample" and a "Last sent" log. Detected are the same devices as for the tiles (Home Connect, WashData, robot vacuums well tested; Miele, SmartThings, LG, Whirlpool, Bambu per docs). Running activities survive an HA restart, switching off ends them right away.
- **Reolink doorbell: large picture and second camera:** A button at the top right of the live picture opens it large above the popup; listening and talking keep running without a break, close with ×, Esc or a swipe down. While listening/talking the large picture can open by itself (Studio option, on by default). New field "Second camera": a switch at the top left of the picture then flips between doorbell and second camera, talking only works through the doorbell (#23).
- **Live Activities: color per device** (Automatic or the Casora palette). Done, pause and attention keep their signal colors.

### Changed
- **Casora Glas much glassier:** Inactive tiles, badges, bars and menus now let the room photo show through far more (light 50 %, dark 32 % opacity instead of ~60 %), with a stronger blur, a fine light edge and a hint of sheen. Active tiles stay opaque and readable, the state text is slightly bolder. Casora and Casora Nebel are unchanged.
- **Climate popup:** Opened from the humidity badge, the chart now starts with humidity instead of always temperature. Switching works as before.
- **Studio pickers** close again on a second click on the field (before only by picking or clicking elsewhere).
- **Popups no longer flicker:** Sections such as "History" (e.g. Pulse › device) were rebuilt on every attribute change and flashed empty. Each section now updates on its own. Measurement pages also count a change that just happened in "Changes" and "History" after a few seconds.

## 26.10.32 – 17.10.2026

### Fixed
- **"JSTemplate error" on camera tiles:** If Home Assistant reports an unusual language code (e.g. with an underscore), the times on the doorbell and Frigate tiles failed and button-card showed "JSTemplate error". Casora now always uses a valid language code – this protects all time and number formats.
- **Reolink doorbell:** The day/night selection in the popup was missing on real doorbells (Reolink names the key `day_night_mode`).
- **Foreign scripts with the same name:** If a custom script set `window._casoraKlingel` (or `_casoraFrigate`, `_casoraCoffee`) merely as a marker, Casora's module did not load and the tile showed "JSTemplate error". Now only the real module counts.

## 26.10.31 – 16.10.2026

**New version numbers:** From now on Casora counts year.month.number – 26.10.31 is the 31st release in October 2026. The jump from 1.6.0 is intended; HACS and the Casora update see the new version as usual.

### New
- **Frigate camera:** Live camera with what Frigate detected last. The popup has the live view, alerts and detections with clip, download, share and favorite, filters, the recordings of the last days with a timeline, objects and the camera switches. Optionally the tile shows the muted live stream.
- **Reolink doorbell:** Live picture that says when someone rang. The popup has listening, quick replies, the siren, who rang lately (timeline) and the doorbell's settings. "Talk" is available as an experiment in the Studio – many Reolink doorbells don't accept it.
- **Coffee machine:** Ready, heating up or brewing with progress – and what the machine needs (water, beans, drip tray, descaling). The popup starts drinks with strength and amount, shows care and how many coffees you made. For Home Connect, Miele, De'Longhi, Jura, Melitta, La Marzocco or a smart plug.
- **Casora Glas:** A third design – Casora with frosted glass over your room photos, light and dark, also in the Studio preview. In performance mode the glass surfaces turn opaque.

### Changed
- **Hemma designs removed:** "Hemma 1" and "Hemma 2" are gone. If you had them as default or profile design, you are switched to Casora Glas once and get a note about it.
- **Match desktop and phone:** The sheet shows one row per item ("Sub-badge 5 · …" instead of three separate rows), says "Only on the phone" or "Only on the desktop", is fully translated, and the button reads "Keep on both" when only one side has a value.
- **Studio preview:** The room bar in the tablet and desktop preview is as wide as in the dashboard and ends before the media wave.
- **Remove Hemma** also removes the old YAML dashboards and templates of a Hemma install without HACS (dashboards/hemma, dashboards/templates; backed up, and only when no YAML configuration still names them).
- **Pulse history:** States with color and height, legend from three states on.

### Fixed
- **Remove Hemma kept offering itself** when an automation still writes into www/hemma. Such a folder no longer counts as a leftover. If www/hemma stays, the dialog now names the real reason (e.g. files that differ) instead of "A dashboard still uses them".
- **Casora AI stayed passive** when old own AI packages were deleted but their entries were still in the entity list. Now only sensors that are still provided count.
- **Floor heating:** Room and radiator popups opened from the group popup have the ‹ back arrow again.
- **Translation:** Single texts in the person, mower, updates, goals and other popups stayed untranslated.
- **Popup rows:** A confirm button in a row no longer pushes the title away.

## 1.6.0 – 16.10.2026

### New
- **Hold quick menu:** Press and hold a tile to open a small menu right at the tile (a bottom sheet on phones). At the top the main action (turn off, unlock, pause …), below quick controls per device: brightness and color, cover open/stop/close and position, temperature −/+, volume and tracks, target humidity, fan speed. Info tiles get "Open" plus fitting entries such as "Check for updates", "Energy dashboard", "Add to shopping list", "Send message" or "Unloaded". Washer, dryer, dishwasher and 3D printer show "Done at … · … left". History, Device and "Edit tile" (jumps to the tile in the Studio) follow. On desktop a right-click opens the menu too; on the keyboard Shift+F10 or the context-menu key.
- **Timer:** "Turn off in" / "Turn on for" 15 min, 30 min, 1 hr or 2 hrs for lights, switches, fans, air purifiers, humidifiers, heating and media players. While a timer runs, the tile shows a ring with a clock in the top right that empties over time. Timers survive restarts and are dropped when you switch by hand first. For automations: actions `casora.set_timer` / `casora.cancel_timer`, sensor `sensor.casora_timers` and the event `casora_timer_finished`.
- **Hold is configurable:** In the Studio under Controls › Tiles, "Hold on tiles": quick menu, open popup or Home Assistant dialog, for the whole dashboard and per tile.
- **Energy popup per sub-badge:** Tapping solar, battery, house or grid in the energy badge opens its own popup with history and fitting controls. Casora detects the kind; in the Studio you can set it under "Popup type".

### Changed
- **Safer switching:** Unlock, "Open door" and the alarm always ask in the quick menu; codes are asked masked. When arming, the open-window warning is in the same dialog.
- **Football:** The popup shows the competition (e.g. "Live · Europa League"), even when Team Tracker follows all competitions.
- **UIX check:** The Studio tells exactly what is missing, download UIX, add it or restart HA, and warns when card-mod is installed as well.

### Fixed
- **Phone filter:** If two rooms had the same key (e.g. "Home"), every save reported "Duplicated options". Not anymore.
- **Aquarium:** With a reachability sensor set, short Bluetooth dropouts no longer show "Light offline".
- **Confirmations:** The confirm dialog has a name for screen readers, keeps keyboard focus inside and returns it afterwards.

## 1.5.5 – 15.10.2026

### Changed
- **Warnings instead of NINA:** The warning tile and popup are now simply called "Warnings" ("No warnings right now", a warning without a title: "Official warning"), and the bell shows "Official warning". Warnings can come from NINA, from DWD or from an integration that combines both.
- **Warning area:** If a warning sensor has a `region` attribute, the popup shows the area ("No warnings for … right now"). For NINA sensors it still comes from the name.

### Fixed
- **Deleting in Studio:** A quick double-click on "Delete" removed two tiles, or two devices in group tiles. Only the chosen one goes now.
- **Saving in Studio:** Changing something while saving, or switching dashboards right away, could lose changes without "unsaved" staying on. Your own tile types were also written into the other dashboard you had open before. Neither happens anymore.
- **Clearing device fields:** Once you had picked a device in an optional field (such as the light, leak sensor or battery of an aquarium), Studio offered no way to remove it. An "×" at the right of the field now clears it.
- **Interrupted move:** "Tidy Up" and "Continue Move" could delete a finished dashboard at the same address. They now only remove dashboards that really are half-finished.
- **Removing Hemma:** Your own scripts and hidden files in www/hemma were deleted along with it, as were folders a YAML dashboard or an automation still needed. www/hemma now stays in these cases, and the dialog names the files that keep it.
- **Rewind:** If a chosen version could not be read, "Restore This Version" restored the one shown before. The button now disappears in that case.
- **Lock offline:** The header and the switch said "Unlocked", and tapping tried to unlock. They now say "Offline", and tapping does nothing. "Battery NaN %" no longer appears.
- **Leak sensor and appliance door:** An unknown state showed "Dry" or "Closed". It now shows "Offline", or the row is left out.
- **Pulse:** When the only problem was a low battery, the tile said "1 problem" but the popup showed no row. The device now appears under "Battery". After a reload the tile is also right at the front with the active ones.
- **Active tiles first:** Tiles whose state Casora's modules work out (Pulse, appliances) sat at the back for a few seconds after a reload. They now move to the front at once.
- **Popups in quick succession:** Closing a popup and tapping another one straight away opened nothing. It opens now.
- **Calendar:** For long entries the second line ran past the edge. It now ends with "…" like the title.
- **Hover on active tiles:** Waste, 3D printer, aquarium light and switch turned lighter on hover than the other active tiles. They now behave the same.
- **Service date and charts:** In time zones west of UTC the vehicle showed a day early. Chart labels stay on whole hours across the clock change.
- **English:** "Locking…", "Opening…" and other texts stayed German on English dashboards.
- **Memory:** The Studio and several dashboard parts kept memory after you left them, so Casora got slower on phones over time. The bell no longer searches every 2 seconds on pages without a bell.
- **Ventilation notice:** If a notice came back within 30 minutes, it then stayed silent, including the CO₂ alert. It now reminds you again after 30 minutes.
- **Your own AI times:** A time with a tab character crashed the options. It is now saved like any other.
- **More fixes:** Retired templates are removed when you save, recipe and update analysis no longer hang without AI, update notices no longer come twice, cisterns and heating-oil tanks no longer count as cars, the "used by" list of room icons shows titles and is admin-only.

## 1.5.4 – 15.10.2026

### Fixed
- **Deleting in Studio:** A quick double-click on "Delete" removed two tiles, or two devices in group tiles. Only the chosen one goes now.
- **Saving in Studio:** Changing something while saving, or switching dashboards right away, could lose changes without "unsaved" staying on. Your own tile types were also written into the other dashboard you had open before. Neither happens anymore.
- **Clearing device fields:** Once you had picked a device in an optional field (such as the light, leak sensor or battery of an aquarium), Studio offered no way to remove it. An "×" at the right of the field now clears it.
- **Interrupted move:** "Tidy Up" and "Continue Move" could delete a finished dashboard at the same address. They now only remove dashboards that really are half-finished.
- **Removing Hemma:** Your own scripts and hidden files in www/hemma were deleted along with it, as were folders a YAML dashboard or an automation still needed. www/hemma now stays in these cases, and the dialog names the files that keep it.
- **Rewind:** If a chosen version could not be read, "Restore This Version" restored the one shown before. The button now disappears in that case.
- **Lock offline:** The header and the switch said "Unlocked", and tapping tried to unlock. They now say "Offline", and tapping does nothing. "Battery NaN %" no longer appears.
- **Leak sensor and appliance door:** An unknown state showed "Dry" or "Closed". It now shows "Offline", or the row is left out.
- **Pulse:** When the only problem was a low battery, the tile said "1 problem" but the popup showed no row. The device now appears under "Battery". After a reload the tile is also right at the front with the active ones.
- **Active tiles first:** Tiles whose state Casora's modules work out (Pulse, appliances) sat at the back for a few seconds after a reload. They now move to the front at once.
- **Popups in quick succession:** Closing a popup and tapping another one straight away opened nothing. It opens now.
- **Calendar:** For long entries the second line ran past the edge. It now ends with "…" like the title.
- **Hover on active tiles:** Waste, 3D printer, aquarium light and switch turned lighter on hover than the other active tiles. They now behave the same.
- **Service date and charts:** In time zones west of UTC the vehicle showed a day early. Chart labels stay on whole hours across the clock change.
- **English:** "Locking…", "Opening…" and other texts stayed German on English dashboards.
- **Memory:** The Studio and several dashboard parts kept memory after you left them, so Casora got slower on phones over time. The bell no longer searches every 2 seconds on pages without a bell.
- **Ventilation notice:** If a notice came back within 30 minutes, it then stayed silent, including the CO₂ alert. It now reminds you again after 30 minutes.
- **Your own AI times:** A time with a tab character crashed the options. It is now saved like any other.
- **More fixes:** Retired templates are removed when you save, recipe and update analysis no longer hang without AI, update notices no longer come twice, cisterns and heating-oil tanks no longer count as cars, the "used by" list of room icons shows titles and is admin-only.

## 1.5.3 – 14.10.2026

### Improved
- **Haptic feedback on phones:** Buttons, plus/minus, sliders, confirmations, room tabs, the bell and closing popups give a short vibration on phones. Holding a tile feels a little stronger than tapping.
- **Undo "Remove all" in the bell:** After "Remove all", the notice shows "Undo" for 10 seconds. It brings all notifications back.

### Fixed
- **Installing updates on phones:** On the update page, "Install" and "Back up first" did not react to a tap on phones, only "Skip" worked. Both react now.
- **Group tiles in Studio ([#21](https://github.com/SH1FT-W/casora/issues/21)):** In tiles with several devices (blinds, locks, batteries), "Delete" after the "−" on a row did nothing. The device is removed now.
- **Fuel prices:** When the integration was reloaded, Home Assistant logged "Unable to remove unknown job listener". This message no longer appears.

## 1.5.2 – 14.10.2026

### Fixed
- **"More settings" for lights and blinds:** The row in the popup of a single light did nothing. It now opens the device page, as it does for the other devices.
- **Fuel logos:** The brand logos look like the logos in the update popup: the shape of the other icons, square logos fill the whole area, no thin border. Before, a round logo sat on the rounded square and its corners showed.

## 1.5.1 – 14.10.2026

### Fixed
- **Back in the lock and fuel views:** The ‹ back button no longer sits on top of the icon. Like on all Casora pages it now stands in front of the icon and the title.
- **3D printer in English:** The popup showed "1:36 Std. übrig · Schicht 124/295". It now reads "1:36 h left · Layer 124/295".

## 1.5.0 – 14.10.2026

### New
- **Community:** A new button in the Studio header opens the Community. There you ask for cards you are missing ("Request a card…"). Casora prepares the request for GitHub with the details of your devices, but without names or places, and shows you exactly the text that becomes public first. "Your requests" shows the state: Open, Question (with the answer), In progress, Built or Declined. The × removes a request from the list.
- **Community cards:** Cards built from requests ship with Casora but only appear in "Add tile" once you add them in the Community, so the tile list stays short. Every card has a preview; tap it to see the tile and the popup large. When you remove a card, Casora asks whether existing tiles stay or go too. The choice applies to the whole installation. If a card is ever retired, it first disappears from "Add tile" while existing tiles keep working.
- **Robot lawn mower:** The first Community card. The tile shows what the mower is doing ("Mowing", "Parked until the next schedule", "Trapped") and the battery as a ring with pause in the top corner. The icon sends it mowing or back to the station. The popup has buttons for To station, Mow/Pause and Park, the status (battery, connection, operating hours, fault) and the history of the last 7 days with the mowing time per run. Works with every robot lawn mower in Home Assistant; with Gardena the card also shows the exact activity and translated faults.
- **Size on the phone "Automatic":** Tiles turn large on the phone while something is going on (say the washer or robot vacuum is running, a warning, the alarm) and small again when not. In the Studio, "Set all tiles to Automatic" switches a whole dashboard at once.
- **Casora pages instead of Home Assistant's dialog:** What used to open Home Assistant's dialog now opens a Casora page with ‹ back to where you came from. A reading (temperature, power, …) shows its chart with 24 h, 7 days or 30 days, highest, lowest and average value and the history. A door or window contact shows when it was open. A device opens its Casora popup, and everything else opens a device page with the device data, what belongs to it and "Open in Home Assistant" for the rest. Holding a tile and tapping a badge work the same way.
- **Update details:** Tapping an update in the update popup opens its page with the release notes, with ‹ back to the list.
- **Camera full screen:** Holding a camera in the camera popup shows the live picture large, with ‹ back.
- **Humidifier:** The tile opens its own popup like the air purifier: state and target, the humidity history, on/off, mode and target humidity, plus status with water tank and power.
- **Studio:** Rooms start with their sections collapsed, so you find things faster.

### Fixed
- **Pause in the ring:** Pause and resume in the ring in the top corner (robot vacuum, media) did nothing. The tap never reached the service. When paused, the ring now stays and shows play; before, it disappeared.
- **Pause in the ring (look):** Play and pause in the ring are softer and stronger, and the 3D printer's ring responds too.
- **Person popup:** "Full history" opens Home Assistant's history again. The map shows only the person and the zones, without the blue path lines. Tapping the marker on the map no longer opens the same popup a second time.
- **Thermostat:** − and + respond smoothly. Several taps are collected and sent as one change.
- **Carousel:** Page names are in a visible input field in the Studio.
- **Update logos:** Show in every list of the update popup, including System, Recently updated, Restart and Skipped.
- **Light popup:** The room pills at the top appear together with the rooms, and the content no longer jumps down a moment after opening.
- **Recipe popup:** The shadow of today's day in the meal plan is no longer cut off.
- **Studio:** Undo stays readable when there is nothing to undo, and the buttons in the list of changes stay put when you take a change back.

### Removed
- **Card updates:** Templates only come with a Casora release, no longer as a separate card update.

## 1.4.2 – 13.10.2026

### Fixed
- **Tapping the icon:** A tile's icon now follows one rule. If there is something to switch, it switches: light on/off, blind open/close, lock lock/unlock, vacuum clean/return, plug, fan. Otherwise it opens the same Casora popup as the tile. Before, camera, energy, updates, weather warning, motion, person, plant, contacts and scenes opened Home Assistant's dialog from the icon, and blind groups with a popup no longer moved.
- **Media:** The icon is play/pause. If the device is off, it turns it on. If the device can do neither, it opens the popup.
- **Person popup:** "Last" is now "History" and shows the places of the last three days as a timeline like the lock popup: time, a dot in the colour of the place, until when and for how long. "Full history" opens Home Assistant's history.
- **Pulse tile:** The status line separates batteries that are due soon from devices Pulse only watches ("1 battery due soon · 2 watch").
- **Greeting:** "Good evening, Alex" sits in its place as soon as the home page loads. Before, the greeting appeared on the right and then jumped to the left.
- **Playback (wave):** The player under the media wave is slimmer: no volume slider and no times, the progress bar stays. Volume is still in the media popup.
- **Bell:** When the notification window opens upwards, its bottom edge stays put when you remove a notification instead of jumping.
- **Studio on the phone:** A picker opened from a dialog sits above the dialog instead of behind it.

## 1.4.1 – 13.10.2026

### Fixed
- **Tile status:** A long status no longer shrinks the text until it is hard to read. The text keeps its size; if it doesn't fit, the tile shows the first part and counts the rest ("Drying ends +1"), all of it is in the popup. This applies to every tile, on desktop and phone.
- **Warning tile:** NINA warnings that don't come from the weather service keep their spelling and drop the "Gefahreninformation:" prefix ("Hochwasser an der Ems" instead of "Hochwasser An Der Ems"). With several warnings the tile counts the others.
- **Fuel prices:** Cars that report their tank in litres instead of percent (for example Volvo, "fuel amount") now show up under "Fuel per car". Before, Casora said it found no car with a fuel level. The car popup shows the fuel in the tank in litres for these cars.
- **Robot vacuum:** Dock errors are translated (for example "Dirty water tank full" instead of "waste water tank full").
- **Bell:** The notification window always has the same width (360 px, on the phone up to the screen edge). Before, it was narrow with short notifications and the two buttons at the bottom were cramped. The heading "New" at the top is as far from the edge as the rows are from the side.
- **Update logos:** Brand logos in the updates popup have the same shape as the other icons and fill it, instead of a round logo sitting in a rounded square. In dark mode there is no light edge around them any more, and updates without a logo get a neutral icon.
- **Person popup:** "since …" in the header shows how long the person has really been at that place. After a Home Assistant restart it started counting from the restart.
- **Person popup:** "Get location", "Send message" and "Ring" also show up when the phone's name has an apostrophe (like "Alex's iPhone"). Casora looked for the wrong notification service and hid the actions.

## 1.4.0 – 13.10.2026

### New
- **Greeting on the home page:** in the Studio (home page › Appearance › Title) the room name can become "Good morning", "Good afternoon" or "Good evening", optionally with the first names of the people at home or of the signed-in user. A long greeting gets smaller and stays on one line, on desktop and phone.
- **Person popup:** tapping a person tile, badge or a person's notification in the bell opens Casora's own popup instead of the Home Assistant map dialog. On top the Home Assistant map with zones and the path of the last 24 hours, then the phone (battery, connection), "Way home" with distance and direction, and the places of the last three days. With the Companion app: get the location now, send a message, make the phone ring (even on silent).
- **Clean up the bell:** swipe a notification to the left on the phone to remove it, or use the × that appears on hover on the desktop. "Remove all" empties the bell after a short confirmation. A removed notification comes back only when something changes, and it stays removed on all devices of the same Home Assistant user.
- **Carousel in the Studio:** "Carousel" is now a tile type. Add pages, reorder or remove them, swipe automatically, keep it at the front. Existing tiles can be combined into a carousel from their ⋯ menu, and a carousel can be split back into tiles. New carousels and changed pages go to the phone layout too.
- **Conditions with a choice of states:** after picking an entity, the condition only offers the states it can have (playing, paused, open, the options of a select …), shown in your language. Numbers get a number field with their unit. "Custom value …" stays as a way out. Text sensors without a list (template sensors, Team Tracker) offer the states from their history, and "Several …" picks more than one state at once.

### Fixed
- **Bell:** Tapping a notification opens its popup without the wait. Before, Casora loaded the whole dashboard configuration (several MB) again on every tap.
- **Pulse tile:** When a device is only due soon (a battery at 18 %, for example) and nothing is broken, the tile says "1 due soon" instead of "All ok" and lights up in yellow.

## 1.3.3 – 12.10.2026

### Fixed
- **Group popups:** Tapping a single light or cover in the lights or covers group opens Casora's popup for that device instead of the Home Assistant dialog.
- **Waste tile:** On the day before collection the icon sits on the full bin-coloured circle, like on collection day. Before, the light icon was hard to see on the active tile (#19).
- **Large tiles on the phone:** The name lines up with the small tile next to it again. Since the larger text in 1.3.2 it sat 2 px too high.
- **Small Android tablets in landscape:** On tablets like the Galaxy Tab A9 (1006×600 in the browser) the tiles sat below the screen. Casora now treats them like a small iPad: compact header, tile row at the bottom. Phones and iPads stay as they are.
- **Fuel logos:** Square brand logos (JET, star, bft, Westfalen, Hoyer, BayWa) fill the whole circle instead of sitting in it with a border.
- **Energy:** At night with an empty battery the Anker Solarbank reports code 40 (sleep mode). Casora no longer shows that as an error.

## 1.3.2 – 11.10.2026

### Fixed
- **Warning popup:** It no longer shows "No device assigned yet": neither for a warning tile with a single entity, nor when there is no warning at the moment.
- **Bell and chat:** On desktop and tablet both circles light up again when the mouse moves over them.
- **Large tiles on the phone:** Name and status line up with the small tile next to them.
- **Phone home page:** The gap between the player and "Favorites" is as small as the one above "Now playing".
- **Phone header:** After a restart of Home Assistant or with an empty cache the page header sat too low on the phone when kiosk-mode was installed. Casora now hides the Home Assistant header itself in that case too and leaves no gap.
- **Cover popup:** The icon in the header follows the position live.
- **Updates popup:** After "Check for updates" new entries appear right away, without reopening the popup.
- **Pulse popup:** "All ok" uses both columns on desktop and tablet.
- **Bell on the phone:** The notifications window opens centred above the bar, the background blurs like for rooms and scenes, and the bell is marked active.
- **Bell and Assist on the phone:** A tap vibrates like the other buttons in the bar.
- **Studio, size on the phone for collection cards:** Choosing small or large on a collection card (automatic list, carousel, stack) now applies to every tile inside it as well. Plants from a move stayed large before.

### Changed
- **Tiles on the phone:** Name and status are one step larger (15 and 13 px, like the rows in the popups). The text read too small, especially on large tiles.

## 1.3.1 – 11.10.2026

### Fixed
- **Phone header:** On the very first load the page header no longer sits too far down. A leftover timer from the first header build set the old top spacing although the capsule was already in the bottom bar.

## 1.3.0 – 11.10.2026

**Polish.** This update brings few new features. It makes Casora calmer, more consistent and nicer to use, on every screen.

### New
- **New room bar (desktop and tablet):** Home stays fixed on the left, the rooms scroll freely with momentum and fade out softly at the edges. Tapping a room no longer moves the bar. The left arrow only appears once rooms are hidden on the left. Bell, chat and ⋯ sit together in one capsule next to the bar.
- **Phone bar:** bell and ⋯ moved into the bottom bar, so "Home" no longer shows twice and the page header moves up. All buttons in the bar give the same tap feedback and vibration.
- **New popup header:** on every popup, icon, title, status and the main switch sit in one row. The icon is a rounded square in the device colour, and all switches in the popup use the device colour. Long titles wrap onto two lines, the room name is not repeated. Section headings are in sentence case. In the lights popup the main switch replaces "All off".
- **Group thermostat:** floor heating and other heating groups no longer have a shared target temperature, plus, minus or slider. Each room is set on its own row, and the status sums up the rooms, for example "5 heating · 21 to 23°".
- **Same shapes everywhere:** tiles, badges, menus, bars and the Studio now share one set of corner radii, spacing, shadows and motion. The Nebel look gets the same tile corners as Casora.
- **Studio in Inter:** the Studio uses the Inter typeface, shipped with Casora. No external font service is used.
- **Scenes:** the running scene is tinted in its colour, and scene colours always show. On the phone the scene button in a room lists the room's scenes first and the whole home below.
- **Microphone back in Assist:** the voice button next to the text field is there again.
- **Faster on the phone:** the phone loads about 40 % less data when it opens (3.6 instead of 5.9 MB). The card templates are 15 % smaller.
- **Smaller wave player:** on desktop and tablet the player under the wave is about 15 % smaller, with the same layout.

### Fixed
- **Popup header:** the icon is always centred to the title and status, with or without a room label. On the phone long device names wrap instead of being cut off.
- **Popup icons** are always white, like on the tiles.
- **Car popup:** in the fuel view the back button sat on top of the title, and the header still showed the car's status.
- **Phone bar:** tapping ⋯ no longer lights up bell and Assist as well. The top spacing is right after reloading, and the old capsule no longer flashes at the top while loading.
- **Tiles and badges:** the icon circle has the same distance to the edge on all sides. Phone badges are 40 px high. On the tablet the badge row uses its short form only when the long one does not fit. Long scene names are shortened in the middle. The tile row only re-sorts after two seconds without changes, never while a popup is open.
- **Readability:** error text in red is darker and easier to read. Rooms and scenes on the phone have the same edge distance as the tiles.
- **Studio:** pages line up, the phone title is readable in light mode and "+" sits exactly in the middle. Touch targets are at least 44 px, hints and shortcuts are easier to read. Each room has its own ⋯ next to its name (rename, move, icon, hide, delete), and the Studio opens on the dashboard you looked at last. The phone preview shows the wallpaper down to the bottom, and the room bar preview matches the dashboard.
- **Moving from Hemma:** an interrupted move can be cleaned up or continued. The done screen no longer jumps. The questions when removing Hemma all look the same, and the import marks your choice with a highlighted row.
- **Car popup stayed empty** when an old Hemma resource was still loaded: Casora's own fuel module can no longer be covered by the old one (#14).
- **Car detection:** a distance sensor is no longer read as the next inspection or oil change date, which showed years like 26800 (#15). The range ignores AdBlue range, and electric range only counts on a pure electric car (#16). The popup title shows the car's device name instead of a sensor name (#17).
- **Fuel list:** with the Tankerkönig integration, closed stations keep their last price and stay in the list as closed, so the "Open" filter works again (#18).
- **Scenes "last active":** a scene switched on by an automation or its input_boolean now shows the right time. "x days ago" counts calendar days everywhere (#11).
- **Wording:** "62 %" with a narrow space, "Opening …" with a space, "All batteries OK".

## 1.2.4 – 09.10.2026

### New
- **Pulse tile and popup:** if the Pulse integration is installed, Casora offers its own Pulse tile. It shows how many devices need attention and opens a popup sorted like Pulse itself: failed, check, battery and watch, with "Battery replaced" right in the row. "All ok" is sorted by battery level, lowest first.
- **Pulse in the notification centre:** devices Pulse marks as "check" or "failed" show up in the bell, a tap opens the Pulse popup. Switch it off in the Studio under Notifications. A device Pulse already reports is not listed again as a low battery.
- **New media player:** the menu under the wave shows the cover as a coloured stage with progress, back, play/pause, next and volume. Room cards and the phone show a coloured strip with back, play/pause and next. Colour and play button follow the cover or app logo.
- **Check for updates now:** a button in the updates popup asks Home Assistant, the Supervisor (Core, OS, apps) and HACS for new updates right away.

### Fixed
- **Shadows in popups:** the soft shadow under the active row or button (floor heating, blinds, locks, lights, thermostat, air purifier, dishwasher, vacuum) was cut off with a hard edge at the side or bottom. It now fades out fully.
- **Thermostat text:** floor heating opens its valves only for a few minutes at a time. During such a pause the tile said "Ready" although the room was still below its target. It now says "Heating to 22°" until the target is reached and "On · 22°" once it is.
- **Hover in dark mode:** moving the mouse over an active row in a popup (e.g. a heating room) turned it dark while the text stayed dark, so it was barely readable. The row now stays light.
- **Studio:** "Now playing" in the room view collapses fully again and starts collapsed. Before, part of it stayed visible and looked like a second menu.

## 1.2.3 – 09.10.2026

### Fixed
- **Car popup:** cars whose integration only provides a few sensors with German names (e.g. "Reichweite", "Kilometerstand", "Tankstand") are now recognised. The popup stayed empty for them. "Tankstand" and "Kraftstoffstand" count as fuel level.
- **Sturdier car popup:** missing or unavailable values no longer stop it from opening. Distances use the car's unit (km or mi), and without door data it says "No data" instead of "All closed".

## 1.2.2 – 09.10.2026

### New
- **Floor heating for all rooms:** the target temperature of all rooms now has the same control as a single room, with plus and minus and the slider below. Plus, minus and the slider set all rooms that are on at once. If the rooms differ, Casora shows the average.

### Fixed
- **Weather popup:** the rain amounts under "Next hours" are no longer cut off at the bottom.

## 1.2.1 – 09.10.2026

### New
- **Camera tile with snapshots.** If the camera has its own snapshot entity (e.g. Reolink "Snapshots main"), the tile takes its picture from there, faster and sharper. In the Studio you can pick any camera or image entity under "Still image from" and the interval under "Refresh image" (5 to 60 seconds). Instead of "Live" it says "Up to date", an old picture shows its age in orange.
- **Visibility conditions for every tile.** In the Studio every tile has "Show when" under "Visibility", including car, e-bike and waste. The condition applies on desktop and phone.
- **Locks in Casora.** A tap on the lock row in the popup opens its own view instead of the Home Assistant dialog: lock or unlock (with confirmation if set), "Open door" when the lock supports it, state with door and battery, and today's history with what triggered it (app, automation, at the lock). "Full history" opens the logbook for the whole day.
- **Energy flow as calm bars.** The energy popup shows the home's use with the battery level, then where the power comes from and where the solar power goes, with percent and watts. No animation, the values update live.
- **New fuel map.** Every station is a dot at its real place, only the four cheapest get a price pill. The map zooms to the radius you set and follows Cheapest, Nearest and Open. Prices with two decimals.
- **Blinds with steps.** Tile, badge, popup ring and rows show the same icon, matching the position (open, four steps in between, closed).
- **WashData 0.5.8.** Salt and rinse aid for dishwashers, lint filter and condenser for dryers, your own maintenance tasks by name and the "Stalled" state when the machine stops mid-cycle.

### Fixed
- **Robot vacuum in the Studio:** its visibility condition shows as editable rows instead of raw text.
- **Consistent spacing:** labels in popup cards sit the same distance from the edge everywhere. The confirmation uses the same word as the button ("Unlock").
- **English:** times in 12-hour format, care rows and aquarium fully translated.
- **Fuel map with Home Assistant 2026.10:** the map shows again (Home Assistant now draws maps with MapLibre). Lanfer logo centred in its circle.
- **Camera tile:** the still image shows up reliably and refreshes every 10 seconds while the tile is visible.
- **Confirmation on the phone:** "Ask before switching" now also applies in popups, on sliders and in the lock view on the phone. The confirmation buttons are fully round like every Casora button.
- **Energy popup:** the energy flow no longer flickers with every new value.
- **Charts:** the battery popup shows its history right at the top in the card, weather and fertiliser have their label in the card, and a chart no longer ends up in the next popup.
- **Bell:** icons sit exactly centred in their circle, the warning triangle is optically balanced.
- **Studio:** "Trend on tile" is under "Advanced". In Versions, "+1 more" is normal size again and the hint about active tiles no longer covers anything.
- **Aquarium tile:** "All fine" without the temperature, which only shows in front when something is wrong.
- **Robot vacuum:** "Clean rooms" is above the cleaning mode.
- **English:** the fuel recommendation is fully translated.

## 1.2.0 – 08.10.2026

### New
- **Calmer, consistent design.** The bell, the playback list, the ⋯ menu and the phone menus for rooms and scenes are now one family: same rounding, same shadow, plain rows. Charts sit in the same card in every popup, choice fields and main buttons have consistent sizes, and the single blind has the wide popup like all others.
- **Usage as bars.** In the energy popup, "Today" and "This month" show the last 7 or 30 days as bars. In the network popup, download and upload switch the chart.
- **Fuel prices in the car popup.** Below fuel level and range it says "Fuel · from €1.74". A tap opens the petrol stations nearby on Home Assistant's map, with prices, logos, open or closed and a recommendation whether filling up now or later is cheaper. Set up in the Studio under Settings › Fuel prices, either with the Tankerkönig integration or a free Tankerkönig key.
- **Own charts.** All charts in the popups are new: a calm line, the scale on the right, read with your finger or mouse while the large number on top follows along. Daily use shows as bars with an average line, temperature and humidity are switched instead of stacked. apexcharts-card is no longer needed.
- **Trend on the tile.** Energy, plant and thermostat can show a small trend on the tile, switched on per tile in the Studio.
- **New phone menus (Casora and Casora Nebel).** Rooms and scenes open as a small window above the bar. Scenes show when they last ran, an active scene says "Active". The bar at the bottom shows the open room as a white pill.
- **New device popups.** Dishwasher, washing machine, dryer, 3D printer and car show progress as a bar under the header, the forecast in one line and the care items next to it.
- **Bell: "Do not report".** In the Studio under Settings you pick devices and sensors that never create an entry in the bell, for example a window that is always tilted. The list only offers devices that can report at all, sorted by room and with the kind of report.
- **Push for new Casora versions.** In the Studio under Settings you pick phones that get exactly one push for every new version. Tapping opens the updates. Off by default.
- **Aquarium: light right in the tank popup.** On/off, brightness, one slider per colour channel in the channel colour and the lamp's modes to tap. No more jump to the general light popup. Casora detects whether the schedule switch means "Home Assistant controls" or "lamp program"; changeable in the Studio.
- **Aquarium: temperature on the tile and target range.** The tile shows the temperature ("25.4° · All fine"). In the Studio you set a target range; outside it the popup warns, a status sensor is now optional. Equipment like filter and heater is set up in the Studio, also as a thermostat.

### Fixed
- **Phone menus for rooms and scenes:** a small window above the bar instead of full screen, without a heading, and names are no longer cut off. Active scenes say "Active" in the accent colour, only they are coloured.
- **Media without cover art:** no doubled device icon, volume and playback in the media colour.
- **Carousel dots** are back at the bottom.
- **Scene badges:** an active scene says "Active" instead of the time.
- **Room bar on tablet and desktop:** the open room is a white pill like on the phone.
- **Playback list top right:** it no longer closes when you tap next to it, only via the wave itself or Escape, and it follows along when you switch rooms.
- **Phone bar:** since 1.1.1 the bar at the bottom looked different from before (too small, round). It is back to how it was in 1.1.0.
- **Rooms and scenes sheet:** the sheet can now be swiped down like a popup, also from the list. Before, the page behind it scrolled instead.
- **Scene colour:** a scene colour chosen in the Studio shows up everywhere right away, also in the scene badges on desktop and tablet, without reloading.
- **Updates: "Install" works.** The button in the Studio now uses Casora's HACS update and shows progress and "restart needed". Under "What's new" of a version that is not installed yet there is also an "Install" button.
- **Studio alignment:** back arrow, scene icons and the arrow in "Popups" are now exactly centred, "Add with AI" has space to the card edge.

## 1.1.1 – 08.10.2026

### New
- **Football tile:** follows your team with the Team Tracker integration (HACS). The tile shows the next match, the live score or the final result, with crest or national flag, and the corner says at a glance whether the match is coming up, running or over.
- **Football popup:** a tap opens the match with both teams, the league table around your team (with the full table one tap away) and the recent form, followed by the latest head-to-head games with the next opponent. National teams show their flag.
- **When it shows:** choose whether the tile is always visible or only in match week, on match day, around the match or only live. In the Studio it is the new tile type "Football", and the setup assistant suggests it on its own for Team Tracker sensors.
- **Active on match day:** from midnight on match day, during the match and while the result is shown, the tile counts as active and moves to the front of its row. The corner then turns into a coloured pill, red while live.
- **Phone menus as a sheet from the bottom (Casora and Casora Nebel):** the rooms menu shows every room with its status ("1 light on · 22°"), the scenes menu shows scenes as coloured tiles. Swipe down or tap outside to close.

### Fixed
- **Updates popup:** "Available updates" and "AI check" line up again, also when "Update all" sits next to them.

## 1.1.0 – 07.10.2026

The biggest update since Casora 1.0. It brings a new Studio in which the preview itself is where you work, and a second look, "Casora Nebel". On top of that come more than 20 new features and around 200 improvements and fixes across the dashboard, popups, security and energy.

### Good to know
- An installed update is applied when Home Assistant shuts down or restarts. Until then, the Studio and your dashboards keep running unchanged on the current version.
- Newly uploaded room photos are now protected (see Security). Please upload older room photos once more so they are protected too.
- Save once in the Studio: after that, the phone dashboard also takes over the condition and settings of conditional tiles (e.g. the alarm only while away) from the desktop, and the chosen font applies on the phone as well.
- The previous Studio is still there: "…" › Help › "Open the previous Studio".

### New

#### Studio
- **The preview is where you work:** click (on a phone: tap) the title, a badge or a tile and its settings open right beside it, on a phone as a sheet from the bottom. Drag badges and tiles into place right in the preview, on a touchscreen after a long press. Every editor header shows where it sits ("Living room › Tiles").
- **Toolbar instead of sidebar:** Rooms, Content (the room with all its sections, including what the preview does not show), Dashboard (this dashboard only) and Settings (all dashboards). Menus and editors say "Applies to: …" at the top. Everything about the dashboard (switch, new, rename, icon, Rewind, phone layout, delete) is in the title menu, and "…" is "Help & extras".
- **Try it:** pressing and holding a tile or badge (on a computer also right click or Alt+click) opens the real popup, just like on the dashboard, already with your unsaved changes. A tap still edits.
- **Save without leaving:** "Save" next to "Done" (also ⌘S / Ctrl+S) saves and keeps the Studio open. Messages that wait for a save have a "Save now" button.
- **Feedback and Redo:** after every change a calm message with "Undo" appears at the bottom. New: Redo (⌘⇧Z / Ctrl+Y).
- **Change list:** "Edited · 3 changes ›" under the title lists in plain sentences what goes out on save, e.g. "Room renamed: Kitchen → Kitchen & Dining" or "Time: 12-hour clock on". Every line can be taken back and redone on its own.
- **Search (⌘K):** finds rooms, tiles, badges, scenes, settings and actions, in your own words too ("history" finds Rewind, "background" the room photo), and shows the way there. Devices without a tile can be added straight from the search.
- **Tiles start from the device:** "+" asks "What should go on the dashboard?", lists the room's devices without a tile first and picks the right tile type itself. The previous picker is under "Other tile type…". A new tile opens its editor right away and lights up briefly.
- **Device picker like in Home Assistant:** name, "Room · Device" and state, grouped by room, with search, as a sheet on the phone. Devices are named everywhere the way they are named in Home Assistant.
- **Scene from the current state:** under "Add scene" › "From the current state…" tick the room's devices, set brightness and light color right in the dialog, give it a name and a color and save a real Home Assistant scene. Lights that can't be reached are listed greyed out.
- **Visibility ("Who sees this?"):** tiles, badges and rooms can be hidden for individual Home Assistant users, on desktop and phone. "View as…" shows the preview the way another user sees it. The Studio says plainly that this only hides things and is no access protection.
- **Ask before switching:** for every tile that switches or moves something (light, plug, blind, garage door, valve, scene, script, button) the dashboard can ask first. This covers every way: tile, icon, popup buttons and position slider. For group tiles the question lists all devices, and the focus starts on "Cancel".
- **Hide rooms instead of deleting them:** a hidden room keeps all its settings in the Studio, shows an eye and sits at the top of the rooms menu with "Show". "Delete room" offers "Just hide it".
- **Arrange rooms:** drag them or use "Sort alphabetically" instead of moving them one step at a time.
- **Rewind:** has a fixed place as the clock next to Undo. Versions read as plain sentences ("Living room deleted", "Photo of Kitchen changed"), can be named and pinned (pinned ones are never cleaned up), and before restoring you see what will be lost.
- **Open on phone:** a QR code with the dashboard's address, made right in the Studio, with no password inside.
- **Rename badges:** a "Name on the badge" field for climate, lights, people, media, security, energy and scenes, on desktop and phone.
- **Quick tour** the first time you open the Studio (three hints, skippable, later under "…"), then three small next steps (photo, scene, phone) that tick themselves off.
- **New room icons** for garage, mailbox, basement, attic and terrace/balcony.
- Conditional tiles: if a different condition is stored on the phone, the tile editor says so. On save, the desktop condition then applies on the phone too.

#### Look
- **New look "Casora Nebel":** the same layout as Casora, but cool light grey instead of linen and a calm petrol blue accent, in light and dark. Pick it in the Studio under Settings › Design or in the setup assistant. Lights stay yellow, heating orange, alarms red.
- **Purple for scenes:** Casora and Casora Nebel have their own purple in the color picker. Color names follow the color the look really shows.
- **Scene colors across the dashboard:** when a scene is active, scene badges, the scenes popup and the scene menus (desktop and phone) show its color.

#### Security and alarm
- **Ask before arming:** if windows or doors are open or locks unlocked, Casora asks before arming and names up to three of them ("Heads up: Kitchen window open, Front door unlocked"). Disarming never asks.
- **Alarm popup (Casora look):** one large button says what happens ("Arm · Away", "Disarm", "Cancel" with a countdown, red "Stop alarm"), with the other modes below. If the system needs a code, a code field appears. Only modes the system supports are shown.
- **Security badge with icons:** the second line shows small icons with a count instead of a long list, "Tilted" has its own icon and unreachable devices are crossed out. New setting: "Automatic" (short on the home page, written out in rooms), "Always short" or "Always detailed".
- When everything is closed the security badge says "All secure", "Alarm!" when it goes off, and "Lock open" instead of "1 lock". This applies to Hemma 1 and Hemma 2 too.

#### Popups, energy and devices
- **Camera tile "Status from":** an optional second entity per camera tile (another camera or a connection sensor) that tells whether the camera is reachable, for a picture that comes through a proxy (go2rtc, Frigate, Scrypted, ONVIF proxy) and stays ready although the camera is gone. When it is unavailable (a connection sensor also when off), the tile shows "Offline" and the Security badge "Camera offline". Picture and popup stay with the tile's camera. Without this setting nothing changes.
- **Light popup of a room:** new "All off" button. The popup of a single lamp shows all lights of the room.
- **Light popup for the whole home (home page):** "All off" is here too and asks before turning everything off. Lights you cannot see stay untouched.
- **Energy popup:** the biggest consumers (up to 5) show even without picking them in the Studio. Casora finds them itself and leaves out house, grid, solar and battery values. Every sensor in a room's sum is listed with its value.
- **Assist suggestions from your home:** matched to the time of day, using your room names and starting with what needs attention right now (open window, lights on, door unlocked). Voice input uses your home's preferred Assist pipeline.
- **Aquarium tile:** new "Battery hints" setting (Automatic, Always, Never). If there is already a Batteries tile, the aquarium tile no longer reports a weak sensor battery a second time. Leaks and temperature warnings are reported as before.
- **Phone room page:** blinds and shutters have their own "Blinds" group instead of sitting under "Climate", garage doors and gates appear under "Security".
- **Vacuum map on its own:** if no map is set in the Studio, or the chosen one no longer exists, the vacuum popup finds the map on the device itself (Roborock: the map of the current floor, other integrations: a "…_map" camera). A chosen map takes precedence. The map sits fully and undistorted in its area on phone, tablet and desktop and refreshes without flicker. The Studio shows under "Map" which one was found.

### Improved

#### Studio
- The "Elements" tab is now "Content", and every tab explains in one sentence what it holds when you point at it. The look is under Settings › Design, the dashboard menu keeps "Controls". (German: "Handy" instead of "Mobil" throughout.)
- The tile editor shows the essentials first, "Visibility & ask first" and "Popup" fold away with a short summary. Switch labels can be clicked too.
- The preview names tiles like the dashboard does, tiles without their own name show their kind in small print (e.g. "3D printer"), and tiles that find their own data show "Automatic" instead of "Device missing".
- The desktop preview uses your screen's proportions. Swipe cards show as one tile with page dots. New or removed tiles appear in the phone preview right away.
- Tablet: in portrait the editor sits below the preview, which is upright and more than twice as wide. The toolbar shortens its labels step by step, the buttons stay in place and nothing overlaps with "Save".
- "New in …" lists every device in the room without a tile, including devices that only have an area.
- "Match desktop and phone" is a calm note in plain sentences instead of an orange "2 differences".
- On the phone the Studio is dark when Home Assistant is dark. Headings, Back and Close are readable, settings pages are opaque.
- Settings use switches instead of checkboxes, repeated rows show their heading only once, and desktop menus are tall enough for the whole room menu. "Save settings" is clearly apart from "Done".
- In the Casora look, Amber, Ice and Gold are no longer offered, because they looked like Orange, Blue and Yellow. Colors already chosen stay.
- Setup hints ("assign in Casora Studio") are shown to admins only, everyone else sees "Not set up yet".

#### Dashboard and popups
- Popups are fully opaque, with the same headings and spacing everywhere, and the active row looks the same everywhere.
- On the phone, buttons and tap targets are at least 44 pixels everywhere (Close, Back, switches, scene chips, color and source pills, camera full screen). Screen readers announce "Close" and "Back" in your language.
- Easier to read in the Casora look: darker start button, stronger tiles that are off, the same font sizes for the same roles, and on tablets small print is at least 13 px.
- Blinds popup: quick buttons "Close · 25 % · 50 % · 75 % · Open" with enough room, and shades, shutters and blinds share one "Blinds" group.
- Robot vacuum popup: mode buttons fill the width, nothing is cut off, programs no longer repeat the device name, and the popup is fully translated into English.
- A camera without a picture shows a calm tile with a camera icon and "No image" instead of a black tile saying "Live".
- Alarm popup: the header uses the color of the active mode (armed = fine), red only when the alarm goes off. The thermostat popup shows the same icon as its tile.
- Switchable single devices have a switch on the tile, now also the air purifier, groups do not.
- Bell: the same dot for new notifications everywhere, and the menu has a heading. Tapping an entry opens the same popup as tapping the tile.
- Room bar on a computer: with the keyboard you can see which room is selected, and a mouse click no longer leaves a frame.
- Phone, Casora look: the badges on the home page sit as close together as in the rooms again (8 px) and are only as wide as their content. Switching rooms keeps the tiles in place.
- The room energy badge counts every device (including devices with the same name and a relay's own consumption), only counts power, converts kW to W and skips unreachable sensors. A sensor you remove stays excluded, and "Add all" shows what is not counted yet.
- Ventilation: after a restart a window's open time keeps counting. Without an outdoor sensor it says "no outdoor values" instead of "more humid outside".
- Temperatures, precipitation and costs use the unit or currency of Home Assistant or the sensor (e.g. °F, inches, CHF). The AI coaches get temperatures in the right unit.
- "36 hours ago" reads "Yesterday", short uptimes show minutes instead of "0 h".
- Camera and plant AI say what is wrong when no AI is set up ("No AI set up").
- Phone, while scrolling (Casora and Nebel): a small floating pill at the top shows what matters, in a room e.g. "Bedroom · 21° · Lights off", on the home page "Home" next to the bell and menu. Tap it to jump to the top. Instead of a bar with a hard edge, content runs softly under a gentle fade; going back is in the bottom bar.

#### Translations
- English: many gaps closed, e.g. events, "New: …", updates ("2 available"), energy, recipes, pickup dates, robot vacuum, arming countdown, wind directions (NE/SE) and waste duty ("Next turn").
- Media badge: paused playback reads "1 paused" instead of "1 running". Scenes badge: "None active". Thermostat tile with your locale's decimal separator.

### Fixed

- Studio preview in English: room names read like on the dashboard ("Küche" becomes "Kitchen"). In the Studio's own fields a room keeps the name you typed.
- With Home Assistant 2026.10, iPhones up to iOS 17 lost the blur behind tiles and popups. It is back.
- Bell: a door or window with both a contact and a tilt sensor shows up only once, as "is tilted" or "is open" depending on its position.
- Set up automatically: a room light group that contains a subgroup without an area is used for the room again instead of a single lamp.
- "All off" in the light popup can be reached and used with the keyboard.
- "+N more" in the Rewind loss list shows a focus ring when used with the keyboard.

#### Dashboard and popups
- Heating popup: plus, minus and the temperature bar respond again (touch and mouse). With "Off" the target temperature is shown, and changing it switches to Heat.
- A thermostat in "Auto" shows "Auto · 21°" instead of "Off", and a tap turns it off instead of switching to manual heating. Without a target temperature, "undefined°" never appears.
- Floor heating: if iOS interrupts dragging the bar, the next swipe no longer changes anything. If a sensor reports no number, only that row is hidden.
- Alarm popup: the mode rows (Away, Night, Vacation, Bypass) work again. An alarm tile without an assigned device shows the same system as its popup.
- Locks: the switch is on for "Locked", and with mixed states the header says "1 unlocked". An opened lock reads "Open" with an open lock icon instead of "Blocked". On tablets the switch no longer covers the heading.
- Blinds popup: the Close/25/50/75/Open highlight follows the real position.
- Lights: holding the badge and tapping light chips open the Casora light popup with the room's real lights. The chosen white tone and light color are highlighted.
- Light popup for the whole home: the row of rooms no longer flickers when a room with several lights is turned on.
- Set up automatically: a room's "Lights" tile never uses the light group of the whole house.
- Bell: notifications without a matching tile (e.g. a plant) open the Casora popup instead of a technical Home Assistant dialog.
- Plant popup on phones: long reading names no longer push the popup wider than the screen. The plant name is left off at the front even when it is written without umlauts there, and the " 2" Home Assistant adds to duplicate names is dropped. Values on the right are always fully visible.
- Energy: "Feed-in total", meters in Wh and power in kW are shown correctly (e.g. 1.5 kWh instead of 1500 kWh, 2.5 kW instead of 3 W). The "no daily values yet" hint is fully readable.
- Media popup: buttons no longer jump when playback starts, and on an iPad in landscape controls and volume are visible without scrolling.
- Waste popup: the arrows for paging through the month calendar are no longer cut off at the top.
- Scenes without an editor config (YAML, Hue) briefly show "Active" after starting.
- Light tile: a custom popup title is shown in the popup.
- Icons from an icon set that isn't installed show a default icon instead of an empty circle.
- Voice Assist: if no answer arrives, input works again after 45 seconds.
- "Casora" look, light mode: in Home Assistant (e.g. "Add condition" in the automation editor) the unselected tabs "By type" and "Blocks" are readable again. The dashboard stays unchanged.

#### Phone
- A tile hidden in the Studio is also left out of the room page and the category pages.
- Picking a room right after loading opens it straight away. Content no longer jumps down after the light popup.
- The home page title no longer flips between "Home" and "Zuhause". After moving from Hemma 1 the overview is named like on the desktop.
- The security page loads without errors. The bell list and the rooms menu are opaque.
- In the rooms menu the highlight of the open room sits the same distance from every edge, its corners follow the menu's rounding, and the icon has as much room on the left as towards the text.

#### Studio
- No save path (assistant, new scene, settings) can overwrite a dashboard whose saving is locked any more. After a read error the Studio writes nothing.
- Changes made while saving stay marked as unsaved. ⌘S while switching dashboards no longer saves only half of it.
- Saving settings (e.g. Ventilation) no longer throws you out of the Studio, and on the phone the bar resets correctly afterwards.
- "Restore this version" asks only once and is also in the "…" menu of a version.
- Devices hidden for you no longer open from the bell or a group popup. "View as" and the security badge only count what that person can see.
- A dashboard that has since become a Casora dashboard shows up in the list within an hour. New or removed scenes appear when you return to the tab.
- The new Studio stays behind the device assistant and the YAML import. Dialogs with three buttons no longer overflow.
- A white lamp reads "white" instead of "red" in the scene dialog.
- In the "Casora" look the preview now shows the dashboard true to scale, just smaller: tiles, badges and the title keep the same proportions as on screen, and the same number of tiles fit in a row (tiles used to be too small and badges too tall).

#### Updates and background
- If installing an update fails (e.g. disk full), the running version stays intact. An installed update is not offered again.
- Without internet, Casora no longer delays startup by up to 20 seconds. If a single card update can't be downloaded, the others are still found.
- When a card update is waiting at startup, dashboards are reliably saved with the newest templates. When two dashboards save at the same time, nothing under "Versions" gets lost.
- Custom fonts with the same file name in two families no longer overwrite each other.
- The configure dialog says "Invalid input" instead of "Invalid time" for wrong values. Migration "Adapt template" explains AI changes that don't fit.
- All tiles and badges give short tap feedback, now also heating, floor heating, humidifier, air purifier, motion and presence. The target temperature plus and minus buttons visibly give way when pressed.

### Security
- Newly uploaded room photos get a file name that cannot be guessed, so nobody can fetch a photo of your home via a simple address like "livingroom.jpg". Upload older photos once more.
- The "Casora set up" and "Casora migrate" actions can only be called by administrators. After removing Casora, old automations can no longer start them.
- Users without admin rights can no longer read the layout of an admin-only dashboard through the phone room badges.
- Release notes of other integrations in the updates popup, template texts and room names in Assist suggestions are handled more safely (precaution, was not exploitable).

### Performance
- The Studio opens much faster: reopened on a phone after about 2 instead of 8 seconds, on desktop after 0.6 instead of 2 seconds. It no longer downloads every dashboard each time.
- The Studio's code and card templates are sent compressed (1.1 instead of 4.6 MB) and stay cached in the browser until Casora is updated.
- On the phone the editors respond about twice as fast, and on desktop almost every action takes under 0.1 seconds. A memory leak is fixed, so the Studio no longer slows down during long sessions.
- Room photos need only about a quarter of the data on phones and a third on desktop (WebP, scaled down for phones). Your original photos are not changed.
- Less battery and CPU use while idle, and wall tablets no longer slow down over days, because tile rows and swipe cards release their memory.

## 1.0.11 – 05.10.2026

### Improved
- Wave (Casora look, desktop/tablet): when something plays, the list below the wave opens by itself, also after reloading. If you close it yourself (wave, tapping beside it, Escape), it stays closed on this device, also after reloading, until a new playback starts. Closing by itself because nothing plays any more does not count as closed.

## 1.0.10 – 05.10.2026

### New
- Playback in the Casora look (wave at the top, phone list, media row in rooms): when several players play the same title by the same artist, they share one row, e.g. "HomePod Kitchen + Office · NICKLAS", from three players "HomePod Kitchen + 2". Play and pause control all players of the row, tapping opens the popup of the first one.
- Hide a playback: swiping a row to the left (finger or mouse) shows "Hide". The playback then disappears on this device only, until the player plays something else. When all are hidden, the wave at the top disappears too.

### Fixed
- Playback after loading: in the Casora look, clearing the cache or reloading briefly flashed the old player (desktop: tile stack below the wave, phone: media row) until the extra scripts had loaded. The templates now recognise the Casora look from the theme on the first render and hide the old player right away.
- Playback: paused players now disappear on their own once the pause timeout is reached. They used to stay in the wave and lists until some other player changed, and then the display jumped all at once. On the phone an older version of the playback logic from the template sometimes won; now the same one applies everywhere.
- Scenes "last active": days are counted by calendar day. A scene from last night now says "Yesterday" instead of "2 days ago" after 36 hours (#12, refs #11).

## 1.0.9 – 05.10.2026

### New
- Phone room page like desktop and tablet: the badges at the top of the phone room page are now the same as in the room header on desktop/tablet: security, climate, lights, people, energy and media, with the same texts, in the same order and with the same "separate or grouped" setting. Tapping a group badge opens its members below it (on this device only). The phone used to show its own, smaller selection: no energy, climate as separate readings, doors and windows only partly. This applies to all dashboards automatically with the update, without saving in the Studio, including ones moved over from Hemma. The phone preview in the Studio shows the same.
- Air quality badge (Casora look): new wind icon; moderate air adds two particles, poor air four. The circle is back to the normal level colour.

### Improved
- Phone, Casora look (light and dark): the veil over the background photo now comes from the top and reaches just below "Favorites", so the title, badges and first heading are easy to read. Below it the photo stays clear all the way down, with no linen or anthracite area at the bottom. In 1.0.8 the veil had almost faded out at "Favorites" and a light fade sat at the bottom instead. Room pages on the phone get the same fade from the top.

## 1.0.8 – 05.10.2026

### New
- Bigger weather above the room title on desktop and tablet (Casora look): temperature and icon are clearly larger, with two lines next to them showing the condition and "H 17° · L 9° · 20% rain" from the daily forecast. Without a daily forecast the second line is left out. In the Studio under Weather, "Show details" turns this off and shows only temperature and icon. The phone stays as it is, and so do Hemma 1 and Hemma 2.
- The clock at the top left is slightly larger in the Casora look (16 instead of 15 px).

### Changed
- The themes have new names: Casora's own look is now called "Casora" in your profile (was "Casora Weich"), the two classic looks "Hemma 2" (was "Casora Standard") and "Hemma 1" (was "Casora Glass"). A saved choice moves along by itself on the first start, including the choice in each browser.
- Alarm in the Casora look: "Active · Away" instead of "Active · Out", matching the Alarmo mode.
- Phone, Casora look light: the linen veil over the background photo now only runs from the top to about "Favorites"; below it the photo stays clear and only fades softly into linen at the very bottom. It used to cover the photo from top to bottom and everything looked milky. Room pages on the phone are clearer as well.
- Air quality badge (Casora look): seven large dots instead of the fine dotted graphic, growing with the pollution level, on a slightly darker circle. The old icon was hard to make out in the small circle, especially on yellow.
- AI update check: for Casora updates the AI gets the release notes handed over instead of fetching them from GitHub itself, which often ended in "release notes not available".

### Fixed
- Cameras: a camera now only counts as offline when Home Assistant reports it unavailable. Casora used to also fetch a snapshot; with slow cameras (for example Reolink, snapshots taking over 10 seconds) Home Assistant gave up, and tile, badges and popup showed "Offline" while the camera was running. The popup even covered a working live view with it.
- Robot vacuum: "finished cleaning" sometimes showed up twice in the bell after a clean with stops at the dock (mop washing), for example after a Home Assistant restart in the middle of a clean. Now each clean gets exactly one entry, at the last return to the dock.
- "Doors & windows" popup in the Casora look (light): the white rows had a square grey shadow at their bottom corners. The shadow now runs softly around the rounded corners.

## 1.0.7 – 05.10.2026

### Improved
- Weich, tile row on desktop and tablet: when more tiles lie to the right, the cut tile fades softly into the edge, and small page dots below show how much follows (tappable). Set with the theme variable `casora-row-overflow` (`fade`, `arrows` or `more`).
- Battery readings are the same everywhere: OK, Low (20 % or less), Almost empty (10 % or less), Charging and Unknown, with the same words and colours on the batteries tile and popup, the bell, locks, aquarium, robot vacuum and thermostat. The bell turns orange or red by the weakest battery instead of always red.
- Weich, popups: content cards no longer lift under the mouse, long popups keep more room at the bottom and fade out in the popup colour.
- Weich, blinds popup: head, slider and rows use the same slat icon as the tile.
- Weich, phone room page: category headings as large as "Scenes"; an empty category shows a hint instead of staying blank.
- Weich dark: switches that are off are warm grey with a cream knob instead of almost black.
- Alarm popup: mode list at full width, the switch reads "Alarm" (on = armed).
- Plant popup: lists plant readings only, no unrelated sensors.
- Recipe popup (Weich): buttons in tone and sand, a stronger title.
- Weich, tile row on desktop and tablet: the soft fade now sits fixed at the edge of the row and the tiles run underneath; it no longer travels with a tile and shows no hard shadow edge. Swiping with a trackpad or mouse wheel is smooth again: the row no longer snaps to tile edges (it pulled back on every swipe step in Chrome and stuck, then jumped after letting go in Safari; touch keeps the gentle snapping, the arrows still land on a tile edge), swiping back to the start no longer runs on into the browser's back gesture and gets stuck at the end, the fade no longer changes the tile layout mid swipe, and the row measures at most once per frame, only when tiles reorder instead of on every state change, and the "Now playing" list only moves its progress bars each second instead of rebuilding.
- Soft look, "Now playing": instead of the sideways carousel (phone) and the media pills under the badges (desktop and tablet), all players now sit in one quiet card, one row per player with cover, title, "Artist · Device", a thin progress bar that keeps running and a round play/pause button. Tapping a row opens the media popup as before. On desktop and tablet the rows stand side by side and wrap to a new line instead of scrolling sideways, so the cut-off shadow under the old player is gone too. Standard and Glass keep their look. The Studio phone preview shows the new list as well.
- Soft look, media wave at the top right (desktop and tablet): tapping the wave now opens a calm menu below it in the style of the notification menu instead of unfolding the stack of mini player tiles. Every player is one row exactly like the "Now playing" list: cover, title, "Artist · Device", a thin progress bar that keeps running and a round play/pause button in the accent colour. Long titles end with an ellipsis, a missing cover shows a note symbol. Tapping a row opens the large media popup as before; tapping beside the menu, the wave again or Escape closes it. When the last playback stops while the menu is open, it fades out by itself and the wave disappears as before. Light and dark. The phone has no wave and stays as it is; Standard and Glass keep the tile stack. The Studio desktop preview shows the open wave as the same list.
- Soft look, phone navigation bar: a compact capsule with icons only; the active destination becomes a light sand pill with its name (Home, the open room or Scenes), like the desktop room bar. Surface, shadow and blur come from the desktop room bar, and the room and scene menus match its menus (same surface, regular text, active entry in light sand). All destinations, the menus and the room switch work as before. Standard and Glass keep the bar with labels. The Studio phone preview follows.
- Soft look, buttons at the top right: same layout, buttons and "…" menu entries as before, calmer look. The phone capsule is 48 px high, the desktop circles are 40 px with 8 px spacing and stay centred on the room bar; both share the same light surface with a soft shadow and no outline or sheen. Icons are a little lighter, the divider is shorter and softer, the bell's count and dot are caramel instead of red, and the media wave (when something plays) sits in a matching circle in the accent ink. Casora's menus get 44 px rows, lightly tinted icon circles and a 24 px radius. Light and dark; Standard and Glass are unchanged.
- Waste tile and popup (Soft look): on pickup day the tile now shows the bin's colour as a full circle with a light symbol. Before, Residual waste was a grey symbol on a grey circle and almost disappeared, especially in dark mode. All waste types use the popup colours everywhere (tile, popup, 4 week calendar, calendar dots), Residual waste as a solid warm taupe per mode instead of a see-through brown. Hazardous waste gets its own red instead of the same orange as bulky waste. Adjustable via the theme variables `casora-waste-rest`, `casora-waste-bio`, `casora-waste-paper`, `casora-waste-yellow`, `casora-waste-glass`, `casora-waste-bulky`, `casora-waste-hazard`, `casora-waste-other` and `casora-waste-glyph`. Other looks are unchanged.

### Fixed
- Robot vacuum in the bell: a robot that returns to the dock in the middle of a clean (to wash the mop, empty the bin or charge) no longer reports "finished cleaning" every time it docks. If the integration says why it stopped (status such as washing the mop, emptying, drying or charging, progress below 100 %), the bell shows a running entry "Paused · washing mop" instead. A clear end (progress 100 %, a new "last clean end" time, status completed) counts at once. Without such sensors the robot counts as finished after 10 minutes at rest on the dock; if it sets off again before that, it is the same clean. Works for every brand, live and when the bell is rebuilt from the logbook; wrong entries from earlier dock stops disappear.
- Cameras: a camera that delivered no picture for a while stayed "offline" in badges even after it was back. Cameras remembered as offline are now checked again every minute and when you return to the page, and every card and badge with that camera redraws.
- Phone tile grid: a tile shown only under a condition (for example the alarm tile while armed away) was a few pixels taller than the other small tiles, so the gap to the tile below shrank. It now has exactly the row height in every look.
- Weich, security: tiles, badges, popups and the bell use the same colour, word and symbol for the same state. Green = all right (locked, closed, alarm on), orange = note (unlocked, open, alarm off, camera offline), red = danger (alarm triggered, open while away). The alarm reads friendlier and says "Active · Home", "Active · Away", "Active · Partial" (instead of bypass), "Off" and "Alarm!" everywhere, with the mode symbol on badge, tile, popup and bell; the small phone tile shows just the mode ("Away") so nothing is cut off. Lock and contact rows in the popups and the popup ring now take these colours instead of petrol or sand. Other looks are unchanged.
- Lock: tile, badge and popup say "Unlocked" or "Locked" everywhere, unlocked in the warning colour, and the popup switch matches the tile switch.
- Air purifier: modes such as "auto" or "sleep" read "Auto" and "Sleep" when Home Assistant has no translation.
- Wording: "OK" instead of "Ok", the Studio shows "1 On" like the dashboard.
- Studio: clicking the day or night segment that is already active no longer switches it.
- Waste popup with the month calendar (Soft look, desktop and tablet): both columns now end flush. The month fills the height of the right column (today, bins, putting out), and its plate starts on the same line as the day card next to it. The phone layout is unchanged.
- Soft look, Studio phone preview: climate and security badges show the same symbols as on the phone (home thermometer, orange shield when something needs attention) in a coloured circle, temperatures as "21°", and blinds tiles show slats instead of a curtain.
- Soft look, Studio popup preview: the label "Popup · …" above the preview is clearly readable in light mode.
- Soft look, Studio → Look & Controls → Design: the three designs stand side by side, names on one line, "Legacy" as a small tag below.
- Soft look, phone popups such as Thermostat or Energy: the sheet is only as tall as its content instead of always reaching the top.
- Phone tiles: shorter texts that no longer get cut off ("No sensor" for energy and solar tip without a sensor, "Recipe" as the recipe tile name).
- Soft look, weather in the title: filled weather symbol in the title colour instead of a thin grey outline.
- Soft look, weather popup: the headings "Next hours", "7 days" and the chart title sit above their surfaces like in the other popups.
- Soft look, network popup: all network symbols in the network colour (blue); the "On" of a Wi-Fi is no longer green.
- Soft look, phone room page: scrolled tiles and scenes no longer show through behind the small room title; it gets a linen surface that fades in with the title (light and dark).
- Phone home page: after a long time in the background the gap between the top bar and the "Home" line could be about 150 px too large. Casora now measures it again on return and fixes the layout on its own (reloading once if needed).

## 1.0.6 – 04.10.2026

### New
- Phone, room page: tiles are grouped by category, like in Apple's Home app: Lights, Climate (heating, floor heating, air purifier, fan, blinds), Security, Speakers & TVs, Water and Other, each with a small heading. Within a group the Studio order stays. Rooms with up to 3 tiles or only one kind of device stay as before, without headings. Studio → Look & Controls → Phone: "Group rooms by category on the phone" (on by default) switches it off per dashboard. The phone preview in the Studio shows the groups too and follows the switch right away.

### Fixed
- Security badge: A camera reported as ready but delivering no picture (for example through a proxy) counted as fine in the badge while the camera card already showed "Offline". The badge now reports it as offline too, including the separate camera badge in a room.

### Improved
- Aquarium popup: the German heading of the leak and temperature sensor batteries now reads "Sensoren" instead of "Fühler".
- Dashboard, "…" menu: "Refresh" and "Reload (clear cache)" are now one "Refresh" entry that always clears Casora's cache when it reloads.
- Phone room view (Soft look): more room between the badge row under the room name and the first row of tiles (40 px instead of 24 px), so the badges no longer sit right on top of the tiles. Adjustable via the theme variable `casora-room-badges-gap-mobile`.
- Media popup on desktop and tablet (Apple TV and other players with apps): the left column (Turn off, Open Apple Music, More settings) now has its own heading "Device" in the same style as "Apps" on the right, so both columns start at the same height.

## 1.0.5 – 04.10.2026

### New
- After a Casora update, an open dashboard notices the new version by itself (when Home Assistant
  reconnects after the restart, when the tab becomes visible again, and every 10 minutes) and shows a
  quiet hint at the bottom: "Casora was updated" with "Reload". It appears once per update and can be
  closed. Reload first removes Casora's files from the browser cache, so every device really gets the
  new files; Home Assistant's own cache stays untouched.
- Dashboard, "…" menu: new entry "Reload (clear cache)" with the same function.

### Fixed
- Bell: after a Home Assistant restart, "2 updates available" showed up as new again although
  exactly these updates had already been read. Standing entries (updates, pending restart, low battery,
  safety and weather warnings, plants, appliances, appliance care) now keep the time they were first
  seen for the same content. They only count as new again when something new joins, such as another
  update or a newer version.
- Shopping list: oil now shows a bottle instead of the car oil can.
- Bell: a "finished" entry (robot vacuum, washer, dryer, dishwasher, printer) sometimes disappeared when
  the bell was opened again, although nothing was read or cleared. A finished run now stays until the
  24 hour window ends, even if the device changes state afterwards or the page is reloaded. The bell
  waits for all extensions before it collects, and it detects the end of a cleaning run even when it is
  the first change in the window, after a short device outage, or with a stateless logbook message in between.
- Bell: the same door or window was listed twice (for example "Terrassentür ist offen" two times) when
  contact, tilt sensor or combined sensor share a name and one of them has no area. One opening now
  reports once. Contacts with the same name get the room in front when they are in different rooms, and
  the device name or a number in the same room, so two identical rows never appear.
- Bell: a running appliance with remaining time jumped back under "New" right after being read.
- Bell: entries with the same time no longer swap places on refresh.
- Studio, room background photo: uploading your own photo works reliably now, by click and by dragging it
  onto the day or night slot. The new photo is selected right away and shows in the list and the preview
  without reloading the page; the example photos stay in the list, and Save keeps it. Photos up to 16 MB
  are accepted (before: 12 MB), PNG and WebP are stored as JPG so the dashboard finds them, large photos
  are scaled down to 2560 px, and iPhone photos are turned upright. File names with umlauts or spaces work,
  and the photo name is cleaned up instead of rejected. A night photo for a new name also serves by day
  until a day photo is added. HEIC files get a clear message ("export as JPG"), and every error now says
  what to do instead of showing a technical text. A replaced photo shows at once instead of the old one.
- After a Home Assistant restart, an open dashboard no longer shows the old glass look for a few seconds
  until Casora has loaded. Casora now keeps a copy of its themes in the themes folder (when configuration.yaml
  loads it with `frontend: themes: !include_dir_merge_named themes`, as in the standard setup), so Home
  Assistant knows your Casora theme from the very first second, and registers its themes first thing while loading.
### Improved
- Weich dark: The navigation bar on desktop and the top right bar (bell, Assist) no longer have a light rim.
- Weich: The round back button in rooms and areas no longer has a shiny rim, it is flat like the phone bar.
- Soft look in dark: menus opened from the bottom bar no longer have the old light rim either.
- Soft look on the phone: the bottom bar stands out clearly from the tiles (almost white in light, almost black in dark, without the old light rim).
- Soft look: aquarium charts also turn calm when the tile brings its own bright color (for example from a Hemma move).
- Soft look: a readability veil in the base colour now lies over the background photo, linen in light mode
  and the dark base tone in dark mode, so section headings, the title, badges and the weather stay readable
  on any photo. On the phone (home page, rooms, room view) it is about 66 % at the top, fading towards the
  bottom. On desktop and tablet it only sits on the left behind the title, badges and headings (about 65 %
  on the left, fading to the right), so the photo stays clear on the right. Text, cards and the navigation
  bar are unchanged and sit above it. Standard and Glass are unchanged.
- Updates popup: after installing an update that needs a restart, the open popup now rebuilds itself. The
  row leaves the available updates, “Waiting for restart” appears and the heading offers “Restart now”,
  without closing and reopening the popup. After the restart the section disappears again.
- Updates popup on the phone: “Update” on the right of each update row is now a round download button,
  so the name gets more room and the new version and AI verdict fit on one line. Tapping it does the same
  as before. While updating it shows a spinner, “Restart required” shows a restart symbol. Desktop and
  tablet keep the text.
- Phone: the “Scenes” button in the bottom bar now shows the same scenes, in the same order, as the scene
  badge on desktop and tablet. With no selection at the badge it still shows all scenes. Existing phone
  dashboards follow the badge right away; opening the Studio once writes the selection into the phone layout.

## 1.0.4 – 04.10.2026

### Improved
- Soft look: the aquarium temperature chart uses a calm teal instead of bright cyan.
- Media popup: the apps (sources) no longer sit in a single row that is cut off on the right. They wrap
  and use the full width, sorted so every row is as full as possible, with the running app first. On
  desktop and phone, rearranged when the size changes.
- Soft look: the volume slider in the media popup is now filled in the Casora tone like the progress bar
  instead of the media colour, in light and dark.
- Soft look: while the player is open, its waveform button turns white like the open bell.
- Soft look: the round media button next to the bell, messages and “…” (the minimised player's waveform)
  now has the same background and shadow as those three buttons instead of a beige one, in light and dark.
  While something plays, its waves are in the Casora tone like the play button and progress bar, otherwise
  dark like the other icons.
- Soft look: the progress bar of the media players (Now playing on desktop and phone, the mini player
  next to the bell, the media popup and the Studio preview) is now always filled in the Casora tone, like
  the play button, instead of the media colour. The light cover tint of the card stays.
- Waste popup with the calendar turned on: the day card (next pickup or the tapped day) now sits at the top
  right above Bins, like in the calendar popup. On the phone it comes right below the header, followed by
  the bins and the calendar, and tapping a day gently scrolls up to the day card when it is out of view.
- Waste: when the waste source cannot be reached (for example the collection service refuses the connection
  and the waste calendar and pickup sensors are unavailable) and no pickup dates are known, the popup shows a
  calm note “Waste calendar unreachable right now” naming the source instead of empty sections, the month
  calendar stays visible without an empty day card, and the tile reads “Unreachable”. If only single sensors
  are missing but dates are there, nothing changes.

### New
- Look & Controls · Phone: a new “Room photo on the phone” slider sets how soft the room photo behind an
  open room looks, from Sharp (0 px) to Very soft (40 px). The default stays 28 px, the veil while
  scrolling follows it, and the Studio preview shows the room photo with the chosen softness right away.

### Fixed
- Camera tiles that are offline no longer show “Live” for a few seconds after the dashboard loads.
- Vacuum popup: while cleaning or returning, the large circle at the top showed only a small white
  triangle instead of the vacuum symbol. The whole robot with its direction arrow now sits centred in the
  circle, like the other popup headers.
- Bell after a Home Assistant restart: open windows and doors showed “Open for 10 min” and appeared again
  under New although they had been open for hours and were already read. Casora now remembers when each
  door or window contact was opened and keeps that across restarts, so the duration stays right and a read
  entry stays read.
- Bell: two contacts with the same name (for example “Window” in the bedroom and in the utility room) both
  read “Window is open” under New. The room now comes first in every section, like “Bedroom Window is open”,
  also right after loading the page.
- Desktop: a swipe stack in the tile row (for example plants/aquariums) no longer slides down by its own
  height below the other tiles. The stack had collapsed to zero height since the 1.0.4 swipe fix and now
  sits flush with the row again.
- Bell: after a Home Assistant restart, locks, doors and people no longer show up as new entries ("Front door locked") just because they came back online.
- Desktop and tablet: the tile row stays in one row again. Since the phone tile sizes were carried over from
  Hemma, the room tiles on the desktop also carried “Size on phone: large”, and desktop and tablet read it
  as well (large tile layout, row split into two rows with gaps, tiles slipping out of view). The size now
  only counts on the phone dashboard; on the phone large tiles stay large.
- Swipe tile: at the end of the stack the tile row scrolls on again, and while paging through the stack
  the row stays put (tablet and desktop).
- Media: a player that was already paused no longer shows up again for 10 minutes after every Home Assistant
  restart or short dropout. Casora remembers when it was really paused (same title), so the hide timer counts
  from there.
- The overview's name now looks the same everywhere: a name you gave it (also “Home” in German) stays
  exactly as you typed it in the navigation, room title, phone bar, phone header and Studio. Only the
  name Casora set up itself follows the interface language.
- Updates popup: the gap below Available updates no longer disappears after opening.
- Doors & windows (Soft): a room with just one contact now also shows the device name with the room below
  it, like rooms with several contacts (“Front door” / “Hallway” instead of only “Hallway”).
- Climate popup: air quality readings get short names like temperature and humidity (“PM2.5”, “CO₂”)
  instead of the device name, and names with umlauts are no longer capitalized wrongly (“LuftqualitäTsmonitor”).
- Kitchen · Recipes: long recipe names in the meal plan week strip wrap onto two lines and end with “…”
  instead of being cut off mid-word.
- Phone: in a room, tiles that are on (a light, a running washer) move to the front again, as on the
  desktop. The rest keeps the order from the Studio.
- Phone: a room shows its windows, doors and locks as badges, as in the room header on the desktop.
  Existing phone layouts pick them up when the dashboard is next opened in the Studio.
- Renaming a room in the Studio now also renames it on the phone: header, room page, bottom bar, room
  badges and the air quality title. Phone layouts brought over from Hemma are no longer left out, and a
  room renamed earlier is brought up to date when the dashboard is next opened in the Studio.
- Phone: every badge now gives the same light tap feedback as the tiles (before, Security, Climate,
  People and Media did not). In Weich, the air quality symbol in the badge circle is as large as the others.
- Phone: a room renamed in the Studio (for example “Utility room” for the Home Assistant area “Laundry
  room”) no longer shows every scene on its room page, only the scenes of its area. The area now comes
  from the room's tiles instead of its name, a room renamed in the Studio remembers it, and a room whose
  area cannot be found shows no scenes rather than all of them. Works without saving the dashboard again.
- Phone: opening a room from the bottom bar sometimes showed the blurred Home photo instead of the room
  photo, with Home headings like “Favorites” showing through the tiles. The room background now always
  appears, also when the page rebuilds the room while switching.
- Phone after moving from Hemma: tiles that were large on the phone in Hemma (cameras, robot vacuum,
  appliances, car, eBike, plants, media, recipe, lock …) are large again. Dashboards moved with an earlier
  version get their sizes back once from the move backup when they are next opened in the Studio, with a
  short note; sizes you change yourself afterwards stay.
- Phone: when a room has the same tile twice, each one keeps its own settings (such as Size on phone) on
  saving, and tiles that only show under a condition stay in their place instead of moving to the front.

## 1.0.3 – 04.10.2026

### New
- **Plants say what they need:** one plain wording for tile, popup and notifications: “Doing well”,
  “Needs water”, “Too wet”, “Needs fertilizer”, “Over-fertilized”, “Needs more light”, “Too much sun”,
  “Too cold”, “Air too dry”, “Take a look”. If several readings are off, water comes first.
- **A new mark:** roof and rooms in Casora's warm tone with one window lit in honey, with a lighter
  version for Home Assistant in dark mode.
- If Casora was installed through HACS, updates appear only in HACS, so Casora is no longer listed twice
  under Settings → Updates.
- **Rename Favorites on the phone:** Studio → Home → Appearance → “Name on phone”. The section stays the
  favorites section under any name, it never turns into a room.
- **Washer and dryer:** the popup shows progress, finish time, program and phase, “Done, laundry inside”
  with an “Unloaded” button, recent runs and stats per program. Casora prefers the maker's integration
  (Home Connect, Miele, SmartThings, LG ThinQ and others), then WashData, then a smart plug.
- **Security in the room:** locks, alarm, contacts and cameras can show as their own badges
  (Studio → room → Badges → “Show individually”), colored green, orange or red by state.
- **Name your own cards** in the Studio tile list.
- **AI schedules per feature** under Settings → AI: Off, Automatic (previous time) or a custom weekday and
  time. New installations start with everything off; existing installations keep their previous behaviour.
  The AI update check runs once a day instead of every hour, or only when you tap the button.
- **Beta versions:** a new switch under Updates gets pre-releases early (off by default; with HACS, turn on
  betas in HACS).
- **Electricity price from the Energy dashboard:** device costs use the grid price from Home Assistant's
  Energy settings when no price is set in Casora, including a live price entity.
- **Active rows:** popups for lights, heating, ventilation, network, aquarium, windows and doors, locks,
  covers and room climate highlight what is on or needs attention.
- The recipe of the week can put its ingredients on a shopping list of your choice.
- **Moving from Hemma keeps your own work:** your own JS modules stay loaded, customized popups are
  recognized, “Mine” becomes its own tile type while the Casora tile keeps getting updates, and folders
  your automations write to stay in place.

### Improved
- The plant tile reads the cause straight from the plant, even without sensors set up in the tile.
- Casora checks for updates directly on GitHub. The update server, the Casora key and the
  “Update access” page are gone.
- New README, guide and website, and all screenshots in the Casora look.
- Setup assistant: “Set up automatically” uses Casora's warm tone instead of a bright blue.
- The Updates tile follows the Studio again: by default it only shows when there is something to update.
  On the phone it no longer appears at full height first and then collapses.

### Fixed
- Swipe tiles (e.g. plants) no longer cast a square shadow: the stack no longer clips the card shadow at a rectangular edge.
- Phone: tapping the security badge shows its sub badges again (locks, cameras, contacts), like climate and lights.
- Updates popup: brand logos in the rows get rounded corners like an app icon, so square logos look calm inside the circle.
- The top navigation shows the overview under the name you typed (e.g. Home), like the room title,
  instead of translating it.
- Room energy badge: rooms that earlier got just one device power sensor automatically now show the sum of all devices in the room once; a device total sensor counts alone, otherwise every channel counts (no double counting).
- Plant popup: the light row was marked orange although the plant integration doesn't rate light.
- No error message when Home Assistant restarts while the dashboard is open.
- A door with a lock sensor and a contact sensor is reported open only once.
- The air quality badge shows the same rating as its popup (CO₂ and particle sensors count), in
  matching color and symbol.
- The battery popup is only wide when it shows two columns.
- Changing the Home Assistant language no longer breaks tiles with a template error.
- Phone: no extra gap above the next section when nothing is playing, and hidden tiles no longer
  flash back after closing a filter.
- Weather popup: rain, wind and visibility use the decimal separator of your language.
- Rooms with only a window or door contact show the security badge again.
- Badge order matches Hemma: security, climate, lights, people, energy, scenes, media.
- The energy badge shows in every room that measures power, also at 0 W; switching it off stays off.
- The bell shows one dot, also with several notifications, and no longer reports fuel station sensors
  as open doors. Windows with the same name in different rooms are all reported.
- Phone: the room badge row appears on first open, badge circles sit evenly, the Studio works in
  landscape, “Update all” lines up with its heading.
- Swipe tile: at the end of the stack the row scrolls on, the dots can be tapped, vertical swipes scroll
  the page.
- Air purifier and fan show mode and speed as Home Assistant names them.
- Waste tile shows the next pickup when no duty is planned; aquarium devices count as running from 2 W.
- iPads no longer switch to the reduced effects mode.
- AI answers (coaches, camera, plants, aquarium, e-bike, update check, recipe) use the language of Home
  Assistant.
- Room energy badge: without a sensor for the whole room it shows the sum of all plugs and devices, and its
  popup lists each one.
- Phone: the light chip is back after temperature and humidity, chips have an even gap, the Media badge only
  appears while something is playing, and the home screen photo follows the one chosen in the Studio.
- Weich: scene buttons match the other tiles.
- Vacuum, 3D printer and underfloor heating find their entities through the official integrations, in every
  Home Assistant language. Without a printer name the popup shows the device name.
- Car doors, windows and locks no longer count as openings of the home.
- Windows and doors popup and plant popup are fully translated to English.
- The camera badge says Camera for one camera and Cameras for several.
- Tapping an "is open" notification for a window or door opens the Doors & windows popup instead of the locks popup.
- Updates popup: the two columns under More line up, also in Safari, and the AI check rows match the other rows.
- A running update shows "Updating" with a small spinner instead of almost invisible text.
- Integrations without a brand image show a neutral puzzle icon instead of "icon not available".
- The Updates tile shows a download arrow when updates are available and a restart arrow when a restart is pending.
- Climate popup: More sits below the readings.
- Player: the tip of the skip forward button is no longer cut off.

### Changed
- The e-bike tile works with the Bosch eBike integration (Bosch Smart System). The fields for a custom charger
  and live battery sensor are gone.
- Aquarium tile: pick the light profile, the schedule switch and the dosing pump buttons in the advanced
  fields. Older tiles with an entity prefix keep working.
- Waste settings: the "your turn" months, sensor and reminder sit under a collapsed "Advanced" section.

Several of these fixes and the phone favorites name were taken over from Hemma 2.2.0 (MIT).

## 1.0.1 – 02.10.2026

### Improved
- **Setup:** The preview images for look and effects now show the current Casora design.
- **Choosing a font:** Every font shows a large specimen with sample lines, so the difference
  is clear at a glance.
- **Inter is Casora's font,** also in the Casora look. Plus Jakarta Sans is removed; if you had
  picked it, you get Inter.
- Notifications: The first entry no longer sticks to the top edge when everything is read.
- Checkmarks and success messages in the assistant use Casora green instead of a harsh green.
- Vehicle: Derived helpers (for example a monthly counter) are no longer mistaken for the real
  odometer.
- Status lines never break right before a “·” anymore, and the space before the “·” in sublines is back.
- **Polish after a complete review** of Studio and dashboard in light and dark, on desktop, tablet and phone:
  consistent column spacing in popups, “More” in two columns for network, energy, updates, washer, dryer
  and robot vacuum too, full size climate icons, clearly visible Assist suggestions, camera buttons with
  room to breathe, Studio colors matching the Casora look, cut off selection fields end with “…”, and the
  room menu in the sidebar has icons.
- Energy without a power sensor shows today's value as the main line.
- **Moving from Hemma feels like an update:** Rooms, tiles and badges come along one to one. The new dashboard
  is called “My Home”. Switches, aquariums and doorbells become Studio tiles, the overview's weather is added
  to rooms without their own weather, and the lighting badge appears even with a single light group. A YAML
  dashboard that can't be read is shown with a note instead of being skipped silently.
- **Removing Hemma:** After the restart, Casora checks that everything is gone and confirms it in the Studio.
- **Batteries:** Charging devices are highlighted like active tiles, with the room as a subline. Low batteries
  show an orange or red icon, and the section is called “Low battery” (which also fits built in batteries).
- **Camera:** No separate privacy logic anymore. A camera that is switched off is simply off, the same for
  every integration. The name on the still image is readable in light looks too.
- **Device missing:** If a tile's device no longer exists, the tile shows “Device missing” instead of “Off”,
  and the popup points to the Studio. The tile list in the Studio marks these tiles as well.
- **Time travel:** Restore and “Back to now” stay pinned to the bottom, and the summary only lists real changes.
- **Calendar:** The ring shows today's date, calendar colors match the look, and tapping the icon opens the
  calendar.
- **Studio:** Tile list and room view use sublines instead of a crowded right column, the device assistant's
  selection fields match the Studio style, the first field in the tile editor can be removed too, and every
  dashboard can be saved.
- Climate sub badges with full size icons, room chips in the lighting popup fade out softly, and the setup
  shows preview images in your language.
- Aquarium doctor and bike check run through Casora itself and no longer need scripts of their own.


## 1.0.0 – 02.10.2026

### New
- **New Casora look:** warm linen and sand, large corners, soft shadows, in light and dark.
  It is the new default. The previous looks stay available as “Hemma (Legacy)” and
  “Hemma Glass (Legacy)” and look exactly as before.
- **Popups rebuilt:** ring, title and a status line at the top, controls on the left, devices
  on the right. Things you rarely need sit in the collapsed “More” area. It spans both columns
  and spreads evenly over two columns when opened.
- **Vehicle for any integration:** The car tile now recognizes cars by their values instead of
  a specific integration, for example VW, Škoda, Tesla or BMW, including EVs with battery level.
  Several cars are possible.
- **Recipe popup:** meal plan as a week strip, idea of the week as a banner, shopping list in
  two columns.
- **Scenes popup** with scene chips like the lighting popup.
- **Custom font:** Plus Jakarta Sans is included. Your own fonts (for example Gilroy) can be
  uploaded in the Studio under “Look & Controls → Text”.
- **Studio in light and dark,** matching Home Assistant, with consistent icon colors and action
  buttons in the accent tone like the dashboard.

### Improved
- One color system for icons in badges, menus and the Studio.
- Media: volume, progress and ring in pink red, Apple Music in its own red. The ring is gray
  while nothing is playing.
- Cameras: technical duplicate streams hidden, an “All cameras” arrow, age shown as “… min ago”.
- Badges with a colored icon circle, tile switches and type tuned to match. A badge row that is
  too long fades out softly on tablet and desktop.
- Waste and heating: the headings of both columns line up.
- The overview's name stays exactly as you type it, including “Home” in German, on desktop and
  phone.
- A fresh Casora always greets you with “Welcome to Casora”.
- Moving from Hemma: Hemma's helper values are carried over, and “Remove Hemma” cleans up thoroughly.

### Fixed
- 3D printer: The tile turns red on “Failed”, like the popup.
- Media popup: The room line under the title was cut off at the top (umlauts).
- Studio: Clicking a room from Settings, Updates or Time travel didn't take you back to the room.
- Heating coach: “Evaluate again” depended on a wrong condition.
- Aquarium light opened an empty popup.
- Alarm: After disarming, it couldn't be armed again without reopening.
- Descenders in the tile status were cut off.

### Removed
- Old, unused popups (old contact, aquarium overview, aquarium light, old robot vacuum, old
  dishwasher). Existing tiles redirect to their successors.


## 0.5.1 – 30.09.2026

### New
- **Welcome and start page:** New users first see what Casora is, then
  “How do you want to start?” with Set up, New dashboard, From Hemma or YAML import.
  The assistant no longer starts on its own. The start page is always reachable through
  “Start page …”.
- **Settings in the Studio:** a “Casora, for all dashboards” area in the sidebar with
  Home & devices, Bell & notices, New dashboards, AI, Outdoor values & electricity price,
  Ventilation and Update access. These are the same options as under Integrations, plus the
  previous home settings.
- **Updates with a Casora key:** Casora can get updates from its own update server;
  instead of a GitHub token, a personal key that can be revoked is enough.
  An existing token keeps working for now.

### Improved
- **“Rewind”** (German “Zeitreise”) instead of “Versions”, so it isn't confused with
  updates.
- **Badge rows scroll sideways** when they are too wide: on desktop with the mouse wheel
  and by dragging, on the phone by swiping. The scenes badge also expands in the preview.
- Long room names in the sidebar end with “…”; states like “Jammed” or
  “Unavailable” appear in German; numbers use a decimal comma everywhere.
- Room climate and solar tip no longer land on “Home” on their own, only through
  “Add tile”.
- **All scenes** in the scenes badge instead of at most ten; the row scrolls.
- **English interface** reworked (consistent terms, missing translations added).
- Release notes in Home Assistant's update dialog are readable; the note about missing
  update access appears only once.

### Fixed
- Studio preview: the navigation bar stuck out over the edge.
- Start page: “Cancel” in the settings didn't lead back.
- Phone: sub badges (lighting, energy, media) were partly out of reach.
- Phone: with many rooms, rooms in the “Rooms” menu seemed to be missing. The list
  now shows that it scrolls and jumps to the open room.
- After an update without a restart, the Studio stayed empty (takes effect from the next update).

### Quality
- A fixed check now runs before every release: syntax, unit tests, end-to-end tests,
  regression tests for every reported bug and an automatic walk through Studio and
  dashboards on desktop, tablet and phone, also with a stress house
  (many rooms, scenes, long names).

## 0.5.0 – 30.09.2026

### New
- **Updates in the Studio:** its own area “Casora → Updates” in the sidebar. All
  versions with their changes to expand, “Install” with progress and a
  restart notice, “Check for updates”. With update access from GitHub, otherwise from the
  bundled CHANGELOG.
- **Card updates:** fixes for single cards and popups come as small packages of their own
  (`karten-…`), without a restart, checked by checksum and minimum version, and
  automatic if you like. Cards you customized yourself stay untouched.
- **Templates stay current:** after an update, Casora brings all dashboards to the new
  templates at startup. Only unchanged ones, and a version is saved first.
- **Draft:** unsaved changes survive a reload; “Done” asks first.
- **Popup settings in every tile** with a popup: title and fields right in the
  tile editor, with a live preview.
- **“Add tile” with search** and “Fits <room>”; when the match is unclear, Casora
  asks.
- **Moving recognizes renamed Hemma dashboards** (different template prefix).

### Improved
- **Moving:** AI no longer preselected, price on the button, name field, hide the old
  dashboard (YAML: a note), comparison with an AI column, first version right after the move.
- **Phone:** takes over renaming, moving and deleting rooms, the same
  home badges as on desktop and the tile order from the Studio. Faster first
  load (bundled scripts, cache), no unfiltered intermediate state anymore.
- **“Zuhause”** is the name of the overview room in German, “Home” in English.
- Selection fields with names, search and matching devices first; glass design in the preview
  and undoable; tile row on desktop with mouse wheel and dragging.
- Sensors are checked for plausibility (weather, updates, thermostat, energy,
  batteries); German numbers and dates in popups and charts.

### Fixed
- Security showed “Secured” although a door was unlocked; climate, car, e-bike,
  room climate, recipe and light popups were partly empty; network “Offline” despite a connection.
- Popups on iPhone were see-through; the scenes menu on the phone showed all scenes of the house.
- The room template was never updated on newly created dashboards.
- First letter swallowed when renaming; room icon changed when renaming.

## 0.4.0 – 29.09.2026

### New
- **Updates without HACS:** with a read-only GitHub token in the Casora options
  (“Update access”), new versions appear under Settings → Updates. “Install”
  backs up the running version to `casora_sicherungen/` and tells you when a restart
  is needed.
- **New setup assistant:** pick a look (Casora Standard or Casora Glass),
  effects for weaker devices, rooms as photos, “How do you want to start?” with a live preview
  of the Hemma dashboard, a finish page with desktop and phone preview and “Use as
  default dashboard”. Pages glide into each other.
- **Rooms fill themselves (standard room):** “Start fresh” puts devices straight into
  their rooms, sorted (lights → heating → air → covers → media → devices). From two
  lights, covers or locks they are combined into one tile, status LEDs are left out,
  favorites go to Home. Preview with deselect; the rules are under “Personal → Standard room”.
- **AI (optional, your own API key):** when moving, carry your own tile customizations over
  to Casora's version (per tile type “Mine | Casora | ✦ AI”, “All with AI”, preview through
  “View”), and during setup assign devices without a room and name tiles. Casora picks
  the right AI itself (Sonnet before Opus), estimates the cost first and can create its own
  “Casora AI” with a strong model if the existing one is too weak.
- **Room photos for 31 room types**, picked by room name when there are no photos of your own.
- **Moving assistant Hemma → Casora:** the Studio finds Hemma 1 and Hemma 2 dashboards
  itself (at first start and in the menu “Move from Hemma …”), shows rooms, tiles and
  custom cards, backs up the original (`casora_sicherungen/`) and creates a new
  Casora dashboard with a phone layout next to it. Tiles you customized are recognized by
  the fingerprints of all Hemma original templates; for each tile type you choose “Keep
  mine” or “Take Casora's” instead of losing them silently.
- **Studio → “Personal …”:** waste (bins, duty months, calendar, reminder),
  calendars with colors, bell (zone wording, mailbox, battery exceptions,
  combined contacts, device care), hidden scenes, door and window groups,
  Now Playing icons and volume, night mode switch and e-bike, stored in
  the integration instead of a file. An existing `einstellungen.js` is taken over the
  first time you open it.
- **Ventilation by push:** pick recipients (notify services) and optionally people in the
  Casora options. “Ventilate now” from 7 to 22 only when someone is home, “Close
  windows” from 7 to 23, both only after 10 min; CO₂ from 2500 ppm right away as a critical
  notice. Without recipients there are no push notices.
- **Network popup finds devices itself:** routers, access points, switches, Wi‑Fi networks and
  latency, independent of the maker (UniFi, FRITZ!Box, TP-Link, ASUS, Netgear, MikroTik, OpenWrt …).
  Your own lists in the dashboard still take precedence.

### Improved
- Conditional tiles show the name, icon and fields of the tile inside them in the Studio, and their
  condition in words; conditional collection cards (automatic, carousel) are named.
- Old Hemma dashboards also look right under the Casora theme (theme bridge
  `--hemma-*` → `--casora-*`).
- Inter font as in the Hemma original; header at the same height as in Hemma.
- Phone preview with a real notch: wallpaper up to the top, navbar in its place.
- Studio: selection texts and placeholders fully in German.
- No fixed entities in the code anymore: doors and windows, outdoor sensors, backup, Cookidoo,
  e-bike and scenes are detected or set in “Personal”.
- English complete: popup titles, live updated values and texts inserted later
  are translated too; about 560 more texts and patterns.
- Casora's own sensors (ventilation, solar tip, AI) are named in Home Assistant's language.
- Scene chips: “last activated” and more room for chips sized to their content.
- Screenshots for README and website from a neutral, English demo house.

### Fixed
- New empty dashboards got no navbar on the phone.
- The light tile didn't count a list of lights without an HA group (“2 On”).
- The sidebar stayed hidden after the dashboard preview.
- “Move to Casora” clicked twice created two dashboards.
- The template package contained fixed network entities of a sample house; the
  build now checks nested lists too.

## 0.3.0 – 27.09.2026

### New
- **Sets itself up:** the integration creates helpers, scripts and the Casora theme
  at startup (the service `casora.einrichten` repeats it). `packages/casora_helpers.yaml`
  and `themes/casora/` are gone; the theme is switched on with the first dashboard.
- **Room climate and solar tip** without fixed entities: `sensor.casora_lueften`,
  `binary_sensor.casora_lueften_hinweis`, `binary_sensor.casora_solar_tipp`.
- **Multilingual tiles and popups:** texts follow Home Assistant's language
  (German, English).
- **“Welcome” / “New in Casora”** in the Studio, once per version.
- Now Playing: Netflix and DAZN logo when the player provides no image.

### Improved
- The Studio greets new users even when HA's own “Map” dashboard exists.
- New dashboards: HA header off (also without kiosk-mode), room addresses with
  umlauts, sensible room preselection, clock in HA's time format, “Add devices” as the
  next step; the device assistant saves by itself.
- Import: the phone layout gets the tiles right away.
- Desktop: glass pill centered next to the sidebar, the clock never below it.
- Cameras tile without a selection shows all cameras; camera popup with a still image for
  cameras without a stream; camera tile on the phone in the normal tile grid.

### Fixed
- Phone/desktop redirect caused many console errors (“reading 'config'”).
- Tapping a room on the phone: error message because of a missing filter option.
- The vacuum icon called the service `vacuum.turn_off`, which no longer exists.
- Aquarium tile without a state; 3D printer icon dark while printing.
- Default background image and room images on new installations (404).

### Removed
- Plex (tile, popups, badge, Now Playing sources, sensor, `swipe-card-patch.js`).

## 0.2.0 – 26.09.2026

### New
- Its own name throughout: templates, cards, CSS variables, scripts, theme and
  helpers are called “casora…”. The service `casora.umstellen` converts existing dashboards
  (with a backup); Hemma dashboards are translated on import.
- AI in the integration: energy, heating and ventilation coach, camera and
  plant AI, update check, recipe of the week, with options (AI, web AI,
  outdoor sensors, electricity price, notices).
- Devices are found automatically: 3D printer, washer/dryer, dishwasher,
  robot vacuum, underfloor heating, solar storage, car, waste, calendar.
- Casora Studio: Casora tiles with icon and fields, “Automatic: …” placeholders,
  “Complete with AI”, device assistant, import assistant for Hemma 1.
- Your own settings in `/config/www/casora/einstellungen.js`.
- Icons, weather and room images come from the integration (`/casora_assets`).

### Transition
- `casora-kompat.js` keeps old element and window names available for dashboards that
  haven't been converted; the theme “Hemma” is an alias of “Casora”.
