import sys,json,base64,urllib.request
TOK=open('/tmp/claude-0/wallet/data/esmeralda/.cookie').read().strip()
def rpc(m,p,t=300):
    r=urllib.request.Request('http://127.0.0.1:5100/json_rpc',json.dumps({"jsonrpc":"2.0","id":1,"method":m,"params":p}).encode(),{"content-type":"application/json","authorization":"Bearer "+TOK})
    return json.loads(urllib.request.urlopen(r,timeout=t).read())
