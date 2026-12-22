# Pickle 🦖

A small green dinosaur robot that lives on a desk. Pickle is a creature, not an
assistant: it gets tired, bored and lonely, decides for itself what to do, forms
opinions about things, and slowly changes depending on how it's treated. It mostly
makes noises, and talks when you ask it something.

![Pickle's design](docs/pickle.png)

## Try the virtual Pickle

It needs [Node.js](https://nodejs.org). From this folder:

```bash
npm start          # then open http://localhost:8080
npm test           # plays pretend lives at high speed to check it behaves
```

Run this way, Pickle only makes noises. It can talk when the page is opened in Claude.

## How it works

| Folder | What's in it |
|---|---|
| `mind/mind.js` | Needs, feelings, opinions, diary, and choosing what to do next |
| `mind/reflex.js` | Quick reactions, such as stopping at the desk edge |
| `mind/face.js` | The face, worked out from how it feels |
| `mind/voice.js` | Dino noises |
| `mind/talk.js` | What Claude is told when you ask Pickle something |
| `desk/` | The pretend desk: its physics, drawing and page |
| `tests/` | Automatic checks |
| `cad/` | The 3D design's source files |
| `docs/` | A picture and the [parts list](docs/parts.md) |

Everything in `mind/` is meant to run the real robot too. It's told what Pickle
senses, and answers with what the wheels, face and voice should do.

## Status

- [x] Body shape designed
- [x] Virtual Pickle: mind, face, noises, pretend desk
- [ ] Mind running on the mini PC
- [ ] Real camera, microphone, speaker and screen
- [ ] Real wheels and edge sensors
- [ ] Real parts measured and the print files finalised

The pretend desk tells Pickle exactly where everything is. The real one will have
to work that out from its camera, which is much harder.

This repo is public, so keys and passwords go in files that git ignores, such as
`.env`.
