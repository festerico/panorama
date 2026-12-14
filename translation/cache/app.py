from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
import hashlib, hmac, json, os, sqlite3, time

DB_PATH = os.getenv('TRANSLATION_CACHE_DB', '/cache/translations.sqlite3')
TOKEN = os.getenv('PANORAMA_TRANSLATION_TOKEN', '')
app = FastAPI(title='PANORAMA persistent translation cache', version='1.0.0')

class CacheWrite(BaseModel):
    key: str = Field(min_length=32, max_length=64)
    value: dict


def connect():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=5)
    conn.execute('CREATE TABLE IF NOT EXISTS translations (key TEXT PRIMARY KEY, value TEXT NOT NULL, created_at INTEGER NOT NULL)')
    return conn


def authorize(authorization):
    if not TOKEN or not hmac.compare_digest(authorization or '', f'Bearer {TOKEN}'):
        raise HTTPException(status_code=401, detail='Unauthorized')

@app.get('/health')
def health():
    with connect() as conn:
        count = conn.execute('SELECT COUNT(*) FROM translations').fetchone()[0]
    return {'status':'ok', 'entries':count, 'storage':'sqlite'}

@app.get('/cache/{key}')
def read_cache(key: str, authorization: str | None = Header(default=None)):
    authorize(authorization)
    if len(key) != 64 or any(c not in '0123456789abcdef' for c in key):
        raise HTTPException(status_code=400, detail='Invalid cache key')
    with connect() as conn:
        row = conn.execute('SELECT value FROM translations WHERE key=?', (key,)).fetchone()
    return {'value': json.loads(row[0]) if row else None}

@app.post('/cache')
def write_cache(item: CacheWrite, authorization: str | None = Header(default=None)):
    authorize(authorization)
    encoded = json.dumps(item.value, ensure_ascii=False)
    if len(encoded) > 50000:
        raise HTTPException(status_code=413, detail='Cache value too large')
    with connect() as conn:
        conn.execute('INSERT INTO translations(key,value,created_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, created_at=excluded.created_at', (item.key, encoded, int(time.time())))
    return {'stored':True}
