# Moonlight Sluggers

A browser baseball game with made-up teams and players.

## Play
Turn on GitHub Pages (Settings > Pages > branch `main`), or open `index.html`.

## Features
Batting, pitching, fielding, base running, 3 or 9 innings, career leagues, 30 collectable players,
levels and training, lineup editor, shop with posted pack odds, daily missions, rankings,
customization and room-code multiplayer. Progress is saved in your browser only.

## Cameras and controls
- **Batting:** camera sits behind the catcher. Tap CONTACT, POWER or SWING (or press Space) as the ball arrives.
- **Pitching:** camera behind the pitcher. Pick a pitch, tap the zone to aim, then release.
- **After contact:** the camera follows the ball, then widens to the field. Home runs get a dramatic follow camera.
- **Fielding:** when a fielder holds the ball, press **1 FIRST, 2 SECOND, 3 THIRD, 4 HOME** (buttons or keys) to throw.
- **Base running:** when you are batting, press **1-4** to send runners to that base. They cannot teleport or pass each other.
- Number keys are ignored while typing in a text box or when a menu is open.

## Online play setup (Supabase)
Without this, multiplayer runs in DEMO MODE between two tabs of one browser.

1. Make a free account at https://supabase.com and create a new project.
2. Find the **Project URL** and the **publishable** (or `anon`) key in the project's API settings.
3. Paste both into `config.js` and upload it to GitHub. Never use the secret / service_role key.
4. Room codes work now. For leaderboards, open **SQL Editor** and run:

```sql
create table leaderboard (
  id text primary key, name text check (length(name) <= 14),
  wins int, losses int, ovr int, rp int, season text
);
alter table leaderboard enable row level security;
create policy "read" on leaderboard for select using (true);
create policy "add" on leaderboard for insert with check (true);
create policy "change" on leaderboard for update using (true);
```

This is a simple class-project setup: anyone who knows how could change leaderboard scores.
Do not use a real full name as your username.

## Files
`index.html` page and styles · `config.js` online settings · `players.js` players ·
`team.js` collection, shop, career, missions, rankings · `graphics.js` drawing ·
`sound.js` sounds · `game.js` baseball rules · `online.js` multiplayer · `menu.js` menus and screen
