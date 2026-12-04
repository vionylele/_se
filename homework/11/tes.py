import os
from dotenv import load_dotenv
import anthropic

load_dotenv(override=True)

kunci = os.getenv("ANTHROPIC_API_KEY")
print("Kunci dipakai:", kunci[:12], "...", kunci[-4:], "| panjang:", len(kunci))

client = anthropic.Anthropic(api_key=kunci)
print("Base URL:", client.base_url)

respons = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=200,
    messages=[{"role": "user", "content": "Halo! Jawab satu kalimat dalam bahasa Indonesia."}],
)
print(respons.content[0].text)