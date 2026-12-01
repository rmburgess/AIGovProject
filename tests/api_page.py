from playwright.sync_api import sync_playwright
import json
PLAN={"sections":[{"title":"What I want you to know","items":[{"basis":"said","text":"I want to know what happens at the first visit.","quote":"what happens at the first visit","cites":[]}]},{"title":"Questions I could ask","items":[{"basis":"suggested","text":"When is my first visit, and how long will it take?","cites":["pn-first"]}]}]}
seen={"posts":0,"codes":[]}
def handle(route,req):
    if req.method=="GET":
        c=req.headers.get("x-access-code")
        body={"enabled":True} if not c else {"enabled":True,"valid":c=="letmein"}
        return route.fulfill(status=200,content_type="application/json",body=json.dumps(body))
    seen["posts"]+=1; seen["codes"].append(req.headers.get("x-access-code"))
    d=json.loads(req.post_data)
    if d.get("json"): return route.fulfill(status=200,content_type="application/json",body=json.dumps({"text":"```json\n"+json.dumps(PLAN)+"\n```"}))
    return route.fulfill(status=200,content_type="application/json",body=json.dumps({"text":"Many clinics book it after about 8 weeks. You can skip anything."}))
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":800}); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e))); pg.route("**/api/sample",handle)
    pg.goto("http://localhost:8765/index.html"); pg.wait_for_timeout(800)
    out={"tag":pg.locator("#tag").inner_text()}
    pg.click("#tab-chat")
    out["locked_form"]=pg.locator("#access-code").count()
    out["send_disabled"]=pg.locator("button:has-text('Send')").is_disabled()
    pg.fill("#access-code","wrong"); pg.click("button:has-text('Unlock the helper')"); pg.wait_for_timeout(400)
    out["wrong_msg"]=pg.locator("#panel-chat .demo-note").first.inner_text()
    pg.fill("#access-code","letmein"); pg.click("button:has-text('Unlock the helper')"); pg.wait_for_timeout(500)
    out["unlocked"]=pg.locator("#msg-box").count()
    pg.click("button.mod:has-text('Prenatal')"); pg.click("#tab-chat")
    pg.fill("#msg-box","What happens at the first visit?"); pg.click("button:has-text('Send')"); pg.wait_for_timeout(600)
    out["reply"]=pg.locator(".bubble.bot").last.inner_text()
    pg.click("button:has-text('Make my plan')"); pg.wait_for_selector(".sheet",timeout=5000)
    out["checks"]=pg.locator(".checks").first.inner_text().replace("\n"," | ")
    out["post_codes"]=seen["codes"]; out["hscroll"]=pg.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth")
    # about tab test box
    pg.click("#tab-about"); out["tests_box"]=pg.locator("#tests-box").count()
    print(json.dumps(out,indent=1)); print("ERRORS",errs); b.close()
