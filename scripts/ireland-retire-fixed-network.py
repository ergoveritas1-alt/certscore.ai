"""Retire only the superseded CertScore.ai scanner network, after both test batches."""
import argparse
import concurrent.futures
import datetime as dt
import json
import os
from pathlib import Path
import subprocess
import time

HOME = 'eu-west-1'
ACCOUNT = '199536052647'
BASE = 'certscore-v2-dag-local-lambda-'
ORIGINS = ('eu-ie', 'eu-de', 'california', 'gb-london', 'au-sydney', 'sg-singapore')
ECS = 'certscore-web-certscore'
STACK = 'certscore-ireland-'
PROVIDERS = {
    'service-de': ('eu-central-1', 'e156d8c0a13bae37', 'network-de'),
    'service-control': ('us-west-1', '54208c58b69816e3', 'network-control'),
    'proxy-california-listener': ('us-west-1', 'c3ecd7cb95331266', None),
}
# Explicit historical identities. Never select an endpoint by tag alone.
LEGACY = {
    HOME: ['vpce-0848183cf2df93002', 'vpce-0409ae9aaee40ccb8'],
    'eu-central-1': ['vpce-057a9b017623f3198', 'vpce-0744eb3b6a22f8d08'],
    'us-west-1': ['vpce-0a66587a9fda3f505', 'vpce-018d75c5cd4fe7542'],
}
SPARES = ['i-0f8a6c1832cbc4c38', 'i-0f69d86d4dc505b37']


def require(ok, why):
    if not ok:
        raise RuntimeError(why)


def aws(region, cmd, *args):
    data = subprocess.check_output(['aws', '--region', region, '--no-cli-pager', '--output', 'json',
                                    *cmd.split(), *args], timeout=90)
    return json.loads(data) if data.strip() else {}


def parallel(fn, items):
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        return list(pool.map(fn, items))


def save(directory, name, data):
    with (directory / (name + '.json')).open('x') as out:
        json.dump(data, out, indent=2)


def read(directory, name):
    return json.loads((directory / (name + '.json')).read_text())


def guard(directory):
    manifest = read(directory, 'candidate')
    names = {BASE + 'peer-' + o for o in ORIGINS}
    require(len(manifest) == 6 and {r['functionName'] for r in manifest} == names, 'Unexpected target names')
    ips = {t['route']['origin']: t['route']['expectedPublicIpHash'] for t in manifest}
    require(len(set(ips.values())) == 6 and set(ips) == {o.replace('-', '_') for o in ORIGINS}, 'Origin mismatch')
    ids = set()
    for stage in ('before', 'after'):
        receipt = read(directory, stage + '-verified')
        db = read(directory, stage + '-db')
        require(db['verified'] == 6 and receipt['imageDigest'] == (directory / 'digest').read_text().strip(),
                'Unverified image or incomplete reports')
        require(len(receipt['canaries']) == 6 and {c['origin'] for c in receipt['canaries']} == set(ips),
                'Missing origin')
        for c in receipt['canaries']:
            require(c['completedPages'] == 2 and c['startingPageObserved'] and c['crawledPageObserved']
                    and c['gpcObserved'] and ips[c['origin']] == c['ipHash']
                    and read(directory, stage + '-ids')[c['origin']] == c['scanId'], 'Invalid report')
            ids.add(c['scanId'])
    require(len(ids) == 12, 'Reused scan')
    require(0 <= time.time() - dt.datetime.fromisoformat(db['time']).timestamp() < 1800 and
            all(db[k] == 0 for k in ['oldActivePages','oldActiveScans','oldActiveCrawls']), 'Stale or incomplete drain')
    svc = aws('us-west-1', 'ecs describe-services --cluster certscore-web-cluster --services '+ECS)['services'][0]
    require(len(svc['deployments']) == 1 and svc['deployments'][0]['rolloutState'] == 'COMPLETED'
            and svc['desiredCount'] == svc['runningCount'] > 0, 'Web deployment not steady')
    task = aws('us-west-1','ecs describe-task-definition --task-definition '+svc['taskDefinition'])['taskDefinition']
    web = next(c for c in task['containerDefinitions'] if c['name']=='certscore-web')
    env = {v['name']:v['value'] for v in web['environment']}
    require(json.loads(env['CERTSCORE_FIXED_SCANNER_TARGETS']) == manifest, 'Unexpected active manifest')
    require(not env.get('CERTSCORE_IRELAND_SCANNER_CANARY'), 'Remove temporary test admission first')
    require(read(directory,'legacy-verified')['legacyWorkers']==6, 'Legacy retirement unverified')


