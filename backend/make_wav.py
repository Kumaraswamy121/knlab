import wave
import struct
import math

with wave.open('test_audio.wav', 'w') as f:
    f.setparams((1, 2, 44100, 44100, 'NONE', 'not compressed'))
    data = b''.join(struct.pack('h', int(math.sin(i / 44100.0 * 440 * 2 * math.pi) * 10000)) for i in range(44100))
    f.writeframes(data)
