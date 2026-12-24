# What is spoken into the chat is written down while it is spoken

> The microphone button of the chat dictates: the words stand in the message field while they are spoken, written down by whisper.cpp on the computer of the host, and nothing of the sound is kept.

Part of: [[Agents]]

Speech recognition comes with efex and is not set up apart. `requirements.txt` names `pywhispercpp`, which brings
whisper.cpp, so the command that starts efex installs it with the rest. The model is `large-v3-turbo` (quantised,
574 MB): a host fetches it once when it starts, beside its work, into `~/.cache/whisper/`, and says so where it was
started. `$EFEX_WHISPER_MODEL` names another model file instead; that one is never fetched. While no model is there
`chat/info` says so, and the button records a voice memo that is attached as a file.

## In the page

- The microphone hands over sound in pieces of a tenth of a second, at 16 kHz with one channel (`sound.js`,
  `pieces.js`). That is what whisper reads, so the server converts nothing and needs no ffmpeg.
- `dictation.js` cuts the sound into passages at the pauses. The passage that is being spoken is sent again about
  every second, so its words appear early and are set right as more of the sentence is heard. A passage that is
  over (0.7 seconds of quiet, or half a minute at most) is sent once more as a whole, and what comes back stays.
- Silence and a single noise are never sent: whisper invents words for them.
- The words are added after what stood in the field. While the microphone is open the field is written by the voice
  alone; Enter or the send button ends the dictation, waits for the last words and sends.

## On the server

`POST chat/memo` takes the sound as the body (16-bit numbers) and answers with its text (`speech.py`). The model is
loaded with the first request and then kept; a request without sound only loads it, which the page sends when the
button is pressed. One request is heard at a time. The language is the one of the page
([[The pages speak German, English or Turkish]]), or whisper finds it out.

A call without a provider's voice goes the same way: the recording of the user's turn is brought to this sound in
the browser and sent to `chat/memo` ([[A call rings the dashboard like a phone]]).

## See also

- [[Every app has the same chat in its page]] — the chat whose button this is
- [[The host adds the chat and run addresses to every app]] — `chat/memo` among the addresses
- [[Where a host stands decides what must be in front of it]] — the sound goes to the host, so the way to it must be trusted

Source: host/speech.py; host/agents/web/voice.js, dictation.js, sound.js
