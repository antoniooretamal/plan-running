"""Agrega una carrera a la app (y opcionalmente fija el ritmo umbral) usando la llave secreta de Supabase.
Solo escribe; no imprime datos de entrenamiento."""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from garmin_sync import Supa

def main():
    db = Supa(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
    rows = db.all()
    owners = {r["user_id"] for r in rows if r["path"] == "app/config"}
    if len(owners) != 1:
        sys.exit("No encontré un único usuario con plan.")
    uid = owners.pop()
    name, date, dist, prio, goal = (os.environ.get(k, "").strip() for k in ("NAME", "DATE", "DIST", "PRIO", "GOAL"))
    if not (name and re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) and prio in ("A", "B", "C")):
        sys.exit("Datos de carrera inválidos.")
    out = []
    mine = [r for r in rows if r["user_id"] == uid]
    if any(r["path"].startswith("races/") and r["data"].get("name") == name and r["data"].get("date") == date for r in mine):
        print("La carrera ya existía; no se duplicó.")
    else:
        rid = "r" + format(int(time.time() * 1000), "x")
        out.append({"user_id": uid, "path": "races/" + rid, "data": {"name": name, "date": date, "distance": dist, "priority": prio, "goal": goal or None}})
    um = os.environ.get("UMBRAL", "").strip()
    if um:
        m = re.fullmatch(r"(\d{1,2}):(\d{2})", um)
        if not m:
            sys.exit("Umbral inválido (usa 6:15).")
        cfg = next(r["data"] for r in mine if r["path"] == "app/config")
        cfg["umbral"] = int(m.group(1)) * 60 + int(m.group(2))
        out.append({"user_id": uid, "path": "app/config", "data": cfg})
    db.upsert(out)
    print(f"Listo: {len(out)} cambio(s) guardado(s).")

if __name__ == "__main__":
    main()
