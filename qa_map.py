#!/usr/bin/env python3
"""Local visual smoke check for the Outer Heaven map via Chrome DevTools."""
import base64
import json
import subprocess
import sys
import tempfile
import time
import urllib.request
from websockets.sync.client import connect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8020/ui/"
screen = sys.argv[2] if len(sys.argv) > 2 else "/tmp/outer-heaven-map.png"
port = 9240
profile = tempfile.mkdtemp(prefix="oh-map-check-")
chrome = subprocess.Popen([
    "google-chrome", "--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
    "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
    f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
    "--window-size=1440,900", url,
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    pages = None
    for _ in range(40):
        try:
            pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json", timeout=2))
            break
        except Exception:
            time.sleep(.25)
    if not pages:
        raise RuntimeError("Chrome debugging endpoint unavailable")
    page = next(p for p in pages if p.get("url", "").startswith(url.split("?")[0]))
    time.sleep(4)
    with connect(page["webSocketDebuggerUrl"], max_size=8 * 1024 * 1024) as ws:
        def call(identifier, method, params):
            ws.send(json.dumps({"id": identifier, "method": method, "params": params}))
            while True:
                message = json.loads(ws.recv())
                if message.get("id") == identifier:
                    return message

        ready = False
        for index in range(40):
            result = call(100 + index, "Runtime.evaluate", {
                "expression": "typeof state !== 'undefined' && !!state.map && !!window.ohCity3DLayer?.roofs",
                "returnByValue": True,
            })
            ready = result.get("result", {}).get("result", {}).get("value") is True
            if ready:
                break
            time.sleep(1)
        if not ready:
            diagnostic = call(199, "Runtime.evaluate", {"expression": "({map:!!state.map,loaded:MAP3D.loaded,errors:MAP3D.errors,markers:MAP3D.priorityMarkers.length,cityLayer:!!window.ohCity3DLayer,roofs:!!window.ohCity3DLayer?.roofs})", "returnByValue": True})
            print("not_ready", diagnostic.get("result"), flush=True)
            raise RuntimeError("3D map did not become ready")

        expression = """(() => {
          const l=window.ohCity3DLayer, m=state.map;
          const o=maplibregl.MercatorCoordinate.fromLngLat([65.505,44.847]), s=o.meterInMercatorCoordinateUnits();
          const b=m.getBounds(), inView=g=>b.contains(new maplibregl.MercatorCoordinate(o.x+g.position.x*s,o.y+g.position.y*s,0).toLngLat());
          return {badge:document.getElementById('map-mode').textContent, buildings:m.queryRenderedFeatures({layers:['city-buildings']}).length,
            mapErrors:MAP3D.errors,roadLayer:!!m.getLayer('road-curbs'),windowLayer:!!m.getLayer('city-apartments'),
            cars:l?.cars?.length, carsInView:l?.cars?.filter(inView).length, signals:l?.signals?.length,
            signalsInView:l?.signals?.filter(inView).length, roofCount:Object.values(l?.roofMeshes||{}).reduce((n,v)=>n+v.count,0),
            renderCalls:l?.renderCalls, renderInput:l?.lastInputKeys, matrixLength:l?.lastProjectionLength,
            debugNdc:(()=>{const cube=l?.scene?.children.find(x=>x.material?.color?.getHex?.()===0xff00ff);if(!cube)return null;const v=new THREE.Vector4(...cube.position.toArray(),1).applyMatrix4(l.camera.projectionMatrix);return [v.x/v.w,v.y/v.w,v.z/v.w,v.w]})()};
        })()"""
        result = call(1, "Runtime.evaluate", {"expression": expression, "returnByValue": True})
        print(json.dumps(result.get("result"), ensure_ascii=False), flush=True)
        data = call(23, "Runtime.evaluate", {"expression": "({events:state.events.length,now:state.nowT,feed:document.getElementById('feed').innerText.slice(0,160),feedChildren:document.getElementById('feed').children.length,nowPanel:document.getElementById('np-list').innerText,kpi:document.getElementById('kpi-done').innerText})", "returnByValue": True})
        print("dashboard", json.dumps(data.get("result"), ensure_ascii=False), flush=True)
        problem = call(24, "Runtime.evaluate", {"expression": "(()=>{try{renderMap();renderFeed();renderNow();renderKPI();return 'ok'}catch(e){return e.stack}})()", "returnByValue": True})
        print("render", json.dumps(problem.get("result"), ensure_ascii=False), flush=True)
        positions = "window.ohCity3DLayer?.cars?.slice(0,5).map(c=>[c.position.x,c.position.y])"
        first = call(3, "Runtime.evaluate", {"expression": positions, "returnByValue": True})["result"]["result"].get("value")
        time.sleep(1.5)
        second = call(4, "Runtime.evaluate", {"expression": positions, "returnByValue": True})["result"]["result"].get("value")
        if first and second:
            moved = [round(((a[0]-b[0])**2+(a[1]-b[1])**2)**.5, 1) for a, b in zip(first, second)]
            print("cars_moved_m", moved, flush=True)
        before = call(5, "Runtime.evaluate", {"expression": "[state.map.getCenter().lng,state.map.getCenter().lat,state.map.getZoom(),state.map.dragPan.isEnabled()]", "returnByValue": True})["result"]["result"]["value"]
        hit = call(22, "Runtime.evaluate", {"expression": "[document.elementFromPoint(700,420)?.tagName,document.elementFromPoint(700,420)?.className]", "returnByValue": True})["result"]["result"].get("value")
        print("hit", hit, flush=True)
        call(6, "Input.dispatchMouseEvent", {"type": "mousePressed", "x": 700, "y": 420, "button": "left", "buttons": 1, "clickCount": 1})
        for i in range(1, 7):
            call(10 + i, "Input.dispatchMouseEvent", {"type": "mouseMoved", "x": 700 + 28 * i, "y": 420 + 8 * i, "button": "left", "buttons": 1})
            time.sleep(.15)
        call(20, "Input.dispatchMouseEvent", {"type": "mouseReleased", "x": 868, "y": 468, "button": "left", "buttons": 0, "clickCount": 1})
        time.sleep(2)
        after = call(21, "Runtime.evaluate", {"expression": "[state.map.getCenter().lng,state.map.getCenter().lat,state.map.getZoom(),state.map.dragPan.isEnabled()]", "returnByValue": True})["result"]["result"]["value"]
        print("drag", before, after, flush=True)
        if len(sys.argv) > 3 and sys.argv[3] == "street":
            call(25, "Runtime.evaluate", {"expression": "document.getElementById('map-view-toggle').click()"})
            time.sleep(1.4)
            street = call(26, "Runtime.evaluate", {"expression": "[state.map.getZoom(),state.map.getPitch(),document.getElementById('map-view-toggle').textContent]", "returnByValue": True})
            print("street_view", street.get("result"), flush=True)
        if len(sys.argv) > 3 and sys.argv[3] == "overview":
            call(27, "Runtime.evaluate", {"expression": "state.map.jumpTo({center:[65.4964,44.8498],zoom:13.6,pitch:62})"})
            time.sleep(6)
            overview = call(28, "Runtime.evaluate", {"expression": "[state.map.getZoom(),MAP3D.priorityMarkers.length,MAP3D.priorityMarkers.filter(m=>m.getElement().style.display!=='none').length,window.ohCity3DLayer.signals.filter(s=>s.userData.marker.getElement().style.display!=='none').length]", "returnByValue": True})
            print("overview", overview.get("result"), flush=True)
        shot = call(2, "Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        with open(screen, "wb") as image:
            image.write(base64.b64decode(shot["result"]["data"]))
finally:
    chrome.terminate()
    try:
        chrome.wait(timeout=5)
    except subprocess.TimeoutExpired:
        chrome.kill()
