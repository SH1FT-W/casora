"""Dashboard-wide Studio settings for the AI tools (studio_ai.py). Built by tools/build-studio-schema.mjs from
casora-panel.js - do not edit by hand."""

import json

FIELDS: list[dict] = json.loads(r"""
[
 {
  "key": "animate_rooms",
  "label": "Animate room changes",
  "section": "General",
  "where": "Tapping & tablet › Animate room changes",
  "hint": "Photo, title and tiles move when you change rooms. Off: the room is there at once.",
  "type": "bool",
  "default": true
 },
 {
  "key": "assist_popups",
  "label": "Assist shows the matching popup",
  "section": "General",
  "where": "Look & feel › Top bar and badges",
  "hint": "Asking Assist for a room's climate, the lights, a camera, the weather or a device's energy also opens that window here. Off on every dashboard: Assist no longer knows Casora's questions either.",
  "type": "bool",
  "default": true
 },
 {
  "key": "badge_tap",
  "label": "Tap on badges",
  "section": "General",
  "where": "Tapping & tablet › Hold and sort tiles",
  "hint": "What tapping the Lighting badge and its lamps does. Holding does the other. With several lamps, the badge shows them.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Open popup"
   },
   {
    "value": "toggle",
    "label": "Switch the light"
   }
  ]
 },
 {
  "key": "badges_wrap",
  "label": "Wrap badges onto more lines",
  "section": "General",
  "where": "Look & feel › Top bar and badges",
  "hint": "Badges that do not fit continue on the next line instead of scrolling sideways. Desktop, tablet and phone.",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_hide_dialog_attributes",
  "label": "Show attributes",
  "section": "General",
  "where": "Tapping & tablet › Home Assistant detail windows",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_hide_dialog_breadcrumb",
  "label": "Show breadcrumbs",
  "section": "General",
  "where": "Tapping & tablet › Home Assistant detail windows",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_hide_dialog_history",
  "label": "Show history button",
  "section": "General",
  "where": "Tapping & tablet › Home Assistant detail windows",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_hide_dialog_light_actions",
  "label": "Show light actions",
  "section": "General",
  "where": "Tapping & tablet › Home Assistant detail windows",
  "type": "bool",
  "default": true
 },
 {
  "key": "casora_hide_dialog_logbook",
  "label": "Show logbook",
  "section": "General",
  "where": "Tapping & tablet › Home Assistant detail windows",
  "type": "bool",
  "default": true
 },
 {
  "key": "casora_hide_header",
  "label": "Show the HA header",
  "section": "General",
  "where": "Look & feel › Top bar and badges",
  "type": "bool",
  "default": true
 },
 {
  "key": "casora_idle_close",
  "label": "Close popups when idle",
  "section": "General",
  "where": "Tapping & tablet › Wall tablet",
  "hint": "Only on tablets. Closes an open popup after a while without use. With “Return to Home when idle” on too, it then goes back to Home.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Off"
   },
   {
    "value": "1",
    "label": "After 1 minute"
   },
   {
    "value": "2",
    "label": "After 2 minutes"
   },
   {
    "value": "5",
    "label": "After 5 minutes"
   },
   {
    "value": "10",
    "label": "After 10 minutes"
   }
  ]
 },
 {
  "key": "casora_idle_home",
  "label": "Return to Home when idle",
  "section": "General",
  "where": "Tapping & tablet › Wall tablet",
  "hint": "Only on tablets. Goes back to Home after a while without use. Waits while a popup is open.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Off"
   },
   {
    "value": "1",
    "label": "After 1 minute"
   },
   {
    "value": "2",
    "label": "After 2 minutes"
   },
   {
    "value": "5",
    "label": "After 5 minutes"
   },
   {
    "value": "10",
    "label": "After 10 minutes"
   }
  ]
 },
 {
  "key": "casora_screensaver",
  "label": "Start the screensaver",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "Tablets only. After this time without a touch the screensaver covers the dashboard. A touch brings it back.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Off"
   },
   {
    "value": "1",
    "label": "After 1 minute"
   },
   {
    "value": "2",
    "label": "After 2 minutes"
   },
   {
    "value": "5",
    "label": "After 5 minutes"
   },
   {
    "value": "10",
    "label": "After 10 minutes"
   },
   {
    "value": "15",
    "label": "After 15 minutes"
   },
   {
    "value": "30",
    "label": "After 30 minutes"
   }
  ]
 },
 {
  "key": "casora_screensaver_calendar_range",
  "label": "Calendar shows",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "Two weeks shows this week and the next, with the time of every appointment.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Month"
   },
   {
    "value": "2w",
    "label": "Two weeks"
   }
  ]
 },
 {
  "key": "casora_screensaver_calendars",
  "label": "Screensaver calendars",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "type": "text"
 },
 {
  "key": "casora_screensaver_cameras",
  "label": "Screensaver cameras",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "type": "text"
 },
 {
  "key": "casora_screensaver_clock",
  "label": "Clock shows",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "The Clock screensaver shows a clock face with a sweeping second hand, or the time in large digits.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Clock face"
   },
   {
    "value": "digital",
    "label": "Digits"
   }
  ]
 },
 {
  "key": "casora_screensaver_kind",
  "label": "Screensaver",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "One after the other"
   },
   {
    "value": "himmel",
    "label": "Sky"
   },
   {
    "value": "land",
    "label": "Landscapes"
   },
   {
    "value": "fotos",
    "label": "Photos"
   },
   {
    "value": "wort",
    "label": "Word clock"
   },
   {
    "value": "uhr",
    "label": "Clock"
   },
   {
    "value": "wetter",
    "label": "Weather"
   },
   {
    "value": "linie",
    "label": "Day line"
   },
   {
    "value": "woche",
    "label": "Week"
   },
   {
    "value": "musik",
    "label": "Music"
   },
   {
    "value": "energie",
    "label": "Energy flow"
   },
   {
    "value": "ruhe",
    "label": "House at rest"
   },
   {
    "value": "kameras",
    "label": "Cameras"
   },
   {
    "value": "kalender",
    "label": "Calendar"
   }
  ]
 },
 {
  "key": "casora_screensaver_mix",
  "label": "Screensavers that alternate",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "type": "text"
 },
 {
  "key": "casora_screensaver_near",
  "label": "Wake when someone comes close",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "This sensor shows the dashboard, for example the camera motion sensor of the Home Assistant app on the tablet.",
  "type": "entity",
  "domains": [
   "binary_sensor"
  ],
  "empty": "Only by touch"
 },
 {
  "key": "casora_screensaver_photos",
  "label": "Screensaver photos",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "type": "text"
 },
 {
  "key": "casora_screensaver_presence",
  "label": "When someone is in the room",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "Show the screensaver: while someone is in the room, the screensaver stays until a touch. When nobody is in the room, the display goes dark. Fully Kiosk turns the screen off, an iPad only shows black.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Show the dashboard"
   },
   {
    "value": "saver",
    "label": "Show the screensaver"
   }
  ]
 },
 {
  "key": "casora_screensaver_tint",
  "label": "Cover color",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "While music plays, the calm screensavers take on a soft tint in the main color of the cover.",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_screensaver_wake",
  "label": "Wake on",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "Tablets only. When this sensor sees someone, the screensaver ends and Home shows. At night only a dimmed clock appears.",
  "type": "entity",
  "domains": [
   "binary_sensor"
  ],
  "device_classes": [
   "motion",
   "occupancy",
   "presence"
  ],
  "empty": "Off"
 },
 {
  "key": "casora_screensaver_wake_except",
  "label": "Not when",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "While this player plays or this switch is on, the sensor does not wake the tablet, for example during a film. A touch still wakes it.",
  "type": "entity",
  "domains": [
   "media_player",
   "input_boolean",
   "switch"
  ],
  "empty": "Always wake"
 },
 {
  "key": "casora_screensaver_wake_screen",
  "label": "Turn the screen on",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "With Fully Kiosk Browser: also switches the tablet's screen on. At night only dimmed, or not at all.",
  "type": "bool",
  "default": true
 },
 {
  "key": "casora_screensaver_wander",
  "label": "Burn-in protection",
  "section": "General",
  "where": "Screensaver › Screensaver",
  "hint": "Moves the screensaver a few pixels every now and then, so nothing burns into the display. An LCD does not need it.",
  "type": "bool",
  "default": true
 },
 {
  "key": "casora_tablet_battery",
  "label": "Show the tablet's battery",
  "section": "General",
  "where": "Tapping & tablet › Wall tablet",
  "hint": "Only on tablets. A small battery at the top right; when it runs low, the bell on this tablet says so.",
  "type": "bool",
  "default": false
 },
 {
  "key": "casora_tablet_battery_entity",
  "label": "Battery sensor",
  "section": "General",
  "where": "Tapping & tablet › Wall tablet",
  "hint": "Empty: Fully Kiosk Browser finds the battery itself. With several tablets in Fully Kiosk, pick this tablet's battery.",
  "type": "entity",
  "domains": [
   "sensor"
  ],
  "device_classes": [
   "battery"
  ],
  "empty": "Automatic"
 },
 {
  "key": "date_size",
  "label": "Date size",
  "section": "Time",
  "where": "Look & feel › Clock",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Normal"
   },
   {
    "value": "large",
    "label": "Large"
   }
  ]
 },
 {
  "key": "font",
  "label": "Font",
  "section": "General",
  "where": "Look & feel › Font",
  "hint": "System uses SF Pro on Apple devices.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Default (theme)"
   },
   {
    "value": "inter",
    "label": "Inter"
   },
   {
    "value": "hanken",
    "label": "Hanken Grotesk"
   },
   {
    "value": "system",
    "label": "System font"
   },
   {
    "value": "custom",
    "label": "Own font"
   }
  ]
 },
 {
  "key": "font_family",
  "label": "Font name",
  "section": "General",
  "where": "Look & feel › Font",
  "hint": "Upload the font files (.woff2, .ttf, .otf) – one per weight. Fonts you bought may not ship with Casora, so you add them yourself.",
  "type": "text",
  "empty": "Gilroy"
 },
 {
  "key": "hold_mode",
  "label": "Hold on tiles",
  "section": "General",
  "where": "Tapping & tablet › Hold and sort tiles",
  "hint": "What holding a tile does. A single tile can do something else – set it on the tile under Visibility, ask first & hold.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Quick menu"
   },
   {
    "value": "popup",
    "label": "Open popup"
   },
   {
    "value": "ha",
    "label": "Home Assistant dialog"
   }
  ]
 },
 {
  "key": "hold_timers",
  "label": "Timer lengths",
  "section": "General",
  "where": "Tapping & tablet › Hold and sort tiles",
  "hint": "Up to four lengths for the timer in the quick menu, separated by commas. Minutes as a number, hours with h, for example 30, 1h, 4h, 8h.",
  "type": "text",
  "empty": "15, 30, 1h, 2h"
 },
 {
  "key": "laundry_inside",
  "label": "Laundry still inside",
  "section": "General",
  "where": "Tapping & tablet › Washer and dryer",
  "hint": "After a cycle the washer or dryer tile reminds you that laundry is still inside, until you press Unloaded. Here it can also go away on its own, or never show.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Until unloaded"
   },
   {
    "value": "2h",
    "label": "Hide after 2 hours"
   },
   {
    "value": "4h",
    "label": "Hide after 4 hours"
   },
   {
    "value": "8h",
    "label": "Hide after 8 hours"
   },
   {
    "value": "off",
    "label": "Never show"
   }
  ]
 },
 {
  "key": "nav_names",
  "label": "Show names",
  "section": "General",
  "where": "Look & feel › Room bar",
  "hint": "Without the text, one more room fits in the bar.",
  "type": "select",
  "options": [
   {
    "value": "all",
    "label": "All"
   },
   {
    "value": "",
    "label": "Home page as icon"
   }
  ]
 },
 {
  "key": "notification_appliances",
  "label": "Appliances to watch",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "Washing machine, dryer, printer …: the bell says “… finished” when the state goes from running (on, running, washing …) to off, idle or finished. Other sensors, such as a temperature, never send a message here.",
  "type": "entities",
  "domains": [
   "sensor",
   "binary_sensor",
   "switch",
   "vacuum"
  ]
 },
 {
  "key": "notification_battery_hold_minutes",
  "label": "Low battery hold (minutes)",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "text",
  "empty": "30"
 },
 {
  "key": "notification_battery_threshold",
  "label": "Low battery below (%)",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "text",
  "empty": "20"
 },
 {
  "key": "notification_co2_ppm",
  "label": "Carbon dioxide warning (ppm)",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "text",
  "empty": "1800"
 },
 {
  "key": "notification_hidden_shared",
  "label": "Removed for all users",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "A message removed from the bell is gone for everyone. Off: only on your own devices.",
  "type": "bool",
  "default": false
 },
 {
  "key": "notification_hide_own",
  "label": "Hide my own arrivals and departures",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "For people linked to a Home Assistant user: you see the others come and go, not yourself.",
  "type": "bool",
  "default": false
 },
 {
  "key": "notification_open_minutes",
  "label": "Door left open (minutes)",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "text",
  "empty": "10"
 },
 {
  "key": "notify_air",
  "label": "High carbon dioxide",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_alarm",
  "label": "Alarm",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_appliances",
  "label": "Appliances",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_battery",
  "label": "Low battery",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_doorbell",
  "label": "Doorbell",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_doorbell_front",
  "label": "Bring the doorbell to the front",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "When it rings, this dashboard wakes from the screensaver and shows the doorbell's camera large. Without a touch it closes again after a minute and a half.",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_doors",
  "label": "Doors",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_ha",
  "label": "Home Assistant notifications",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "Messages your automations and scripts create in Home Assistant, and Home Assistant's own notices. Swiping one away in the bell dismisses it in Home Assistant too.",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_locks",
  "label": "Locks",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_people",
  "label": "People",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_plants",
  "label": "Plants",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_pulse",
  "label": "Pulse",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_repairs",
  "label": "Home Assistant repairs",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "Repairs Home Assistant lists under Settings, such as a security alert or a device that needs attention. Critical ones and errors are highlighted; tapping one opens the repairs in Home Assistant. A repair you fix or ignore there leaves the bell. Only administrators see them.",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_restart",
  "label": "Restart pending",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_safety",
  "label": "Leaks, smoke and CO",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_timer_sound",
  "label": "Kitchen timer: signal tone",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "hint": "When a timer runs out, this dashboard plays a short tone, wakes from the screensaver and shows the timer. Browsers only play sound once someone has touched the page; a wall tablet in kiosk mode usually plays it right away.",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_updates",
  "label": "Updates",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "notify_vacuum",
  "label": "Vacuum",
  "section": "Notifications",
  "where": "Bell & messages › Bell on this dashboard",
  "type": "bool",
  "default": true
 },
 {
  "key": "performance",
  "label": "Performance mode",
  "section": "General",
  "where": "Tapping & tablet › Speed",
  "hint": "Solid panels instead of blurred glass, so the dashboard draws faster. Automatic turns it on for slower devices.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Off"
   },
   {
    "value": "auto",
    "label": "Automatic"
   },
   {
    "value": "on",
    "label": "On"
   }
  ]
 },
 {
  "key": "phone_home_rooms",
  "label": "Rooms instead of favorites",
  "section": "General",
  "where": "Phone › Dashboard on the phone",
  "hint": "Home on the phone shows every room with its tiles, in the order of the room menu. Tap a room's name to open it.",
  "type": "bool",
  "default": false
 },
 {
  "key": "photo_weather",
  "label": "Weather effects on the dashboard",
  "section": "General",
  "where": "Look & feel › Weather effects on the dashboard",
  "hint": "Rain, snow and wind from the weather show lightly over the room photo. Clear weather shows nothing. Each room can go its own way under Appearance.",
  "type": "select",
  "options": [
   {
    "value": "off",
    "label": "Off"
   },
   {
    "value": "home",
    "label": "Home only"
   },
   {
    "value": "",
    "label": "Everywhere"
   }
  ]
 },
 {
  "key": "room_groups",
  "label": "Group rooms by category on the phone",
  "section": "General",
  "where": "Phone › Dashboard on the phone",
  "hint": "Like Apple's Home app: Light, Climate, Security … each with a small heading, in rooms with at least four tiles of two or more kinds. Off shows all devices under one heading.",
  "type": "bool",
  "default": false
 },
 {
  "key": "room_photo_blur",
  "label": "Room photo on the phone",
  "section": "General",
  "where": "Phone › Dashboard on the phone",
  "hint": "How soft the room photo behind an open room looks. Sharp shows the room clearly.",
  "type": "range",
  "min": 0,
  "max": 40,
  "step": 1,
  "default": 28
 },
 {
  "key": "scenes_title",
  "label": "Name on the badge",
  "section": "Scenes",
  "where": "Home & devices › Scenes",
  "type": "text",
  "empty": "Scenes"
 },
 {
  "key": "show_assist",
  "label": "Show Assist button",
  "section": "General",
  "where": "Look & feel › Top bar and badges",
  "type": "bool",
  "default": true
 },
 {
  "key": "show_date",
  "label": "Show date",
  "section": "Time",
  "where": "Look & feel › Clock",
  "hint": "Weekday and date in small type under the time.",
  "type": "bool",
  "default": false
 },
 {
  "key": "show_room_bar",
  "label": "Show room bar",
  "section": "General",
  "where": "Look & feel › Room bar",
  "hint": "Off for a tablet that belongs to one room. Swiping between rooms still works when it is switched on.",
  "type": "bool",
  "default": true
 },
 {
  "key": "show_search",
  "label": "Show search",
  "section": "General",
  "where": "Phone › Dashboard on the phone",
  "hint": "Pull down at the top of the phone's Home to show a search field: rooms, devices and scenes. On a computer, Cmd+K or Ctrl+K opens the same search.",
  "type": "bool",
  "default": true
 },
 {
  "key": "show_time",
  "label": "Show clock",
  "section": "Time",
  "where": "Look & feel › Clock",
  "hint": "For desktop and tablet – the phone layout has no clock.",
  "type": "bool",
  "default": true
 },
 {
  "key": "start_minimized",
  "label": "Start minimized",
  "section": "Now Playing",
  "type": "bool",
  "default": false
 },
 {
  "key": "swipe_rooms",
  "label": "Swipe between rooms",
  "section": "General",
  "where": "Tapping & tablet › Swipe between rooms",
  "hint": "On a phone or tablet, swipe left or right on Home or an open room to get to the next or previous room, in the order of the room menu.",
  "type": "bool",
  "default": false
 },
 {
  "key": "text_size_control",
  "label": "Text size control on the dashboard",
  "section": "General",
  "where": "Tapping & tablet › Speed",
  "type": "bool",
  "default": false
 },
 {
  "key": "tile_info",
  "label": "Details on running tiles",
  "section": "General",
  "where": "Tapping & tablet › Details on running tiles",
  "hint": "Program, time left and end while the washer, dryer or dishwasher runs. A single tile can differ: open it and choose there.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Taking turns in one line"
   },
   {
    "value": "lines",
    "label": "Several lines"
   },
   {
    "value": "one",
    "label": "Only the state"
   }
  ]
 },
 {
  "key": "tile_sort",
  "label": "Sort tiles",
  "section": "General",
  "where": "Tapping & tablet › Hold and sort tiles",
  "hint": "When active tiles move to the front while a page is open: after half a minute without use, only when it opens, or right away.",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Right away"
   },
   {
    "value": "calm",
    "label": "After a short pause"
   },
   {
    "value": "open",
    "label": "Only when opening"
   }
  ]
 },
 {
  "key": "time_entity",
  "label": "Time sensor",
  "section": "Time",
  "where": "Look & feel › Clock",
  "hint": "Only needed if the clock should follow another sensor that shows a time. Empty: automatic.",
  "type": "entity",
  "domains": [
   "sensor"
  ],
  "empty": "Automatic"
 },
 {
  "key": "time_size",
  "label": "Clock size",
  "section": "Time",
  "where": "Look & feel › Clock",
  "type": "select",
  "options": [
   {
    "value": "",
    "label": "Normal"
   },
   {
    "value": "large",
    "label": "Large"
   }
  ]
 },
 {
  "key": "time_suffix",
  "label": "Text after the time",
  "section": "Time",
  "where": "Look & feel › Clock",
  "hint": "Shown right after the time, for example “h”.",
  "type": "text"
 },
 {
  "key": "use_12h",
  "label": "12-hour clock",
  "section": "Time",
  "where": "Look & feel › Clock",
  "type": "bool",
  "default": false
 },
 {
  "key": "weather_details",
  "label": "Show details",
  "section": "Weather",
  "where": "Weather, power & fuel › Weather",
  "hint": "Condition, high/low and rain next to the temperature on desktop and tablet.",
  "type": "bool",
  "default": true
 },
 {
  "key": "weather_entity",
  "label": "Source",
  "section": "Weather",
  "where": "Weather, power & fuel › Weather",
  "type": "entity",
  "domains": [
   "weather"
  ]
 },
 {
  "key": "weather_feels_sensor",
  "label": "Felt temperature sensor",
  "section": "Weather",
  "where": "Weather, power & fuel › Weather",
  "type": "entity",
  "domains": [
   "sensor"
  ],
  "device_classes": [
   "temperature"
  ],
  "empty": "Automatic: from the source"
 },
 {
  "key": "weather_temp_sensor",
  "label": "Temperature override",
  "section": "Weather",
  "where": "Weather, power & fuel › Weather",
  "type": "entity",
  "domains": [
   "sensor"
  ],
  "device_classes": [
   "temperature"
  ],
  "empty": "Automatic: from the source"
 }
]
""")
