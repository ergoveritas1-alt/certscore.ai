import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const source = name => readFileSync(new URL('../infra/aws/ireland-scanner/'+name, import.meta.url),'utf8');
const ref = Ref => ({Ref});
const sub = value => ({'Fn::Sub':value});
const attr = (id,name) => ({'Fn::GetAtt':[id,name]});
const resource = (Type, Properties) => ({Type,Properties});
const doc = (...Statement) => ({Version:'2012-10-17', Statement});
const allow = (Action, Resource) => ({Effect:'Allow',Action,Resource});
const trust = Service => doc({...allow('sts:AssumeRole',undefined), Principal:{Service}});
const local = 'certscore-v2-dag-local-';
const relay = local+'page-control-v1';
const account = '199536052647';
const arn = (service,value) => 'arn:aws:'+service+':eu-west-1:'+account+':'+value;
const fleet = local+'lambda-peer-';
const origins = JSON.parse(source('fleet.json')).Parameters.Origin.AllowedValues;
export const cidr = '10.243.0.0/24';

function hub() {
  const Resources = {
    Network: resource('AWS::EC2::VPC',{CidrBlock:'10.243.0.0/16',EnableDnsHostnames:true,EnableDnsSupport:true}),
    PrivateSubnet:resource('AWS::EC2::Subnet',{VpcId:ref('Network'),AvailabilityZone:ref('Zone'),CidrBlock:cidr, MapPublicIpOnLaunch:false}),
    Routes:resource('AWS::EC2::RouteTable',{VpcId:ref('Network')}),
    Association:resource('AWS::EC2::SubnetRouteTableAssociation',{SubnetId:ref('PrivateSubnet'),RouteTableId:ref('Routes')}),
    Interfaces:resource('AWS::EC2::SecurityGroup',{VpcId:ref('Network'),GroupDescription:'CertScore.ai Ireland worker services'}),
    Logs:resource('AWS::Logs::LogGroup',{LogGroupName:'/aws/lambda/'+relay, RetentionInDays:14}),
    ControlRole:resource('AWS::IAM::Role',{AssumeRolePolicyDocument:trust('lambda.amazonaws.com'),
      Policies:[{PolicyName:'ControlLogs',PolicyDocument:doc(allow(['logs:CreateLogStream','logs:PutLogEvents'],attr('Logs','Arn')))}]}),
    Control:resource('AWS::Lambda::Function',{FunctionName:relay,Role:attr('ControlRole','Arn'),Handler:'index.handler',
      Runtime:'nodejs22.x', MemorySize:256, Timeout:70, Code:{ZipFile:source('control.cjs')}}),
    Discovery:resource('AWS::IAM::Policy',{PolicyName:'certscore-peer-discovery',Roles:[ref('ValidationTaskRoleName')],
      PolicyDocument:doc(allow('lambda:InvokeFunction', origins.map(o=>arn('lambda','function:'+fleet+o+'-inventory'))))})
  };
  const prefix='arn:aws:s3:::certscore-v2-dag-local-artifacts-eu-west-1-'+account;
  const policies={
    s3:doc(allow(['s3:GetObject','s3:PutObject'],prefix+'/v2-dag-lambda/local/*'),
      {...allow('s3:ListBucket',prefix),Condition:{StringLike:{'s3:prefix':'v2-dag-lambda/local/*'}}}),
    sqs:doc(allow('sqs:SendMessage',['results','production-results','production-results-dlq','async-failures'].map(k=>arn('sqs',local+k)))),
    lambda:doc(allow('lambda:InvokeFunction',[arn('lambda','function:'+fleet+'*'),arn('lambda','function:'+relay)]))
  };
  for(const [service,PolicyDocument] of Object.entries(policies)){
    for(const statement of PolicyDocument.Statement) statement.Principal='*';
    Resources[service+'Endpoint']=resource('AWS::EC2::VPCEndpoint',{VpcId:ref('Network'),
      ServiceName:'com.amazonaws.eu-west-1.'+service,PolicyDocument,...(service==='s3'?
      {VpcEndpointType:'Gateway',RouteTableIds:[ref('Routes')]}:
      {VpcEndpointType:'Interface',PrivateDnsEnabled:true,SubnetIds:[ref('PrivateSubnet')],SecurityGroupIds:[ref('Interfaces')]})});
  }
  return {Parameters:{Zone:{Type:'AWS::EC2::AvailabilityZone::Name'},ValidationTaskRoleName:{Type:'String',AllowedPattern:'[A-Za-z0-9+=,.@_-]{1,64}'}},
    Resources, Outputs:Object.fromEntries(['Network','PrivateSubnet','Routes','Interfaces'].map(k=>[k,{Value:ref(k)}]))};
}

export function template(name){
  if(name==='peer-hub') return hub();
  if(name==='peer-maintenance'){
    return {Resources:{
      Agent:resource('AWS::IAM::Role',{AssumeRolePolicyDocument:trust('ec2.amazonaws.com'),
        Policies:[{PolicyName:'TemporaryAgent',PolicyDocument:doc(allow(['ssm:UpdateInstanceInformation',
        'ssmmessages:CreateControlChannel','ssmmessages:CreateDataChannel','ssmmessages:OpenControlChannel','ssmmessages:OpenDataChannel'],'*'))}]}),
      Profile:resource('AWS::IAM::InstanceProfile',{Roles:[ref('Agent')]})
    },Outputs:{Profile:{Value:ref('Profile')}}};
  }
  if(name==='peer-return'){
    const t=JSON.parse(source('california-return.json'));
    t.Description='Additional return path for the isolated CertScore.ai Ireland subnet';
    t.Parameters.IrelandScannerCidr={Type:'String',AllowedValues:[cidr]};
    return t;
  }
  if(name==='peer-probe'){
    const t=JSON.parse(source('egress-probe.json').replaceAll('egress-probe-', 'peer-probe-'));
    return t;
  }
  if(name!=='peer-fleet')throw Error('Unknown Ireland template');
  const t=JSON.parse(source('fleet.json').replaceAll('lambda-fixed-', 'lambda-peer-')
    .replaceAll('certscore-fixed-', 'certscore-peer-'));
  const r=t.Resources;
  // AWSLambdaVPCAccessExecutionRole already grants log delivery. Keep the shared
  // role under its 10 KiB inline policy limit while both fleets are active.
  const policy=r.ScannerQueuePolicy.Properties.PolicyDocument;
  policy.Statement=policy.Statement.filter(s => !s.Action.every(a=>a.startsWith('logs:')));
  delete r.IrelandProxyIngress;
  for(const k of ['ControlEndpointHostname','ControlEndpointGroup','ProxyEndpointGroup','IrelandProxyIngressGroup']) delete t.Parameters[k];
  delete t.Conditions.AllowIrelandProxy;
  delete t.Conditions.ProxyViaInterface;
  delete t.Rules;
  const egress=r.ScannerGroup.Properties.SecurityGroupEgress;
  egress.splice(0,2,{IpProtocol:'tcp',FromPort:3128,ToPort:3128,CidrIp:sub('${ProxyHostname}/32')});
  delete t.Parameters.ProxyIpCidr;
  t.Parameters.ProxyHostname.AllowedPattern='(10[.](241|242)|172[.]31)[.][0-9]{1,3}[.][0-9]{1,3}';
  for (const key of ['HomeFunction','InventoryFunction']){
    const env=r[key].Properties.Environment.Variables;
    env.CERTSCORE_FIXED_FULL_SITE_CONTROL_ENDPOINT='lambda-control-v1';
  }
  return t;
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(template(process.argv[2])));
