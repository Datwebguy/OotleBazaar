import sys,json,base64
sys.path.insert(0,'/tmp/claude-0/chain'); from rpc import rpc
W='/home/user/OotleBazaar/contracts/job_agreement/target/wasm32-unknown-unknown/release/job_agreement.wasm'
dry = (sys.argv[1] != 'real') if len(sys.argv)>1 else True
r=rpc("transactions.publish_template",{"binary":base64.b64encode(open(W,'rb').read()).decode(),"fee_account":{"Name":"bazaar"},"max_fee":5000000,"detect_inputs":True,"dry_run":dry})
print(json.dumps(r)[:1500])
