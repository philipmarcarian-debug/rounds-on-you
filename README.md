# Round's On You

A lobby drinking game for pregames. One person hosts and gets a four-letter code. Everyone else joins from their own phone with a link, no account or app needed.

For adults of legal drinking age. A sip of anything counts, water included.

## Run it on your computer

Needs Node 18 or newer. There is nothing to install.

```bash
node server.js
```

Open http://localhost:3000. Phones on the same Wi-Fi can join at `http://<your computer's IP>:3000`.

## Put it online (free, about 5 minutes)

These steps use Render, which hosts small Node apps for free.

1. Create a new repository on GitHub and upload this folder to it.
2. Sign in at render.com, choose **New > Web Service**, and pick the repository.
3. Settings: runtime **Node**, build command `true`, start command `node server.js`, plan **Free**. (The included `render.yaml` fills these in if you use **New > Blueprint** instead.)
4. Render gives you an address like `https://rounds-on-you.onrender.com`. That is your game.

Any host that runs a Node server works the same way (Railway, Fly.io, a VPS): start command `node server.js`, and it listens on the `PORT` environment variable.

## How to play

1. The host opens the site, types a name, taps **Host a lobby**, then **Copy invite link** and sends it to the group chat.
2. Everyone taps the link, types a name, taps **Join**.
3. The host picks the pace, length and card types, then deals. Every phone shows the same card.
4. Vote cards (Most likely to, Never have I ever, Would you rather) are answered on each phone. The host taps **Reveal**.
5. If the host drops off, anyone can tap **Take over**.

## Good to know

- Render's free plan puts the site to sleep after 15 minutes without visitors. The first visit after that takes up to a minute to load. Open the link before people arrive.
- Lobbies live in the server's memory, so run one copy of the server, not several.
- If the server restarts mid-game, phones reconnect and the game carries on from the same card.
- Limits: 40 people per lobby.

## Files

- `server.js`: the lobby server (no dependencies).
- `public/index.html`: the whole game.
