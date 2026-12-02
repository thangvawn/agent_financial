"""Transfer terminal AgentTrading recordings to a named existing local Northstar account."""
import argparse
import json
from pathlib import Path
import subprocess

# Only the local operator can reach this import endpoint through the private socket.
RECEIVE = r"""
import json,logging,sqlite3,sys
import httpx
from risk_dashboard.platform.database.config import get_db_path
from risk_dashboard.modules.pro_lab.api.trading_office import room_id,SOCKET
logging.getLogger('httpx').setLevel(logging.WARNING)
item=json.load(sys.stdin)
with sqlite3.connect(get_db_path().as_uri()+'?mode=ro',uri=True) as db:
    accounts=db.execute('SELECT account_id FROM accounts WHERE lower(email)=lower(?)',(item['email'],)).fetchall()
if len(accounts)!=1:raise SystemExit('Cần một tài khoản Northstar hiện hữu khớp chính xác email.')
prefix='/rooms/'+room_id(accounts[0][0])
counts={'recordings':0,'imported':0,'reports':0,'events':0}
with httpx.Client(transport=httpx.HTTPTransport(uds=SOCKET),base_url='http://office',timeout=45) as client:
    for rec in item['recordings']:
        r=client.post(prefix+'/recordings',json=rec)
        if not r.is_success:raise SystemExit('Chưa nhập được bản ghi: HTTP '+str(r.status_code))
        info=r.json()
        snap=client.get(prefix+'/sessions/'+info['id']);snap.raise_for_status();snap=snap.json()
        if snap['reports']!=rec['session']['reports'] or [e['seq'] for e in snap['events']]!=[e['seq'] for e in rec['events']]:
            raise SystemExit('Đối chiếu báo cáo hoặc nhật ký không khớp.')
        counts['recordings']+=1;counts['imported']+=int(info['imported']);counts['reports']+=len(snap['reports']);counts['events']+=len(snap['events'])
print(json.dumps(counts))
"""

def recordings(root):
    for file in sorted(root.glob('*/session.json')):
        events=file.parent/'events.jsonl'
        if file.is_symlink() or events.is_symlink() or file.parent.is_symlink() or not events.is_file():
            continue
        if file.stat().st_size+events.stat().st_size>32*1024*1024:
            raise ValueError('Bản ghi vượt 32 MB.')
        meta=json.loads(file.read_text())
        if meta.get('id')!=file.parent.name or meta.get('status') not in {'completed','error','cancelled'}:
            continue
        yield {'session':meta, 'events':[json.loads(line) for line in events.read_text().splitlines() if line.strip()]}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',required=True,type=Path)
    p.add_argument('--email',required=True)
    args=p.parse_args()
    rows=list(recordings(args.source))
    if not rows:raise SystemExit('Không tìm thấy bản ghi Office đã kết thúc.')
    cmd=['docker','compose','exec','-T','app','python','-c',RECEIVE]
    proc=subprocess.run(cmd,input=json.dumps({'email':args.email.strip(),'recordings':rows},ensure_ascii=False),text=True)
    raise SystemExit(proc.returncode)
