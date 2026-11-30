import sys,json,re,hashlib
sys.path.insert(0,'/tmp/claude-0/chain'); from job import *
JOB="component_ff63ba6c022f1678579a6cf8842db5b37e9fbdbeafb9a03029cdeec5c243e618"
which=sys.argv[1]; dry=sys.argv[2]!='real'
if which=="deliver":
    who="provider"; call=f'job.submit_delivery(hex_bytes!("{sh("ootle-bazaar delivery 1: cleaned.csv + change-report.md")}"));'; payer="provider"
elif which=="approve":
    who="buyer"; call='job.approve(1u32);'; payer="buyer"
m=f'''fn fee_main() {{ let payer = var!["{payer}"]; payer.pay_fee(amount!(200000)); }}
fn main() {{ let job = var!["job"]; {call} }}'''
r=run(m,{"buyer":BUYER,"provider":PROV,"job":JOB},who,dry,fee=200000)
out=json.dumps(r); print(out[:600] if dry else out[:350])
if not dry:
    tid=re.search(r'"transaction_id": "([0-9a-f]{64})"',out)
    if tid: open(f'/tmp/claude-0/chain/{which}.tid','w').write(tid.group(1))