def queue(name):
    url = 'https://sqs.eu-west-1.amazonaws.com/'+ACCOUNT+'/'+name
    a = aws(HOME, 'sqs get-queue-attributes --queue-url '+url+' --attribute-names All')['Attributes']
    require(all(a['ApproximateNumberOfMessages'+s]=='0' for s in ('','NotVisible','Delayed')), name+' not drained')


def drain():
    parallel(queue, [BASE+'fixed-'+o+'-dispatch'+s+'.fifo' for o in ORIGINS for s in ('','-dlq')])
    parallel(queue, [BASE+'peer-'+o+'-dispatch-dlq.fifo' for o in ORIGINS])


def old_state(origin):
    name = BASE+'fixed-'+origin
    mappings = aws(HOME,'lambda list-event-source-mappings --function-name '+name)['EventSourceMappings']
    require(len(mappings)==1 and mappings[0]['EventSourceArn']=='arn:aws:sqs:'+HOME+':'+ACCOUNT+':'+name+'-dispatch.fifo'
            and mappings[0]['State'] in ['Enabled','Disabled'], 'Unexpected mapping')
    return dict(mapping=mappings[0]['UUID'],state=mappings[0]['State'],workers={
        n:aws(HOME,'lambda get-function-concurrency --function-name '+n).get('ReservedConcurrentExecutions')
        for n in (name,name+'-inventory')})


def pause(directory):
    states = parallel(old_state, ORIGINS)
    save(directory, 'prior-workers-'+str(time.time_ns()), states)
    for state in states:
        if state['state']=='Enabled':
            aws(HOME,'lambda update-event-source-mapping --no-enabled --uuid '+state['mapping'])
    for _ in range(25):
        if all(v=='Disabled' for v in parallel(lambda a:aws(HOME,'lambda get-event-source-mapping --uuid '+a['mapping'])['State'],states)):
            break
        time.sleep(3)
    else:
        raise RuntimeError('Trigger drain timeout')
    drain()
    for state in states:
        for n in state['workers']:
            aws(HOME, 'lambda put-function-concurrency --reserved-concurrent-executions 0 --function-name '+n)


def paused():
    require(all(s['state']=='Disabled' and set(s['workers'].values())=={0} for s in parallel(old_state,ORIGINS)),
            'Old workers not paused')


def provider(name):
    region, suffix, link = PROVIDERS[name]
    resources = aws(region, 'cloudformation list-stack-resources --stack-name '+STACK+name)['StackResourceSummaries']
    expected = {'ListenerGroup','LoadBalancer','ProxyIngress','ProxyListener','ProxyTarget'} if not link else {
        'BackendIngress','BackendTargets','EndpointPermissions','EndpointService','Listener','LoadBalancer','NetworkLoadBalancerSecurityGroup'}
    resources = {v['LogicalResourceId']:v['PhysicalResourceId'] for v in resources}
    require(set(resources)==expected and resources['LoadBalancer'].endswith('/'+suffix) and
            ':loadbalancer/net/' in resources['LoadBalancer'], 'Unexpected resources in '+name)
    lb = aws(region,'elbv2 describe-load-balancers --load-balancer-arns '+resources['LoadBalancer'])['LoadBalancers'][0]
    require(lb['Scheme']=='internal' and lb['Type']=='network', 'Not an internal NLB')
    return resources


def connections(region, resources):
    return [x['VpcEndpointId'] for x in aws(region,'ec2 describe-vpc-endpoint-connections --filters Name=service-id,Values='+
            resources['EndpointService'])['VpcEndpointConnections'] if x['VpcEndpointState'] not in ['deleted','rejected','expired']]


