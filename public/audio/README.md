# Decodify audio

Phase 3 uses the Web Audio API to synthesize lightweight sound effects and an
ambient background chord at runtime. No downloaded audio files or external
network requests are required.

- Sound effects: jump, coin, enemy stomp, damage, spring, victory, game over.
- Background music: soft ambient three-note layer.
- Both categories can be enabled or disabled independently in Pause → Settings.

Audio starts only after a keyboard or pointer gesture, following browser
autoplay restrictions. If Web Audio is unavailable, gameplay continues silently.
