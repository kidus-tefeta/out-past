# Out Past

Out Past is a calm, white focus and **time management** app for **macOS and
Windows**. It brings your Google Calendar together, shows how much of your day
you actually used versus wasted, and helps you plan each day and work toward a
mission.

Free and open source. Built with Electron + React + Vite.

## Download

| | |
|---|---|
| **Mac, Apple silicon** | [OutPast-Mac-AppleSilicon.dmg](https://github.com/kidus-tefeta/out-past/releases/latest/download/OutPast-Mac-AppleSilicon.dmg) |
| **Mac, Intel** | [OutPast-Mac-Intel.dmg](https://github.com/kidus-tefeta/out-past/releases/latest/download/OutPast-Mac-Intel.dmg) |
| **Windows** | [OutPast-Setup.exe](https://github.com/kidus-tefeta/out-past/releases/latest/download/OutPast-Setup.exe) |

**Mac:** open the .dmg and drag Out Past to Applications. The app is signed with
a Developer ID but not notarized yet, so the first time you open it, right click
the app and choose **Open**, then **Open** again. After that it opens normally.

**Windows:** run OutPast-Setup.exe. The installer is not signed yet, so SmartScreen
shows "Windows protected your PC": press **More info**, then **Run anyway**.

## Sign in

One tap. Out Past carries its own Google client, so you just **sign in with
Google** and your calendar is there. No API key, no setup. Out Past only talks to
Google, and only for your calendar.

## What it does

- **Home** — a one month daily bar chart of your productive time, framed with an
  hours axis and a date axis, plus tiles for today, yesterday, this week and this
  month.
- **Calendar** — a calm day view. Create and edit events with the same fields,
  and move an event from one calendar to another.
- **Planning** — name your mission, plan each day, and tick off what you finish.
  Turn on **Sync calendar to planning** in Settings and everything on your
  calendar shows up in the day's plan at its time, left unticked until you tick
  it yourself.

## Build it yourself

```sh
npm install
npm run dev        # run in development
npm run build      # build the Mac app (signed with your own Developer ID)
npm run build:win  # build the Windows installer
```

To bake in your own Google client so downloaders never see a key prompt, set
`OUTPAST_GOOGLE_CLIENT_ID` and `OUTPAST_GOOGLE_CLIENT_SECRET` before building
(see `.env.example`). Without them the app asks each user for their own Google
client instead.

## License

MIT. See [LICENSE](LICENSE).