def link_plan(directory, name):
    region, _, link = PROVIDERS[name]
    resources = provider(name)
    if not link:
        return
    stack = STACK+link
    desc = aws(HOME,'cloudformation describe-stacks --stack-name '+stack)['Stacks'][0]
    endpoint = next(o['OutputValue'] for o in desc['Outputs'] if o['OutputKey']=='EndpointId')
    require(connections(region,resources)==[endpoint], 'Unexpected PrivateLink consumer')
    original = aws(HOME,'cloudformation get-template --stack-name '+stack)['TemplateBody']
    if isinstance(original,str):
        original=json.loads(original)
    require(set(original['Resources'])=={'Endpoint','EndpointSecurityGroup'}, 'Unexpected interface stack')
    save(directory,link+'-backup-'+str(time.time_ns()),dict(template=original,parameters=desc['Parameters']))
    # Keep the security group referenced by the paused functions and preserve rollback metadata.
    del original['Resources']['Endpoint']
    for key in ('EndpointId','EndpointHostname'):
        del original['Outputs'][key]
    params=[dict(ParameterKey=v['ParameterKey'],UsePreviousValue=True) for v in desc['Parameters']]
    change = 'RetireLink'+str(time.time_ns())
    a=aws(HOME,'cloudformation create-change-set --stack-name '+stack+' --change-set-name '+change,
          '--template-body',json.dumps(original),'--parameters',json.dumps(params))
    save(directory,link+'-plan',dict(id=a['Id'],endpoint=endpoint))


def link_check(directory,link):
    item=read(directory,link+'-plan')
    desc=aws(HOME,'cloudformation describe-change-set --change-set-name '+item['id'])
    require(desc['StackName']==STACK+link and desc['ExecutionStatus']=='AVAILABLE' and len(desc['Changes'])==1,
            'Change set unavailable or contains unrelated changes')
    resource=desc['Changes'][0]['ResourceChange']
    require(resource['Action']=='Remove' and resource['ResourceType']=='AWS::EC2::VPCEndpoint' and
            resource['LogicalResourceId']=='Endpoint' and resource['PhysicalResourceId']==item['endpoint'], 'Unexpected endpoint')
    print(link,resource['Action'],item['endpoint'])
    return item['id']


def retire_provider(name):
    region, _, link=PROVIDERS[name]
    resources=provider(name)
    if link:
        require(not connections(region,resources), 'Service still has consumers')
    aws(region,'cloudformation delete-stack --stack-name '+STACK+name)



def check_legacy(region):
    ids=LEGACY[region]
    endpoints=aws(region,'ec2 describe-vpc-endpoints --vpc-endpoint-ids',*ids)['VpcEndpoints']
    require(len(endpoints)==2 and {v['ServiceName'] for v in endpoints}==
            {'com.amazonaws.'+region+'.'+n for n in ('sqs','lambda')}, 'Unexpected service pair')
    vpc=endpoints[0]['VpcId']
    for e in endpoints:
        tags={i['Key']:i['Value'] for i in e['Tags']}
        require(e['VpcId']==vpc and e['VpcEndpointType']=='Interface' and tags.get('Service')=='v2-dag-lambda'
                and tags.get('Purpose') in ('scanner-result-publication','scanner-shard-invocation'), 'Unexpected consumer')
    extras={'certscore-v2-dag-local-redhat-canary','certscore-gpc-research-20260930',
            'certscore-v2-dag-local-ar-canary-20261123'}
    functions=aws(region,'lambda list-functions')['Functions']
    for fn in functions:
        if fn.get('VpcConfig',{}).get('VpcId')!=vpc:
            continue
        n=fn['FunctionName']
        if n.startswith('certscore-ireland-egress-probe-') and region==HOME:
            continue
        if n in extras:
            require(aws(region,'lambda get-function-configuration --function-name '+n)['State']=='Inactive'
                    and not aws(region,'lambda list-event-source-mappings --function-name '+n)['EventSourceMappings'],
                    'Research function active')
            continue
        if n.startswith(BASE+'fixed-') and region==HOME:
            continue  # Independently checked by paused().
        require(n in [BASE[:-1],BASE+'inventory'] and
                aws(region,'lambda get-function-concurrency --function-name '+n).get('ReservedConcurrentExecutions')==0,
                'Unexpected Lambda dependency')
    print(region,'verified two original scanner interfaces')
    return endpoints


