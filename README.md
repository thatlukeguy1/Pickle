# Pickle 🦖

A small green dinosaur robot that lives on a desk. It has a face, a voice, a
camera and wheels, and a brain that runs on a mini PC. Pickle is Riley's little
sibling: the code started as a copy of
[robotFriend](https://github.com/thatlukeguy1/robotFriend), but Pickle has its own
personality, memories, voice and login.

![Pickle's design](docs/pickle.png)

## Where things are

| Folder | What's in it |
|---|---|
| `server.py`, `robot_friend/`, `web/` | The brain: chat, memory, voice, and the Studio for editing the face and personality |
| `pi/` | The robot's own code: screen, microphone, speaker, camera |
| `cad/` | The 3D design's source files |
| `docs/` | Pictures and the [parts list](docs/parts.md) |
| `tests/`, `pi/tests/` | Automatic checks |

## Status

- [x] Body shape designed
- [x] Personality and face, with teeth and cheeks
- [ ] Brain running on the mini PC
- [ ] "Hey Pickle" wake word trained
- [ ] Face, voice and camera tested on the Pi Zero 2 W
- [ ] Real parts measured and the print files finalised
- [ ] Wheels and desk-edge sensors (no code yet)

**`pi/` is still Riley's code.** It was written for a Pi 4 and hasn't been tried
on a Pi Zero 2 W, which has much less memory.

## Start the brain

Do this on the mini PC. Riley must be running too, because Pickle borrows
Riley's speech-to-text on port 10300.

```bash
git clone https://github.com/thatlukeguy1/Pickle ~/pickle
cd ~/pickle
cp .env.example .env
chmod 600 .env
nano .env                       # paste your API key and check BOLT_ADDRESS
docker compose up -d --build
docker exec -it pickle python -m robot_friend.security set-password
```

Then open `https://<mini PC address>:8771`. The browser warns you once, because
Pickle has its own certificate.

- **Update:** `git pull && docker compose up -d --build`
- **Stop:** `docker compose stop`
- **Never** run `docker compose down -v`: it deletes Pickle's memories.
- Memories aren't backed up yet.

**This repo is public.** Keep keys and passwords in `.env` and `pi/bolt.env`,
which git ignores.

You'll still see the name "Bolt" in the code. It was Riley's first name, and the
web pages swap it for "Pickle".
