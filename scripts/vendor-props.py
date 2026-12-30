#!/usr/bin/env python3
"""Vendor CC0 glTF props as self-contained, validated GLBs."""
import hashlib, json, mimetypes, pathlib, struct, time, urllib.request, urllib.parse, base64

ROOT = pathlib.Path(__file__).resolve().parents[1] / "public/assets/models/props"
POLY = {
    "chair": "plastic_monobloc_chair_01",
    "crate": "plastic_crate_01",
    "table": "round_wooden_table_01",
    "stool": "bar_chair_round_01",
    "plant": "potted_plant_01",
    "tv": "television_02",
    "bottles": "wine_bottles_01",
}
GRAB = {
    "pool": ("sports/pool-table", "pool-table/pool-table-light.glb"),
    "cooler": ("props/drink-cooler-outdoor", "drink-cooler-outdoor/drink-cooler-outdoor.glb"),
    "counter": ("furniture/tavern-bar-counter", "tavern-bar-counter/tavern-bar-counter.glb"),
    "glass": ("food/dinner-plate", "dinner-plate/dinner-plate-light.glb"),
    "street-cafe": ("buildings/cafe-building", "cafe-building/cafe-building-light.glb"),
    "street-market": ("buildings/convenience-store", "convenience-store/convenience-store-light.glb"),
    "street-corner": ("buildings/corner-shop", "corner-shop/corner-shop-light.glb"),
    "street-house": ("buildings/townhouse", "townhouse/townhouse.glb"),
    "utility-pole": ("city/utility-pole", "utility-pole/utility-pole.glb"),
    "street-light": ("city/street-light", "street-light/street-light.glb"),
}
SURFACES = {"asphalt": "asphalt_01", "pavement": "concrete_pavement", "terracotta": "terracotta_floor_tiles", "plaster": "painted_plaster_wall"}
TEXTURES = ROOT.parent.parent / "textures" / "street"

def fetch(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent":"unop2p/1.0 (CC0 asset vending; github.com/VitorMartinsAlves/unop2p)"}), timeout=45) as response:
                return response.read()
        except Exception:
            if attempt == 2: raise
            time.sleep(2 ** attempt)

def pack_gltf(url, includes):
    doc = json.loads(fetch(url))
    binary = bytearray()
    by_name = {}
    def index(obj, key=""):
        if isinstance(obj,dict):
            if isinstance(obj.get("url"),str):
                by_name[key] = obj["url"]
                by_name[urllib.parse.urlparse(obj["url"]).path.rsplit("/",1)[-1]] = obj["url"]
            for k,v in obj.items():
                index(v,k)
    index(includes)
    def resource(uri):
        if uri.startswith("data:"):
            return base64.b64decode(uri.split(",",1)[1])
        return fetch(by_name.get(uri) or by_name.get(uri.rsplit("/",1)[-1]) or urllib.parse.urljoin(url,uri))
    def append(blob):
        binary.extend(b"\0" * (-len(binary)%4))
        offset = len(binary)
        binary.extend(blob)
        return offset
    offsets = [append(resource(b["uri"])) for b in doc.get("buffers",[])]
    for view in doc.get("bufferViews",[]):
        view["byteOffset"] = offsets[view["buffer"]] + view.get("byteOffset",0)
        view["buffer"] = 0
    for img in doc.get("images",[]):
        if "uri" not in img: continue
        uri=img.pop("uri")
        blob=resource(uri)
        mime = "image/png" if blob.startswith(b"\x89PNG") else "image/jpeg" if blob.startswith(b"\xff\xd8") else mimetypes.guess_type(uri)[0]
        if mime not in ("image/png","image/jpeg","image/webp"): raise ValueError("Unsupported image: "+uri)
        img["bufferView"] = len(doc.setdefault("bufferViews",[]))
        img["mimeType"] = mime
        doc["bufferViews"].append({"buffer":0,"byteOffset":append(blob),"byteLength":len(blob)})
    doc["buffers"] = [{"byteLength":len(binary)}]
    j = json.dumps(doc,separators=(",",":")).encode()
    j += b" "*(-len(j)%4)
    binary.extend(b"\0"*(-len(binary)%4))
    return struct.pack("<4sII",b"glTF",2,28+len(j)+len(binary)) + struct.pack("<I4s",len(j),b"JSON") + j + struct.pack("<I4s",len(binary),b"BIN\0") + binary

def valid(blob):
    if not (len(blob)>1000 and blob[:4]==b"glTF" and struct.unpack_from("<II",blob,4)==(2,len(blob))): return False
    length=struct.unpack_from("<I",blob,12)[0]
    try:
        doc=json.loads(blob[20:20+length])
        return bool(doc.get("meshes")) and b"BULK DOWNLOADS ARE NOT ALLOWED" not in blob[:20+length]
    except (ValueError,TypeError): return False
def main():
    ROOT.mkdir(parents=True,exist_ok=True)
    manifest={}
    for name, aid in {**POLY,**GRAB}.items():
        path=ROOT/(name+".glb")
        data=path.read_bytes() if path.exists() else b""
        source=("https://polyhaven.com/a/"+aid if name in POLY else "https://grab3d.com/models/"+aid[0]+"/")
        if not valid(data):
            if name in POLY:
                meta=json.loads(fetch("https://api.polyhaven.com/files/"+aid))
                item=meta["gltf"]["1k"]["gltf"]
                data=pack_gltf(item["url"],item.get("include",{}))
            else:
                data=fetch("https://grab3d.com/dl/"+aid[1])
            if not valid(data): raise ValueError("Invalid GLB from "+source)
            path.write_bytes(data)
        manifest[name]={"source":source,"license":"CC0","bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}
        print(name, len(data), flush=True)
    (ROOT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    TEXTURES.mkdir(parents=True,exist_ok=True)
    maps={}
    for name, aid in SURFACES.items():
        meta=json.loads(fetch("https://api.polyhaven.com/files/"+aid))
        record={"source":"https://polyhaven.com/a/"+aid,"license":"CC0","files":{}}
        for channel in ("diff","nor_gl","rough"):
            path=TEXTURES/(name+"-"+channel+".jpg")
            data=path.read_bytes() if path.exists() else b""
            if not data.startswith(b"\xff\xd8"):
                keys={k.lower():k for k in meta}
                aliases={"diff":("diff","diffuse","color"),"nor_gl":("nor_gl","normal_gl","normal"),"rough":("rough","roughness")}
                key=next((keys[k] for k in aliases[channel] if k in keys),None)
                entry=meta.get(key,{}).get("1k",{}).get("jpg",{}) if key else {}
                url=entry.get("url") or ("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/"+aid+"/"+aid+"_"+channel+"_1k.jpg")
                data=fetch(url)
                if not data.startswith(b"\xff\xd8"): raise ValueError("Invalid JPEG "+name+" "+channel)
                path.write_bytes(data)
            record["files"][path.name]={"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}
            print(path.name,len(data),flush=True)
        maps[name]=record
    (TEXTURES/"manifest.json").write_text(json.dumps(maps,indent=2)+"\n")
if __name__=="__main__": main()