def check_spares():
    region='us-west-1'
    instances=[i for res in aws(region,'ec2 describe-instances --instance-ids',*SPARES)['Reservations']
               for i in res['Instances']]
    require(len(instances)==2 and {i['PrivateIpAddress'] for i in instances}=={'10.241.5.47','10.241.9.208'}
            and all(i['State']['Name']=='running' and i['RootDeviceType']=='ebs' and not i.get('IamInstanceProfile')
                    for i in instances), 'Unexpected spare proxy')
    peer=aws(HOME,'lambda get-function-configuration --function-name '+BASE+'peer-california')
    require(peer['Environment']['Variables']['CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER']=='http://10.241.2.42:3128',
            'California binding changed')
    for target in aws(region,'elbv2 describe-target-groups')['TargetGroups']:
        if target['VpcId']!=instances[0]['VpcId']:
            continue
        for row in aws(region,'elbv2 describe-target-health --target-group-arn '+target['TargetGroupArn'])['TargetHealthDescriptions']:
            require(row['Target']['Id'] not in SPARES+['10.241.5.47','10.241.9.208'], 'Spare still targeted')
    end=dt.datetime.now(dt.timezone.utc).replace(minute=0,second=0,microsecond=0)
    for instance in SPARES:
        points=aws(region,'cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name NetworkOut '
                   '--period 3600 --statistics Sum --dimensions Name=InstanceId,Value='+instance+
                   ' --start-time '+(end-dt.timedelta(days=7)).isoformat()+' --end-time '+end.isoformat())['Datapoints']
        require(len(points)==168 and max(p['Sum'] for p in points)<1000000, 'Spare traffic or missing history')
    print('Verified spare proxies, seven days of negligible traffic')


def savings(directory, action):
    if action in ['audit','interfaces']:
        inventory=parallel(check_legacy,list(LEGACY))
        if action=='interfaces':
            save(directory, 'retired-interfaces-'+str(time.time_ns()), inventory)
            for region, ids in LEGACY.items():
                result=aws(region,'ec2 delete-vpc-endpoints --vpc-endpoint-ids',*ids)
                require(result['Unsuccessful']==[], 'Endpoint retirement failed')
    if action in ['audit','spares']:
        check_spares()
        if action=='spares':
            aws('us-west-1','ec2 stop-instances --instance-ids',*SPARES)


def main():
    os.umask(0o077)
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['audit','pause','preview','check','disconnect','providers','interfaces','spares'])
    p.add_argument('directory',type=Path)
    args=p.parse_args()
    d=args.directory
    require(aws(HOME,'sts get-caller-identity')['Account']==ACCOUNT, 'Wrong account')
    if args.mode=='audit':
        parallel(provider, list(PROVIDERS))
        savings(d,args.mode)
        print('Three internal scanner NLB stacks verified')
        return
    guard(d)
    drain()
    if args.mode=='pause':
        pause(d)
    paused()
    links=['network-control','network-de']
    if args.mode=='preview':
        parallel(lambda n:link_plan(d,n),list(PROVIDERS))
    if args.mode in ['check','disconnect']:
        changes=[link_check(d,link) for link in links]
        if args.mode=='disconnect':
            for change in changes:
                aws(HOME,'cloudformation execute-change-set --change-set-name '+change)
    if args.mode=='providers':
        for link in links:
            s=aws(HOME,'cloudformation describe-stacks --stack-name '+STACK+link)['Stacks'][0]
            require(s['StackStatus']=='UPDATE_COMPLETE' and not any(k['OutputKey']=='EndpointId' for k in s['Outputs']),
                    'Endpoint removal incomplete')
        parallel(retire_provider,list(PROVIDERS))
    if args.mode in ['interfaces','spares']:
        savings(d,args.mode)
    print(args.mode,'complete')


if __name__=='__main__':
    main()
