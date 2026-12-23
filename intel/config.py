from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "intel.sqlite"
CACHE_DIR = DATA_DIR / "cache"
LETTERS_DIR = DATA_DIR / "letters"
WEB_DIR = Path(__file__).resolve().parent / "web"
PRODUCT_SCOUT_DIR = ROOT / "product-scout"

USER_AGENT = (
    "CrossBorderLeadgenSystem research contact 2671329805@qq.com"
)
HTTP_TIMEOUT = 35
WIKIDATA_LIMIT = 80
TED_LIMIT = 60
TED_LOOKBACK_DAYS = 45
