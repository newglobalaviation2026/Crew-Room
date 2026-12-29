#!/usr/bin/env python3
"""Read/validate only. Never deploys, writes Firestore data, or changes release pointers."""
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request

PROJECT = 'e-project-aviation'
API = 'https://firebaserules.googleapis.com/v1/'
RELEASE = f'projects/{PROJECT}/releases/cloud.firestore'
ROOT = pathlib.Path(__file__).resolve().parent
FRAGMENT = ROOT / 'firestore.scoped.rules'

def digest(s):
    return hashlib.sha256(s.encode('utf-8')).hexdigest()

def merge(original, fragment):
    if re.search(r'\bgaComponent(?:Aircraft|Records)\b', original):
        raise ValueError('Component collections already occur in live Rules. Stop for review.')
    if not re.search(r'\bfunction\s+dmrAccess\s*\(', original) or not re.search(r'\bfunction\s+dmrWrite\s*\(', original):
        raise ValueError('Expected shared DMR functions absent. Stop.')
    # Require the two final braces: database match, service block.
    tail = re.search(r'\}\s*\}\s*$', original)
    if not tail:
        raise ValueError('Unexpected live Rules structure. Stop.')
    inserted = '\n' + fragment.rstrip() + '\n'
    pos = tail.start()
    candidate = original[:pos] + inserted + original[pos:]
    if candidate[:pos] + candidate[pos+len(inserted):] != original:
        raise AssertionError('Original Rules were changed.')
    return candidate

def request(token, path, payload=None):
    if not (path.startswith('projects/' + PROJECT + '/rulesets/') or path == RELEASE or path == f'projects/{PROJECT}:test'):
        raise ValueError('Unexpected API path')
    if payload is not None and path != f'projects/{PROJECT}:test':
        raise ValueError('Only the non-deploying test POST is allowed')
    headers = {'Authorization': 'Bearer ' + token, 'Content-Type':'application/json'}
    b = None if payload is None else json.dumps(payload).encode()
    req=urllib.request.Request(API + path, data=b, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err=json.loads(e.read()).get('error',{})
            message=err.get('message','')
        except Exception:
            message=''
        raise RuntimeError(f'HTTP {e.code}: {message[:1500]}') from None

def verify(token, source, source_name, label):
    prefix='/databases/(default)/documents/'
    probes=['gaComponentAircraft/qa-never-written','gaComponentRecords/qa-never-written','gaComponentUnauthorizedProbe/qa-never-written']
    cases=[{'expectation':'DENY','request':{'path':prefix+p,'method':'get'}} for p in probes]
    result=request(token,f'projects/{PROJECT}:test',{'source':{'files':[{'name':source_name,'content':source}]},'testSuite':{'testCases':cases}})
    issues=result.get('issues',[])
    errors=[i for i in issues if i.get('severity')=='ERROR']
    tests=result.get('testResults',[])
    print(label, 'source SHA256:',digest(source))
    print(label, 'source bytes:',len(source.encode()),'compiler errors:',len(errors), 'warnings:',len(issues)-len(errors))
    for i in errors:
        print('Compiler error:', str(i.get('description',''))[:600])
    states=[t.get('state','UNKNOWN') for t in tests]
    print(label,'anonymous denial test states:',states)
    return not errors and len(states)==len(cases) and all(s=='SUCCESS' for s in states)

def main():
    fragment=FRAGMENT.read_text()
    if '--self-test' in sys.argv:
        start="rules_version = '2';\nservice cloud.firestore {\nmatch /databases/{database}/documents {\nfunction dmrAccess(){return false;}\nfunction dmrWrite(){return false;}\n}\n}\n"
        result=merge(start,fragment)
        assert result.replace('\n'+fragment.rstrip()+'\n','',1)==start
        try:
            merge(result,fragment)
        except ValueError:
            pass
        else:
            raise AssertionError('Duplicate merge not rejected')
        print('Offline merge and duplicate-protection tests passed. No network calls.')
        return 0
    token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
    live=request(token,RELEASE)
    rn=live['rulesetName']
    rs=request(token,rn)
    files=rs['source']['files']
    if len(files)!=1:
        raise ValueError('Unexpected multi-file Rules. Stop.')
    old=files[0]['content']
    updated=merge(old,fragment)
    print('Active ruleset:',rn)
    print('Read-only diagnostic: no release changes, no Firestore writes.')
    baseline_ok=verify(token,old,files[0]['name'],'LIVE')
    candidate_ok=verify(token,updated,files[0]['name'],'CANDIDATE')
    if request(token,RELEASE)['rulesetName']!=rn:
        raise RuntimeError('Active ruleset changed during diagnosis. Stop and re-run.')
    print('Active release pointer unchanged.')
    if not (baseline_ok and candidate_ok):
        print('STOP: diagnostic failed; no deployment.')
        return 1
    print('Read-only tests passed. Further authenticated-role and live deployment checks still required.')
    return 0

if __name__=='__main__':
    try:
        sys.exit(main())
    except (RuntimeError, ValueError, KeyError, OSError, subprocess.CalledProcessError) as e:
        print('STOP:',str(e)[:1800],file=sys.stderr)
        sys.exit(1)
