# Dead Signal

A two-phone zombie shooter that runs in the browser. One phone (or a laptop, TV or projector) is the **Screen**; a second phone is the **Controller**.

## Play

Up to **two players**: each phone that joins with the code gets its own crosshair, gun, score, kills and headshots (Player 1 orange, Player 2 cyan). Health is shared.

**Install it:** on Android/desktop Chrome tap *Install the app* on the menu; on iPhone use Share → *Add to Home Screen*. The installed app runs full screen and works offline once loaded (the phones still need a connection to link).


1. Open the game link on both devices.
2. On the big screen choose **Screen**. A 4-letter room code appears.
3. On each phone choose **Controller**, type the code, and tap **Join**, then **Start game**. The second phone becomes Player 2.
4. Drag on the pad to aim (or turn on **Tilt** and point the phone), hold **FIRE** to shoot.

Five levels (Hollow Rest, Route 9, Blackpine, Fort Ash, Site Zero), each with a boss, and a new gun after every level. Headshots do triple damage. Shoot falling supply crates for health, grenades and ammo.

No controller? Choose **Screen → Play solo** and use touch or a mouse (keys: 1–5 guns, R reload, G grenade).


## Play on a smart TV (console mode)

1. Open **https://jayantai-dev.github.io/dead-signal/#tv** in the TV's web browser (Samsung Internet, LG web browser, or a browser app on Android/Google TV). Smart TV browsers usually open the console automatically.
2. Use the remote: ◀ ▶ to choose a game, **OK** to start, **Back** to go back.
3. Scan the QR code on the TV with each phone's camera. The phone opens the controller and joins straight away; the first phone is Player 1, the second Player 2.
4. Press **Start game** on the remote or on a phone.

## How the phones connect

The phones link directly with WebRTC through the free [PeerJS](https://peerjs.com) cloud broker. Both devices need an internet connection; being on the same Wi-Fi gives the lowest lag. Some strict mobile networks block direct connections; if the controller can't find the screen, put both phones on the same Wi-Fi.

## Files

- `index.html` — the whole game (no build step)
- `assets/` — backgrounds, characters, guns, props and effects (WebP)
- `manifest.webmanifest`, `sw.js`, `icons/` — installable app and offline cache

## Host it yourself

Any static host works. For GitHub Pages: push this folder to a repository, then **Settings → Pages → Deploy from a branch → `main` / root**.


## Box Cricket

A second game in the same console: rooftop box cricket under floodlights. Open `cricket/` on the big screen, then on each phone choose Controller and enter the code (or scan the QR). Swing the phone like a bat to hit; drag the target and press Bowl (or flick the phone) to bowl. Modes: vs computer, 2 players, chase. Only straight hits score boundaries: in the air is six, along the ground is four.
