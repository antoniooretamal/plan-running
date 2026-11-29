"""Sincroniza tus actividades de Garmin (API personal) con la app de entrenamiento en Supabase.

Corre en GitHub Actions. Necesita estos secretos del repo:
  GARMIN_API_KEY       clave de la API personal de Garmin Connect
  SUPABASE_SECRET_KEY  clave secreta (sb_secret_...) o service_role de Supabase
y la variable SUPABASE_URL.

Qué hace: pide un token a Garmin, trae las actividades de los últimos días, y por cada una
busca la sesión planificada del mismo día y deporte. Si la encuentra, la marca como hecha con
los datos reales; si no, la guarda como actividad extra. Nunca toca sensaciones ni notas.
"""
import json, os, sys, urllib.request, urllib.parse, urllib.error
from datetime import date, timedelta

GARMIN = "https://personal.connectapi.garmin.com"
DAYS_BACK = int(os.environ.get("DAYS_BACK", "14"))
SP_NAME = {"run": "Trote", "bike": "Bici", "swim": "Natación", "gym": "Gym"}
UNIT = {"run": "km", "bike": "min", "swim": "m", "gym": "min"}


def http(method, url, headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            raw = r.read().decode().strip()
            if not raw:
                return None
            try:
                return json.loads(raw)
            except json.JSONDecodeError:
                return raw  # p. ej. el token de Garmin viene como texto plano
    except urllib.error.HTTPError as e:
        detail = e.read().decode()[:300]
        sys.exit(f"Error {e.code} en {method} {url.split('?')[0]}: {detail}")


def garmin_token(key):
    res = http("POST", GARMIN + "/personalapitoken-service/personal-api/personal-api-key/token",
               {"Authorization": "ApiKey " + key})
    tok = None
    if isinstance(res, dict):
        tok = res.get("access_token") or res.get("accessToken") or res.get("token")
    elif isinstance(res, str):
        tok = res.strip().strip('"')
        if tok.lower().startswith("bearer "):
            tok = tok[7:]
    if not tok:
        sys.exit("Garmin no devolvió un token (revisa que la clave no haya vencido).")
    return tok


def garmin_activities(tok, start, end):
    out, offset = [], 0
    while True:
        q = urllib.parse.urlencode({"startDate": start, "endDate": end, "start": offset, "limit": 100,
                                    "sortOrder": "asc", "excludeChildren": "false"})
        page = http("GET", GARMIN + "/activitylist-service/activities/search/activities?" + q,
                    {"Authorization": "Bearer " + tok, "Accept": "application/json"}) or []
        out += page
        if len(page) < 100:
            return out
        offset += 100


def sport_of(type_key):
    k = (type_key or "").lower()
    if "multi_sport" in k or "transition" in k:
        return None
    if "swim" in k:
        return "swim"
    if "run" in k:
        return "run"
    if "cycl" in k or "bik" in k or "ride" in k:
        return "bike"
    if any(x in k for x in ("strength", "fitness_equipment", "hiit", "indoor_cardio", "pilates", "yoga")):
        return "gym"
    return None


def hms(sec):
    sec = int(round(sec or 0))
    h, m, s = sec // 3600, sec % 3600 // 60, sec % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def num(x, dec=1):
    return f"{x:,.{dec}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def summarize(a, sport):
    dist = a.get("distance") or 0
    dur = a.get("movingDuration") or a.get("duration") or 0
    g = {"id": a.get("activityId"), "name": a.get("activityName") or "", "time": hms(dur)}
    if sport == "swim":
        g["dist"] = num(dist, 0) + " m"
        if dist:
            g["pace"] = hms(dur / dist * 100) + " /100 m"
        real = round(dist / 50) * 50
    elif sport == "run":
        g["dist"] = num(dist / 1000) + " km"
        if dist:
            g["pace"] = hms(dur / (dist / 1000)) + " /km"
        real = round(dist / 100) / 10
    elif sport == "bike":
        g["dist"] = num(dist / 1000) + " km"
        if dur and dist:
            g["pace"] = num(dist / 1000 / (dur / 3600)) + " km/h"
        real = round(dur / 60)
    else:
        g["dist"] = "—"
        real = round(dur / 60)
    if a.get("averageHR"):
        g["hrAvg"] = int(a["averageHR"])
        g["hrMax"] = int(a.get("maxHR") or 0)
    return g, real


class Supa:
    def __init__(self, url, key):
        self.url = url.rstrip("/") + "/rest/v1/docs"
        self.h = {"apikey": key}
        if not key.startswith("sb_secret_"):
            self.h["Authorization"] = "Bearer " + key

    def all(self):
        return http("GET", self.url + "?select=user_id,path,data", self.h) or []

    def upsert(self, rows):
        if rows:
            http("POST", self.url + "?on_conflict=user_id,path",
                 {**self.h, "Prefer": "resolution=merge-duplicates,return=minimal"}, rows)


def main():
    key, skey, surl = os.environ.get("GARMIN_API_KEY"), os.environ.get("SUPABASE_SECRET_KEY"), os.environ.get("SUPABASE_URL")
    if not (key and skey and surl):
        sys.exit("Faltan secretos: GARMIN_API_KEY, SUPABASE_SECRET_KEY o SUPABASE_URL.")
    db = Supa(surl, skey)
    rows = db.all()
    owners = {r["user_id"] for r in rows if r["path"] == "app/config"}
    if len(owners) != 1:
        sys.exit("No encontré un único usuario con plan en la app (entra una vez a la app primero).")
    uid = owners.pop()
    rows = [r for r in rows if r["user_id"] == uid]
    weeks = {r["path"]: r["data"] for r in rows if r["path"].startswith("weeks/")}
    extras = {r["path"]: r["data"] for r in rows if r["path"].startswith("extra/")}
    linked = {s.get("garmin", {}).get("id") for w in weeks.values() for s in w.get("sessions", [])} | \
             {x.get("garmin", {}).get("id") for x in extras.values()}

    today = date.today()
    acts = garmin_activities(garmin_token(key), (today - timedelta(days=DAYS_BACK)).isoformat(), today.isoformat())
    changed_weeks, new_rows, matched, added, skipped = set(), [], 0, 0, 0
    for a in acts:
        if a.get("isParent"):
            continue
        sport = sport_of((a.get("activityType") or {}).get("typeKey"))
        aid = a.get("activityId")
        if not sport or aid in linked:
            skipped += 1
            continue
        day = (a.get("startTimeLocal") or "")[:10]
        hour = int((a.get("startTimeLocal") or "0000-00-00 12")[11:13] or 12)
        g, real = summarize(a, sport)
        cands = []
        for path, w in weeks.items():
            for s in w.get("sessions", []):
                if s.get("date") == day and (s.get("sport") or "run") == sport and not (s.get("garmin") or {}).get("id"):
                    pref = 0 if (s.get("slot") == "mañana") == (hour < 13) else 1
                    cands.append((pref, path, s))
        if cands:
            cands.sort(key=lambda c: c[0])
            _, path, s = cands[0]
            s["garmin"] = g
            s["status"] = "hecho"
            if s.get("realQty") is None or s.get("realBy") == "garmin":
                s["realQty"], s["realBy"] = real, "garmin"
            changed_weeks.add(path)
            matched += 1
        else:
            pid = f"extra/g{aid}"
            new_rows.append({"user_id": uid, "path": pid, "data": {
                "id": f"g{aid}", "date": day, "sport": sport, "type": "libre", "slot": "mañana" if hour < 13 else "tarde",
                "title": f"{SP_NAME[sport]} (Garmin)", "target": "Libre", "desc": g["name"] or "Actividad registrada en Garmin.",
                "qty": real, "realQty": real, "realBy": "garmin", "unit": UNIT[sport], "status": "hecho", "extra": True, "garmin": g}})
            added += 1
        linked.add(aid)
    db.upsert([{"user_id": uid, "path": p, "data": weeks[p]} for p in sorted(changed_weeks)] + new_rows)
    print(f"Actividades de Garmin: {len(acts)} · asignadas al plan: {matched} · extras nuevas: {added} · ya sincronizadas u omitidas: {skipped}")


if __name__ == "__main__":
    main()
