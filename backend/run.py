import uvicorn
import threading
import os
import sys

def start_discord_bot():
    """Start the Discord bot in a background thread."""
    try:
        from app.discord_bot import run_bot
        token = os.getenv("DISCORD_BOT_TOKEN")
        if token and token != "YOUR_DISCORD_BOT_TOKEN_HERE" and not token.startswith("your_"):
            print("[Launcher] Starting Discord bot in background thread...")
            run_bot()
        else:
            print("[Launcher] DISCORD_BOT_TOKEN not configured — Discord bot disabled.")
    except Exception as e:
        print(f"[Launcher] Discord bot error: {e}")

if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv()

    # Start Discord bot in a daemon thread (won't block shutdown)
    bot_thread = threading.Thread(target=start_discord_bot, daemon=True)
    bot_thread.start()

    # Start FastAPI server (main thread)
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
