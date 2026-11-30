import sys,json,hashlib
sys.path.insert(0,'/tmp/claude-0/chain'); from rpc import rpc
T="19518fb4c7a4ebfbb8f0a6cd6c0f84d86a41459d99bbddf5b4399871526967d3"
BUYER="component_b5d5255296bc905f290cf01bfff480c1f3c0ae9a04dc67f6ec6caf51c84151af"
PROV="component_7bba55a61f7cf17e54d0483f9ec173b052c4b7851b6297d6b26f9b8730178627"
PROVPK="b6e9679546cb7cd2202c48ed7c5a03dee4c7686734b98a8c5b4905e8e8256856"
KEY={"buyer":{"Derived":{"index":0,"key_branch":"account"}},"provider":{"Derived":{"index":1,"key_branch":"account"}}}
sh=lambda s: hashlib.sha256(s.encode()).hexdigest()
def run(manifest, variables, who, dry, fee=3000000):
    r=rpc("transactions.submit_manifest",{"manifest":manifest,"variables":variables,"seal_signer_key_id":KEY[who],"signing_key_ids":[KEY[who]],"max_fee":fee,"dry_run":dry,"blobs":{}},300)
    return r
if __name__=="__main__":
    dry = sys.argv[1]!='real'
    m=f'''use template_{T} as JobAgreement;
fn main() {{
    let buyer = var!["buyer"];
    let payment = buyer.withdraw(TARI, amount!(1000000));
    let job = JobAgreement::new(var!["buyer"], var!["provider"], public_key!("{PROVPK}"), TARI, amount!(1000000),
        hex_bytes!("{sh('ootle-bazaar service spec: csv-cleaning v1')}"), hex_bytes!("{sh('ootle-bazaar agreement: buyer bazaar, provider provider, 1 TARI')}"),
        20u64, 10u64, 15u64, payment);
}}'''
    print(json.dumps(run(m,{"buyer":BUYER,"provider":PROV},"buyer",dry))[:900])
