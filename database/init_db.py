import os
import psycopg
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
CONN_STR = os.getenv("DATABASE_URL", "")

def main():
    if not CONN_STR:
        print("[ERROR] DATABASE_URL not set in .env")
        return
    conn = psycopg.connect(CONN_STR, autocommit=True)
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", ("aero_platform",))
        if not cur.fetchone():
            cur.execute("CREATE DATABASE aero_platform")
            print("[OK] Created database aero_platform")
        else:
            print("[OK] Database aero_platform already exists")
    conn.close()

if __name__ == "__main__":
    main()
