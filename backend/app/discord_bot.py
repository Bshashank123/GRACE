import os
import sys
import asyncio
import httpx
import discord
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("DISCORD_BOT_TOKEN")
BACKEND_URL = os.getenv("BACKEND_URL", "http://127.0.0.1:8000")

if not TOKEN or TOKEN == "YOUR_DISCORD_BOT_TOKEN_HERE":
    print("\n[Discord Bot Warning] DISCORD_BOT_TOKEN environment variable is not set.")
    print("Please create a .env file in the backend directory with:")
    print("  DISCORD_BOT_TOKEN=your_token_here")
    print("See the setup instructions provided by the AI assistant.\n")

intents = discord.Intents.default()
intents.message_content = True

client = discord.Client(intents=intents)

@client.event
async def on_ready():
    print("=" * 60)
    print(f"[Discord Bot] CONNECTED AS: {client.user.name} ({client.user.id})")
    print("Connected Guilds/Servers:")
    for guild in client.guilds:
        print(f" - {guild.name} (ID: {guild.id})")
        print("   Text Channels:")
        for channel in guild.text_channels:
            print(f"     # {channel.name} -> ID: {channel.id}")
    print("=" * 60)
    print("Listening for vendor messages live...\n")

@client.event
async def on_message(message):
    # Ignore self messages from the bot
    if message.author == client.user:
        return

    print(f"[Discord Event] Channel #{message.channel.name} ({message.channel.id}) | Author: {message.author.name}")
    print(f"   Content: {message.content}")

    # Forward reply to GRACE FastAPI PVA Webhook
    async with httpx.AsyncClient() as http_client:
        try:
            resp = await http_client.post(
                f"{BACKEND_URL}/webhook/discord",
                json={
                    "channel_id": str(message.channel.id),
                    "author": str(message.author.name),
                    "content": message.content
                },
                timeout=10.0
            )

            if resp.status_code == 200:
                data = resp.json()
                order_status = data.get("status")
                parsed = data.get("parsed_reply", {})
                final_qty = data.get("final_qty")
                message_draft = data.get("message_draft")
                latest_note = data.get("latest_note")

                print(f"[GRACE PVA State Updated] Status: {order_status} | Parsed: {parsed.get('status')}")

                # Always send a confirmation / reply message back to the Discord channel
                if order_status == "confirmed":
                    await message.channel.send(
                        f"✅ **ORDER CONFIRMED!** GRACE has registered your delivery order of **{final_qty or 'agreed'} units**. Thank you!"
                    )
                elif order_status == "pending":
                    if message_draft:
                        await message.channel.send(
                            f"📩 **GRACE PVA AGENT RESPONSE**:\n{message_draft}"
                        )
                    else:
                        await message.channel.send(
                            f"✅ **MESSAGE RECEIVED**: GRACE PVA Agent has logged your update and updated the order state."
                        )
                elif order_status == "escalated":
                    await message.channel.send(
                        f"⚠️ **ORDER ESCALATED**: Your message required manual review. A restaurant manager has been notified on the dashboard."
                    )
                elif order_status == "rejected":
                    await message.channel.send(
                        f"❌ **ORDER CANCELLED & RE-ROUTED**: Thank you for the update. GRACE has re-routed this purchase order to a backup supplier."
                    )
                else:
                    await message.channel.send(
                        f"✅ **MESSAGE RECEIVED**: GRACE PVA Agent has logged your response."
                    )
            else:
                print(f"[Webhook Error] {resp.status_code} {resp.text}")

        except Exception as e:
            print(f"[Error] forwarding message to GRACE backend: {e}")


def run_bot():
    if not TOKEN or TOKEN == "YOUR_DISCORD_BOT_TOKEN_HERE":
        print("Cannot start bot without a valid DISCORD_BOT_TOKEN.")
        return
    client.run(TOKEN)

if __name__ == "__main__":
    run_bot()
